use soroban_sdk::{
    testutils::{Ledger, MuxedAddress as _},
    MuxedAddress,
};

use crate::errors::ClearMuxError;
use crate::tests::helpers::{client, empty_oracles, setup_ctx, sha_salt, xlm_sep40};
use crate::types::RouteStatus;

#[test]
fn test_route_cancellation_and_expiration_guards() {
    let ctx = setup_ctx();
    let c = client(&ctx);
    let now = ctx.env.ledger().timestamp();

    let salt = sha_salt(&ctx.env, b"cancel-salt");
    let comm =
        c.compute_split_commitment(&ctx.primary_recipient, &ctx.fee_recipient, &1000, &salt);

    // Non-merchant cannot cancel
    let r1 = c.open_route(
        &ctx.merchant,
        &ctx.token_id,
        &25_0000000,
        &comm,
        &0,
        &(now + 3600),
    );
    assert_eq!(
        c.try_cancel_route(&ctx.payer, &r1.mux_id),
        Err(Ok(ClearMuxError::UnauthorizedMerchant))
    );

    // Merchant voids unpaid route -> paying voided route fails
    let cancelled = c.cancel_route(&ctx.merchant, &r1.mux_id);
    assert_eq!(cancelled.status, RouteStatus::Cancelled);

    let w1 = MuxedAddress::new(ctx.contract_id.clone(), r1.mux_id);
    assert_eq!(
        c.try_pay_muxed_route(
            &ctx.payer,
            &w1,
            &ctx.token_id,
            &25_0000000,
            &ctx.primary_recipient,
            &ctx.fee_recipient,
            &1000,
            &salt,
            &empty_oracles(&ctx.env),
            &xlm_sep40(&ctx.env),
            &3600,
            &250
        ),
        Err(Ok(ClearMuxError::RouteCancelled))
    );

    // Expired route refuses payment
    let r2 = c.open_route(
        &ctx.merchant,
        &ctx.token_id,
        &25_0000000,
        &comm,
        &0,
        &(now + 60),
    );
    ctx.env.ledger().with_mut(|li| {
        li.timestamp += 120;
    });
    let w2 = MuxedAddress::new(ctx.contract_id.clone(), r2.mux_id);
    assert_eq!(
        c.try_pay_muxed_route(
            &ctx.payer,
            &w2,
            &ctx.token_id,
            &25_0000000,
            &ctx.primary_recipient,
            &ctx.fee_recipient,
            &1000,
            &salt,
            &empty_oracles(&ctx.env),
            &xlm_sep40(&ctx.env),
            &3600,
            &250
        ),
        Err(Ok(ClearMuxError::RouteExpired))
    );
}
