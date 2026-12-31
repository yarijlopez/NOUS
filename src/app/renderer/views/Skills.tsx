// Skills (RF-STUDIO-006, M3).
import { EmptyState, Panel, Unavailable, ViewHeader } from '../components/ui';
import { t } from '../i18n/es';

export default function Skills() {
  return (
    <>
      <ViewHeader icon="layers" eyebrow={t('vista.skills')} title={t('vista.skills')}>
        {t('skills.descripcion')}
      </ViewHeader>
      <Panel title={t('skills.administradas')} actions={<Unavailable delivery="M3" />}>
        <EmptyState icon="layers" title={t('skills.vacio.titulo')}>
          {t('skills.vacio.texto')}
        </EmptyState>
      </Panel>
    </>
  );
}
