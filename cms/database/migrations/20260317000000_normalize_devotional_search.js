'use strict';

const { installSearchFunctions } = require('../../src/lib/search-schema');

async function up(knex) {
  // Install the same functions on databases that already ran the original migration.
  await installSearchFunctions(knex);
}

async function down() {}

module.exports = { up, down };
