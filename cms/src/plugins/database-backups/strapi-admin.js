import { permissions, title } from './admin/constants';

export default {
  // Strapi calls register on every plugin and stops loading the admin without it.
  register() {},
  bootstrap(app) {
    app.addSettingsLink('global', {
      id: 'database-backups',
      to: '/settings/database-backups',
      intlLabel: { id: 'database-backups.title', defaultMessage: title },
      permissions,
      Component: () => import('./admin/SettingsPage.jsx'),
    });
  },
};
