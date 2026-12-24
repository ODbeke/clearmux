use crate::errors::ClearMuxError;
use crate::tests::helpers::{client, setup_ctx, sha_salt};

#[test]
fn test_poseidon2_split_commitment_privacy_and_bounds() {
    let ctx = setup_ctx();
    let c = client(&ctx);

    let s1 = sha_salt(&ctx.env, b"route-salt-alpha");
    let s2 = sha_salt(&ctx.env, b"route-salt-beta");

    let c1 = c.compute_split_commitment(&ctx.primary_recipient, &ctx.fee_recipient, &1500, &s1);
    let c1_repeat =
        c.compute_split_commitment(&ctx.primary_recipient, &ctx.fee_recipient, &1500, &s1);
    assert_eq!(c1, c1_repeat);

    // Distinct salts produce unlinkable Poseidon2 commitments for identical 85/15 splits
    let c2 = c.compute_split_commitment(&ctx.primary_recipient, &ctx.fee_recipient, &1500, &s2);
    assert_ne!(c1, c2);

    // 1 bps difference changes the digest completely
    let c_diff = c.compute_split_commitment(&ctx.primary_recipient, &ctx.fee_recipient, &1501, &s1);
    assert_ne!(c1, c_diff);

    // > 10_000 bps (100%) rejected
    assert_eq!(
        c.try_compute_split_commitment(&ctx.primary_recipient, &ctx.fee_recipient, &10_001, &s1),
        Err(Ok(ClearMuxError::InvalidAmountOrSplit))
    );
}
