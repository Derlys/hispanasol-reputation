use anchor_lang::prelude::*;

use crate::MAX_USERNAME_LEN;

#[account]
pub struct Config {
    pub admin: Pubkey,
    pub total_members: u64,
    pub bump: u8,
}

impl Config {
    pub const INIT_SPACE: usize = 32 + 8 + 1;
}

#[account]
pub struct MemberAccount {
    pub authority: Pubkey,
    pub username: String,
    pub points: u64,
    pub level: u8,
    pub is_active: bool,
    pub bump: u8,
}

impl MemberAccount {
    pub const INIT_SPACE: usize = 32 + 4 + MAX_USERNAME_LEN + 8 + 1 + 1 + 1;

    pub fn level_for_points(points: u64) -> u8 {
        match points {
            0..=99 => 0,
            100..=499 => 1,
            _ => 2,
        }
    }
}
