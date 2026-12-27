#!/usr/bin/env bash
# Deploy or roll back chinesearizona.com (production) using release folders.
#
#   deploy-prod.sh deploy <sha>      build <sha> in its own folder, switch to it,
#                                    check it, and switch back if checks fail
#   deploy-prod.sh rollback [<sha>]  switch back to the previous release (or <sha>)
#
# Layout under PROD_ROOT (default /var/www/chinesearizona.com):
#   releases/<sha>/          one built copy of dev.chinesearizona.com/web per SHA
#   releases/legacy-20260517 symlink to ../app, the hand-copied app that ran
#                            before this pipeline (first rollback target)
#   shared/.env.local        production env, linked into every release
#   shared/main-ecosystem.config.cjs  pm2 config copied from the live release
#   current -> releases/<x>  what pm2 serves
#   previous -> releases/<y> what `rollback` switches back to
#
# The live site keeps serving the old release while the new one builds. A
# rollback uses a retained build and still requires readiness, restart and public checks.
# Run by .github/workflows/deploy-prod.yml. Do not edit /var/www by hand.
set -euo pipefail

PROD_ROOT="${PROD_ROOT:-/var/www/chinesearizona.com}"
REPO_DIR="${PROD_REPO_DIR:-/var/www}"
RUNTIME_DATA_ROOT="${PROD_RUNTIME_DATA_ROOT:-/var/www/runtime-data/chinesearizona.com/web}"
PM2_APP="${PROD_PM2_APP:-main-chinesearizona}"
APP_PORT="${PROD_APP_PORT:-3001}"
SITE_URL="${PROD_SITE_URL:-https://chinesearizona.com}"
LOCK_FILE="${VPS_BUILD_LOCK_FILE:-$HOME/.chinesearizona-vps-build.lock}"
LOCK_WAIT_SECONDS="${VPS_BUILD_LOCK_WAIT_SECONDS:-1800}"
READY_ATTEMPTS="${PROD_READY_ATTEMPTS:-45}"
READY_INTERVAL_SECONDS="${PROD_READY_INTERVAL_SECONDS:-2}"
KEEP_RELEASES="${PROD_KEEP_RELEASES:-3}"
# nginx site for one of the city domains. Once ops/move-city-domains-to-prod.sh
# points the city domains at the production app (through the host router on
# port 3000), the smoke check covers them too.
CITY_NGINX_SITE="${PROD_CITY_NGINX_SITE:-/etc/nginx/sites-enabled/chineseaustin.com.conf}"
CITY_ROUTING="${SMOKE_CITY_ROUTING-shared}"

LEGACY_RELEASE="legacy-20260517"
RELEASES_DIR="$PROD_ROOT/releases"
SHARED_DIR="$PROD_ROOT/shared"
CURRENT_LINK="$PROD_ROOT/current"
PREVIOUS_LINK="$PROD_ROOT/previous"
HISTORY_FILE="$RELEASES_DIR/.history"
RECOVERY_FILE="$SHARED_DIR/.pending-rollback"
PM2_CONFIG="$SHARED_DIR/main-ecosystem.config.cjs"
HEALTH_URL="http://127.0.0.1:$APP_PORT/api/health"
HOME_URL="http://127.0.0.1:$APP_PORT/"

# Mutable data the app writes while it runs. Seeded from the release's repo
# fixtures only when missing, never copied from dev.
RUNTIME_FILES="
data/sites/austin/radar-runtime/store.json
data/sites/los-angeles/radar-runtime/store.json
data/sf-bay-radar-runtime/store.json
data/article-ingest-staging/english-translation-cache.json
data/article-ingest-staging/chinese-translation-cache.json
src/data/generated-local-articles.json
"

log() {
  printf '[deploy-prod] %s\n' "$*"
}

fail() {
  printf '[deploy-prod] ERROR: %s\n' "$*" >&2
  exit 1
}

require_sha() {
  if ! [[ "${1:-}" =~ ^[0-9a-f]{40}$ ]]; then
    fail "Expected a full 40-character commit SHA, got '${1:-}'."
  fi
}

# Routing is a property of the host, including during rollback. Never infer
# independent peers from nginx, the target app's dotenv files or a live reply.
case "$CITY_ROUTING" in
  shared)
    [ -z "${SMOKE_AUSTIN_GIT_SHA+x}${SMOKE_LOS_ANGELES_GIT_SHA+x}${SMOKE_SF_BAY_GIT_SHA+x}" ] ||
      fail "City revision pins require separate city routing."
    ;;
  separate) ;;
  *) fail "SMOKE_CITY_ROUTING must be shared or separate." ;;
