#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger, MuxedAddress as _},
    token, Address, Bytes, BytesN, Env, MuxedAddress,
};

fn create_env() -> (
    Env,
    Address,
    Address,
    Address,
    Address,
    Address,
    Address,
) {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|li| {
        li.timestamp = 1_766_500_000;
    });

    let contract_id = env.register(ClearMuxContract, ());
    let token_admin = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(token_admin);
    let token_id = sac.address();
    let token_admin_client = token::StellarAssetClient::new(&env, &token_id);

    let supplier = Address::generate(&env);
    let buyer = Address::generate(&env);
    let lender_a = Address::generate(&env);
    let lender_b = Address::generate(&env);

    let initial = 100_000_0000000_i128;
    token_admin_client.mint(&lender_a, &initial);
    token_admin_client.mint(&lender_b, &initial);
    token_admin_client.mint(&buyer, &initial);

    (env, contract_id, token_id, supplier, buyer, lender_a, lender_b)
}

fn sha_tag(env: &Env, s: &[u8]) -> BytesN<32> {
    env.crypto().sha256(&Bytes::from_slice(env, s)).to_bytes()
}

#[test]
fn test_poseidon2_fingerprint_determinism_and_sensitivity() {
    let (env, contract_id, _, _, _, _, _) = create_env();
    let client = ClearMuxContractClient::new(&env, &contract_id);

    let inv_ref = sha_tag(&env, b"INV-NG-2026-0042");
    let buyer_ref = sha_tag(&env, b"DANGOTE-LOGISTICS-LTD");
    let due = 1_769_000_000_u64;

    let fp1 = client.compute_invoice_fingerprint(&inv_ref, &buyer_ref, &25_000_0000000, &due);
    let fp2 = client.compute_invoice_fingerprint(&inv_ref, &buyer_ref, &25_000_0000000, &due);
    assert_eq!(fp1, fp2);

    // Changing face value by 1 stroop produces a completely different Poseidon2 digest
    let fp_diff_amt =
        client.compute_invoice_fingerprint(&inv_ref, &buyer_ref, &25_000_0000001, &due);
    assert_ne!(fp1, fp_diff_amt);

    // Changing due date produces a different digest
    let fp_diff_due =
        client.compute_invoice_fingerprint(&inv_ref, &buyer_ref, &25_000_0000000, &(due + 1));
    assert_ne!(fp1, fp_diff_due);
}

#[test]
fn test_poseidon2_terms_commitment_hides_private_bids() {
    let (env, contract_id, _, _, _, _, _) = create_env();
    let client = ClearMuxContractClient::new(&env, &contract_id);

    let fp = sha_tag(&env, b"FP-001");
    let salt_a = sha_tag(&env, b"lender-a-secret-salt");
    let salt_b = sha_tag(&env, b"lender-b-secret-salt");

    let c_a = client.compute_terms_commitment(&fp, &23_500_0000000, &600, &salt_a);
    let c_b = client.compute_terms_commitment(&fp, &23_500_0000000, &600, &salt_b);
    assert_ne!(c_a, c_b);
}

