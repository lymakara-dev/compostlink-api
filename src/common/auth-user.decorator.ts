import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Roles } from 'src/users/enum/roles.enum';

export interface AuthUserInfo {
  id: number;
  role: Roles;
  name: string;
  email: string;
}

/**
 * Returns the authenticated caller, reduced to non-sensitive fields.
 * Use together with JwtAuthGuard (the passport strategy loads the user).
 */
export const AuthUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUserInfo => {
    const user = ctx.switchToHttp().getRequest().user;
    return {
      id: user.id,
      role: user.role,
      name: user.name,
      email: user.email,
    };
  },
);
