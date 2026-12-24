use soroban_sdk::contracterror;

/// Deterministic on-chain error codes returned by ClearMux.
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum ClearMuxError {
    /// An invoice with this BN254 Poseidon2 fingerprint already exists.
    InvoiceAlreadyRegistered = 1,
    /// No invoice record exists for the given fingerprint.
    InvoiceNotFound = 2,
    /// The operation is invalid for the invoice's current lifecycle state.
    InvalidState = 3,
    /// Another lender has already financed this invoice (double-financing blocked).
    AlreadyFinanced = 4,
    /// Amount or face value must be strictly positive.
    InvalidAmount = 5,
    /// Supplier, buyer, and lender must be distinct accounts.
    SamePartyNotAllowed = 6,
    /// Settlement target is not a valid Protocol 30 `W...` muxed address for this contract.
    InvalidMuxedAddress = 7,
    /// No financed invoice is bound to the supplied 64-bit mux ID.
    MuxIdNotFound = 8,
    /// Settlement token does not match the token advanced during financing.
    TokenMismatch = 9,
    /// Invoice has already been settled.
    AlreadySettled = 10,
    /// Caller is not authorized to perform this role transition.
    UnauthorizedParty = 11,
    /// Invoice has been cancelled prior to financing.
    InvoiceCancelled = 12,
    /// SEP-40 oracle returned `None` or zero/negative price, or empty oracle list supplied.
    OraclePriceUnavailable = 13,
    /// SEP-40 oracle observation is older than `max_staleness_secs`.
    OraclePriceStale = 14,
    /// Multi-oracle price spread exceeds `max_deviation_bps`.
    OracleDeviationTooHigh = 15,
}
