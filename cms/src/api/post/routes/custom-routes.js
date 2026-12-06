module.exports = {
    routes: [
      {
        method: 'POST',
        path: '/posts/:id/counters/:counter',
        handler: 'post.incrementCounter',
        config: { auth: { scope: ['api::post.post.incrementCounter'] } },
      },
      {
        method: 'GET',
        path: '/posts/content-search',
        handler: 'custom-search.searchPosts',
        config: {
          auth: { scope: ['api::post.custom-search.searchPosts'] },
        },
      },
    ],
  };
