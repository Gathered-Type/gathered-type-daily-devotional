'use strict';

const { createCoreController } = require('@strapi/strapi').factories;
const { createCounterHandler } = require('../../../lib/reader-counters');

const { isCustomApiToken } = require('../../../lib/reader-tokens');

const uid = 'api::post.post';

module.exports = createCoreController(uid, ({ strapi }) => ({
  async update(ctx) {
    if (isCustomApiToken(ctx)) return ctx.forbidden();
    return super.update(ctx);
  },
  incrementCounter: createCounterHandler(strapi, uid),
}));
