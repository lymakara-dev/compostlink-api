import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { QrTokenService } from './qr-token.service';

const config = (values: Record<string, string>) =>
  ({ get: (key: string) => values[key] }) as unknown as ConfigService;

describe('QrTokenService', () => {
  const service = new QrTokenService(
    config({ JWT_SECRET: 'jwt-secret-for-tests-only' }),
  );

  it('issues a token that verifies and has no dots', () => {
    const { token } = service.issue('donor', 42);
    expect(token).not.toContain('.');
    const payload = service.verify(token, 'donor');
    expect(payload.sub).toBe(42);
    expect(payload.t).toBe('donor');
  });

  it('rejects an expired token', () => {
    const now = new Date('2026-01-01T00:00:00Z');
    const { token } = service.issue('donor', 1, now);
    const later = new Date(now.getTime() + 601_000);
    expect(() => service.verify(token, 'donor', later)).toThrow(
      BadRequestException,
    );
  });

  it('rejects a wrong token type', () => {
    const { token } = service.issue('redemption', 7);
    expect(() => service.verify(token, 'donor')).toThrow(BadRequestException);
  });

  it('rejects a tampered payload', () => {
    const { token } = service.issue('donor', 1);
    const [, signature] = token.split('~');
    const forged = Buffer.from(
      JSON.stringify({ v: 1, t: 'donor', sub: 2, exp: 9999999999, jti: 'x' }),
    ).toString('base64url');
    expect(() => service.verify(`${forged}~${signature}`)).toThrow(
      BadRequestException,
    );
  });

  it('rejects a token signed with another secret', () => {
    const other = new QrTokenService(config({ JWT_SECRET: 'another-secret-12345' }));
    const { token } = other.issue('donor', 1);
    expect(() => service.verify(token)).toThrow(BadRequestException);
  });

  it('rejects garbage', () => {
    for (const bad of ['', 'abc', 'a~b~c', '~', 'x'.repeat(600)]) {
      expect(() => service.verify(bad)).toThrow(BadRequestException);
    }
  });

  it('prefers QR_TOKEN_SECRET over JWT_SECRET', () => {
    const a = new QrTokenService(
      config({ QR_TOKEN_SECRET: 'qr-secret-1234567890', JWT_SECRET: 'jwt' }),
    );
    const b = new QrTokenService(config({ JWT_SECRET: 'jwt' }));
    expect(() => b.verify(a.issue('donor', 1).token)).toThrow(
      BadRequestException,
    );
  });
});
