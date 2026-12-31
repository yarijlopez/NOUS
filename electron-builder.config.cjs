// Empaquetado elegido en PoC-01 (AD-23): electron-builder con fusibles de Electron.
// NOUS_E2E_BUILD=1 solo habilita el fusible de depuración que necesita Playwright en una compilación de pruebas.
const e2e = process.env.NOUS_E2E_BUILD === '1';
const evaluation = process.env.NOUS_EVALUATION_BUILD === '1';
if (evaluation && e2e) throw new Error('No se permite empaquetar una evaluación con depuración E2E.');

module.exports = {
  appId: evaluation ? 'dev.nous.desktop.evaluation' : 'dev.nous.desktop',
  productName: evaluation ? 'NOUS Evaluación sin firma' : 'NOUS',
  executableName: evaluation ? 'NOUS-Evaluacion' : 'NOUS',
  directories: { output: evaluation ? 'dist/evaluation' : e2e ? 'dist/e2e' : 'dist/packages' },
  files: [
    'out/main/**',
    '!out/main/credential-tool.js',
    'out/renderer/**',
    'out/preload/**',
    'db/migrations/**',
    'package.json',
    ...(evaluation
      ? [
          '!node_modules/node-pty/prebuilds/!(win32-x64)/**',
          '!node_modules/node-pty/**/*.pdb',
          '!node_modules/**/*.map',
          '!node_modules/node-pty/lib/**/*.test.js',
          '!node_modules/node-pty/src/**',
        ]
      : []),
  ],
  asarUnpack: ['node_modules/node-pty/**'],
  asar: true,
  npmRebuild: false,
  win: evaluation ? { target: ['nsis'], signExecutable: false } : { target: ['dir'] },
  ...(evaluation
    ? {
        publish: null,
        allowMissingDependencies: false,
        extraMetadata: { name: 'nous-evaluacion' },
        nsis: {
          artifactName: 'NOUS-Evaluacion-${version}-${arch}-sin-firma.${ext}',
          oneClick: false,
          perMachine: false,
          allowElevation: false,
          runAfterFinish: false,
          deleteAppDataOnUninstall: false,
          createDesktopShortcut: false,
          packElevateHelper: false,
          differentialPackage: false,
          useZip: true,
        },
      }
    : {}),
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
