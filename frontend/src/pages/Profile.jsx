import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../AuthContext'

export default function Profile() {
  const { user, refreshUser, logout } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState(user?.username || '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [displayName, setDisplayName] = useState(user?.display_name || '')
  const [family, setFamily] = useState(user?.favorite_fragrance_family || '')
  const [saving, setSaving] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    api('/profile').then(data => {
      if (alive) { setDisplayName(data.display_name || ''); setFamily(data.favorite_fragrance_family || '') }
    }).catch(e => { if (alive) setError(e.message) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  async function perform(which, func) {
    setNotice(''); setError(''); setSaving(which)
    try { await func(); setNotice('Saved successfully.') }
    catch (e) { setError(e.message) }
    finally { setSaving('') }
  }

  async function changeUsername(e) {
    e.preventDefault()
    await perform('username', async () => {
      await api('/auth/username', { method: 'PATCH', body: JSON.stringify({ username }) })
      await refreshUser()
    })
  }
  async function changeProfile(e) {
    e.preventDefault()
    await perform('profile', async () => {
      await api('/profile', { method: 'PUT', body: JSON.stringify({ display_name: displayName, favorite_fragrance_family: family }) })
      await refreshUser()
    })
  }
  async function changePassword(e) {
    e.preventDefault()
    setNotice(''); setError(''); setSaving('password')
    try {
      await api('/auth/password', {
        method: 'PATCH', body: JSON.stringify({ current_password: currentPassword, new_password: newPassword })
      })
      logout()
      navigate('/login', { replace: true })
    } catch (e) { setError(e.message) }
    finally { setSaving('') }
  }

  return <div className="content">
    <div className="eyebrow">YOUR ACCOUNT</div>
    <h1>My profile</h1>
    <p className="muted">Signed in as <strong>{user?.username}</strong> · User #{user?.id}</p>
    {loading && <p className="loading">Loading profile…</p>}
    {error && <p role="alert" className="error">{error}</p>}
    {notice && <p role="status" className="success">{notice}</p>}
    <div className="grid-two">
      <section className="panel">
        <h2>Update username</h2>
        <form onSubmit={changeUsername}>
          <label>Username<input value={username} required minLength={3} maxLength={50} onChange={e => setUsername(e.target.value)} /></label>
          <button disabled={!!saving}>{saving === 'username' ? 'Saving…' : 'Update username'}</button>
        </form>
      </section>
      <section className="panel">
        <h2>Fragrance profile</h2>
        <form onSubmit={changeProfile}>
          <label>Display name<input value={displayName} maxLength={100} onChange={e => setDisplayName(e.target.value)} /></label>
          <label>Favorite fragrance family<input value={family} maxLength={100} placeholder="e.g. Oriental, Floral" onChange={e => setFamily(e.target.value)} /></label>
          <button disabled={!!saving || loading}>{saving === 'profile' ? 'Saving…' : 'Save profile'}</button>
        </form>
      </section>
      <section className="panel">
        <h2>Change password</h2>
        <form onSubmit={changePassword}>
          <label>Current password<input type="password" required autoComplete="current-password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} /></label>
          <label>New password<input type="password" required minLength={8} autoComplete="new-password" value={newPassword} onChange={e => setNewPassword(e.target.value)} /></label>
          <p className="muted small">After changing your password, you will log in again.</p>
          <button disabled={!!saving}>{saving === 'password' ? 'Saving…' : 'Change password'}</button>
        </form>
      </section>
    </div>
  </div>
}
