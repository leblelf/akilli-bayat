import Joi from 'joi';
import { CONTENT_STATUSES, CONTENT_TYPES } from '../models/content-item.js';

const objectId = Joi.string().hex().length(24);
const optionalDate = Joi.date().iso().allow(null);
const safeUrl = Joi.string().uri({ scheme: ['https'] }).max(1000).allow('');

const contentFields = {
  type: Joi.string().valid(...CONTENT_TYPES),
  title: Joi.string().trim().min(3).max(180),
  summary: Joi.string().trim().max(500).allow(''),
  body: Joi.string().trim().max(20000).allow(''),
  category: Joi.string().trim().max(80).allow(''),
  status: Joi.string().valid(...CONTENT_STATUSES),
  isCritical: Joi.boolean(),
  coverImageUrl: safeUrl,
  gallery: Joi.array().items(Joi.string().uri({ scheme: ['https'] }).max(1000)).max(20),
  attachments: Joi.array().items(Joi.object({
    name: Joi.string().trim().max(200).required(),
    url: Joi.string().uri({ scheme: ['https'] }).max(1000).required(),
  })).max(20),
  neighborhood: Joi.string().trim().max(100).allow(''),
  address: Joi.string().trim().max(500).allow(''),
  latitude: Joi.number().min(-90).max(90),
  longitude: Joi.number().min(-180).max(180),
  startAt: optionalDate,
  endAt: optionalDate,
  publishAt: optionalDate,
  expiresAt: optionalDate,
  targetAudience: Joi.string().valid('all', 'neighborhood', 'citizens', 'staff', 'agricultureSubscribers'),
  details: Joi.object().max(30).unknown(true).custom((value, helpers) =>
    JSON.stringify(value).length <= 10000 ? value : helpers.error('object.max')),
};

export const createContentSchema = Joi.object({
  ...contentFields,
  type: contentFields.type.required(),
  title: contentFields.title.required(),
}).and('latitude', 'longitude');

export const updateContentSchema = Joi.object(contentFields).min(1).and('latitude', 'longitude');

export const publicContentQuerySchema = Joi.object({
  type: Joi.string().valid(...CONTENT_TYPES),
  search: Joi.string().trim().max(100).allow(''),
  neighborhood: Joi.string().trim().max(100).allow(''),
  page: Joi.number().integer().min(1).max(10000).default(1),
  limit: Joi.number().integer().min(1).max(50).default(20),
});

export const adminContentQuerySchema = Joi.object({
  type: Joi.string().valid(...CONTENT_TYPES),
  status: Joi.string().valid(...CONTENT_STATUSES),
  search: Joi.string().trim().max(100).allow(''),
  page: Joi.number().integer().min(1).max(10000).default(1),
  limit: Joi.number().integer().min(1).max(100).default(30),
});

export const notificationSchema = Joi.object({
  title: Joi.string().trim().min(3).max(120).required(),
  message: Joi.string().trim().min(3).max(1000).required(),
  imageUrl: safeUrl,
  linkedPage: Joi.string().trim().max(200).pattern(/^(?:$|\/(?!\/)[A-Za-z0-9/_?=&%-]*)$/u).allow(''),
  target: Joi.string().valid('all', 'neighborhood', 'users', 'staff', 'department', 'mukhtar', 'agricultureSubscribers', 'eventSubscribers').default('all'),
  neighborhoods: Joi.array().items(Joi.string().trim().min(2).max(100)).min(1).max(100).unique(),
  users: Joi.array().items(objectId).min(1).max(500).unique(),
  department: objectId,
  isCritical: Joi.boolean().default(false),
  scheduledAt: Joi.date().iso().default(() => new Date()),
  confirmCritical: Joi.boolean().default(false),
}).custom((value, helpers) => {
  if (value.target === 'users' && !value.users?.length) return helpers.error('any.invalid');
  if (value.target === 'neighborhood' && !value.neighborhoods?.length) return helpers.error('any.invalid');
  if (value.target === 'department' && !value.department) return helpers.error('any.invalid');
  if (value.target !== 'users' && value.users) return helpers.error('any.invalid');
  if (value.target !== 'neighborhood' && value.neighborhoods) return helpers.error('any.invalid');
  if (value.target !== 'department' && value.department) return helpers.error('any.invalid');
  return value;
});

export const preferencesSchema = Joi.object({
  requestUpdates: Joi.boolean(),
  announcements: Joi.boolean(),
  emergencies: Joi.boolean(),
  agriculture: Joi.boolean(),
  events: Joi.boolean(),
}).min(1);

export const fcmTokenSchema = Joi.object({
  token: Joi.string().trim().min(20).max(4096).required(),
  platform: Joi.string().valid('android', 'ios', 'web').required(),
});

export const surveyResponseSchema = Joi.object({
  answers: Joi.array().items(Joi.object({
    questionId: Joi.string().trim().max(100).required(),
    value: Joi.alternatives().try(
      Joi.string().max(1000),
      Joi.number(),
      Joi.boolean(),
      Joi.array().items(Joi.string().max(300)).max(20),
    ).required(),
  })).min(1).max(100).required(),
});
