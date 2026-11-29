import { useState } from 'react'
import { PublicKey } from '@solana/web3.js'
import { connection, NETWORK } from '../solana'
import position from '../devnet-position.json'
import pool from '../devnet-pool.json'

export default function PositionStatus() {
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)

  async function verifyPosition() {
    setLoading(true)
    setStatus('Checking position...')

    try {
      const account = await connection.getAccountInfo(
        new PublicKey(position.personalPosition)
      )

      if (!account) {
        setStatus('Position account not found')
        return
      }

      if (account.owner.toBase58() !== pool.clmmProgram) {
        setStatus('Invalid position owner')
        return
      }

      const result = await connection.getSignatureStatuses(
        [position.transaction],
        { searchTransactionHistory: true }
      )

      const tx = result.value[0]
      const txStatus = !tx
        ? 'Not found'
        : tx.err
          ? 'Failed'
          : tx.confirmationStatus ?? 'Processed'

      setStatus(
        `Position verified | Account size: ${account.data.length} bytes | Transaction: ${txStatus}`
      )
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error))
    } finally {
      setLoading(false)
    }
  }

  return (
    <section>
      <h2>Raydium Position Status</h2>
      <p>Network: {NETWORK}</p>
      <p>Read-only position verification</p>

      <button
        disabled={loading || NETWORK !== 'devnet'}
        onClick={verifyPosition}
      >
        {loading ? 'Checking...' : 'Verify Raydium Position'}
      </button>

      {status && <p role="status">{status}</p>}

      {NETWORK === 'devnet' && (
        <p>
          <a
            href={`https://explorer.solana.com/address/${position.personalPosition}?cluster=devnet`}
            target="_blank"
            rel="noreferrer"
          >
            View Position on Explorer
          </a>
        </p>
      )}
    </section>
  )
}
