import { _electron as electron, expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
  linkSync,
  unlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { cleanupAll, closeApp, createTestRun, keepInFront, provisioned, REPO } from './test-env';

test('[RF-PROJ-010] [RF-PROJ-014] coteja con HEAD por consentimiento y descarta la selección al cambiar de commit', async () => {
  test.setTimeout(150000);
  test.skip(!provisioned, 'nous_test no está aprovisionada');
  const run = createTestRun('nous-base-');
  const app = await electron.launch({ args: [REPO], env: run.env() });
  try {
    const root = join(run.root, 'Atlas');
    const hooks = join(run.root, 'sin-hooks');
    mkdirSync(root);
    mkdirSync(hooks);
    const git = (...args: string[]) =>
      execFileSync(
        'git',
        [
          '-c',
          'core.hooksPath=' + hooks,
          '-c',
          'user.name=Prueba',
          '-c',
          'user.email=local@example.invalid',
          ...args,
        ],
        {
          windowsHide: true,
          cwd: root,
          encoding: 'utf8',
          env: {
            SystemRoot: process.env['SystemRoot'],
            PATH: process.env['PATH'],
            GIT_CONFIG_NOSYSTEM: '1',
            GIT_CONFIG_GLOBAL: join(run.root, 'sin-config'),
            GIT_TERMINAL_PROMPT: '0',
          },
        },
      ).trim();
    git('init', '-q', '--template=', '-b', 'prueba');
    mkdirSync(join(root, 'src'));
    const file = join(root, 'src', 'total.ts');
    const before = 'export function total(items: number[]) {\n  return items.reduce((a, b) => a + b);\n}\n';
    writeFileSync(file, before);
    git('add', '--', 'src/total.ts');
    git('commit', '-q', '--no-gpg-sign', '-m', 'Base de prueba');
    const head = git('rev-parse', 'HEAD');
    const blob = git('rev-parse', 'HEAD:src/total.ts');
    const local = before + '// borrador sin confirmar\n';
    writeFileSync(file, local);
    const page = await app.firstWindow();
    await keepInFront(app);
    await page.setViewportSize({ width: 1440, height: 900 });
    await app.evaluate(({ dialog }, dir) => {
      dialog.showOpenDialog = (() =>
        Promise.resolve({ canceled: false, filePaths: [dir] })) as typeof dialog.showOpenDialog;
      let count = 0;
      dialog.showMessageBox = (() =>
        Promise.resolve({
          response: count++ === 0 ? 0 : 1,
          checkboxChecked: false,
        })) as unknown as typeof dialog.showMessageBox;
    }, root);
    await page.locator('[data-view=proyectos]').click();
    await page.getByTestId('register-project').click();
    await expect(page.getByTestId('active-project')).toContainText('Atlas');
    await page.getByRole('button', { name: 'Revisar parche', exact: true }).click();
    const modal = page.getByRole('dialog', { name: 'Revisión de cambios' });
    const text = [
      'diff --git a/src/total.ts b/src/total.ts',
      'index ' + blob.slice(0, 9) + '..ffaaa01 100644',
      '--- a/src/total.ts',
      '+++ b/src/total.ts',
      '@@ -1,3 +1,3 @@',
      ' export function total(items: number[]) {',
      '-  return items.reduce((a, b) => a + b);',
      '+  return items.reduce((a, b) => a + b, 0);',
      ' }',
    ].join('\n');
    const field = modal.getByLabel('Diff unificado');
    await field.fill(text);
    await modal.getByRole('checkbox', { name: 'Comparar con el último commit de Git' }).check();
    const review = modal.getByRole('button', { name: 'Revisar propuesta' });
    await review.click();
    await expect(modal.getByRole('alert')).toContainText('Se canceló');
    await field.fill(text.replace('a + b);', 'a - b);'));
    await review.click();
    await expect(modal.getByRole('alert')).toContainText('No se pudo cotejar');
    await field.fill(text);
    await review.click();
    await expect(modal.getByText('Líneas cotejadas con HEAD · ' + head.slice(0, 12))).toBeVisible();
    await modal.getByRole('button', { name: 'Aceptar bloque 1' }).click();
    const prepare = modal.getByRole('button', { name: 'Preparar selección' });
    await prepare.click();
    await expect(modal.getByLabel('Propuesta seleccionada')).toHaveValue(/a \+ b, 0/);
    expect(git('rev-parse', 'HEAD')).toBe(head);
    expect(readFileSync(file, 'utf8')).toBe(local);
    await modal.evaluate((el) => {
      el.scrollTop = 0;
    });
    const captures = join(REPO, 'out', 'capturas');
    mkdirSync(captures, { recursive: true });
    await page.screenshot({ path: join(captures, 'cotejo-git.png') });
    git('commit', '-q', '--no-gpg-sign', '--allow-empty', '-m', 'Cambio de base');
    await prepare.click();
    await expect(modal.getByRole('alert')).toContainText('referencia caducó o cambió');
    await expect(modal.getByLabel('Propuesta seleccionada')).toHaveCount(0);
    await expect(field).toHaveValue(text);
    expect(readFileSync(file, 'utf8')).toBe(local);

    // La copia local exige una segunda elección y un diálogo que nombra esa lectura.
    const worktree = modal.getByRole('checkbox', { name: 'Verificar también la copia local' });
    await expect(worktree).not.toBeChecked();
    await worktree.check();
    await page.screenshot({ path: join(captures, 'cotejo-local-previa.png') });
    await app.evaluate(({ dialog }) => {
      let n = 0;
      dialog.showMessageBox = ((_parent: unknown, options: { title: string; detail: string }) =>
        Promise.resolve({
          response:
            options?.title.includes('copia local') && options.detail.includes('src/total.ts') && n++ > 0
              ? 1
              : 0,
          checkboxChecked: false,
        })) as unknown as typeof dialog.showMessageBox;
    });
    await review.click();
    await expect(modal.getByRole('alert')).toContainText('Se canceló');
    await review.click();
    const failed = async () => {
      await expect(modal.getByRole('alert')).toContainText('No se pudo cotejar con Git y la copia local');
      await expect(modal.getByLabel('Propuesta seleccionada')).toHaveCount(0);
      await expect(review).toBeEnabled();
    };
    await failed();
    expect(readFileSync(file, 'utf8')).toBe(local);
    const crlf = before.replaceAll('\n', '\r\n');
    writeFileSync(file, crlf);
    const ignored = join(root, 'src', '.gitignore');
    writeFileSync(ignored, 'total.ts\n');
    await review.click();
    await failed();
    writeFileSync(ignored, 'total.ts\n!TOTAL.ts\n');
    await review.click();
    await failed();
    writeFileSync(ignored, 'otro.ts\n');
    const link = join(run.root, 'alias.ts');
    linkSync(file, link);
    await review.click();
    await failed();
    unlinkSync(link);
    // RF-PROJ-008. El disco coincide con HEAD pero el índice contiene trabajo de la usuaria.
    writeFileSync(file, local);
    git('add', '--', 'src/total.ts');
    const staged = git('rev-parse', ':src/total.ts');
    expect(staged).not.toBe(blob);
    writeFileSync(file, crlf);
    await review.click();
    await failed();
    expect(git('rev-parse', ':src/total.ts')).toBe(staged);
    expect(readFileSync(file, 'utf8')).toBe(crlf);
    git('restore', '--staged', '--', 'src/total.ts');
    const merging = join(root, '.git', 'MERGE_HEAD');
    writeFileSync(merging, head + '\n', { flag: 'wx' });
    try {
      await review.click();
      await failed();
    } finally {
      unlinkSync(merging);
    }
    const nextHead = git('rev-parse', 'HEAD');
    await review.click();
    await expect(modal.getByText('Copia local cotejada con HEAD · ' + nextHead.slice(0, 12))).toBeVisible();
    await modal.getByRole('button', { name: 'Aceptar bloque 1' }).click();
    await prepare.click();
    await expect(modal.getByLabel('Propuesta seleccionada')).toHaveValue(/a \+ b, 0/);
    await modal.evaluate((el) => {
      el.scrollTop = 0;
    });
    await page.screenshot({ path: join(captures, 'cotejo-local.png') });
    expect(readFileSync(file, 'utf8')).toBe(crlf);
    // Aunque ambas formas coincidan con Git, la huella local aprobada es de bytes exactos.
    writeFileSync(file, before);
    await prepare.click();
    await expect(modal.getByRole('alert')).toContainText('referencia caducó o cambió');
    await expect(modal.getByLabel('Propuesta seleccionada')).toHaveCount(0);
    await expect(field).toHaveValue(text);
    expect(git('rev-parse', 'HEAD')).toBe(nextHead);
    expect(readFileSync(file, 'utf8')).toBe(before);

    // RF-CORE-012. Dos diálogos nativos independientes para elegir el destino y autorizar la copia.
    const temp = realpathSync.native(tmpdir());
    const destination = mkdtempSync(join(temp, 'nous-salida-'));
    const disposeDestination = () => {
      if (dirname(destination) !== temp || !basename(destination).startsWith('nous-salida-'))
        throw Error('Directorio temporal inesperado.');
      rmSync(destination, { recursive: true, force: true });
    };
    try {
      await review.click();
      await modal.getByRole('button', { name: 'Aceptar bloque 1' }).click();
      await prepare.click();
      const apply = modal.getByRole('button', { name: 'Aplicar a una copia' });
      await expect(apply).toBeEnabled();
      await app.evaluate(({ dialog }, dir) => {
        dialog.showOpenDialog = (() =>
          Promise.resolve({ canceled: false, filePaths: [dir] })) as typeof dialog.showOpenDialog;
        let first = true;
        dialog.showMessageBox = ((_parent: unknown, options: { title: string; detail: string }) => {
          const expected =
            options.title === 'Aplicar selección a una copia' &&
            options.detail.includes(dir) &&
            options.detail.includes('src/total.ts · bloques 1') &&
            options.detail.includes('SHA-256');
          const response = !first && expected ? 1 : 0;
          first = false;
          return Promise.resolve({ response, checkboxChecked: false });
        }) as unknown as typeof dialog.showMessageBox;
      }, destination);
      await apply.click();
      await expect(modal.getByRole('alert')).toContainText('no se confirmó');
      expect(readdirSync(destination)).toEqual([]);
      await apply.click();
      await expect(modal.getByText('Copia verificada', { exact: true })).toBeVisible({ timeout: 20000 });
      const [name] = readdirSync(destination);
      if (!name || !/^NOUS-[0-9a-f-]{36}$/.test(name)) throw Error('Falta la carpeta de salida.');
      const copy = join(destination, name, 'despues-1.txt');
      expect(readFileSync(copy, 'utf8')).toBe(before.replace('a + b);', 'a + b, 0);'));
      expect(readFileSync(join(destination, name, 'antes-1.txt'), 'utf8')).toBe(before);
      await modal.getByText('Archivos y huella del parche').click();
      await page.screenshot({ path: join(captures, 'copia-verificada.png') });
      await modal.getByRole('button', { name: 'Cerrar revisión' }).click();
      writeFileSync(copy, 'Modificación externa');
      await page.getByRole('button', { name: 'Revisar parche', exact: true }).click();
      await modal.getByRole('button', { name: 'Comprobar copia' }).click();
      await expect(modal.getByText('Copia alterada o inaccesible', { exact: true })).toBeVisible();
      await expect(modal.getByText(/Modificados o inaccesibles/)).toContainText('despues-1.txt');
      expect(readFileSync(copy, 'utf8')).toBe('Modificación externa');
      expect(readFileSync(file, 'utf8')).toBe(before);
      expect(git('rev-parse', 'HEAD')).toBe(nextHead);

      // RN-002, RN-027. La primera autorización solo permite el respaldo.
      // El doble de diálogos exige el orden, las rutas y el hash de la selección de este ensayo.
      const digest = (value: string) => createHash('sha256').update(value).digest('hex');
      const expected = before.replace('a + b);', 'a + b, 0);');
      const integrate = async (accept: boolean) => {
        const previous = new Set(readdirSync(destination));
        await app.evaluate(({ dialog }) => {
          dialog.showMessageBox = ((_parent: unknown, options: { title: string; detail: string }) =>
            Promise.resolve({
              response:
                options.title.includes('copia local') && options.detail.includes('src/total.ts') ? 1 : 0,
              checkboxChecked: false,
            })) as unknown as typeof dialog.showMessageBox;
        });
        await field.fill(text);
        await modal.getByRole('checkbox', { name: 'Comparar con el último commit de Git' }).check();
        await worktree.check();
        await review.click();
        await modal.getByRole('button', { name: 'Aceptar bloque 1' }).click();
        await prepare.click();
        const selected = modal.getByLabel('Propuesta seleccionada');
        await expect(selected).toHaveValue(/a \+ b, 0/);
        const diff = digest(await selected.inputValue());
        await app.evaluate(
          ({ dialog }, params) => {
            let saved = false;
            dialog.showMessageBox = ((
              _parent: unknown,
              { title, detail }: { title: string; detail: string },
            ) => {
              if (
                ![
                  params.root,
                  params.destination,
                  params.nextHead,
                  params.diff,
                  'src/total.ts · bloques 1',
                ].every((s) => detail.includes(s))
              )
                throw Error('Datos de autorización inesperados.');
              const copyOnly = !saved && title === 'Guardar respaldo antes de aplicar';
              const applyNow = saved && title === 'Aplicar al proyecto · Escritura local';
              if (
                applyNow &&
                !['seleccion.diff.txt', 'permisos específicos', '.nous-*.tmp'].every((s) =>
                  detail.includes(s),
                )
              )
                throw Error('Faltan las instrucciones de revisión.');
              if (!copyOnly && !applyNow) throw Error('Orden de confirmación inesperado.');
              saved = copyOnly;
              return Promise.resolve({ response: copyOnly || params.accept ? 1 : 0, checkboxChecked: false });
            }) as unknown as typeof dialog.showMessageBox;
          },
          { accept, root: realpathSync.native(root), destination, nextHead, diff },
        );
        await modal.getByRole('button', { name: 'Aplicar al proyecto', exact: true }).click();
        const notice = accept
          ? /Proyecto · Última comprobación · Cambios aplicados/
          : /Conservaste el respaldo/;
        await expect(modal.getByText(notice)).toBeVisible({ timeout: 30000 });
        const created = readdirSync(destination).filter((folder) => !previous.has(folder));
        expect(created).toHaveLength(1);
        const [id] = created;
        if (!id || !/^NOUS-[0-9a-f-]{36}$/.test(id)) throw Error('Falta el respaldo de la selección.');
        const read = (part: string) => readFileSync(join(destination, id, part), 'utf8');
        expect(JSON.parse(read('indice.json'))).toMatchObject({
          id: id.slice(5),
          head: nextHead,
          diff,
          files: [{ path: 'src/total.ts', selected: [1], before: digest(before), after: digest(expected) }],
        });
        expect(digest(read('seleccion.diff.txt'))).toBe(diff);
        expect(read('antes-1.txt')).toBe(before);
        expect(read('despues-1.txt')).toBe(expected);
        expect(digest(readFileSync(file, 'utf8'))).toBe(digest(accept ? expected : before));
        expect(git('rev-parse', 'HEAD')).toBe(nextHead);
        expect(git('rev-parse', ':src/total.ts')).toBe(blob);
        expect(git('diff', '--name-only')).toBe(accept ? 'src/total.ts' : '');
      };
      await integrate(false);
      await integrate(true);
      await page.screenshot({ path: join(captures, 'seleccion-aplicada.png') });

      // RF-PROJ-014. Al reabrir se recupera el registro de Memory. Reconciliar no reaplica.
      await modal.getByRole('button', { name: 'Cerrar revisión' }).click();
      writeFileSync(file, local);
      await page.getByRole('button', { name: 'Revisar parche', exact: true }).click();
      await expect(modal.getByText(/Proyecto · Última comprobación · Cambios aplicados/)).toBeVisible();
      await app.evaluate(({ dialog }) => {
        dialog.showMessageBox = ((_parent: unknown, options: { title: string; detail: string }) =>
          Promise.resolve({
            response:
              options.title === 'Reconciliar selección · Solo lectura' &&
              options.detail.includes('src/total.ts')
                ? 1
                : 0,
            checkboxChecked: false,
          })) as unknown as typeof dialog.showMessageBox;
      });
      await modal.getByRole('button', { name: 'Comprobar copia' }).click();
      await expect(modal.getByText(/Proyecto · Última comprobación · Conflicto/)).toBeVisible();
      expect(readFileSync(file, 'utf8')).toBe(local);
      expect(git('rev-parse', ':src/total.ts')).toBe(blob);
    } finally {
      disposeDestination();
    }
  } finally {
    await cleanupAll([() => closeApp(app), () => run.dispose()]);
  }
});
