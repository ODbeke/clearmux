use soroban_sdk::{contractevent, Address, BytesN};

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

#[contractevent]
pub struct InvoiceCancelledEvent {
    #[topic]
    pub fingerprint: BytesN<32>,
    pub cancelled_by: Address,
    pub cancelled_at: u64,
}
