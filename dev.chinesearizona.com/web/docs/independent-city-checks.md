# Check Arizona and independent city releases

This procedure covers release checks and monitoring. It grants no approval to change routes, accounts, deployment configuration or traffic. Read [the release and recovery procedure](directory-export.md) first.

## Before a routing change

1. Obtain approval for the effect on each site. Identify the actual upstream app for Arizona, Austin, Los Angeles and SF Bay, including aliases. Confirm the public hosts, certificates, tenant content, contact forms, workers and recovery arrangements separately. A successful HTTP check cannot establish host isolation.
2. While the existing shared routing is still in place, retain **two distinct reviewed Arizona releases** containing the independent city checks. Both the serving build and the intended fallback need their own compatible `scripts/smoke-dev.mjs` with `pinnedCityChecks`. Require the original release settings, suitable environment, assets, a valid current directory and working dependencies for each. Rehearse each one on an isolated copy. Preserve a proven read-only fallback for any switch to writes.
3. Stage these builds through verified main, actual development deployment and protected production approval. Keep the existing checks during this stage. A fresh revision is required for each build. If even a temporary shared release would interrupt another site without approval, or the first safe rollback is unavailable, **stop**. Obtain a separate reviewed staging and recovery plan before moving traffic. A legacy release and an earlier smoke script cannot verify separate sites. Never patch retained releases or remove recovery markers.
4. Verify the production release account can acquire the same build lock as development and read the approved revision through its own Git mirror (`PROD_REPO_DIR`). Keep the development checkout, private PM2 homes, production release directories and runtime data under their respective identities. Rehearse authorized port handoff, reversal and reboot without changing unrelated processes.

## Pin the public city revisions

Set these in the **trusted noninteractive production deployment shell** for both deploy and rollback. The smoke script does not load the web app’s dotenv files. Do not set city pins in the development workflow, which checks Arizona only.

| Setting | Approved value |
| --- | --- |
| `SMOKE_CITY_ROUTING` | `separate` |
| `SMOKE_AUSTIN_GIT_SHA` | Reviewed full SHA for chineseaustin.com |
| `SMOKE_LOS_ANGELES_GIT_SHA` | Reviewed full SHA for chineselosangeles.com |
| `SMOKE_SF_BAY_GIT_SHA` | Reviewed full SHA for chinesesfbay.com |

Supply each exact 40-character lowercase Git SHA from an independent approved release record. Several cities may intentionally serve the same revision. Do not infer a pin from a live response. Freeze city deployments during Arizona activation and recovery. Update pins through the same configuration review when a peer changes. The pins describe the current routing and remain in force across an Arizona rollback.

- With no routing settings, the existing shared behavior applies. Production checks all three cities against the Arizona SHA when its Austin nginx check detects the production router. Missing or unreadable nginx configuration can skip that check. Verify the full route matrix independently. Development always skips public city domains.
- In separate mode all three public origins are mandatory even if the nginx hint is absent. The runner rejects a request to skip cities, override a canonical peer host or mix pins with shared mode. It checks all seven routes per peer, including exact HTML deployment IDs, identity, a directory of at least 200 entries, detail, news, a same-origin redirect, robots and sitemap. Arizona retains its own full SHA and health, source and directory checks. The health endpoint reports Arizona process state and cannot identify a city release.
- Before a normal switch the serving runner checks the three public peers. The candidate must support the independent checks. A retained rollback target must also support them. Activation, recheck and recovery run all public checks before success. An interrupted recovery follows the [protected recovery workflow](../README.md#production-deploys-chinesearizonacom). A distinct replacement snapshot during pending recovery must pass the separate peer checks itself. If a peer is down, investigate it before retrying. Do not change pins to make a failing response pass.
- For a manual review, use the [manual smoke command](directory-export.md#check-the-intended-release-mode-manually) with the settings above, the approved Arizona public origin, full Arizona SHA, mode and floor. Omit `SMOKE_SKIP_PUBLIC_DOMAINS`. Review every result against its own expected SHA. Verify both languages and every other affected host independently.

## Separate PM2 homes

Check both the development candidate and its rollback revision. The development workflow can invoke the collector again from the restored checkout. An older collector ignores the public-only scope. If the rollback revision lacks that support, require an approved workflow guard and keep any separate scheduled invocation of the older collector paused. Preserve public checks through a compatible collector. Do not give the development account access to production logs or PM2 to silence a false alert.

Set `CLOSED_LOOP_PROD_SCOPE=public` for the development collector, including its deployment shell and any separately approved service invoking it. Ensure each invocation runs as the development account with its own `PM2_HOME`, development access logs and private state files. Check the service user explicitly before enabling an existing unit. The collector uses the development PM2 error log under that home unless explicitly overridden.

Public production checks, including health, continue to report through `prod-smoke`. The development collector leaves production PM2, access-log and runtime-error issue keys and private files alone. Assign those checks and outstanding issues to a separately authorized production operator. Keep development checks active. The default `shared` scope assumes one PM2 home and shared log visibility. Unknown scopes stop collection. Review authorization for issue synchronization before enabling a token.
