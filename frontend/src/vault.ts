import { PublicKey } from '@solana/web3.js'
import { BorshAccountsCoder } from '@coral-xyz/anchor'
import type { Idl } from '@coral-xyz/anchor'
import { connection, PROGRAM_ID, VAULT_STATE, TOKEN_MINT } from './solana'
import idl from './idl/simple_vault.json'

const coder = new BorshAccountsCoder(idl as Idl)

export async function fetchVault() {
  const account = await connection.getAccountInfo(VAULT_STATE)

  if (!account) {
    throw new Error('Vault account not found')
  }

  if (!account.owner.equals(PROGRAM_ID)) {
    throw new Error('Invalid vault owner')
  }

  const vault = coder.decode('VaultState', account.data)

  return {
    address: VAULT_STATE.toBase58(),
    admin: vault.admin.toBase58(),
    totalTokens: vault.total_tokens.toString(),
    totalShares: vault.total_shares.toString(),
    paused: vault.paused,
  }
}

export async function fetchUserCard(owner: PublicKey) {
  const [userCard] = PublicKey.findProgramAddressSync(
    [
      Buffer.from('user_card'),
      VAULT_STATE.toBuffer(),
      owner.toBuffer(),
    ],
    PROGRAM_ID
  )

  const account = await connection.getAccountInfo(userCard)

  if (!account) {
    return {
      exists: false,
      address: userCard.toBase58(),
      deposited: '0',
      shares: '0',
    }
  }

  if (!account.owner.equals(PROGRAM_ID)) {
    throw new Error('Invalid user card owner')
  }

  const card = coder.decode('UserCard', account.data)

  return {
    exists: true,
    address: userCard.toBase58(),
    deposited: card.deposited.toString(),
    shares: card.shares.toString(),
  }
}

export async function fetchTokenBalance(owner: PublicKey) {

  const accounts = await connection.getParsedTokenAccountsByOwner(
    owner,
    { mint: TOKEN_MINT }
  )

  const balance = accounts.value.reduce(
    (total, account) => {
      const amount =
        account.account.data.parsed.info.tokenAmount.amount

      return total + BigInt(amount)
    },
    BigInt(0)
  )

  return balance.toString()
}
