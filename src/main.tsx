import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if ('serviceWorker' in navigator) {
  try {
    registerSW({
      immediate: true,
      onRegisterError() {
        // Ignore service worker registration errors inside restricted iframes
      },
    });
  } catch {
    // Graceful fallback when running outside HTTPS/localhost
  }
}

createRoot(document.getElementById('root')!).render(<App />);
