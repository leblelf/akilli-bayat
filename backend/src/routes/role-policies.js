import { Router } from 'express';
import Joi from 'joi';
import { authenticate, authorize } from '../middleware/auth.js';
import { basePermissions } from '../middleware/permissions.js';
import { ADMIN_ROLES } from '../models/user.js';
import { RolePolicy } from '../models/role-policy.js';
import { AuditLog } from '../models/audit-log.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ApiError } from '../utils/api-error.js';
export const rolePoliciesRouter = Router();
rolePoliciesRouter.use(authenticate, authorize('superAdmin'));
rolePoliciesRouter.get('/', asyncHandler(async (_req, res) => {
  const policies = await RolePolicy.find().lean();
  res.json({ success: true, data: ADMIN_ROLES.filter(role => role !== 'superAdmin').map(role => ({ role, ceiling: basePermissions(role), permissions: policies.find(item => item.role === role)?.permissions ?? basePermissions(role) })) });
}));
rolePoliciesRouter.put('/:role', validate(Joi.object({ permissions: Joi.array().items(Joi.string().max(80)).unique().max(100).required(), reason: Joi.string().trim().min(10).max(1000).required(), confirmed: Joi.boolean().valid(true).required() })), asyncHandler(async (req, res) => {
  if (!ADMIN_ROLES.includes(req.params.role) || req.params.role === 'superAdmin') throw new ApiError(400, 'Bu rolün güvenlik sınırı değiştirilemez.', 'ROLE_FIXED');
  if (!req.authSession.reauthenticatedAt || Date.now() - req.authSession.reauthenticatedAt.getTime() > 300000) throw new ApiError(403, 'Önce yeniden kimlik doğrulayın.', 'REAUTH_REQUIRED');
  const ceiling = basePermissions(req.params.role);
  if (req.body.permissions.some(permission => !ceiling.includes(permission))) throw new ApiError(400, 'Rolün güvenli yetki sınırı aşılamaz.', 'PERMISSION_CEILING');
  const before = await RolePolicy.findOne({ role: req.params.role }).lean();
  const saved = await RolePolicy.findOneAndUpdate({ role: req.params.role }, { permissions: req.body.permissions, approvedBy: req.user.id, reason: req.body.reason }, { new: true, upsert: true, runValidators: true });
  await AuditLog.create({ actor: req.user.id, action: 'security.role-policy.changed', resourceType: 'RolePolicy', resourceId: saved.id, before: { permissions: before?.permissions ?? ceiling }, after: { role: saved.role, permissions: saved.permissions, reason: saved.reason }, ipAddress: req.ip });
  res.json({ success: true, data: { role: saved.role, permissions: saved.permissions, ceiling } });
}));
