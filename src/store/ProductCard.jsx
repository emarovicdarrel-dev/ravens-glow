import { Link } from 'react-router-dom'
import { formatNaira } from '../lib/utils'

export const CARD_SELECT =
  'id,name,slug,base_price,sale_price,is_featured,created_at,categories(name,slug),product_images(url,sort_order),product_variants(stock_qty)'

export default function ProductCard({ p }) {
  const cover = [...(p.product_images || [])].sort((a, b) => a.sort_order - b.sort_order)[0]
  const stock = (p.product_variants || []).reduce((n, v) => n + v.stock_qty, 0)
  return (
    <Link to={`/product/${p.slug}`} className="sf-pcard">
      <div className="sf-pimg">
        {cover ? <img src={cover.url} alt={p.name} loading="lazy" /> : <div className="sf-noimg">No image</div>}
        {stock === 0 && <span className="sf-tag sf-tag-out">Sold out</span>}
        {stock > 0 && p.sale_price != null && <span className="sf-tag">Sale</span>}
      </div>
      <div className="sf-pinfo">
        <div className="sf-pname">{p.name}</div>
        <div>
          {p.sale_price != null
            ? <><strong>{formatNaira(p.sale_price)}</strong> <s className="sf-muted">{formatNaira(p.base_price)}</s></>
            : <strong>{formatNaira(p.base_price)}</strong>}
        </div>
      </div>
    </Link>
  )
}
