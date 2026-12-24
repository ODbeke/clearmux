#![no_std]

pub mod errors;
pub mod events;
pub mod mux;
pub mod oracle;
pub mod poseidon;
pub mod storage;
pub mod types;

#[cfg(test)]
mod tests;

use soroban_sdk::{
    contract, contractimpl, token, xdr::ToXdr, Address, BytesN, Env, MuxedAddress, Vec,
};

use errors::ClearMuxError;
use events::{RouteCancelledEvent, RouteOpened, RoutePaid};
use mux::extract_verified_mux_id;
use oracle::evaluate_fx_price_guard;
use poseidon::{bytes32_to_field, poseidon2_hash_4, u128_to_field};
use storage::{
    allocate_next_mux_id, bump_instance, load_stats, read_route, save_stats, write_route,
};
use types::{
    CheckoutRoute, DecodedMuxTarget, GuardedFxQuote, RouteStatus, RouterStats, Sep40Asset,
};

/// Domain separation tag for Protocol 25 BN254 Poseidon2 revenue-split commitments.
pub const DOMAIN_SPLIT_COMMITMENT: u32 = 0x434D_3001;
pub const MAX_BPS: u32 = 10_000;

#[contract]
pub struct ClearMuxContract;

#[contractimpl]
impl ClearMuxContract {
    /// Computes a salted BN254 Poseidon2 commitment over `(primary_recipient, fee_recipient, fee_bps, salt)`
    /// using Protocol 25's native `poseidon2_permutation` host function.
    ///
    /// While a `W...` checkout route is open, neither recipient wallet nor the merchant's
    /// platform fee percentage (`fee_bps`) is exposed in contract storage.
    pub fn compute_split_commitment(
        env: Env,
        primary_recipient: Address,
        fee_recipient: Address,
        fee_bps: u32,
        salt: BytesN<32>,
    ) -> Result<BytesN<32>, ClearMuxError> {
        if fee_bps > MAX_BPS {
            return Err(ClearMuxError::InvalidAmountOrSplit);
        }
        let p_digest = env.crypto().sha256(&primary_recipient.to_xdr(&env)).to_bytes();
        let f_digest = env.crypto().sha256(&fee_recipient.to_xdr(&env)).to_bytes();

        let f_primary = bytes32_to_field(&env, &p_digest);
        let f_fee_rec = bytes32_to_field(&env, &f_digest);
        let f_bps = u128_to_field(&env, fee_bps as u128);
        let f_salt = bytes32_to_field(&env, &salt);

        Ok(poseidon2_hash_4(
            &env,
            DOMAIN_SPLIT_COMMITMENT,
            f_primary,
            f_fee_rec,
            f_bps,
            f_salt,
        ))
    }

    /// Selective receipt verification: allows a merchant, contractor, or auditor with the salt
    /// to prove on-chain that `(primary_recipient, fee_recipient, fee_bps, salt)` matches the
    /// Poseidon2 commitment bound to `mux_id`.
    pub fn verify_split_commitment(
        env: Env,
        mux_id: u64,
        primary_recipient: Address,
        fee_recipient: Address,
        fee_bps: u32,
        salt: BytesN<32>,
    ) -> Result<bool, ClearMuxError> {
        let route = read_route(&env, mux_id).ok_or(ClearMuxError::RouteNotFound)?;
        let computed =
            Self::compute_split_commitment(env, primary_recipient, fee_recipient, fee_bps, salt)?;
        Ok(route.split_commitment == computed)
    }