#[test]
fn test_full_lifecycle_and_double_financing_blocked() {
    let (env, contract_id, token_id, supplier, buyer, lender_a, lender_b) = create_env();
    let client = ClearMuxContractClient::new(&env, &contract_id);
    let token_client = token::Client::new(&env, &token_id);

    let inv_ref = sha_tag(&env, b"INV-LAGOS-881");
    let buyer_ref = sha_tag(&env, b"BUYER-CORP-NG");
    let face_value = 50_000_0000000_i128; // 50,000 USDC
    let advance_a = 47_500_0000000_i128; // 95% advance
    let due_date = 1_769_000_000_u64;

    // 1. Compute Protocol 25 BN254 Poseidon2 fingerprint
    let fp = client.compute_invoice_fingerprint(&inv_ref, &buyer_ref, &face_value, &due_date);
    assert_eq!(client.check_status(&fp), InvoiceStatus::Unregistered);

    // 2. Supplier registers fingerprint (no amount or invoice number stored on-chain)
    let reg = client.register_invoice(&supplier, &buyer, &fp, &due_date);
    assert_eq!(reg.status, InvoiceStatus::Registered);
    assert_eq!(reg.repayment_mux_id, 0);

    // 3. Buyer attests invoice authenticity
    let att = client.attest_invoice(&buyer, &fp);
    assert_eq!(att.status, InvoiceStatus::BuyerAttested);

    // 4. Lender A finances first -> wins atomically and gets Protocol 30 mux_id = 100_001
    let salt_a = sha_tag(&env, b"salt-a");
    let terms_a = client.compute_terms_commitment(&fp, &advance_a, &500, &salt_a);
    let fin = client.finance_invoice(&lender_a, &fp, &token_id, &advance_a, &terms_a);
    assert_eq!(fin.status, InvoiceStatus::Financed);
    assert_eq!(fin.lender, Some(lender_a.clone()));
    assert_eq!(fin.repayment_mux_id, 100_001);
    assert_eq!(token_client.balance(&supplier), advance_a);

    // 5. DOUBLE-FINANCING ATTACK: Lender B tries to finance the exact same invoice -> BLOCKED!
    let salt_b = sha_tag(&env, b"salt-b");
    let terms_b = client.compute_terms_commitment(&fp, &48_000_0000000, &400, &salt_b);
    let lender_b_before = token_client.balance(&lender_b);
    let res = client.try_finance_invoice(&lender_b, &fp, &token_id, &48_000_0000000, &terms_b);
    assert_eq!(res, Err(Ok(ClearMuxError::AlreadyFinanced)));
    assert_eq!(token_client.balance(&lender_b), lender_b_before);

    // 6. Protocol 30 Muxed Contract Address (`W...`) repayment routing
    let muxed_contract = MuxedAddress::new(contract_id.clone(), fin.repayment_mux_id);
    assert_eq!(muxed_contract.address(), contract_id);
    assert_eq!(muxed_contract.id(), Some(100_001));
    assert!(muxed_contract.to_strkey().len() > 56); // W... strkey

    let lender_a_before_settle = token_client.balance(&lender_a);
    let settled = client.settle_invoice(&buyer, &muxed_contract, &token_id, &face_value);
    assert_eq!(settled.status, InvoiceStatus::Settled);
    assert_eq!(
        token_client.balance(&lender_a),
        lender_a_before_settle + face_value
    );

    // 7. Verify stats and reverse mux lookup
    let stats = client.get_stats();
    assert_eq!(stats.total_registered, 1);
    assert_eq!(stats.total_attested, 1);
    assert_eq!(stats.total_financed, 1);
    assert_eq!(stats.total_settled, 1);

    let by_mux = client.get_invoice_by_mux_id(&100_001).unwrap();
    assert_eq!(by_mux.fingerprint, fp);
    assert_eq!(by_mux.status, InvoiceStatus::Settled);
}

#[test]
fn test_multiple_invoices_route_via_distinct_muxed_addresses() {
    let (env, contract_id, token_id, supplier, buyer, lender_a, lender_b) = create_env();
    let client = ClearMuxContractClient::new(&env, &contract_id);
    let token_client = token::Client::new(&env, &token_id);

    let fp1 = client.compute_invoice_fingerprint(
        &sha_tag(&env, b"INV-1"),
        &sha_tag(&env, b"BUYER-1"),
        &10_000_0000000,
        &1_770_000_000,
    );
    let fp2 = client.compute_invoice_fingerprint(
        &sha_tag(&env, b"INV-2"),
        &sha_tag(&env, b"BUYER-1"),
        &20_000_0000000,
        &1_770_000_000,
    );

    client.register_invoice(&supplier, &buyer, &fp1, &1_770_000_000);
    client.attest_invoice(&buyer, &fp1);
    let fin1 = client.finance_invoice(
        &lender_a,
        &fp1,
        &token_id,
        &9_500_0000000,
        &sha_tag(&env, b"t1"),
    );

    client.register_invoice(&supplier, &buyer, &fp2, &1_770_000_000);
    client.attest_invoice(&buyer, &fp2);
    let fin2 = client.finance_invoice(
        &lender_b,
        &fp2,
        &token_id,
        &19_000_0000000,
        &sha_tag(&env, b"t2"),
    );

    assert_eq!(fin1.repayment_mux_id, 100_001);
    assert_eq!(fin2.repayment_mux_id, 100_002);

    // Settle Invoice 2 first via its dedicated W... address -> pays Lender B
    let la_bal = token_client.balance(&lender_a);
    let lb_bal = token_client.balance(&lender_b);

    let mux2 = MuxedAddress::new(contract_id.clone(), 100_002);
    client.settle_invoice(&buyer, &mux2, &token_id, &20_000_0000000);
    assert_eq!(token_client.balance(&lender_b), lb_bal + 20_000_0000000);
    assert_eq!(token_client.balance(&lender_a), la_bal);

    // Settle Invoice 1 via its dedicated W... address -> pays Lender A
    let mux1 = MuxedAddress::new(contract_id.clone(), 100_001);
    client.settle_invoice(&buyer, &mux1, &token_id, &10_000_0000000);
    assert_eq!(token_client.balance(&lender_a), la_bal + 10_000_0000000);
}

