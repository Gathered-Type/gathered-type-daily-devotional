'use strict';

const backupService = require('./server/service');
const { LOCK_NAMESPACE } = require('./server/postgres');
const { validSettings } = require('./server/settings');

const plugin = 'database-backups';
const manageAction = `plugin::${plugin}.manage`;
const unregisterPermissionHook = new WeakMap();
const adminRoute = { auth: { strategies: ['admin'] }, policies: ['plugin::database-backups.super-admin'] };
const route = (method, path, action) => ({ method, path, handler: `backup.${action}`, config: adminRoute });

module.exports = {
  services: { backup: backupService },
  async register({ strapi }) {
    const { permission, role } = strapi.admin.services;
    await permission.actionProvider.registerMany([{
      section: 'internal', displayName: 'Manage database backups', uid: 'manage', pluginName: plugin,
    }]);
    // Strapi leaves internal actions out of role assignment. Grant this one only
    // when the admin service initializes the Super Admin role and its permissions.
    const hook = role.hooks.willResetSuperAdminPermissions;
    const grant = async permissions => {
      const superAdmin = await role.getSuperAdmin();
      await strapi.db.transaction(async ({ trx }) => {
        await trx.raw('SELECT pg_advisory_xact_lock(?, 3)', [LOCK_NAMESPACE]);
        const assigned = await permission.findMany({ where: { action: manageAction }, populate: ['role'] });
        const unexpected = assigned.filter(item => item.role?.id !== superAdmin.id).map(item => item.id);
        if (unexpected.length) await permission.deleteByIds(unexpected);
        if (!assigned.some(item => item.role?.id === superAdmin.id)) {
          await role.addPermissions(superAdmin.id, [{ action: manageAction }]);
        }
      });
      return permissions;
    };
    hook.register(grant);
    unregisterPermissionHook.set(strapi, () => hook.delete(grant));
  },
  async destroy({ strapi }) {
    unregisterPermissionHook.get(strapi)?.();
    unregisterPermissionHook.delete(strapi);
    await strapi.plugin(plugin).service('backup').stop();
  },
  policies: {
    'super-admin': ctx => ctx.state.user?.roles?.some(role => role.code === 'strapi-super-admin') === true,
  },
  routes: {
    admin: {
      type: 'admin',
      routes: [route('GET', '/', 'status'), route('PUT', '/', 'save'), route('POST', '/run', 'run')],
    },
  },
  controllers: {
    backup: ({ strapi }) => ({
      async status(ctx) {
        ctx.body = await strapi.plugin(plugin).service('backup').status();
      },
      async save(ctx) {
        const { frequency, retention } = ctx.request.body ?? {};
        if (!validSettings({ frequency, retention })) {
          return ctx.badRequest('Choose a valid frequency and a retention count between 1 and 365.');
        }
        ctx.body = await strapi.plugin(plugin).service('backup').save({ frequency, retention });
      },
      async run(ctx) {
        const run = await strapi.plugin(plugin).service('backup').start('manual');
        if (run.status === 'unconfigured') return ctx.badRequest('Backup storage is not configured.');
        if (run.status === 'already-running') return ctx.conflict('A backup is already running.');
        ctx.status = 202;
        ctx.body = { id: run.id };
      },
    }),
  },
};
