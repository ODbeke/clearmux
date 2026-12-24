use soroban_sdk::{
    testutils::MuxedAddress as _,
    token, MuxedAddress,
};

use crate::errors::ClearMuxError;
use crate::tests::helpers::{client, setup_ctx, sha_tag};
use crate::ClearMuxContract;

#[test]
fn test_protocol_30_muxed_contract_validation_and_out_of_order_routing() {
    let ctx = setup_ctx();
    let c = client(&ctx);
    let tok = token::Client::new(&ctx.env, &ctx.token_id);

    let fp1 = sha_tag(&ctx.env, b"FP-MUX-1");
    let fp2 = sha_tag(&ctx.env, b"FP-MUX-2");

    c.register_invoice(&ctx.supplier, &ctx.buyer, &fp1, &1_770_000_000);
    c.attest_invoice(&ctx.buyer, &fp1);
    let fin1 = c.finance_invoice(
        &ctx.lender_a,
        &fp1,
        &ctx.token_id,
        &10_000_0000000,
        &sha_tag(&ctx.env, b"t1"),
    );

    c.register_invoice(&ctx.supplier, &ctx.buyer, &fp2, &1_770_000_000);
    c.attest_invoice(&ctx.buyer, &fp2);
    let fin2 = c.finance_invoice(
        &ctx.lender_b,
        &fp2,
        &ctx.token_id,
        &20_000_0000000,
        &sha_tag(&ctx.env, b"t2"),
    );

    let w1 = MuxedAddress::new(ctx.contract_id.clone(), fin1.repayment_mux_id);
    let w2 = MuxedAddress::new(ctx.contract_id.clone(), fin2.repayment_mux_id);

    // Verify helper decodes base contract + 64-bit mux ID
    let decoded = c.verify_mux_target(&w1);
    assert_eq!(decoded.base_contract, ctx.contract_id);
    assert_eq!(decoded.mux_id, 100_001);

    // Reject unmuxed C... contract address
    let unmuxed = MuxedAddress::from(ctx.contract_id.clone());
    assert_eq!(
        c.try_verify_mux_target(&unmuxed),
        Err(Ok(ClearMuxError::InvalidMuxedAddress))
    );

    // Reject mux_id == 0
    let zero_mux = MuxedAddress::new(ctx.contract_id.clone(), 0);
    assert_eq!(
        c.try_verify_mux_target(&zero_mux),
        Err(Ok(ClearMuxError::InvalidMuxedAddress))
    );

    // Reject M... muxed classic account address
    let muxed_account = MuxedAddress::generate(&ctx.env);
    assert_eq!(
        c.try_verify_mux_target(&muxed_account),
        Err(Ok(ClearMuxError::InvalidMuxedAddress))
    );

    // Reject W... belonging to a different deployed contract
    let foreign_contract = ctx.env.register(ClearMuxContract, ());
    let foreign_w = MuxedAddress::new(foreign_contract, 100_001);
    assert_eq!(
        c.try_settle_invoice(&ctx.buyer, &foreign_w, &ctx.token_id, &11_000_0000000),
        Err(Ok(ClearMuxError::InvalidMuxedAddress))
    );

    // Settle Invoice 2 before Invoice 1 -> routes exclusively to Lender B
    let la_before = tok.balance(&ctx.lender_a);
    let lb_before = tok.balance(&ctx.lender_b);
    c.settle_invoice(&ctx.buyer, &w2, &ctx.token_id, &22_000_0000000);
    assert_eq!(tok.balance(&ctx.lender_b), lb_before + 22_000_0000000);
    assert_eq!(tok.balance(&ctx.lender_a), la_before);

    // Settle Invoice 1 -> routes exclusively to Lender A
    c.settle_invoice(&ctx.buyer, &w1, &ctx.token_id, &11_000_0000000);
    assert_eq!(tok.balance(&ctx.lender_a), la_before + 11_000_0000000);
}
