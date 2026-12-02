import React, { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../AuthContext'

export default function Signup() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { user } = useAuth()
  const navigate = useNavigate()
  if (user) return <Navigate to="/perfumes" replace />

  async function submit(e) {
    e.preventDefault()
    if (password !== confirm) { setError('Passwords do not match'); return }
    setError(''); setBusy(true)
    try {
      await api('/auth/signup', { method: 'POST', body: JSON.stringify({ username, password }) })
      navigate('/login', { replace: true })
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  return <section className="auth-card">
    <div className="eyebrow">JOIN THE COLLECTION</div>
    <h1>Create your account.</h1>
    <p className="muted">A little space for every fragrance.</p>
    <form onSubmit={submit}>
      <label>Username<input required minLength={3} maxLength={50} autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} /></label>
      <label>Password<input type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></label>
      <label>Confirm password<input type="password" required autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} /></label>
      {error && <p role="alert" className="error">{error}</p>}
      <button type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
    </form>
    <p className="muted">Already registered? <Link to="/login">Log in</Link></p>
  </section>
}
