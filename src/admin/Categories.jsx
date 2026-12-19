import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { slugify } from '../lib/utils'

const blank = { name: '', size_guide: '', sort_order: '' }

export default function Categories() {
  const [cats, setCats] = useState([])
  const [counts, setCounts] = useState({})
  const [form, setForm] = useState(blank)
  const [editing, setEditing] = useState(null)
  const [draft, setDraft] = useState(blank)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    const [c, p] = await Promise.all([
      supabase.from('categories').select('*').order('sort_order').order('name'),
      supabase.from('products').select('category_id'),
    ])
    if (c.error) return setError(c.error.message)
    setCats(c.data)
    const n = {}
    ;(p.data || []).forEach((x) => { n[x.category_id] = (n[x.category_id] || 0) + 1 })
    setCounts(n)
  }
  useEffect(() => { load() }, [])

  const nextOrder = () => Math.max(0, ...cats.map((c) => c.sort_order)) + 1

  async function add(e) {
    e.preventDefault()
    setBusy(true); setError('')
    const name = form.name.trim()
    const { error } = await supabase.from('categories').insert({
      name,
      slug: slugify(name),
      size_guide: form.size_guide.trim() || null,
      sort_order: form.sort_order === '' ? nextOrder() : Number(form.sort_order),
    })
    if (error) setError(error.code === '23505' ? 'A category with this name already exists.' : error.message)
    else { setForm(blank); load() }
    setBusy(false)
  }

  function startEdit(c) {
    setEditing(c.id)
    setDraft({ name: c.name, size_guide: c.size_guide ?? '', sort_order: c.sort_order })
    setError('')
  }

  async function saveEdit(id) {
    setBusy(true); setError('')
    const { error } = await supabase.from('categories').update({
      name: draft.name.trim(),
      size_guide: draft.size_guide.trim() || null,
      sort_order: Number(draft.sort_order) || 0,
    }).eq('id', id)
    if (error) setError(error.message)
    else { setEditing(null); load() }
    setBusy(false)
  }

  async function toggle(c) {
    setError('')
    const { error } = await supabase.from('categories').update({ is_active: !c.is_active }).eq('id', c.id)
    if (error) setError(error.message)
    else load()
  }

  async function remove(c) {
    if (!window.confirm(`Delete the category "${c.name}"?`)) return
    setError('')
    const { error } = await supabase.from('categories').delete().eq('id', c.id)
    if (error) {
      setError(error.code === '23503'
        ? 'This category still has products. Move or delete them first, or hide the category instead.'
        : error.message)
    } else load()
  }

  return (
    <>
      <div className="page-head"><h1>Categories</h1></div>
      <p className="muted small">
        Categories appear in the shop menu and in the product form. Hiding a category removes it from the shop menu only;
        its products stay visible under "All". The web address of a category does not change when you rename it.
      </p>
      {error && <div className="error">{error}</div>}

      <div className="list">
        {cats.map((c) => (
          <div className="card" key={c.id}>
            {editing === c.id ? (
              <>
                <div className="grid2">
                  <label className="field"><span>Name</span>
                    <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} required /></label>
                  <label className="field"><span>Menu order</span>
                    <input type="number" value={draft.sort_order} onChange={(e) => setDraft({ ...draft, sort_order: e.target.value })} /></label>
                </div>
                <label className="field"><span>Size guide (optional, shown on product pages)</span>
                  <textarea rows="3" value={draft.size_guide} onChange={(e) => setDraft({ ...draft, size_guide: e.target.value })} /></label>
                <div className="actions">
                  <button className="btn btn-primary btn-sm" disabled={busy || !draft.name.trim()} onClick={() => saveEdit(c.id)}>Save</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}>Cancel</button>
                </div>
              </>
            ) : (
              <div className="item">
                <div className="item-main">
                  <strong>{c.name}</strong>
                  <div className="muted small">
                    {counts[c.id] || 0} product{(counts[c.id] || 0) === 1 ? '' : 's'} · order {c.sort_order}
                    {c.size_guide ? ' · has size guide' : ''}
                  </div>
                </div>
                <button className={`badge ${c.is_active ? 'ok' : 'off'}`} onClick={() => toggle(c)}>
                  {c.is_active ? 'Shown' : 'Hidden'}
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => startEdit(c)}>Edit</button>
                <button className="btn btn-danger btn-sm" disabled={(counts[c.id] || 0) > 0}
                  title={(counts[c.id] || 0) > 0 ? 'Has products' : 'Delete'} onClick={() => remove(c)}>Delete</button>
              </div>
            )}
          </div>
        ))}
      </div>

      <form className="card" onSubmit={add}>
        <h2>Add category</h2>
        <div className="grid2">
          <label className="field"><span>Name</span>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Lip gloss" required /></label>
          <label className="field"><span>Menu order (optional)</span>
            <input type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} placeholder={String(nextOrder())} /></label>
        </div>
        <label className="field"><span>Size guide (optional)</span>
          <textarea rows="3" value={form.size_guide} onChange={(e) => setForm({ ...form, size_guide: e.target.value })} /></label>
        <button className="btn btn-primary" disabled={busy}>Add category</button>
      </form>
    </>
  )
}
