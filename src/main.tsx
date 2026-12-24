// First: a backend's own styles (src/server/) come after these.
import './styles/index.css';
import { backend } from '@backend';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LanguageProvider } from './i18n/LanguageProvider';
import { moveOldNames } from './saved';
import { registerServiceWorker } from './serviceWorker';
import { ThemeProvider } from './theme/ThemeProvider';
import { listenForInstall } from './ui/install';

// Before anything reads what is saved.
moveOldNames();
backend.start();
listenForInstall();
if (import.meta.env.PROD) registerServiceWorker(import.meta.env.BASE_URL);

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <LanguageProvider>
      <ErrorBoundary>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </ErrorBoundary>
    </LanguageProvider>
  </StrictMode>,
);
