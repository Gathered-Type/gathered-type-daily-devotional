import { launch } from './setup/runner.mjs'
import { execFileSync } from 'node:child_process'
launch({
  id: 'devotional',
  uploads: 'cms/public/uploads',
  files: ['.env', 'cms/.env', 'web/.env.local'],
  guard: ['.postgres-data'],
  ports: { web: 3460, cms: 1340, db: 5440 },
  options: ['timezone', 'locale'],
  locales: ['en', 'km'],
  tools: ['pnpm', 'npm'],
  compose: ['-f', 'docker-compose.yml'],
  configure({ web, cms, db }, { timezone = 'UTC', locale = 'en' }) {
    execFileSync(process.execPath, ['scripts/setup-local.mjs', timezone, locale], {
      env: { GTDD_READER_PORT: String(web), GTDD_CMS_PORT: String(cms), GTDD_POSTGRES_PORT: String(db) },
      stdio: 'ignore',
    })
  },
  async install(run) {
    await run('Installing Strapi', ['npm', 'ci', '--no-audit', '--no-fund'], { cwd: 'cms' })
    await run('Installing reader', ['pnpm', 'install', '--frozen-lockfile'], { cwd: 'web' })
  },
  prepare: ({ run }) =>
    run(
      'Connecting the reader',
      ['npm', 'run', 'tokens:reader', '--', '--write-env', '../web/.env.local'],
      { cwd: 'cms' },
    ),
  async start({ run, ports }) {
    await run('Starting Strapi', ['npm', 'run', 'dev'], { cwd: 'cms', service: true })
    await run(
      'Starting reader',
      ['pnpm', 'exec', 'next', 'dev', '-H', '127.0.0.1', '-p', String(ports.web)],
      { cwd: 'web', service: true },
    )
  },
  checks: ({ web, cms }) => [
    ['CMS health', cms, '/_health', 204],
    ['Strapi', cms, '/admin'],
    ['Reader health', web, '/api/health'],
    ['Reader', web, '/'],
  ],
  next: 'Create your first administrator in Strapi and publish a dated reading. Check its date on the reader.',
})
