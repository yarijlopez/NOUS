// Drizzle Kit solo genera el SQL de las migraciones desde el esquema TypeScript (ARCHITECTURE §16.5).
// El SQL se revisa y se versiona en db/migrations. Lo aplica el MigrationRunner propio de Memory, que registra
// cada versión en `schema_migrations`; el diario `meta/_journal.json` solo fija el orden de generación.
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/modules/memory/infrastructure/postgres/schema/index.ts',
  out: './db/migrations',
  strict: true,
  verbose: true,
});
