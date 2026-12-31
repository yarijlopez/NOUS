// Configuración (RF-STUDIO-008): apariencia y movimiento persistentes, ritmo de la demostración, políticas en solo
// lectura (sin opción para desactivar la aprobación obligatoria), almacenamiento y diagnóstico reales.
import { ProjectBudget } from './ProjectBudget';
import { useState } from 'react';
import type { Preferences, SystemStatus } from '../../../shared/contracts/ipc/channels';
import { Icon } from '../components/Icon';
import { Panel, Pill, ViewHeader } from '../components/ui';
import { t } from '../i18n/es';
import { actions, useStore } from '../state/store';

function Choice<K extends keyof Preferences>({
  name,
  legend,
  value,
  options,
}: {
  name: K;
  legend: string;
  value: Preferences[K];
  options: ReadonlyArray<{ id: Preferences[K]; label: string }>;
}) {
  return (
    <fieldset className="mt-4 first:mt-0">
      <legend className="mb-2 text-sm text-muted">{legend}</legend>
      <div role="radiogroup" aria-label={legend} className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={String(o.id)}
            className={`flex cursor-pointer items-center gap-2 rounded-control border px-[13px] py-2.5 text-md font-[650] ${
              value === o.id
                ? 'border-accent bg-accent-soft text-accent-ink'
                : 'border-line bg-panel text-muted'
            }`}
          >
            <input
              type="radio"
              name={String(name)}
              value={String(o.id)}
              checked={value === o.id}
              onChange={() => actions.setPref(name, o.id)}
              className="accent-[var(--color-accent)]"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const GB = 1024 ** 3;
const dbText = (s: SystemStatus['database']['state']) => t(`config.bd.${s}`);
const auditText = (s: SystemStatus['audit']['state']) => t(`config.auditoria.${s}`);
const hostText = (s: SystemStatus['agentHost']['state']) => t(`config.host.${s}`);

function Rows({ rows, testId }: { rows: ReadonlyArray<readonly [string, string]>; testId: string }) {
  return (
    <dl className="grid grid-cols-[180px_1fr] gap-y-2 text-sm" data-testid={testId}>
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="font-mono text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function Settings() {
  const projectId = useStore((s) => s.projects?.activeProjectId);
  const prefs = useStore((s) => s.prefs);
  const persisted = useStore((s) => s.prefsPersisted);
  const status = useStore((s) => s.status);
  const info = useStore((s) => s.info);
  return (
    <>
      <ViewHeader icon="settings" eyebrow={t('vista.settings')} title={t('vista.settings')}>
        {t('config.descripcion')}
      </ViewHeader>
      <div className="grid grid-cols-2 gap-5 max-[1030px]:grid-cols-1">
        {projectId && <ProjectBudget key={projectId} projectId={projectId} />}
        <Panel title={t('config.apariencia')}>
          <Choice
            name="tema"
            legend={t('config.tema')}
            value={prefs.tema}
            options={[
              { id: 'sistema', label: t('config.tema.sistema') },
              { id: 'claro', label: t('config.tema.claro') },
              { id: 'oscuro', label: t('config.tema.oscuro') },
            ]}
          />
          <Choice
            name="movimiento"
            legend={t('config.movimiento')}
            value={prefs.movimiento}
            options={[
              { id: 'sistema', label: t('config.movimiento.sistema') },
              { id: 'reducido', label: t('config.movimiento.reducido') },
              { id: 'completo', label: t('config.movimiento.completo') },
            ]}
          />
          <p
            className="mt-4 flex items-center gap-1.5 text-xs text-muted"
            data-testid="prefs-persisted"
            data-persisted={persisted}
          >
            <Icon name={persisted ? 'check' : 'alert'} size={14} />
            {persisted ? t('config.persistidas') : t('config.soloSesion')}
          </p>
        </Panel>

        <Panel title={t('demo.titulo')} actions={<Pill icon="info">{t('estado.simulacion')}</Pill>}>
          <Choice
            name="ritmoSimulacion"
            legend={t('config.ritmo')}
            value={prefs.ritmoSimulacion}
            options={[
              { id: 'demostracion', label: t('config.ritmo.demostracion') },
              { id: 'rapida', label: t('config.ritmo.rapida') },
            ]}
          />
        </Panel>

        <Panel title={t('config.politicas')} actions={<Pill icon="lock">{t('config.soloLectura')}</Pill>}>
          <ul className="flex flex-col gap-2 text-md text-ink" data-testid="policies">
            <li className="flex items-center gap-2">
              <Icon name="shield" size={16} className="text-success" />
              {t('config.politica.aprobacion')}
            </li>
            <li className="flex items-center gap-2">
              <Icon name="shield" size={16} className="text-success" />
              {t('config.politica.dialogo')}
            </li>
          </ul>
          <p className="mt-3 text-xs text-muted">{t('config.politicas.nota')}</p>
        </Panel>

        <Panel title={t('config.almacenamiento')}>
          {status ? (
            <Rows
              testId="storage"
              rows={[
                [t('config.fila.postgres'), dbText(status.database.state)],
                [t('config.fila.detalle'), status.database.detail ?? '—'],
                [
                  t('config.fila.esquema'),
                  status.database.schemaVersion === null ? '—' : String(status.database.schemaVersion),
                ],
                [
                  t('config.fila.espacio'),
                  status.storage.freeBytes === null
                    ? t('config.espacio.desconocido')
                    : t('config.espacio.gb', { n: (status.storage.freeBytes / GB).toFixed(1) }),
                ],
                [
                  t('config.fila.auditoria'),
                  t('config.auditoria.registros', {
                    estado: auditText(status.audit.state),
                    n: status.audit.rows,
                  }),
                ],
                [t('config.fila.procesoAgentes'), hostText(status.agentHost.state)],
                [t('config.fila.sondeo'), t('config.sondeo.segundos', { n: status.pollMs / 1000 })],
              ]}
            />
          ) : (
            <p className="text-md text-muted">{t('cargando')}</p>
          )}
        </Panel>

        <Panel title={t('config.diagnostico')}>
          {info ? (
            <Rows
              testId="diagnostics"
              rows={[
                [t('config.fila.entorno'), info.environment],
                [t('config.fila.version'), info.appVersion],
                [t('config.fila.contrato'), `v${info.contractVersion}`],
                [t('config.fila.electron'), info.versions.electron],
                [t('config.fila.chromium'), info.versions.chrome],
                [t('config.fila.node'), info.versions.node],
                [t('config.fila.plataforma'), info.platform],
              ]}
            />
          ) : (
            <p className="text-md text-muted">{t('cargando')}</p>
          )}
        </Panel>

        <Panel title={t('config.presupuestos')}>
          <p className="text-md text-muted">
            Cada consulta de terminal permite ajustar su presupuesto. Se estiman los tokens antes de cada
            turno. Una llamada en curso puede superar el límite.
          </p>
        </Panel>
        <ManualBackup />
      </div>
    </>
  );
}

function ManualBackup() {
  const [busy, working] = useState(false);
  const [result, message] = useState('');
  async function create() {
    working(true);
    message('');
    try {
      const r = await window.nous.backup.create();
      message(
        !r.ok
          ? r.error.message
          : r.value
            ? 'Copia cifrada guardada · ' + r.value.fileName + ' · ' + r.value.bytes + ' bytes'
            : 'Operación cancelada.',
      );
    } catch {
      message('No se pudo completar la copia.');
    } finally {
      working(false);
    }
  }
  return (
    <Panel title={t('config.copias')}>
      <p className="text-md text-muted">
        Copia local cifrada de la base de NOUS. Requiere la misma cuenta de Windows y el perfil de NOUS. La
        restauración aún no se ha verificado.
      </p>
      <button
        disabled={busy}
        className="mt-3 rounded-control border border-line px-3 py-2 text-md text-accent-ink"
        onClick={() => void create()}
      >
        {busy ? 'Preparando copia…' : 'Crear copia local'}
      </button>
      {result && (
        <p role="status" className="mt-3 text-sm break-all">
          {result}
        </p>
      )}
    </Panel>
  );
}
