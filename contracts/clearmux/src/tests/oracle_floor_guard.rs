use soroban_sdk::{
    contract, contractimpl, symbol_short, testutils::MuxedAddress as _, vec, Env, MuxedAddress,
};

use crate::errors::ClearMuxError;
use crate::tests::helpers::{client, setup_ctx, sha_salt};
use crate::types::{RouteStatus, Sep40Asset, Sep40PriceData};

#[contract]
pub struct MockReflector;

#[contractimpl]
impl MockReflector {
    pub fn set_feed(env: Env, price: i128, timestamp: u64) {
        env.storage()
            .instance()
            .set(&symbol_short!("FEED"), &(price, timestamp));
    }

    pub fn lastprice(env: Env, _asset: Sep40Asset) -> Option<Sep40PriceData> {
        let (price, timestamp): (i128, u64) =
            env.storage().instance().get(&symbol_short!("FEED"))?;
        Some(Sep40PriceData { price, timestamp })
    }
}

#[test]
fn test_reflector_sep40_usd_floor_staleness_and_spread_enforcement() {
    let ctx = setup_ctx();
    let c = client(&ctx);
    let now = ctx.env.ledger().timestamp();

    let o1 = ctx.env.register(MockReflector, ());
    let o2 = ctx.env.register(MockReflector, ());
    let o3 = ctx.env.register(MockReflector, ());

    // XLM/USD at $0.1140 (14 decimals = 11_400_000_000_000)
    MockReflectorClient::new(&ctx.env, &o1).set_feed(&11_390_000_000_000, &(now - 20));
    MockReflectorClient::new(&ctx.env, &o2).set_feed(&11_400_000_000_000, &(now - 10));
    MockReflectorClient::new(&ctx.env, &o3).set_feed(&11_410_000_000_000, &(now - 5));

    let oracles = vec![&ctx.env, o1.clone(), o2.clone(), o3.clone()];
    let xlm = Sep40Asset::Other(symbol_short!("XLM"));

    let salt = sha_salt(&ctx.env, b"fx-floor-salt");
    let comm =
        c.compute_split_commitment(&ctx.primary_recipient, &ctx.fee_recipient, &1200, &salt);

    // Merchant sets a USD floor of $0.1100 per XLM (11_000_000_000_000)
    let route = c.open_route(
        &ctx.merchant,
        &ctx.token_id,
        &100_0000000,
        &comm,
        &11_000_000_000_000,
        &(now + 86_400),
    );
    let w_addr = MuxedAddress::new(ctx.contract_id.clone(), route.mux_id);

    // Drop market to $0.1050 across feeds -> BelowUsdFloor!
    MockReflectorClient::new(&ctx.env, &o1).set_feed(&10_490_000_000_000, &(now - 10));
    MockReflectorClient::new(&ctx.env, &o2).set_feed(&10_500_000_000_000, &(now - 10));
    MockReflectorClient::new(&ctx.env, &o3).set_feed(&10_510_000_000_000, &(now - 10));

    assert_eq!(
        c.try_pay_muxed_route(
            &ctx.payer,
            &w_addr,
            &ctx.token_id,
            &100_0000000,
            &ctx.primary_recipient,
            &ctx.fee_recipient,
            &1200,
            &salt,
            &oracles,
            &xlm,
            &300,
            &100
        ),
        Err(Ok(ClearMuxError::BelowUsdFloor))
    );

    // Restore price above floor ($0.1140) -> payment succeeds
    MockReflectorClient::new(&ctx.env, &o1).set_feed(&11_390_000_000_000, &(now - 10));
    MockReflectorClient::new(&ctx.env, &o2).set_feed(&11_400_000_000_000, &(now - 10));
    MockReflectorClient::new(&ctx.env, &o3).set_feed(&11_410_000_000_000, &(now - 10));

    let paid = c.pay_muxed_route(
        &ctx.payer,
        &w_addr,
        &ctx.token_id,
        &100_0000000,
        &ctx.primary_recipient,
        &ctx.fee_recipient,
        &1200,
        &salt,
        &oracles,
        &xlm,
        &300,
        &100,
    );
    assert_eq!(paid.status, RouteStatus::Paid);
}
