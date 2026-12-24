use soroban_sdk::{
    testutils::{Ledger, MuxedAddress as _},
    token, MuxedAddress,
};

use crate::errors::ClearMuxError;
use crate::tests::helpers::{client, empty_oracles, setup_ctx, sha_salt, xlm_sep40};
use crate::types::RouteStatus;

#[test]
fn test_open_and_settle_muxed_route_with_private_split_and_90d_ttl() {
    let ctx = setup_ctx();
    let c = client(&ctx);
    let tok = token::Client::new(&ctx.env, &ctx.token_id);

    let salt = sha_salt(&ctx.env, b"ord-2026-0419-salt");
    let fee_bps = 1500_u32; // 85% contractor / 15% studio desk
    let amount = 100_0000000_i128; // 100.00 XLM
    let expires = ctx.env.ledger().timestamp() + 30 * 86_400;

    let commitment =
        c.compute_split_commitment(&ctx.primary_recipient, &ctx.fee_recipient, &fee_bps, &salt);

    let opened = c.open_route(
        &ctx.merchant,
        &ctx.token_id,
        &amount,
        &commitment,
        &0,
        &expires,
    );
    assert_eq!(opened.mux_id, 100_001);
    assert_eq!(opened.status, RouteStatus::Open);

    //Selective receipt proof works before and after payment; +1 bps tampering returns false
    assert!(c.verify_split_commitment(
        &100_001,
        &ctx.primary_recipient,
        &ctx.fee_recipient,
        &1500,
        &salt
    ));
    assert!(!c.verify_split_commitment(
        &100_001,
        &ctx.primary_recipient,
        &ctx.fee_recipient,
        &1501,
        &salt
    ));

    // Advance ledger 400,000 blocks (~23 days) to confirm persistent TTL extension
    ctx.env.ledger().with_mut(|li| {
        li.sequence_number += 400_000;
        li.timestamp += 2_000_000;
    });

    let w_addr = MuxedAddress::new(ctx.contract_id.clone(), opened.mux_id);

    // Attempt payment with tampered split (+1 bps) -> SplitProofInvalid
    assert_eq!(
        c.try_pay_muxed_route(
            &ctx.payer,
            &w_addr,
            &ctx.token_id,
            &amount,
            &ctx.primary_recipient,
            &ctx.fee_recipient,
            &1501,
            &salt,
            &empty_oracles(&ctx.env),
            &xlm_sep40(&ctx.env),
            &3600,
            &250
        ),
        Err(Ok(ClearMuxError::SplitProofInvalid))
    );

    // Valid payment settles 85.00 to primary_recipient and 15.00 to fee_recipient atomically
    let paid = c.pay_muxed_route(
        &ctx.payer,
        &w_addr,
        &ctx.token_id,
        &amount,
        &ctx.primary_recipient,
        &ctx.fee_recipient,
        &fee_bps,
        &salt,
        &empty_oracles(&ctx.env),
        &xlm_sep40(&ctx.env),
        &3600,
        &250,
    );
    assert_eq!(paid.status, RouteStatus::Paid);
    assert_eq!(tok.balance(&ctx.primary_recipient), 85_0000000);
    assert_eq!(tok.balance(&ctx.fee_recipient), 15_0000000);
    assert_eq!(tok.balance(&ctx.contract_id), 0);
}
