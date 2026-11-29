import { useState } from 'react'
import { connection, NETWORK } from '../solana'

export default function TransactionStatus() {
  const [signature, setSignature] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)
  const [verified, setVerified] = useState('')

  async function checkTransaction() {
    setLoading(true)
    setStatus('Checking transaction...')
    setVerified('')

    try {
      const value = signature.trim()

      const result = await connection.getSignatureStatuses(
        [value],
        { searchTransactionHistory: true }
      )

      const transaction = result.value[0]

      if (!transaction) {
        setStatus('Transaction not found')
        return
      }

      setStatus(
        transaction.err
          ? `Failed: ${JSON.stringify(transaction.err)}`
          : `Status: ${transaction.confirmationStatus ?? 'Processed'}`
      )

      setVerified(value)
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : String(error)
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <section>
      <h2>Transaction Status</h2>
      <p>Network: {NETWORK}</p>
      <p>Read-only transaction verification</p>

      <input
        value={signature}
        disabled={loading}
        onChange={(e) => {
          setSignature(e.target.value)
          setStatus('')
          setVerified('')
        }}
        placeholder="Enter transaction signature"
      />

      <button
        disabled={loading || !signature.trim()}
        onClick={checkTransaction}
      >
        {loading ? 'Checking...' : 'Check Transaction'}
      </button>

      {status && <p role="status">{status}</p>}

      {verified && NETWORK === 'devnet' && (
        <a
          href={`https://explorer.solana.com/tx/${verified}?cluster=devnet`}
          target="_blank"
          rel="noreferrer"
        >
          View Transaction on Solana Explorer
        </a>
      )}
    </section>
  )
}
