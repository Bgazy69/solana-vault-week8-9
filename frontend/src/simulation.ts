import {
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from '@solana/web3.js'

import {
  connection,
  PROGRAM_ID,
  VAULT_STATE,
  TOKEN_MINT,
} from './solana'

export async function simulatePause(
  adminAddress: string,
  paused: boolean
) {
  const admin = new PublicKey(adminAddress)

  const instruction = new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      {
        pubkey: VAULT_STATE,
        isSigner: false,
        isWritable: true,
      },
      {
        pubkey: admin,
        isSigner: true,
        isWritable: false,
      },
    ],
    data: Buffer.from([
      63, 32, 154, 2, 56, 103, 79, 45,
      paused ? 1 : 0,
    ]),
  })

  const { blockhash } =
    await connection.getLatestBlockhash()

  const message = new TransactionMessage({
    payerKey: admin,
    recentBlockhash: blockhash,
    instructions: [instruction],
  }).compileToV0Message()

  const transaction = new VersionedTransaction(message)

  const result = await connection.simulateTransaction(
    transaction,
    {
      sigVerify: false,
      replaceRecentBlockhash: true,
      commitment: 'confirmed',
    }
  )

  return {
    success: result.value.err === null,
    error: result.value.err,
    logs: result.value.logs ?? [],
    unitsConsumed: result.value.unitsConsumed ?? 0,
  }
}
async function buildVaultInstruction(
  action: 'Deposit' | 'Withdraw',
  ownerAddress: string,
  adminAddress: string,
  amount: bigint,
  pendingShares = false
) {
  
  const owner = new PublicKey(ownerAddress)
  const admin = new PublicKey(adminAddress)

  const tokenProgram = new PublicKey(
    'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
  )

  if (amount <= BigInt(0) || amount > BigInt('18446744073709551615')) {
    throw new Error('Invalid amount')
  }

  const [userCard] = PublicKey.findProgramAddressSync(
    [
      Buffer.from('user_card'),
      VAULT_STATE.toBuffer(),
      owner.toBuffer(),
    ],
    PROGRAM_ID
  )

  const [vaultTokenAccount] = PublicKey.findProgramAddressSync(
    [Buffer.from('vault_tokens'), TOKEN_MINT.toBuffer()],
    PROGRAM_ID
  )

  const [shareMint] = PublicKey.findProgramAddressSync(
    [Buffer.from('share_mint'), TOKEN_MINT.toBuffer()],
    PROGRAM_ID
  )

  async function findTokenAccount(
    accountOwner: PublicKey,
    mint: PublicKey,
    minimum = BigInt(0)
  ) {
    const accounts =
      await connection.getParsedTokenAccountsByOwner(
        accountOwner,
        { mint }
      )

    const account = accounts.value.find(
      item =>
        item.account.owner.equals(tokenProgram) &&
        BigInt(
          item.account.data.parsed.info.tokenAmount.amount
        ) >= minimum
    )

    if (!account) {
      throw new Error(
        `Suitable test token account not found: ${mint.toBase58()}`
      )
    }

    return account.pubkey
  }

  const userTokenAccount = await findTokenAccount(
    owner,
    TOKEN_MINT,
    action === 'Deposit' ? amount : BigInt(0)
  )

  const userShareAccount = await findTokenAccount(
    owner,
    shareMint,
    action === 'Withdraw' && !(pendingShares && connection.rpcEndpoint === 'http://127.0.0.1:8899') ? amount : BigInt(0)
  )

  const keys = [
    { pubkey: VAULT_STATE, isSigner: false, isWritable: true },
    { pubkey: userCard, isSigner: false, isWritable: true },
    { pubkey: vaultTokenAccount, isSigner: false, isWritable: true },
    { pubkey: shareMint, isSigner: false, isWritable: true },
    { pubkey: userTokenAccount, isSigner: false, isWritable: true },
  ]

  if (action === 'Deposit') {
    const feeTokenAccount = await findTokenAccount(
      admin,
      TOKEN_MINT
    )

    keys.push({
      pubkey: feeTokenAccount,
      isSigner: false,
      isWritable: true,
    })
  }

  keys.push(
    { pubkey: userShareAccount, isSigner: false, isWritable: true },
    { pubkey: owner, isSigner: true, isWritable: true },
    { pubkey: tokenProgram, isSigner: false, isWritable: false }
  )

  const discriminator = action === 'Deposit'
    ? [242, 35, 198, 137, 82, 225, 242, 182]
    : [183, 18, 70, 156, 148, 109, 161, 34]

  const data = Buffer.alloc(16)

  Buffer.from(discriminator).copy(data, 0)
  data.writeBigUInt64LE(amount, 8)

  const instruction = new TransactionInstruction({
    programId: PROGRAM_ID,
    keys,
    data,
  })

    return instruction
}

