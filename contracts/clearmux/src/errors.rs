use soroban_sdk::contracterror;

/// Deterministic on-chain error codes returned by ClearMux.
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum ClearMuxError {
    /// No checkout route exists for the extracted 64-bit mux ID.
    RouteNotFound = 1,
    /// Operation is invalid for the route's current state.
    InvalidState = 2,
    /// This `W...` checkout route has already been paid (double-payment blocked).
    RouteAlreadyPaid = 3,
    /// Route was voided by the merchant prior to payment.
    RouteCancelled = 4,
    /// Checkout route past its `expires_at` ledger timestamp.
    RouteExpired = 5,
    /// Amount must be strictly positive, or `fee_bps` exceeds `10_000`.
    InvalidAmountOrSplit = 6,
    /// Payment amount does not match the route's `expected_amount`.
    AmountMismatch = 7,
    /// Payment token does not match the route's settlement token.
    TokenMismatch = 8,
    /// Target is not a valid Protocol 30 `W...` muxed address for this contract.
    InvalidMuxedAddress = 9,
    /// Caller is not the merchant who opened this route.
    UnauthorizedMerchant = 10,
    /// Disclosed recipients/split/salt do not match the route's Poseidon2 commitment.
    SplitProofInvalid = 11,
    /// SEP-40 oracle returned `None` or non-positive price.
    OraclePriceUnavailable = 12,
    /// SEP-40 oracle observation is older than `max_staleness_secs`.
    OraclePriceStale = 13,
    /// Multi-oracle price spread exceeds `max_deviation_bps`.
    OracleDeviationTooHigh = 14,
    /// Live SEP-40 asset price is below the route's required `min_usd_price_14dec` floor.
    BelowUsdFloor = 15,
}
