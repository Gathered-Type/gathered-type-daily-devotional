module.exports = {
    routes: [
      {
        method: 'POST',
        path: '/resources/:id/counters/:counter',
        handler: 'resource.incrementCounter',
        config: { auth: { scope: ['api::resource.resource.incrementCounter'] } },
      },
      {
        method: 'GET',
        path: '/resources/content-search',
        handler: 'custom-search.searchResources',
        config: {
          auth: { scope: ['api::resource.custom-search.searchResources'] },
        },
      },
    ],
  };
