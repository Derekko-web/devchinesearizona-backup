# Arizona runtime signals

The collector needs Node.js with built-in `fetch` and `AbortSignal.timeout` and only the neighboring `.mjs` files. Run a reviewed copy under the existing monitoring account, separate from the web checkout. Keep its existing protected environment file and GitHub issue permissions. Never run both the retired collector and its replacement against the same keys.

## Independent releases

Set `CLOSED_LOOP_ARIZONA_RUNTIME=independent` in the monitoring process. Leave `CLOSED_LOOP_PROD_SCOPE` unset or `shared`. An explicit production scope of `public` prohibits production log access and is incompatible with this mode. Unknown runtime settings stop collection. Supply existing overrides only where needed.

| Setting | Default |
| --- | --- |
| `CLOSED_LOOP_BASE_URL` | `https://dev.chinesearizona.com` |
| `CLOSED_LOOP_PROD_BASE_URL` | `https://chinesearizona.com` |
| `CLOSED_LOOP_ACCESS_LOG` | `/var/www/dev.chinesearizona.com/logs/access.log` |
| `CLOSED_LOOP_PROD_ACCESS_LOG` | `/var/www/chinesearizona.com/logs/access.log` |
| `CLOSED_LOOP_ACCESS_LOG_SAMPLE` | 5,000 records, at most 50,000 and 4 MiB |
| `CLOSED_LOOP_5XX_WINDOW_MINUTES` | 60, at most 10,080 |
| `CLOSED_LOOP_5XX_THRESHOLD` | 5, at most the sample size |

Use HTTPS origins and readable regular nginx combined logs. Keep directory and file access restricted to the monitoring identity. The existing `CLOSED_LOOP_ENV` can point to a separate protected settings file. Process variables take precedence. No access to PM2, application secrets, runtime logs, databases or cron state is needed.

Before reconnecting the existing invocation, run a public smoke check without GitHub writes. Use an absolute path to the approved module copy. This command still contacts both configured sites.

```sh
CLOSED_LOOP_ARIZONA_RUNTIME=independent CLOSED_LOOP_DRY_RUN=1 \
  /usr/bin/node /absolute/monitor/collect-dev-signals.mjs
```

Check the JSON summary, including both sample counts and any unavailable inputs. Omit `CLOSED_LOOP_DRY_RUN` only on the approved reporting invocation. Use `CLOSED_LOOP_FAIL_ON_FINDINGS=1` if findings should also produce a failing process status. Credentials must stay in the existing protected environment, never in arguments or output.

- Only `smoke`, `nginx-5xx`, `prod-smoke` and `prod-nginx-5xx` are synchronized. Review retired alerts manually. Do not restart legacy services or change peer cities in response to them.
- Both sites must serve the existing public smoke routes, `/business` and `/zh/business`. Health must return HTTP 200 JSON with positive application health. Development must serve a nonempty, valid read-only snapshot. Production must use local PostgreSQL with healthy writes and restricted public intake. A read-only production rollback triggers a mode warning.
- Only on a healthy site, HTTP 503 for GET or HEAD on exactly `/advertise`, `/zh/advertise`, `/add-business` or `/zh/add-business` counts as expected maintenance. On healthy intake-only production, the same rule applies to the exact English aliases `/en/advertise` and `/en/add-business`. The development snapshot redirects these aliases, so a 503 there still counts as an error. The owner pages also accept the legacy `businessName` parameter with an optional `businessSlug`. Other parameters, routes, methods and 5xx statuses count toward the alert. Missing, empty and malformed samples keep the relevant nginx issue active.
- With the runtime setting absent, the original development checks and production scope still apply. All modes publish only fixed categories and aggregate counts. Investigate details privately. Updating the collector does not remove older issue history or protect an older checkout still invoked by a deployment workflow.

Fixture-only verification from `dev.chinesearizona.com/web` uses `node_modules/.bin/vitest run tests/closed-loop-*.test.mjs`. The entry-point fixtures substitute HTTP, commands, files and credentials without contacting GitHub or production.