    /// Step 1: Merchant opens a virtual checkout route and receives a dedicated 64-bit `mux_id`
    /// corresponding to a Protocol 30 `W...` Muxed Contract Address (`CAP-0084`).
    pub fn open_route(
        env: Env,
        merchant: Address,
        token: Address,
        expected_amount: i128,
        split_commitment: BytesN<32>,
        min_usd_price_14dec: i128,
        expires_at: u64,
    ) -> Result<CheckoutRoute, ClearMuxError> {
        merchant.require_auth();

        if expected_amount <= 0 || min_usd_price_14dec < 0 {
            return Err(ClearMuxError::InvalidAmountOrSplit);
        }

        let now = env.ledger().timestamp();
        if expires_at <= now {
            return Err(ClearMuxError::RouteExpired);
        }

        let mux_id = allocate_next_mux_id(&env);
        let route = CheckoutRoute {
            mux_id,
            merchant: merchant.clone(),
            token: token.clone(),
            expected_amount,
            min_usd_price_14dec,
            split_commitment: split_commitment.clone(),
            status: RouteStatus::Open,
            created_at: now,
            expires_at,
            paid_at: 0,
            payer: None,
        };

        write_route(&env, &route);

        let mut stats = load_stats(&env);
        stats.total_opened += 1;
        save_stats(&env, &stats);

        RouteOpened {
            mux_id,
            merchant,
            token,
            expected_amount,
            split_commitment,
            expires_at,
        }
        .publish(&env);

        Ok(route)
    }

    /// Step 2: Payer settles to the order's Protocol 30 `W...` Muxed Contract Address.
    ///
    /// In one atomic transaction, ClearMux:
    /// 1. Extracts `(base_contract, mux_id)` from `muxed_destination` (`CAP-0084`).
    /// 2. Refuses duplicate payment (`RouteAlreadyPaid`), expired routes, or token/amount mismatches.
    /// 3. If `min_usd_price_14dec > 0`, queries SEP-40 / Reflector oracles and refuses stale or
    ///    under-floor prices (`OraclePriceStale` / `BelowUsdFloor`).
    /// 4. Verifies the Protocol 25 Poseidon2 split proof (`SplitProofInvalid` on 1-bps tampering).
    /// 5. Splits funds directly `payer -> primary_recipient` and `payer -> fee_recipient` with
    ///    zero contract custody.
    #[allow(clippy::too_many_arguments)]
    pub fn pay_muxed_route(
        env: Env,
        payer: Address,
        muxed_destination: MuxedAddress,
        token: Address,
        amount: i128,
        primary_recipient: Address,
        fee_recipient: Address,
        fee_bps: u32,
        salt: BytesN<32>,
        oracles: Vec<Address>,
        fx_asset: Sep40Asset,
        max_staleness_secs: u64,
        max_deviation_bps: u32,
    ) -> Result<CheckoutRoute, ClearMuxError> {
        payer.require_auth();

        if amount <= 0 || fee_bps > MAX_BPS {
            return Err(ClearMuxError::InvalidAmountOrSplit);
        }

        let decoded = extract_verified_mux_id(&env, &muxed_destination)?;
        let mux_id = decoded.mux_id;

        let mut route = read_route(&env, mux_id).ok_or(ClearMuxError::RouteNotFound)?;

        match route.status {
            RouteStatus::Paid => return Err(ClearMuxError::RouteAlreadyPaid),
            RouteStatus::Cancelled => return Err(ClearMuxError::RouteCancelled),
            RouteStatus::Open => {}
            RouteStatus::Unopened => return Err(ClearMuxError::InvalidState),
        }

        let now = env.ledger().timestamp();
        if now > route.expires_at {
            return Err(ClearMuxError::RouteExpired);
        }
        if route.token != token {
            return Err(ClearMuxError::TokenMismatch);
        }
        if route.expected_amount != amount {
            return Err(ClearMuxError::AmountMismatch);
        }

        // Enforce SEP-40 / Reflector live USD price floor when configured on the route
        if route.min_usd_price_14dec > 0 {
            let quote = evaluate_fx_price_guard(
                &env,
                &oracles,
                &fx_asset,
                max_staleness_secs,
                max_deviation_bps,
            )?;
            if quote.median_price < route.min_usd_price_14dec {
                return Err(ClearMuxError::BelowUsdFloor);
            }
        }

        // Verify Protocol 25 BN254 Poseidon2 split pre-image
        let computed = Self::compute_split_commitment(
            env.clone(),
            primary_recipient.clone(),
            fee_recipient.clone(),
            fee_bps,
            salt,
        )?;
        if computed != route.split_commitment {
            return Err(ClearMuxError::SplitProofInvalid);
        }

        // Atomic non-custodial revenue split
        let fee_amount = (amount * (fee_bps as i128)) / (MAX_BPS as i128);
        let primary_amount = amount - fee_amount;

        let token_client = token::Client::new(&env, &token);
        if primary_amount > 0 {
            token_client.transfer(&payer, &primary_recipient, &primary_amount);
        }
        if fee_amount > 0 {
            token_client.transfer(&payer, &fee_recipient, &fee_amount);
        }

        route.status = RouteStatus::Paid;
        route.paid_at = now;
        route.payer = Some(payer.clone());
        write_route(&env, &route);

        let mut stats = load_stats(&env);
        stats.total_paid += 1;
        stats.total_volume_stroops += amount;
        save_stats(&env, &stats);

        RoutePaid {
            mux_id,
            payer,
            amount,
            paid_at: now,
        }
        .publish(&env);

        Ok(route)
    }

