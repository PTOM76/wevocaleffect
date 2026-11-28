// 起動。PevenProvider（テーマ、言語）で包んで画面を出す
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import { PevenProvider } from 'pevenmui';
import App from './App';
import { app } from './appInfo';
import { i18n } from './i18n';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PevenProvider desktopLook app={app} i18n={i18n} lang={i18n.resolve('auto')}>
      <App />
    </PevenProvider>
  </StrictMode>,
);
