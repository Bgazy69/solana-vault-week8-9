import * as anchor from "@coral-xyz/anchor";
import { AnchorProvider, Program, BN } from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
  getAssociatedTokenAddress,
} from "@solana/spl-token";
import {
  Raydium,
  DEV_API_URLS,
} from "@raydium-io/raydium-sdk-v2";
import * as fs from "fs";
import * as path from "path";
import { SimpleVault } from "../target/types/simple_vault";

async function main() {
  const config = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "../devnet-pool.json"),
      "utf-8"
    )
  );

  if (config.cluster !== "devnet") {
    throw new Error("Only devnet is supported");
  }

  const connection = new Connection(
    "https://api.devnet.solana.com",
    "confirmed"
  );

  const wallet = Keypair.fromSecretKey(
    Uint8Array.from(
      JSON.parse(
        fs.readFileSync(
          path.join(process.env.HOME!, ".config/solana/id.json"),
          "utf-8"
        )
      )
    )
  );

  const provider = new AnchorProvider(
    connection,
    new anchor.Wallet(wallet),
    { commitment: "confirmed" }
  );

  anchor.setProvider(provider);

  const idl = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "../target/idl/simple_vault.json"),
      "utf-8"
    )
  );

  const program = new Program(idl, provider) as Program<SimpleVault>;

  const tokenA = new PublicKey(config.tokenA);
  const tokenB = new PublicKey(config.tokenB);

  const [vaultState] = PublicKey.findProgramAddressSync(
    [Buffer.from("vault"), tokenA.toBuffer()],
    program.programId
  );

  const [vaultTokenAccount] = PublicKey.findProgramAddressSync(
    [Buffer.from("vault_tokens"), tokenA.toBuffer()],
    program.programId
  );

  const vaultTokenBAccount = await getAssociatedTokenAddress(
    tokenB,
    vaultState,
    true
  );

  const state = await program.account.vaultState.fetch(vaultState);

  console.log("=== DEVNET SWAP TEST ===");
  console.log("Vault:", vaultState.toBase58());
  console.log("Total tokens:", state.totalTokens.toString());
  console.log("Total shares:", state.totalShares.toString());
  console.log("Paused:", state.paused);

  if (
    !state.totalTokens.isZero() ||
    !state.totalShares.isZero() ||
    state.paused
  ) {
    throw new Error("Vault safety check failed");
  }

  if (!state.admin.equals(wallet.publicKey)) {
    throw new Error("Admin check failed");
  }

  const raydium = await Raydium.load({
    owner: wallet,
    connection,
    cluster: "devnet",
    disableFeatureCheck: true,
    disableLoadToken: true,
    urlConfigs: DEV_API_URLS,
  });

  const {
    poolInfo,
    poolKeys,
    computePoolInfo,
    tickData,
  } = await raydium.clmm.getPoolInfoFromRpc(config.poolId);

  console.log("Pool:", config.poolId);
  console.log("Mint A:", poolInfo.mintA.address);
  console.log("Mint B:", poolInfo.mintB.address);
  console.log("Current tick:", computePoolInfo.tickCurrent);
  console.log("Tick arrays:", Object.keys(tickData[config.poolId]));
  console.log("Observation:", poolKeys.observationId);

  const balanceA = await connection.getTokenAccountBalance(
    vaultTokenAccount
  );

  const balanceB = await connection.getTokenAccountBalance(
    vaultTokenBAccount
  );

  console.log("Vault Token A:", balanceA.value.uiAmountString);
  console.log("Vault Token B:", balanceB.value.uiAmountString);

    const { PoolUtils } = await import(
    "@raydium-io/raydium-sdk-v2"
  );

  const amountIn = new BN(100000);

  const quote = PoolUtils.computeAmountOut({
    poolInfo: computePoolInfo,
    tickarrayBitmapExtension: computePoolInfo.exBitmapInfo,
    tickArrayCache: tickData[config.poolId],
    baseMint: tokenA,
    epochInfo: await connection.getEpochInfo(),
    amountIn,
    slippage: 0.01,
    catchLiquidityInsufficient: false,
    blockTimestamp: Math.floor(Date.now() / 1000),
  });

  if (!quote.allTrade || quote.minAmountOut.amount.isZero()) {
    throw new Error("Invalid test quote");
  }

  console.log("Expected output:", quote.amountOut.amount.toString());
  console.log("Minimum output:", quote.minAmountOut.amount.toString());

  const simulation = await program.methods
    .swapRaydium(amountIn, quote.minAmountOut.amount, true)
    .accountsPartial({
      admin: wallet.publicKey,
      vaultState,
      vaultTokenAccount,
      vaultTokenBAccount,
      tokenBMint: tokenB,
      ammConfig: new PublicKey(config.ammConfig),
      poolState: new PublicKey(config.poolId),
      poolTokenVault0: new PublicKey(poolKeys.vault.A),
      poolTokenVault1: new PublicKey(poolKeys.vault.B),
      observationState: new PublicKey(poolKeys.observationId),
      poolMint0: new PublicKey(poolInfo.mintA.address),
      poolMint1: new PublicKey(poolInfo.mintB.address),
      tokenProgram: TOKEN_PROGRAM_ID,
      tokenProgram2022: TOKEN_2022_PROGRAM_ID,
      memoProgram: new PublicKey(
        "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"
      ),
      clmmProgram: new PublicKey(config.clmmProgram),
    })
    .remainingAccounts(
      quote.remainingAccounts.map((pubkey) => ({
        pubkey,
        isSigner: false,
        isWritable: true,
      }))
    )
    .simulate();

  console.log(simulation.raw);
  console.log("Simulation completed.");
  console.log("No transaction submitted.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
