const assert = require("node:assert/strict");
const os = require("node:os");
const path = require("node:path");
const anchor = require("@anchor-lang/core");

process.env.ANCHOR_PROVIDER_URL ??= "http://127.0.0.1:8899";
process.env.ANCHOR_WALLET ??= path.join(os.homedir(), ".config/solana/id.json");

const provider = anchor.AnchorProvider.env();
anchor.setProvider(provider);

const program = anchor.workspace.rewards;
const { Keypair, LAMPORTS_PER_SOL, SystemProgram } = anchor.web3;
const [configPda, configBump] = anchor.web3.PublicKey.findProgramAddressSync(
  [Buffer.from("config")],
  program.programId
);

let expectedTotalMembers = 0;

async function airdrop(pubkey, sol = 2) {
  const signature = await provider.connection.requestAirdrop(
    pubkey,
    sol * LAMPORTS_PER_SOL
  );
  const latestBlockhash = await provider.connection.getLatestBlockhash();

  await provider.connection.confirmTransaction(
    {
      signature,
      ...latestBlockhash,
    },
    "confirmed"
  );
}

function deriveMemberPda(authorityPubkey) {
  return anchor.web3.PublicKey.findProgramAddressSync(
    [Buffer.from("member"), authorityPubkey.toBuffer()],
    program.programId
  );
}

async function createMember(username) {
  const authority = Keypair.generate();
  const [memberPda, memberBump] = deriveMemberPda(authority.publicKey);

  await airdrop(authority.publicKey);
  await program.methods
    .createMember(username)
    .accounts({
      config: configPda,
      member: memberPda,
      authority: authority.publicKey,
      systemProgram: SystemProgram.programId,
    })
    .signers([authority])
    .rpc();

  expectedTotalMembers += 1;

  return { authority, memberPda, memberBump };
}

async function expectAnchorError(promise, expectedMessage) {
  try {
    await promise;
    assert.fail(`Expected error containing "${expectedMessage}"`);
  } catch (error) {
    assert.ok(
      String(error).includes(expectedMessage),
      `Expected "${expectedMessage}" in error: ${error}`
    );
  }
}

describe("rewards", () => {
  jest.setTimeout(30000);

  it("initialize_config creates the config PDA", async () => {
    await program.methods
      .initializeConfig()
      .accounts({
        config: configPda,
        admin: provider.wallet.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    const config = await program.account.config.fetch(configPda);

    assert.equal(config.admin.toBase58(), provider.wallet.publicKey.toBase58());
    assert.equal(config.totalMembers.toNumber(), 0);
    assert.equal(config.bump, configBump);
  });

  it("create_member stores the member data and increments total members", async () => {
    const username = "alice";
    const { authority, memberPda, memberBump } = await createMember(username);
    const member = await program.account.memberAccount.fetch(memberPda);
    const config = await program.account.config.fetch(configPda);

    assert.equal(member.authority.toBase58(), authority.publicKey.toBase58());
    assert.equal(member.username, username);
    assert.equal(member.points.toNumber(), 0);
    assert.equal(member.level, 0);
    assert.equal(member.isActive, true);
    assert.equal(member.bump, memberBump);
    assert.equal(config.totalMembers.toNumber(), expectedTotalMembers);
  });

  it("create_member rejects usernames longer than 32 bytes", async () => {
    const authority = Keypair.generate();
    const [memberPda] = deriveMemberPda(authority.publicKey);

    await airdrop(authority.publicKey);
    await expectAnchorError(
      program.methods
        .createMember("x".repeat(33))
        .accounts({
          config: configPda,
          member: memberPda,
          authority: authority.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([authority])
        .rpc(),
      "Username too long. Max 32 bytes."
    );
  });

  it("update_points by the admin updates points and level thresholds", async () => {
    const { memberPda } = await createMember("points-user");

    await program.methods
      .updatePoints(new anchor.BN(99))
      .accounts({
        config: configPda,
        member: memberPda,
        admin: provider.wallet.publicKey,
      })
      .rpc();
    let member = await program.account.memberAccount.fetch(memberPda);
    assert.equal(member.points.toNumber(), 99);
    assert.equal(member.level, 0);

    await program.methods
      .updatePoints(new anchor.BN(1))
      .accounts({
        config: configPda,
        member: memberPda,
        admin: provider.wallet.publicKey,
      })
      .rpc();
    member = await program.account.memberAccount.fetch(memberPda);
    assert.equal(member.points.toNumber(), 100);
    assert.equal(member.level, 1);

    await program.methods
      .updatePoints(new anchor.BN(400))
      .accounts({
        config: configPda,
        member: memberPda,
        admin: provider.wallet.publicKey,
      })
      .rpc();
    member = await program.account.memberAccount.fetch(memberPda);
    assert.equal(member.points.toNumber(), 500);
    assert.equal(member.level, 2);
  });

  it("update_points rejects unauthorized callers", async () => {
    const { memberPda } = await createMember("unauthorized-target");
    const outsider = Keypair.generate();

    await airdrop(outsider.publicKey);
    await expectAnchorError(
      program.methods
        .updatePoints(new anchor.BN(1))
        .accounts({
          config: configPda,
          member: memberPda,
          admin: outsider.publicKey,
        })
        .signers([outsider])
        .rpc(),
      "Unauthorized admin action."
    );
  });

  it("update_points rejects deltas that would make the balance negative", async () => {
    const { memberPda } = await createMember("negative-target");

    await expectAnchorError(
      program.methods
        .updatePoints(new anchor.BN(-1))
        .accounts({
          config: configPda,
          member: memberPda,
          admin: provider.wallet.publicKey,
        })
        .rpc(),
      "Points cannot be negative."
    );
  });

  it("deactivate_member marks the member inactive", async () => {
    const { memberPda } = await createMember("inactive-member");

    await program.methods
      .deactivateMember()
      .accounts({
        config: configPda,
        member: memberPda,
        admin: provider.wallet.publicKey,
      })
      .rpc();

    const member = await program.account.memberAccount.fetch(memberPda);
    assert.equal(member.isActive, false);
  });

  it("deactivate_member rejects a second deactivation", async () => {
    const { memberPda } = await createMember("inactive-twice");

    await program.methods
      .deactivateMember()
      .accounts({
        config: configPda,
        member: memberPda,
        admin: provider.wallet.publicKey,
      })
      .rpc();

    await expectAnchorError(
      program.methods
        .deactivateMember()
        .accounts({
          config: configPda,
          member: memberPda,
          admin: provider.wallet.publicKey,
        })
        .rpc(),
      "Member is already inactive."
    );
  });

  it("update_points rejects updates to inactive members", async () => {
    const { memberPda } = await createMember("inactive-update");

    await program.methods
      .deactivateMember()
      .accounts({
        config: configPda,
        member: memberPda,
        admin: provider.wallet.publicKey,
      })
      .rpc();

    await expectAnchorError(
      program.methods
        .updatePoints(new anchor.BN(10))
        .accounts({
          config: configPda,
          member: memberPda,
          admin: provider.wallet.publicKey,
        })
        .rpc(),
      "Member is inactive."
    );
  });
});
