import { useState } from 'react'
import { Link } from 'react-router-dom'
import { clearRecent, getRecent } from './recent'
import RecentSection from './RecentSection'

export default function Recent() {
  const [count, setCount] = useState(getRecent().length)
  return (
    <>
      <div className="sf-row">
        <h1 className="sf-h1">Recently viewed</h1>
        {count > 0 && <button className="sf-link-btn" onClick={() => { clearRecent(); setCount(0) }}>Clear</button>}
      </div>
      {count === 0
        ? <div className="sf-empty"><p className="sf-muted">Products you look at will show up here.</p><Link to="/shop" className="sf-btn sf-btn-dark">Browse the shop</Link></div>
        : <RecentSection title="" grid />}
    </>
  )
}
