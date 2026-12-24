use soroban_sdk::{
    testutils::MuxedAddress as _,
    token, BytesN, MuxedAddress, Vec,
};

use crate::tests::helpers::{client, setup_ctx, sha_tag};
use crate::types::InvoiceStatus;

/// Deterministic xorshift64 PRNG for reproducible state-machine property testing.
fn next_rand(state: &mut u64) -> u64 {
    let mut x = *state;
    x ^= x << 13;
    x ^= x >> 7;
    x ^= x << 17;
    *state = x;
    x
}

#[test]
fn test_property_invariants_across_200_randomized_transitions() {
    let ctx = setup_ctx();
    let c = client(&ctx);
    let tok = token::Client::new(&ctx.env, &ctx.token_id);

    let initial_total = tok.balance(&ctx.supplier)
        + tok.balance(&ctx.buyer)
        + tok.balance(&ctx.lender_a)
        + tok.balance(&ctx.lender_b);

    let mut pool: Vec<BytesN<32>> = Vec::new(&ctx.env);
    for i in 0..16_u8 {
        pool.push_back(sha_tag(&ctx.env, &[b'P', b'R', b'O', b'P', i]));
    }

    let mut seed: u64 = 0xC1EA_4030_2026_BEEF;

    for _step in 0..200 {
        let idx = (next_rand(&mut seed) % 16) as u32;
        let action = next_rand(&mut seed) % 5;
        let fp = pool.get(idx).unwrap();

        match action {
            0 => {
                let _ = c.try_register_invoice(&ctx.supplier, &ctx.buyer, &fp, &1_770_000_000);
            }
            1 => {
                let _ = c.try_attest_invoice(&ctx.buyer, &fp);
            }
            2 => {
                let lender = if next_rand(&mut seed) % 2 == 0 {
                    &ctx.lender_a
                } else {
                    &ctx.lender_b
                };
                let _ = c.try_finance_invoice(
                    lender,
                    &fp,
                    &ctx.token_id,
                    &1_000_0000000,
                    &sha_tag(&ctx.env, b"prop-terms"),
                );
            }
            3 => {
                if let Some(rec) = c.get_invoice(&fp) {
                    if rec.repayment_mux_id > 0 {
                        let mux = MuxedAddress::new(ctx.contract_id.clone(), rec.repayment_mux_id);
                        let _ =
                            c.try_settle_invoice(&ctx.buyer, &mux, &ctx.token_id, &1_050_0000000);
                    }
                }
            }
            _ => {
                let caller = if next_rand(&mut seed) % 2 == 0 {
                    &ctx.supplier
                } else {
                    &ctx.buyer
                };
                let _ = c.try_cancel_invoice(caller, &fp);
            }
        }

        // Invariant 1: Exact conservation of token supply (contract never traps/holds funds)
        let now_total = tok.balance(&ctx.supplier)
            + tok.balance(&ctx.buyer)
            + tok.balance(&ctx.lender_a)
            + tok.balance(&ctx.lender_b)
            + tok.balance(&ctx.contract_id);
        assert_eq!(now_total, initial_total);
        assert_eq!(tok.balance(&ctx.contract_id), 0);

        // Invariant 2: Monotonic lifecycle funnel inequalities
        let stats = c.get_stats();
        assert!(stats.total_settled <= stats.total_financed);
        assert!(stats.total_financed <= stats.total_attested);
        assert!(stats.total_attested <= stats.total_registered);
        assert!(stats.total_cancelled + stats.total_financed <= stats.total_registered);
    }

    // Invariant 3: Bijection between assigned mux_ids and Financed/Settled records
    let stats = c.get_stats();
    for offset in 0..stats.total_financed {
        let mux_id = 100_001 + offset;
        let rec = c.get_invoice_by_mux_id(&mux_id).expect("mux_id must resolve");
        assert!(rec.status == InvoiceStatus::Financed || rec.status == InvoiceStatus::Settled);
        assert_eq!(rec.repayment_mux_id, mux_id);
    }
}
