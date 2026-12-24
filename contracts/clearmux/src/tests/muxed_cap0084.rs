use soroban_sdk::{
    testutils::{Address as _, MuxedAddress as _},
    token, Address, MuxedAddress,
};

use crate::errors::ClearMuxError;
use crate::tests::helpers::{client, empty_oracles, setup_ctx, sha_salt, xlm_sep40};
use crate::ClearMuxContract;

#[test]
fn test_protocol_30_cap0084_mux_validation_and_out_of_order_checkout() {
    let ctx = setup_ctx();
    let c = client(&ctx);
    let tok = token::Client::new(&ctx.env, &ctx.token_id);

    let studio_b = Address::generate(&ctx.env);
    let salt_1 = sha_salt(&ctx.env, b"s1");
    let salt_2 = sha_salt(&ctx.env, b"s2");

    let comm_1 =
        c.compute_split_commitment(&ctx.primary_recipient, &ctx.fee_recipient, &1000, &salt_1);
    let comm_2 = c.compute_split_commitment(&studio_b, &ctx.fee_recipient, &2000, &salt_2);

    let exp = ctx.env.ledger().timestamp() + 86_400;
    let r1 = c.open_route(&ctx.merchant, &ctx.token_id, &10_0000000, &comm_1, &0, &exp);
    let r2 = c.open_route(&ctx.merchant, &ctx.token_id, &20_0000000, &comm_2, &0, &exp);

    let w1 = MuxedAddress::new(ctx.contract_id.clone(), r1.mux_id);
    let w2 = MuxedAddress::new(ctx.contract_id.clone(), r2.mux_id);

    // Reject unmuxed C..., mux_id == 0, M... classic account, and foreign W... contract
    assert_eq!(
        c.try_verify_mux_target(&MuxedAddress::from(ctx.contract_id.clone())),
        Err(Ok(ClearMuxError::InvalidMuxedAddress))
    );
    assert_eq!(
        c.try_verify_mux_target(&MuxedAddress::new(ctx.contract_id.clone(), 0)),
        Err(Ok(ClearMuxError::InvalidMuxedAddress))
    );
    assert_eq!(
        c.try_verify_mux_target(&MuxedAddress::generate(&ctx.env)),
        Err(Ok(ClearMuxError::InvalidMuxedAddress))
    );

    let other_contract = ctx.env.register(ClearMuxContract, ());
    let foreign_w = MuxedAddress::new(other_contract, 100_001);
    assert_eq!(
        c.try_pay_muxed_route(
            &ctx.payer,
            &foreign_w,
            &ctx.token_id,
            &10_0000000,
            &ctx.primary_recipient,
            &ctx.fee_recipient,
            &1000,
            &salt_1,
            &empty_oracles(&ctx.env),
            &xlm_sep40(&ctx.env),
            &3600,
            &250
        ),
        Err(Ok(ClearMuxError::InvalidMuxedAddress))
    );

    // Settle route #2 first -> pays studio_b 16.00 and fee_recipient 4.00
    c.pay_muxed_route(
        &ctx.payer,
        &w2,
        &ctx.token_id,
        &20_0000000,
        &studio_b,
        &ctx.fee_recipient,
        &2000,
        &salt_2,
        &empty_oracles(&ctx.env),
        &xlm_sep40(&ctx.env),
        &3600,
        &250,
    );
    assert_eq!(tok.balance(&studio_b), 16_0000000);
    assert_eq!(tok.balance(&ctx.primary_recipient), 0);

    // Settle route #1 -> pays primary_recipient 9.00 and fee_recipient +1.00 (total 5.00)
    c.pay_muxed_route(
        &ctx.payer,
        &w1,
        &ctx.token_id,
        &10_0000000,
        &ctx.primary_recipient,
        &ctx.fee_recipient,
        &1000,
        &salt_1,
        &empty_oracles(&ctx.env),
        &xlm_sep40(&ctx.env),
        &3600,
        &250,
    );
    assert_eq!(tok.balance(&ctx.primary_recipient), 9_0000000);
    assert_eq!(tok.balance(&ctx.fee_recipient), 5_0000000);
}
