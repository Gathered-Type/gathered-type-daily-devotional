'use strict';

async function installSearchFunctions(db) {
  // SQL-standard bodies bind function dependencies even when PostgreSQL uses
  // a restricted search path while building or maintaining expression indexes.
  await db.raw(`
    CREATE OR REPLACE FUNCTION normalize_devotional_search(input_text text)
    RETURNS text LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
      RETURN btrim(regexp_replace(normalize(replace(input_text, U&'\\200B', ''), NFC), '[[:space:]]+', ' ', 'g'));

    -- Avoid question marks in raw SQL. Knex treats them as placeholders,
    -- including when they appear inside a quoted regular expression.
    CREATE OR REPLACE FUNCTION normalize_devotional_html(input_text text)
    RETURNS text LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
      RETURN normalize_devotional_search(replace(replace(regexp_replace(regexp_replace(
        input_text, '</{0,1}(p|div|br|li|ul|ol|blockquote|h[1-6])([[:space:]][^>]*|/{0,1})>', ' ', 'gi'),
        '<[^>]+>', '', 'g'), '&nbsp;', ' '), '&amp;', '&'));
  `);
}

async function ensureSearchIndexes(strapi) {
  try {
    // CREATE EXTENSION may require a privileged role on managed PostgreSQL.
    // Use a savepoint-free statement so a denial cannot abort Strapi's schema work.
    await strapi.db.connection.raw('CREATE EXTENSION IF NOT EXISTS pg_trgm');
  } catch (error) {
    if (!['42501', '0A000'].includes(error.code)) throw error;
    strapi.log.warn('[search] pg_trgm unavailable. Enable it on PostgreSQL to add search indexes.');
    return;
  }
  await strapi.db.connection.raw(`
    CREATE INDEX IF NOT EXISTS idx_devotional_posts_title_trgm
      ON posts USING GIN (normalize_devotional_search(title) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS idx_devotional_posts_body_trgm
      ON posts USING GIN (normalize_devotional_html(devotional) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS idx_devotional_resources_title_trgm
      ON resources USING GIN (normalize_devotional_search(title) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS idx_devotional_resources_body_trgm
      ON resources USING GIN (normalize_devotional_html(description) gin_trgm_ops);
  `);
}

module.exports = { installSearchFunctions, ensureSearchIndexes };
