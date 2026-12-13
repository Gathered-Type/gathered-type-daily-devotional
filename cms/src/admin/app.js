export default {
  register(app) {
    app.customFields.register({
      name: 'jodit',
      type: 'richtext',
      intlLabel: { id: 'jodit.label', defaultMessage: 'Rich text (Jodit)' },
      intlDescription: { id: 'jodit.description', defaultMessage: 'HTML with Media Library images' },
      components: { Input: () => import('./RichTextInput.jsx') },
    });
  },
};
