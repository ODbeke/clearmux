use crate::errors::ClearMuxError;
use crate::tests::helpers::{client, setup_ctx, sha_tag};

#[test]
fn test_same_party_conflicts_rejected_at_registration_and_financing() {
    let ctx = setup_ctx();
    let c = client(&ctx);

    let fp = sha_tag(&ctx.env, b"FP-SAME-PARTY");

    // Supplier cannot equal Buyer
    assert_eq!(
        c.try_register_invoice(&ctx.supplier, &ctx.supplier, &fp, &1_770_000_000),
        Err(Ok(ClearMuxError::SamePartyNotAllowed))
    );

    c.register_invoice(&ctx.supplier, &ctx.buyer, &fp, &1_770_000_000);
    c.attest_invoice(&ctx.buyer, &fp);

    // Supplier cannot self-finance as Lender
    assert_eq!(
        c.try_finance_invoice(
            &ctx.supplier,
            &fp,
            &ctx.token_id,
            &1_000,
            &sha_tag(&ctx.env, b"t")
        ),
        Err(Ok(ClearMuxError::SamePartyNotAllowed))
    );

    // Buyer cannot finance their own payable as Lender
    assert_eq!(
        c.try_finance_invoice(
            &ctx.buyer,
            &fp,
            &ctx.token_id,
            &1_000,
            &sha_tag(&ctx.env, b"t")
        ),
        Err(Ok(ClearMuxError::SamePartyNotAllowed))
    );
}