esac

link_name() {
  # Prints the release name a link points at, or nothing.
  if [ -L "$1" ]; then
    basename "$(readlink "$1")"
  fi
}

is_legacy() {
  [ "$1" = "$LEGACY_RELEASE" ]
}

acquire_build_lock() {
  # Dev and production builds share 2 CPUs and no swap, so they never overlap.
  # Deploy Dev takes the same lock.
  exec 9>>"$LOCK_FILE"
  log "Waiting for the VPS build lock."
  if ! flock -w "$LOCK_WAIT_SECONDS" 9; then
    fail "Another VPS build held the lock for ${LOCK_WAIT_SECONDS}s."
  fi
}

bootstrap() {
  mkdir -p "$RELEASES_DIR" "$SHARED_DIR"

  if [ ! -e "$SHARED_DIR/.env.local" ] && [ -f "$PROD_ROOT/app/.env.local" ]; then
    cp -p "$PROD_ROOT/app/.env.local" "$SHARED_DIR/.env.local"
    log "Copied app/.env.local to shared/.env.local."
  fi

  if [ ! -L "$CURRENT_LINK" ]; then
    if [ -e "$CURRENT_LINK" ]; then
      fail "$CURRENT_LINK exists but is not a symlink."
    fi
    if [ ! -d "$PROD_ROOT/app" ]; then
      fail "No current release and no app folder to start from."
    fi
    # Link, don't move: the running server still reads files from app/.
    if [ ! -L "$RELEASES_DIR/$LEGACY_RELEASE" ]; then
      ln -s ../app "$RELEASES_DIR/$LEGACY_RELEASE"
    fi
    ln -sfn "releases/$LEGACY_RELEASE" "$CURRENT_LINK"
    log "First run: current -> releases/$LEGACY_RELEASE (the existing app folder, left in place)."
  fi

  if [ ! -f "$SHARED_DIR/.env.local" ]; then
    fail "Missing $SHARED_DIR/.env.local."
  fi
}

export_runtime_env() {
  export CHINESEARIZONA_RUNTIME_DATA_ROOT="$RUNTIME_DATA_ROOT"
  export RADAR_STORE_PATH_AUSTIN="$RUNTIME_DATA_ROOT/data/sites/austin/radar-runtime/store.json"
  export RADAR_STORE_PATH_LOS_ANGELES="$RUNTIME_DATA_ROOT/data/sites/los-angeles/radar-runtime/store.json"
  export SF_BAY_RADAR_STORE_PATH="$RUNTIME_DATA_ROOT/data/sf-bay-radar-runtime/store.json"
  export ARTICLE_EN_TRANSLATION_CACHE_PATH="$RUNTIME_DATA_ROOT/data/article-ingest-staging/english-translation-cache.json"
  export ARTICLE_ZH_TRANSLATION_CACHE_PATH="$RUNTIME_DATA_ROOT/data/article-ingest-staging/chinese-translation-cache.json"
  export GENERATED_LOCAL_ARTICLES_PATH="$RUNTIME_DATA_ROOT/src/data/generated-local-articles.json"
  # Arizona news must keep coming from the production Supabase project.
  unset RADAR_STORAGE_MODE
}

export_release_env() {
  local name="$1"
  local sha=""
  local build_time="unknown"

  if ! is_legacy "$name"; then
    sha="$name"
  fi
  if [ -f "$RELEASES_DIR/$name/.build-time" ]; then
    build_time="$(cat "$RELEASES_DIR/$name/.build-time")" || return 1
  fi

  export GIT_SHA="$sha"
  export NEXT_PUBLIC_GIT_SHA="$sha"
  export NEXT_DEPLOYMENT_ID="$sha"
  export BUILD_TIME="$build_time"
  export NEXT_PUBLIC_BUILD_TIME="$build_time"
}

