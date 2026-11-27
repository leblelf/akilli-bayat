import { ApiError } from '../utils/api-error.js';

export const validate = (schema, source = 'body') =>
  (request, _response, next) => {
    const { value, error } = schema.validate(request[source], {
      abortEarly: false,
      allowUnknown: false,
      stripUnknown: false,
    });
    if (error) {
      const errors = Object.fromEntries(
        error.details.map((item) => [item.path.join('.'), item.message]),
      );
      return next(new ApiError(
        400,
        'Bilgilerinizi kontrol ederek tekrar deneyin.',
        'VALIDATION_ERROR',
        errors,
      ));
    }
    if (source === 'query') {
      // Express 5 exposes req.query through a getter; define the validated copy
      // on this request instead of assigning to the read-only accessor.
      Object.defineProperty(request, 'query', {
        value,
        writable: true,
        configurable: true,
        enumerable: true,
      });
    } else {
      request[source] = value;
    }
    next();
  };
