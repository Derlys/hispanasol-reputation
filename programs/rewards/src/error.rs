use anchor_lang::prelude::*;

#[error_code]
pub enum RewardsError {
    #[msg("Username too long. Max 32 bytes.")]
    UsernameTooLong,
    #[msg("Unauthorized admin action.")]
    Unauthorized,
    #[msg("Member is inactive.")]
    MemberInactive,
    #[msg("Points cannot be negative.")]
    NegativePointsNotAllowed,
    #[msg("Points overflow.")]
    PointsOverflow,
    #[msg("Member is already inactive.")]
    MemberAlreadyInactive,
}
