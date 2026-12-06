'use strict';

const { readFileSync, writeFileSync, renameSync, rmSync } = require('node:fs');
const { randomUUID } = require('node:crypto');
const { createStrapi, compileStrapi } = require('@strapi/strapi');
const { issueReaderTokens } = require('../src/lib/reader-tokens');

async function main() {
  const [option, destination, extra] = process.argv.slice(2);
  if (option && (option !== '--write-env' || !destination || extra)) {
    throw new Error('Usage: npm run tokens:reader -- [--write-env path]');
  }
  let env;
  if (destination) {
    env = readFileSync(destination, 'utf8');
    for (const key of ['STRAPI_API_KEY', 'STRAPI_WRITE_API_KEY']) {
      if (!new RegExp('^' + key + '=.*$', 'm').test(env)) throw new Error('Missing ' + key + ' in environment file');
    }
  }

  process.env.STRAPI_TELEMETRY_DISABLED ||= 'true';
  const app = createStrapi(await compileStrapi());
  try {
    await app.load();
    const credentials = await issueReaderTokens(app);
    for (const [key, value] of Object.entries(credentials)) {
      if (destination) env = env.replace(new RegExp('^' + key + '=.*$', 'm'), () => key + '=' + value);
      else console.log(`${key}=${value}`);
    }
    if (destination) {
      const temporary = destination + '.' + randomUUID();
      try {
        writeFileSync(temporary, env, { flag: 'wx', mode: 0o600 });
        renameSync(temporary, destination);
      } finally {
        rmSync(temporary, { force: true });
      }
      console.log('Reader tokens written to ' + destination);
    }
  } finally {
    await app.destroy();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
