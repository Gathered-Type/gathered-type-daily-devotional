'use strict';

const { registerContentCache } = require('./lib/content-cache');
const { registerReaderCounters } = require('./lib/reader-counters');
const { ensureSearchIndexes } = require('./lib/search-schema');
let stopContentCache;

module.exports = {
  /**
   * An asynchronous register function that runs before
   * your application is initialized.
   *
   * This gives you an opportunity to extend code.
   */
  register({ strapi }) {
    strapi.customFields.register({ name: 'jodit', type: 'richtext' });
    registerReaderCounters(strapi);
  },

  /**
   * An asynchronous bootstrap function that runs before
   * your application gets started.
   *
   * This gives you an opportunity to set up your data model,
   * run jobs, or perform some special logic.
   */
  async bootstrap({ strapi }) {
    const users = strapi.store({ type: 'plugin', name: 'users-permissions' });
    const advanced = await users.get({ key: 'advanced' });
    if (advanced?.allow_register) {
      await users.set({ key: 'advanced', value: { ...advanced, allow_register: false } });
    }
    await ensureSearchIndexes(strapi);
    stopContentCache = await registerContentCache(strapi);
  },

  destroy() {
    stopContentCache?.();
  },
};