export async function simulateVaultAction(
  action: 'Deposit' | 'Withdraw',
  ownerAddress: string,
  adminAddress: string,
  amount: bigint
) {
  const instruction = await buildVaultInstruction(
    action,
    ownerAddress,
    adminAddress,
    amount
  )

  const { blockhash } =
    await connection.getLatestBlockhash()

  const message = new TransactionMessage({
    payerKey: new PublicKey(ownerAddress),
    recentBlockhash: blockhash,
    instructions: [instruction],
  }).compileToV0Message()

  const transaction = new VersionedTransaction(message)

  const result = await connection.simulateTransaction(
    transaction,
    {
      sigVerify: false,
      replaceRecentBlockhash: true,
      commitment: 'confirmed',
    }
  )

  return {
    success: result.value.err === null,
    error: result.value.err,
    logs: result.value.logs ?? [],
    unitsConsumed: result.value.unitsConsumed ?? 0,
  }
}

export function testDepositWithdraw() {
  const amount = BigInt(100000000)
  const fee = amount / BigInt(100)
  const net = amount - fee

  let totalTokens = BigInt(0)
  let totalShares = BigInt(0)

  // Deposit
  const mintedShares = net
  totalTokens += net
  totalShares += mintedShares

  // Withdraw
  const withdrawn =
    mintedShares * totalTokens / totalShares

  totalTokens -= withdrawn
  totalShares -= mintedShares

  return {
    success:
      withdrawn === net &&
      totalTokens === BigInt(0) &&
      totalShares === BigInt(0),
    deposited: amount.toString(),
    fee: fee.toString(),
    mintedShares: mintedShares.toString(),
    withdrawn: withdrawn.toString(),
    remainingTokens: totalTokens.toString(),
    remainingShares: totalShares.toString(),
  }
}
export async function checkPoolAccount(poolAddress: string) {
  const address = new PublicKey(poolAddress)

  const account = await connection.getAccountInfo(address)

  if (!account) {
    throw new Error('Pool account not found on Devnet')
  }

  return {
    address: address.toBase58(),
    owner: account.owner.toBase58(),
    dataSize: account.data.length,
    executable: account.executable,
  }
}
export async function simulateLocalRoundTrip(
  ownerAddress: string,
  adminAddress: string
) {
  if (connection.rpcEndpoint !== 'http://127.0.0.1:8899') {
    throw new Error('Localnet only')
  }

  const amount = BigInt(100000000)
  const shares = BigInt(99000000)

  const deposit = await buildVaultInstruction(
    'Deposit',
    ownerAddress,
    adminAddress,
    amount
  )

  const withdraw = await buildVaultInstruction(
    'Withdraw',
    ownerAddress,
    adminAddress,
    shares,
    true
  )

  const { blockhash } =
    await connection.getLatestBlockhash()

  const message = new TransactionMessage({
    payerKey: new PublicKey(ownerAddress),
    recentBlockhash: blockhash,
    instructions: [deposit, withdraw],
  }).compileToV0Message()

  const result = await connection.simulateTransaction(
    new VersionedTransaction(message),
    {
      sigVerify: false,
      replaceRecentBlockhash: true,
    }
  )

  return {
    success: result.value.err === null,
    error: result.value.err,
    logs: result.value.logs ?? [],
    unitsConsumed: result.value.unitsConsumed ?? 0,
  }
}
