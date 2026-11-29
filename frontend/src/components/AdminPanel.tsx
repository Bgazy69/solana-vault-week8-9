import { useState } from 'react'
import { simulatePause } from '../simulation'

type AdminProps = {
  vault: {
    admin: string
    paused: boolean
  } | null
  walletAddress: string
}

export default function AdminPanel({
  vault,
  walletAddress,
}: AdminProps) {
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)

  const isAdmin = Boolean(
    vault && walletAddress && vault.admin === walletAddress
  )

  const actions = [
    'Swap',
    'Open Position',
    'Close Position',
    'Collect Fees',
    'Pause Vault',
    'Unpause Vault',
  ]

  async function preview(action: string) {
    if (!vault) {
      setStatus('Load Vault Dashboard first')
      return
    }

    if (!walletAddress) {
      setStatus('Connect Demo Wallet first')
      return
    }

    if (!isAdmin) {
      setStatus('Admin access required')
      return
    }

    if (action === 'Pause Vault' && vault.paused) {
      setStatus('Vault is already paused')
      return
    }

    if (action === 'Unpause Vault' && !vault.paused) {
      setStatus('Vault is already active')
      return
    }

    if (action === 'Pause Vault' || action === 'Unpause Vault') {
      setLoading(true)
      setStatus('Simulating on Devnet...')

      try {
        const result = await simulatePause(
          walletAddress,
          action === 'Pause Vault'
        )

        setStatus(
          result.success
            ? `Simulation successful. Compute Units: ${result.unitsConsumed}. No transaction submitted.`
            : `Simulation failed: ${JSON.stringify(result.error)}`
        )
      } catch (error) {
        setStatus(
          error instanceof Error ? error.message : String(error)
        )
      } finally {
        setLoading(false)
      }

      return
    }

    setStatus(
      `${action}: educational preview only. No transaction submitted.`
    )
  }

  return (
    <section>
      <h2>Admin Panel</h2>
      <p>Devnet · Simulation and preview mode</p>

      <p>
        Admin access: {isAdmin ? 'Demo authorized' : 'Not authorized'}
      </p>

      <p>
        Vault status: {vault
          ? vault.paused ? 'Paused' : 'Active'
          : 'Not loaded'}
      </p>

      <div className="admin-actions">
        {actions.map((action) => (
          <button
            key={action}
            onClick={() => preview(action)}
            disabled={loading}
          >
            {action}
          </button>
        ))}
      </div>

      {status && <p role="status">{status}</p>}
    </section>
  )
}
