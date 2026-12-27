use soroban_sdk::{
    symbol_short,
    testutils::{Address as _, Ledger},
    token, vec, Address, Bytes, BytesN, Env, Vec,
};

use crate::types::Sep40Asset;
use crate::{ClearMuxContract, ClearMuxContractClient};

pub struct RouterCtx {
    pub env: Env,
    pub contract_id: Address,
    pub token_id: Address,
    pub merchant: Address,
    pub primary_recipient: Address,
    pub fee_recipient: Address,
    pub payer: Address,
    pub second_payer: Address,
}

pub fn setup_ctx() -> RouterCtx {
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

    let merchant = Address::generate(&env);
    let primary_recipient = Address::generate(&env);
    let fee_recipient = Address::generate(&env);
    let payer = Address::generate(&env);
    let second_payer = Address::generate(&env);

    let initial = 5_000_000_000_000_i128;
    admin_client.mint(&payer, &initial);
    admin_client.mint(&second_payer, &initial);

    RouterCtx {
        env,
        contract_id,
        token_id,
        merchant,
        primary_recipient,
        fee_recipient,
        payer,
        second_payer,
    }
}

pub fn client(ctx: &RouterCtx) -> ClearMuxContractClient<'_> {
    ClearMuxContractClient::new(&ctx.env, &ctx.contract_id)
}

pub fn sha_salt(env: &Env, tag: &[u8]) -> BytesN<32> {
    env.crypto().sha256(&Bytes::from_slice(env, tag)).to_bytes()
}

pub fn empty_oracles(env: &Env) -> Vec<Address> {
    vec![env]
}

pub fn xlm_sep40(env: &Env) -> Sep40Asset {
    let _ = env;
    Sep40Asset::Other(symbol_short!("XLM"))
}
