import { NextResponse } from 'next/server';

import { getSnapshotInfo } from '@/lib/directory-availability';
import { isReadOnlyDirectory } from '@/lib/directory-mode';
import { emailTransport, getAdminNotificationEmail } from '@/lib/email';
import { isStripeConfigured, getStripeWebhookSecret } from '@/lib/stripe';
import { isSupabaseConfigured, isSupabaseServiceConfigured } from '@/lib/supabase';
import { localImageStorageReady } from '@/lib/local-business-images';
import { probeLocalAuth } from '@/lib/local-auth';
import { authLoginOptions } from '@/lib/auth-login-options';
import { isLocalDirectory, probeDirectoryDatabase, probeLocalDirectoryWrites } from '@/lib/directory-database';

export const dynamic = 'force-dynamic';

type HealthCheck = {
  message: string;
  ok: boolean;
  required: boolean;
};

function check(message: string, ok: boolean, required = true): HealthCheck {
  return {
    message,
    ok,
    required,
  };
}

function envValue(name: string) {
  const value = process.env[name];
  return value && value.trim().length > 0 ? value.trim() : undefined;
}

export async function GET() {
  const readOnly = isReadOnlyDirectory();
  const local = isLocalDirectory();
  const login = authLoginOptions();
  const authRequired = local && Boolean(envValue('LOCAL_AUTH_PORT') || envValue('NEXT_PUBLIC_AUTH_ORIGIN') || login.emailDelivery || login.googleLogin);
  const [authReady, writesReady] = await Promise.all([
    authRequired ? probeLocalAuth() : false,
    local ? probeLocalDirectoryWrites() : false,
  ]);
  const snapshot = readOnly ? getSnapshotInfo() : null;
  const supabaseProbe = readOnly
    ? { ok: false, message: 'Hosted directory reads and account changes are paused.' }
    : await probeDirectoryDatabase();

  const mail = emailTransport();
  const checks = {
    app: check('Next.js route handler responded.', true),
    siteUrl: check('NEXT_PUBLIC_SITE_URL is configured.', Boolean(envValue('NEXT_PUBLIC_SITE_URL'))),
    ...(readOnly ? {
      publicSnapshot: check(snapshot ? 'Public directory export is current.' : 'Public directory export missing, invalid or expired.', Boolean(snapshot)),
      writes: check('Account and listing changes are paused.', false, false),
    } : {}),
    ...(local ? {
      localImages: check('Local business image storage is configured.', await localImageStorageReady(), Boolean(envValue('DIRECTORY_IMAGE_ROOT'))),
      writes: check(writesReady ? 'Directory write roles and migrations are ready.' : 'Directory write capabilities are missing.', writesReady),
      accountService: check(authReady ? 'Local account service answered.' : 'Local accounts are disabled or unavailable.', authReady, authRequired),
      postgres: check(supabaseProbe.message, supabaseProbe.ok),
      stableAnalyticsKey: check('A separate visitor digest key is set.', Boolean(envValue('DIRECTORY_VISITOR_KEY')), false),
    } : {
      supabasePublic: check('Supabase public client is configured.', isSupabaseConfigured(), !readOnly),
      supabaseReachable: check(supabaseProbe.message, supabaseProbe.ok, !readOnly),
      supabaseService: check('Supabase service role is configured.', isSupabaseServiceConfigured(), false),
    }),
    loginEmail: check('Email signup and password recovery are enabled.', !readOnly && (local ? authReady : isSupabaseConfigured()) && login.emailDelivery, false),
    loginGoogle: check('Google login is enabled.', !readOnly && (local ? authReady : isSupabaseConfigured()) && login.googleLogin, false),
    stripeSecret: check('Stripe secret key is configured.', isStripeConfigured(), false),
    stripeWebhook: check('Stripe webhook secret is configured.', Boolean(getStripeWebhookSecret()), false),
    // Not required: inquiries and claims are saved and shown in /dashboard and
    // /admin without email, but nobody is emailed about them (#464).
    email: check(
      mail === 'smtp' ? 'SMTP notifications are configured. This check does not test delivery.'
        : mail === 'resend' ? 'Resend notifications are configured. This check does not test delivery.'
        : mail === 'capture' ? 'Local capture only. No notifications leave this test server.'
        : 'Email alerts are disabled or incomplete. Check the staff inbox and claims queue because nobody is emailed.',
      mail === 'smtp' || mail === 'resend',
      false
    ),
    adminNotificationEmail: check(
      getAdminNotificationEmail()
        ? 'ADMIN_NOTIFICATION_EMAIL is configured.'
        : 'Admin email is missing or invalid. Check the staff inbox and claims queue.',
      Boolean(getAdminNotificationEmail()),
      false
    ),
  };

  const ok = Object.values(checks).every((item) => !item.required || item.ok);

  return NextResponse.json(
    {
      ok,
      mode: readOnly ? 'snapshot' : local ? 'local' : 'database',
      readOnly,
      ...(snapshot ? { snapshot } : {}),
      gitSha:
        envValue('GIT_SHA') ??
        envValue('NEXT_PUBLIC_GIT_SHA') ??
        envValue('VERCEL_GIT_COMMIT_SHA') ??
        'unknown',
      buildTime: envValue('BUILD_TIME') ?? envValue('NEXT_PUBLIC_BUILD_TIME') ?? 'unknown',
      uptimeSeconds: Math.round(process.uptime()),
      checks,
    },
    {
      status: ok ? 200 : 503,
      headers: {
        'cache-control': 'no-store',
      },
    }
  );
}
