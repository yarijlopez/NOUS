// Asignaciones a nombres sensibles: `DB_PASSWORD=…`, `"apiKey": "…"`, `'password' => '…'` (RF-SENTINEL-022).
// En código corriente esos nombres reciben tipos, variables y llamadas. Solo se señala un valor literal.
// Tasas medidas y límites conocidos: secret-detector.test.ts.

const KEYWORDS = '(?:password|passwd|pwd|secret|token|authorization|(?:api|access|private|secret)[_-]?key)';
const SENSITIVE_NAME = new RegExp(KEYWORDS + '$', 'i');
// Una persona puede elegir cualquier palabra como contraseña. Las claves y los tokens los genera un programa.
const CHOSEN_NAME = /(?:password|passwd|pwd|secret)$/i;
const ENV_NAME = /^[A-Z\d_]+$/;

/** ¿El valor de este nombre es una credencial? Admite palabras delante: DB_PASSWORD, dbPassword, x-api-key. */
export const isSensitiveName = (name: string) => SENSITIVE_NAME.test(name);

// Clave, también entre comillas o corchetes; separador, con un tipo opcional (`clave: string = …`), y valor.
const KEY = String.raw`(["'\x60]?)(?<![\w.-])(-{0,2}(?:\w[\w.-]*)?${KEYWORDS})\1\]?`;
const GENERIC = String.raw`(?:\[[^\]\r\n]{0,80}\]|<[^>\r\n]{0,80}>)?`;
// Un texto con cifras pegado al igual no es un tipo: así terminan muchas claves en base64.
const PADDED = String.raw`(?=[\w.]*\d)[\w.]+=`;
const TYPE = String.raw`[^\S\r\n]*[&*]?(?!${PADDED})[A-Za-z_][\w.]*${GENERIC}(?:\s*\|\s*\w+){0,3}[^\S\r\n]*=(?![=>~])`;
// El valor puede ir en la línea siguiente si lleva cifras y no hay nada más en ella.
const NEXT_LINE = String.raw`[^\S\r\n]*\r?\n[^\S\r\n]*(?=[^\s:=]+[^\S\r\n]*(?:[\r\n]|$))(?=[^\s:=\d]*\d)`;
const SEPARATOR = String.raw`([^\S\r\n]*(?:=>|:=|:(?![:=])(?:${TYPE})?|=(?![=~]))(?:\s*(?=["'\x60])|${NEXT_LINE}|[^\S\r\n]*))`;
const QUOTED = ['"', "'", '\\x60'].map((q) => String.raw`${q}(?:[^${q}\\\r\n]|\\.)+${q}`).join('|');
export const ASSIGNMENT = new RegExp(KEY + SEPARATOR + '(' + QUOTED + String.raw`|[^\s,;&"'\x60}\]]+)`, 'gi');
// En un archivo .env el valor ocupa toda la línea, aunque lleve signos que en código lo cortarían.
export const ENV_LINE = new RegExp(
  String.raw`^[+-]?[^\S\r\n]*(?:(?:export|set)[^\S\r\n]+)?()([A-Z\d_]*${KEYWORDS.toUpperCase()})(=)([^\s"'\x60]\S*)`,
  'gm',
);
// El valor de reserva de una variable de entorno: `process.env.CLAVE ?? '…'`, `os.getenv("CLAVE", "…")`.
const ENV_READ = String.raw`(?:process\.env(?:\.\w+|\[[^\]\r\n]{0,80}\])|(?:os\.|os\.environ\.)?(?:getenv|get|env)\([^()\r\n,]{0,80})`;
export const ENV_DEFAULT = new RegExp(
  KEY + SEPARATOR + ENV_READ + String.raw`\s*(?:\|\||\?\?|,)\s*(` + QUOTED + ')',
  'gi',
);