    /// Merchant voids an unpaid checkout route. Once paid, routes are immutable.
    pub fn cancel_route(
        env: Env,
        merchant: Address,
        mux_id: u64,
    ) -> Result<CheckoutRoute, ClearMuxError> {
        merchant.require_auth();

        let mut route = read_route(&env, mux_id).ok_or(ClearMuxError::RouteNotFound)?;
        if route.merchant != merchant {
            return Err(ClearMuxError::UnauthorizedMerchant);
        }

        match route.status {
            RouteStatus::Open => {}
            RouteStatus::Paid => return Err(ClearMuxError::RouteAlreadyPaid),
            RouteStatus::Cancelled => return Err(ClearMuxError::RouteCancelled),
            RouteStatus::Unopened => return Err(ClearMuxError::InvalidState),
        }

        let now = env.ledger().timestamp();
        route.status = RouteStatus::Cancelled;
        write_route(&env, &route);

        let mut stats = load_stats(&env);
        stats.total_cancelled += 1;
        save_stats(&env, &stats);

        RouteCancelledEvent {
            mux_id,
            merchant,
            cancelled_at: now,
        }
        .publish(&env);

        Ok(route)
    }

    /// Multi-Oracle SEP-40 / Reflector Price & Staleness Guard.
    pub fn quote_fx_price_guard(
        env: Env,
        oracles: Vec<Address>,
        asset: Sep40Asset,
        max_staleness_secs: u64,
        max_deviation_bps: u32,
    ) -> Result<GuardedFxQuote, ClearMuxError> {
        bump_instance(&env);
        evaluate_fx_price_guard(
            &env,
            &oracles,
            &asset,
            max_staleness_secs,
            max_deviation_bps,
        )
    }

    /// Protocol 30 CAP-0084 `W...` address validator and decoder.
    pub fn verify_mux_target(
        env: Env,
        muxed_destination: MuxedAddress,
    ) -> Result<DecodedMuxTarget, ClearMuxError> {
        bump_instance(&env);
        extract_verified_mux_id(&env, &muxed_destination)
    }

    /// O(1) checkout route status lookup.
    pub fn check_route_status(env: Env, mux_id: u64) -> RouteStatus {
        read_route(&env, mux_id)
            .map(|r| r.status)
            .unwrap_or(RouteStatus::Unopened)
    }

    /// Returns the public checkout route metadata (never exposes recipients or split bps).
    pub fn get_route(env: Env, mux_id: u64) -> Option<CheckoutRoute> {
        read_route(&env, mux_id)
    }

    /// Returns aggregate router statistics.
    pub fn get_stats(env: Env) -> RouterStats {
        load_stats(&env)
    }
}
