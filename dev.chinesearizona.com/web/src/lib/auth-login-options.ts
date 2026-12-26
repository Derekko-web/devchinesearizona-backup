import 'server-only';

export function authLoginOptions() {
  // Self-hosted deployments start without an SMTP sender or OAuth client.
  // Enabling one provider never enables the other implicitly.
  const configured = (value?: string) => process.env.DIRECTORY_SOURCE !== 'snapshot' &&
    (value === 'enabled' || (!value && process.env.DIRECTORY_SOURCE !== 'local'));
  return {
    emailDelivery: configured(process.env.AUTH_EMAIL_DELIVERY),
    googleLogin: configured(process.env.AUTH_GOOGLE_LOGIN),
  };
}
