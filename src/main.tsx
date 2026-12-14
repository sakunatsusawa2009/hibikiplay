import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if ('serviceWorker' in navigator) {
  let hasActiveController = Boolean(navigator.serviceWorker.controller);
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hasActiveController) {
      hasActiveController = true;
      return;
    }
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  const attachUpdateCheck = (registration?: ServiceWorkerRegistration) => {
    if (!registration) return;
    registration.update().catch(() => {});
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        registration.update().catch(() => {});
      }
    });
  };

  if (import.meta.env.DEV) {
    const registerDevSW = () => {
      navigator.serviceWorker
        .register('/dev-sw.js?dev-sw', {scope: '/', type: 'classic'})
        .then(attachUpdateCheck)
        .catch(() => {});
    };
    if (document.readyState === 'complete') {
      registerDevSW();
    } else {
      window.addEventListener('load', registerDevSW);
    }
  } else {
    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        attachUpdateCheck(registration);
      },
    });
  }
}

createRoot(document.getElementById('root')!).render(<App />);
