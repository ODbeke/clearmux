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

use soroban_sdk::{contract, contractimpl, token, Address, BytesN, Env, MuxedAddress, Vec};

use errors::ClearMuxError;
use events::{
    InvoiceAttested, InvoiceCancelledEvent, InvoiceFinanced, InvoiceRegistered, InvoiceSettled,
};
use mux::extract_verified_mux_id;
use oracle::evaluate_fx_price_guard;
use poseidon::{bytes32_to_field, poseidon2_hash_4, u128_to_field};
use storage::{
    allocate_next_mux_id, bind_mux_id, bump_instance, has_invoice, load_stats,
    lookup_fingerprint_by_mux, read_invoice, save_stats, write_invoice,
};
use types::{
    DecodedMuxTarget, GuardedFxQuote, InvoiceRecord, InvoiceStatus, RegistryStats, Sep40Asset,
};

/// Domain separation tags for Protocol 25 BN254 Poseidon2 commitments.
pub const DOMAIN_INVOICE_FINGERPRINT: u32 = 0x434D_0001;
pub const DOMAIN_TERMS_COMMITMENT: u32 = 0x434D_0002;

#[contract]
pub struct ClearMuxContract;

#[contractimpl]
impl ClearMuxContract {
    /// Computes a deterministic BN254 Poseidon2 invoice fingerprint using Protocol 25's
    /// native `poseidon2_permutation` host function.
    pub fn compute_invoice_fingerprint(
        env: Env,
        invoice_ref_hash: BytesN<32>,
        buyer_ref_hash: BytesN<32>,
        face_value_stroops: i128,
        due_date: u64,
    ) -> Result<BytesN<32>, ClearMuxError> {
        if face_value_stroops <= 0 {
            return Err(ClearMuxError::InvalidAmount);
        }
        let f_inv = bytes32_to_field(&env, &invoice_ref_hash);
        let f_buyer = bytes32_to_field(&env, &buyer_ref_hash);
        let f_amt = u128_to_field(&env, face_value_stroops as u128);
        let f_due = u128_to_field(&env, due_date as u128);

        Ok(poseidon2_hash_4(
            &env,
            DOMAIN_INVOICE_FINGERPRINT,
            f_inv,
            f_buyer,
            f_amt,
            f_due,
        ))
    }

    /// Computes a salted BN254 Poseidon2 commitment over a lender's private financing terms.
    pub fn compute_terms_commitment(
        env: Env,
        fingerprint: BytesN<32>,
        advance_amount: i128,
        fee_bps: u32,
        salt: BytesN<32>,
    ) -> Result<BytesN<32>, ClearMuxError> {
        if advance_amount <= 0 {
            return Err(ClearMuxError::InvalidAmount);
        }
        let f_fp = bytes32_to_field(&env, &fingerprint);
        let f_adv = u128_to_field(&env, advance_amount as u128);
        let f_fee = u128_to_field(&env, fee_bps as u128);
        let f_salt = bytes32_to_field(&env, &salt);

        Ok(poseidon2_hash_4(
            &env,
            DOMAIN_TERMS_COMMITMENT,
            f_fp,
            f_adv,
            f_fee,
            f_salt,
        ))
    }

    /// Selective-disclosure audit helper: verifies whether `(advance_amount, fee_bps, salt)`
    /// matches the on-chain `terms_commitment` stored for a financed invoice.
    pub fn verify_terms_commitment(
        env: Env,
        fingerprint: BytesN<32>,
        advance_amount: i128,
        fee_bps: u32,
        salt: BytesN<32>,
    ) -> Result<bool, ClearMuxError> {
        let record = read_invoice(&env, &fingerprint).ok_or(ClearMuxError::InvoiceNotFound)?;
        let stored = match record.terms_commitment {
            Some(c) => c,
            None => return Ok(false),
        };
        let computed =
            Self::compute_terms_commitment(env, fingerprint, advance_amount, fee_bps, salt)?;
        Ok(stored == computed)
    }

    /// Multi-Oracle SEP-40 / Reflector FX Price Guard:
    /// Reads 1..=N SEP-40 oracle contracts, rejects stale feeds (`> max_staleness_secs`) or
    /// divergent feeds (`spread_bps > max_deviation_bps`), and returns the median price.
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

    /// Step 1: Supplier registers an invoice's Poseidon2 fingerprint on-chain.
    pub fn register_invoice(
        env: Env,
        supplier: Address,
        buyer: Address,
        fingerprint: BytesN<32>,
        due_date: u64,
    ) -> Result<InvoiceRecord, ClearMuxError> {
        supplier.require_auth();

        if supplier == buyer {
            return Err(ClearMuxError::SamePartyNotAllowed);
        }
        if has_invoice(&env, &fingerprint) {
            return Err(ClearMuxError::InvoiceAlreadyRegistered);
        }

        let now = env.ledger().timestamp();
        let record = InvoiceRecord {
            fingerprint: fingerprint.clone(),
            supplier: supplier.clone(),
            buyer: buyer.clone(),
            status: InvoiceStatus::Registered,
            due_date,
            registered_at: now,
            attested_at: 0,
            financed_at: 0,
            settled_at: 0,
            lender: None,
            token: None,
            terms_commitment: None,
            repayment_mux_id: 0,
        };

        write_invoice(&env, &fingerprint, &record);

        let mut stats = load_stats(&env);
        stats.total_registered += 1;
        save_stats(&env, &stats);

        InvoiceRegistered {
            fingerprint,
            supplier,
            buyer,
            due_date,
        }
        .publish(&env);

        Ok(record)
    }

