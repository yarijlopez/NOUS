// Esquema de Drizzle de M0 (DOMAIN_MODEL §11.4 y §11.8): solo las tablas de la entrega en el esquema `nous`.
// `nous_meta.environment` la crea el aprovisionamiento (ARCHITECTURE §16.4) y `schema_migrations` el MigrationRunner;
// ninguna de las dos se genera con Drizzle Kit. Las columnas "desde M1" o con FK hacia tablas posteriores
// (`runs.plan_approval_id`, `runs.result_output_id`, `runs.result_approval_id`, `tasks.profile_version_id`)
// se añaden en su entrega con el patrón de expansión y contracción (ARCHITECTURE §16.5).
export * from './memoria';
export * from './ejecuciones';
