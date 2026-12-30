import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import * as Sentry from '@sentry/react'
import './index.css'
import App from './App.tsx'
import UpdatePrompt from './UpdatePrompt'
import AppUpdateBanner from './AppUpdateBanner'
import LaunchScreen from './LaunchScreen'

const sentryDsn = import.meta.env.VITE_SENTRY_DSN as string | undefined

Sentry.init({
  dsn: sentryDsn,
  enabled: import.meta.env.PROD && Boolean(sentryDsn),
  environment: 'production',
  
  tracesSampleRate: 0,
  // Being offline is normal on site, so don't report failed network requests.
  ignoreErrors: ['Failed to fetch', 'Load failed', 'NetworkError', 'Network request failed'],
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Sentry.ErrorBoundary
      fallback={
        <main style={{ padding: 24, fontFamily: 'sans-serif' }}>
          <h1>Something went wrong</h1>
          <p>The problem has been reported. Reload the app to continue.</p>
          <button onClick={() => window.location.reload()}>Reload</button>
        </main>
      }
    >
            <App />
      <UpdatePrompt />
      <AppUpdateBanner />
      <LaunchScreen />
    </Sentry.ErrorBoundary>
  </StrictMode>,
)

