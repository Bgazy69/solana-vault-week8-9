import { useState } from 'react'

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

  function preview(action: string) {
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

    setStatus(
      `${action}: educational preview only. No transaction submitted.`
    )
  }

  return (
    <section>
      <h2>Admin Panel</h2>
      <p>Devnet · Educational preview mode</p>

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
          >
            {action}
          </button>
        ))}
      </div>

      {status && <p role="status">{status}</p>}
    </section>
  )
}