    /// Step 2: Buyer attests that the committed invoice is genuine and payable.
    pub fn attest_invoice(
        env: Env,
        buyer: Address,
        fingerprint: BytesN<32>,
    ) -> Result<InvoiceRecord, ClearMuxError> {
        buyer.require_auth();

        let mut record = read_invoice(&env, &fingerprint).ok_or(ClearMuxError::InvoiceNotFound)?;

        if record.buyer != buyer {
            return Err(ClearMuxError::UnauthorizedParty);
        }
        if record.status == InvoiceStatus::Cancelled {
            return Err(ClearMuxError::InvoiceCancelled);
        }
        if record.status != InvoiceStatus::Registered {
            return Err(ClearMuxError::InvalidState);
        }

        let now = env.ledger().timestamp();
        record.status = InvoiceStatus::BuyerAttested;
        record.attested_at = now;
        write_invoice(&env, &fingerprint, &record);

        let mut stats = load_stats(&env);
        stats.total_attested += 1;
        save_stats(&env, &stats);

        InvoiceAttested {
            fingerprint,
            buyer,
            attested_at: now,
        }
        .publish(&env);

        Ok(record)
    }

    /// Pre-financing cancellation by supplier or buyer.
    pub fn cancel_invoice(
        env: Env,
        caller: Address,
        fingerprint: BytesN<32>,
    ) -> Result<InvoiceRecord, ClearMuxError> {
        caller.require_auth();

        let mut record = read_invoice(&env, &fingerprint).ok_or(ClearMuxError::InvoiceNotFound)?;
        if caller != record.supplier && caller != record.buyer {
            return Err(ClearMuxError::UnauthorizedParty);
        }

        match record.status {
            InvoiceStatus::Registered | InvoiceStatus::BuyerAttested => {}
            InvoiceStatus::Financed => return Err(ClearMuxError::AlreadyFinanced),
            InvoiceStatus::Settled => return Err(ClearMuxError::AlreadySettled),
            InvoiceStatus::Cancelled => return Err(ClearMuxError::InvoiceCancelled),
            InvoiceStatus::Unregistered => return Err(ClearMuxError::InvalidState),
        }

        let now = env.ledger().timestamp();
        record.status = InvoiceStatus::Cancelled;
        write_invoice(&env, &fingerprint, &record);

        let mut stats = load_stats(&env);
        stats.total_cancelled += 1;
        save_stats(&env, &stats);

        InvoiceCancelledEvent {
            fingerprint,
            cancelled_by: caller,
            cancelled_at: now,
        }
        .publish(&env);

        Ok(record)
    }

    /// Step 3: First lender to finance wins atomically and receives a dedicated
    /// Protocol 30 muxed contract repayment ID (`W...` address).
    pub fn finance_invoice(
        env: Env,
        lender: Address,
        fingerprint: BytesN<32>,
        token: Address,
        advance_amount: i128,
        terms_commitment: BytesN<32>,
    ) -> Result<InvoiceRecord, ClearMuxError> {
        Self::execute_financing(
            &env,
            lender,
            fingerprint,
            token,
            advance_amount,
            terms_commitment,
        )
    }

    /// Step 3 (FX-Guarded Variant): Verifies a live SEP-40 / Reflector oracle median &
    /// staleness guard for non-USD emerging-market receivables before advancing capital.
    pub fn finance_invoice_fx_guarded(
        env: Env,
        lender: Address,
        fingerprint: BytesN<32>,
        token: Address,
        advance_amount: i128,
        terms_commitment: BytesN<32>,
        oracles: Vec<Address>,
        fx_asset: Sep40Asset,
        max_staleness_secs: u64,
        max_deviation_bps: u32,
    ) -> Result<InvoiceRecord, ClearMuxError> {
        let _quote = evaluate_fx_price_guard(
            &env,
            &oracles,
            &fx_asset,
            max_staleness_secs,
            max_deviation_bps,
        )?;
        Self::execute_financing(
            &env,
            lender,
            fingerprint,
            token,
            advance_amount,
            terms_commitment,
        )
    }

