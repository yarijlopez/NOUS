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

  // Conjunto de prueba del criterio 2. Tasas: se escapan 0 de 272 credenciales (84 sueltas y 188 combinadas) y hay
  // 0 falsas alarmas en 120 textos. Fuera del conjunto no se detectan, entre otras:
  // - `-pclave`, `--password clave`, `<password>clave</password>` ni `PASSWORD 'clave'` en SQL;
  // - tokens de menos de 8 caracteres, o de menos de 16 sin cifras;
  // - algunas frases de paso de tres palabras o más, `$palabra` y lo que empieza por `~` o `=` tras un igual;
  // - sin cifras: `a.b`, el argumento de una llamada o una palabra suelta con más texto detrás.
  it('[RF-SENTINEL-022] redacta credenciales con prefijo, en archivos de configuración y en código', () => {
    const word = 'super' + 'secreta';
    const mixed = 'Inv' + 'ierno24!';
    const key = 'Xk9v' + 'Q2mTz7LpR4wB';
    const samples: [string, string][] = [
      [`DB_PASSWORD=${word}`, word],
      [`DB_PASSWORD=${mixed}`, mixed],
      [`DB_PASSWORD=ab,cd;${mixed}&x`, mixed],
      [`DB_PASSWORD='con espacio ${mixed}'`, mixed],
      [`DB_PASSWORD="${word}" # local`, word],
      [`APP_SECRET=${key}`, key],
      [`JWT_SECRET=${word}`, word],
      [`OPENAI_API_KEY=${key}`, key],
      [`AWS_SECRET_ACCESS_KEY=/b${key}/9+a=`, key],
      [`export GITHUB_TOKEN=${key}`, key],
      [`PGPASSWORD=${word} psql`, word],
      [`PASSWORD=$2y$10$${key}`, key],
      [`docker run -e DB_PASSWORD=${word} img`, word],
      [`$env:DB_PASSWORD="${word}"`, word],
      [`{"command":"DB_PASSWORD=${word} npm start"}`, word],
      [`  MYSQL_ROOT_PASSWORD: ${word}\n  PUERTO: 1`, word],
      [`  POSTGRES_PASSWORD: "${word}"`, word],
      [`  username: app\n  password: ${word}\n  host: db`, word],
      [`[client]\npassword = ${word}\n`, word],
      [`password: ${mixed}`, mixed],
      [`password:${mixed}`, mixed],
      ['password: hunter22', 'hunter22'],
      [`pwd: ${mixed}`, mixed],
      [`  api_key: ${key}`, key],
      [`spring.datasource.password=${word}`, word],
      [`spring.datasource.password = ${mixed}`, mixed],
      ['password=123456', '123456'],
      ['"pwd": 12345678', '12345678'],
      [`{ "password": "${word}" }`, word],
      [`{"clientSecret":"${key}"}`, key],
      [`"secret": "${key}"`, key],
      [`const dbPassword = '${word}';`, word],
      [`const password: string = '${word}';`, word],
      [`password =\n  '${word}'`, word],
      [`let password = \`${word}\`;`, word],
      [`{ password: '${word}', user: 'a' }`, word],
      [`const apiKey = "${key}";`, key],
      [`token="${key}"`, key],
      [`'password' => '${word}',`, word],
      [`:password => "${word}"`, word],
      [`$config['password'] = '${word}';`, word],
      [`$password = '${word}';`, word],
      [`DB_PASSWORD = '${word}'`, word],
      [`os.environ["API_TOKEN"] = "${key}"`, key],
      [`SECRET_KEY = 'django-insecure-${key}'`, key],
      [`private_key = "${key}${key}"`, key],
      [`login(user, password="${word}")`, word],
      [`psql "host=localhost password=${word} dbname=x"`, word],
      [`Server=db;User=sa;Password=${word};Database=y`, word],
      [`https://api.example.test/?token=${key}&x=1`, key],
      [`access_token=${key}`, key],
      [`mysql --password=${word} -u root`, word],
      [`//registry.npmjs.org/:_authToken=${key}`, key],
      [`X-Api-Key: ${key}`, key],
      [`Authorization: Basic ${key}==`, key],
      [`curl -H "Authorization: Bearer ${key}"`, key],
      [['postgres:', `//u:${word}@h/db`].join(''), word],
      [`password=[REDACTADO:clave_valor]${word}`, word],
      ['+password=señuelo local', 'señuelo'],
      [['sk', 'live', key + key].join('_'), key],
      [['glpat', key + key].join('-'), key],
      [['sk', key + key].join('-'), key],
      [`DB_PASSWORD=Clave(${key})x`, key],
      [`DB_PASSWORD=ab<${mixed}`, mixed],
      [`DB_PASSWORD=(${mixed}`, mixed],
      [`password = Super_${word}`, word],
      [`password: ${word};`, word],
      ['password=secreto1', 'secreto1'],
      ['pin_password: 4821', '4821'],
      [`El password: ${word}`, word],
      [`Entra con usuario demo y password: ${word}.`, word],
      [`Acceso de pruebas (usuario demo, password: ${word})`, word],
      [`Usuario:\nadmin\npassword:\n  ${mixed}\n`, mixed],
      [`API token:\n${key}`, key],
      [`password: Optional[str] = "${word}"`, word],
      [`password: Ref<string> = '${word}'`, word],
      [`const password = process.env.DB_PASS || '${word}';`, word],
      [`const secret = process.env['X'] ?? "${word}";`, word],
      [`password = os.getenv("DB_PASS", "${word}")`, word],
      [`'password' => env('DB_PASSWORD', '${word}'),`, word],
      [`TOKEN=${'4821'.repeat(2)}`, '4821'],
      [`El token: ${key}${key}= caduca mañana`, key],
      [`password: ${key}= # producción`, key],
      [`password: ${'Inv1' + 'erno=24'}`, 'Inv1erno'],
    ];
    expect(samples).toHaveLength(84);
    expect(samples.filter(([text, secret]) => d.redact(text).text.includes(secret))).toEqual([]);
  });

  it('[RF-SENTINEL-022] redacta contraseñas y tokens en cualquier formato habitual', () => {
    const formats: ((name: string, value: string) => string)[] = [
      (name, value) => `APP_${name.toUpperCase()}=${value}`,
      (name, value) => `[client]\n${name}=${value}\nport=1`,
      (name, value) => `${name} = ${value}\nport = 1`,
      (name, value) => `db:\n  ${name}: ${value}\n  host: x`,
      (name, value) => `{"user": "a", "${name}": "${value}"}`,
      (name, value) => `{ user: 'a', ${name}: '${value}', x }`,
      (name, value) => `conexión host=db, user=app, ${name}=${value}, port=5432`,
      (name, value) => `User{name=admin, ${name}=${value}}`,
      (name, value) => `Server=db;User=sa;${name}=${value};Database=y`,
      (name, value) => `https://api.example.test/?${name}=${value}&x=1`,
      (name, value) => `orden --${name}=${value} -u root`,
      (name, value) => `El ${name}: ${value}`,
    ];
    const random = 'Ab12Cd34' + 'Ef56Gh78';
    const withDigits = ['Inv1' + 'erno24', 'hunter' + '22', 'Mi.Inv1' + 'erno', 'mi_clave' + '-9', random];
    const words = ['super' + 'secreta', 'Super' + 'secreta', 'nous_dev' + '_local'];
    const passwords = [...withDigits, ...words, '48' + '2156'];
    const tokens = [
      random,
      ['hvs', random].join('.'),
      ['SG', random, random].join('.'),
      `${random}-${random}`,
      `${random}${random}=`,
    ];
    // Aquí una palabra sin cifras es ambigua: `conectar(password=clave)`, «password: obligatoria para entrar».
    const ambiguous: typeof formats = [
      (name, value) => `DbConfig(url=x, ${name}=${value})`,
      (name, value) => `El ${name}: ${value} caduca mañana`,
    ];
    const samples = [
      ...passwords.flatMap((value) => formats.map((format) => [format('password', value), value] as const)),
      ...withDigits.flatMap((value) =>
        ambiguous.map((format) => [format('password', value), value] as const),
      ),
      ...tokens.flatMap((value) =>
        [...formats, ...ambiguous].map((format) => [format('token', value), value] as const),
      ),
    ];
    expect(samples).toHaveLength(188);
    expect(samples.filter(([text, secret]) => d.redact(text).text.includes(secret))).toEqual([]);
    // Lo que ya se ha redactado no vuelve a señalarse: impediría enviarlo.
    expect(samples.filter(([text]) => d.redact(d.redact(text).text).findings.length > 0)).toEqual([]);
  });

  it('[RF-SENTINEL-022] un texto preparado no detiene NOUS', () => {
    const size = 128_000;
    const slow: string[] = [];
    for (const start of [
      'password=',
      'password: ',
      'password:\n',
      'DB_PASSWORD=',
      '"password": "',
      'token: a<',
    ])
      for (const text of ['.', ')', '(', '1', 'a.', '1a', '${a', ' + ', 'password=', 'password ', 'ab://c:'])
        for (const end of ['x', ':x', '!"']) {
          const started = performance.now();
          d.redact(start + text.repeat(size / text.length) + end);
          // Tardan milésimas. Un patrón que retrocede demasiado los convierte en segundos.
          if (performance.now() - started > 1_000) slow.push(`${start}${text}…${end}`);
        }
    expect(slow).toEqual([]);
  });

  it('[RF-SENTINEL-022] no confunde con secretos el código y los textos corrientes', () => {
    const samples = [
      'password: string',
      'password?: string',
      'token: string | null',
      'password: String!',
      'readonly token: string;',
      'private readonly secret: Uint8Array;',
      'token: Token;',
      'type Secret = Secret$1;',
      'password: z.string().min(8)',
      'const token = await getToken();',
      'const token = response.token;',
      'const isToken = !!node.token;',
      'this.token=-1,',
      'var token = cond ? a : b;',
      'const TOKEN = /^[a-z]+$/u;',
      'if (token === expected) return;',
      'if (password !== confirm)',
      'token == null',
      'token => token.id',
      'function login(user: string, password: string) {}',
      'const { password, ...rest } = user;',
      '{ user: usuario, password: clave }',
      '{\n  user: usuario,\n  password: clave\n}',
      'const secret = process.env.JWT_SECRET;',
      "secret: env('APP_SECRET')",
      "case 'password': return 'text';",
      'secret ? "sí" : "no"',
      'login(user=user, password=password)',
      'login(\n    password=password,\n    token=token\n)',
      'password = getpass.getpass()',
      'password = forms.CharField(widget=forms.PasswordInput)',
      "'password' => Hash::make($request->password),",
      "'password' => 'required|string|min:8|confirmed'",
      "'password' => 'hashed'",
      "$table->string('password');",
      '$password = $request->password;',
      'ALTER TABLE users ADD password varchar(255);',
      'DB_PASSWORD=',
      'DB_PASSWORD=\nDB_HOST=x',
      'DB_PASSWORD=${DB_PASSWORD}',
      'DB_PASSWORD=$PASS',
      'PGPASSWORD=$(cat archivo)',
      'REDIS_PASSWORD=null',
      'PWD=/c/proyectos/demo',
      'pwd: C:\\proyectos\\demo',
      'token: ${{ secrets.GITHUB_TOKEN }}',
      'password: |',
      '--password',
      '<input type="password" name="password" placeholder="Contraseña">',
      'password={password}',
      '<Campo token={token} />',
      'Authorization: `Bearer ${token}`',
      "Authorization: 'Bearer ' + token",
      '"Authorization": f"Bearer {token}"',
      'Authorization: Bearer $TOKEN',
      ['postgres:', '//${user}:${pass}@${host}/db'].join(''),
      'http://localhost:3000/@vite/client',
      'logger.debug("token=%r", token)',
      "redact('token: ' + valor + '.')",
      'secret: `${nombre}-secret`',
      'secret:\n  name: app',
      'maxTokens: 16000',
      'token_count = 1200',
      'passwordField = form.password',
      'password: "***"',
      '"password": "[REDACTADO:campo_sensible]"',
      "'password' => 'La contraseña no es correcta.'",
      "token: 'Token no válido o caducado.'",
      'API token: pagos',
      'Gestor de token: pruebas',
      'El token: qué es y para qué sirve',
      'token: 2 por persona',
      'Cambia tu contraseña con passwd: abre la consola',
      '{"title":"Gestor de token:","context":"pagos"}',
      '{"body":"uso de token:","alternatives":"ninguna"}',
      '{"body":"cambiar password:", "alternatives":""}',
      'PASSWORD=$1',
      'DB_PASSWORD="$(cat /run/secrets/db)"',
      'TOKEN=$(vault read -field=token x)',
      'PASSWORD=$env:DB_PASSWORD',
      'DB_PASSWORD=<tu clave>',
      'API_KEY=os.getenv("API_KEY")',
      'TOKEN=process.env.NPM_TOKEN',
      'MAX_TOKEN=4096',
      'password: "{{ vault_password }}"',
      'password: !vault |',
      'password = var.clave',
      'self.password = clave',
      'this.password = clave;',
      'password: this.#clave,',
      'const token = this.#deps.crypto.randomToken();',
      'password: form.password ?? null',
      'password:e.password||""',
      'token: AccessToken|undefined',
      'password: SecretStr',
      'password: KDFInput,',
      'secret: Buffer',
      '(password: Clave)',
      'password: Optional[str] = None',
      'password: str = Field(min_length=8)',
      'def login(user: str, password: str | None = None) -> bool:',
      'connect(host=cfg.db2.host, password=cfg.db2.password)',
      'conectar(usuario=usuario, password=clave)',
      '{ password: password1, confirm: password2 }',
      'var ArrowToken$1 = Token$1;',
      'token: sha256',
      'token = tokens[0].value',
      'token: req.headers.authorization?.split(" ")[1],',
      'password: bcrypt.hashSync("x", 10),',
      "password: z.string().min(8, 'Mínimo 8')",
      "password: t('login.password', 'Clave')",
      "'password' => env('DB_PASSWORD', ''),",
      "secret: process.env.SECRET ?? ''",
      "'password' => 'contraseña',",
      "password: 'Nueva contraseña',",
      "autocomplete: 'on', password: 'current-password'",
      'password: obligatoria',
      'Presupuesto de token: 1.200.000',
      'Notas sobre el token:\nRevisar mañana',
      'password:\n  required: true',
    ];
    expect(samples).toHaveLength(120);
    expect(samples.filter((text) => d.redact(text).findings.length > 0)).toEqual([]);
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
      lista: [{ secret: 'z', dbPassword: 'w' }],
      n: 3,
      vacio: '',
    };
    const out = det.redactValue(input) as Record<string, unknown>;
    expect(out['password']).toBe('[REDACTADO:campo_sensible]');
    expect(out['token']).toBe('[REDACTADO:campo_sensible]');
    expect(String(out['nota'])).not.toContain(SYNTH.aws);
    expect(out['lista']).toEqual([
      { secret: '[REDACTADO:campo_sensible]', dbPassword: '[REDACTADO:campo_sensible]' },
    ]);
    expect(out['n']).toBe(3);
    expect(input.password).toBe('x');
  });

  it('[RF-SENTINEL-022] [RF-MEMORY-013] revisa por separado cada texto de un contenido estructurado', () => {
    const word = 'super' + 'secreta';
    const note = (body: string) => ({ title: 'Gestor de token:', body, context: 'pagos', alternatives: '' });
    expect(d.containsSecret([note('cambiar password:'), 'password =', '"otro campo"'])).toBe(false);
    expect(d.containsSecret([note('password:\nsegunda línea')])).toBe(false);
    expect(d.containsSecret({ password: '[REDACTADO:campo_sensible]', token: null, n: 3 })).toBe(false);
    expect(d.containsSecret([note('correcta'), note('usa DB_PASSWORD=' + word)])).toBe(true);
    expect(d.containsSecret({ datos: [{ dbPassword: word }] })).toBe(true);
    expect(d.containsSecret({ password: 4821 })).toBe(true);
    expect(d.containsSecret({ password: [word] })).toBe(true);
    expect(d.containsSecret({ password: { valor: { actual: word } } })).toBe(true);
    expect(d.containsSecret({ token: 1200, secret: [], password: { activo: true } })).toBe(false);
    expect(d.containsSecret('password=' + word)).toBe(true);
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
