import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppShell } from './shell/AppShell';
// Tipografías del prototipo empaquetadas (OFL-1.1, verificada en cada paquete; S-09). Sin recursos remotos.
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/space-grotesk/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import './styles/app.css';
import './terminal/terminal.css';

const container = document.getElementById('root');
if (!container) throw new Error('Falta el contenedor raíz de NOUS Studio');

createRoot(container).render(
  <StrictMode>
    <AppShell />
  </StrictMode>,
);
