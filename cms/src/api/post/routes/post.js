'use strict';

/**
 * post router
 */

const { createCoreRouter } = require('@strapi/strapi').factories;

module.exports = createCoreRouter('api::post.post', {
  config: {
    find: { middlewares: ['global::published-reader'] },
    findOne: { middlewares: ['global::published-reader'] },
  },
});
