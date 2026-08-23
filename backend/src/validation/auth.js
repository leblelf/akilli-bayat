import Joi from 'joi';

const password = Joi.string().min(8).max(72).required();
const phone = Joi.string().pattern(/^(?:\+90|0)?5\d{9}$/);

export const registerSchema = Joi.object({
  firstName: Joi.string().trim().min(2).max(60).required(),
  lastName: Joi.string().trim().min(2).max(60).required(),
  email: Joi.string().email().lowercase(),
  phone,
  password,
}).or('email', 'phone');

export const loginSchema = Joi.object({
  identifier: Joi.string().trim().required(),
  password,
});

export const refreshSchema = Joi.object({
  refreshToken: Joi.string().required(),
});
