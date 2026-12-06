const { errors } = require('@strapi/utils');
const { uploadSizeLimit } = require('./plugins');

module.exports = ({ env }) => {
  const mediaSources = ["'self'", 'data:', 'blob:', 'market-assets.strapi.io'];
  if (env('S3_PUBLIC_URL')) mediaSources.push(new URL(env('S3_PUBLIC_URL')).origin);

  const origins = env('CORS_ALLOWED_ORIGINS', '').split(',').map(value => value.trim()).filter(Boolean).map(value => {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password ||
        url.pathname !== '/' || url.search || url.hash) {
      throw new Error('CORS_ALLOWED_ORIGINS must contain only HTTP(S) origins');
    }
    return url.origin;
  });

  return [
    'strapi::logger',
    'strapi::errors',
    {
      name: 'strapi::security',
      config: {
        contentSecurityPolicy: {
          useDefaults: true,
          directives: {
            'connect-src': ["'self'", 'https:'],
            'img-src': mediaSources,
            'media-src': mediaSources,
            upgradeInsecureRequests: null,
          },
        },
      },
    },
    { name: 'strapi::cors', config: { origin: origins, credentials: false } },
    'strapi::poweredBy',
    'strapi::query',
    {
      name: 'strapi::body',
      config: {
        formidable: { maxFileSize: uploadSizeLimit, maxTotalFileSize: uploadSizeLimit },
        onError(error) {
          // Formidable reports its limits as httpCode. Translate that into
          // Strapi's error shape before its body middleware handles the error.
          if (error.httpCode === 413) {
            throw new errors.PayloadTooLargeError('FileTooBig', { code: 'FileTooBig', limit: uploadSizeLimit });
          }
          throw error;
        },
      },
    },
    'strapi::session',
    'strapi::favicon',
    'strapi::public',
  ];
};
