use crate::errors::ClearMuxError;
use crate::tests::helpers::{client, setup_ctx, sha_tag};
use crate::types::InvoiceStatus;

#[test]
fn test_unregistered_fingerprint_and_unknown_mux_id_queries() {
    let ctx = setup_ctx();
    let c = client(&ctx);

    let unknown_fp = sha_tag(&ctx.env, b"NON-EXISTENT-FP");
    assert_eq!(c.check_status(&unknown_fp), InvoiceStatus::Unregistered);
    assert_eq!(c.get_invoice(&unknown_fp), None);
    assert_eq!(c.get_invoice_by_mux_id(&888_888), None);

    assert_eq!(
        c.try_verify_terms_commitment(&unknown_fp, &10_000, &500, &unknown_fp),
        Err(Ok(ClearMuxError::InvoiceNotFound))
    );
}
