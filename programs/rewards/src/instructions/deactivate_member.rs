use anchor_lang::prelude::*;

use crate::{error::RewardsError, Config, MemberAccount, CONFIG_SEED, MEMBER_SEED};

#[derive(Accounts)]
pub struct DeactivateMember<'info> {
    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump
    )]
    pub config: Account<'info, Config>,

    #[account(
        mut,
        seeds = [MEMBER_SEED, member.authority.as_ref()],
        bump = member.bump
    )]
    pub member: Account<'info, MemberAccount>,

    pub admin: Signer<'info>,
}

pub fn handle_deactivate_member(ctx: Context<DeactivateMember>) -> Result<()> {
    let config = &ctx.accounts.config;
    let member = &mut ctx.accounts.member;

    require_keys_eq!(
        ctx.accounts.admin.key(),
        config.admin,
        RewardsError::Unauthorized
    );
    require!(member.is_active, RewardsError::MemberAlreadyInactive);

    member.is_active = false;

    Ok(())
}
