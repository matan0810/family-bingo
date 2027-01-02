import './styles/index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { takeOver } from './early/takeOver';
import { ErrorBoundary } from './components/ErrorBoundary';
import { firstWords } from './i18n/chosen';
import { LanguageProvider } from './i18n/LanguageProvider';
import { forgetOld } from './saved';
import { listenForErrors } from './server/sendError';
import { start } from './server/start';
import { registerServiceWorker } from './serviceWorker';
import { ThemeProvider } from './theme/ThemeProvider';
import { drawFlags } from './ui/flags';
import { listenForInstall } from './ui/install';

listenForErrors();
forgetOld();
start();
listenForInstall();
drawFlags();
if (import.meta.env.PROD) registerServiceWorker(import.meta.env.BASE_URL);

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

await firstWords();
takeOver(root, () =>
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
  ),
);
