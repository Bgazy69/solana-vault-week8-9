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
  const demoAddress =
    'H3AQzSS9TFv729ayZufwCy2cHEq8N2baKgayZftR2uH1'

  return (
    <section>
      <h2>Demo Wallet</h2>
      <p>Devnet · Read-only mode</p>

      {address ? (
        <div>
          <p>Selected address: {address}</p>
          <button onClick={onDisconnect}>
            Disconnect
          </button>
        </div>
      ) : (
        <button onClick={() => onConnect(demoAddress)}>
          Connect Demo Wallet
        </button>
      )}
    </section>
  )
}