    /// Step 4: Buyer settles the invoice by targeting its unique Protocol 30
    /// Muxed Contract Address (`W...`), which encodes `(contract_id, repayment_mux_id)`.
    pub fn settle_invoice(
        env: Env,
        buyer: Address,
        muxed_destination: MuxedAddress,
        token: Address,
        repayment_amount: i128,
    ) -> Result<InvoiceRecord, ClearMuxError> {
        buyer.require_auth();

        if repayment_amount <= 0 {
            return Err(ClearMuxError::InvalidAmount);
        }

        let decoded = extract_verified_mux_id(&env, &muxed_destination)?;
        let mux_id = decoded.mux_id;

        let fingerprint =
            lookup_fingerprint_by_mux(&env, mux_id).ok_or(ClearMuxError::MuxIdNotFound)?;

        let mut record = read_invoice(&env, &fingerprint).ok_or(ClearMuxError::InvoiceNotFound)?;

        if record.buyer != buyer {
            return Err(ClearMuxError::UnauthorizedParty);
        }
        if record.status == InvoiceStatus::Settled {
            return Err(ClearMuxError::AlreadySettled);
        }
        if record.status != InvoiceStatus::Financed {
            return Err(ClearMuxError::InvalidState);
        }

        let expected_token = record.token.clone().ok_or(ClearMuxError::InvalidState)?;
        if expected_token != token {
            return Err(ClearMuxError::TokenMismatch);
        }
        let winning_lender = record.lender.clone().ok_or(ClearMuxError::InvalidState)?;

        let token_client = token::Client::new(&env, &token);
        token_client.transfer(&buyer, &winning_lender, &repayment_amount);

        let now = env.ledger().timestamp();
        record.status = InvoiceStatus::Settled;
        record.settled_at = now;
        write_invoice(&env, &fingerprint, &record);

        let mut stats = load_stats(&env);
        stats.total_settled += 1;
        save_stats(&env, &stats);

        InvoiceSettled {
            fingerprint,
            buyer,
            lender: winning_lender,
            repayment_mux_id: mux_id,
            settled_at: now,
        }
        .publish(&env);

        Ok(record)
    }

    /// Protocol 30 CAP-0084 inspection helper.
    pub fn verify_mux_target(
        env: Env,
        muxed_destination: MuxedAddress,
    ) -> Result<DecodedMuxTarget, ClearMuxError> {
        bump_instance(&env);
        extract_verified_mux_id(&env, &muxed_destination)
    }

    /// O(1) pre-flight uniqueness check for any lender.
    pub fn check_status(env: Env, fingerprint: BytesN<32>) -> InvoiceStatus {
        read_invoice(&env, &fingerprint)
            .map(|r| r.status)
            .unwrap_or(InvoiceStatus::Unregistered)
    }

    /// Returns the public audit record for an invoice fingerprint.
    pub fn get_invoice(env: Env, fingerprint: BytesN<32>) -> Option<InvoiceRecord> {
        read_invoice(&env, &fingerprint)
    }

    /// Looks up an invoice record by its Protocol 30 muxed repayment ID.
    pub fn get_invoice_by_mux_id(env: Env, mux_id: u64) -> Option<InvoiceRecord> {
        let fingerprint = lookup_fingerprint_by_mux(&env, mux_id)?;
        read_invoice(&env, &fingerprint)
    }

    /// Returns aggregate registry counters.
    pub fn get_stats(env: Env) -> RegistryStats {
        load_stats(&env)
    }

    fn execute_financing(
        env: &Env,
        lender: Address,
        fingerprint: BytesN<32>,
        token: Address,
        advance_amount: i128,
        terms_commitment: BytesN<32>,
    ) -> Result<InvoiceRecord, ClearMuxError> {
        lender.require_auth();

        if advance_amount <= 0 {
            return Err(ClearMuxError::InvalidAmount);
        }

        let mut record = read_invoice(env, &fingerprint).ok_or(ClearMuxError::InvoiceNotFound)?;

        if lender == record.supplier || lender == record.buyer {
            return Err(ClearMuxError::SamePartyNotAllowed);
        }

        match record.status {
            InvoiceStatus::Financed => return Err(ClearMuxError::AlreadyFinanced),
            InvoiceStatus::Settled => return Err(ClearMuxError::AlreadySettled),
            InvoiceStatus::Cancelled => return Err(ClearMuxError::InvoiceCancelled),
            InvoiceStatus::BuyerAttested => {}
            _ => return Err(ClearMuxError::InvalidState),
        }

        let token_client = token::Client::new(env, &token);
        token_client.transfer(&lender, &record.supplier, &advance_amount);

        let mux_id = allocate_next_mux_id(env);

        let now = env.ledger().timestamp();
        record.status = InvoiceStatus::Financed;
        record.financed_at = now;
        record.lender = Some(lender.clone());
        record.token = Some(token);
        record.terms_commitment = Some(terms_commitment.clone());
        record.repayment_mux_id = mux_id;

        write_invoice(env, &fingerprint, &record);
        bind_mux_id(env, mux_id, &fingerprint);

        let mut stats = load_stats(env);
        stats.total_financed += 1;
        save_stats(env, &stats);

        InvoiceFinanced {
            fingerprint,
            lender,
            terms_commitment,
            repayment_mux_id: mux_id,
        }
        .publish(env);

        Ok(record)
    }
}
