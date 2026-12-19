import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export default function DeliveryZones() {
  const [zones, setZones] = useState([])
  const [name, setName] = useState('')
  const [fee, setFee] = useState('')
  const [error, setError] = useState('')

  async function load() {
    const { data, error } = await supabase.from('delivery_zones').select('*').order('area_name')
    if (error) setError(error.message)
    else setZones(data)
  }
  useEffect(() => { load() }, [])

  async function add(e) {
    e.preventDefault()
    setError('')
    const { error } = await supabase.from('delivery_zones').insert({ area_name: name.trim(), fee: Number(fee) })
    if (error) setError(error.message)
    else { setName(''); setFee(''); load() }
  }

  async function patch(z, values) {
    setError('')
    const { error } = await supabase.from('delivery_zones').update(values).eq('id', z.id)
    if (error) setError(error.message)
    else load()
  }

  return (
    <>
      <div className="page-head"><h1>Delivery areas</h1></div>
      <p className="muted small">Customers choose an area at checkout and pay the fee shown here.</p>
      {error && <div className="error">{error}</div>}

      <div className="list">
        {zones.map((z) => (
          <div className="card item" key={z.id}>
            <div className="item-main"><strong>{z.area_name}</strong></div>
            <input className="fee-input" type="number" min="0" defaultValue={z.fee}
              onBlur={(e) => Number(e.target.value) !== Number(z.fee) && patch(z, { fee: Number(e.target.value) })} />
            <button className={`badge ${z.is_active ? 'ok' : 'off'}`} onClick={() => patch(z, { is_active: !z.is_active })}>
              {z.is_active ? 'Active' : 'Off'}
            </button>
          </div>
        ))}
      </div>

      <form className="card" onSubmit={add}>
        <h2>Add area</h2>
        <div className="grid2">
          <label className="field"><span>Area name</span><input value={name} onChange={(e) => setName(e.target.value)} required /></label>
          <label className="field"><span>Fee (₦)</span><input type="number" min="0" value={fee} onChange={(e) => setFee(e.target.value)} required /></label>
        </div>
        <button className="btn btn-primary">Add area</button>
      </form>
    </>
  )
}
