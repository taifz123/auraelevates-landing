import { useState } from 'react'
import { saveLocalCredentials } from '../lib/api'

export default function LocalCredentialsDialog({ onClose, onSaved }) {
  const [clientId, setClientId] = useState('')
  const [clientSecret, setClientSecret] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await saveLocalCredentials(clientId, clientSecret)
      setClientId('')
      setClientSecret('')
      onSaved()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose() }}>
      <section className="targets-dialog" role="dialog" aria-modal="true" aria-labelledby="credentials-title">
        <header className="dialog-header">
          <div>
            <p className="eyebrow">This device only</p>
            <h2 id="credentials-title">Connect FatSecret</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} disabled={busy} aria-label="Close credential setup"><span aria-hidden="true">×</span></button>
        </header>
        <p className="dialog-description">Paste your FatSecret OAuth credentials below. They go only to the local server on this computer and are written to the ignored <code>.env</code> file. Values are encoded for file formatting, not encrypted; keep the file private. They are not saved in browser storage or sent to a hosted service.</p>
        <form className="targets-form" onSubmit={submit}>
          <label className="field-label" htmlFor="fatsecret-client-id">Client ID</label>
          <input id="fatsecret-client-id" className="input-control" type="text" autoComplete="off" spellCheck="false" value={clientId} onChange={(event) => setClientId(event.target.value)} required />
          <label className="field-label" htmlFor="fatsecret-client-secret">Client Secret</label>
          <input id="fatsecret-client-secret" className="input-control" type="password" autoComplete="new-password" value={clientSecret} onChange={(event) => setClientSecret(event.target.value)} required />
          {error && <p className="notice notice--error" role="alert">{error}</p>}
          <div className="notice notice--soft">Use this form only at the local address opened by <code>npm run dev</code>. Do not expose the development server through a public tunnel.</div>
          <div className="dialog-actions">
            <button className="secondary-button" type="button" onClick={onClose} disabled={busy}>Cancel</button>
            <button className="primary-button" type="submit" disabled={busy || !clientId.trim() || !clientSecret.trim()}>{busy ? 'Saving locally…' : 'Save on this device'}</button>
          </div>
        </form>
      </section>
    </div>
  )
}
