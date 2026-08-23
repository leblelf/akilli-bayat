import multer from 'multer';
import mongoose from 'mongoose';
import { ApiError } from '../utils/api-error.js';

export function notFound(request, _response, next) {
  next(new ApiError(404, 'İstenen hizmet bulunamadı.', 'NOT_FOUND'));
}

export function errorHandler(error, _request, response, _next) {
  let normalized = error;
  if (error instanceof mongoose.Error.ValidationError) {
    normalized = new ApiError(400, 'Bilgilerinizi kontrol edin.', 'VALIDATION_ERROR');
  } else if (error?.code === 11000) {
    normalized = new ApiError(409, 'Bu kayıt zaten mevcut.', 'DUPLICATE_RECORD');
  } else if (error instanceof multer.MulterError) {
    normalized = new ApiError(400, 'Dosya yüklenemedi.', 'UPLOAD_ERROR');
  }
  const status = normalized.status || 500;
  if (status >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('İşlenemeyen sunucu hatası:', error.message);
  }
  response.status(status).json({
    success: false,
    message: status >= 500 ? 'Şu anda hizmete ulaşılamıyor.' : normalized.message,
    code: normalized.code || 'INTERNAL_ERROR',
    ...(normalized.errors && { errors: normalized.errors }),
  });
}
