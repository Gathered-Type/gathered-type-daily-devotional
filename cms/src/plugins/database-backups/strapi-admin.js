import { permissions, title } from './admin/constants';

export default {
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
