use soroban_sdk::{
    testutils::{Address as _, MuxedAddress as _},
    token, Address, MuxedAddress, Vec,
};

use crate::errors::ClearMuxError;
use crate::tests::helpers::{client, empty_oracles, setup_ctx, sha_salt, xlm_sep40};

#[test]
fn test_ten_duplicate_payment_attempts_settle_strictly_once() {
    let ctx = setup_ctx();
    let c = client(&ctx);
    let admin = token::StellarAssetClient::new(&ctx.env, &ctx.token_id);
    let tok = token::Client::new(&ctx.env, &ctx.token_id);

    let salt = sha_salt(&ctx.env, b"single-pay-salt");
    let commitment =
        c.compute_split_commitment(&ctx.primary_recipient, &ctx.fee_recipient, &1000, &salt);
    let route = c.open_route(
        &ctx.merchant,
        &ctx.token_id,
        &50_0000000,
        &commitment,
        &0,
        &(ctx.env.ledger().timestamp() + 86_400),
    );
    let w_addr = MuxedAddress::new(ctx.contract_id.clone(), route.mux_id);

    let mut payers: Vec<Address> = Vec::new(&ctx.env);
    for _ in 0..10 {
        let p = Address::generate(&ctx.env);
        admin.mint(&p, &100_0000000);
        payers.push_back(p);
    }

    let mut settled = 0_u32;
    let mut refused = 0_u32;

    for i in 0..10_u32 {
        let p = payers.get(i).unwrap();
        let before = tok.balance(&p);
        match c.try_pay_muxed_route(
            &p,
            &w_addr,
            &ctx.token_id,
            &50_0000000,
            &ctx.primary_recipient,
            &ctx.fee_recipient,
            &1000,
            &salt,
            &empty_oracles(&ctx.env),
            &xlm_sep40(&ctx.env),
            &3600,
            &250,
        ) {
            Ok(Ok(_)) => {
                settled += 1;
                assert_eq!(tok.balance(&p), before - 50_0000000);
            }
            Err(Ok(ClearMuxError::RouteAlreadyPaid)) => {
                refused += 1;
                assert_eq!(tok.balance(&p), before);
            }
            other => panic!("unexpected outcome: {:?}", other),
        }
    }

    assert_eq!(settled, 1);
    assert_eq!(refused, 9);
    assert_eq!(
        tok.balance(&ctx.primary_recipient) + tok.balance(&ctx.fee_recipient),
        50_0000000
    );
}
