# Run Gathered Type Daily Devotional with Docker Compose

This bundle runs the whole project on one server from published images: PostgreSQL, the CMS where editors write, and the reader site. Nothing is built on the server.

| Image | What it is |
| --- | --- |
| `ghcr.io/gathered-type/gathered-type-daily-devotional-cms` | The Strapi CMS and its admin panel |
| `ghcr.io/gathered-type/gathered-type-daily-devotional-web` | The reader site |

Both images run on Intel and ARM servers. The same images serve every installation: all settings are read from `.env` when the containers start.

## What you need

- A server with Docker and Docker Compose v2. Plan for about 1.5 GB of memory for the three services.
- Two addresses, one for readers and one for the CMS, such as `https://devotional.example.org` and `https://cms.example.org`. Each service needs its own address with no path after it.
- A reverse proxy with HTTPS in front, such as Caddy, Traefik or nginx. The bundle listens on `127.0.0.1` only, so nothing is reachable from outside until the proxy forwards to it.

## First start

1. Download the two files into a new folder. Each [release](https://github.com/Gathered-Type/gathered-type-daily-devotional/releases) attaches the same files as `docker-compose.yml` and `compose.env.example`.

   ```sh
   mkdir daily-devotional && cd daily-devotional
   base=https://raw.githubusercontent.com/Gathered-Type/gathered-type-daily-devotional/main/deploy/compose
   curl -fsSLO "$base/docker-compose.yml"
   curl -fsSL "$base/.env.example" -o .env
   ```

2. Fill in `.env`. Set the two addresses, the language and the time zone. Give every secret its own value from `openssl rand -hex 32`. `APP_KEYS` takes two of them with a comma between.

3. Create the reader tokens. This also starts PostgreSQL and prepares the empty database. Paste the two lines it prints into `.env`, replacing the empty `STRAPI_API_KEY=` and `STRAPI_WRITE_API_KEY=` lines.

   ```sh
   docker compose run --rm -T cms npm run --silent tokens:reader | grep '^STRAPI_'
   ```

4. Create the first administrator. The command asks for an email address, a password and a name. Do this before the CMS is reachable: on a database with no administrator, the first visitor to the admin panel can register as one.

   ```sh
   docker compose run --rm cms npm run --silent strapi -- admin:create-user
   ```

5. Start everything and wait until it is healthy.

   ```sh
   docker compose up -d --wait
   ```

6. Point the reverse proxy at the two ports from `.env`: the reader address to `127.0.0.1:3460` and the CMS address to `127.0.0.1:1340`. Let the proxy pass the usual forwarded headers. For uploads, allow request bodies up to 50 MB on the CMS address.

7. Open the CMS address followed by `/admin`, sign in and publish a devotional. The reader shows it within a minute.

To check the services from the server itself:

```sh
curl -fsS http://127.0.0.1:3460/api/health
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:1340/_health   # prints 204
```

To try the bundle on your own computer without a proxy, set `NEXT_PUBLIC_SERVER_URL=http://127.0.0.1:3460` and `CMS_PUBLIC_URL=http://127.0.0.1:1340` and open those addresses. Use the HTTPS addresses for a real site.

## Change a setting

Edit `.env` and run `docker compose up -d` again. Compose restarts the service whose settings changed. Nothing needs rebuilding, including after a change of address, language, name or time zone. [The reader settings](https://github.com/Gathered-Type/gathered-type-daily-devotional/blob/main/web/README.md#configure-the-reader) and [the CMS settings](https://github.com/Gathered-Type/gathered-type-daily-devotional/blob/main/cms/README.md#environment) are described in full in their own guides. A setting that is not listed in `docker-compose.yml` does not reach a container until you add it there.

## How the pieces reach each other

- The reader fetches content from the CMS at `http://cms:1340`, inside the Compose network.
- When something is published, the CMS tells the reader at `http://web:3460`, also inside the Compose network, so the site refreshes without waiting. `REVALIDATE_SECRET` signs that message.
- Browsers load images and downloads from the public CMS address, `CMS_PUBLIC_URL`. The reader also fetches images from that address to resize them, so the server must be able to reach its own public CMS address.
- Run one CMS container per database. It owns scheduled publishing and the refresh messages.

## Upgrade to a new release

1. Back up the database and uploads as described below.
2. Change `DEVOTIONAL_TAG` in `.env` to the new version.
3. Pull and restart.

   ```sh
   docker compose pull
   docker compose up -d --wait
   ```

The CMS applies its own database changes when it starts. Read the release notes first: when they say the reader's permissions changed, create new reader tokens with the command from the first start, put them in `.env`, run `docker compose up -d`, and delete the old tokens in the CMS under **Settings → API Tokens**.

To move back, restore the backup and set `DEVOTIONAL_TAG` to the earlier version. An older CMS does not undo database changes made by a newer one.

## Check that an image is genuine

Every release image is signed by the release workflow of this repository. With [Cosign](https://docs.sigstore.dev/cosign/system_config/installation/) installed:

```sh
version=0.1.0
for image in cms web; do
  cosign verify \
    --certificate-identity "https://github.com/Gathered-Type/gathered-type-daily-devotional/.github/workflows/release.yml@refs/tags/v${version}" \
    --certificate-oidc-issuer https://token.actions.githubusercontent.com \
    "ghcr.io/gathered-type/gathered-type-daily-devotional-${image}:${version}"
done
```

## Back up

Three things hold your installation. Keep copies of all three away from the server.

- **The database**, in the `pgdata` volume. It holds every devotional, resource and account.

  ```sh
  docker compose exec -T postgres pg_dump -U devotional -Fc devotional > devotional.dump
  ```

- **Uploaded files**, in the `uploads` volume, unless you store media in a bucket.

  ```sh
  docker compose cp cms:/opt/app/public/uploads ./uploads-backup
  ```

- **`.env`**. A restored database is only usable with the same CMS keys.

The CMS can also save the database on a schedule to a private bucket. Set the `BACKUP_S3_*` values in `.env`, restart, and choose the schedule in the CMS under **Settings → Database backups**. [The setup guide](https://github.com/Gathered-Type/gathered-type-daily-devotional/blob/main/docs/daily-devotional-setup.md#database-backups) has the details. Uploaded files are not part of those backups.

To restore on a fresh server, put `.env` and `docker-compose.yml` in place, then load the database and the files before starting the CMS:

```sh
docker compose up -d --wait postgres
docker compose exec -T postgres pg_restore -U devotional -d devotional --clean --if-exists --no-owner < devotional.dump
docker compose create cms
docker compose cp ./uploads-backup/. cms:/opt/app/public/uploads
docker compose up -d --wait
```

## Licenses

The project's own source is MIT licensed. The CMS image contains the built Strapi admin with CKEditor 5 in its GPL-2.0-or-later mode. If you hold a commercial CKEditor license, build your own CMS image with your key as described in the [CMS notices](https://github.com/Gathered-Type/gathered-type-daily-devotional/blob/main/cms/THIRD_PARTY_NOTICES.md). The [third-party notices](https://github.com/Gathered-Type/gathered-type-daily-devotional/blob/main/THIRD_PARTY_NOTICES.md) list what each image contains.
