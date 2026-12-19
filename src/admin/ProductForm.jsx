import { useEffect, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { compressImage, makeSlug, uid } from '../lib/utils'

const emptyForm = {
  name: '', category_id: '', description: '',
  base_price: '', sale_price: '', is_active: true, is_featured: false,
}
const emptyVariant = () => ({ key: uid(), size: '', colour: '', sku: '', stock_qty: 0 })

export default function ProductForm() {
  const { id } = useParams()
  const isNew = !id
  const navigate = useNavigate()

  const [categories, setCategories] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [variants, setVariants] = useState([emptyVariant()])
  const [removedVariants, setRemovedVariants] = useState([])
  const [images, setImages] = useState([])
  const [removedImages, setRemovedImages] = useState([])
  const [newFiles, setNewFiles] = useState([])
  const [loading, setLoading] = useState(!isNew)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.from('categories').select('id,name').order('sort_order').then(({ data }) => setCategories(data || []))
  }, [])

  useEffect(() => {
    if (isNew) return
    supabase
      .from('products')
      .select('*, product_variants(*), product_images(*)')
      .eq('id', id)
      .single()
      .then(({ data, error }) => {
        if (error) { setError(error.message); setLoading(false); return }
        setForm({
          name: data.name, category_id: data.category_id, description: data.description ?? '',
          base_price: data.base_price, sale_price: data.sale_price ?? '',
          is_active: data.is_active, is_featured: data.is_featured,
        })
        setVariants(
          data.product_variants.length
            ? data.product_variants.map((v) => ({ ...v, key: v.id, size: v.size ?? '', colour: v.colour ?? '', sku: v.sku ?? '' }))
            : [emptyVariant()]
        )
        setImages([...data.product_images].sort((a, b) => a.sort_order - b.sort_order))
        setLoading(false)
      })
  }, [id, isNew])

  const setField = (k) => (e) =>
    setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  const setVariant = (key, k, value) =>
    setVariants((vs) => vs.map((v) => (v.key === key ? { ...v, [k]: value } : v)))

  function removeVariant(v) {
    if (v.id) setRemovedVariants((r) => [...r, v.id])
    setVariants((vs) => vs.filter((x) => x.key !== v.key))
  }

  function removeImage(img) {
    setRemovedImages((r) => [...r, img])
    setImages((is) => is.filter((i) => i.id !== img.id))
  }

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (!form.category_id) throw new Error('Please choose a category.')
      const payload = {
        name: form.name.trim(),
        category_id: form.category_id,
        description: form.description || null,
        base_price: Number(form.base_price),
        sale_price: form.sale_price === '' ? null : Number(form.sale_price),
        is_active: form.is_active,
        is_featured: form.is_featured,
      }

      let productId = id
      if (isNew) {
        const { data, error } = await supabase
          .from('products').insert({ ...payload, slug: makeSlug(payload.name) }).select('id').single()
        if (error) throw error
        productId = data.id
      } else {
        const { error } = await supabase.from('products').update(payload).eq('id', id)
        if (error) throw error
      }

      if (removedVariants.length) {
        const { error } = await supabase.from('product_variants').delete().in('id', removedVariants)
        if (error) {
          if (error.code === '23503') throw new Error('A variant that has been ordered cannot be deleted. Set its stock to 0 instead.')
          throw error
        }
      }

      for (const v of variants) {
        const row = {
          product_id: productId,
          size: v.size.trim() || null,
          colour: v.colour.trim() || null,
          sku: v.sku.trim() || null,
          stock_qty: Math.max(0, parseInt(v.stock_qty, 10) || 0),
        }
        const q = v.id
          ? supabase.from('product_variants').update(row).eq('id', v.id)
          : supabase.from('product_variants').insert(row)
        const { error } = await q
        if (error) throw error
      }

      for (const img of removedImages) {
        await supabase.from('product_images').delete().eq('id', img.id)
        const path = img.url.split('/product-images/')[1]
        if (path) await supabase.storage.from('product-images').remove([path])
      }

      let order = images.length
      for (const file of newFiles) {
        const blob = await compressImage(file)
        const path = `${productId}/${uid()}.jpg`
        const { error: upErr } = await supabase.storage.from('product-images').upload(path, blob, { contentType: 'image/jpeg' })
        if (upErr) throw upErr
        const { data: pub } = supabase.storage.from('product-images').getPublicUrl(path)
        const { error } = await supabase.from('product_images').insert({ product_id: productId, url: pub.publicUrl, sort_order: order++ })
        if (error) throw error
      }

      navigate('/admin/products')
    } catch (err) {
      setError(err.message || 'Something went wrong while saving.')
      setBusy(false)
    }
  }

  async function deleteProduct() {
    if (!window.confirm('Delete this product permanently? Hide it instead if it has been ordered.')) return
    setBusy(true)
    const { error } = await supabase.from('products').delete().eq('id', id)
    if (error) {
      setError(error.code === '23503'
        ? 'This product has been ordered and cannot be deleted. Set it to Hidden instead.'
        : error.message)
      setBusy(false)
    } else navigate('/admin/products')
  }

  if (loading) return <p className="muted">Loading…</p>

  return (
    <form onSubmit={save}>
      <div className="page-head">
        <h1>{isNew ? 'Add product' : 'Edit product'}</h1>
        <Link to="/admin/products" className="btn btn-ghost btn-sm">Back</Link>
      </div>

      <section className="card">
        <label className="field"><span>Name</span>
          <input value={form.name} onChange={setField('name')} required /></label>
        <label className="field"><span>Category</span>
          <select value={form.category_id} onChange={setField('category_id')} required>
            <option value="">Select category…</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>
        <label className="field"><span>Description</span>
          <textarea rows="4" value={form.description} onChange={setField('description')} /></label>
        <div className="grid2">
          <label className="field"><span>Price (₦)</span>
            <input type="number" min="0" step="1" value={form.base_price} onChange={setField('base_price')} required /></label>
          <label className="field"><span>Sale price (₦, optional)</span>
            <input type="number" min="0" step="1" value={form.sale_price} onChange={setField('sale_price')} /></label>
        </div>
        <label className="check"><input type="checkbox" checked={form.is_active} onChange={setField('is_active')} /> Visible in store</label>
        <label className="check"><input type="checkbox" checked={form.is_featured} onChange={setField('is_featured')} /> Featured / new arrival</label>
      </section>

      <section className="card">
        <h2>Variants</h2>
        <p className="muted small">Add each size and colour combination with its own stock. Leave size or colour blank if not applicable.</p>
        {variants.map((v) => (
          <div className="variant-row" key={v.key}>
            <input placeholder="Size (e.g. 42, M)" value={v.size} onChange={(e) => setVariant(v.key, 'size', e.target.value)} />
            <input placeholder="Colour" value={v.colour} onChange={(e) => setVariant(v.key, 'colour', e.target.value)} />
            <input placeholder="SKU (optional)" value={v.sku} onChange={(e) => setVariant(v.key, 'sku', e.target.value)} />
            <input type="number" min="0" placeholder="Stock" value={v.stock_qty} onChange={(e) => setVariant(v.key, 'stock_qty', e.target.value)} />
            <button type="button" className="btn btn-danger btn-sm" onClick={() => removeVariant(v)}>Remove</button>
          </div>
        ))}
        <button type="button" className="btn btn-ghost" onClick={() => setVariants((vs) => [...vs, emptyVariant()])}>+ Add variant</button>
      </section>

      <section className="card">
        <h2>Images</h2>
        <div className="img-grid">
          {images.map((img) => (
            <div className="img-box" key={img.id}>
              <img src={img.url} alt="" />
              <button type="button" className="img-x" onClick={() => removeImage(img)} aria-label="Remove image">×</button>
            </div>
          ))}
          {newFiles.map((f, i) => (
            <div className="img-box" key={f.name + i}>
              <img src={URL.createObjectURL(f)} alt="" />
              <button type="button" className="img-x" onClick={() => setNewFiles((fs) => fs.filter((_, j) => j !== i))} aria-label="Remove image">×</button>
            </div>
          ))}
        </div>
        <label className="btn btn-ghost">
          + Add images
          <input type="file" accept="image/*" multiple hidden
            onChange={(e) => { setNewFiles((fs) => [...fs, ...Array.from(e.target.files)]); e.target.value = '' }} />
        </label>
        <p className="muted small">Images are resized automatically to save data. The first image is the cover.</p>
      </section>

      {error && <div className="error">{error}</div>}
      <div className="actions">
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button>
        {!isNew && <button type="button" className="btn btn-danger" disabled={busy} onClick={deleteProduct}>Delete</button>}
      </div>
    </form>
  )
}
