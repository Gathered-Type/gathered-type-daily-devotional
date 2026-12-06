'use strict';

const { installSearchFunctions } = require('../../src/lib/search-schema');

async function up(knex) {
  await installSearchFunctions(knex);
}

async function down() {
  // Search functions are shared by both collections and their indexes.
}

module.exports = { up, down };
