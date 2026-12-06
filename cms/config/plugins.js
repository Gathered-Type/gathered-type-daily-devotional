const { getSiteTimezone } = require('../src/lib/site-timezone');

const uploadSizeLimit = 50 * 1024 * 1024;
const verifiedExtensions = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif',
  'image/webp': '.webp', 'image/avif': '.avif',
  'audio/mpeg': '.mp3', 'audio/mp4': '.m4a', 'audio/x-m4a': '.m4a', 'audio/aac': '.aac',
  'audio/ogg': '.ogg', 'audio/ogg; codecs=opus': '.opus',
  'audio/wav': '.wav', 'audio/wave': '.wav', 'audio/x-wav': '.wav',
  'application/pdf': '.pdf',
};

function storage(env) {
  const keys = ['S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'S3_BUCKET', 'S3_PUBLIC_URL'];
  const [accessKeyId, secretAccessKey, Bucket, baseUrl] = keys.map(key => env(key));
  const endpoint = env('S3_ENDPOINT');
  const region = env('S3_REGION');
  if (!endpoint && !region && keys.every(key => !env(key))) return { provider: 'local' };

  const missing = keys.filter(key => !env(key));
  if (missing.length) throw new Error('Missing object storage settings: ' + missing.join(', '));
  const publicUrl = new URL(baseUrl);
  if (publicUrl.protocol !== 'https:' || publicUrl.username || publicUrl.password || publicUrl.search || publicUrl.hash) {
    throw new Error('S3_PUBLIC_URL must be an HTTPS base URL');
  }

  return {
    provider: 'aws-s3',
    providerOptions: {
      baseUrl,
      s3Options: {
        credentials: { accessKeyId, secretAccessKey },
        endpoint,
        region: region || (endpoint ? 'auto' : 'us-east-1'),
        forcePathStyle: env.bool('S3_FORCE_PATH_STYLE', Boolean(endpoint)),
        // R2 and buckets with owner-enforced access reject canned ACL headers.
        params: { Bucket, ACL: undefined },
      },
    },
  };
}

module.exports = ({ env }) => ({
  'database-backups': { enabled: true, resolve: './src/plugins/database-backups' },
  'users-permissions': { config: { jwtSecret: env('JWT_SECRET') } },
  upload: {
    config: {
      ...storage(env),
      sizeLimit: uploadSizeLimit,
      security: {
        // The pinned upload plugin patch requires a detected type and uses this suffix.
        allowedTypes: Object.keys(verifiedExtensions),
        verifiedExtensions,
      },
    },
  },
  publisher: {
    enabled: true,
    config: {
      components: { dateTimePicker: { timeZone: getSiteTimezone(env('SITE_TIMEZONE', 'UTC')) } },
      hooks: {
        async afterPublish({ strapi, uid, entity }) {
          if (uid !== 'api::post.post' || !entity?.publishedAt) return;

          // The Publisher supplies the scheduled instant. Save it on the already
          // published document and its draft without re-publishing the entry.
          await strapi.db.query(uid).updateMany({
            where: { documentId: entity.documentId, ...(entity.locale ? { locale: entity.locale } : {}) },
            data: { DatePublished: entity.publishedAt },
          });
          await strapi.eventHub.emit('devotional.content.changed', { model: 'post' });
        },
      },
    },
  },
});

module.exports.uploadSizeLimit = uploadSizeLimit;
