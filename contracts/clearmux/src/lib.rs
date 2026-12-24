#![no_std]

mod poseidon;
#[cfg(test)]
mod test;

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, BytesN, Env,
    MuxedAddress,
};

use poseidon::{bytes32_to_field, poseidon2_hash_4, u128_to_field};

/// Domain separation tags for Protocol 25 BN254 Poseidon2 commitments.
const DOMAIN_INVOICE_FINGERPRINT: u32 = 0x434D_0001;
const DOMAIN_TERMS_COMMITMENT: u32 = 0x434D_0002;
const INITIAL_MUX_ID: u64 = 100_001;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum ClearMuxError {
    InvoiceAlreadyRegistered = 1,
    InvoiceNotFound = 2,
    InvalidState = 3,
    AlreadyFinanced = 4,
    InvalidAmount = 5,
    SamePartyNotAllowed = 6,
    InvalidMuxedAddress = 7,
    MuxIdNotFound = 8,
    TokenMismatch = 9,
    AlreadySettled = 10,
    UnauthorizedParty = 11,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum InvoiceStatus {
    Unregistered = 0,
    Registered = 1,
    BuyerAttested = 2,
    Financed = 3,
    Settled = 4,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct InvoiceRecord {
    pub fingerprint: BytesN<32>,
    pub supplier: Address,
    pub buyer: Address,
    pub status: InvoiceStatus,
    pub due_date: u64,
    pub registered_at: u64,
    pub attested_at: u64,
    pub financed_at: u64,
    pub settled_at: u64,
    pub lender: Option<Address>,
    pub token: Option<Address>,
    pub terms_commitment: Option<BytesN<32>>,
    pub repayment_mux_id: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RegistryStats {
    pub total_registered: u64,
    pub total_attested: u64,
    pub total_financed: u64,
    pub total_settled: u64,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    /// Keyed by 32-byte BN254 Poseidon2 invoice fingerprint.
    Invoice(BytesN<32>),
    /// Maps Protocol 30 muxed contract ID (`u64`) -> invoice fingerprint.
    /// Per CAP-0084, `MuxedAddress` is never used directly as a storage key.
    MuxIndex(u64),
    /// Monotonic counter for assigning unique 64-bit muxed repayment IDs.
    NextMuxId,
    /// Aggregate lifecycle counters.
    Stats,
}

#[contractevent]
pub struct InvoiceRegistered {
    #[topic]
    pub fingerprint: BytesN<32>,
    pub supplier: Address,
    pub buyer: Address,
    pub due_date: u64,
}

#[contractevent]
pub struct InvoiceAttested {
    #[topic]
    pub fingerprint: BytesN<32>,
    pub buyer: Address,
    pub attested_at: u64,
}

#[contractevent]
pub struct InvoiceFinanced {
    #[topic]
    pub fingerprint: BytesN<32>,
    pub lender: Address,
    pub terms_commitment: BytesN<32>,
    pub repayment_mux_id: u64,
}

#[contractevent]
pub struct InvoiceSettled {
    #[topic]
    pub fingerprint: BytesN<32>,
    pub buyer: Address,
    pub lender: Address,
    pub repayment_mux_id: u64,
    pub settled_at: u64,
}

#[contract]
pub struct ClearMuxContract;

#[contractimpl]
impl ClearMuxContract {
    /// Computes a deterministic BN254 Poseidon2 invoice fingerprint using Protocol 25's
    /// native `poseidon2_permutation` host function.
    ///
    /// None of the plaintext invoice details (invoice number, buyer ref, face value,
    /// due date) are stored on-chain — only the resulting 32-byte commitment.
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

    /// Computes a salted BN254 Poseidon2 commitment over a lender's private financing terms
    /// so competing lenders cannot see the winning lender's advance rate or fee.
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

        let key = DataKey::Invoice(fingerprint.clone());
        if env.storage().persistent().has(&key) {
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

        env.storage().persistent().set(&key, &record);

        let mut stats = Self::load_stats(&env);
        stats.total_registered += 1;
        env.storage().instance().set(&DataKey::Stats, &stats);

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

        let key = DataKey::Invoice(fingerprint.clone());
        let mut record: InvoiceRecord = env
            .storage()
            .persistent()
            .get(&key)
            .ok_or(ClearMuxError::InvoiceNotFound)?;

        if record.buyer != buyer {
            return Err(ClearMuxError::UnauthorizedParty);
        }
        if record.status != InvoiceStatus::Registered {
            return Err(ClearMuxError::InvalidState);
        }

        let now = env.ledger().timestamp();
        record.status = InvoiceStatus::BuyerAttested;
        record.attested_at = now;
        env.storage().persistent().set(&key, &record);

        let mut stats = Self::load_stats(&env);
        stats.total_attested += 1;
        env.storage().instance().set(&DataKey::Stats, &stats);

        InvoiceAttested {
            fingerprint,
            buyer,
            attested_at: now,
        }
        .publish(&env);

        Ok(record)
    }

    /// Step 3: First lender to finance wins atomically and receives a dedicated
    /// Protocol 30 muxed contract repayment ID (`W...` address).
    ///
    /// Any second lender attempting to finance the same `fingerprint` is deterministically
    /// rejected with `ClearMuxError::AlreadyFinanced` without learning Lender 1's terms.
    pub fn finance_invoice(
        env: Env,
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

        let key = DataKey::Invoice(fingerprint.clone());
        let mut record: InvoiceRecord = env
            .storage()
            .persistent()
            .get(&key)
            .ok_or(ClearMuxError::InvoiceNotFound)?;

        if lender == record.supplier || lender == record.buyer {
            return Err(ClearMuxError::SamePartyNotAllowed);
        }

        match record.status {
            InvoiceStatus::Financed => return Err(ClearMuxError::AlreadyFinanced),
            InvoiceStatus::Settled => return Err(ClearMuxError::AlreadySettled),
            InvoiceStatus::BuyerAttested => {}
            _ => return Err(ClearMuxError::InvalidState),
        }

        // Atomic principal advance from winning lender directly to supplier
        let token_client = token::Client::new(&env, &token);
        token_client.transfer(&lender, &record.supplier, &advance_amount);

        // Assign unique 64-bit mux ID for Protocol 30 `W...` muxed contract repayment routing
        let mux_id: u64 = env
            .storage()
            .instance()
            .get(&DataKey::NextMuxId)
            .unwrap_or(INITIAL_MUX_ID);
        env.storage()
            .instance()
            .set(&DataKey::NextMuxId, &(mux_id + 1));

        let now = env.ledger().timestamp();
        record.status = InvoiceStatus::Financed;
        record.financed_at = now;
        record.lender = Some(lender.clone());
        record.token = Some(token);
        record.terms_commitment = Some(terms_commitment.clone());
        record.repayment_mux_id = mux_id;

        env.storage().persistent().set(&key, &record);
        env.storage()
            .persistent()
            .set(&DataKey::MuxIndex(mux_id), &fingerprint);

        let mut stats = Self::load_stats(&env);
        stats.total_financed += 1;
        env.storage().instance().set(&DataKey::Stats, &stats);

        InvoiceFinanced {
            fingerprint,
            lender,
            terms_commitment,
            repayment_mux_id: mux_id,
        }
        .publish(&env);

        Ok(record)
    }

    /// Step 4: Buyer settles the invoice by targeting its unique Protocol 30
    /// Muxed Contract Address (`W...`), which encodes `(contract_id, repayment_mux_id)`.
    ///
    /// ClearMux extracts the base address and 64-bit mux ID via `MuxedAddress::address()`
    /// and `MuxedAddress::id()`, verifies it targets this contract, and routes the repayment
    /// directly to the winning lender.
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

        // Protocol 30 CAP-0084: verify the base address of `W...` is this contract
        if muxed_destination.address() != env.current_contract_address() {
            return Err(ClearMuxError::InvalidMuxedAddress);
        }
        let mux_id = muxed_destination
            .id()
            .ok_or(ClearMuxError::InvalidMuxedAddress)?;

        let fingerprint: BytesN<32> = env
            .storage()
            .persistent()
            .get(&DataKey::MuxIndex(mux_id))
            .ok_or(ClearMuxError::MuxIdNotFound)?;

        let key = DataKey::Invoice(fingerprint.clone());
        let mut record: InvoiceRecord = env
            .storage()
            .persistent()
            .get(&key)
            .ok_or(ClearMuxError::InvoiceNotFound)?;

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

        // Route repayment atomically from buyer to winning lender
        let token_client = token::Client::new(&env, &token);
        token_client.transfer(&buyer, &winning_lender, &repayment_amount);

        let now = env.ledger().timestamp();
        record.status = InvoiceStatus::Settled;
        record.settled_at = now;
        env.storage().persistent().set(&key, &record);

        let mut stats = Self::load_stats(&env);
        stats.total_settled += 1;
        env.storage().instance().set(&DataKey::Stats, &stats);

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

    /// O(1) pre-flight uniqueness check for any lender.
    pub fn check_status(env: Env, fingerprint: BytesN<32>) -> InvoiceStatus {
        env.storage()
            .persistent()
            .get::<DataKey, InvoiceRecord>(&DataKey::Invoice(fingerprint))
            .map(|r| r.status)
            .unwrap_or(InvoiceStatus::Unregistered)
    }

    /// Returns the public audit record for an invoice fingerprint (never contains plaintext amounts/terms).
    pub fn get_invoice(env: Env, fingerprint: BytesN<32>) -> Option<InvoiceRecord> {
        env.storage()
            .persistent()
            .get(&DataKey::Invoice(fingerprint))
    }

    /// Looks up an invoice record by its Protocol 30 muxed repayment ID.
    pub fn get_invoice_by_mux_id(env: Env, mux_id: u64) -> Option<InvoiceRecord> {
        let fingerprint: BytesN<32> = env.storage().persistent().get(&DataKey::MuxIndex(mux_id))?;
        env.storage()
            .persistent()
            .get(&DataKey::Invoice(fingerprint))
    }

    /// Returns aggregate registry counters.
    pub fn get_stats(env: Env) -> RegistryStats {
        Self::load_stats(&env)
    }

    fn load_stats(env: &Env) -> RegistryStats {
        env.storage()
            .instance()
            .get(&DataKey::Stats)
            .unwrap_or(RegistryStats {
                total_registered: 0,
                total_attested: 0,
                total_financed: 0,
                total_settled: 0,
            })
    }
}
