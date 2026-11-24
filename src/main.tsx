import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Listen for Google Maps quota / billing failures and notify the UI banner.
const notifyQuotaExceeded = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};
(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = notifyQuotaExceeded;
const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  if (
    args.some(
      (a) =>
        typeof a === 'string' &&
        (a.includes('OverQuotaMapError') || a.includes('QuotaExceededError'))
    )
  ) {
    notifyQuotaExceeded();
  }
};

createRoot(document.getElementById('root')!).render(<App />);
