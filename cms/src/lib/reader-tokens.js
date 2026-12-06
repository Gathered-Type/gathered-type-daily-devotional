'use strict';

const models = ['post', 'resource', 'author', 'tag', 'category'];
const readerPermissions = [...models.flatMap(model => [
  `api::${model}.${model}.find`,
  `api::${model}.${model}.findOne`,
]), 'api::post.custom-search.searchPosts', 'api::resource.custom-search.searchResources'];

function isCustomApiToken(ctx) {
  const { strategy, credentials } = ctx.state.auth ?? {};
  return strategy?.name === 'content-api-token' && credentials?.type === 'custom';
}

async function issueReaderTokens(strapi) {
  const tokens = strapi.service('admin::api-token-content-api');
  return strapi.db.transaction(async () => {
    const read = await tokens.create({
      name: 'Devotional reader',
      description: 'Published reader content',
      type: 'custom',
      lifespan: null,
      permissions: readerPermissions,
    });
    const counters = await tokens.create({
      name: 'Devotional counters',
      description: 'Increment published post views and audio plays, and resource downloads',
      type: 'custom',
      lifespan: null,
      permissions: ['api::post.post.incrementCounter', 'api::resource.resource.incrementCounter'],
    });
    return { STRAPI_API_KEY: read.accessKey, STRAPI_WRITE_API_KEY: counters.accessKey };
  });
}

module.exports = { isCustomApiToken, issueReaderTokens };
