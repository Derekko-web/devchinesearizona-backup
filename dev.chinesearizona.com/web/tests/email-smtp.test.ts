import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type AddressInfo, type Socket } from 'node:net';
import { join } from 'node:path';
import { createSecureContext, TLSSocket } from 'node:tls';
import type { SMTPTransportOptions } from 'nodemailer';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { submitAdvertiseInquiry } from '@/lib/advertise-inquiries';
import { submitBusinessInquiry } from '@/lib/business-leads';
import { notifyAdminOfBusinessClaim } from '@/lib/claim-notifications';
import { emailTransport, getAdminNotificationEmail, isEmailConfigured, sendEmail } from '@/lib/email';
import { defaultSiteProfile } from '@/lib/site-config';

const { service } = vi.hoisted(() => ({ service: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ getSupabaseServiceClient: service, isSupabaseServiceConfigured: () => true }));

const message = { to: 'staff@directory.example', replyTo: 'reader@directory.example', subject: 'Test alert', text: 'Fixture only' };
const connections = new Set<Socket>();
let shutdown: (() => Promise<void>) | undefined;

// Create a short-lived trust anchor solely for the loopback test. The real
// client still checks the certificate. No private material enters the repo.
function createTestCertificate() {
  const dir = mkdtempSync(join(process.cwd(), '.smtp-fixture-'));
  try {
    const keyPath = join(dir, 'key.pem');
    const certPath = join(dir, 'cert.pem');
    execFileSync('openssl', [
      'req', '-newkey', 'rsa:2048', '-nodes', '-x509', '-days', '1',
      '-subj', '/CN=directory.example', '-addext', 'subjectAltName=DNS:directory.example,IP:127.0.0.1',
      '-keyout', keyPath, '-out', certPath,
    ], { stdio: 'ignore' });
    return { key: readFileSync(keyPath), cert: readFileSync(certPath) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

type SinkMode = 'accept' | 'reject' | 'disconnect' | 'starttls' | 'implicit';
async function sink(mode: SinkMode = 'accept') {
  const commands: string[] = [];
  const messages: string[] = [];
  const recipients: string[] = [];
  const credentials = mode === 'starttls' || mode === 'implicit' ? createTestCertificate() : undefined;
  const secureContext = credentials && createSecureContext(credentials);
  let attempts = 0;
  let secureAuths = 0;

  function listen(socket: Socket, encrypted: boolean, greeting: boolean) {
    connections.add(socket);
    socket.on('error', () => socket.destroy());
    socket.on('close', () => connections.delete(socket));
    if (greeting) socket.write('220 directory.example test sink\r\n');
    let buffer = '';
    let content: string[] | null = null;
    function read(chunk: Buffer) {
      buffer += chunk.toString();
      while (buffer.includes('\r\n')) {
        const line = buffer.slice(0, buffer.indexOf('\r\n'));
        buffer = buffer.slice(line.length + 2);
        if (content) {
          if (line !== '.') {
            content.push(line);
            continue;
          }
          messages.push(content.join('\n'));
          content = null;
          if (mode === 'disconnect') return socket.destroy();
          socket.write('250 2.0.0 accepted\r\n');
          continue;
        }
        const command = line.split(' ')[0];
        commands.push(command);
        if (command === 'EHLO') {
          socket.write(mode === 'starttls' && !encrypted
            ? '250-directory.example\r\n250 STARTTLS\r\n'
            : '250-directory.example\r\n250 AUTH PLAIN\r\n');
        } else if (command === 'STARTTLS' && secureContext && !encrypted) {
          socket.removeListener('data', read);
          socket.write('220 ready for TLS\r\n');
          listen(new TLSSocket(socket, { secureContext, isServer: true }), true, false);
          return;
        } else if (command === 'AUTH' && encrypted) {
          secureAuths++;
          socket.write('235 2.7.0 accepted\r\n');
        } else if (command === 'MAIL') {
          socket.write('250 ok\r\n');
        } else if (command === 'RCPT') {
          recipients.push(line);
          socket.write(mode === 'reject' ? '550 5.1.1 rejected private@directory.example\r\n' : '250 ok\r\n');
        } else if (command === 'DATA') {
          content = [];
          socket.write('354 data\r\n');
        } else if (command === 'QUIT') {
          socket.end('221 bye\r\n');
        } else {
          socket.write('502 unsupported\r\n');
        }
      }
    }
    socket.on('data', read);
  }

  const server = createServer((socket) => {
    attempts++;
    if (mode === 'implicit') listen(new TLSSocket(socket, { secureContext, isServer: true }), true, true);
    else listen(socket, false, true);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  shutdown = async () => {
    for (const socket of connections) socket.destroy();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  };
  const port = (server.address() as AddressInfo).port;
  vi.stubEnv('SMTP_PORT', String(port));
  return { commands, messages, recipients, port, ca: credentials?.cert, attempts: () => attempts, secureAuths: () => secureAuths };
}

function credentials() {
  vi.stubEnv('SMTP_LOCAL_CAPTURE', 'disabled');
  vi.stubEnv('SMTP_USER', 'fixture');
  vi.stubEnv('SMTP_PASSWORD', 'synthetic');
}

function database() {
  const update = vi.fn(() => ({ eq: vi.fn() }));
  const rows: Record<string, unknown> = {
    businesses: { id: 'b', slug: 'test-shop', status: 'live', owner_profile_id: 'owner', name_en: 'Test Shop', category: { slug: 'real-estate' } },
    profiles: { auth_user_id: 'owned' },
    auth_profiles: { email: 'owner@directory.example' },
  };
  service.mockReturnValue({
    from: (table: string) => {
      const builder = {
        insert: () => builder, select: () => builder, eq: () => builder, update,
        maybeSingle: async () => ({ data: rows[table], error: null }),
        single: async () => ({ data: { id: 'saved' }, error: null }),
      };
      return builder;
    },
  });
  return update;
}

const contact = {
  locale: 'en' as const, site: defaultSiteProfile,
  inquiry: { kind: 'contact' as const, name: 'Reader', businessName: 'Contact', contact: message.replyTo, message: 'Fixture' },
};

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('External mail disabled in these tests')));
  vi.stubEnv('DIRECTORY_SOURCE', '');
  vi.stubEnv('EMAIL_TRANSPORT', 'smtp');
  vi.stubEnv('EMAIL_FROM', 'Test Directory <alerts@directory.example>');
  vi.stubEnv('ADMIN_NOTIFICATION_EMAIL', message.to);
  vi.stubEnv('RESEND_API_KEY', 're_unused_fixture');
  vi.stubEnv('SMTP_HOST', '127.0.0.1');
  vi.stubEnv('SMTP_PORT', '');
  vi.stubEnv('SMTP_LOCAL_CAPTURE', 'enabled');
  vi.stubEnv('SMTP_USER', '');
  vi.stubEnv('SMTP_PASSWORD', '');
});

afterEach(async () => {
  await shutdown?.();
  shutdown = undefined;
  expect(fetch).not.toHaveBeenCalled();
  vi.doUnmock('nodemailer');
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('SMTP notification delivery', () => {
  it('keeps a stale hosted key inactive after switching to a private or read-only source', () => {
    vi.stubEnv('SMTP_LOCAL_CAPTURE', '');
    vi.stubEnv('EMAIL_TRANSPORT', '');
    expect(emailTransport()).toBe('resend');
    vi.stubEnv('DIRECTORY_SOURCE', 'local');
    expect(emailTransport()).toBe('disabled');
    vi.stubEnv('EMAIL_TRANSPORT', 'resend');
    expect(emailTransport()).toBe('resend');
    vi.stubEnv('DIRECTORY_PUBLIC_INTAKE_ONLY', '1');
    expect(emailTransport()).toBe('disabled');
    vi.stubEnv('DIRECTORY_PUBLIC_INTAKE_ONLY', '');
    vi.stubEnv('DIRECTORY_SOURCE', 'snapshot');
    expect(emailTransport()).toBe('disabled');
  });

  it('sends one alert per saved claim, contact or owner inquiry through only the selected transport', async () => {
    const server = await sink();
    const update = database();
    expect(emailTransport()).toBe('capture');
    expect(getAdminNotificationEmail()).toBe(message.to);
    await expect(notifyAdminOfBusinessClaim({
      businessName: 'Fixture', claimantName: 'Reader', email: message.replyTo, businessSlug: 'fixture',
    })).resolves.toBe('sent');
    await expect(submitAdvertiseInquiry(contact)).resolves.toEqual({ id: 'saved', notified: true });
    await expect(submitBusinessInquiry({
      businessSlug: 'test-shop', inquiryType: 'quote', name: 'Reader', email: message.replyTo, message: 'Query', locale: 'zh',
    })).resolves.toEqual({ id: 'saved', notified: true });
    expect(server.recipients).toEqual([
      'RCPT TO:<staff@directory.example>', 'RCPT TO:<staff@directory.example>', 'RCPT TO:<owner@directory.example>',
    ]);
    expect(server.messages).toHaveLength(3);
    for (const received of server.messages) {
      expect(received).toContain('Reply-To: reader@directory.example');
      expect(received).toContain('From: Test Directory <alerts@directory.example>');
    }
    expect(update).toHaveBeenCalledTimes(2);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ notified_to: 'owner', notify_error: null }));
    expect(server.commands).not.toContain('AUTH');
    expect(server.attempts()).toBe(3);
  });

  it('preserves the saved form on a rejected recipient and stores only the SMTP status', async () => {
    const server = await sink('reject');
    const update = database();
    await expect(submitAdvertiseInquiry(contact)).resolves.toEqual({ id: 'saved', notified: false });
    expect(update).toHaveBeenCalledWith({ notify_error: 'email_rejected_550' });
    expect(server.attempts()).toBe(1);
    expect(server.messages).toHaveLength(0);
  });

  it('does not send a second copy after a disconnect following DATA', async () => {
    const server = await sink('disconnect');
    await expect(sendEmail(message)).rejects.toThrow('email_failed');
    expect(server.messages).toHaveLength(1);
    expect(server.attempts()).toBe(1);
  });

  it('refuses to authenticate or send content without STARTTLS', async () => {
    const server = await sink();
    credentials();
    await expect(sendEmail(message)).rejects.toThrow();
    expect(server.commands).not.toContain('AUTH');
    expect(server.commands).not.toContain('MAIL');
    expect(server.messages).toHaveLength(0);
  });

  it.each(['implicit', 'starttls'] as const)('authenticates only over verified TLS (%s)', async (mode) => {
    const server = await sink(mode);
    credentials();
    if (mode === 'implicit') vi.stubEnv('SMTP_PORT', '465');
    const actual = await vi.importActual<typeof import('nodemailer')>('nodemailer');
    // Route the standard implicit port to the ephemeral local listener and
    // trust only this test certificate. Authentication and DATA use real TLS.
    const createTransport = vi.fn((options: SMTPTransportOptions) => actual.createTransport({
      ...options, port: server.port, tls: { ...options.tls, ca: server.ca, servername: 'directory.example' },
    }));
    vi.doMock('nodemailer', () => ({ createTransport }));
    await sendEmail(message);
    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({
      host: '127.0.0.1', secure: mode === 'implicit', requireTLS: mode === 'starttls', ignoreTLS: false,
      tls: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
      disableFileAccess: true, disableUrlAccess: true,
    }));
    expect(server.secureAuths()).toBe(1);
    expect(server.messages).toHaveLength(1);
  });

  it('rejects a relay certificate outside the configured trust store', async () => {
    const server = await sink('starttls');
    credentials();
    await expect(sendEmail(message)).rejects.toThrow('email_failed');
    expect(server.secureAuths()).toBe(0);
    expect(server.messages).toHaveLength(0);
  });

  it('fails closed on missing credentials, bad configuration or a disabled sender', async () => {
    expect(isEmailConfigured()).toBe(false);
    vi.stubEnv('SMTP_LOCAL_CAPTURE', 'disabled');
    vi.stubEnv('SMTP_USER', 'fixture');
    await expect(sendEmail(message)).rejects.toThrow('email_not_configured');
    vi.stubEnv('SMTP_PASSWORD', 'fixture');
    expect(emailTransport()).toBe('smtp');
    for (const port of ['-1', '65536', '587wrong', '0']) {
      vi.stubEnv('SMTP_PORT', port);
      expect(isEmailConfigured()).toBe(false);
    }
    vi.stubEnv('SMTP_PORT', '465');
    vi.stubEnv('EMAIL_TRANSPORT', 'disabled');
    await expect(sendEmail(message)).rejects.toThrow('email_not_configured');
  });

  it('confines plaintext capture to loopback, reserved mailboxes, no credentials and non-production', async () => {
    const server = await sink();
    await expect(sendEmail({ ...message, to: 'user@outside.example' })).rejects.toThrow('email_invalid_recipient');
    await expect(sendEmail({ ...message, replyTo: 'user@outside.example' })).rejects.toThrow('email_invalid_recipient');
    await expect(sendEmail({ ...message, subject: 'Fixture\r\nBcc: other@directory.example' })).rejects.toThrow('email_invalid_message');
    await expect(sendEmail({ ...message, to: message.to + ',other@directory.example' })).rejects.toThrow('email_invalid_message');
    vi.stubEnv('SMTP_PASSWORD', 'fixture');
    expect(isEmailConfigured()).toBe(false);
    vi.stubEnv('SMTP_PASSWORD', '');
    vi.stubEnv('SMTP_HOST', 'localhost');
    expect(isEmailConfigured()).toBe(false);
    vi.stubEnv('SMTP_HOST', '127.0.0.1');
    vi.stubEnv('NODE_ENV', 'production');
    expect(isEmailConfigured()).toBe(false);
    expect(server.attempts()).toBe(0);
  });
});
