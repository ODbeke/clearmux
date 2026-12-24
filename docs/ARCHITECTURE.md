# ClearMux Architecture

ClearMux eliminates double-financing fraud in emerging-market SME invoice factoring while keeping commercial deal terms off the public ledger. It combines two 2026 Stellar protocol upgrades inside a single 17.8 KB Soroban contract:

- **Protocol 25 ("X-Ray" / CAP-0075):** Native `poseidon2_permutation` over `BN254` for deterministic invoice fingerprints and salted lender terms commitments.
- **Protocol 30 ("Bell" / CAP-0084):** `MuxedAddress` (`W...`) virtual sub-addressing so a single deployed contract assigns every financed receivable its own deterministic repayment address.

## End-to-End Sequence

```mermaid
sequenceDiagram
    participant S as Supplier (SME)
    participant B as Buyer (Debtor)
    participant C as ClearMux Contract (Protocol 30)
    participant LA as Lender A (Winner)
    participant LB as Lender B (Competitor)

    S->>C: compute_invoice_fingerprint() [CAP-0075 Poseidon2]
    S->>C: register_invoice(supplier, buyer, fingerprint, due_date)
    B->>C: attest_invoice(buyer, fingerprint)
    LA->>C: finance_invoice(lenderA, fingerprint, token, advance, terms_commitment)
    C-->>S: Atomic SAC transfer (advance_amount)
    C-->>LA: Assigns repayment_mux_id -> Protocol 30 W... address
    LB->>C: finance_invoice(lenderB, fingerprint, ...)
    C--xLB: REVERT Error(Contract, #4) [AlreadyFinanced]
    B->>C: settle_invoice(buyer, W... muxed_destination, token, face_value)
    C-->>LA: Atomic SAC transfer (repayment_amount)
```

## Invoice Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Registered: register_invoice (Supplier)
    Registered --> Cancelled: cancel_invoice (Supplier or Buyer)
    Registered --> BuyerAttested: attest_invoice (Buyer)
    BuyerAttested --> Cancelled: cancel_invoice (Supplier or Buyer)
    BuyerAttested --> Financed: finance_invoice (First Lender Wins)
    Financed --> Settled: settle_invoice (via Protocol 30 W... Address)
    Cancelled --> [*]
    Settled --> [*]
```
