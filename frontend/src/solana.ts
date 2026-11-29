import { Connection, PublicKey, clusterApiUrl } from '@solana/web3.js'

export const NETWORK =
  import.meta.env.VITE_SOLANA_NETWORK === 'localnet'
    ? 'localnet'
    : 'devnet'

export const connection = new Connection(
  NETWORK === 'localnet'
    ? 'http://127.0.0.1:8899'
    : clusterApiUrl('devnet'),
  'confirmed'
)

export const PROGRAM_ID = new PublicKey(
  '7Az9761LH81iJeA9vkPmjEKB27rimnpKqSZBKEieHcuX'
)

export const TOKEN_MINT = new PublicKey(
  import.meta.env.VITE_TOKEN_MINT ||
  'UtVqq5DZpoGX9USfdR6gFLvTKN5mCbssGH2VRfVDY97'
)

export const [VAULT_STATE] = PublicKey.findProgramAddressSync(
  [Buffer.from('vault'), TOKEN_MINT.toBuffer()],
  PROGRAM_ID
)
