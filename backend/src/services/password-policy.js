import Joi from 'joi';
import { env } from '../config/env.js';

export const strongPasswordSchema = Joi.string().min(env.passwordMinLength || 12).max(72)
  .custom((value, helpers) => {
    if (Buffer.byteLength(value, 'utf8') > 72 || !/\p{L}/u.test(value) || !/[^\p{L}]/u.test(value) ||
        /^(.)\1+$/u.test(value) || /^(?:password|qwerty|parola|sifre|şifre|123456)[\d!?.]*$/iu.test(value)) return helpers.error('any.invalid');
    return value;
  }).messages({ 'any.invalid': 'Parola en az 12 karakter, harf ve harf dışı karakter içermeli; UTF-8 uzunluğu 72 baytı aşmamalıdır.' });
