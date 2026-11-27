import { ApiError } from '../utils/api-error.js';

// Server-owned capability matrix. Client-supplied role/permissions are never used.
export const ROLE_PERMISSIONS = Object.freeze({
  superAdmin: Object.freeze(['*']),
  president: Object.freeze(['dashboard.read', 'citizens.read', 'citizens.update', 'staff.read',
    'departments.read', 'neighborhoods.read', 'requests.read', 'requests.assign', 'requests.updateStatus',
    'requests.note', 'requests.delete', 'content.read', 'content.create', 'content.update', 'content.delete',
    'announcements.publish', 'emergencies.publish', 'notifications.read', 'notifications.send',
    'reports.read', 'reports.export', 'files.read', 'files.write']),
  vicePresident: Object.freeze(['dashboard.read', 'citizens.read', 'citizens.update', 'staff.read',
    'departments.read', 'neighborhoods.read', 'requests.read', 'requests.assign', 'requests.updateStatus',
    'requests.note', 'requests.delete', 'content.read', 'content.create', 'content.update', 'content.delete',
    'announcements.publish', 'emergencies.publish', 'notifications.read', 'notifications.send',
    'reports.read', 'reports.export', 'files.read', 'files.write']),
  manager: Object.freeze(['dashboard.read', 'citizens.read', 'staff.read', 'departments.read',
    'neighborhoods.read', 'requests.read', 'requests.assign', 'requests.updateStatus', 'requests.note',
    'content.read', 'content.create', 'content.update', 'content.delete', 'announcements.publish',
    'notifications.read', 'notifications.send', 'reports.read', 'reports.export', 'files.read', 'files.write']),
  staff: Object.freeze(['dashboard.read', 'staff.read', 'departments.read', 'neighborhoods.read',
    'requests.read', 'requests.updateStatus', 'requests.note', 'content.read', 'files.read', 'files.write']),
  mukhtar: Object.freeze(['dashboard.read', 'citizens.read', 'departments.read', 'neighborhoods.read',
    'requests.read', 'content.read', 'files.read']),
  citizen: Object.freeze(['requests.readOwn', 'requests.create', 'files.read', 'files.write']),
  receptionist: Object.freeze(['dashboard.read', 'departments.read', 'operations.read', 'operations.create']),
  registry: Object.freeze(['dashboard.read', 'departments.read', 'staff.read', 'operations.read', 'operations.create', 'operations.update', 'operations.submit', 'files.read', 'files.write']),
  readOnly: Object.freeze(['dashboard.read', 'departments.read', 'operations.read', 'requests.read', 'content.read', 'reports.read']),
  auditor: Object.freeze(['dashboard.read', 'departments.read', 'operations.read', 'requests.read', 'content.read', 'reports.read', 'reports.export']),
});

const operationPermissions = {
  president: ['operations.read', 'operations.approve', 'operations.report'],
  vicePresident: ['operations.read', 'operations.approve', 'operations.assign', 'operations.report'],
  manager: ['operations.read', 'operations.create', 'operations.update', 'operations.submit', 'operations.assign', 'operations.approve', 'operations.report'],
  staff: ['operations.read', 'operations.create', 'operations.update', 'operations.submit'],
};
export const basePermissions = (role) => [...(ROLE_PERMISSIONS[role] || []), ...(operationPermissions[role] || [])];
export const isGlobalAdmin = (user) => ['superAdmin', 'president'].includes(user?.role);
export function hasPermission(user, permission) {
  const permissions = user?.$locals?.effectivePermissions || basePermissions(user?.role);
  return permissions.includes('*') || permissions.includes(permission);
}
export const requirePermission = (...permissions) => (req, _res, next) => {
  if (!req.user || !permissions.every((permission) => hasPermission(req.user, permission)))
    return next(new ApiError(403, 'Bu işlem için yetkiniz bulunmuyor.', 'FORBIDDEN'));
  return next();
};
