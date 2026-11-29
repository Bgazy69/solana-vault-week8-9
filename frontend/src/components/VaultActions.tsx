import { useState } from 'react'
import { NETWORK } from '../solana'
import { simulateVaultAction, simulateLocalRoundTrip } from '../simulation'

type VaultProps = {
  vault: {
    totalTokens: string
    totalShares: string
    paused: boolean
  } | null
  userCard: {
    exists: boolean
    shares: string
  } | null
  tokenBalance: string
  ownerAddress: string
  adminAddress: string
}

export default function VaultActions({
  vault,
  userCard,
  tokenBalance,
  ownerAddress,
  adminAddress,
}: VaultProps) {
  const [amount, setAmount] = useState('')
  const [status, setStatus] = useState('')

  const valid = /^\d+(\.\d{1,6})?$/.test(amount)
  const [whole, fraction = ''] = amount.split('.')
  const unit = BigInt(1000000)

  const raw = valid
    ? BigInt(whole) * unit +
      BigInt(fraction.padEnd(6, '0'))
    : BigInt(0)

  const fee = raw / BigInt(100)
  const net = raw - fee

  const totalTokens = BigInt(vault?.totalTokens ?? '0')
  const totalShares = BigInt(vault?.totalShares ?? '0')

  const withdrawal = totalShares > BigInt(0)
    ? raw * totalTokens / totalShares
    : BigInt(0)

  function format(value: bigint) {
    return `${value / unit}.${String(value % unit).padStart(6, '0')}`
  }

  async function simulate(action: 'Deposit' | 'Withdraw') {
  if (!valid || raw <= BigInt(0)) {
    setStatus('Enter a valid amount')
    return
  }

  if (!vault || !userCard) {
    setStatus('Load Vault and User Dashboard first')
    return
  }

  if (!ownerAddress || !adminAddress) {
    setStatus('Connect wallet and load user data first')
    return
  }

  if (vault.paused) {
    setStatus('Vault is paused')
    return
  }

  if (!userCard.exists) {
    setStatus('UserCard is not created')
    return
  }

  if (action === 'Deposit') {
    if (raw < unit) {
      setStatus('Minimum deposit is 1 test token')
      return
    }

    if (raw > BigInt(tokenBalance)) {
      setStatus('Insufficient test token balance')
      return
    }
  } else {
    if (raw > BigInt(userCard.shares) || raw > totalShares) {
      setStatus('Insufficient shares')
      return
    }
  }

  setStatus(`Simulating ${action} on ${NETWORK}...`)

  try {
    const result = await simulateVaultAction(
      action,
      ownerAddress,
      adminAddress,
      raw
    )

    if (!result.success) {
      setStatus(
        `Simulation failed: ${JSON.stringify(result.error)}`
      )
      console.error('Simulation logs:', result.logs)
      return
    }

    const estimate = action === 'Deposit'
      ? `Net deposit: ${format(net)}`
      : `Estimated withdrawal: ${format(withdrawal)}`

    setStatus(
      `${action} simulation successful! ${estimate}. Compute Units: ${result.unitsConsumed}. No transaction submitted.`
    )
  } catch (error) {
    setStatus(
      error instanceof Error ? error.message : String(error)
    )
  }
}

    

  return (
    <section>
      <h2>Vault Actions</h2>
      <p>{NETWORK} · Simulation mode</p>

      <p>Available test tokens: {format(BigInt(tokenBalance))}</p>
      <p>Available shares: {format(BigInt(userCard?.shares ?? '0'))}</p>

      <input
        type="number"
        min="0"
        step="0.000001"
        value={amount}
        onChange={(e) => {
          setAmount(e.target.value)
          setStatus('')
        }}
        placeholder="Token amount or shares"
      />

      <p>Deposit fee (1%): {format(fee)}</p>
      <p>Net deposit: {format(net)}</p>
      <p>Estimated withdrawal: {format(withdrawal)}</p>

      <button onClick={() => simulate('Deposit')}>
        Simulate Deposit
      </button>

      <button onClick={() => simulate('Withdraw')}>
        Simulate Withdraw
      </button>
      <button
        disabled={NETWORK !== 'localnet'}
        onClick={async () => {
          if (!vault || !userCard?.exists || !ownerAddress || !adminAddress) {
            setStatus('Load Vault and User Dashboard first')
            return
          }

          if (vault.paused || totalTokens !== BigInt(0) || totalShares !== BigInt(0)) {
            setStatus('An active empty test vault is required')
            return
          }

          setStatus('Running Localnet simulation...')

          try {
            const result = await simulateLocalRoundTrip(
              ownerAddress,
              adminAddress
            )

            setStatus(
              result.success
                ? `Deposit + Withdraw simulation passed. Compute Units: ${result.unitsConsumed}. No transaction submitted.`
                : `Simulation failed: ${JSON.stringify(result.error)}`
            )

            console.log(result.logs)
          } catch (error) {
            setStatus(
              error instanceof Error ? error.message : String(error)
            )
          }
        }}
      >
        Simulate Deposit + Withdraw (Localnet)
      </button>

      {status && <p role="status">{status}</p>}
    </section>
  )
}
