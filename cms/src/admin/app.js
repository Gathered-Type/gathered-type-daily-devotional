import { getPluginPresets } from '@_sh/strapi-plugin-ckeditor';

export default {
  register() {
    const key = process.env.STRAPI_ADMIN_CKEDITOR_LICENSE_KEY || 'GPL';
    const presets = getPluginPresets();
    for (const preset of Object.values(presets)) {
      preset.editorConfig.licenseKey = key;
    }
    const { editorConfig } = presets.defaultHtml;
    editorConfig.removePlugins = [...(editorConfig.removePlugins || []), 'MediaEmbed', 'HtmlEmbed'];
    editorConfig.toolbar = editorConfig.toolbar.filter(item => item !== 'mediaEmbed' && item !== 'htmlEmbed');
  },
};
