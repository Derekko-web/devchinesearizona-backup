import 'server-only';

import { isIP } from 'node:net';

import type { SMTPTransportOptions } from 'nodemailer';

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const SEND_TIMEOUT_MS = 8000;

export type OutgoingEmail = {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
};

type MailConfig =
  | { transport: 'resend'; from: string; apiKey: string }
  | { transport: 'smtp' | 'capture'; from: { name: string; address: string }; options: SMTPTransportOptions };

function mailbox(value: string) {
  // Notification fields are single addresses. Never parse user input as
  // multiple recipients, a group, or arbitrary mail headers.
  return value.length <= 254 && /^[^\s@<>()[\]\\,;:"]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(value);
}

function captureAddress(value: string) {
  return value.toLowerCase().endsWith('@directory.example');
}

function mailConfiguration(): MailConfig | undefined {
  const from = process.env.EMAIL_FROM?.trim();
  if (!from || /[\r\n]/.test(from)) return;
  const named = /^([^<>]+?)\s*<([^<>]+)>$/.exec(from);
  const sender = { name: named?.[1].trim() ?? '', address: named?.[2] ?? from };
  if (!mailbox(sender.address)) return;

  // Existing Resend deployments retain their behavior. An explicitly selected
  // transport never falls through to another provider on failure.
  if (process.env.DIRECTORY_SOURCE === 'snapshot' ||
    (process.env.DIRECTORY_SOURCE === 'local' && process.env.DIRECTORY_PUBLIC_INTAKE_ONLY === '1')) return;
  const transport = process.env.EMAIL_TRANSPORT?.trim() ||
    (process.env.DIRECTORY_SOURCE === 'local' ? 'disabled' : 'resend');
  const captureMode = process.env.SMTP_LOCAL_CAPTURE?.trim();
  const capture = captureMode === 'enabled';
  if (captureMode && !capture && captureMode !== 'disabled') return;
  if (transport === 'resend' && !capture) {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    return apiKey ? { transport, from, apiKey } : undefined;
  }
  if (transport !== 'smtp') return;

  const host = process.env.SMTP_HOST?.trim();
  const portText = process.env.SMTP_PORT?.trim() || '465';
  const port = Number(portText);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASSWORD;
  if (!host || host.length > 253 || (!isIP(host) && !/^[a-z0-9.-]+$/i.test(host)) ||
      !/^[0-9]{1,5}$/.test(portText) || port < 1 || port > 65535) return;

  if (capture) {
    if (process.env.NODE_ENV === 'production' || host !== '127.0.0.1' || user || pass ||
        !process.env.SMTP_PORT?.trim() || !captureAddress(sender.address)) return;
  } else if (!user || !pass?.trim()) {
    return;
  }

  // TLS starts immediately on 465. Require a successful STARTTLS upgrade on
  // every other relay port before credentials or message content are sent.
  const secure = !capture && port === 465;
  return {
    transport: capture ? 'capture' : 'smtp',
    from: sender,
    options: {
      host, port, secure,
      ignoreTLS: capture,
      requireTLS: !capture && !secure,
      tls: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
      ...(capture ? {} : { auth: { user, pass }, forceAuth: true }),
      connectionTimeout: SEND_TIMEOUT_MS,
      greetingTimeout: SEND_TIMEOUT_MS,
      socketTimeout: SEND_TIMEOUT_MS,
      dnsTimeout: SEND_TIMEOUT_MS,
      disableFileAccess: true,
      disableUrlAccess: true,
    },
  };
}

export function emailTransport() {
  return mailConfiguration()?.transport ?? 'disabled';
}

export function isEmailConfigured(): boolean {
  return emailTransport() !== 'disabled';
}

export function getAdminNotificationEmail(): string | null {
  const value = process.env.ADMIN_NOTIFICATION_EMAIL?.trim();
  return value && mailbox(value) ? value : null;
}

async function sendSmtp(config: Extract<MailConfig, { options: SMTPTransportOptions }>, email: OutgoingEmail) {
  if (config.transport === 'capture' &&
      (!captureAddress(email.to) || (email.replyTo && !captureAddress(email.replyTo)))) {
    throw new Error('email_invalid_recipient');
  }

  // One envelope, one recipient, one attempt. A disconnect after DATA can
  // mean the relay already accepted the message, so never retry automatically.
  const { createTransport } = await import('nodemailer');
  const client = createTransport(config.options);
  try {
    const result = await client.sendMail({
      from: config.from,
      to: { name: '', address: email.to },
      subject: email.subject,
      text: email.text,
      ...(email.replyTo ? { replyTo: { name: '', address: email.replyTo } } : {}),
    });
    if (result.accepted.length !== 1 || result.rejected.length) throw new Error('email_failed');
  } catch (error) {
    // SMTP error strings can contain addresses, account names and relay data.
    const code = (error as { responseCode?: unknown })?.responseCode;
    if (typeof code === 'number' && Number.isInteger(code) && code >= 400 && code <= 599) {
      throw new Error(`email_rejected_${code}`);
    }
    throw new Error('email_failed');
  } finally {
    client.close();
  }
}

export async function sendEmail(email: OutgoingEmail): Promise<void> {
  const config = mailConfiguration();
  if (!config) throw new Error('email_not_configured');
  if (!mailbox(email.to) || (email.replyTo && !mailbox(email.replyTo)) || /[\r\n]/.test(email.subject)) {
    throw new Error('email_invalid_message');
  }
  if (config.transport !== 'resend') return sendSmtp(config, email);

  const response = await fetch(RESEND_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: config.from,
      to: [email.to],
      subject: email.subject,
      text: email.text,
      ...(email.replyTo ? { reply_to: email.replyTo } : {}),
    }),
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
  });

  await response.body?.cancel();
  if (!response.ok) throw new Error(`email_rejected_${response.status}`);
}
