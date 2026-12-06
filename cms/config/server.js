const { getSiteTimezone } = require('../src/lib/site-timezone');

module.exports = ({ env }) => ({
  host: env('HOST', '127.0.0.1'),
  port: env.int('PORT', 1340),
  url: env('URL'),
  app: { keys: env.array('APP_KEYS') },
  siteTimezone: getSiteTimezone(env('SITE_TIMEZONE', 'UTC')),
  webhooks: { populateRelations: env.bool('WEBHOOKS_POPULATE_RELATIONS', false) },
  proxy: { koa: env.bool('TRUST_PROXY', false) },
  cron: { enabled: true, tasks: require('./cron-tasks') },
});
