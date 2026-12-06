'use strict';

const { ApplicationError } = require('@strapi/utils').errors;

function sanitizeSlug({ params: { data } }) {
  if (!data.Slug) return;

  const slug = data.Slug
    .normalize('NFC')
    .replace(/\u200B/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/\./g, '')
    .toLowerCase();
  const word = /^[\p{L}\p{N}][\p{L}\p{M}\p{N}]*$/u;
  if (!slug.split('-').every(part => word.test(part))) {
    throw new ApplicationError('Invalid Slug. Use letters, digits, and hyphens between words.');
  }
  data.Slug = slug;
}

module.exports = { beforeCreate: sanitizeSlug, beforeUpdate: sanitizeSlug };
