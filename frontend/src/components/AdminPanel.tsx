import { useState } from 'react'
import { NETWORK } from '../solana'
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
  const [positionOpen, setPositionOpen] = useState(false)
  const [swapCount, setSwapCount] = useState(0)
  const [collectionCount, setCollectionCount] = useState(0)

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
      setStatus(`Simulating on ${NETWORK}...`)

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

    if (NETWORK !== 'localnet') {
      setStatus('Interactive demo is available on Localnet only')
      return
    }

    if (vault.paused) {
      setStatus('Vault is paused')
      return
    }

    switch (action) {
      case 'Swap':
        setSwapCount(value => value + 1)
        setStatus('Mock swap event completed')
        break

      case 'Open Position':
        if (positionOpen) {
          setStatus('Demo position is already open')
          return
        }
        setPositionOpen(true)
        setStatus('Demo position opened')
        break

      case 'Collect Fees':
        if (!positionOpen) {
          setStatus('Open a demo position first')
          return
        }
        setCollectionCount(value => value + 1)
        setStatus('Mock fee collection event completed')
        break

      case 'Close Position':
        if (!positionOpen) {
          setStatus('No open demo position')
          return
        }
        setPositionOpen(false)
        setStatus('Demo position closed')
        break
    }
  }

  return (
    <section>
      <h2>Admin Panel</h2>
      <p>Network: {NETWORK}</p>

<p>Raydium Pool: {poolConfig.poolId}</p>

{NETWORK === 'devnet' && (<a
  href={`https://explorer.solana.com/address/${poolConfig.poolId}?cluster=devnet`}
  target="_blank"
  rel="noreferrer"
>
  View Pool on Solana Explorer
</a>)}
      <p>{NETWORK} · Simulation mode</p>

      {NETWORK === 'localnet' && (
        <div>
          <h3>Local Admin Demo</h3>
          <p>Mock model — no blockchain execution</p>
          <p>Position: {positionOpen ? 'Open' : 'Closed'}</p>
          <p>Swap events: {swapCount}</p>
          <p>Fee collection events: {collectionCount}</p>
        </div>
      )}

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
  disabled={loading || NETWORK !== 'devnet'}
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
