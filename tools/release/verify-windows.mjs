// DP-15, AD-23. Inspección estática del paquete local. Nunca ejecuta el instalador ni el producto.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, normalize, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import asar from '@electron/asar';
import { FuseV1Options, getCurrentFuseWire } from '@electron/fuses';
import { NtExecutable, NtExecutableResource } from 'resedit';
import unzipper from 'unzipper';

const root = fileURLToPath(new URL('../../', import.meta.url));
const output = join(root, 'dist/evaluation');
const unpacked = join(output, 'win-unpacked');
const executable = join(unpacked, 'NOUS-Evaluacion.exe');
const archive = join(unpacked, 'resources', 'app.asar');
const sha256 = (data) => createHash('sha256').update(data).digest('hex');

async function digest(stream, limit) {
  const hash = createHash('sha256');
  let size = 0;
  for await (const chunk of stream) {
    size += chunk.length;
    assert(size <= limit, 'El tamaño descomprimido excede el esperado.');
    hash.update(chunk);
  }
  assert.equal(size, limit, 'Contenido truncado.');
  return hash.digest('hex');
}

export function checkFuses(wire) {
  assert.equal(wire.version, '1', 'Versión de fusibles desconocida.');
  const expected = {
    RunAsNode: false,
    EnableCookieEncryption: true,
    EnableNodeOptionsEnvironmentVariable: false,
    EnableNodeCliInspectArguments: false,
    EnableEmbeddedAsarIntegrityValidation: true,
    OnlyLoadAppFromAsar: true,
    GrantFileProtocolExtraPrivileges: false,
  };
  for (const [name, enabled] of Object.entries(expected)) {
    // @electron/fuses devuelve los bytes ASCII de la configuración del ejecutable.
    assert.equal(wire[FuseV1Options[name]], enabled ? 49 : 48, 'Fusible incorrecto: ' + name);
  }
}

export function checkPath(path) {
  assert(
    !path.split('/').some((part) => ['', '.', '..'].includes(part) || /[:\\]/.test(part)),
    'Ruta inválida.',
  );
  const forbidden = [
    /^(?:\.env(?:\..*)?|\.git|secrets|\.secrets|\.pgpass|pgpass\.conf|\.npmrc|\.netrc|\.git-credentials|\.codex|\.claude)$/i,
    /^(?:(?:credentials.*|service-account.*|auth)\.json|id_(?:rsa|ed25519).*|.*\.(?:pfx|p12|pem|key|jks|keystore|token|log|dump|pgdump|backup|nousbackup|pdb))$/i,
    /^(?:credential-tool(?:\..*)?|app-update\.yml|electron-updater|elevate\.exe)$/i,
  ];
  assert(
    !path.split('/').some((part) => forbidden.some((pattern) => pattern.test(part))),
    'Contenido excluido del paquete.',
  );
}

function filesUnder(dir) {
  const paths = new Set();
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    assert(entry.isDirectory() || entry.isFile(), 'Se encontró un enlace o archivo especial.');
    if (entry.isFile()) {
      const path = relative(dir, join(entry.parentPath, entry.name)).replaceAll('\\', '/');
      checkPath(path);
      paths.add(path);
    }
  }
  return paths;
}

