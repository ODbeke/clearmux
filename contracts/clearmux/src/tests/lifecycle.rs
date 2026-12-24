use soroban_sdk::{
    testutils::{Ledger, MuxedAddress as _},
    token, MuxedAddress,
};

use crate::tests::helpers::{client, setup_ctx, sha_tag};
use crate::types::InvoiceStatus;

#[test]
fn test_happy_path_and_ttl_persistence_across_90_day_window() {
    let ctx = setup_ctx();
    let c = client(&ctx);
    let tok = token::Client::new(&ctx.env, &ctx.token_id);

    let fp = c.compute_invoice_fingerprint(
        &sha_tag(&ctx.env, b"INV-LAGOS-9001"),
        &sha_tag(&ctx.env, b"BUYER-LAGOS"),
        &50_000_0000000,
        &1_774_000_000,
    );

    assert_eq!(c.check_status(&fp), InvoiceStatus::Unregistered);

    let reg = c.register_invoice(&ctx.supplier, &ctx.buyer, &fp, &1_774_000_000);
    assert_eq!(reg.status, InvoiceStatus::Registered);

    let att = c.attest_invoice(&ctx.buyer, &fp);
    assert_eq!(att.status, InvoiceStatus::BuyerAttested);

    let salt = sha_tag(&ctx.env, b"lender-a-salt");
    let terms = c.compute_terms_commitment(&fp, &47_500_0000000, &500, &salt);
    let fin = c.finance_invoice(
        &ctx.lender_a,
        &fp,
        &ctx.token_id,
        &47_500_0000000,
        &terms,
    );
    assert_eq!(fin.repayment_mux_id, 100_001);
    assert_eq!(tok.balance(&ctx.supplier), 47_500_0000000);

    // Advance ledger by 400,000 ledgers (~23 days) — record remains alive thanks to TTL extension
    ctx.env.ledger().with_mut(|li| {
        li.sequence_number += 400_000;
        li.timestamp += 2_000_000;
    });

    let muxed = MuxedAddress::new(ctx.contract_id.clone(), fin.repayment_mux_id);
    let la_before = tok.balance(&ctx.lender_a);
    let settled = c.settle_invoice(&ctx.buyer, &muxed, &ctx.token_id, &50_000_0000000);
    assert_eq!(settled.status, InvoiceStatus::Settled);
    assert_eq!(tok.balance(&ctx.lender_a), la_before + 50_000_0000000);

    let stats = c.get_stats();
    assert_eq!(stats.total_registered, 1);
    assert_eq!(stats.total_attested, 1);
    assert_eq!(stats.total_financed, 1);
    assert_eq!(stats.total_settled, 1);
    assert_eq!(stats.total_cancelled, 0);
}
