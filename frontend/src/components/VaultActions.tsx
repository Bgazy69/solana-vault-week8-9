import { useState } from 'react'

export default function VaultActions() {
  const [amount, setAmount] = useState('')
  const [status, setStatus] = useState('')

  const value = Number(amount)
  const valid = Number.isFinite(value) && value > 0
  const fee = valid ? value * 0.01 : 0

  function simulate(action: 'Deposit' | 'Withdraw') {
    if (!valid) {
      setStatus('Enter a valid amount')
      return
    }

    if (action === 'Deposit' && value < 1) {
      setStatus('Minimum deposit is 1 test token')
      return
    }

    setStatus(
      `${action} preview completed. No transaction submitted.`
    )
  }

  return (
    <section>
      <h2>Vault Actions</h2>
      <p>Devnet · Local preview mode</p>

      <input
        type="number"
        min="0"
        step="0.000001"
        value={amount}
        onChange={(e) => {
          setAmount(e.target.value)
          setStatus('')
        }}
        placeholder="Amount"
      />

      <p>Deposit fee (1%): {fee.toFixed(6)}</p>
      <p>Net deposit: {valid ? (value - fee).toFixed(6) : '0'}</p>

      <button onClick={() => simulate('Deposit')}>
        Preview Deposit
      </button>

      <button onClick={() => simulate('Withdraw')}>
        Preview Withdraw
      </button>

      {status && <p role="status">{status}</p>}
    </section>
  )
}
