use soroban_sdk::{testutils::Address as _, token, Address, Vec};

use crate::errors::ClearMuxError;
use crate::tests::helpers::{client, setup_ctx, sha_tag};

#[test]
fn test_ten_competing_lenders_strictly_one_winner() {
    let ctx = setup_ctx();
    let c = client(&ctx);
    let admin = token::StellarAssetClient::new(&ctx.env, &ctx.token_id);
    let tok = token::Client::new(&ctx.env, &ctx.token_id);

    let fp = c.compute_invoice_fingerprint(
        &sha_tag(&ctx.env, b"INV-RACE-10"),
        &sha_tag(&ctx.env, b"BUYER-RACE"),
        &80_000_0000000,
        &1_770_000_000,
    );
    c.register_invoice(&ctx.supplier, &ctx.buyer, &fp, &1_770_000_000);
    c.attest_invoice(&ctx.buyer, &fp);

    let mut lenders: Vec<Address> = Vec::new(&ctx.env);
    for _ in 0..10 {
        let l = Address::generate(&ctx.env);
        admin.mint(&l, &100_000_0000000);
        lenders.push_back(l);
    }

    let mut winners = 0_u32;
    let mut blocked = 0_u32;

    for i in 0..10_u32 {
        let lender = lenders.get(i).unwrap();
        let advance = (75_000 + (i as i128) * 100) * 10_000_000;
        let terms = c.compute_terms_commitment(
            &fp,
            &advance,
            &(600 - i * 10),
            &sha_tag(&ctx.env, &[i as u8; 8]),
        );

        let before = tok.balance(&lender);
        match c.try_finance_invoice(&lender, &fp, &ctx.token_id, &advance, &terms) {
            Ok(Ok(rec)) => {
                winners += 1;
                assert_eq!(i, 0);
                assert_eq!(rec.repayment_mux_id, 100_001);
                assert_eq!(tok.balance(&lender), before - advance);
            }
            Err(Ok(ClearMuxError::AlreadyFinanced)) => {
                blocked += 1;
                assert_eq!(tok.balance(&lender), before);
            }
            other => panic!("unexpected result: {:?}", other),
        }
    }

    assert_eq!(winners, 1);
    assert_eq!(blocked, 9);
}
