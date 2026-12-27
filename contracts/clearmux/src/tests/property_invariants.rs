use soroban_sdk::{testutils::MuxedAddress as _, token, MuxedAddress};

use crate::tests::helpers::{client, empty_oracles, setup_ctx, sha_salt, xlm_sep40};
use crate::types::RouteStatus;

fn next_rand(state: &mut u64) -> u64 {
    let mut x = *state;
    x ^= x << 13;
    x ^= x >> 7;
    x ^= x << 17;
    *state = x;
    x
}

#[test]
fn test_property_invariants_zero_custody_and_exact_conservation_200_ops() {
    let ctx = setup_ctx();
    let c = client(&ctx);
    let tok = token::Client::new(&ctx.env, &ctx.token_id);

    let initial_supply = tok.balance(&ctx.payer)
        + tok.balance(&ctx.second_payer)
        + tok.balance(&ctx.primary_recipient)
        + tok.balance(&ctx.fee_recipient)
        + tok.balance(&ctx.contract_id);

    let salt = sha_salt(&ctx.env, b"prop-salt");
    let comm =
        c.compute_split_commitment(&ctx.primary_recipient, &ctx.fee_recipient, &1500, &salt);
    let exp = ctx.env.ledger().timestamp() + 86_400;

    let mut seed: u64 = 0x57E1_1A40_3000_CAFE;

    for _ in 0..200 {
        let op = next_rand(&mut seed) % 3;
        let stats_before = c.get_stats();

        if op == 0 || stats_before.total_opened == 0 {
            let _ = c.try_open_route(&ctx.merchant, &ctx.token_id, &10_0000000, &comm, &0, &exp);
        } else {
            let target_offset = next_rand(&mut seed) % stats_before.total_opened;
            let mux_id = 100_001 + target_offset;
            if op == 1 {
                let w = MuxedAddress::new(ctx.contract_id.clone(), mux_id);
                let payer = if next_rand(&mut seed).is_multiple_of(2) {
                    &ctx.payer
                } else {
                    &ctx.second_payer
                };
                let bps = if next_rand(&mut seed).is_multiple_of(5) {
                    1501 // occasional tampered split attempt
                } else {
                    1500
                };
                let _ = c.try_pay_muxed_route(
                    payer,
                    &w,
                    &ctx.token_id,
                    &10_0000000,
                    &ctx.primary_recipient,
                    &ctx.fee_recipient,
                    &bps,
                    &salt,
                    &empty_oracles(&ctx.env),
                    &xlm_sep40(&ctx.env),
                    &3600,
                    &250,
                );
            } else {
                let _ = c.try_cancel_route(&ctx.merchant, &mux_id);
            }
        }

        // Invariant 1: Router holds zero custody after every single transition
        assert_eq!(tok.balance(&ctx.contract_id), 0);

        // Invariant 2: Exact conservation of token supply across all participants
        let now_supply = tok.balance(&ctx.payer)
            + tok.balance(&ctx.second_payer)
            + tok.balance(&ctx.primary_recipient)
            + tok.balance(&ctx.fee_recipient)
            + tok.balance(&ctx.contract_id);
        assert_eq!(now_supply, initial_supply);

        // Invariant 3: Paid + Cancelled <= Opened, and volume == paid * 10 XLM
        let stats = c.get_stats();
        assert!(stats.total_paid + stats.total_cancelled <= stats.total_opened);
        assert_eq!(
            stats.total_volume_stroops,
            (stats.total_paid as i128) * 10_0000000
        );
    }

    let final_stats = c.get_stats();
    for offset in 0..final_stats.total_opened {
        let rec = c.get_route(&(100_001 + offset)).expect("route must exist");
        assert!(
            rec.status == RouteStatus::Open
                || rec.status == RouteStatus::Paid
                || rec.status == RouteStatus::Cancelled
        );
    }
}
