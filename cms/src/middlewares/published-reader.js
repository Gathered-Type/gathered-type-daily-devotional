'use strict';

const { isCustomApiToken } = require('../lib/reader-tokens');

module.exports = () => async (ctx, next) => {
  if (isCustomApiToken(ctx) && ctx.query.status && ctx.query.status !== 'published') {
    return ctx.forbidden('This API token reads published content only');
  }
  await next();
};
