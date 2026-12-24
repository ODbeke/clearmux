use soroban_sdk::{symbol_short, vec, Address, Env, IntoVal, Vec};

use crate::errors::ClearMuxError;
use crate::types::{GuardedFxQuote, Sep40Asset, Sep40PriceData};

/// Queries 1..=N SEP-40 compatible oracle contracts (such as Reflector Fiat & Crypto feeds),
/// enforces freshness (`max_staleness_secs`) on every feed, checks maximum cross-oracle
/// divergence (`max_deviation_bps`), and returns the median price.
pub fn evaluate_fx_price_guard(
    env: &Env,
    oracles: &Vec<Address>,
    asset: &Sep40Asset,
    max_staleness_secs: u64,
    max_deviation_bps: u32,
) -> Result<GuardedFxQuote, ClearMuxError> {
    let count = oracles.len();
    if count == 0 {
        return Err(ClearMuxError::OraclePriceUnavailable);
    }

    let now = env.ledger().timestamp();
    let mut prices: Vec<i128> = Vec::new(env);
    let mut oldest_ts = u64::MAX;

    for i in 0..count {
        let oracle_addr = oracles.get(i).unwrap();
        let obs: Option<Sep40PriceData> = env.invoke_contract(
            &oracle_addr,
            &symbol_short!("lastprice"),
            vec![env, asset.clone().into_val(env)],
        );

        let data = obs.ok_or(ClearMuxError::OraclePriceUnavailable)?;
        if data.price <= 0 {
            return Err(ClearMuxError::OraclePriceUnavailable);
        }

        if now.saturating_sub(data.timestamp) > max_staleness_secs {
            return Err(ClearMuxError::OraclePriceStale);
        }

        if data.timestamp < oldest_ts {
            oldest_ts = data.timestamp;
        }
        prices.push_back(data.price);
    }

    // Insertion-sort prices ascending (count is small, typically 1..5 feeds)
    let mut sorted: Vec<i128> = Vec::new(env);
    for i in 0..count {
        let val = prices.get(i).unwrap();
        let mut inserted = false;
        let mut next_sorted: Vec<i128> = Vec::new(env);
        for j in 0..sorted.len() {
            let cur = sorted.get(j).unwrap();
            if !inserted && val < cur {
                next_sorted.push_back(val);
                inserted = true;
            }
            next_sorted.push_back(cur);
        }
        if !inserted {
            next_sorted.push_back(val);
        }
        sorted = next_sorted;
    }

    let min_price = sorted.get(0).unwrap();
    let max_price = sorted.get(count - 1).unwrap();
    let median_price = if count % 2 == 1 {
        sorted.get(count / 2).unwrap()
    } else {
        let left = sorted.get((count / 2) - 1).unwrap();
        let right = sorted.get(count / 2).unwrap();
        (left + right) / 2
    };

    let spread_bps_i128 = ((max_price - min_price) * 10_000) / median_price;
    let spread_bps = spread_bps_i128 as u32;
    if spread_bps > max_deviation_bps {
        return Err(ClearMuxError::OracleDeviationTooHigh);
    }

    Ok(GuardedFxQuote {
        median_price,
        min_price,
        max_price,
        spread_bps,
        oldest_timestamp: oldest_ts,
        sources_checked: count,
    })
}
