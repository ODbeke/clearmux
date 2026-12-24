use soroban_sdk::{contractevent, Address, BytesN};

#[contractevent]
pub struct RouteOpened {
    #[topic]
    pub mux_id: u64,
    pub merchant: Address,
    pub token: Address,
    pub expected_amount: i128,
    pub split_commitment: BytesN<32>,
    pub expires_at: u64,
}

#[contractevent]
pub struct RoutePaid {
    #[topic]
    pub mux_id: u64,
    pub payer: Address,
    pub amount: i128,
    pub paid_at: u64,
}

#[contractevent]
pub struct RouteCancelledEvent {
    #[topic]
    pub mux_id: u64,
    pub merchant: Address,
    pub cancelled_at: u64,
}
