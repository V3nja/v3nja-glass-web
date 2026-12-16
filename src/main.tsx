import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/unbounded';
import '@fontsource-variable/manrope';
import '@fontsource-variable/jetbrains-mono';
import './styles.css';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
const ChatApp = lazy(() => import('./chat/ChatApp').then((module) => ({ default: module.ChatApp })));

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <ErrorBoundary>
        {window.location.pathname.startsWith('/chat') ? (
          <Suspense fallback={<div className="chat-loading">Opening chat…</div>}>
            <ChatApp />
          </Suspense>
        ) : <App />}
      </ErrorBoundary>
    </StrictMode>,
  );
}
