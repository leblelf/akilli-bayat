import multer from 'multer';
import mongoose from 'mongoose';
import { ApiError } from '../utils/api-error.js';
import { localizedError } from '../services/error-language.js';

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
    normalized = error.code === 'LIMIT_FILE_SIZE'
      ? new ApiError(413, 'Dosya boyutu izin verilen sınırı aşıyor.', 'FILE_TOO_LARGE')
      : new ApiError(400, 'Dosya yüklenemedi.', 'UPLOAD_ERROR');
  } else if (error instanceof mongoose.Error.CastError || error instanceof URIError) {
    normalized = new ApiError(400, 'Kayıt kimliği veya istek biçimi geçersiz.', 'INVALID_INPUT');
  } else if (error?.type === 'entity.too.large') {
    normalized = new ApiError(413, 'İstek boyutu izin verilen sınırı aşıyor.', 'BODY_TOO_LARGE');
  } else if (error instanceof SyntaxError && error?.type === 'entity.parse.failed') {
    normalized = new ApiError(400, 'JSON isteği okunamadı.', 'INVALID_JSON');
  }
  const status = normalized.status || 500;
  if (status >= 500 && process.env.NODE_ENV !== 'test') {
    console.error(JSON.stringify({ event: 'server.error', requestId: _request.requestId, code: normalized.code || 'INTERNAL_ERROR' }));
  }
  const localized = localizedError(_request, normalized.code, status, status >= 500 ? 'Şu anda hizmete ulaşılamıyor.' : normalized.message);
  response.setHeader('Content-Language', localized.language);
  response.status(status).json({
    success: false,
    message: localized.message,
    code: normalized.code || 'INTERNAL_ERROR',
    ...(normalized.errors && { errors: Object.fromEntries(Object.keys(normalized.errors).map(key => [key, localized.fieldMessage])) }),
  });
}
