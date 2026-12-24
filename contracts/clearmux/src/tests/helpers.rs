use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token, Address, Bytes, BytesN, Env,
};

use crate::{ClearMuxContract, ClearMuxContractClient};

pub struct EnvCtx {
    pub env: Env,
    pub contract_id: Address,
    pub token_id: Address,
    pub supplier: Address,
    pub buyer: Address,
    pub lender_a: Address,
    pub lender_b: Address,
}

pub fn setup_ctx() -> EnvCtx {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|li| {
        li.timestamp = 1_766_500_000;
        li.sequence_number = 1_000;
    });

    let contract_id = env.register(ClearMuxContract, ());
    let token_admin = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(token_admin);
    let token_id = sac.address();
    let admin_client = token::StellarAssetClient::new(&env, &token_id);

    let supplier = Address::generate(&env);
    let buyer = Address::generate(&env);
    let lender_a = Address::generate(&env);
    let lender_b = Address::generate(&env);

    let initial = 500_000_0000000_i128;
    admin_client.mint(&lender_a, &initial);
    admin_client.mint(&lender_b, &initial);
    admin_client.mint(&buyer, &initial);

    EnvCtx {
        env,
        contract_id,
        token_id,
        supplier,
        buyer,
        lender_a,
        lender_b,
    }
}

pub fn client(ctx: &EnvCtx) -> ClearMuxContractClient<'_> {
    ClearMuxContractClient::new(&ctx.env, &ctx.contract_id)
}

pub fn sha_tag(env: &Env, s: &[u8]) -> BytesN<32> {
    env.crypto().sha256(&Bytes::from_slice(env, s)).to_bytes()
}
