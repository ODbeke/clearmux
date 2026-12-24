use soroban_sdk::{BytesN, Env};

use crate::types::{DataKey, InvoiceRecord, RegistryStats};

/// Threshold (~30 days at ~5s ledgers) below which TTL is bumped.
const PERSISTENT_TTL_THRESHOLD: u32 = 518_400;
/// Target TTL (~90 days at ~5s ledgers) so active 30-90 day trade invoices stay live.
const PERSISTENT_TTL_EXTEND_TO: u32 = 1_555_200;

const INSTANCE_TTL_THRESHOLD: u32 = 103_680;
const INSTANCE_TTL_EXTEND_TO: u32 = 518_400;

pub const INITIAL_MUX_ID: u64 = 100_001;

pub fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(INSTANCE_TTL_THRESHOLD, INSTANCE_TTL_EXTEND_TO);
}

pub fn has_invoice(env: &Env, fingerprint: &BytesN<32>) -> bool {
    env.storage()
        .persistent()
        .has(&DataKey::Invoice(fingerprint.clone()))
}

pub fn read_invoice(env: &Env, fingerprint: &BytesN<32>) -> Option<InvoiceRecord> {
    let key = DataKey::Invoice(fingerprint.clone());
    let rec: Option<InvoiceRecord> = env.storage().persistent().get(&key);
    if rec.is_some() {
        env.storage().persistent().extend_ttl(
            &key,
            PERSISTENT_TTL_THRESHOLD,
            PERSISTENT_TTL_EXTEND_TO,
        );
    }
    rec
}

pub fn write_invoice(env: &Env, fingerprint: &BytesN<32>, record: &InvoiceRecord) {
    let key = DataKey::Invoice(fingerprint.clone());
    env.storage().persistent().set(&key, record);
    env.storage()
        .persistent()
        .extend_ttl(&key, PERSISTENT_TTL_THRESHOLD, PERSISTENT_TTL_EXTEND_TO);
}

pub fn bind_mux_id(env: &Env, mux_id: u64, fingerprint: &BytesN<32>) {
    let key = DataKey::MuxIndex(mux_id);
    env.storage().persistent().set(&key, fingerprint);
    env.storage()
        .persistent()
        .extend_ttl(&key, PERSISTENT_TTL_THRESHOLD, PERSISTENT_TTL_EXTEND_TO);
}

pub fn lookup_fingerprint_by_mux(env: &Env, mux_id: u64) -> Option<BytesN<32>> {
    let key = DataKey::MuxIndex(mux_id);
    let fp: Option<BytesN<32>> = env.storage().persistent().get(&key);
    if fp.is_some() {
        env.storage().persistent().extend_ttl(
            &key,
            PERSISTENT_TTL_THRESHOLD,
            PERSISTENT_TTL_EXTEND_TO,
        );
    }
    fp
}

pub fn allocate_next_mux_id(env: &Env) -> u64 {
    let next: u64 = env
        .storage()
        .instance()
        .get(&DataKey::NextMuxId)
        .unwrap_or(INITIAL_MUX_ID);
    env.storage().instance().set(&DataKey::NextMuxId, &(next + 1));
    bump_instance(env);
    next
}

pub fn load_stats(env: &Env) -> RegistryStats {
    env.storage()
        .instance()
        .get(&DataKey::Stats)
        .unwrap_or(RegistryStats {
            total_registered: 0,
            total_attested: 0,
            total_financed: 0,
            total_settled: 0,
            total_cancelled: 0,
        })
}

pub fn save_stats(env: &Env, stats: &RegistryStats) {
    env.storage().instance().set(&DataKey::Stats, stats);
    bump_instance(env);
}
