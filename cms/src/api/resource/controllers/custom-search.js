'use strict';

const { createSearch } = require('../../../lib/content-search');

module.exports = {
  searchResources: createSearch({
    table: 'resources',
    body: 'description',
    uid: 'api::resource.resource',
    populate: { FeaturedImage: true, EbookPDF: true, SecondaryImage: true },
  }),
};
