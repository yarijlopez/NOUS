import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppShell } from './shell/AppShell';
import './styles/app.css';

const container = document.getElementById('root');
if (!container) throw new Error('Falta el contenedor raíz de NOUS Studio');

createRoot(container).render(
  <StrictMode>
    <AppShell />
  </StrictMode>,
);