/** Quita las partes que se rellenan al ejecutar: `${clave}`, `{clave}`, `#{clave}`, `$(orden)`, `%s`. */
const withoutTemplates = (value: string) =>
  value.replace(/[$#]?\{[^{}]*(?:\}|$)|\$\([^()]*(?:\)|$)|%[sdrvq]\b/g, '').trim();
const VARIABLE = /^(?:\$(?:[A-Za-z_][\w:]*|\d)|%\w+%|@\w+@|<[^<>]*>|\[REDACTADO:[^\]]+\])$/;
/** Una variable, una plantilla o un marcador nombran el secreto, pero no lo contienen. */
export function isLiteral(value: string): boolean {
  const literal = withoutTemplates(value);
  // En `${base}-sufijo` lo que queda es un adorno, salvo que parezca generado.
  if (/[$#]\{|\$\(/.test(value) && !(literal.length > 7 && /\d/.test(literal))) return false;
  return /[\p{L}\p{N}]/u.test(literal) && !VARIABLE.test(literal);
}

// Tipos, valores nulos y reglas de validación habituales.
const PLAIN_WORD = new RegExp(
  '^(?:' +
    'str(?:ing)?|text|number|int(?:eger)?|bool(?:ean)?|bytes|any|unknown|never|object|symbol|bigint|void|' +
    '(?:array)?buffer|(?:big)?(?:uint|int|float)\\d+(?:clamped)?array|null(?:able)?|nil|none|undefined|' +
    'true|false|yes|no|on|off|[01]|0x[\\da-f]{1,8}|hashed|encrypted|' +
    'required|optional|obligatori[oa]|requerid[oa]|opcional|pendiente' +
    ')(?:\\|[\\w:,|]*)?$',
  'i',
);
// Rótulos: «Contraseña», «Nueva contraseña», `current-password`.
const LABEL = /^(?:(?:\p{L}+ )*(?:contrase[ñn]a|password)(?: \p{L}+)*|(?:current|new)-password)$/iu;
// Mensajes: tres palabras o más, con mayúscula inicial y sin mezclar letras y cifras.
const SENTENCE =
  /^[¿¡«(]*\p{Lu}[\p{L}\p{M}'’-]*[,.;:]?(?:\s+(?:[¿¡«(]*[\p{L}\p{M}'’/-]+[»).,;:?!…]*|\d{1,3}[.,]?)){2,}$/u;

const plausible = (name: string, value: string) =>
  CHOSEN_NAME.test(name) || value.length > 15 || (value.length > 7 && /\d/.test(value));
/** Una contraseña puede ser un número corto. Junto a «token», un número suele ser una cantidad. */
export const isNumericCredential = (name: string, value: string) =>
  CHOSEN_NAME.test(name) ? value.length > 3 : /^\d{8,}$/.test(value);

/** Decide si una coincidencia de ASSIGNMENT, ENV_LINE o ENV_DEFAULT contiene una credencial literal. */
export function isCredential(match: RegExpExecArray): boolean {
  const [whole, quote, name = '', separator = '', raw = ''] = match;
  // El detector resuelve los marcadores ya emitidos y busca datos pegados a ellos.
  if (raw.startsWith('[REDACTADO:')) return true;
  const end = match.index + whole.length;
  const before = match.input.slice(Math.max(0, match.index - 200), match.index);
  const after = match.input.slice(end, end + 80);
  // `token => token.id` es una función. En PHP y Ruby la clave va entre comillas o es un símbolo.
  if (separator.includes('=>') && !quote && !before.endsWith(':')) return false;

  const quoted = /^["'`]/.test(raw);
  // Sin el punto final de la frase ni los paréntesis que cierran una llamada.
  const content = quoted ? raw.slice(1, -1) : raw.replace(/(?<![).:])[).:]+$/, '');
  const value = withoutTemplates(content);
  if (!isLiteral(content) || PLAIN_WORD.test(value.replace(/[!?]$/, ''))) return false;
  // PWD es también la carpeta actual.
  if (/pwd$/i.test(name) && /^(?:~|\.{0,2}|[A-Za-z]:)[\\/]/.test(value)) return false;
  if (!quoted) return isBareCredential(name, separator, raw, content, before, after);
  // `'token: ' + valor + '.'`: estas comillas cierran un texto y abren el siguiente.
  const between = /^\s*[+.]\s.*\s[+.]\s*$/.test(content);
  const text =
    between ||
    (value.length < 100 && LABEL.test(value)) ||
    SENTENCE.test(value) ||
    /^(?:basic|bearer|token)$/i.test(value);
  return !text && plausible(name, value);
}

