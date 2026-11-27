import { RolePolicy } from '../models/role-policy.js';
import { basePermissions } from '../middleware/permissions.js';
// Overrides can restrict/restore a role's server-owned ceiling; never widen its object scope.
export async function resolvePermissions(user) {
  const ceiling = basePermissions(user.role);
  if (user.role === 'superAdmin') return ceiling;
  const policy = await RolePolicy.findOne({ role: user.role }).lean();
  return policy ? ceiling.filter(permission => policy.permissions.includes(permission)) : ceiling;
}
