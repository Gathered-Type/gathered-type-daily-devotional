'use strict';

const { isCustomApiToken } = require('./reader-tokens');

const post = 'api::post.post';
const resource = 'api::resource.resource';
const counters = {
  [post]: { views: 'views', 'audio-plays': 'audio_plays' },
  [resource]: { downloads: 'download_count' },
};
const counterFields = { [post]: ['Views', 'AudioPlays'], [resource]: ['DownloadCount'] };
const documentWrites = new Set(['update', 'publish', 'unpublish', 'discardDraft', 'delete']);

async function lockDocument(trx, uid, documentId) {
  // Strapi replaces the published row on republish. Use a transaction lock
  // keyed to the document so a publish cannot copy counters from a stale draft.
  await trx.raw('select pg_advisory_xact_lock(hashtext(?), hashtext(?))', [uid, documentId]);
}

function collection(strapi, trx, uid, documentId) {
  return trx(strapi.db.metadata.get(uid).tableName).where({ document_id: documentId });
}

function registerReaderCounters(strapi) {
  strapi.documents.use(async (ctx, next) => {
    if (!Object.hasOwn(counters, ctx.uid)) return next();
    if (['create', 'update'].includes(ctx.action) && ctx.params.data) {
      for (const field of counterFields[ctx.uid]) delete ctx.params.data[field];
    }
    const documentId = ctx.params.documentId;
    const lock = documentId && documentWrites.has(ctx.action);
    const publish = ctx.uid === post && (ctx.action === 'publish' ||
      (['create', 'update'].includes(ctx.action) && ctx.params.status === 'published'));
    if (!lock && !publish) return next();

    return strapi.db.transaction(async ({ trx }) => {
      if (lock) await lockDocument(trx, ctx.uid, documentId);
      const result = await next();
      if (publish) {
        const entries = result?.entries ?? [result];
        for (const entry of entries) {
          if (!entry?.publishedAt || entry.DatePublished) continue;
          // Match Strapi's datetime writes. pg discards the offset if an ISO
          // string is cast directly to timestamp without time zone.
          await collection(strapi, trx, post, entry.documentId)
            .whereNull('date_published').update({ date_published: new Date(entry.publishedAt) });
          if (Object.hasOwn(entry, 'DatePublished')) entry.DatePublished = entry.publishedAt;
        }
      }
      return result;
    });
  });
}

function createCounterHandler(strapi, uid) {
  return async ctx => {
    // Custom API tokens also need the individual route's Strapi permission.
    if (!isCustomApiToken(ctx)) return ctx.forbidden();
    const { id, counter } = ctx.params;
    if (!/^[a-z0-9-]{1,64}$/i.test(id) || !Object.hasOwn(counters[uid], counter)) return ctx.notFound();
    const column = counters[uid][counter];
    const updated = await strapi.db.transaction(async ({ trx }) => {
      await lockDocument(trx, uid, id);
      const rows = () => collection(strapi, trx, uid, id);
      const published = await rows().whereNotNull('published_at').first(column);
      if (!published) return false;
      // Increment the published total in PostgreSQL and mirror it into the
      // draft, preserving the aggregate through the next editorial publish.
      const [total] = await rows().whereNotNull('published_at')
        .update({ [column]: trx.raw('least(coalesce(??, 0)::bigint + 1, 2147483647)', [column]) }, [column]);
      await rows().whereNull('published_at').update({ [column]: total[column] });
      return true;
    });
    if (!updated) return ctx.notFound();
    ctx.status = 204;
  };
}

module.exports = { createCounterHandler, registerReaderCounters };
