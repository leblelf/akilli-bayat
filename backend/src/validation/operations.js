import Joi from 'joi';
import { OPERATION_KINDS, OPERATION_STATUSES } from '../models/operation-record.js';

const id = Joi.string().hex().length(24);
const text = (max = 180) => Joi.string().trim().max(max);
export const operationDetailSchemas = {
  application: Joi.object({ applicant: id.required(), subject: text(80).required(), channel: Joi.string().valid('desk', 'phone', 'online').required() }),
  incoming: Joi.object({ correspondent: text().min(2).required(), externalNumber: text(80).allow(''), documentDate: Joi.date().iso().required(), confidentiality: Joi.string().valid('normal', 'restricted').required() }),
  outgoing: Joi.object({ correspondent: text().min(2).required(), externalNumber: text(80).allow(''), documentDate: Joi.date().iso().required(), confidentiality: Joi.string().valid('normal', 'restricted').required() }),
  task: Joi.object({ workType: text(80).required(), requestId: id.allow(null), estimatedHours: Joi.number().min(0).max(10000).required() }),
  animal: Joi.object({ species: Joi.string().valid('cat', 'dog', 'other').required(), sex: Joi.string().valid('female', 'male', 'unknown').required(), health: text(300).required(), tag: text(80).required(), adoption: Joi.string().valid('care', 'available', 'adopted', 'released').required() }),
  veterinary: Joi.object({ animalId: id.required(), procedure: Joi.string().valid('examination', 'vaccination', 'sterilization', 'treatment').required(), performedAt: Joi.date().iso().required(), outcome: text(1000).required() }),
  agriculture: Joi.object({ serviceType: Joi.string().valid('consultation', 'grant', 'irrigation', 'inspection').required(), crop: text(100).required(), hectares: Joi.number().min(0).max(100000).required(), supportAmount: Joi.number().min(0).max(100000000).required() }),
  tourism: Joi.object({ category: Joi.string().valid('nature', 'history', 'culture').required(), latitude: Joi.number().min(-90).max(90).required(), longitude: Joi.number().min(-180).max(180).required(), visitingHours: text(160).required(), accessible: Joi.boolean().required() }),
};
export const operationInput = Joi.object({
  kind: Joi.string().valid(...OPERATION_KINDS).required(), title: text().min(3).required(), description: text(5000).min(10).required(),
  department: id.required(), assignedStaff: id.allow(null), priority: Joi.string().valid('normal', 'high', 'critical').default('normal'),
  neighborhood: text(120).allow('').default(''), dueAt: Joi.date().iso().allow(null), details: Joi.object().required(),
});
export const operationUpdate = operationInput.fork(['kind', 'title', 'description', 'department', 'details'], field => field.optional())
  .keys({ priority: Joi.string().valid('normal', 'high', 'critical'), neighborhood: text(120).allow(''), revision: Joi.number().integer().min(0).required() });
export const operationQuery = Joi.object({
  kind: Joi.string().valid(...OPERATION_KINDS), status: Joi.string().valid(...OPERATION_STATUSES),
  search: text(120).allow(''), department: id, assignedStaff: id,
  from: Joi.date().iso(), to: Joi.date().iso().min(Joi.ref('from', { adjust: value => value || new Date(0) })),
  page: Joi.number().integer().min(1).max(100000).default(1), limit: Joi.number().integer().min(1).max(100).default(20),
  sort: Joi.string().valid('newest', 'oldest', 'title', 'dueAt').default('newest'),
});
export const operationAction = Joi.object({
  action: Joi.string().valid('submit', 'start', 'complete', 'approve', 'reject', 'archive', 'assign', 'note').required(),
  revision: Joi.number().integer().min(0).required(), note: text(1000).allow('').default(''),
  approvers: Joi.array().items(id).unique().min(1).max(5), department: id, assignedStaff: id.allow(null),
  approvalPurpose: Joi.string().valid('assignment', 'completion').when('action', { is: 'submit', then: Joi.optional(), otherwise: Joi.forbidden() }),
});
