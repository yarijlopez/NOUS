// Sin este límite, un error al dibujar deja la ventana en blanco hasta reiniciar NOUS (RF-SENTINEL-016).
import { Component, type ReactNode } from 'react';
import { EmptyState } from '../components/ui';
import { t } from '../i18n/es';
import { actions } from '../state/store';

// La última vista se recuerda entre sesiones: si es la que falla, recargar sin más repetiría el fallo.
function restart() {
  actions.setView('control');
  void window.nous.preferences.set('vista', 'control').finally(() => location.reload());
}

export class Recovery extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert" className="grid h-full place-items-center">
        <EmptyState icon="alert" title={t('fallo.titulo')}>
          <p>{t('fallo.detalle')}</p>
          <button
            type="button"
            autoFocus
            onClick={restart}
            className="mt-4 rounded-control border border-line bg-accent-soft px-3 py-2 text-sm font-[650] text-accent-ink"
          >
            {t('fallo.recargar')}
          </button>
        </EmptyState>
      </main>
    );
  }
}