function verifyAsar(version) {
  const exe = NtExecutable.from(readFileSync(executable));
  const resource = NtExecutableResource.from(exe).entries.find(
    (entry) => entry.type === 'INTEGRITY' && entry.id === 'ELECTRONASAR',
  );
  assert(resource, 'Falta el recurso de integridad de Electron.');
  const headerHash = sha256(asar.getRawHeader(archive).headerString);
  assert.deepEqual(JSON.parse(Buffer.from(resource.bin).toString()), [
    { file: 'resources\\app.asar', alg: 'SHA256', value: headerHash },
  ]);
  const files = new Set();
  const external = filesUnder(archive + '.unpacked');
  for (const path of asar.listPackage(archive)) {
    const file = path.slice(1).replaceAll('\\', '/');
    checkPath(file);
    const meta = asar.statFile(archive, normalize(file), false);
    if (meta.files) continue;
    assert(!meta.link && meta.integrity?.algorithm === 'SHA256', 'Archivo sin integridad ASAR.');
    if (meta.unpacked) assert(external.delete(file), 'Falta un archivo nativo en app.asar.unpacked.');
    assert.equal(
      sha256(asar.extractFile(archive, normalize(file))),
      meta.integrity.hash,
      'Archivo ASAR alterado.',
    );
    files.add(file);
  }
  assert.equal(external.size, 0, 'Hay archivos sueltos ajenos al ASAR.');
  for (const path of [
    'out/main/index.js',
    'out/main/agent-host.js',
    'out/main/advisor-host.js',
    'out/main/pty-host.js',
    'out/preload/index.js',
    'out/renderer/index.html',
    'db/migrations/meta/_journal.json',
    ...['inter', 'space-grotesk', 'jetbrains-mono'].map(
      (font) => 'out/renderer/licencias/' + font + '-OFL-1.1.txt',
    ),
  ])
    assert(files.has(path), 'Falta ' + path);
  for (const path of [
    'lib/worker/conoutSocketWorker.js',
    'prebuilds/win32-x64/conpty.node',
    'prebuilds/win32-x64/conpty_console_list.node',
    'prebuilds/win32-x64/conpty/conpty.dll',
    'prebuilds/win32-x64/conpty/OpenConsole.exe',
  ]) {
    assert(
      asar.statFile(archive, normalize('node_modules/node-pty/' + path)).unpacked,
      'Falta el soporte ConPTY.',
    );
  }
  const metadata = JSON.parse(asar.extractFile(archive, 'package.json').toString());
  assert.equal(metadata.name, 'nous-evaluacion');
  assert.equal(metadata.version, version);
  const { packages } = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
  for (const [path, pkg] of Object.entries(packages)) {
    if (!path || pkg.dev || pkg.devOptional || pkg.peer || pkg.optional) continue;
    const manifest = path + '/package.json';
    assert(files.has(manifest), 'Falta la dependencia ' + path);
    assert.equal(JSON.parse(asar.extractFile(archive, normalize(manifest)).toString()).version, pkg.version);
  }
  for (const path of filesUnder(join(root, 'db/migrations'))) {
    const file = join('db/migrations', path);
    assert.equal(
      sha256(asar.extractFile(archive, file)),
      sha256(readFileSync(join(root, file))),
      'Migración distinta.',
    );
  }
  const main = asar.extractFile(archive, normalize('out/main/index.js')).toString();
  assert(
    /if\s*\(\w+\.name\s*===\s*["']app["']\)\s*\{\s*\w+\s*=\s*\{[^}]*["']sin_aprovisionar["'][^}]*retry:\s*false\s*\};\s*return;/.test(
      main,
    ),
    'Revisar el bloqueo de nous_app.',
  );
  return files.size;
}

// Se lee el único ZIP de aplicación de NSIS en memoria. Ninguna ruta del instalador se escribe en disco.
async function verifyPayload(installer) {
  const payload = '$PLUGINSDIR\\app-64.zip';
  const options = {
    windowsHide: true,
    maxBuffer: 512 * 1024 * 1024,
    env: { SystemRoot: process.env.SystemRoot, PATH: process.env.PATH },
  };
  const list = execFileSync('7z.exe', ['l', '-slt', '-tNSIS', '-sccUTF-8', installer], options).toString();
  const payloads = list.split(/\r?\n/).filter((line) => /^Path = .*\\app-[^.]+\.(?:zip|7z)$/i.test(line));
  assert.deepEqual(payloads, ['Path = ' + payload]);
  const data = execFileSync('7z.exe', ['x', '-tNSIS', '-so', installer, payload], options);
  const zip = await unzipper.Open.buffer(data);
  const expected = filesUnder(unpacked);
  const count = expected.size;
  for (const entry of zip.files) {
    if (entry.type === 'Directory') continue;
    const file = entry.path.replaceAll('\\', '/');
    checkPath(file);
    assert(expected.delete(file), 'Ruta inesperada o repetida dentro de NSIS.');
    const local = join(unpacked, file);
    const size = statSync(local).size;
    assert.equal(entry.uncompressedSize, size, 'Tamaño incorrecto en NSIS.');
    assert.equal(
      await digest(entry.stream(), size),
      await digest(createReadStream(local), size),
      'Contenido NSIS alterado.',
    );
  }
  assert.equal(expected.size, 0, 'Faltan archivos en el instalador.');
  return count;
}

export async function verifyWindows({ record = false } = {}) {
  assert.equal(process.platform, 'win32', 'Se requiere Windows y 7-Zip.');
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const artifact = 'NOUS-Evaluacion-' + version + '-x64-sin-firma.exe';
  const installer = join(output, artifact);
  const bytes = statSync(installer).size;
  const hash = await digest(createReadStream(installer), bytes);
  const checksum = hash + '  ' + artifact + '\n';
  if (!record)
    assert.equal(
      readFileSync(installer + '.sha256', 'utf8'),
      checksum,
      'El instalador cambió desde la compilación.',
    );
  await getCurrentFuseWire(executable).then(checkFuses);
  const archiveFiles = verifyAsar(version);
  const payloadFiles = await verifyPayload(installer);
  if (record) writeFileSync(installer + '.sha256', checksum);
  console.log('Evaluación local sin firma ni actualizaciones. No apta para distribución.');
  console.log({ artifact, bytes, sha256: hash, archiveFiles, payloadFiles });
}

if (import.meta.main) await verifyWindows();
