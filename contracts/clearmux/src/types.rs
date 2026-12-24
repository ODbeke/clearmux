use soroban_sdk::{contracttype, Address, BytesN, Symbol};

/// Lifecycle state of a virtual Protocol 30 `W...` checkout route.
#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum RouteStatus {
    Unopened = 0,
    Open = 1,
    Paid = 2,
    Cancelled = 3,
}

/// On-chain record stored per 64-bit `mux_id`.
///
/// Stores only the 32-byte BN254 Poseidon2 `split_commitment` — never the
/// downstream recipient addresses or platform take-rate (`fee_bps`).
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CheckoutRoute {
    pub mux_id: u64,
    pub merchant: Address,
    pub token: Address,
    pub expected_amount: i128,
    pub min_usd_price_14dec: i128,
    pub split_commitment: BytesN<32>,
    pub status: RouteStatus,
    pub created_at: u64,
    pub expires_at: u64,
    pub paid_at: u64,
    pub payer: Option<Address>,
}

/// Aggregate router counters.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RouterStats {
    pub total_opened: u64,
    pub total_paid: u64,
    pub total_cancelled: u64,
    pub total_volume_stroops: i128,
}

/// Decoded components of a Protocol 30 `MuxedAddress` targeting ClearMux.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct DecodedMuxTarget {
    pub base_contract: Address,
    pub mux_id: u64,
}

/// SEP-40 / Reflector compatible asset identifier.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Sep40Asset {
    Stellar(Address),
    Other(Symbol),
}

/// SEP-40 / Reflector `lastprice` return payload.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Sep40PriceData {
    pub price: i128,
    pub timestamp: u64,
}

/// Median-aggregated, staleness-checked FX/asset oracle quote.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct GuardedFxQuote {
    pub median_price: i128,
    pub min_price: i128,
    pub max_price: i128,
    pub spread_bps: u32,
    pub oldest_timestamp: u64,
    pub sources_checked: u32,
}

/// Storage keys. Per CAP-0084, `MuxedAddress` is never used directly as a key;
/// routes are indexed by their extracted `u64` mux ID.
#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Route(u64),
    NextMuxId,
    Stats,
}
