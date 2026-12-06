'use strict';

/**
 * tag router
 */

const { createCoreRouter } = require('@strapi/strapi').factories;

module.exports = createCoreRouter('api::tag.tag', {
  config: {
    find: { middlewares: ['global::published-reader'] },
    findOne: { middlewares: ['global::published-reader'] },
  },
});