#[test]
fn test_edge_cases_and_security_guards() {
    let (env, contract_id, token_id, supplier, buyer, lender_a, lender_b) = create_env();
    let client = ClearMuxContractClient::new(&env, &contract_id);

    let fp = sha_tag(&env, b"FP-EDGE");

    // Same party supplier == buyer rejected
    assert_eq!(
        client.try_register_invoice(&supplier, &supplier, &fp, &1_770_000_000),
        Err(Ok(ClearMuxError::SamePartyNotAllowed))
    );

    // Register once, duplicate rejected
    client.register_invoice(&supplier, &buyer, &fp, &1_770_000_000);
    assert_eq!(
        client.try_register_invoice(&supplier, &buyer, &fp, &1_770_000_000),
        Err(Ok(ClearMuxError::InvoiceAlreadyRegistered))
    );

    // Cannot finance before buyer attests
    assert_eq!(
        client.try_finance_invoice(&lender_a, &fp, &token_id, &1000, &sha_tag(&env, b"t")),
        Err(Ok(ClearMuxError::InvalidState))
    );

    // Wrong buyer cannot attest
    assert_eq!(
        client.try_attest_invoice(&lender_b, &fp),
        Err(Ok(ClearMuxError::UnauthorizedParty))
    );

    client.attest_invoice(&buyer, &fp);

    // Zero advance rejected
    assert_eq!(
        client.try_finance_invoice(&lender_a, &fp, &token_id, &0, &sha_tag(&env, b"t")),
        Err(Ok(ClearMuxError::InvalidAmount))
    );

    // Finance succeeds
    let fin = client.finance_invoice(&lender_a, &fp, &token_id, &5_000, &sha_tag(&env, b"t"));

    // Unmuxed C... address rejected on settlement
    let unmuxed = MuxedAddress::from(contract_id.clone());
    assert_eq!(
        client.try_settle_invoice(&buyer, &unmuxed, &token_id, &5_500),
        Err(Ok(ClearMuxError::InvalidMuxedAddress))
    );

    // Unknown mux_id rejected
    let bad_mux = MuxedAddress::new(contract_id.clone(), 999_999);
    assert_eq!(
        client.try_settle_invoice(&buyer, &bad_mux, &token_id, &5_500),
        Err(Ok(ClearMuxError::MuxIdNotFound))
    );

    // Wrong contract muxed address rejected
    let other_contract = env.register(ClearMuxContract, ());
    let wrong_contract_mux = MuxedAddress::new(other_contract, fin.repayment_mux_id);
    assert_eq!(
        client.try_settle_invoice(&buyer, &wrong_contract_mux, &token_id, &5_500),
        Err(Ok(ClearMuxError::InvalidMuxedAddress))
    );

    // Valid settlement succeeds, double settlement rejected
    let good_mux = MuxedAddress::new(contract_id.clone(), fin.repayment_mux_id);
    client.settle_invoice(&buyer, &good_mux, &token_id, &5_500);
    assert_eq!(
        client.try_settle_invoice(&buyer, &good_mux, &token_id, &5_500),
        Err(Ok(ClearMuxError::AlreadySettled))
    );
}
