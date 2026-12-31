// Empaquetado elegido en PoC-01 (AD-23): electron-builder con fusibles de Electron.
// NOUS_E2E_BUILD=1 solo habilita el fusible de depuración que necesita Playwright en una compilación de pruebas.
const e2e = process.env.NOUS_E2E_BUILD === '1';

module.exports = {
  appId: 'dev.nous.desktop',
  productName: 'NOUS',
  executableName: 'NOUS',
  directories: { output: e2e ? 'dist/e2e' : 'dist/packages' },
  files: [
    'out/main/**',
    '!out/main/credential-tool.js',
    'out/renderer/**',
    'out/preload/**',
    'db/migrations/**',
    'package.json',
  ],
  asarUnpack: ['node_modules/node-pty/**'],
  asar: true,
  npmRebuild: false,
  win: { target: ['dir'] },
  electronFuses: {
    runAsNode: false,
    enableCookieEncryption: true,
    enableNodeOptionsEnvironmentVariable: false,
    enableNodeCliInspectArguments: e2e,
    enableEmbeddedAsarIntegrityValidation: true,
    onlyLoadAppFromAsar: true,
    grantFileProtocolExtraPrivileges: false,
  },
};
