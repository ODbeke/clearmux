use crate::errors::ClearMuxError;
use crate::tests::helpers::{client, setup_ctx, sha_tag};

#[test]
fn test_poseidon2_fingerprint_determinism_and_avalanche() {
    let ctx = setup_ctx();
    let c = client(&ctx);

    let inv_ref = sha_tag(&ctx.env, b"INV-NG-2026-0042");
    let buyer_ref = sha_tag(&ctx.env, b"DANGOTE-LOGISTICS-LTD");
    let due = 1_769_000_000_u64;

    let fp1 = c.compute_invoice_fingerprint(&inv_ref, &buyer_ref, &25_000_0000000, &due);
    let fp2 = c.compute_invoice_fingerprint(&inv_ref, &buyer_ref, &25_000_0000000, &due);
    assert_eq!(fp1, fp2);

    // 1 stroop delta -> full Poseidon2 avalanche
    let fp_amt = c.compute_invoice_fingerprint(&inv_ref, &buyer_ref, &25_000_0000001, &due);
    assert_ne!(fp1, fp_amt);

    // 1 second due-date delta -> full Poseidon2 avalanche
    let fp_due = c.compute_invoice_fingerprint(&inv_ref, &buyer_ref, &25_000_0000000, &(due + 1));
    assert_ne!(fp1, fp_due);

    // Different buyer ref -> distinct digest
    let other_buyer = sha_tag(&ctx.env, b"OTHER-BUYER-CORP");
    let fp_buyer = c.compute_invoice_fingerprint(&inv_ref, &other_buyer, &25_000_0000000, &due);
    assert_ne!(fp1, fp_buyer);
}

#[test]
fn test_poseidon2_domain_separation_and_invalid_amounts() {
    let ctx = setup_ctx();
    let c = client(&ctx);

    let x = sha_tag(&ctx.env, b"SAME-BYTES-32");
    // Even with identical numeric & byte inputs, DOMAIN_INVOICE_FINGERPRINT != DOMAIN_TERMS_COMMITMENT
    let as_invoice = c.compute_invoice_fingerprint(&x, &x, &10_000, &500);
    let as_terms = c.compute_terms_commitment(&x, &10_000, &500, &x);
    assert_ne!(as_invoice, as_terms);

    assert_eq!(
        c.try_compute_invoice_fingerprint(&x, &x, &0, &500),
        Err(Ok(ClearMuxError::InvalidAmount))
    );
    assert_eq!(
        c.try_compute_invoice_fingerprint(&x, &x, &-100, &500),
        Err(Ok(ClearMuxError::InvalidAmount))
    );
    assert_eq!(
        c.try_compute_terms_commitment(&x, &0, &500, &x),
        Err(Ok(ClearMuxError::InvalidAmount))
    );
}