directory_release_settings() {
  local action="$1" name="$2" values
  local release="$RELEASES_DIR/$name" record="$RUNTIME_DATA_ROOT/directory-releases/$name.json"
  if [ -f "$release/scripts/directory/release-settings.mjs" ]; then
    values="$(cd "$release" && node scripts/directory/release-settings.mjs "$action" "$record")" || return 1
  else
    # The legacy hosted app and releases predating the gate have no record.
    [ ! -e "$record" ] || return 1
    if [ "$action" != restore ] && (cd "$release" && grep -qsE '^[[:space:]]*(export[[:space:]]+)?(DIRECTORY_SOURCE|SMOKE_EXPECTED_DIRECTORY_MODE|SMOKE_MIN_DIRECTORY_COUNT|DIRECTORY_PUBLIC_INTAKE_ONLY)[[:space:]]*=' .env.production.local .env.local .env.production .env); then
      log "This build cannot check the configured directory settings."
      return 1
    fi
    values='||'
  fi
  IFS='|' read -r DIRECTORY_SOURCE SMOKE_EXPECTED_DIRECTORY_MODE SMOKE_MIN_DIRECTORY_COUNT DIRECTORY_PUBLIC_INTAKE_ONLY <<< "$values" || return 1
  export DIRECTORY_SOURCE SMOKE_EXPECTED_DIRECTORY_MODE SMOKE_MIN_DIRECTORY_COUNT DIRECTORY_PUBLIC_INTAKE_ONLY
}

seed_runtime_data() {
  local release="$1"
  local file
  for file in $RUNTIME_FILES; do
    if [ ! -f "$RUNTIME_DATA_ROOT/$file" ] && [ -f "$release/$file" ]; then
      mkdir -p "$(dirname "$RUNTIME_DATA_ROOT/$file")"
      cp "$release/$file" "$RUNTIME_DATA_ROOT/$file"
      log "Seeded runtime data $RUNTIME_DATA_ROOT/$file"
    fi
  done
}

build_release() {
  local sha="$1"
  local release="$RELEASES_DIR/$sha"

  if [ -f "$release/.deploy-complete" ]; then
    log "Release $sha is already built; reusing it."
    return 0
  fi

  rm -rf "$release"
  mkdir -p "$release"

  if ! git -C "$REPO_DIR" cat-file -e "$sha^{commit}" 2>/dev/null; then
    git -C "$REPO_DIR" fetch --no-tags origin "$sha"
  fi
  # Read objects only; never check out or touch the dev working tree.
  git -C "$REPO_DIR" archive --format=tar "$sha:dev.chinesearizona.com/web" | tar -x -C "$release"
  git -C "$REPO_DIR" show "$sha:chinesearizona.com/main-ecosystem.config.cjs" > "$release/main-ecosystem.config.cjs"
  ln -s "$SHARED_DIR/.env.local" "$release/.env.local"
  date -u '+%Y-%m-%dT%H:%M:%SZ' > "$release/.build-time"

  seed_runtime_data "$release"

  log "Building $sha in $release while the live site keeps serving."
  if ! (
    cd "$release" || exit 1
    export_runtime_env || exit 1
    export_release_env "$sha" || exit 1
    # set -e is off inside `if !`, so chain the steps explicitly.
    directory_release_settings prepare "$sha" &&
      { [ -z "$pending_target" ] || [ "$DIRECTORY_SOURCE" = snapshot ]; } &&
      npm ci && npm run build &&
      directory_release_settings record "$sha"
  ); then
    rm -rf "$release"
    fail "Build failed for $sha. The live site was not touched."
  fi

  touch "$release/.deploy-complete"
}

check_release() {
  local name="$1" release="$RELEASES_DIR/$1"
  check_city_runner "$name" || return 1
  if is_legacy "$name"; then
    [ -f "$release/node_modules/next/dist/bin/next" ]
    return
  fi
  [ -f "$release/.deploy-complete" ] && [ -s "$release/.build-time" ] &&
    [ -s "$release/.next/BUILD_ID" ] && [ -f "$release/node_modules/next/dist/bin/next" ] &&
    [ -f "$release/main-ecosystem.config.cjs" ] || return 1
  case "$DIRECTORY_SOURCE" in
    snapshot|local)
      # Exercise the exact cached or newly built candidate, including on recovery.
      # Never log the private environment, data paths or internal Next diagnostics.
      (
        cd "$release" || exit 1
        export_runtime_env || exit 1
        export_release_env "$name" || exit 1
        node scripts/directory/check-release.mjs >/dev/null 2>&1
      ) || return 1
      ;;
  esac
}

point_current_at() {
  local name="$1"
  if [ -f "$RELEASES_DIR/$name/main-ecosystem.config.cjs" ]; then
    cp "$RELEASES_DIR/$name/main-ecosystem.config.cjs" "$PM2_CONFIG" || return 1
  fi
  [ -f "$PM2_CONFIG" ] || return 1
  ln -sfn "releases/$name" "$CURRENT_LINK" || return 1
  [ "$(link_name "$CURRENT_LINK")" = "$name" ] || return 1
  log "current -> releases/$name"
}

