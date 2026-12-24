# CAP-0075 BN254 Poseidon2 Commitment Rules

ClearMux invokes Stellar Protocol 25's native `env.crypto_hazmat().poseidon2_permutation` over `BN254` (`t = 3, d = 5, rounds_f = 8, rounds_p = 56`, internal diagonal `[1, 1, 2]`).

## Preventing Silent Modular Reduction Collisions
Per `soroban-sdk` `CryptoHazmat` guidance, `U256` inputs exceeding the BN254 scalar field modulus `p` (`~2^254`) are silently reduced `mod p`. ClearMux masks the top 3 bits of every 32-byte input (`arr[0] &= 0x1F`), bounding every field element strictly below `2^253 < p` so no two pre-truncated inputs alias.

## Domain Separation
- `DOMAIN_INVOICE_FINGERPRINT = 0x434D_0001`
- `DOMAIN_TERMS_COMMITMENT    = 0x434D_0002`
