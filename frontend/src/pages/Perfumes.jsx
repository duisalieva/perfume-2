import React, { useEffect, useState } from 'react'
import { api } from '../api'

const blank = {
  brand: '', name: '', concentration: '', volume_ml: '100',
  remaining_ml: '', status: 'wishlist', top_notes: '', heart_notes: '',
  base_notes: '', fragrance_family: ''
}

function toForm(p) {
  return Object.fromEntries(Object.keys(blank).map(key => [key, p[key] ?? '']))
}
function toPayload(form) {
  return {
    ...form,
    brand: form.brand.trim(), name: form.name.trim(),
    volume_ml: form.volume_ml === '' ? null : Number(form.volume_ml),
    remaining_ml: form.status === 'owned' && form.remaining_ml !== '' ? Number(form.remaining_ml) : null,
    concentration: form.concentration || null,
    top_notes: form.top_notes || null, heart_notes: form.heart_notes || null,
    base_notes: form.base_notes || null, fragrance_family: form.fragrance_family || null,
  }
}

export default function Perfumes() {
  const [perfumes, setPerfumes] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [form, setForm] = useState(null)
  const [editing, setEditing] = useState(null)

  async function refresh() {
    setLoading(true)
    try { setPerfumes(await api('/perfumes')) }
    catch (e) { setError(e.message) }
    finally { setLoading(false) }
  }
  useEffect(() => { refresh() }, [])

  function startCreate() {
    setEditing(null); setForm({ ...blank }); setError(''); setNotice('')
  }
  function startEdit(p) {
    setEditing(p.id); setForm(toForm(p)); setError(''); setNotice('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function change(name, value) { setForm(current => ({ ...current, [name]: value })) }

  async function submit(e) {
    e.preventDefault()
    setError(''); setNotice('')
    const payload = toPayload(form)
    if (!payload.brand || !payload.name || !Number.isInteger(payload.volume_ml) || payload.volume_ml <= 0) {
      setError('Brand, name and a positive integer bottle volume are required.'); return
    }
    if (payload.remaining_ml !== null && (!Number.isInteger(payload.remaining_ml) || payload.remaining_ml < 0 || payload.remaining_ml > payload.volume_ml)) {
      setError('Remaining volume must be between 0 and total volume.'); return
    }
    setSaving(true)
    try {
      await api(editing ? `/perfumes/${editing}` : '/perfumes', {
        method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload)
      })
      setForm(null); setEditing(null); setNotice(editing ? 'Perfume updated.' : 'Perfume added.')
      await refresh()
    } catch (err) { setError(err.message) }
    finally { setSaving(false) }
  }

  async function remove(p) {
    if (!window.confirm(`Delete ${p.brand} — ${p.name}? Related price offers will also be deleted.`)) return
    setError(''); setNotice(''); setSaving(true)
    try {
      await api(`/perfumes/${p.id}`, { method: 'DELETE' })
      setNotice('Perfume deleted.')
      await refresh()
    } catch (err) { setError(err.message) }
    finally { setSaving(false) }
  }
  return <div className="content">
    <div className="title-row"><div>
      <div className="eyebrow">PRIVATE COLLECTION</div>
      <h1>My perfumes</h1>
      <p className="muted">Add, explore, edit and manage fragrance entries through our REST API.</p>
    </div><button className="compact" onClick={startCreate}>+ Add perfume</button></div>

    {error && <p role="alert" className="error">{error}</p>}
    {notice && <p role="status" className="success">{notice}</p>}

    {form && <section className="panel edit-panel">
      <div className="title-row"><h2>{editing ? 'Edit perfume' : 'Add perfume'}</h2>
        <button type="button" className="outline" onClick={() => setForm(null)}>Cancel</button></div>
      <form onSubmit={submit} className="edit-form">
        <label>Brand *<input required maxLength={100} value={form.brand} onChange={e => change('brand', e.target.value)} /></label>
        <label>Name *<input required maxLength={150} value={form.name} onChange={e => change('name', e.target.value)} /></label>
        <label>Status *<select value={form.status} onChange={e => change('status', e.target.value)}>
          <option value="owned">Owned</option><option value="wishlist">Wishlist</option><option value="want_to_test">Want to test</option>
        </select></label>
        <label>Bottle volume (ml) *<input type="number" step="1" min="1" required value={form.volume_ml} onChange={e => change('volume_ml', e.target.value)} /></label>
        {form.status === 'owned' && <label>Remaining (ml)<input type="number" min="0" step="1" value={form.remaining_ml} onChange={e => change('remaining_ml', e.target.value)} /></label>}
        <label>Concentration<input maxLength={30} value={form.concentration} onChange={e => change('concentration', e.target.value)} /></label>
        <label>Fragrance family<input maxLength={100} value={form.fragrance_family} onChange={e => change('fragrance_family', e.target.value)} /></label>
        <label>Top notes<input value={form.top_notes} onChange={e => change('top_notes', e.target.value)} /></label>
        <label>Heart notes<input value={form.heart_notes} onChange={e => change('heart_notes', e.target.value)} /></label>
        <label>Base notes<input value={form.base_notes} onChange={e => change('base_notes', e.target.value)} /></label>
        <div className="form-action"><button disabled={saving} type="submit">{saving ? 'Saving…' : editing ? 'Save changes' : 'Create perfume'}</button></div>
      </form>
    </section>}

    {loading ? <div className="page-state">Loading perfumes…</div> : perfumes.length === 0 ?
      <div className="empty">No perfumes yet. Add your first one!</div> :
      <div className="perfume-grid">
        {perfumes.map(p => <article className="perfume-card" key={p.id}>
          <div className="card-badge">{(p.status || '').replaceAll('_', ' ')}</div>
          <h3>{p.brand}</h3><div className="perfume-name">{p.name}</div>
          <div className="perfume-detail">{p.concentration || 'Fragrance'} · {p.volume_ml || '—'} ml</div>
          {p.status === 'owned' && p.remaining_ml !== null && <div className="perfume-detail">Remaining: {p.remaining_ml} ml</div>}
          {p.fragrance_family && <div className="perfume-detail">Family: {p.fragrance_family}</div>}
          <div className="card-actions"><button className="outline" disabled={saving} onClick={() => startEdit(p)}>Edit</button>
            <button className="danger-outline" disabled={saving} onClick={() => remove(p)}>Delete</button></div>
        </article>)}
      </div>}
  </div>
}
