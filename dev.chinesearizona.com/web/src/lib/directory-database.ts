import 'server-only';

import { lstatSync } from 'node:fs';
import { dirname, isAbsolute } from 'node:path';
import { randomBytes } from 'node:crypto';
import { PostgrestClient } from '@supabase/postgrest-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Agent, fetch as socketFetch } from 'undici';

import { isReadOnlyDirectory } from '@/lib/directory-mode';
import { getSupabaseClient, getSupabaseServiceClient, isSupabaseServiceConfigured, probeSupabase } from '@/lib/supabase';

// The data API never handles auth sessions or object storage. Local mode
// deliberately has no remote fallback, even when legacy credentials remain.
type DataClient = Pick<SupabaseClient, 'from' | 'rpc'>;
const socketOrigin = 'http://localhost';
const ephemeralVisitorKey = randomBytes(32);
let connection: { socket: string; agent: Agent; client: DataClient } | undefined;

export function isLocalDirectory() {
  return process.env.DIRECTORY_SOURCE === 'local';
}

export function visitorDigestKey() {
  return process.env.DIRECTORY_VISITOR_KEY ||
    (!isLocalDirectory() && process.env.SUPABASE_SERVICE_ROLE_KEY) || ephemeralVisitorKey;
}

// The socket grants privileged access. Only accept a socket and private
// parent directory owned by the current service user. Never dial a TCP URL.
function privateSocket(): string | undefined {
  const socket = process.env.DIRECTORY_REST_SOCKET;
  if (!socket || !isAbsolute(socket) || !process.getuid) return;
  try {
    const parent = lstatSync(dirname(socket));
    const node = lstatSync(socket);
    if (!node.isSocket() || !parent.isDirectory() ||
        node.uid !== process.getuid() || parent.uid !== process.getuid() ||
        (node.mode & 0o077) !== 0 || (parent.mode & 0o077) !== 0) return;
    return socket;
  } catch {
    return;
  }
}

function localClient(): DataClient | null {
  const socket = privateSocket();
  if (!socket) return null;
  if (connection?.socket === socket) return connection.client;
  void connection?.agent.close();
  const agent = new Agent({ socketPath: socket, connections: 4, pipelining: 1,
    connectTimeout: 1500, headersTimeout: 5000, bodyTimeout: 5000 });
  const client = new PostgrestClient(socketOrigin, {
    fetch: async (input, options) => {
      const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
      if (url.origin !== socketOrigin || url.username || url.password) throw new Error('Invalid local data destination.');
      const headers = new Headers(options?.headers);
      headers.delete('authorization');
      headers.delete('apikey');
      // PostgREST sends JSON strings. A redirect, arbitrary body or supplied
      // browser credential must never be forwarded to a privileged service.
      if (options?.body != null && typeof options.body !== 'string') throw new Error('Unexpected data request.');
      const timeout = AbortSignal.timeout(6500);
      const response = await socketFetch(url, {
        method: options?.method, body: options?.body, headers: Object.fromEntries(headers),
        signal: options?.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
        redirect: 'error', dispatcher: agent,
      });
      return response as unknown as Response;
    },
  });
  connection = { socket, agent, client };
  return client;
}

export function getDataServiceClient(): DataClient | null {
  if (isReadOnlyDirectory()) return null;
  return isLocalDirectory() ? localClient() : getSupabaseServiceClient();
}

export function getPublicDataClient(): DataClient | null {
  if (isReadOnlyDirectory()) return null;
  // No browser or anonymous PostgREST role exists in local mode. Queries
  // still apply all application visibility rules and select public columns.
  return isLocalDirectory() ? localClient() : getSupabaseClient();
}

export function isDataServiceConfigured() {
  if (isReadOnlyDirectory()) return false;
  return isLocalDirectory() ? Boolean(privateSocket()) : isSupabaseServiceConfigured();
}

export async function probeDirectoryDatabase() {
  if (isReadOnlyDirectory()) return { ok: false, message: 'Directory changes are paused.' };
  if (!isLocalDirectory()) return probeSupabase('businesses');
  try {
    const client = localClient();
    if (client) {
      const { data, error } = await client.from('businesses')
        .select('slug,category:business_categories!inner(slug)').eq('status', 'live')
        .limit(1).abortSignal(AbortSignal.timeout(2500));
      if (!error && data?.[0]?.slug) return { ok: true, message: 'Local PostgreSQL returned a directory listing.' };
    }
  } catch {
    // Never publish a filesystem path, database error or SQL in the probe.
  }
  return { ok: false, message: 'The local directory database is unavailable or empty.' };
}

export async function probeLocalDirectoryWrites() {
  if (!isLocalDirectory()) return false;
  try {
    const client = localClient();
    if (!client) return false;
    const { data, error } = await client.rpc('directory_write_ready', {})
      .abortSignal(AbortSignal.timeout(2500));
    return !error && data === true;
  } catch {
    return false;
  }
}
