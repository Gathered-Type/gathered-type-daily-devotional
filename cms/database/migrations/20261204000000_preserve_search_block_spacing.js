'use strict';

const { installSearchFunctions } = require('../../src/lib/search-schema');

async function up(knex) {
  await installSearchFunctions(knex);
  // Bootstrap rebuilds these indexes using the corrected function and
  // retains its fallback for databases without pg_trgm.
  await knex.raw('DROP INDEX IF EXISTS idx_devotional_posts_body_trgm, idx_devotional_resources_body_trgm');
}

async function down() {}

module.exports = { up, down };
