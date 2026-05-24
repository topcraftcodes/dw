import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

/**
 * Specify which roles are allowed to access a route.
 * Usage: @Roles('ADMIN') or @Roles('USER', 'ADMIN')
 *
 * Role names are the Role.name strings from the database ('USER' | 'ADMIN'),
 * kept as plain strings (not an enum) so they match the JWT payload directly.
 */
export const Roles = (...roles: string[]): MethodDecorator & ClassDecorator =>
  SetMetadata(ROLES_KEY, roles);
