#![no_std]

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, panic_with_error, token, Address, Env,
    String, Vec,
};

const MAX_PENALTY_BPS: u32 = 10_000;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    AlreadyJoined = 3,
    UserNotFound = 4,
    SavingExists = 5,
    SavingNotFound = 6,
    InvalidAmount = 7,
    InvalidMaturity = 8,
    InvalidPenalty = 9,
    AlreadyWithdrawn = 10,
}

#[derive(Clone)]
#[contracttype]
pub struct UserData {
    pub display_name: String,
    pub joined_at: u64,
    pub savings_count: u32,
}

#[derive(Clone)]
#[contracttype]
pub struct SavingData {
    pub name: String,
    pub safe_mode: bool,
    pub amount: i128,
    pub maturity_time: u64,
    pub penalty_bps: u32,
    pub start_time: u64,
    pub withdrawn: bool,
}

#[derive(Clone)]
#[contracttype]
pub enum DataKey {
    Admin,
    Token,
    User(Address),
    Saving(Address, String),
    SavingNames(Address),
}

#[contract]
pub struct StellarSave;

#[contractimpl]
impl StellarSave {
    pub fn initialize(env: Env, admin: Address, token: Address) {
        if env.storage().instance().has(&DataKey::Admin) {
            panic_with_error!(&env, Error::AlreadyInitialized);
        }

        admin.require_auth();
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Token, &token);
    }

    pub fn join(env: Env, user: Address, display_name: String) -> UserData {
        user.require_auth();
        require_initialized(&env);

        let key = DataKey::User(user.clone());
        if env.storage().persistent().has(&key) {
            panic_with_error!(&env, Error::AlreadyJoined);
        }

        let data = UserData {
            display_name,
            joined_at: env.ledger().timestamp(),
            savings_count: 0,
        };
        let names: Vec<String> = Vec::new(&env);

        env.storage().persistent().set(&key, &data);
        env.storage()
            .persistent()
            .set(&DataKey::SavingNames(user), &names);

        data
    }

    pub fn create_saving(
        env: Env,
        user: Address,
        name: String,
        amount: i128,
        maturity_time: u64,
        penalty_bps: u32,
        safe_mode: bool,
    ) -> SavingData {
        user.require_auth();
        require_initialized(&env);
        require_joined(&env, &user);
        validate_saving_input(&env, amount, maturity_time, penalty_bps);

        let saving_key = DataKey::Saving(user.clone(), name.clone());
        if env.storage().persistent().has(&saving_key) {
            panic_with_error!(&env, Error::SavingExists);
        }

        transfer_to_contract(&env, &user, amount);

        let saving = SavingData {
            name: name.clone(),
            safe_mode,
            amount,
            maturity_time,
            penalty_bps,
            start_time: env.ledger().timestamp(),
            withdrawn: false,
        };

        let user_key = DataKey::User(user.clone());
        let mut user_data: UserData = env.storage().persistent().get(&user_key).unwrap();
        user_data.savings_count += 1;

        let names_key = DataKey::SavingNames(user);
        let mut names: Vec<String> = env.storage().persistent().get(&names_key).unwrap();
        names.push_back(name);

        env.storage().persistent().set(&saving_key, &saving);
        env.storage().persistent().set(&user_key, &user_data);
        env.storage().persistent().set(&names_key, &names);

        saving
    }

    pub fn increment_saving(env: Env, user: Address, name: String, amount: i128) -> SavingData {
        user.require_auth();
        require_initialized(&env);
        if amount <= 0 {
            panic_with_error!(&env, Error::InvalidAmount);
        }

        let key = DataKey::Saving(user.clone(), name);
        let mut saving: SavingData = get_saving_or_panic(&env, &key);
        if saving.withdrawn {
            panic_with_error!(&env, Error::AlreadyWithdrawn);
        }

        transfer_to_contract(&env, &user, amount);
        saving.amount += amount;
        env.storage().persistent().set(&key, &saving);

        saving
    }

    pub fn withdraw_saving(env: Env, user: Address, name: String) -> i128 {
        user.require_auth();
        require_initialized(&env);

        let key = DataKey::Saving(user.clone(), name);
        let mut saving: SavingData = get_saving_or_panic(&env, &key);
        if saving.withdrawn {
            panic_with_error!(&env, Error::AlreadyWithdrawn);
        }

        let mut penalty = 0i128;
        if env.ledger().timestamp() < saving.maturity_time {
            penalty = saving.amount * i128::from(saving.penalty_bps) / i128::from(MAX_PENALTY_BPS);
        }
        let payout = saving.amount - penalty;

        let token_client = token::Client::new(&env, &token_address(&env));
        let contract = env.current_contract_address();
        let admin: Address = env.storage().instance().get(&DataKey::Admin).unwrap();

        if payout > 0 {
            token_client.transfer(&contract, &user, &payout);
        }
        if penalty > 0 {
            token_client.transfer(&contract, &admin, &penalty);
        }

        saving.withdrawn = true;
        saving.amount = 0;
        env.storage().persistent().set(&key, &saving);

        payout
    }

    pub fn get_user(env: Env, user: Address) -> Option<UserData> {
        env.storage().persistent().get(&DataKey::User(user))
    }

    pub fn get_saving(env: Env, user: Address, name: String) -> Option<SavingData> {
        env.storage().persistent().get(&DataKey::Saving(user, name))
    }

    pub fn get_saving_names(env: Env, user: Address) -> Vec<String> {
        env.storage()
            .persistent()
            .get(&DataKey::SavingNames(user))
            .unwrap_or(Vec::new(&env))
    }

    pub fn get_admin(env: Env) -> Option<Address> {
        env.storage().instance().get(&DataKey::Admin)
    }

    pub fn get_token(env: Env) -> Option<Address> {
        env.storage().instance().get(&DataKey::Token)
    }
}

fn require_initialized(env: &Env) {
    if !env.storage().instance().has(&DataKey::Admin) {
        panic_with_error!(env, Error::NotInitialized);
    }
}

fn require_joined(env: &Env, user: &Address) {
    if !env.storage().persistent().has(&DataKey::User(user.clone())) {
        panic_with_error!(env, Error::UserNotFound);
    }
}

fn validate_saving_input(env: &Env, amount: i128, maturity_time: u64, penalty_bps: u32) {
    if amount <= 0 {
        panic_with_error!(env, Error::InvalidAmount);
    }
    if maturity_time <= env.ledger().timestamp() {
        panic_with_error!(env, Error::InvalidMaturity);
    }
    if penalty_bps > MAX_PENALTY_BPS {
        panic_with_error!(env, Error::InvalidPenalty);
    }
}

fn get_saving_or_panic(env: &Env, key: &DataKey) -> SavingData {
    env.storage().persistent().get(key).unwrap_or_else(|| {
        panic_with_error!(env, Error::SavingNotFound);
    })
}

fn token_address(env: &Env) -> Address {
    env.storage()
        .instance()
        .get(&DataKey::Token)
        .unwrap_or_else(|| {
            panic_with_error!(env, Error::NotInitialized);
        })
}

fn transfer_to_contract(env: &Env, from: &Address, amount: i128) {
    let token_client = token::Client::new(env, &token_address(env));
    token_client.transfer(from, &env.current_contract_address(), &amount);
}
