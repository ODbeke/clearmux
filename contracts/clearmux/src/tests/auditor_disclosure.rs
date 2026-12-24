use crate::tests::helpers::{client, setup_ctx, sha_tag};

#[test]
fn test_selective_auditor_disclosure_flips_on_any_tampering() {
    let ctx = setup_ctx();
    let c = client(&ctx);

    let fp = sha_tag(&ctx.env, b"FP-AUDIT-001");
    c.register_invoice(&ctx.supplier, &ctx.buyer, &fp, &1_770_000_000);
    c.attest_invoice(&ctx.buyer, &fp);

    // Before financing, verify_terms_commitment returns false
    let salt = sha_tag(&ctx.env, b"auditor-secret-salt");
    assert!(!c.verify_terms_commitment(&fp, &47_500_0000000, &500, &salt));

    let terms = c.compute_terms_commitment(&fp, &47_500_0000000, &500, &salt);
    c.finance_invoice(
        &ctx.lender_a,
        &fp,
        &ctx.token_id,
        &47_500_0000000,
        &terms,
    );

    // Exact pre-image + salt verifies true on-chain
    assert!(c.verify_terms_commitment(&fp, &47_500_0000000, &500, &salt));

    // Tampering with advance amount by 1 stroop -> false
    assert!(!c.verify_terms_commitment(&fp, &47_500_0000001, &500, &salt));

    // Tampering with fee by 1 bps -> false
    assert!(!c.verify_terms_commitment(&fp, &47_500_0000000, &501, &salt));

    // Tampering with salt -> false
    let wrong_salt = sha_tag(&ctx.env, b"wrong-salt");
    assert!(!c.verify_terms_commitment(&fp, &47_500_0000000, &500, &wrong_salt));
}
