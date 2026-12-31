// Detección de Git de solo lectura con un repositorio real (RF-PROJ-003). No necesita PostgreSQL.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { appendFile, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createGitRunner, GitService } from '../../src/modules/core/public';
import { buildChildEnv, SecretDetector } from '../../src/modules/sentinel/public';

let dir: string;
const git = (...args: string[]) =>
  execFileSync(
    'git',
    [
      '-c',
      'user.name=Prueba',
      '-c',
      'user.email=prueba@example.invalid',
      '-c',
      'commit.gpgsign=false',
      ...args,
    ],
    {
      cwd: dir,
      stdio: 'ignore',
      env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1' },
    },
  );

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'nous-git-'));
  git('init', '-q', '-b', 'principal');
  await writeFile(join(dir, 'a.txt'), 'uno');
  git('add', 'a.txt');
  git('commit', '-q', '-m', 'inicial');
  git('remote', 'add', 'origin', 'https://usuario:token-sintetico-123456@example.invalid/repo.git');
});
afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

const service = () =>
  new GitService(createGitRunner(buildChildEnv({ base: process.env })), new SecretDetector());

describe('GitService', () => {
  it('[RF-PROJ-003] detecta rama, HEAD, remotos sin credenciales y árbol limpio', async () => {
    const info = await service().detect(dir);
    expect(info.kind).toBe('repositorio');
    if (info.kind !== 'repositorio') return;
    expect(info.branch).toBe('principal');
    expect(info.head).toMatch(/^[0-9a-f]{40}$/);
    expect(info.tree).toBe('limpio');
    // Del remoto solo se muestra el host: sin usuario, token ni ruta (información mínima).
    expect(info.remotes).toEqual([{ name: 'origin', location: 'example.invalid' }]);
    expect(JSON.stringify(info)).not.toContain('token-sintetico');
  });

  it('[RF-PROJ-003] cuenta los cambios y no modifica el repositorio (solo lectura, sin bloqueos opcionales)', async () => {
    await writeFile(join(dir, 'b.txt'), 'dos');
    const indexBefore = (await stat(join(dir, '.git', 'index'))).mtimeMs;
    const headBefore = await readFile(join(dir, '.git', 'HEAD'), 'utf8');
    const info = await service().detect(dir);
    expect(info.kind === 'repositorio' && info.tree).toBe('modificado');
    expect(info.kind === 'repositorio' && info.changedFiles).toBe(1);
    expect((await stat(join(dir, '.git', 'index'))).mtimeMs).toBe(indexBefore);
    expect(await readFile(join(dir, '.git', 'HEAD'), 'utf8')).toBe(headBefore);
  });

  it('[RF-PROJ-003] [RF-SENTINEL-022] no ejecuta los filtros que configura el repositorio y redacta la rama', async () => {
    const repo = await mkdtemp(join(tmpdir(), 'nous-git-filtro-'));
    const marker = join(repo, '..', `${repo.split(/[\\/]/).pop() ?? 'x'}-filtro-ejecutado`);
    const g = (...args: string[]) =>
      execFileSync('git', ['-c', 'user.name=Prueba', '-c', 'user.email=prueba@example.invalid', ...args], {
        cwd: repo,
        stdio: 'ignore',
        env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1' },
      });
    try {
      g('init', '-q', '-b', `ghp_${'A1b2C3d4E5'.repeat(4)}`);
      await writeFile(join(repo, '.gitattributes'), '*.txt filter=sonda\n');
      await writeFile(join(repo, 'c.txt'), 'uno\n');
      g('add', '.gitattributes', 'c.txt');
      // Mismo tamaño justo después de escribir el índice: entrada «racy», que obliga a comparar el contenido.
      await writeFile(join(repo, 'c.txt'), 'dos\n');
      const touch = `touch '${marker.replace(/\\/g, '/')}' && cat`;
      g('config', 'filter.sonda.clean', touch);
      g('config', 'filter.sonda.smudge', touch);
      g('config', 'filter.sonda.required', 'true');
      const info = await service().detect(repo);
      expect(existsSync(marker)).toBe(false);
      expect(info.kind === 'repositorio' && info.tree).toBe('modificado');
      // Una rama con forma de token no sale de main tal cual.
      expect(info.kind === 'repositorio' && info.branch).toContain('[REDACTADO:');
      expect(JSON.stringify(info)).not.toContain('A1b2C3d4E5A1b2C3d4E5');
    } finally {
      await rm(marker, { force: true });
      await rm(repo, { recursive: true, force: true });
    }
  });

  // `-c` separa clave y valor en el primer «=», y un separador de línea Unicode es válido en una subsección: ninguno de
  // los dos nombres se puede anular con seguridad, así que el estado no se consulta (revisión GIT-07).
  it.each([
    ['con «=»', 'a=b'],
    ['con separador de línea U+2028', 'a\u2028b'],
  ])(
    '[RF-PROJ-003] [RF-SENTINEL-022] con un filtro que no se puede anular (nombre %s) no consulta el estado',
    async (_label, name) => {
      const repo = await mkdtemp(join(tmpdir(), 'nous-git-filtro-raro-'));
      const marker = join(repo, '..', `${repo.split(/[\\/]/).pop() ?? 'x'}-filtro-ejecutado`);
      const g = (...args: string[]) =>
        execFileSync('git', ['-c', 'user.name=Prueba', '-c', 'user.email=prueba@example.invalid', ...args], {
          cwd: repo,
          stdio: 'ignore',
          env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1' },
        });
      try {
        g('init', '-q', '-b', 'principal');
        await writeFile(join(repo, '.gitattributes'), `*.txt filter=${name}\n`);
        await writeFile(join(repo, 'c.txt'), 'uno\n');
        g('add', '.gitattributes', 'c.txt');
        await writeFile(join(repo, 'c.txt'), 'dos\n');
        const touch = `touch '${marker.replace(/\\/g, '/')}' && cat`;
        g('config', `filter.${name}.clean`, touch);
        g('config', `filter.${name}.required`, 'true');
        const info = await service().detect(repo);
        expect(existsSync(marker)).toBe(false);
        expect(info).toEqual({ kind: 'no_disponible', reason: 'error' });
      } finally {
        await rm(marker, { force: true });
        await rm(repo, { recursive: true, force: true });
      }
    },
  );

  it('[RF-PROJ-003] [RF-SENTINEL-022] con un nombre de filtro que no es UTF-8 válido no consulta el estado', async () => {
    const repo = await mkdtemp(join(tmpdir(), 'nous-git-filtro-bytes-'));
    const marker = join(repo, '..', `${repo.split(/[\\/]/).pop() ?? 'x'}-filtro-ejecutado`);
    const g = (...args: string[]) =>
      execFileSync('git', ['-c', 'user.name=Prueba', '-c', 'user.email=prueba@example.invalid', ...args], {
        cwd: repo,
        stdio: 'ignore',
        env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1' },
      });
    try {
      g('init', '-q', '-b', 'principal');
      // El byte 0xFF no es UTF-8: decodificado, el nombre ya no sería el que Git compara al anularlo.
      const name = Buffer.from([0x61, 0xff, 0x62]);
      await writeFile(
        join(repo, '.gitattributes'),
        Buffer.concat([Buffer.from('*.txt filter='), name, Buffer.from('\n')]),
      );
      await writeFile(join(repo, 'c.txt'), 'uno\n');
      g('add', '.gitattributes', 'c.txt');
      await writeFile(join(repo, 'c.txt'), 'dos\n');
      const touch = `touch '${marker.replace(/\\/g, '/')}' && cat`;
      await appendFile(
        join(repo, '.git', 'config'),
        Buffer.concat([
          Buffer.from('[filter "'),
          name,
          Buffer.from(`"]\n\tclean = ${touch}\n\trequired = true\n`),
        ]),
      );
      const info = await service().detect(repo);
      expect(existsSync(marker)).toBe(false);
      expect(info).toEqual({ kind: 'no_disponible', reason: 'error' });
    } finally {
      await rm(marker, { force: true });
      await rm(repo, { recursive: true, force: true });
    }
  });

  it('[RF-PROJ-003] una carpeta sin repositorio se informa como tal', async () => {
    const plain = await mkdtemp(join(tmpdir(), 'nous-sin-git-'));
    try {
      expect(await service().detect(plain)).toEqual({ kind: 'sin_repositorio' });
    } finally {
      await rm(plain, { recursive: true, force: true });
    }
  });
});
