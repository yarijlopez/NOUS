import { EventEmitter } from 'node:events';
import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { connectionFailure, createPool } from './connection';

const failure = (message: string, code?: string, cause?: unknown) =>
  Object.assign(new Error(message, { cause }), code ? { code } : {});

describe('conexión con PostgreSQL', () => {
  it.each([
    failure('connect ECONNREFUSED 127.0.0.1:5432', 'ECONNREFUSED'),
    failure('read ECONNRESET', 'ECONNRESET'),
    failure('terminando la conexión debido a una orden del administrador', '57P01'),
    failure('el sistema de base de datos está iniciándose', '57P03'),
    failure('connection failure', '08006'),
    failure('Connection terminated unexpectedly'),
    failure('timeout exceeded when trying to connect'),
    failure('Connection terminated due to connection timeout'),
    failure('Query read timeout'),
    failure('Client has encountered a connection error and is not queryable'),
    failure('Failed query: select 1', undefined, failure('Connection terminated unexpectedly')),
  ])('[RNF-AVAIL-003] reconoce que PostgreSQL no responde: $message', (error) => {
    expect(connectionFailure(error)).not.toBeNull();
  });

  it.each([
    failure('duplicate key value violates unique constraint', '23505'),
    failure('Failed query: insert', undefined, failure('null value in column', '23502')),
    failure('fallo interno'),
    failure('The operation was aborted due to timeout'),
    'Connection terminated',
    null,
  ])('[RNF-AVAIL-003] no confunde otros fallos con una caída: %s', (error) => {
    expect(connectionFailure(error)).toBeNull();
  });

  it('[RNF-AVAIL-003] [RF-SENTINEL-016] el error de una conexión en uso no queda sin escuchar', () => {
    const pool = createPool({
      environment: 'test',
      role: 'ejecucion',
      schema: 'nous',
      password: () => Promise.resolve(''),
    });
    const client = new EventEmitter();
    pool.emit('connect', client as unknown as pg.PoolClient);
    expect(() => client.emit('error', failure('Connection terminated unexpectedly'))).not.toThrow();
  });
});