const FIELD = String.raw`\$?[A-Za-z_][\w$]*[!?]?`;
const NEXT = String.raw`(?:(?:\.|->|::)#?${FIELD})`;
/** Un objeto, una expresión regular, un índice, una llamada o dos operandos: `{`, `lista[0`, `abrir(`, `a||b`. */
const CALL = new RegExp(
  String.raw`^[!&*]*(?:\$?[{(<[]|\/[\^\\([]|${FIELD}${NEXT}*(?:[([<{\x60]|\|[A-Za-z|]|\?\?))`,
);
// Signos que no aparecen así en una llamada y sí en una contraseña: `abc(9Z!kq2`.
const NOT_CODE = /(?<!\.)#|[%^~@]|(?<![\w$])\d+[A-Za-z]|[\w)]![^=.)\]]/;
/** El campo de otro objeto. */
const MEMBER = new RegExp(String.raw`^${FIELD}${NEXT}+$`);
/** `ArrayBuffer`, `SecretStr`: cada palabra empieza por mayúscula. */
const TYPE_NAME = /^(?:\p{Lu}+\p{Ll}{2,}){2,}\p{Lu}*$/u;

/** Paréntesis, corchete o llave que sigue abierto al final del texto. */
function openBracket(text: string): string {
  let closed = 0;
  for (let i = text.length - 1; i >= 0; i--) {
    const c = text.charAt(i);
    if (')]}'.includes(c)) closed++;
    else if ('([{'.includes(c) && closed-- === 0) return c;
  }
  return '';
}

/** Sin comillas: en una configuración o un registro es el dato; en código, un tipo, una variable o una llamada. */
function isBareCredential(
  name: string,
  separator: string,
  raw: string,
  value: string,
  before: string,
  after: string,
): boolean {
  const env = separator === '=' && ENV_NAME.test(name);
  const line = before.slice(before.lastIndexOf('\n') + 1);
  const bracket = openBracket(line);

  const call = CALL.test(value) && !NOT_CODE.test(value);
  // En un archivo .env, los signos forman parte del valor, salvo en `$(orden)`, `<tu clave>` o `leer(algo`.
  const literal = env && !/^[$<]|[()[\]{},]$/.test(raw) && (/^\W/.test(value) || !openBracket(value));
  if (call && !literal) return false;
  // `form.password`, `token2` y `Token$1` nombran otra variable. `password=secreto1`, a solas, no.
  const member = MEMBER.test(value);
  const named = isSensitiveName(value.replace(/(?<![\d_$!?])[\d_$!?]+$/, ''));
  if (named && (member || (!env && (separator !== '=' || bracket || /\s$/.test(before))))) return false;

  if (/^-?[\d.,_-]+$/.test(value)) return isNumericCredential(name, value);
  if (env) return true;
  if (!plausible(name, value) || value.length < 4) return false;
  // En código real, las variables que reciben estos nombres casi nunca llevan cifras.
  if (/\d/.test(value)) return true;
  // `!vault`, `&ancla`, `*alias`.
  if (/^[!&*]/.test(value)) return false;

  const word = /^[\p{L}_$][\p{L}_$-]*$/u.test(value);
  if (!word && !member) return true;
  // Archivos INI, direcciones, opciones y registros, pero no los argumentos de una llamada.
  if (separator === '=') return bracket !== '(' && !/^[^\S\r\n]*,[^\S\r\n]*(?:[\r\n]|$)|^\s*\)/.test(after);
  const lower = /^\p{Ll}/u.test(value);
  if (member || TYPE_NAME.test(value)) return false;
  if (!CHOSEN_NAME.test(name) && (!lower || value.includes('_'))) return false;
  const last = /^[^\S\r\n]*(?:$|#|\r?\n(?!\s*[})\]]))/.test(after);
  if (separator.includes('=')) return !line.trim() && last && !/^(?:self|cls|this)\./.test(name);
  if (bracket) return bracket === '(' && lower && raw.endsWith(')');
  return last || (lower && /^[^\S\r\n]*;/.test(after));
}
