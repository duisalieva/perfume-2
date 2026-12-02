import React, { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../AuthContext'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { user, login } = useAuth()
  const navigate = useNavigate()
  if (user) return <Navigate to="/perfumes" replace />

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const result = await api('/auth/login', {
        method: 'POST', body: JSON.stringify({ username, password })
      })
      login(result.access_token, result.user)
      navigate('/perfumes', { replace: true })
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  return <section className="auth-card">
    <div className="eyebrow">WELCOME BACK</div>
    <h1>Your fragrance library.</h1>
    <p className="muted">Sign in to manage your collection.</p>
    <form onSubmit={submit}>
      <label>Username<input required autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} /></label>
      <label>Password<input type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></label>
      {error && <p role="alert" className="error">{error}</p>}
      <button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Log in'}</button>
    </form>
    <p className="muted">New here? <Link to="/signup">Create account</Link></p>
  </section>
}
