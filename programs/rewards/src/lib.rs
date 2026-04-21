pub mod constants;
pub mod error;
pub mod instructions;
pub mod state;

use anchor_lang::prelude::*;

pub use constants::*;
pub use instructions::*;
pub use state::*;

declare_id!("3kmuW9QKnmGUWHH9DUZppZt2fbfNqUPTEGvQXseSXVqG");

#[program]
pub mod rewards {
    use super::*;

    pub fn initialize_config(ctx: Context<InitializeConfig>) -> Result<()> {
        initialize_config::handle_initialize_config(ctx)
    }

    pub fn create_member(ctx: Context<CreateMember>, username: String) -> Result<()> {
        create_member::handle_create_member(ctx, username)
    }

    pub fn update_points(ctx: Context<UpdatePoints>, delta: i64) -> Result<()> {
        update_points::handle_update_points(ctx, delta)
    }

    pub fn deactivate_member(ctx: Context<DeactivateMember>) -> Result<()> {
        deactivate_member::handle_deactivate_member(ctx)
    }
}
