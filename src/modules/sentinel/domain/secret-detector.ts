// Detector único de secretos (RF-SENTINEL-022; SECURITY CT-C-05). Función pura: no hace E/S.
// Se aplica antes de persistir registros, auditoría y evidencias, y antes de exportar o enviar datos.
// Combina patrones de formatos conocidos, patrones configurables validados y valores conocidos
// (credenciales que NOUS ha descifrado y registrado para su redacción exacta).
import {
  ASSIGNMENT,
  ENV_DEFAULT,
  ENV_LINE,
  isCredential,
  isLiteral,
  isNumericCredential,
  isSensitiveName,
} from './secret-assignment';

export interface SecretRule {
  readonly id: string;
  readonly pattern: RegExp;
  /** Grupo cuyo contenido se redacta; 0 = toda la coincidencia. */
  readonly group: number;
  /** Descarta las coincidencias que son código o texto corriente. */
  readonly accept?: (match: RegExpExecArray) => boolean;
}

export interface Finding {
  readonly rule: string;
  readonly start: number;
  readonly end: number;
}

export interface RedactionResult {
  readonly text: string;
  readonly findings: readonly Finding[];
}

/** Patrones de formatos conocidos. El orden importa: los más específicos primero. */
export const BUILTIN_RULES: readonly SecretRule[] = [
  {
    id: 'clave_privada',
    pattern: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
    group: 0,
  },
  { id: 'aws_access_key', pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, group: 0 },
  {
    id: 'github_token',
    pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{36,255}|github_pat_[A-Za-z0-9_]{22,255})\b/g,
    group: 0,
  },
  { id: 'clave_api_sk', pattern: /\b(?:sk-|[rs]k_(?:live|test)_)[A-Za-z0-9_-]{20,}/g, group: 0 },
  { id: 'gitlab_token', pattern: /\bglpat-[A-Za-z0-9_-]{20,}/g, group: 0 },
  { id: 'google_api_key', pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g, group: 0 },
  { id: 'slack_token', pattern: /\bxox[abprs]-[A-Za-z0-9-]{10,}/g, group: 0 },
  {
    id: 'jwt',
    pattern: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g,
    group: 0,
  },
  {
    id: 'cabecera_auth',
    pattern: /\bauthorization["']?\s*[:=]\s*["']?((?:basic|bearer|token)\s+[^\s,"';}]+)/gi,
    group: 1,
    accept: ([, value = '']) => isLiteral(value.replace(/^\w+\s+/, '')),
  },
  { id: 'bearer', pattern: /\b[Bb]earer\s+([A-Za-z0-9._~+/-]{16,}=*)/g, group: 1 },
  {
    id: 'cadena_conexion',
    // Longitudes acotadas: con miles de direcciones seguidas, el tiempo crecía con el cuadrado.
    pattern: /\b[a-z][a-z0-9+.-]{1,20}:\/\/[^:\s/@'"]{1,200}:([^@\s'"]{1,500})@/g,
    group: 1,
    // `http://localhost:3000/@modulo` lleva un puerto y una ruta, no una contraseña.
    accept: ([, value = '']) =>
      value.startsWith('[REDACTADO:') || (isLiteral(value) && !/^\d{1,5}\//.test(value)),
  },
  { id: 'clave_valor', pattern: ENV_LINE, group: 4, accept: isCredential },
  { id: 'clave_valor', pattern: ASSIGNMENT, group: 4, accept: isCredential },
  { id: 'clave_valor', pattern: ENV_DEFAULT, group: 4, accept: isCredential },
];

/** Nombres de campo cuyo valor se redacta siempre en objetos estructurados. */
const isSensitiveKey = (key: string) =>
  isSensitiveName(key) || /^(?:credentials?|cookie|set-cookie)$/i.test(key);

export const MIN_KNOWN_SECRET_LENGTH = 8;
const MAX_CUSTOM_PATTERN_LENGTH = 200;

export type CustomPatternError =
  'vacio' | 'demasiado_largo' | 'sintaxis' | 'coincide_vacio' | 'cuantificador_anidado';

/**
 * Valida un patrón configurable antes de aplicarlo (RF-SENTINEL-022, criterio 3).
 * Se rechazan los patrones que no compilan, los que aceptan la cadena vacía y los que tienen
 * cuantificadores anidados (riesgo de retroceso catastrófico).
 */
export function validateCustomPattern(source: string): CustomPatternError | null {
  if (source.trim().length === 0) return 'vacio';
  if (source.length > MAX_CUSTOM_PATTERN_LENGTH) return 'demasiado_largo';
  if (/\((?:[^()\\]|\\.)*[+*}]\)\s*[+*{]/.test(source)) return 'cuantificador_anidado';
  let re: RegExp;
  try {
    re = new RegExp(source, 'g');
  } catch {
    return 'sintaxis';
  }
  if (re.test('')) return 'coincide_vacio';
  return null;
}

export class SecretDetector {
  readonly #rules: SecretRule[];
  readonly #known = new Set<string>();

  constructor(customPatterns: readonly { id: string; source: string }[] = []) {
    this.#rules = [...BUILTIN_RULES];
    for (const p of customPatterns) {
      const error = validateCustomPattern(p.source);
      if (error) throw new Error(`Patrón de secreto no válido (${p.id}): ${error}`);
      this.#rules.push({ id: `personalizado:${p.id}`, pattern: new RegExp(p.source, 'g'), group: 0 });
    }
  }

  /** Registra un valor secreto concreto para redactarlo siempre que aparezca. */
  registerKnownSecret(value: string): void {
    if (value.length >= MIN_KNOWN_SECRET_LENGTH) this.#known.add(value);
  }

  forgetKnownSecret(value: string): void {
    this.#known.delete(value);
  }

  get knownSecretCount(): number {
    return this.#known.size;
  }

  /** ¿Contiene el texto algún valor secreto conocido? Útil como barrera de salida (IPC, exportaciones). */
  containsKnownSecret(text: string): boolean {
    for (const s of this.#known) if (text.includes(s)) return true;
    return false;
  }

  redact(text: string): RedactionResult {
    const spans: Finding[] = [];
    for (const secret of this.#known) {
      let from = 0;
      for (;;) {
        const at = text.indexOf(secret, from);
        if (at < 0) break;
        spans.push({ rule: 'valor_conocido', start: at, end: at + secret.length });
        from = at + secret.length;
      }
    }
    for (const rule of this.#rules) {
      rule.pattern.lastIndex = 0;
      for (const m of text.matchAll(rule.pattern)) {
        const whole = m[0];
        const part = rule.group === 0 ? whole : m[rule.group];
        if (part === undefined || part.length === 0 || rule.accept?.(m) === false) continue;
        const offset = rule.group === 0 ? 0 : whole.lastIndexOf(part);
        const start = (m.index ?? 0) + offset;

        // La CLI y la vista previa filtran por separado. Un marcador ya emitido no es
        // una segunda credencial. Si lleva datos pegados, redactamos también el sufijo.
        if (rule.id === 'clave_valor' || rule.id === 'cadena_conexion') {
          const end = start + part.length;
          const markerEnd = text[end] === ']' ? end + 1 : end;
          const marker = text.slice(start, markerEnd);
          if (
            marker === '[REDACTADO:valor_conocido]' ||
            BUILTIN_RULES.some((r) => marker === '[REDACTADO:' + r.id + ']')
          ) {
            let tail = markerEnd;
            while (tail < text.length && !/[\s,;&"'}\]@]/.test(text.charAt(tail))) tail++;
            if (tail > markerEnd) spans.push({ rule: rule.id, start, end: tail });
            continue;
          }
        }
        spans.push({ rule: rule.id, start, end: start + part.length });
      }
    }
    if (spans.length === 0) return { text, findings: [] };
    // Une los tramos solapados y sustituye de derecha a izquierda.
    spans.sort((a, b) => a.start - b.start || b.end - a.end);
    const merged: Finding[] = [];
    for (const s of spans) {
      const last = merged.at(-1);
      if (last && s.start <= last.end) {
        if (s.end > last.end) merged[merged.length - 1] = { ...last, end: s.end };
      } else merged.push(s);
    }
    let out = text;
    for (const f of [...merged].reverse()) {
      out = `${out.slice(0, f.start)}[REDACTADO:${f.rule}]${out.slice(f.end)}`;
    }
    return { text: out, findings: merged };
  }

  /** ¿Hay algún secreto en este contenido? Cada texto se comprueba por separado, igual que al guardarlo. */
  containsSecret(content: unknown): boolean {
    const texts: string[] = [];
    const pending: [item: unknown, name: string][] = [[content, '']];
    for (let next = pending.pop(); next; next = pending.pop()) {
      const [item, name] = next;
      // Un nombre sensible alcanza también a los números y a lo que haya en sus listas y objetos.
      if (name && typeof item === 'string' && isLiteral(item)) return true;
      if (name && typeof item === 'number' && isNumericCredential(name, String(item))) return true;
      if (typeof item === 'string') texts.push(item);
      else if (item !== null && typeof item === 'object')
        for (const [key, value] of Object.entries(item)) {
          texts.push(key);
          pending.push([value, isSensitiveKey(key) ? key : name]);
        }
    }
    // El carácter nulo impide que una regla una dos textos distintos.
    return this.redact(texts.join('\n\0\n')).findings.length > 0;
  }

  /** Redacta un valor estructurado (registros, detalles de auditoría) sin mutar el original. */
  redactValue(value: unknown, depth = 0): unknown {
    if (depth > 12) return '[REDACTADO:profundidad]';
    if (typeof value === 'string') return this.redact(value).text;
    if (Array.isArray(value)) return value.map((v) => this.redactValue(v, depth + 1));
    if (value !== null && typeof value === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        out[k] =
          isSensitiveKey(k) && v !== null && v !== undefined && v !== ''
            ? '[REDACTADO:campo_sensible]'
            : this.redactValue(v, depth + 1);
      }
      return out;
    }
    return value;
  }
}
