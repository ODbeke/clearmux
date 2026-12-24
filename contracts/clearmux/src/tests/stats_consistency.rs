use soroban_sdk::{testutils::MuxedAddress as _, MuxedAddress};

use crate::tests::helpers::{client, setup_ctx, sha_tag};

#[test]
fn test_registry_stats_accuracy_across_mixed_outcomes() {
    let ctx = setup_ctx();
    let c = client(&ctx);

    // Invoice A: Registered -> Cancelled
    let fp_a = sha_tag(&ctx.env, b"STATS-A");
    c.register_invoice(&ctx.supplier, &ctx.buyer, &fp_a, &1_770_000_000);
    c.cancel_invoice(&ctx.supplier, &fp_a);

    // Invoice B: Registered -> Attested -> Financed (unsettled)
    let fp_b = sha_tag(&ctx.env, b"STATS-B");
    c.register_invoice(&ctx.supplier, &ctx.buyer, &fp_b, &1_770_000_000);
    c.attest_invoice(&ctx.buyer, &fp_b);
    c.finance_invoice(
        &ctx.lender_a,
        &fp_b,
        &ctx.token_id,
        &10_000,
        &sha_tag(&ctx.env, b"tb"),
    );

    // Invoice C: Registered -> Attested -> Financed -> Settled
    let fp_c = sha_tag(&ctx.env, b"STATS-C");
    c.register_invoice(&ctx.supplier, &ctx.buyer, &fp_c, &1_770_000_000);
    c.attest_invoice(&ctx.buyer, &fp_c);
    let fin_c = c.finance_invoice(
        &ctx.lender_b,
        &fp_c,
        &ctx.token_id,
        &20_000,
        &sha_tag(&ctx.env, b"tc"),
    );
    let mux_c = MuxedAddress::new(ctx.contract_id.clone(), fin_c.repayment_mux_id);
    c.settle_invoice(&ctx.buyer, &mux_c, &ctx.token_id, &21_000);

    let stats = c.get_stats();
    assert_eq!(stats.total_registered, 3);
    assert_eq!(stats.total_attested, 2);
    assert_eq!(stats.total_financed, 2);
    assert_eq!(stats.total_settled, 1);
    assert_eq!(stats.total_cancelled, 1);
}
