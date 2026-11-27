import Joi from 'joi';
import { REQUEST_CATEGORIES, REQUEST_STATUSES } from '../constants/request.js';

export const createRequestSchema = Joi.object({
  clientRequestId: Joi.string().guid({ version: ['uuidv4'] }).required(),
  category: Joi.string().valid(...REQUEST_CATEGORIES).required(),
  subcategory: Joi.string().trim().max(80).allow(''),
  title: Joi.string().trim().min(5).max(80).required(),
  description: Joi.string().trim().min(10).max(1000).required(),
  neighborhood: Joi.string().trim().min(2).max(100).required(),
  neighborhoodId: Joi.string().hex().length(24),
  streetId: Joi.string().hex().length(24),
  street: Joi.string().trim().max(120).allow(''),
  address: Joi.string().trim().min(5).max(400).required(),
  latitude: Joi.number().min(-90).max(90).required(),
  longitude: Joi.number().min(-180).max(180).required(),
  urgency: Joi.string().valid('low', 'medium', 'high', 'critical').default('medium'),
}).and('neighborhoodId', 'streetId');

export const listRequestSchema = Joi.object({
  page: Joi.number().integer().min(1).max(10000).default(1),
  limit: Joi.number().integer().min(1).max(50).default(20),
  status: Joi.string().valid(...REQUEST_STATUSES),
  category: Joi.string().valid(...REQUEST_CATEGORIES),
});

export const adminRequestQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).max(10000).default(1),
  limit: Joi.number().integer().min(1).max(100).default(30),
  status: Joi.string().valid(...REQUEST_STATUSES),
  category: Joi.string().valid(...REQUEST_CATEGORIES),
  urgency: Joi.string().valid('low', 'medium', 'high', 'critical'),
  neighborhood: Joi.string().trim().max(120),
  department: Joi.string().hex().length(24),
  assignedStaff: Joi.string().hex().length(24),
  search: Joi.string().trim().max(100).allow(''),
  from: Joi.date().iso(), to: Joi.date().iso().when('from', { is: Joi.exist(), then: Joi.date().min(Joi.ref('from')) }),
});

export const directoryQuerySchema = Joi.object({
  sort: Joi.string().valid('newest', 'oldest', 'name').default('newest'),
  page: Joi.number().integer().min(1).max(10000).default(1),
  limit: Joi.number().integer().min(1).max(100).default(100),
  search: Joi.string().trim().max(100).allow(''),
  isActive: Joi.boolean(),
  department: Joi.string().hex().length(24),
  neighborhood: Joi.string().trim().max(120),
});

export const auditQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).max(10000).default(1),
  limit: Joi.number().integer().min(1).max(200).default(100),
  actor: Joi.string().hex().length(24),
  action: Joi.string().trim().max(100),
  resourceType: Joi.string().trim().max(100),
});

export const ratingSchema = Joi.object({
  rating: Joi.number().integer().min(1).max(5).required(),
  comment: Joi.string().trim().max(500).allow(''),
});
