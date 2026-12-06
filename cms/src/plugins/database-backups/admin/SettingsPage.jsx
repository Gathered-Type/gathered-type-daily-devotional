import React, { useEffect, useState } from 'react';
import { Layouts, Page, useAuth, useFetchClient } from '@strapi/strapi/admin';
import {
  Alert, Box, Button, Field, Flex, NumberInput, SingleSelect, SingleSelectOption,
  Table, Tbody, Td, Th, Thead, Tr, Typography,
} from '@strapi/design-system';
import { permissions, title } from './constants';

const endpoint = '/database-backups';
const frequencies = { off: 'Off', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' };
const formatDate = value => new Date(value).toLocaleString();
function formatSize(bytes) {
  const [unit, divisor] = bytes >= 1e9 ? ['gigabyte', 1e9] :
    bytes >= 1e6 ? ['megabyte', 1e6] : bytes >= 1e3 ? ['kilobyte', 1e3] : ['byte', 1];
  return new Intl.NumberFormat(undefined, { style: 'unit', unit, maximumFractionDigits: 1 }).format(bytes / divisor);
}

function StatusLine({ label, children }) {
  return (
    <Flex gap={2} alignItems="baseline" wrap="wrap">
      <Typography fontWeight="semiBold">{label}</Typography>
      <Typography textColor="neutral700">{children}</Typography>
    </Flex>
  );
}

function RecentRuns({ runs }) {
  return (
    <Flex direction="column" alignItems="stretch" gap={3}>
      <Typography variant="delta" tag="h2">Recent runs</Typography>
      {runs.length ? (
        <Box overflow="auto">
          <Table colCount={4} rowCount={runs.length + 1}>
            <Thead>
              <Tr>
                {['Started', 'Trigger', 'Result', 'Details'].map(label => (
                  <Th key={label}><Typography variant="sigma">{label}</Typography></Th>
                ))}
              </Tr>
            </Thead>
            <Tbody>
              {runs.map(run => (
                <Tr key={run.id}>
                  <Td><Typography>{formatDate(run.startedAt)}</Typography></Td>
                  <Td><Typography>{run.trigger === 'manual' ? 'Manual' : 'Scheduled'}</Typography></Td>
                  <Td><Typography>{run.status === 'succeeded' ? 'Succeeded' : 'Failed'}</Typography></Td>
                  <Td><Typography>{run.error ?? (formatSize(run.bytes) + (run.warning ? ' · ' + run.warning : ''))}</Typography></Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Box>
      ) : <Typography textColor="neutral600">No completed backups yet.</Typography>}
    </Flex>
  );
}

function BackupSettings() {
  const { get, put, post } = useFetchClient();
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(null);
  const [tracked, setTracked] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    if (busy) return undefined;
    const controller = new AbortController();
    let timer;
    async function refresh() {
      let delay = 15000;
      try {
        const reply = await get(endpoint, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setData(reply.data);
        setLoadFailed(false);
        if (reply.data.running || (tracked && !reply.data.history.some(run => run.id === tracked))) delay = 2000;
      } catch {
        if (!controller.signal.aborted) setLoadFailed(true);
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, delay);
      }
    }
    refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [get, busy, tracked]);

  if (!data) return loadFailed ? <Page.Error /> : <Page.Loading />;

  const settings = draft ?? data.settings;
  const retentionValid = Number.isInteger(settings.retention) && settings.retention >= 1 && settings.retention <= 365;
  const dirty = settings.frequency !== data.settings.frequency || settings.retention !== data.settings.retention;
  const result = tracked && data.history.find(run => run.id === tracked);
  const pending = tracked && !result && (!data.running || data.running.id === tracked);
  const manualDisabled = !data.storage.configured || Boolean(busy || pending || data.running || loadFailed);

  async function save(event) {
    event.preventDefault();
    if (!retentionValid || !dirty || busy) return;
    setBusy('save');
    setMessage(null);
    try {
      const reply = await put(endpoint, settings);
      setData(reply.data);
      setDraft(null);
      setMessage({ variant: 'success', title: 'Backup settings saved.' });
    } catch {
      setMessage({ variant: 'danger', title: 'Could not save backup settings.' });
    } finally {
      setBusy(null);
    }
  }

  async function runNow() {
    if (manualDisabled) return;
    setBusy('run');
    setMessage(null);
    setTracked(null);
    try {
      const reply = await post(endpoint + '/run', {});
      setTracked(reply.data.id);
    } catch (error) {
      const status = error.status ?? error.response?.status;
      setMessage({
        variant: status === 409 ? 'warning' : 'danger',
        title: status === 409 ? 'A backup is already running.' : 'Could not start the backup.',
      });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Page.Main>
      <Page.Title>{title}</Page.Title>
      <Layouts.Header title={title} primaryAction={
        <Button onClick={runNow} disabled={manualDisabled} loading={busy === 'run'}>Back up now</Button>
      } />
      <Layouts.Content>
        <Flex direction="column" alignItems="stretch" gap={5}>
          {!data.storage.configured && (
            <Alert variant="warning" title="Backup storage is not configured" closeLabel="Close">
              {data.storage.error ?? ('Set ' + data.storage.missing.join(', ') + ' on the CMS server.')}
            </Alert>
          )}
          {loadFailed && <Alert variant="warning" title="Could not refresh backup status" closeLabel="Close">Retrying automatically.</Alert>}
          {message && (
            <Alert {...message} closeLabel="Dismiss" onClose={() => setMessage(null)}>{null}</Alert>
          )}
          {result && (
            <Alert variant={result.error ? 'danger' : result.warning ? 'warning' : 'success'}
              title={result.error ? 'Backup failed' : 'Backup completed'} closeLabel="Dismiss" onClose={() => setTracked(null)}>
              {result.error ?? (formatSize(result.bytes) + (result.warning ? ' · ' + result.warning : ''))}
            </Alert>
          )}
          <Box background="neutral0" borderColor="neutral200" hasRadius padding={5}>
            <form onSubmit={save}>
              <Flex direction="column" alignItems="stretch" gap={4}>
                <Typography variant="delta" tag="h2">Backup schedule</Typography>
                <Flex gap={4} alignItems="start" wrap="wrap">
                  <Field.Root name="frequency">
                    <Field.Label>Frequency</Field.Label>
                    <SingleSelect value={settings.frequency} onChange={frequency => setDraft({ ...settings, frequency })}>
                      {Object.entries(frequencies).map(([value, label]) => (
                        <SingleSelectOption key={value} value={value}>{label}</SingleSelectOption>
                      ))}
                    </SingleSelect>
                  </Field.Root>
                  <Field.Root name="retention" error={retentionValid ? undefined : 'Enter a whole number from 1 to 365.'}>
                    <Field.Label>Backups to keep</Field.Label>
                    <NumberInput value={settings.retention} onValueChange={retention => setDraft({ ...settings, retention })} />
                    <Field.Error />
                  </Field.Root>
                </Flex>
                <Flex><Button type="submit" disabled={!dirty || !retentionValid || Boolean(busy)} loading={busy === 'save'}>Save</Button></Flex>
              </Flex>
            </form>
          </Box>
          <Box background="neutral0" borderColor="neutral200" hasRadius padding={5}>
            <Flex direction="column" alignItems="stretch" gap={3} aria-live="polite">
              <Typography variant="delta" tag="h2">Backup status</Typography>
              <StatusLine label="Storage">{data.storage.configured ? 'Configured' : 'Not configured'}</StatusLine>
              {(data.running || pending) && <StatusLine label="Current run">In progress</StatusLine>}
              <StatusLine label="Last successful backup">
                {data.lastSuccess ? formatDate(data.lastSuccess.finishedAt) + ' · ' + formatSize(data.lastSuccess.bytes) : 'None yet'}
              </StatusLine>
              <StatusLine label="Last failure">
                {data.lastFailure ? formatDate(data.lastFailure.finishedAt) + ' · ' + data.lastFailure.error : 'None'}
              </StatusLine>
              <StatusLine label="Next backup due">
                {data.nextDue ? (Date.parse(data.nextDue) <= Date.now() ? 'Due now' : formatDate(data.nextDue)) : 'Scheduling paused'}
              </StatusLine>
            </Flex>
          </Box>
          <RecentRuns runs={data.history} />
        </Flex>
      </Layouts.Content>
    </Page.Main>
  );
}

export default function SettingsPage() {
  const isSuperAdmin = useAuth('DatabaseBackupSettings', ({ user }) =>
    user?.roles?.some(role => role.code === 'strapi-super-admin'));
  if (!isSuperAdmin) return <Page.NoPermissions />;
  return <Page.Protect permissions={permissions}><BackupSettings /></Page.Protect>;
}
