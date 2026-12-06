'use strict';

module.exports = {
  databaseBackupDueCheck: {
    task: ({ strapi }) => strapi.plugin('database-backups').service('backup').checkSchedule(),
    options: { rule: '0 * * * *', tz: 'UTC' },
  },
};
