import Joi from 'joi';
import { REQUEST_CATEGORIES } from '../constants/request.js';

export const createRequestSchema = Joi.object({
  clientRequestId: Joi.string().guid({ version: ['uuidv4'] }).required(),
  category: Joi.string().valid(...REQUEST_CATEGORIES).required(),
  subcategory: Joi.string().trim().max(80).allow(''),
  title: Joi.string().trim().min(5).max(80).required(),
  description: Joi.string().trim().min(10).max(1000).required(),
  neighborhood: Joi.string().trim().min(2).max(100).required(),
  address: Joi.string().trim().min(5).max(400).required(),
  latitude: Joi.number().min(-90).max(90).required(),
  longitude: Joi.number().min(-180).max(180).required(),
  urgency: Joi.string().valid('low', 'medium', 'high', 'critical').default('medium'),
});

export const listRequestSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(20),
  status: Joi.string(),
  category: Joi.string(),
});

export const ratingSchema = Joi.object({
  rating: Joi.number().integer().min(1).max(5).required(),
  comment: Joi.string().trim().max(500).allow(''),
});
