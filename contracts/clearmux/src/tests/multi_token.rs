use soroban_sdk::{
    testutils::{Address as _, MuxedAddress as _},
    token, Address, MuxedAddress,
};

use crate::errors::ClearMuxError;
use crate::tests::helpers::{client, setup_ctx, sha_tag};

#[test]
fn test_multi_token_sac_isolation_and_mismatch_guard() {
    let ctx = setup_ctx();
    let c = client(&ctx);

    // Register a second SAC token (e.g., EURC alongside USDC)
    let eurc_admin = Address::generate(&ctx.env);
    let eurc_sac = ctx.env.register_stellar_asset_contract_v2(eurc_admin);
    let eurc_id = eurc_sac.address();
    let eurc_admin_client = token::StellarAssetClient::new(&ctx.env, &eurc_id);
    eurc_admin_client.mint(&ctx.buyer, &100_000_0000000);
    eurc_admin_client.mint(&ctx.lender_b, &100_000_0000000);

    let fp_usdc = sha_tag(&ctx.env, b"FP-USDC-INV");
    c.register_invoice(&ctx.supplier, &ctx.buyer, &fp_usdc, &1_770_000_000);
    c.attest_invoice(&ctx.buyer, &fp_usdc);
    let fin_usdc = c.finance_invoice(
        &ctx.lender_a,
        &fp_usdc,
        &ctx.token_id,
        &10_000_0000000,
        &sha_tag(&ctx.env, b"tu"),
    );

    let mux_usdc = MuxedAddress::new(ctx.contract_id.clone(), fin_usdc.repayment_mux_id);

    // Buyer attempts to settle a USDC-financed invoice using EURC -> TokenMismatch!
    assert_eq!(
        c.try_settle_invoice(&ctx.buyer, &mux_usdc, &eurc_id, &10_500_0000000),
        Err(Ok(ClearMuxError::TokenMismatch))
    );

    // Settling in the original USDC token succeeds
    c.settle_invoice(&ctx.buyer, &mux_usdc, &ctx.token_id, &10_500_0000000);
}
