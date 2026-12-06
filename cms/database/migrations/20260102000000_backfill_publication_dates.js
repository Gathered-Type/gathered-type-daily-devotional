'use strict';

async function up(knex) {
  // Strapi runs user migrations before applying the content-type schema.
  if (!(await knex.schema.hasTable('posts')) ||
      !(await knex.schema.hasColumn('posts', 'date_published'))) return;

  await knex('posts')
    .whereNotNull('published_at')
    .whereNull('date_published')
    .update({ date_published: knex.ref('published_at') });
}

async function down() {
  // Backfilled dates cannot be distinguished from dates entered by an editor.
}

module.exports = { up, down };
