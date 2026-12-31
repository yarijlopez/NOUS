// Identificadores (DOMAIN_MODEL §11.1, DM-07). El generador se inyecta para que las pruebas sean deterministas.

export interface IdGenerator {
  newId(): string;
}

/** UUID en minúsculas (forma de `crypto.randomUUID()`). */
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const isUuid = (value: string): boolean => UUID_PATTERN.test(value);

/** Reloj inyectable (ARCHITECTURE §12.4): milisegundos desde la época. */
export interface Clock {
  now(): number;
}