restart_app() {
  local name="$1"
  export_runtime_env || return 1
  export_release_env "$name" || return 1
  # delete + start so pm2 resolves `current` again. A reload can keep the old
  # working directory. In fork mode both cost the same short restart.
  # `9>&-` keeps the build lock out of a pm2 daemon that pm2 may spawn here.
  if pm2 describe "$PM2_APP" >/dev/null 2>&1 9>&-; then
    pm2 delete "$PM2_APP" 9>&- || return 1
  fi
  pm2 start "$PM2_CONFIG" --only "$PM2_APP" 9>&- || return 1
}

health_git_sha() {
  curl -s --max-time 5 "$HEALTH_URL" 2>/dev/null | node -e '
let input = "";
process.stdin.on("data", (chunk) => (input += chunk));
process.stdin.on("end", () => {
  try {
    process.stdout.write(String(JSON.parse(input).gitSha || ""));
  } catch {
    process.stdout.write("");
  }
});
' || true
}

home_status() {
  curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$HOME_URL" 2>/dev/null || true
}

wait_until_serving() {
  local name="$1"
  local attempt
  for attempt in $(seq 1 "$READY_ATTEMPTS"); do
    if is_legacy "$name"; then
      # The legacy app has no /api/health route.
      if [ "$(home_status)" = "200" ]; then
        log "Legacy app is serving after $attempt check(s)."
        return 0
      fi
    elif [ "$(health_git_sha)" = "$name" ]; then
      log "App is serving $name after $attempt check(s)."
      return 0
    fi
    sleep "$READY_INTERVAL_SECONDS"
  done
  log "App did not start serving $name in time."
  return 1
}

city_domains_on_prod() {
  grep -qs 'proxy_pass http://127.0.0.1:3000;' "$CITY_NGINX_SITE"
}

check_city_runner() {
  local name="$1" action="${2:-check}"
  [ "$CITY_ROUTING" = separate ] || return 0
  # A retained release supplies its own smoke checks. Import the reviewed
  # contract without invoking the CLI. Reject older or legacy targets before
  # changing current. Also exercise all independent routes before a deploy.
  if is_legacy "$name" || ! (
    cd "$RELEASES_DIR/$name" || exit 1
    node --input-type=module -e '
      import { pinnedCityChecks, runSmokeChecks } from "./scripts/smoke-dev.mjs";
      const checks = pinnedCityChecks();
      if (process.argv[1] === "probe") {
        const result = await runSmokeChecks({ checks });
        if (!result.ok) {
          console.error("Failed city checks:", result.results.filter(r => !r.ok).map(r => r.id));
          process.exitCode = 1;
        }
      }
    ' "$action"
  ); then
    log "Separate city checks failed for $name. Verify the runner, routing and all three pinned revisions."
    return 1
  fi
}

smoke_release() {
  local name="$1"
  local skip_city_domains=1
  if is_legacy "$name"; then
    log "Skipping smoke for the legacy app; its pages predate the smoke checks."
    return 0
  fi
  if [ "$CITY_ROUTING" = separate ] || city_domains_on_prod; then
    skip_city_domains=0
  fi
  (
    cd "$RELEASES_DIR/$name" || exit 1
    SMOKE_BASE_URL="$SITE_URL" \
      SMOKE_SKIP_PUBLIC_DOMAINS="$skip_city_domains" \
      SMOKE_EXPECTED_GIT_SHA="$name" \
      npm run smoke:dev
  )
}

go_live() {
  local name="$1"
  point_current_at "$name" || return 1
  restart_app "$name" || return 1
  wait_until_serving "$name" || return 1
  smoke_release "$name" || return 1
  pm2 save 9>&- || return 1
}

repair_local_articles() {
  # Older builds overwrote the runtime local article list with the radar store.
  # Runs after the new release serves, so the old server can't overwrite it again.
  local name="$1"
  local script="$RELEASES_DIR/$name/scripts/arizona_radar/restore_local_articles_runtime.cjs"
  if [ ! -f "$script" ]; then
    return 0
  fi
  if ! (export_runtime_env && node "$script"); then
    log "Could not check the runtime local article list."
  fi
}

record_history() {
  printf '%s\n' "$1" >> "$HISTORY_FILE"
}

