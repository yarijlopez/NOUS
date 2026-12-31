import { Glyph } from './Glyph';
import { Rotulo } from './Rotulo';
import { Emblema } from './Emblema';

export function displayPath(path: string) {
  if (path.length <= 30) return path;
  const parts = path.split(/[\\/]/);
  return parts.length > 2 ? [parts[0], '…', parts.at(-1)].join('\\') : path;
}
type Insert = (command: string) => void;
interface SessionInfo {
  shell: string;
  root: string;
  branch: string;
  skills: string[];
  version: string;
  insertar: Insert;
}
function Resumen({ shell, insertar, root, branch, skills, version }: SessionInfo) {
  const list = [
    ['Git', 'status', 'diff --stat', 'branch'],
    ['npm', 'test', 'run typecheck'],
    [
      shell === 'Git Bash' ? 'Bash' : shell === 'CMD' ? 'CMD' : 'PowerShell',
      shell === 'CMD' ? 'cd' : 'pwd',
      shell === 'Git Bash' ? 'ls' : 'dir',
      shell === 'CMD' ? 'cls' : 'clear',
    ],
  ];
  return (
    <fieldset className="resumen">
      <legend>
        NOUS Studio <span>v{version}</span>
      </legend>
      <div className="sesion-grid">
        <div className="sesion-meta">
          <Emblema />
          <strong>{shell}</strong>
          <span className="root-path" title={root}>
            {displayPath(root)}
          </span>
          <span className="rama">
            <Glyph name="git" size={13} />
            {branch}
          </span>
        </div>
        <div className="sesion-recursos">
          <div>
            <h3>Agentes de NOUS</h3>
            <div
              className="agentes-lista"
              title="Consulta la conexión de Codex y Claude Code en el asistente. METIS está en evaluación."
            >
              <span>
                <Glyph name="codex" size={15} />
                Codex
              </span>
              <span>
                <Glyph name="claude" size={15} />
                Claude Code
              </span>
              <span>
                <svg
                  aria-hidden="true"
                  width="14"
                  height="14"
                  viewBox="0 0 14 14"
                  fill="none"
                  stroke="currentColor"
                >
                  <path d="m7 1 6 6-6 6-6-6Z M7 1v12M1 7h12" />
                </svg>
                METIS · en evaluación
              </span>
            </div>
          </div>
          <div className="listas">
            <h3>Herramientas</h3>
            {list.map(([tool, ...cmds], i) => (
              <div key={tool} className="linea-comandos">
                <span>{tool}</span>
                <div>
                  {cmds.map((c, j) => {
                    const comando = (i === 0 ? 'git ' : i === 1 ? 'npm ' : '') + c;
                    return (
                      <span key={c}>
                        {j > 0 && <i>·</i>}
                        <button title={'Insertar ' + comando} onClick={() => insertar(comando)}>
                          {c}
                        </button>
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div>
            <h3>Skills del proyecto</h3>
            <div className="listado-skills">
              {skills.length ? (
                skills.slice(0, 4).map((s) => (
                  <span key={s} title={s}>
                    {s}
                  </span>
                ))
              ) : (
                <span>Sin Skills locales</span>
              )}
            </div>
            <button className="todas-skills" onClick={() => insertar('/skills')}>
              Ver todas ({skills.length}) con /skills <Glyph name="right" size={13} />
            </button>
          </div>
        </div>
      </div>
    </fieldset>
  );
}
export function Inicio({ compacta, modulo, ...info }: SessionInfo & { compacta: boolean; modulo: boolean }) {
  return (
    <div className={'saludo' + (compacta ? ' compacta' : ' nueva')}>
      <Rotulo />
      {modulo && !compacta && <Resumen {...info} />}
      {!compacta && (
        <div className="bienvenida">
          <strong>Hola.</strong> Escribe <button onClick={() => info.insertar('/ayuda')}>/ayuda</button> para
          ver los comandos.
        </div>
      )}
    </div>
  );
}
export function Atajos({ insertar }: { insertar: Insert }) {
  return (
    <div className="atajos" aria-label="Sugerencias de comandos">
      {['git status', 'git diff --stat', '/skills'].map((c) => (
        <button type="button" key={c} title={'Insertar ' + c + ' sin ejecutar'} onClick={() => insertar(c)}>
          <Glyph name="insertar" size={12} />
          {c}
        </button>
      ))}
    </div>
  );
}
export function Nucleo({ size = 21 }) {
  return (
    <svg
      className="nucleo"
      viewBox="0 0 28 28"
      aria-hidden="true"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    >
      <path d="M14 2 25 8v12l-11 6-11-6V8z M3 8l11 6 11-6M14 14v12M8.5 5 19 11" opacity=".86" />
      <circle cx="14" cy="14" r="2.6" fill="currentColor" stroke="var(--color-bg)" strokeWidth="1" />
      <circle cx="14" cy="2.8" r="2.2" fill="var(--color-agent-metis)" stroke="none" />
      <circle cx="3" cy="20" r="2.2" fill="var(--color-agent-codex)" stroke="none" />
      <circle cx="25" cy="20" r="2.2" fill="var(--color-agent-claude)" stroke="none" />
    </svg>
  );
}
