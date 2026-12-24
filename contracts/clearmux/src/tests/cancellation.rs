use crate::errors::ClearMuxError;
use crate::tests::helpers::{client, setup_ctx, sha_tag};
use crate::types::InvoiceStatus;

#[test]
fn test_pre_financing_cancellation_and_post_financing_immutability() {
    let ctx = setup_ctx();
    let c = client(&ctx);

    let fp1 = sha_tag(&ctx.env, b"FP-CANCEL-1");
    c.register_invoice(&ctx.supplier, &ctx.buyer, &fp1, &1_770_000_000);

    // Unrelated lender cannot cancel
    assert_eq!(
        c.try_cancel_invoice(&ctx.lender_a, &fp1),
        Err(Ok(ClearMuxError::UnauthorizedParty))
    );

    // Supplier cancels before financing -> succeeds
    let cancelled = c.cancel_invoice(&ctx.supplier, &fp1);
    assert_eq!(cancelled.status, InvoiceStatus::Cancelled);

    // Buyer cannot attest a cancelled invoice
    assert_eq!(
        c.try_attest_invoice(&ctx.buyer, &fp1),
        Err(Ok(ClearMuxError::InvoiceCancelled))
    );

    // Second invoice: attested, then buyer cancels before financing -> lender blocked
    let fp2 = sha_tag(&ctx.env, b"FP-CANCEL-2");
    c.register_invoice(&ctx.supplier, &ctx.buyer, &fp2, &1_770_000_000);
    c.attest_invoice(&ctx.buyer, &fp2);
    c.cancel_invoice(&ctx.buyer, &fp2);

    assert_eq!(
        c.try_finance_invoice(
            &ctx.lender_a,
            &fp2,
            &ctx.token_id,
            &5_000,
            &sha_tag(&ctx.env, b"t")
        ),
        Err(Ok(ClearMuxError::InvoiceCancelled))
    );

    // Third invoice: once financed, neither supplier nor buyer can cancel!
    let fp3 = sha_tag(&ctx.env, b"FP-NO-CANCEL-AFTER-FINANCE");
    c.register_invoice(&ctx.supplier, &ctx.buyer, &fp3, &1_770_000_000);
    c.attest_invoice(&ctx.buyer, &fp3);
    c.finance_invoice(
        &ctx.lender_a,
        &fp3,
        &ctx.token_id,
        &5_000,
        &sha_tag(&ctx.env, b"t"),
    );

    assert_eq!(
        c.try_cancel_invoice(&ctx.supplier, &fp3),
        Err(Ok(ClearMuxError::AlreadyFinanced))
    );
    assert_eq!(
        c.try_cancel_invoice(&ctx.buyer, &fp3),
        Err(Ok(ClearMuxError::AlreadyFinanced))
    );
}
