import { useState } from 'react'

export default function AppGate({ error, busy, onUnlock }) {
  const [password, setPassword] = useState('')
  const isConfigurationError = error?.startsWith('Set APP_PASSWORD')

  function submit(event) {
    event.preventDefault()
    onUnlock(password)
  }

  return (
    <main className="gate-page">
      <section className="gate-card">
        <div className="brand-lockup"><span className="app-mark" aria-hidden="true"><span /></span><span>Macro Log</span></div>
        <p className="eyebrow">Personal use</p>
        <h1>{isConfigurationError ? 'Private access is not configured' : 'Unlock your food log'}</h1>
        <p className="gate-copy">{isConfigurationError ? 'Set APP_PASSWORD in the deployment environment before using this app.' : 'Enter the app password configured for this private deployment.'}</p>
        {!isConfigurationError && (
          <form className="gate-form" onSubmit={submit}>
            <label className="field-label" htmlFor="app-password">App password</label>
            <input id="app-password" className="input-control" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            {error && <p className="notice notice--error" role="alert">{error}</p>}
            <button className="primary-button full-button" type="submit" disabled={busy || !password}>{busy ? 'Checking…' : 'Unlock'}</button>
          </form>
        )}
        <p className="gate-footnote">The password is kept in memory only for this page session.</p>
      </section>
    </main>
  )
}
