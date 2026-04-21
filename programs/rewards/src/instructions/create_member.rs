use anchor_lang::prelude::*;

use crate::{
    error::RewardsError, Config, MemberAccount, CONFIG_SEED, MAX_USERNAME_LEN, MEMBER_SEED,
};

#[derive(Accounts)]
pub struct CreateMember<'info> {
    #[account(
        mut,
        seeds = [CONFIG_SEED],
        bump = config.bump
    )]
    pub config: Account<'info, Config>,

    #[account(
        init,
        payer = authority,
        space = 8 + MemberAccount::INIT_SPACE,
        seeds = [MEMBER_SEED, authority.key().as_ref()],
        bump
    )]
    pub member: Account<'info, MemberAccount>,

    #[account(mut)]
    pub authority: Signer<'info>,

    pub system_program: Program<'info, System>,
}

pub fn handle_create_member(ctx: Context<CreateMember>, username: String) -> Result<()> {
    require!(
        username.as_bytes().len() <= MAX_USERNAME_LEN,
        RewardsError::UsernameTooLong
    );

    let member = &mut ctx.accounts.member;
    let config = &mut ctx.accounts.config;
    member.authority = ctx.accounts.authority.key();
    member.username = username;
    member.points = 0;
    member.level = MemberAccount::level_for_points(member.points);
    member.is_active = true;
    member.bump = ctx.bumps.member;

    config.total_members += 1;

    Ok(())
}
