use anchor_lang::prelude::*;

use crate::{error::RewardsError, Config, MemberAccount, CONFIG_SEED, MEMBER_SEED};

#[derive(Accounts)]
pub struct UpdatePoints<'info> {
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

pub fn handle_update_points(ctx: Context<UpdatePoints>, delta: i64) -> Result<()> {
    let config = &ctx.accounts.config;
    let member = &mut ctx.accounts.member;

    require_keys_eq!(
        ctx.accounts.admin.key(),
        config.admin,
        RewardsError::Unauthorized
    );
    require!(member.is_active, RewardsError::MemberInactive);

    member.points = if delta < 0 {
        member
            .points
            .checked_sub(delta.unsigned_abs())
            .ok_or(error!(RewardsError::NegativePointsNotAllowed))?
    } else {
        member
            .points
            .checked_add(delta as u64)
            .ok_or(error!(RewardsError::PointsOverflow))?
    };
    member.level = MemberAccount::level_for_points(member.points);

    Ok(())
}
