import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { ROLES_KEY } from '../decorators/roles.decorator';

/** Alias de rol en JWT/UI que equivalen a administrador de organización. */
const ADMIN_ROLE_ALIASES = new Set(['ADMIN', 'SUPERADMIN']);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();
    if (!user || !user.role) {
      throw new ForbiddenException('No tienes permisos suficientes');
    }

    const roleUpper = String(user.role).toUpperCase();
    const hasRole =
      requiredRoles.includes(user.role as Role) ||
      (requiredRoles.includes(Role.ADMIN) &&
        ADMIN_ROLE_ALIASES.has(roleUpper));
    if (!hasRole) {
      throw new ForbiddenException(
        `Se requiere rol [${requiredRoles.join(', ')}], tu rol actual es ${user.role}`,
      );
    }

    return true;
  }
}
