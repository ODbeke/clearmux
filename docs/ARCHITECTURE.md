# ClearMux Architecture

ClearMux turns a single deployed Soroban smart contract into $2^{64}$ self-routing `W...` checkout addresses while keeping downstream revenue splits private and enforcing a live USD floor at settlement.

## End-to-End Sequence

```mermaid
sequenceDiagram
    participant M as Merchant
    participant C as ClearMux Router (Protocol 30)
    participant R as Reflector SEP-40 Oracle
    participant P as Payer / Agent
    participant W as Primary & Desk Recipients

    M->>C: compute_split_commitment(primary, desk, fee_bps, salt) [CAP-0075 Poseidon2]
    M->>C: open_route(merchant, token, amount, split_commitment, min_usd_floor, expires_at)
    C-->>M: Returns mux_id -> Protocol 30 W... checkout address [CAP-0084]
    P->>C: pay_muxed_route(payer, W... muxed_destination, amount, proof...)
    C->>R: lastprice(XLM) -> checks freshness & median >= min_usd_floor
    C-->>W: Atomic SAC transfers (primary_share + fee_share, 0 custody)
    P->>C: Replay pay_muxed_route(same W...)
    C--xP: REVERT Error(Contract, #3) [RouteAlreadyPaid]
```

## Route State Machine

```mermaid
stateDiagram-v2
    [*] --> Open: open_route (Merchant)
    Open --> Cancelled: cancel_route (Merchant)
    Open --> Paid: pay_muxed_route (via Protocol 30 W... Address)
    Cancelled --> [*]
    Paid --> [*]
```
