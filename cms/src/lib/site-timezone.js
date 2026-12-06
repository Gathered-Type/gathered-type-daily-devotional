'use strict';

function getSiteTimezone(value = process.env.SITE_TIMEZONE || 'UTC') {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    if (!/^[a-z][a-z0-9/_+\-]*$/i.test(value)) throw new RangeError();
    return value;
  } catch {
    throw new Error('SITE_TIMEZONE must be an IANA timezone such as UTC or America/New_York');
  }
}

module.exports = { getSiteTimezone };
