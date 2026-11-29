import { useState } from 'react'
import { simulatePause, checkPoolAccount } from '../simulation'
import poolConfig from '../devnet-pool.json'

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

    const demoResults: Record<string, string> = {
      'Swap': 'Demo: Token A to Token B conversion preview.',
      'Open Position': 'Demo: Liquidity position opening preview.',
      'Close Position': 'Demo: Liquidity position closing preview.',
      'Collect Fees': 'Demo: Position fee collection preview.',
    }

    setStatus(
      `${demoResults[action] ?? 'Unknown action'} Local demo only. No transaction submitted.`
    )
  }

  return (
    <section>
      <h2>Admin Panel</h2>
      <p>Network: {poolConfig.cluster}</p>

<p>Raydium Pool: {poolConfig.poolId}</p>

<a
  href={`https://explorer.solana.com/address/${poolConfig.poolId}?cluster=devnet`}
  target="_blank"
  rel="noreferrer"
>
  View Pool on Solana Explorer
</a>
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
      <button
  disabled={loading}
  onClick={async () => {
    setLoading(true)
    setStatus('Checking Devnet Pool...')

    try {
      const result = await checkPoolAccount(poolConfig.poolId)

      const valid =
        result.owner === poolConfig.clmmProgram &&
        !result.executable

      setStatus(
        valid
          ? `Pool verified. Account size: ${result.dataSize} bytes.`
          : 'Pool account validation failed'
      )
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : String(error)
      )
    } finally {
      setLoading(false)
    }
  }}
>
  Verify Devnet Pool
</button>
      {status && <p role="status">{status}</p>}
    </section>
  )
}
