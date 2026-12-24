use soroban_sdk::{testutils::Address as _, Address, Env};

use crate::tests::helpers::sha_tag;
use crate::{ClearMuxContract, ClearMuxContractClient};

#[test]
fn test_strict_soroban_auth_rejects_unsigned_calls() {
    // Deliberately do NOT call env.mock_all_auths()
    let env = Env::default();
    let contract_id = env.register(ClearMuxContract, ());
    let c = ClearMuxContractClient::new(&env, &contract_id);

    let supplier = Address::generate(&env);
    let buyer = Address::generate(&env);
    let fp = sha_tag(&env, b"FP-STRICT-AUTH");

    // Unsigned register_invoice must fail host auth check
    let res = c.try_register_invoice(&supplier, &buyer, &fp, &1_770_000_000);
    assert!(res.is_err());
}
