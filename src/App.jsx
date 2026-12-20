import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { CartProvider } from './store/cart'
import PushManager from './PushManager'
import Login from './pages/Login'
import AdminLayout from './admin/AdminLayout'
import Products from './admin/Products'
import ProductForm from './admin/ProductForm'
import Orders from './admin/Orders'
import DeliveryZones from './admin/DeliveryZones'
import Categories from './admin/Categories'
import Notify from './admin/Notify'
import StoreLayout from './store/StoreLayout'
import Home from './store/Home'
import Shop from './store/Shop'
import ProductPage from './store/ProductPage'
import Cart from './store/Cart'
import Checkout from './store/Checkout'
import OrderStatus from './store/OrderStatus'
import Account from './store/Account'
import AuthPage from './store/AuthPage'
import GetApp from './store/GetApp'

function RequireAdmin() {
  const { session, isAdmin, loading } = useAuth()
  if (loading) return <div className="center muted">Loading…</div>
  if (!session || !isAdmin) return <Navigate to="/login" replace />
  return <AdminLayout />
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <PushManager />
        <HashRouter>
          <Routes>
            <Route element={<StoreLayout />}>
              <Route index element={<Home />} />
              <Route path="shop" element={<Shop />} />
              <Route path="product/:slug" element={<ProductPage />} />
              <Route path="cart" element={<Cart />} />
              <Route path="checkout" element={<Checkout />} />
              <Route path="order/:id" element={<OrderStatus />} />
              <Route path="account" element={<Account />} />
              <Route path="account/login" element={<AuthPage />} />
              <Route path="app" element={<GetApp />} />
            </Route>

            <Route path="/login" element={<Login />} />
            <Route path="/admin" element={<RequireAdmin />}>
              <Route index element={<Navigate to="products" replace />} />
              <Route path="products" element={<Products />} />
              <Route path="products/new" element={<ProductForm />} />
              <Route path="products/:id" element={<ProductForm />} />
              <Route path="categories" element={<Categories />} />
              <Route path="orders" element={<Orders />} />
              <Route path="delivery" element={<DeliveryZones />} />
              <Route path="notify" element={<Notify />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </HashRouter>
      </CartProvider>
    </AuthProvider>
  )
}
