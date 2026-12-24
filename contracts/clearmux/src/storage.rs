use soroban_sdk::Env;

use crate::types::{CheckoutRoute, DataKey, RouterStats};

/// Bump threshold (~30 days at ~5s ledgers).
const PERSISTENT_TTL_THRESHOLD: u32 = 518_400;
/// Extend target (~90 days at ~5s ledgers).
const PERSISTENT_TTL_EXTEND_TO: u32 = 1_555_200;

const INSTANCE_TTL_THRESHOLD: u32 = 103_680;
const INSTANCE_TTL_EXTEND_TO: u32 = 518_400;

pub const INITIAL_MUX_ID: u64 = 100_001;

pub fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(INSTANCE_TTL_THRESHOLD, INSTANCE_TTL_EXTEND_TO);
}

pub fn read_route(env: &Env, mux_id: u64) -> Option<CheckoutRoute> {
    let key = DataKey::Route(mux_id);
    let route: Option<CheckoutRoute> = env.storage().persistent().get(&key);
    if route.is_some() {
        env.storage().persistent().extend_ttl(
            &key,
            PERSISTENT_TTL_THRESHOLD,
            PERSISTENT_TTL_EXTEND_TO,
        );
    }
    route
}

pub fn write_route(env: &Env, route: &CheckoutRoute) {
    let key = DataKey::Route(route.mux_id);
    env.storage().persistent().set(&key, route);
    env.storage()
        .persistent()
        .extend_ttl(&key, PERSISTENT_TTL_THRESHOLD, PERSISTENT_TTL_EXTEND_TO);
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

pub fn load_stats(env: &Env) -> RouterStats {
    env.storage()
        .instance()
        .get(&DataKey::Stats)
        .unwrap_or(RouterStats {
            total_opened: 0,
            total_paid: 0,
            total_cancelled: 0,
            total_volume_stroops: 0,
        })
}

pub fn save_stats(env: &Env, stats: &RouterStats) {
    env.storage().instance().set(&DataKey::Stats, stats);
    bump_instance(env);
}
