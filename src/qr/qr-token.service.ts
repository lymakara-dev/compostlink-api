import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomBytes, timingSafeEqual } from 'crypto';

export type QrTokenType = 'donor' | 'redemption';

export interface QrTokenPayload {
  v: 1;
  t: QrTokenType;
  /** User id for donor tokens, redemption id for redemption tokens. */
  sub: number;
  /** Expiry, unix seconds. */
  exp: number;
  jti: string;
}

export const QR_TTL_SECONDS: Record<QrTokenType, number> = {
  donor: 600,
  redemption: 900,
};

/**
 * Short-lived signed tokens for QR codes.
 * Format: base64url(payloadJson) + "~" + base64url(HMAC-SHA256).
 * The format has no dots so the Next.js middleware does not skip the route.
 */
@Injectable()
export class QrTokenService {
  constructor(private readonly config: ConfigService) {}

  private get secret(): string {
    const secret =
      this.config.get<string>('QR_TOKEN_SECRET') ||
      this.config.get<string>('JWT_SECRET');
    if (!secret) {
      throw new InternalServerErrorException('QR signing secret is not configured');
    }
    return secret;
  }

  private sign(body: string): string {
    return createHmac('sha256', this.secret).update(body).digest('base64url');
  }

  issue(
    type: QrTokenType,
    sub: number,
    now: Date = new Date(),
  ): { token: string; expiresAt: string } {
    const exp = Math.floor(now.getTime() / 1000) + QR_TTL_SECONDS[type];
    const payload: QrTokenPayload = {
      v: 1,
      t: type,
      sub,
      exp,
      jti: randomBytes(8).toString('hex'),
    };
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    return {
      token: `${body}~${this.sign(body)}`,
      expiresAt: new Date(exp * 1000).toISOString(),
    };
  }

  /** Throws 400 for malformed, forged, expired or wrong-type tokens. */
  verify(
    token: string,
    expectedType?: QrTokenType,
    now: Date = new Date(),
  ): QrTokenPayload {
    const invalid = () => new BadRequestException('Invalid or expired QR code');
    if (typeof token !== 'string' || token.length > 512) throw invalid();

    const parts = token.split('~');
    if (parts.length !== 2) throw invalid();
    const [body, signature] = parts;

    const expected = Buffer.from(this.sign(body));
    const actual = Buffer.from(signature);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      throw invalid();
    }

    let payload: QrTokenPayload;
    try {
      payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    } catch {
      throw invalid();
    }

    if (
      payload?.v !== 1 ||
      (payload.t !== 'donor' && payload.t !== 'redemption') ||
      !Number.isInteger(payload.sub) ||
      !Number.isInteger(payload.exp)
    ) {
      throw invalid();
    }
    if (payload.exp * 1000 <= now.getTime()) throw invalid();
    if (expectedType && payload.t !== expectedType) throw invalid();
    return payload;
  }
}
