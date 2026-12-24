# Protocol 25 ("X-Ray") BN254 Poseidon2 Split Commitments

ClearMux uses Stellar Protocol 25's native `CryptoHazmat::poseidon2_permutation` host function (CAP-0075) to seal downstream recipient addresses and platform fee percentages (`fee_bps`) while a checkout route is open.

## Parameters
- **Prime Field:** `BN254` scalar field (`p = 21888242871839275222246405745257275088548364400416034343698204186575808495617`)
- **State Width (`t`):** `3` (1 capacity + 2 rate elements)
- **S-Box Degree (`d`):** `5`
- **Rounds:** `rounds_f = 8`, `rounds_p = 56`
- **Internal Diagonal (`M_I - I`):** `[1, 1, 2]`

## Canonical Field Range Safety (`< 2^253 < p`)
`soroban-sdk` notes that `U256` inputs exceeding the `BN254` modulus are silently reduced `mod p`. ClearMux masks the top 3 bits of byte `0` (`arr[0] &= 0x1F`) on every 32-byte digest before constructing `U256`, bounding inputs strictly below `2^253 < p`.

## Split Sponge (`DOMAIN_SPLIT_COMMITMENT = 0x434D_3001`)
1. `p_hash = sha256(primary_recipient.to_xdr())`, `f_hash = sha256(fee_recipient.to_xdr())`.
2. Block 1 absorbs `[domain, field(p_hash), field(f_hash)]`.
3. Block 2 absorbs `[perm1[0], field(fee_bps), field(salt)]`.
4. Element `0` of the second permutation is stored as `CheckoutRoute.split_commitment`.
