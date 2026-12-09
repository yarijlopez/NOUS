import { describe, expect, it } from 'vitest';
import { SystemGetInfoInput, SystemInfoSchema } from './schemas';

describe('contratos IPC v1', () => {
  it('[RF-SENTINEL-003] system.getInfo rechaza campos desconocidos', () => {
    expect(SystemGetInfoInput.safeParse({}).success).toBe(true);
    expect(SystemGetInfoInput.safeParse({ path: 'C:\\' }).success).toBe(false);
    expect(SystemGetInfoInput.safeParse(null).success).toBe(false);
  });

  it('[RF-SENTINEL-003] la salida de system.getInfo es estricta', () => {
    const info = {
      appName: 'NOUS',
      appVersion: '0.1.0',
      contractVersion: 1,
      environment: 'test',
      packaged: false,
      platform: 'win32',
      versions: { electron: '45.7.0', chrome: '156', node: '24.23.0' },
    };
    expect(SystemInfoSchema.safeParse(info).success).toBe(true);
    expect(SystemInfoSchema.safeParse({ ...info, secret: 'x' }).success).toBe(false);
    expect(SystemInfoSchema.safeParse({ ...info, environment: 'prod' }).success).toBe(false);
  });
});
