use soroban_sdk::{symbol_short, vec, Bytes, BytesN, Env, Vec, U256};

/// State width for BN254 Poseidon2 sponge (1 capacity + 2 rate elements).
const T: u32 = 3;
/// S-box degree for BN254.
const D: u32 = 5;
/// Standard full rounds for BN254 Poseidon2 (4 external + 4 external).
const ROUNDS_F: u32 = 8;
/// Standard partial rounds for BN254 Poseidon2 (t = 3).
const ROUNDS_P: u32 = 56;

/// Converts up to 32 bytes into a valid BN254 scalar field element (`< p`).
///
/// Clears the top 3 bits of the first byte so the resulting integer is
/// strictly `< 2^253 < BN254_MODULUS`, avoiding any silent modular reduction
/// collisions as warned by CAP-0075 / `soroban-sdk`.
pub fn bytes32_to_field(env: &Env, bytes: &BytesN<32>) -> U256 {
    let mut arr = bytes.to_array();
    arr[0] &= 0x1F;
    U256::from_be_bytes(env, &Bytes::from_array(env, &arr))
}

/// Converts a `u128` into a BN254 scalar field element (`U256`).
pub fn u128_to_field(env: &Env, v: u128) -> U256 {
    U256::from_u128(env, v)
}

/// Derives deterministic BN254-safe round constants for `(ROUNDS_F + ROUNDS_P) x T`
/// using domain-separated SHA-256 truncated to 253 bits.
fn build_round_constants(env: &Env) -> Vec<Vec<U256>> {
    let total_rounds = ROUNDS_F + ROUNDS_P;
    let mut rows: Vec<Vec<U256>> = Vec::new(env);
    let prefix = b"CLEARMUX_P2_BN254_V1:";

    for r in 0..total_rounds {
        let mut row: Vec<U256> = Vec::new(env);
        for c in 0..T {
            let mut preimage = Bytes::from_slice(env, prefix);
            preimage.push_back(r as u8);
            preimage.push_back(c as u8);
            let digest = env.crypto().sha256(&preimage).to_bytes();
            row.push_back(bytes32_to_field(env, &digest));
        }
        rows.push_back(row);
    }
    rows
}

/// Standard HorizenLabs BN254 `t = 3` internal matrix diagonal minus identity: `[1, 1, 2]`.
fn build_internal_diag(env: &Env) -> Vec<U256> {
    vec![
        env,
        U256::from_u32(env, 1),
        U256::from_u32(env, 1),
        U256::from_u32(env, 2),
    ]
}

/// Runs a Protocol 25 ("X-Ray") native `poseidon2_permutation` sponge over BN254
/// to hash a 4-element field input vector with an explicit domain tag.
pub fn poseidon2_hash_4(env: &Env, domain: u32, a: U256, b: U256, c: U256, d: U256) -> BytesN<32> {
    let diag = build_internal_diag(env);
    let rc = build_round_constants(env);
    let field = symbol_short!("BN254");

    // Absorb first rate block: [domain, a, b]
    let state0 = vec![env, U256::from_u32(env, domain), a, b];
    let perm1 = env.crypto_hazmat().poseidon2_permutation(
        &state0, field.clone(), T, D, ROUNDS_F, ROUNDS_P, &diag, &rc,
    );

    // Absorb second rate block into capacity element: [perm1[0], c, d]
    let cap = perm1.get(0).unwrap();
    let state1 = vec![env, cap, c, d];
    let perm2 = env.crypto_hazmat().poseidon2_permutation(
        &state1, field, T, D, ROUNDS_F, ROUNDS_P, &diag, &rc,
    );

    // Squeeze element 0 as 32-byte big-endian commitment
    let out_bytes: Bytes = perm2.get(0).unwrap().to_be_bytes();
    let mut fixed = [0u8; 32];
    out_bytes.copy_into_slice(&mut fixed);
    BytesN::from_array(env, &fixed)
}
