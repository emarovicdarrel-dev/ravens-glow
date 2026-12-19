import { STORE } from './config'
import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import './store/store.css'

document.title = STORE.name

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
