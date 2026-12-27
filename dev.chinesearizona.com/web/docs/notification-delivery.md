# Notification delivery

The application saves a form or claim before attempting an alert. Staff review contact and advertising messages in `/admin/inbox` and review claims in `/admin`. A listing inquiry goes to its connected owner when an owner email is available. Otherwise it goes to the configured administrator. Only the intended recipient gets the alert. The submitter’s email can appear as Reply-To.

Alert delivery does not approve a claim, publish a correction, provision a mailbox or configure account confirmation and password resets. Receiving messages at a domain address still requires a working mailbox and inbound routing. Account mail uses the authentication service’s own configuration.

## Server configuration

Use the deployment’s private environment settings. Never put credentials in client-side variables, tracked files, issues or logs.

| Setting | Purpose |
| --- | --- |
| `EMAIL_TRANSPORT` | Choose `smtp`, `resend` or `disabled`. In local mode an unset value disables delivery even if an old API key is present. In hosted mode it preserves the existing Resend configuration. In snapshot mode delivery stays off. An incomplete or unknown setting disables alerts. |
| `EMAIL_FROM` | A sender your relay authorizes, such as `Directory <alerts@directory.example>`. |
| `ADMIN_NOTIFICATION_EMAIL` | One monitored address for staff alerts. |
| `SMTP_HOST` | Relay hostname without a scheme, port or credentials. |
| `SMTP_PORT` | Defaults to 465 for implicit TLS. Other ports, typically 587, require STARTTLS. |
| `SMTP_USER` and `SMTP_PASSWORD` | Both are required for relay delivery. Use a dedicated sender credential. |
| `SMTP_LOCAL_CAPTURE` | Leave unset in deployments. The test-only exception below uses `enabled`. |
| `RESEND_API_KEY` | Used only with the Resend transport. An SMTP deployment does not require a Resend account. |

SMTP uses [Nodemailer’s TLS options](https://nodemailer.com/smtp) with certificate verification and a TLS 1.2 minimum. An existing authorized relay can be used without adding another sending service. Its normal sending limits and costs still apply.

## Local acceptance test

Run `npx vitest run tests/email-smtp.test.ts tests/health-route.test.ts tests/staff-inbox.test.tsx` from `web` with Node 20 or later and OpenSSL on PATH. The tests start only ephemeral loopback listeners, create a temporary certificate and send synthetic messages. They verify implicit TLS, STARTTLS, refusal of untrusted certificates, a rejected recipient, one copy per submission and no retry after a lost acknowledgment.

Plaintext capture requires all of the following in a non-production test process. Use an isolated local sink that cannot forward mail.

```dotenv
EMAIL_TRANSPORT=smtp
EMAIL_FROM=alerts@directory.example
ADMIN_NOTIFICATION_EMAIL=staff@directory.example
SMTP_LOCAL_CAPTURE=enabled
SMTP_HOST=127.0.0.1
SMTP_PORT=2525
```

Leave both SMTP credentials unset. Sender, recipient and any Reply-To address must end in `@directory.example`. Use synthetic form contents only. Capture is reported separately from an outbound relay in `/api/health`.

## Operational checks

The health route checks configuration without contacting the relay. Provider acceptance records a notification attempt as accepted. Later delivery failures and bounces must be checked in the relay or return mailbox. A rejected recipient stores only a status code. An ambiguous failure after DATA causes no automatic resend or fallback to another provider. Review unconfirmed notifications in the staff inbox and check the relay before sending another copy. If alerts fail, set `EMAIL_TRANSPORT=disabled` and continue reviewing saved forms and pending claims.
