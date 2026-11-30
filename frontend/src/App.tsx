import LocalTestResults from './components/LocalTestResults'
import PositionStatus from './components/PositionStatus'
import TransactionStatus from './components/TransactionStatus'
import { NETWORK } from './solana'
import { PublicKey } from '@solana/web3.js'
import { useState, useRef } from 'react'
import { fetchVault, fetchUserCard, fetchTokenBalance } from './vault'
import Wallet from './components/Wallet'
import VaultActions from './components/VaultActions'
import AdminPanel from './components/AdminPanel'
import './App.css'

type VaultData = Awaited<ReturnType<typeof fetchVault>>

function App() {
  const [vault, setVault] = useState<VaultData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [ownerAddress, setOwnerAddress] = useState('')
  const [walletAddress, setWalletAddress] = useState('')
  const [userCard, setUserCard] = useState<Awaited<ReturnType<typeof fetchUserCard>> | null>(null)
  const [tokenBalance, setTokenBalance] = useState('0')
  const [userLoading, setUserLoading] = useState(false)
  const userRequestId = useRef(0)

  async function loadVault() {
    setLoading(true)
    setError('')

    try {
      setVault(await fetchVault())
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }

  async function loadUser() {
  const requestId = ++userRequestId.current

  setUserLoading(true)
  setError('')
  setUserCard(null)
  setTokenBalance('0')

  try {
    const owner = new PublicKey(ownerAddress.trim())

    const [card, balance] = await Promise.all([
      fetchUserCard(owner),
      fetchTokenBalance(owner),
    ])

    if (requestId !== userRequestId.current) return

    setUserCard(card)
    setTokenBalance(balance)
  } catch (err) {
    if (requestId !== userRequestId.current) return

    setError(err instanceof Error ? err.message : String(err))
  } finally {
    if (requestId === userRequestId.current) {
      setUserLoading(false)
    }
  }
}

  return (
    <main>
      <header>
        <h1>Liquidity Vault</h1>
        <p>Solana {NETWORK} · Test Environment</p>
      </header>

      <Wallet adminAddress={vault?.admin ?? ""}
        address={walletAddress}
        onConnect={(address) => {
          userRequestId.current += 1
          setUserLoading(false)
          setError('')
          setWalletAddress(address)
          setOwnerAddress(address)
          setUserCard(null)
          setTokenBalance('0')
        }}
        onDisconnect={() => {
          userRequestId.current += 1
          setUserLoading(false)
          setError('')
          setWalletAddress('')
          setOwnerAddress('')
          setUserCard(null)
          setTokenBalance('0')
        }}
      />

      <section>
        <h2>Vault Dashboard</h2>

        <button onClick={loadVault} disabled={loading}>
          {loading ? 'Loading...' : 'Refresh Vault'}
        </button>

        {error && <p>{error}</p>}

        {vault && (
          <div>
            <p>Status: {vault.paused ? 'Paused' : 'Active'}</p>
            <p>Total Tokens: {Number(vault.totalTokens) / 1000000}</p>
            <p>Total Shares: {Number(vault.totalShares) / 1000000}</p>
            <p>Vault: {vault.address}</p>
            <p>Admin: {vault.admin}</p>

            {NETWORK === 'devnet' && (<a
              href={`https://explorer.solana.com/address/${vault.address}?cluster=devnet`}
              target="_blank"
              rel="noreferrer"
            >
              View on Solana Explorer
            </a>)}
          </div>
        )}
      </section>
      <section>
        <h2>User Dashboard</h2>

        <input
          value={ownerAddress}
          onChange={(e) => {
            setOwnerAddress(e.target.value)
            setUserCard(null)
            setTokenBalance('0')
          }}
          placeholder={`Enter ${NETWORK} public address`}
          disabled={userLoading}
        />

        <button
          onClick={loadUser}
          disabled={userLoading || !ownerAddress.trim()}
        >
          {userLoading ? 'Loading...' : 'Load User'}
        </button>

        {userCard && (
          <div>
            <p>MyToken Balance: {Number(tokenBalance) / 1000000}</p>
            <p>My Shares: {Number(userCard.shares) / 1000000}</p>
            <p>Total Deposited: {Number(userCard.deposited) / 1000000}</p>
            <p>UserCard: {userCard.exists ? 'Created' : 'Not created'}</p>
          </div>
        )}
      </section>
      <VaultActions
        vault={vault}
        userCard={userCard}
        tokenBalance={tokenBalance}
        ownerAddress={ownerAddress}
        adminAddress={vault?.admin ?? ''}
      />
      <AdminPanel vault={vault} walletAddress={walletAddress} />
      <TransactionStatus />
      <PositionStatus />
      <LocalTestResults />
    </main>
  )
}

export default App
