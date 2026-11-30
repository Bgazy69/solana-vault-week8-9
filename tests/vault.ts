/**
 * Тесты для Simple Vault на devnet
 *
 * Сценарий:
 *   1. Admin создаёт vault (initialize_vault)
 *   2. Пользователи A и B создают свои карточки (create_user_card)
 *   3. Повторное создание карточки A падает
 *   4. A вносит 100 токенов → 100 shares, B вносит 50 → 50 shares
 *   5. Депозит без карточки и депозит 0 — ошибки
 */

import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { createMint, createAccount, mintTo, getAccount } from "@solana/spl-token";
import {
  Keypair,
  PublicKey,
  LAMPORTS_PER_SOL,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import { assert } from "chai";
import { SimpleVault } from "../target/types/simple_vault";

// Переводим SOL от admin → pubkey (обходит rate limit devnet airdrop)
async function fundFromAdmin(
  provider: anchor.AnchorProvider,
  admin: Keypair,
  pubkey: PublicKey,
  lamports = 0.05 * LAMPORTS_PER_SOL
) {
  const tx = new Transaction().add(
    SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: pubkey, lamports })
  );
  await provider.sendAndConfirm(tx, [admin]);
}

describe("simple_vault", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.SimpleVault as Program<SimpleVault>;
  const admin = (provider.wallet as anchor.Wallet).payer;
  const userA = Keypair.generate();
  const userB = Keypair.generate();

  let tokenMint: PublicKey;
  let vaultStatePDA: PublicKey;
  let vaultTokenAccountPDA: PublicKey;
  let shareMintPDA: PublicKey;
  let feeTokenAccount: PublicKey;

  // Токен-аккаунты (токен vault) и share-аккаунты пользователей
  const userC = Keypair.generate(); // без карточки
  const tokenAcc: Record<string, PublicKey> = {};
  const shareAcc: Record<string, PublicKey> = {};
  const UNIT = 1_000_000; // decimals = 6

  const deposit = (user: Keypair, amount: number) =>
    program.methods
      .deposit(new anchor.BN(amount))
      .accounts({
        vaultState: vaultStatePDA,
        userCard: cardPda(user.publicKey),
        vaultTokenAccount: vaultTokenAccountPDA,
        shareMint: shareMintPDA,
        userTokenAccount: tokenAcc[user.publicKey.toBase58()],
        feeTokenAccount: feeTokenAccount,
        userShareAccount: shareAcc[user.publicKey.toBase58()],
        user: user.publicKey,
      } as any)
      .signers([user])
      .rpc();

  const cardPda = (user: PublicKey) =>
    PublicKey.findProgramAddressSync(
      [Buffer.from("user_card"), vaultStatePDA.toBuffer(), user.toBuffer()],
      program.programId
    )[0];

  before(async () => {
    if (provider.connection.rpcEndpoint !== "http://127.0.0.1:8899") {
      throw new Error("Localnet tests only");
    }
    await fundFromAdmin(provider, admin, userA.publicKey);
    await fundFromAdmin(provider, admin, userB.publicKey);
    await fundFromAdmin(provider, admin, userC.publicKey);

    tokenMint = await createMint(provider.connection, admin, admin.publicKey, null, 6);
    // Комиссия қабылдайтын admin токен аккаунты
    feeTokenAccount = await createAccount(
      provider.connection,
      admin,
      tokenMint,
      admin.publicKey
    );

    [vaultStatePDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("vault"), tokenMint.toBuffer()],
      program.programId
    );
    [vaultTokenAccountPDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("vault_tokens"), tokenMint.toBuffer()],
      program.programId
    );
    [shareMintPDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("share_mint"), tokenMint.toBuffer()],
      program.programId
    );
  });

  it("initialize_vault: vault создан", async () => {
    await program.methods
      .initializeVault()
      .accounts({
        vaultState: vaultStatePDA,
        vaultTokenAccount: vaultTokenAccountPDA,
        shareMint: shareMintPDA,
        tokenMint,
        admin: admin.publicKey,
      } as any)
      .rpc();

    const vault = await program.account.vaultState.fetch(vaultStatePDA);
    assert.equal(vault.admin.toBase58(), admin.publicKey.toBase58());
    assert.equal(vault.tokenMint.toBase58(), tokenMint.toBase58());
    assert.equal(vault.shareMint.toBase58(), shareMintPDA.toBase58());
  });

  it("create_user_card: у каждого пользователя своя карточка", async () => {
    for (const user of [userA, userB]) {
      const userCard = cardPda(user.publicKey);
      await program.methods
        .createUserCard()
        .accounts({ vaultState: vaultStatePDA, userCard, user: user.publicKey } as any)
        .signers([user])
        .rpc();

      const card = await program.account.userCard.fetch(userCard);
      assert.equal(card.owner.toBase58(), user.publicKey.toBase58());
      assert.equal(card.vault.toBase58(), vaultStatePDA.toBase58());
    }
    assert.notEqual(cardPda(userA.publicKey).toBase58(), cardPda(userB.publicKey).toBase58());
  });


  it("profile: default username and timestamps", async () => {
    const card = await program.account.userCard.fetch(
      cardPda(userA.publicKey)
    );

    assert.equal(card.username, "New user");
    assert.isAbove(card.createdAt.toNumber(), 0);
    assert.equal(
      card.createdAt.toNumber(),
      card.updatedAt.toNumber()
    );
  });

  it("profile: owner can update username", async () => {
    await program.methods
      .updateProfile("Student A")
      .accounts({
        vaultState: vaultStatePDA,
        userCard: cardPda(userA.publicKey),
        owner: userA.publicKey,
      } as any)
      .signers([userA])
      .rpc();

    const card = await program.account.userCard.fetch(
      cardPda(userA.publicKey)
    );

    assert.equal(card.username, "Student A");
    assert.isAtLeast(
      card.updatedAt.toNumber(),
      card.createdAt.toNumber()
    );
  });

  it("profile: invalid usernames are rejected", async () => {
    for (const username of ["", "   ", "a".repeat(33)]) {
      let failed = false;

      try {
        await program.methods
          .updateProfile(username)
          .accounts({
            vaultState: vaultStatePDA,
            userCard: cardPda(userA.publicKey),
            owner: userA.publicKey,
          } as any)
          .signers([userA])
          .rpc();
      } catch (error: any) {
        assert.equal(
          error.error?.errorCode?.code,
          "InvalidUsername"
        );
        failed = true;
      }

      assert.isTrue(failed);
    }
  });

  it("profile: another user cannot modify the card", async () => {
    let failed = false;

    try {
      await program.methods
        .updateProfile("Unauthorized")
        .accounts({
          vaultState: vaultStatePDA,
          userCard: cardPda(userA.publicKey),
          owner: userB.publicKey,
        } as any)
        .signers([userB])
        .rpc();
    } catch {
      failed = true;
    }

    assert.isTrue(failed);

    const card = await program.account.userCard.fetch(
      cardPda(userA.publicKey)
    );

    assert.equal(card.username, "Student A");
  });

  it("create_user_card: вторая карточка для того же пользователя — ошибка", async () => {
    let failed = false;
    try {
      await program.methods
        .createUserCard()
        .accounts({
          vaultState: vaultStatePDA,
          userCard: cardPda(userA.publicKey),
          user: userA.publicKey,
        } as any)
        .signers([userA])
        .rpc();
    } catch {
      failed = true;
    }
    assert.isTrue(failed, "повторная карточка должна быть отклонена");
  });

  it("deposit: A вносит 100 токенов → получает 100 shares", async () => {
    // Токен-аккаунты пользователей и стартовые токены
    for (const user of [userA, userB, userC]) {
      const key = user.publicKey.toBase58();
      tokenAcc[key] = await createAccount(provider.connection, admin, tokenMint, user.publicKey);
      shareAcc[key] = await createAccount(provider.connection, admin, shareMintPDA, user.publicKey);
      await mintTo(provider.connection, admin, tokenMint, tokenAcc[key], admin, 1000 * UNIT);
    }

    const depositTx = await deposit(userA, 100 * UNIT);
    console.log("DEPOSIT TX:", depositTx);

    const shares = await getAccount(provider.connection, shareAcc[userA.publicKey.toBase58()]);
    assert.equal(shares.amount, BigInt(99 * UNIT));

    const card = await program.account.userCard.fetch(cardPda(userA.publicKey));
    assert.equal(card.deposited.toNumber(), 100 * UNIT);
    assert.equal(card.shares.toNumber(), 99 * UNIT);
  });

  it("deposit: B вносит 50 токенов → получает 50 shares", async () => {
    await deposit(userB, 50 * UNIT);

    const shares = await getAccount(provider.connection, shareAcc[userB.publicKey.toBase58()]);
    assert.equal(shares.amount, BigInt(49.5 * UNIT));

    const vault = await program.account.vaultState.fetch(vaultStatePDA);
    assert.equal(vault.totalTokens.toNumber(), 148.5 * UNIT);
    assert.equal(vault.totalShares.toNumber(), 148.5 * UNIT);

    const vaultTokens = await getAccount(provider.connection, vaultTokenAccountPDA);
    assert.equal(vaultTokens.amount, BigInt(148.5 * UNIT));
    // Проверяем комиссию администратора
    const feeAccount = await getAccount(
      provider.connection,
      feeTokenAccount
    );

    assert.equal(feeAccount.amount, BigInt(1.5 * UNIT));
  });

  it("deposit: без карточки — ошибка", async () => {
    let failed = false;
    try {
      await deposit(userC, 10 * UNIT);
    } catch {
      failed = true;
    }
    assert.isTrue(failed, "депозит без карточки должен быть отклонён");
  });

  it("deposit: сумма 0 — ошибка", async () => {
    let failed = false;
    try {
      await deposit(userA, 0);
    } catch {
      failed = true;
    }
    assert.isTrue(failed, "нулевой депозит должен быть отклонён");
  });
  it("deposit: меньше 1 токена — ошибка", async () => {
    let failed = false;

    try {
      await deposit(userA, 0.5 * UNIT);
    } catch {
      failed = true;
    }

    assert.isTrue(
      failed,
      "депозит меньше 1 токена должен быть отклонён"
    );
  });
  it("admin pause: останавливает и возобновляет депозиты", async () => {
    // Admin останавливает Vault
    await program.methods
      .setPause(true)
      .accounts({
        vaultState: vaultStatePDA,
        admin: admin.publicKey,
      } as any)
      .rpc();

    // Проверяем, что Vault остановлен
    let vault = await program.account.vaultState.fetch(vaultStatePDA);
    assert.isTrue(vault.paused);

    // Admin снова включает Vault
    await program.methods
      .setPause(false)
      .accounts({
        vaultState: vaultStatePDA,
        admin: admin.publicKey,
      } as any)
      .rpc();

    // Проверяем, что Vault снова активен
    vault = await program.account.vaultState.fetch(vaultStatePDA);
    assert.isFalse(vault.paused);
  });
  it("admin pause: депозит запрещён при paused=true", async () => {
    // Admin останавливает Vault
    await program.methods
      .setPause(true)
      .accounts({
        vaultState: vaultStatePDA,
        admin: admin.publicKey,
      } as any)
      .rpc();

    try {
      // Пользователь пытается внести 10 токенов
      await deposit(userA, 10 * UNIT);

      assert.fail("Депозит должен быть отклонён");
    } catch (err: any) {
      // Проверяем именно ошибку VaultPaused
      assert.equal(err.error?.errorCode?.code, "VaultPaused");
    } finally {
      // Возвращаем Vault в рабочее состояние
      await program.methods
        .setPause(false)
        .accounts({
          vaultState: vaultStatePDA,
          admin: admin.publicKey,
        } as any)
        .rpc();
    }
  });
  it("admin pause: обычный пользователь не может остановить vault", async () => {
    let failed = false;

    try {
      await program.methods
        .setPause(true)
        .accounts({
          vaultState: vaultStatePDA,
          admin: userA.publicKey,
        } as any)
        .signers([userA])
        .rpc();
    } catch (err) {
      failed = true;
    }

    assert.isTrue(failed, "Обычный пользователь не должен управлять Vault");

    // Проверяем, что Vault остался активным
    const vault = await program.account.vaultState.fetch(vaultStatePDA);
    assert.isFalse(vault.paused);
  });
});
