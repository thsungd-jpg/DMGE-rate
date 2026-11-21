import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './styles/theme'
import './styles/tokens.css'
import './styles/base.css'
import { registerSW } from 'virtual:pwa-register'

// Auto-update the service worker every hour
const updateSW = registerSW({
  onNeedRefresh() {
    // a new version is ready: the app says so in its own notice, with Reload (App.jsx), instead of the browser's confirm box stopping the page
    window.__dmgeUpdate = () => updateSW(true)
    window.dispatchEvent(new Event('dmge:update'))
  },
  onOfflineReady() {
    console.log('[PWA] App ready to work offline')
  },
})

class RootErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { err: null }
  }
  static getDerivedStateFromError(err) {
    return { err }
  }
  render() {
    if (this.state.err) {
      // what a freelancer sees if the app itself breaks: plain words and a way back (saved jobs live in storage, not on this screen); the error text stays
      // available, folded away, for whoever is asked to look into it
      return (
        <main style={{
          minHeight: '100vh', boxSizing: 'border-box', display: 'grid', placeContent: 'center', gap: 18, padding: '32px 24px',
          fontFamily: 'var(--font-body, system-ui, sans-serif)', background: '#05030D', color: '#F6F0FF', textAlign: 'center',
        }}>
          <h1 style={{ margin: 0, fontSize: 26, lineHeight: 1.2 }}>Something went wrong on this page</h1>
          <p style={{ margin: 0, maxWidth: '32em', fontSize: 17, lineHeight: 1.55, color: '#D3CAF0' }}>Your saved jobs, clients and templates are safe. Reload to carry on; a quote you had not saved yet may need doing again.</p>
          <p style={{ margin: 0 }}>
            <button type="button" onClick={() => window.location.reload()} style={{
              minHeight: 48, padding: '0 28px', border: 0, borderRadius: 18, cursor: 'pointer', font: '800 16px var(--font-body, system-ui, sans-serif)',
              color: '#2B2140', background: '#FFE98A', boxShadow: '0 3px 0 rgba(0,0,0,.46)',
            }}>Reload</button>
          </p>
          <details style={{ maxWidth: '36em', margin: '8px auto 0', fontSize: 13, color: '#BDB1E0', textAlign: 'left' }}>
            <summary style={{ cursor: 'pointer', textAlign: 'center' }}>Technical detail</summary>
            <code style={{ display: 'block', marginTop: 10, padding: 14, borderRadius: 10, background: '#000', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
              {String(this.state.err?.message || this.state.err)}
            </code>
          </details>
        </main>
      )
    }
    return this.props.children
  }
}

const el = document.getElementById('root')
if (!el) {
  console.error('[main.jsx] Missing #root element');
  document.body.textContent = 'Missing #root — check index.html'
} else {
  ReactDOM.createRoot(el).render(
    <React.StrictMode>
      <RootErrorBoundary>
        <App />
      </RootErrorBoundary>
    </React.StrictMode>,
  )
}
