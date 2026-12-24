use crate::tests::helpers::{client, setup_ctx, sha_tag};

#[test]
fn test_boundary_stroop_values_and_far_future_due_dates() {
    let ctx = setup_ctx();
    let c = client(&ctx);

    let inv = sha_tag(&ctx.env, b"INV-BOUNDARY");
    let buy = sha_tag(&ctx.env, b"BUYER-BOUNDARY");

    // 1-stroop micro-invoice at u64::MAX due date
    let fp_min = c.compute_invoice_fingerprint(&inv, &buy, &1, &u64::MAX);

    // $50,000,000 institutional invoice in 7-decimal stroops (500_000_000_000_000)
    let fp_inst = c.compute_invoice_fingerprint(&inv, &buy, &500_000_000_000_000, &u64::MAX);

    assert_ne!(fp_min, fp_inst);

    let rec = c.register_invoice(&ctx.supplier, &ctx.buyer, &fp_inst, &u64::MAX);
    assert_eq!(rec.due_date, u64::MAX);
}