prune_releases() {
  local keep
  local entry
  local name
  keep="$(link_name "$CURRENT_LINK") $(link_name "$PREVIOUS_LINK")"
  if [ -f "$HISTORY_FILE" ]; then
    keep="$keep $(awk '{ line[NR] = $0 } END { for (i = NR; i > 0; i--) if (!seen[line[i]]++) print line[i] }' "$HISTORY_FILE" | head -n "$KEEP_RELEASES" | tr '\n' ' ')"
  fi

  for entry in "$RELEASES_DIR"/*; do
    [ -e "$entry" ] || [ -L "$entry" ] || continue
    name="$(basename "$entry")"
    case " $keep " in
      *" $name "*) continue ;;
    esac
    # No trailing slash: for the legacy symlink this removes only the link.
    rm -rf "$entry"
    log "Removed old release $name"
  done
}

# The current link changes before PM2 starts. A failed start, check or save
# must be retryable even if the link already names the requested release.
# Only release names are recorded, never a copy of the runtime environment.
read_recovery() {
  local current="$1" entry
  pending_target=""
  if [ ! -e "$RECOVERY_FILE" ] && [ ! -L "$RECOVERY_FILE" ]; then
    return 0
  fi
  [ -f "$RECOVERY_FILE" ] && [ ! -L "$RECOVERY_FILE" ] ||
    fail "Invalid recovery record. Review it before continuing."
  entry="$(cat "$RECOVERY_FILE")"
  local pattern="^(manual|automatic|replacement) ([0-9a-f]{40}|$LEGACY_RELEASE) ([0-9a-f]{40}|$LEGACY_RELEASE)$"
  [[ "$entry" =~ $pattern ]] || fail "Invalid recovery record. Review it before continuing."
  pending_kind="${BASH_REMATCH[1]}"
  pending_from="${BASH_REMATCH[2]}"
  pending_target="${BASH_REMATCH[3]}"
  if [ "$pending_from" = "$pending_target" ] ||
     { [ "$current" != "$pending_from" ] && [ "$current" != "$pending_target" ]; }; then
    fail "Recovery record disagrees with the selected release. Review it before continuing."
  fi
}

record_recovery() {
  local kind="$1" from="$2" target="$3" record
  # With the build lock held, replace the complete record in a single rename
  # before modifying any link or deleting the previous PM2 process.
  record="$(mktemp "$SHARED_DIR/.rollback.XXXXXXXX")" || return 1
  printf '%s %s %s\n' "$kind" "$from" "$target" > "$record" &&
    mv -f "$record" "$RECOVERY_FILE" || return 1
}

finish_recovery() {
  local kind="$1" from="$2" target="$3"
  go_live "$target" || return 1
  # A failed deployment is never promoted to the previous good release.
  if [ "$kind" = manual ]; then
    ln -sfn "releases/$from" "$PREVIOUS_LINK" || return 1
  elif [ "$kind" = replacement ]; then
    record_history "$target" || return 1
  fi
  rm -f "$RECOVERY_FILE" || return 1
}

cmd_deploy() {
  local sha="${1:-}"
  local before

  require_sha "$sha"
  acquire_build_lock
  bootstrap
  before="$(link_name "$CURRENT_LINK")"
  read_recovery "$before"
  if [ -n "$pending_target" ] && { [ "$sha" = "$pending_target" ] || [ "$sha" = "$pending_from" ]; }; then
    fail "Use rollback to retry $pending_target before deploying either recorded release."
  fi
  # build_release removes incomplete folders. Never rebuild a serving folder.
  if [ "$before" = "$sha" ] && [ ! -f "$RELEASES_DIR/$sha/.deploy-complete" ]; then
    fail "Current release lacks its build marker. The live site was not touched."
  fi
  if [ -z "$pending_target" ] && [ "$before" != "$sha" ]; then
    check_city_runner "$before" probe || fail "Cannot verify the serving release and separate peers before deployment."
  fi
  build_release "$sha"
  # Reject a cached build with changed settings before moving the live link.
  directory_release_settings activate "$sha" || fail "Review the release settings and use a fresh build. The live site was not touched."

  # If the pending release cannot be repaired, a separately approved, fully
  # checked read-only build can restore service. Never automatically fall back
  # to an unverified or writable release during this recovery.
  if [ -n "$pending_target" ]; then
    [ "$DIRECTORY_SOURCE" = snapshot ] ||
      fail "Retry rollback to $pending_target or deploy a distinct reviewed snapshot."
    check_city_runner "$sha" probe || fail "Separate city checks failed. The pending recovery was preserved."
    check_release "$sha" || fail "Snapshot readiness failed. The pending recovery was preserved."
    record_recovery replacement "$before" "$sha" &&
      finish_recovery replacement "$before" "$sha" ||
      fail "Read-only recovery failed. Check service and retry the pending rollback."
    log "Read-only service restored. Verify both releases before the next deployment."
    return 0
  fi

  if [ -n "$before" ] && [ "$before" != "$sha" ] && ! (directory_release_settings restore "$before"); then
    fail "Cannot verify the rollback settings for $before. The live site was not touched."
  fi

  check_release "$sha" || fail "Candidate build or directory readiness failed. The live site was not touched."

  if [ "$before" = "$sha" ]; then
    export_runtime_env
    export_release_env "$sha"
    wait_until_serving "$sha" && smoke_release "$sha" ||
      fail "The current release failed its recheck. PM2 was not restarted."
    log "Rechecked $sha without a restart."
    return 0
  fi

  # Persist the last known release before activation. An interrupted SSH run
  # must leave the same recovery path as an explicit start or smoke failure.
  is_legacy "$before" || require_sha "$before"
  record_recovery automatic "$sha" "$before" ||
    fail "Could not save the recovery record. The live site was not touched."
  # `previous` only moves once the new release passes its checks.
  if go_live "$sha"; then
    if [ -n "$before" ] && [ "$before" != "$sha" ]; then
      ln -sfn "releases/$before" "$PREVIOUS_LINK"
    fi
    record_history "$sha"
    rm -f "$RECOVERY_FILE"
    repair_local_articles "$sha"
    prune_releases
    log "Deployed $sha to $SITE_URL."
    return 0
  fi

  log "Deploy of $sha failed its checks; switching back to $before."
  if directory_release_settings restore "$before" && check_release "$before" &&
     finish_recovery automatic "$sha" "$before"; then
    log "Switched back to $before. The site is serving the release it had before this deploy."
  else
    log "The switch back to $before also failed its checks. Check $SITE_URL now."
  fi
  fail "Deploy of $sha failed."
}

cmd_rollback() {
  local target="${1:-}"
  local current kind=manual from

  # Serialize manual recovery with the dev build and production activation.
  # Automatic recovery is already inside cmd_deploy's critical section.
  acquire_build_lock
  current="$(link_name "$CURRENT_LINK")"
  if [ -z "$current" ]; then
    fail "No current release; nothing to roll back."
  fi

  from="$current"
  read_recovery "$current"
  if [ -n "$pending_target" ]; then
    if [ -n "$target" ] && [ "$target" != "$pending_target" ]; then
      fail "An earlier recovery is incomplete. Only retry $pending_target."
    fi
    from="$pending_from"
    target="$pending_target"
    kind="$pending_kind"
    log "Retrying incomplete recovery to $target."
  elif [ -n "$target" ]; then
    require_sha "$target"
  else
    target="$(link_name "$PREVIOUS_LINK")"
    if [ -z "$target" ]; then
      fail "No previous release recorded. Pass a SHA from $RELEASES_DIR."
    fi
  fi

  is_legacy "$target" || require_sha "$target"
  is_legacy "$from" || require_sha "$from"
  if [ "$target" = "$from" ]; then
    fail "$target is already live."
  fi
  if [ ! -e "$RELEASES_DIR/$target" ]; then
    fail "Release $target is not on the server."
  fi
  if ! is_legacy "$target" && [ ! -f "$RELEASES_DIR/$target/.deploy-complete" ]; then
    fail "Release $target never finished building."
  fi

  log "Rolling back from $current to $target."
  # A rollback restores the old build's choices after a shared env change.
  directory_release_settings restore "$target" || fail "Missing or invalid settings for $target. The live site was not touched."
  if [ "$kind" = replacement ] && [ "$DIRECTORY_SOURCE" != snapshot ]; then
    fail "A pending replacement must remain read only."
  fi
  check_release "$target" || fail "Rollback build or directory readiness failed. The live site was not touched."
  if ! record_recovery "$kind" "$from" "$target" || ! finish_recovery "$kind" "$from" "$target"; then
    fail "Rollback to $target failed. Check $SITE_URL now. Keep writes paused and retry the same rollback."
  fi
  log "Recovered $target and passed its checks."
}

case "${1:-}" in
  deploy) cmd_deploy "${2:-}" ;;
  rollback) cmd_rollback "${2:-}" ;;
  *) fail "Usage: deploy-prod.sh deploy <sha> | rollback [<sha>]" ;;
esac
