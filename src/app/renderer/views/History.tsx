// Historial (RF-STUDIO-007, M1).
import { EmptyState, Panel, Unavailable, ViewHeader } from '../components/ui';
import { t } from '../i18n/es';

export default function History() {
  return (
    <>
      <ViewHeader icon="clock" eyebrow={t('vista.history')} title={t('vista.history')}>
        {t('historial.descripcion')}
      </ViewHeader>
      <Panel title={t('historial.ejecuciones')} actions={<Unavailable delivery="M1" />}>
        <EmptyState icon="clock" title={t('historial.vacio.titulo')}>
          {t('historial.vacio.texto')}
        </EmptyState>
      </Panel>
    </>
  );
}
