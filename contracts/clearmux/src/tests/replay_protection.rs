use soroban_sdk::{testutils::MuxedAddress as _, MuxedAddress};

use crate::errors::ClearMuxError;
use crate::tests::helpers::{client, setup_ctx, sha_tag};

#[test]
fn test_replay_protection_blocks_duplicate_attest_cancel_and_settle() {
    let ctx = setup_ctx();
    let c = client(&ctx);

    let fp = sha_tag(&ctx.env, b"FP-REPLAY");
    c.register_invoice(&ctx.supplier, &ctx.buyer, &fp, &1_770_000_000);
    c.attest_invoice(&ctx.buyer, &fp);

    // Duplicate attestation rejected
    assert_eq!(
        c.try_attest_invoice(&ctx.buyer, &fp),
        Err(Ok(ClearMuxError::InvalidState))
    );

    let fin = c.finance_invoice(
        &ctx.lender_a,
        &fp,
        &ctx.token_id,
        &5_000,
        &sha_tag(&ctx.env, b"tr"),
    );
    let mux = MuxedAddress::new(ctx.contract_id.clone(), fin.repayment_mux_id);
    c.settle_invoice(&ctx.buyer, &mux, &ctx.token_id, &5_250);

    // Duplicate settlement rejected
    assert_eq!(
        c.try_settle_invoice(&ctx.buyer, &mux, &ctx.token_id, &5_250),
        Err(Ok(ClearMuxError::AlreadySettled))
    );

    // Duplicate cancellation on a separate cancelled invoice rejected
    let fp2 = sha_tag(&ctx.env, b"FP-REPLAY-CANCEL");
    c.register_invoice(&ctx.supplier, &ctx.buyer, &fp2, &1_770_000_000);
    c.cancel_invoice(&ctx.buyer, &fp2);
    assert_eq!(
        c.try_cancel_invoice(&ctx.buyer, &fp2),
        Err(Ok(ClearMuxError::InvoiceCancelled))
    );
}
