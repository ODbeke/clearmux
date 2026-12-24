use soroban_sdk::{
    testutils::{Address as _, MuxedAddress as _},
    Address, Env, MuxedAddress,
};

use crate::errors::ClearMuxError;
use crate::tests::helpers::{client, empty_oracles, setup_ctx, sha_salt, xlm_sep40};
use crate::{ClearMuxContract, ClearMuxContractClient};

#[test]
fn test_strict_host_auth_and_token_or_amount_mismatches() {
    // Without mock_all_auths, unsigned open_route traps in host auth
    let raw_env = Env::default();
    let cid = raw_env.register(ClearMuxContract, ());
    let raw_client = ClearMuxContractClient::new(&raw_env, &cid);
    let m = Address::generate(&raw_env);
    let t = Address::generate(&raw_env);
    let s = sha_salt(&raw_env, b"unsigned");
    assert!(raw_client
        .try_open_route(&m, &t, &1000, &s, &0, &1_900_000_000)
        .is_err());

    // AmountMismatch & TokenMismatch checks
    let ctx = setup_ctx();
    let c = client(&ctx);
    let salt = sha_salt(&ctx.env, b"mismatch-salt");
    let comm =
        c.compute_split_commitment(&ctx.primary_recipient, &ctx.fee_recipient, &500, &salt);
    let r = c.open_route(
        &ctx.merchant,
        &ctx.token_id,
        &40_0000000,
        &comm,
        &0,
        &(ctx.env.ledger().timestamp() + 3600),
    );
    let w = MuxedAddress::new(ctx.contract_id.clone(), r.mux_id);

    assert_eq!(
        c.try_pay_muxed_route(
            &ctx.payer,
            &w,
            &ctx.token_id,
            &39_0000000,
            &ctx.primary_recipient,
            &ctx.fee_recipient,
            &500,
            &salt,
            &empty_oracles(&ctx.env),
            &xlm_sep40(&ctx.env),
            &3600,
            &250
        ),
        Err(Ok(ClearMuxError::AmountMismatch))
    );

    let wrong_token = Address::generate(&ctx.env);
    assert_eq!(
        c.try_pay_muxed_route(
            &ctx.payer,
            &w,
            &wrong_token,
            &40_0000000,
            &ctx.primary_recipient,
            &ctx.fee_recipient,
            &500,
            &salt,
            &empty_oracles(&ctx.env),
            &xlm_sep40(&ctx.env),
            &3600,
            &250
        ),
        Err(Ok(ClearMuxError::TokenMismatch))
    );
}
