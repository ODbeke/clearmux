# ClearMux On-Chain Error Codes (`ClearMuxError`)

| Code | Variant | Meaning |
| --- | --- | --- |
| `#1` | `InvoiceAlreadyRegistered` | Duplicate Poseidon2 fingerprint registration rejected |
| `#2` | `InvoiceNotFound` | Fingerprint does not exist in persistent storage |
| `#3` | `InvalidState` | Transition invalid for current `InvoiceStatus` |
| `#4` | `AlreadyFinanced` | **Double-financing attempt blocked** |
| `#5` | `InvalidAmount` | Face value, advance, or repayment must be `> 0` |
| `#6` | `SamePartyNotAllowed` | Supplier, buyer, and lender must be distinct addresses |
| `#7` | `InvalidMuxedAddress` | Target is not a valid `W...` address for this contract |
| `#8` | `MuxIdNotFound` | No financed invoice is bound to `mux_id` |
| `#9` | `TokenMismatch` | Repayment SAC differs from the financed advance SAC |
| `#10` | `AlreadySettled` | Invoice has already been repaid |
| `#11` | `UnauthorizedParty` | Caller lacks role permission for this invoice |
| `#12` | `InvoiceCancelled` | Invoice was cancelled prior to financing |
