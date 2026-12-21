import { Link } from 'react-router-dom'
import { formatNaira } from '../lib/utils'
import { Heart } from './wishlist'
import Stars from './Stars'

export const CARD_SELECT =
  'id,name,slug,base_price,sale_price,is_featured,created_at,rating_avg,rating_count,categories(name,slug),product_images(url,sort_order),product_variants(stock_qty)'

export default function ProductCard({ p }) {
  const cover = [...(p.product_images || [])].sort((a, b) => a.sort_order - b.sort_order)[0]
  const stock = (p.product_variants || []).reduce((n, v) => n + v.stock_qty, 0)
  const price = Number(p.sale_price ?? p.base_price)
  const hasSale = p.sale_price != null && Number(p.base_price) > Number(p.sale_price)
  const pct = hasSale ? Math.round((1 - Number(p.sale_price) / Number(p.base_price)) * 100) : 0
  return (
    <div className="sf-pw">
      <Link to={`/product/${p.slug}`} className="sf-pcard">
        <div className="sf-pimg">
          {cover ? <img src={cover.url} alt={p.name} loading="lazy" /> : <div className="sf-noimg">No image</div>}
          {pct > 0 && stock > 0 && <span className="sf-off">-{pct}%</span>}
          {stock === 0 && <div className="sf-soldout">Sold out</div>}
        </div>
        <div className="sf-pinfo">
          <div className="sf-pname">{p.name}</div>
          <div className="sf-pprice">
            {formatNaira(price)}
            {hasSale && <span className="sf-pold">{formatNaira(p.base_price)}</span>}
          </div>
          {p.rating_count > 0 && (
            <div className="sf-prating"><Stars value={p.rating_avg} size=".85rem" /> <span>({p.rating_count})</span></div>
          )}
        </div>
      </Link>
      <Heart productId={p.id} />
    </div>
  )
}
