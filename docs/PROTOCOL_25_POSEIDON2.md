# Protocol 25 ("X-Ray") BN254 Poseidon2 Design

ClearMux uses Stellar Protocol 25's native `CryptoHazmat::poseidon2_permutation` host function (CAP-0075) to achieve zero-knowledge-compatible commitment hashing directly inside Soroban without custom WASM big-integer overhead.

## Parameters
- **Prime Field:** `BN254` scalar field (`p = 21888242871839275222246405745257275088548364400416034343698204186575808495617`)
- **State Width (`t`):** `3` (1 capacity element + 2 rate elements)
- **S-Box Degree (`d`):** `5` (`x -> x^5`)
- **Full Rounds (`rounds_f`):** `8` (4 external initial + 4 external terminal)
- **Partial Rounds (`rounds_p`):** `56`
- **Internal Diagonal (`M_I - I`):** `[1, 1, 2]` (HorizenLabs BN254 `t = 3` Poseidon2 specification)

## Canonical Field Range Safety (`< 2^253 < p`)
`soroban-sdk` documents that any `U256` input exceeding the `BN254` modulus is silently reduced `mod p`, which could allow two distinct 256-bit pre-images `x` and `x + p` to collide. ClearMux clears the top 3 bits of byte `0` (`arr[0] &= 0x1F`) in `bytes32_to_field`, guaranteeing every input lies in `[0, 2^253 - 1]`, strictly below `p > 2^254`.

## Two-Block Sponge Construction
1. **Invoice Fingerprint (`DOMAIN_INVOICE_FINGERPRINT = 0x434D_0001`):**
   - Block 1 absorbs `[domain, field(sha256(invoice_ref)), field(sha256(buyer_ref))]`.
   - Block 2 absorbs `[perm1[0], field(face_value_stroops), field(due_date)]`.
   - Deterministic (unsalted) so any lender evaluating the same underlying receivable arrives at the exact same 32-byte uniqueness key.
2. **Terms Commitment (`DOMAIN_TERMS_COMMITMENT = 0x434D_0002`):**
   - Absorbs `(fingerprint, advance_amount, fee_bps, random_256bit_salt)`.
   - Salted so competing lenders cannot brute-force the winning lender's discount rate, while `verify_terms_commitment` enables O(1) selective disclosure to an authorized auditor.
