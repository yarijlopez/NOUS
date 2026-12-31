// Tipos y fragmentos comunes del esquema de M0 (DOMAIN_MODEL §2.3 y §11.1).
import { sql } from 'drizzle-orm';
import { customType, timestamp } from 'drizzle-orm/pg-core';

/** Dominio `sha256`: texto hexadecimal en minúsculas de 64 caracteres (DOMAIN_MODEL §2.3). */
export const sha256 = customType<{ data: string }>({ dataType: () => 'sha256' });

export const tstz = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

export const RUN_STATES_SQL = sql.raw(
  "'borrador','en_cola','preparando_contexto','en_ejecucion','esperando_aprobacion','aplicando_cambios','cancelando','interrumpida','completada','rechazada','cancelada','fallida'",
);
export const MODES_SQL = sql.raw("'automatico','manual','comparar','fusion','revision_cruzada','consejo'");
