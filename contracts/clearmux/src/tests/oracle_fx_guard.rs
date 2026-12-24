use soroban_sdk::{contract, contractimpl, symbol_short, vec, Env};

use crate::errors::ClearMuxError;
use crate::tests::helpers::{client, setup_ctx, sha_tag};
use crate::types::{InvoiceStatus, Sep40Asset, Sep40PriceData};

#[contract]
pub struct MockSep40Oracle;

#[contractimpl]
impl MockSep40Oracle {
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
fn test_multi_oracle_median_staleness_and_deviation_guards() {
    let ctx = setup_ctx();
    let c = client(&ctx);

    let o1 = ctx.env.register(MockSep40Oracle, ());
    let o2 = ctx.env.register(MockSep40Oracle, ());
    let o3 = ctx.env.register(MockSep40Oracle, ());

    let now = ctx.env.ledger().timestamp();

    // 3 Reflector-style 14-decimal EUR/USD observations within 0.4% spread
    MockSep40OracleClient::new(&ctx.env, &o1).set_feed(&106_800_000_000_000, &(now - 30));
    MockSep40OracleClient::new(&ctx.env, &o2).set_feed(&107_000_000_000_000, &(now - 15));
    MockSep40OracleClient::new(&ctx.env, &o3).set_feed(&107_200_000_000_000, &(now - 10));

    let oracles = vec![&ctx.env, o1.clone(), o2.clone(), o3.clone()];
    let eur = Sep40Asset::Other(symbol_short!("EUR"));

    let quote = c.quote_fx_price_guard(&oracles, &eur, &300, &100);
    assert_eq!(quote.median_price, 107_000_000_000_000);
    assert_eq!(quote.sources_checked, 3);
    assert!(quote.spread_bps <= 100);

    // FX-guarded financing succeeds when feeds are fresh & tight
    let fp = sha_tag(&ctx.env, b"FP-EURC-FX-GUARDED");
    c.register_invoice(&ctx.supplier, &ctx.buyer, &fp, &(now + 86_400));
    c.attest_invoice(&ctx.buyer, &fp);
    let fin = c.finance_invoice_fx_guarded(
        &ctx.lender_a,
        &fp,
        &ctx.token_id,
        &10_000_0000000,
        &sha_tag(&ctx.env, b"tfx"),
        &oracles,
        &eur,
        &300,
        &100,
    );
    assert_eq!(fin.status, InvoiceStatus::Financed);

    // Make Oracle 3 divergent (+8% outlier) -> OracleDeviationTooHigh!
    MockSep40OracleClient::new(&ctx.env, &o3).set_feed(&116_000_000_000_000, &(now - 5));
    assert_eq!(
        c.try_quote_fx_price_guard(&oracles, &eur, &300, &100),
        Err(Ok(ClearMuxError::OracleDeviationTooHigh))
    );

    // Make Oracle 1 stale (2 hours old vs 300s max staleness) -> OraclePriceStale!
    MockSep40OracleClient::new(&ctx.env, &o3).set_feed(&107_100_000_000_000, &(now - 5));
    MockSep40OracleClient::new(&ctx.env, &o1).set_feed(&106_900_000_000_000, &(now - 7_200));
    assert_eq!(
        c.try_quote_fx_price_guard(&oracles, &eur, &300, &100),
        Err(Ok(ClearMuxError::OraclePriceStale))
    );
}
