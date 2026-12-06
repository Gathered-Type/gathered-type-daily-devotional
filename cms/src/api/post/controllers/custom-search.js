'use strict';

const { createSearch } = require('../../../lib/content-search');

module.exports = {
  searchPosts: createSearch({
    table: 'posts',
    body: 'devotional',
    includeSearchText: true,
    uid: 'api::post.post',
    populate: { FeaturedImage: true, MP3Audio: true },
  }),
};
