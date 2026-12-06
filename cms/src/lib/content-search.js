'use strict';

const { isCustomApiToken } = require('./reader-tokens');
const MAX_RESULTS = 500;
const RECENT_ROW_ID_WINDOW = 50_000;
const MAX_ACTIVE_SEARCHES = 2;
let activeSearches = 0;

const segmenter = new Intl.Segmenter(undefined, { granularity: 'word' });

function normalizeTerm(value) {
  return value.normalize('NFC').replace(/\u200B/g, '').replace(/\s+/g, ' ').trim();
}

function searchPattern(term) {
  return '%' + term.replace(/[!%_]/g, '!$&') + '%';
}

function sanitizeData(data) {
  if (Array.isArray(data)) return data.map(sanitizeData);
  if (!data || typeof data !== 'object') return data;
  return Object.fromEntries(Object.entries(data).flatMap(([key, value]) => {
    if (['password', 'resetPasswordToken', 'registrationToken', 'email'].includes(key)) return [];
    if (key === 'createdBy' || key === 'updatedBy') {
      return [[key, value && { id: value.id, firstname: value.firstname, lastname: value.lastname }]];
    }
    return [[key, sanitizeData(value)]];
  }));
}

function createSearch({ table, body, uid, populate, includeSearchText = false }) {
  const title = 'normalize_devotional_search("title")';
  const text = `normalize_devotional_html("${body}")`;
  const contains = `(${title} ILIKE ? ESCAPE '!' OR ${text} ILIKE ? ESCAPE '!')`;
  const segmentPatterns = terms => terms.flatMap(term => [searchPattern(term), searchPattern(term)]);

  return async function search(ctx) {
    if (!isCustomApiToken(ctx)) return ctx.forbidden('A scoped search token is required');
    const page = Math.min(1_000_000, Math.max(1, parseInt(ctx.query.page, 10) || 1));
    const pageSize = Math.min(25, Math.max(1, parseInt(ctx.query.pageSize, 10) || 25));
    const offset = (page - 1) * pageSize;
    const response = (data = [], total = 0) => ({
      data,
      meta: { pagination: { page, pageSize, pageCount: Math.ceil(total / pageSize), total } },
    });
    const rawTerm = ctx.query.search || ctx.query.query;
    if (rawTerm === undefined || rawTerm === '') return response();
    if (typeof rawTerm !== 'string' || rawTerm.length > 160) return ctx.badRequest('Invalid search term');

    const phrase = normalizeTerm(rawTerm);
    if (!phrase || offset >= MAX_RESULTS) return response();

    const terms = [...new Set([...segmenter.segment(rawTerm.replace(/\u200B/g, ' '))]
      .filter(segment => segment.isWordLike)
      .map(segment => normalizeTerm(segment.segment)))].slice(0, 8);
    const useSegments = terms.length > 1;
    const match = useSegments ? `(${contains} OR (${terms.map(() => contains).join(' AND ')}))` : contains;
    const phraseParams = segmentPatterns([phrase]);
    const matchParams = useSegments ? [...phraseParams, ...segmentPatterns(terms)] : phraseParams;
    if (activeSearches >= MAX_ACTIVE_SEARCHES) return ctx.send({ error: { status: 503, message: 'Search is busy' } }, 503);
    activeSearches++;
    try {
      return await strapi.db.transaction(async ({ trx }) => {
        // Applies also to Strapi's document and relation queries in this transaction.
        await trx.raw("SET LOCAL statement_timeout = '750ms'");
        const rows = await trx(table)
          .select('document_id')
          // Bound the searchable corpus before matching or ranking. The primary
          // key also lets PostgreSQL find this high-water mark without a scan.
          .whereRaw('id > (SELECT max(id) FROM ??) - ?', [table, RECENT_ROW_ID_WINDOW])
          .whereNotNull('published_at')
          .whereRaw(match, matchParams)
          .orderByRaw(`CASE WHEN ${contains} THEN 0 ELSE 1 END, published_at DESC, id DESC`, phraseParams)
          .limit(MAX_RESULTS);
        const documentIds = rows.slice(offset, offset + pageSize).map(row => row.document_id);
        if (!documentIds.length) return response([], rows.length);

        const entries = await strapi.documents(uid).findMany({
          filters: { documentId: { $in: documentIds } },
          status: 'published',
          populate: {
            ...populate,
            tags: { fields: ['Name', 'Slug'] },
            categories: { fields: ['Name', 'slug'] },
            authors: { fields: ['Name', 'Slug'] },
          },
        });
        const byId = new Map(entries.map(entry => [entry.documentId, sanitizeData(entry)]));
        if (includeSearchText && entries.length) {
          // Use the same SQL expression as the match for the entries on this page.
          const excerpts = await trx(table)
            .select('document_id', trx.raw(`${text} AS search_text`))
            .whereIn('id', entries.map(entry => entry.id));
          for (const row of excerpts) byId.get(row.document_id).searchText = row.search_text;
        }
        return response(documentIds.map(id => byId.get(id)).filter(Boolean), rows.length);
      });
    } catch (error) {
      if (error.code === '57014') return ctx.send({ error: { status: 503, message: 'Search deadline exceeded' } }, 503);
      throw error;
    } finally {
      activeSearches--;
    }
  };
}

module.exports = { createSearch };
