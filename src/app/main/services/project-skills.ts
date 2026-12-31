// Inventario de nombres, sin abrir el contenido ni ejecutar instrucciones del proyecto.
import { lstat, opendir } from 'node:fs/promises';
import { join } from 'node:path';
import { PathGuard, defaultProtectedLocations } from '../../../modules/sentinel/public';

export async function projectSkills(root: string): Promise<string[]> {
  try {
    const guard = new PathGuard(defaultProtectedLocations(process.env));
    const directory = join(root, '.agents', 'skills');
    const canonical = await guard.canonicalDirectory(directory);
    if (!canonical.ok || canonical.value.canonical !== directory) return [];
    const names: string[] = [];
    let count = 0;
    for await (const entry of await opendir(directory)) {
      if (++count > 512 || names.length >= 200) break;
      if (!entry.isDirectory() || entry.isSymbolicLink() || !/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(entry.name))
        continue;
      const stat = await lstat(join(directory, entry.name, 'SKILL.md')).catch(() => null);
      if (stat?.isFile() && !stat.isSymbolicLink()) names.push(entry.name);
    }
    return names.sort();
  } catch {
    return [];
  }
}
