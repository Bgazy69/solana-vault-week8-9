import { useState } from 'react'
import { connection, NETWORK } from '../solana'

type Result = {
  network: string
  success: boolean
  passed: number
  transactions: Record<string, string>
}

export default function LocalTestResults() {
  const [result, setResult] = useState<Result | null>(null)
  const [statuses, setStatuses] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function loadResults() {
    setLoading(true)
    setError('')
    setResult(null)
    setStatuses({})

    try {
      const response = await fetch('/localnet-test-results.json', {
        cache: 'no-store'
      })

      if (!response.ok) throw new Error('Test results not found')

      const data: Result = await response.json()
      const entries = Object.entries(data.transactions)

      const checks = await connection.getSignatureStatuses(
        entries.map(([, signature]) => signature),
        { searchTransactionHistory: true }
      )

      const verified: Record<string, string> = {}

      entries.forEach(([action], index) => {
        const tx = checks.value[index]
        verified[action] = !tx
          ? 'Not found'
          : tx.err
            ? 'Failed'
            : tx.confirmationStatus ?? 'Processed'
      })

      setResult(data)
      setStatuses(verified)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  if (NETWORK !== 'localnet') return null

  return (
    <section>
      <h2>Localnet Integration Tests</h2>
      <p>Recorded automated test results</p>

      <button disabled={loading} onClick={loadResults}>
        {loading ? 'Checking...' : 'Verify Test Results'}
      </button>

      {result && (
        <>
          <p>Tests passed: {result.passed}</p>
          <p>Result: {result.success ? 'Passed' : 'Failed'}</p>

          {Object.entries(result.transactions).map(([action, signature]) => (
            <div key={action}>
              <h3>{action.toUpperCase()}</h3>
              <p>Status: {statuses[action]}</p>
              <p style={{ overflowWrap: 'anywhere' }}>{signature}</p>
            </div>
          ))}
        </>
      )}

      {error && <p role="alert">{error}</p>}
    </section>
  )
}
