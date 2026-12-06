'use strict';

const { createCoreController } = require('@strapi/strapi').factories;
const { createCounterHandler } = require('../../../lib/reader-counters');

const uid = 'api::resource.resource';

module.exports = createCoreController(uid, ({ strapi }) => ({
  incrementCounter: createCounterHandler(strapi, uid),
}));
