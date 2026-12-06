'use strict';

const { Readable } = require('node:stream');
const { setTimeout: delay } = require('node:timers/promises');
const {
  S3Client, HeadObjectCommand, DeleteObjectCommand, ListObjectsV2Command,
  CreateMultipartUploadCommand, CompleteMultipartUploadCommand, AbortMultipartUploadCommand, PutObjectCommand,
} = require('@aws-sdk/client-s3');
const { Upload } = require('@aws-sdk/lib-storage');
const { BackupError, assertDumpVersion, dumpEnvironment, startDump } = require('./postgres');
const { objectKey, expiredKeys } = require('./settings');

const CLEANUP_TIMEOUT = 15000;

function createStorage({ endpoint, region, accessKeyId, secretAccessKey }) {
  return new S3Client({
    endpoint, region, credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true, requestChecksumCalculation: 'WHEN_REQUIRED',
    maxAttempts: 2,
  });
}

async function availableKey(client, bucket, prefix, database, time, signal) {
  // Multiple manual runs can start in one second. Never replace a previous backup.
  for (let offset = 0; offset < 60; offset++) {
    const Key = objectKey(prefix, database, new Date(time.getTime() + offset * 1000));
    try {
      await client.send(new HeadObjectCommand({ Bucket: bucket, Key }), { abortSignal: signal });
    } catch (error) {
      signal.throwIfAborted();
      if (error.$metadata?.httpStatusCode === 404) return Key;
      throw new BackupError('Could not check the destination. Check the backup bucket and its token permissions.');
    }
  }
  throw new BackupError('Could not find an unused backup object name.');
}

function unverifiedBackup(key) {
  return new BackupError(`Backup uploaded but could not be verified: ${key}`);
}

async function verifyObject(client, target, signal) {
  for (const wait of [0, 150, 300]) {
    if (signal.aborted) break;
    try {
      if (wait) await delay(wait, undefined, { signal });
      signal.throwIfAborted();
      const abortSignal = AbortSignal.any([signal, AbortSignal.timeout(5000)]);
      const head = await client.send(new HeadObjectCommand(target), { abortSignal });
      if (!abortSignal.aborted && Number.isSafeInteger(head.ContentLength) && head.ContentLength >= 0) {
        return head.ContentLength;
      }
    } catch {
      // Retry failed checks without removing the completed upload.
    }
  }
  throw unverifiedBackup(target.Key);
}

async function transfer({
  connection, query, client, options, time, signal,
  verifyVersion = assertDumpVersion, prepareEnvironment = dumpEnvironment,
  spawnDump = startDump,
}) {
  const { bucket: Bucket, prefix, accessKeyId, secretAccessKey } = options;
  const { database } = connection;
  let files;
  let upload;
  let dump;
  let target;
  let uploadId;
  let objectMayExist = false;
  let uploadCompleted = false;
  let emptyObject = false;
  const stopDump = () => {
    dump?.kill();
    dump?.stream.destroy();
  };
  signal.addEventListener('abort', stopDump, { once: true });

  try {
    signal.throwIfAborted();
    await verifyVersion(query, signal);
    files = await prepareEnvironment(connection);
    target = { Bucket, Key: await availableKey(client, Bucket, prefix, database, time, signal) };
    signal.throwIfAborted();
    dump = spawnDump(files.env, [accessKeyId, secretAccessKey]);
    // Withhold EOF until pg_dump closes successfully. Upload can send full parts
    // while pg_dump runs, but it cannot commit a truncated archive.
    const body = Readable.from((async function* () {
      yield* dump.stream;
      const error = await dump.closed;
      if (error) throw error;
    })(), { objectMode: false });

    const uploadClient = {
      config: client.config,
      async send(command) {
        const aborting = command instanceof AbortMultipartUploadCommand;
        const abortSignal = aborting ? AbortSignal.timeout(CLEANUP_TIMEOUT) : signal;
        abortSignal.throwIfAborted();
        const completing = command instanceof PutObjectCommand || command instanceof CompleteMultipartUploadCommand;
        if (completing) objectMayExist = true;
        const result = await client.send(command, { abortSignal });
        if (command instanceof CreateMultipartUploadCommand) uploadId = result.UploadId;
        if (completing) uploadCompleted = true;
        if (aborting || completing) uploadId = undefined;
        return result;
      },
    };
    upload = new Upload({
      client: uploadClient, params: { ...target, Body: body, ContentType: 'application/octet-stream' },
      leavePartsOnError: false, queueSize: 1, partSize: 16 * 1024 * 1024,
    });
    try {
      await upload.done();
    } catch (error) {
      if (uploadCompleted) throw unverifiedBackup(target.Key);
      signal.throwIfAborted();
      // The process may have exited before the SDK reported a stream failure.
      if (error instanceof BackupError) throw error;
      throw new BackupError('Backup upload failed. Check the backup bucket and its token permissions.');
    }
    const bytes = await verifyObject(client, target, signal);
    emptyObject = bytes === 0;
    if (emptyObject) throw new BackupError('The uploaded backup was empty.');
    return bytes;
  } catch (error) {
    stopDump();
    if (!uploadCompleted) await upload?.abort().catch(() => {});
    await dump?.closed;
    // The SDK aborts most failed uploads. Also handle failures in the completion
    // request, where the SDK can leave a multipart upload behind.
    const cleanup = [];
    if (uploadId) cleanup.push(new AbortMultipartUploadCommand({ ...target, UploadId: uploadId }));
    // A lost completion response can leave a valid committed object. Only an
    // explicitly empty object is safe to delete, including during recovery.
    if (!uploadCompleted && objectMayExist) {
      try {
        const head = await client.send(new HeadObjectCommand(target), { abortSignal: AbortSignal.timeout(5000) });
        emptyObject = head.ContentLength === 0;
      } catch {
        // The object may exist and be usable. Leave it in place.
      }
    }
    if (emptyObject) cleanup.push(new DeleteObjectCommand(target));
    const results = await Promise.allSettled(cleanup.map(command =>
      client.send(command, { abortSignal: AbortSignal.timeout(CLEANUP_TIMEOUT) })));
    if (results.some(result => result.status === 'rejected')) {
      const message = error instanceof BackupError ? error.message : 'Backup failed.';
      throw new BackupError(message + ' Storage cleanup also failed.');
    }
    throw error;
  } finally {
    signal.removeEventListener('abort', stopDump);
    try { await files?.remove(); } catch { /* TLS cleanup cannot invalidate a backup. */ }
  }
}

async function applyRetention(client, { bucket: Bucket, prefix }, database, retention, lockSignal) {
  const deadline = AbortSignal.timeout(30000);
  const signal = lockSignal ? AbortSignal.any([deadline, lockSignal]) : deadline;
  const keys = [];
  let ContinuationToken;
  do {
    signal.throwIfAborted();
    const page = await client.send(new ListObjectsV2Command({
      Bucket, Prefix: `${prefix}/${database}-`, ContinuationToken,
    }), { abortSignal: signal });
    keys.push(...(page.Contents ?? []).map(object => object.Key).filter(Boolean));
    ContinuationToken = page.NextContinuationToken;
  } while (ContinuationToken);
  for (const Key of expiredKeys(keys, prefix, database, retention)) {
    signal.throwIfAborted();
    await client.send(new DeleteObjectCommand({ Bucket, Key }), { abortSignal: signal });
  }
}

module.exports = { createStorage, transfer, applyRetention };
