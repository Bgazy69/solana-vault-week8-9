import { NETWORK } from '../solana'
import { useState } from 'react'
import { PublicKey } from '@solana/web3.js'

type WalletProps = {
  address: string
  onConnect: (address: string) => void
  onDisconnect: () => void
}

export default function Wallet({
  address,
  onConnect,
  onDisconnect,
}: WalletProps) {
  const providers = window as Window & {
    phantom?: { solana?: { isPhantom?: boolean } }
    solflare?: { isSolflare?: boolean }
  }

  const phantomDetected = Boolean(providers.phantom?.solana?.isPhantom)
  const solflareDetected = Boolean(providers.solflare?.isSolflare)

  const [customAddress, setCustomAddress] = useState('')
  const [error, setError] = useState('')

  const demoAddress =
    NETWORK === 'localnet'
      ? '4xxRHAC39XAxxJP1C1YwckYBjtHzEzwvjdEnu6yY2ECb'
      : 'H3AQzSS9TFv729ayZufwCy2cHEq8N2baKgayZftR2uH1'

  function selectAddress(value: string) {
    try {
      const publicKey = new PublicKey(value.trim())
      setError('')
      onConnect(publicKey.toBase58())
    } catch {
      setError('Invalid Solana public address')
    }
  }

  return (
    <section>
      <h2>Demo Wallet</h2>
      <p>{NETWORK} · Public address selection</p>
      <p>No signing or transactions</p>
      <p>Phantom: {phantomDetected ? 'Detected' : 'Not detected'}</p>
      <p>Solflare: {solflareDetected ? 'Detected' : 'Not detected'}</p>

      {address ? (
        <div>
          <p>Selected address: {address}</p>
          <button onClick={onDisconnect}>
            Disconnect
          </button>
        </div>
      ) : (
        <div>
          <button onClick={() => selectAddress(demoAddress)}>
            Select Demo Admin
          </button>

          <input
            value={customAddress}
            onChange={(e) => {
              setCustomAddress(e.target.value)
              setError('')
            }}
            placeholder={`Enter ${NETWORK} public address`}
          />

          <button
            disabled={!customAddress.trim()}
            onClick={() => selectAddress(customAddress)}
          >
            Select Demo User
          </button>

          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </section>
  )
}
