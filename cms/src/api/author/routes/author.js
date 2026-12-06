'use strict';

/**
 * author router
 */

const { createCoreRouter } = require('@strapi/strapi').factories;

module.exports = createCoreRouter('api::author.author', {
  config: {
    find: { middlewares: ['global::published-reader'] },
    findOne: { middlewares: ['global::published-reader'] },
  },
});
