use soroban_sdk::{contracttype, Address, BytesN, Symbol};

/// Lifecycle state of a Poseidon2-committed invoice.
#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum InvoiceStatus {
    Unregistered = 0,
    Registered = 1,
    BuyerAttested = 2,
    Financed = 3,
    Settled = 4,
    Cancelled = 5,
}

/// Public audit record stored under `DataKey::Invoice(fingerprint)`.
///
/// Contains zero plaintext invoice numbers, buyer names, face values,
/// or lender discount rates.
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

/// Aggregate registry lifecycle metrics.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RegistryStats {
    pub total_registered: u64,
    pub total_attested: u64,
    pub total_financed: u64,
    pub total_settled: u64,
    pub total_cancelled: u64,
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

/// Median-aggregated, staleness-checked FX oracle quote.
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

/// Contract storage keys.
///
/// Per Protocol 30 CAP-0084 guidelines, `MuxedAddress` is never used as a storage key;
/// we index by the extracted `u64` mux identifier instead.
#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Invoice(BytesN<32>),
    MuxIndex(u64),
    NextMuxId,
    Stats,
}
