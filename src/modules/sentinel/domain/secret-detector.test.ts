import { describe, expect, it } from 'vitest';
import { SecretDetector, validateCustomPattern } from './secret-detector';

// Valores sintéticos con forma de secreto; ninguno es real. Se construyen por partes para que los escáneres del
// repositorio (secrets:check y Gitleaks) no los confundan con secretos reales.
const pgUrl = (user: string, pw: string, rest: string) =>
  ['postgresql://', user, ':', pw, '@', rest].join('');
const SYNTH = {
  github: `ghp_${'A1b2C3d4E5'.repeat(4)}`,
  aws: ['AKIA', 'ABCDEFGHIJKLMNOP'].join(''),
  sk: `sk-${'x'.repeat(32)}`,
  jwt: ['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0', 'c2lnbmF0dXJhLWRlLXBydWViYQ'].join('.'),
};

describe('SecretDetector', () => {
  const d = new SecretDetector();

  it('[RF-SENTINEL-022] redacta formatos conocidos de tokens y claves', () => {
    for (const s of Object.values(SYNTH)) {
      const r = d.redact(`antes ${s} después`);
      expect(r.text).not.toContain(s);
      expect(r.text).toContain('[REDACTADO:');
      expect(r.findings.length).toBeGreaterThan(0);
    }
  });

  it('[RF-SENTINEL-022] redacta pares clave=valor, cabeceras Bearer y cadenas de conexión', () => {
    const cases = [
      'password=supersecreta123',
      ['"api_key', '": "', 'valor-de-prueba-123"'].join(''),
      'PGPASSWORD=otra-clave-sintetica',
      'Authorization: Bearer abcdefghijklmnopqrstuvwxyz012345',
      pgUrl('nous_dev_runtime', 'claveSintetica99', '127.0.0.1:5432/nous_dev'),
    ];
    for (const c of cases) {
      const r = d.redact(c);
      expect(r.text).toContain('[REDACTADO:');
    }
    expect(d.redact(pgUrl('u', 'claveSintetica99', 'h/db')).text).not.toContain('claveSintetica99');
    expect(d.redact(pgUrl('u', 'claveSintetica99', 'h/db')).text).toContain('postgresql://u:');
  });

  it('[RF-SENTINEL-022] redacta la clave privada completa', () => {
    const pem = [
      '-----BEGIN',
      ' PRIVATE KEY-----\nMIIBVgIBADANBgkqhkiG9w0BAQEFAASCAUAwggE8AgEAAkEA\n-----END',
      ' PRIVATE KEY-----',
    ].join('');
    expect(d.redact(`x ${pem} y`).text).toBe('x [REDACTADO:clave_privada] y');
  });

  it('[RF-SENTINEL-022] no altera texto sin secretos', () => {
    const text = 'Registro de la ejecución 42: 3 pasos completados; ruta C:\\proyectos\\demo';
    expect(d.redact(text)).toEqual({ text, findings: [] });
  });

  it('[RF-SENTINEL-001] redacta valores conocidos registrados por la bóveda, en cualquier posición', () => {
    const det = new SecretDetector();
    const secret = 'Zq9-valor-aleatorio-sin-forma';
    det.registerKnownSecret(secret);
    const r = det.redact(`a${secret}b ${secret}`);
    expect(r.text).toBe('a[REDACTADO:valor_conocido]b [REDACTADO:valor_conocido]');
    expect(det.containsKnownSecret(`x${secret}`)).toBe(true);
    det.forgetKnownSecret(secret);
    expect(det.containsKnownSecret(secret)).toBe(false);
  });

  it('[RF-SENTINEL-022] ignora valores conocidos demasiado cortos para no redactar texto común', () => {
    const det = new SecretDetector();
    det.registerKnownSecret('abc');
    expect(det.knownSecretCount).toBe(0);
  });

  it('[RF-SENTINEL-015] redacta valores estructurados por nombre de campo y por contenido, sin mutar el original', () => {
    const det = new SecretDetector();
    const input = {
      password: 'x',
      token: 'y',
      nota: `ver ${SYNTH.aws}`,
      lista: [{ secret: 'z' }],
      n: 3,
      vacio: '',
    };
    const out = det.redactValue(input) as Record<string, unknown>;
    expect(out['password']).toBe('[REDACTADO:campo_sensible]');
    expect(out['token']).toBe('[REDACTADO:campo_sensible]');
    expect(String(out['nota'])).not.toContain(SYNTH.aws);
    expect(JSON.stringify(out['lista'])).toContain('campo_sensible');
    expect(out['n']).toBe(3);
    expect(input.password).toBe('x');
  });

  it('[RF-SENTINEL-022] valida los patrones configurables antes de aplicarlos', () => {
    expect(validateCustomPattern('')).toBe('vacio');
    expect(validateCustomPattern('(')).toBe('sintaxis');
    expect(validateCustomPattern('a*')).toBe('coincide_vacio');
    expect(validateCustomPattern('(a+)+')).toBe('cuantificador_anidado');
    expect(validateCustomPattern('x'.repeat(201))).toBe('demasiado_largo');
    expect(validateCustomPattern('INTERNO-[0-9]{6}')).toBeNull();
    expect(() => new SecretDetector([{ id: 'malo', source: '(a+)+' }])).toThrow();
    const det = new SecretDetector([{ id: 'interno', source: 'INTERNO-[0-9]{6}' }]);
    expect(det.redact('código INTERNO-123456').text).toBe('código [REDACTADO:personalizado:interno]');
  });
});
