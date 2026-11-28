import { useState } from 'react'

export default function AdminPanel() {
  const [status, setStatus] = useState('')

  const actions = [
    'Swap',
    'Open Position',
    'Close Position',
    'Collect Fees',
    'Pause Vault',
    'Unpause Vault',
  ]

  return (
    <section>
      <h2>Admin Panel</h2>
      <p>Devnet · Educational preview mode</p>

      <div className="admin-actions">
        {actions.map((action) => (
          <button
            key={action}
            onClick={() =>
              setStatus(
                `${action}: preview only. No transaction submitted.`
              )
            }
          >
            {action}
          </button>
        ))}
      </div>

      {status && <p role="status">{status}</p>}
    </section>
  )
}
