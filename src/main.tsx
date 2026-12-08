import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// Defer PWA service worker registration until after first load so it never competes with storefront LCP
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const scheduleSw = () => {
    registerSW({
      immediate: false,
      onRegisterError(err) {
        console.warn('PWA service worker registration skipped:', err);
      }
    });
  };
  if (document.readyState === 'complete') {
    window.setTimeout(scheduleSw, 1200);
  } else {
    window.addEventListener(
      'load',
      () => {
        window.setTimeout(scheduleSw, 1200);
      },
      { once: true }
    );
  }
}
