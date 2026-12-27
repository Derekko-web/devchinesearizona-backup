import { closeSync, constants, fstatSync, openSync, readSync } from 'node:fs';

const DEFAULT_WINDOW_MINUTES = 60;
const MONTHS = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
};
// nginx combined log time, e.g. [25/Nov/2026:04:03:37 +0000]
const ACCESS_LOG_TIME_PATTERN =
  /\[(\d{2})\/([A-Z][a-z]{2})\/(\d{4}):(\d{2}):(\d{2}):(\d{2}) ([+-])(\d{2})(\d{2})\]/;

export function timestampFromAccessLogLine(line) {
  const match = String(line || '').match(ACCESS_LOG_TIME_PATTERN);
  if (!match) {
    return null;
  }

  const [, day, monthName, year, hour, minute, second, sign, offsetHours, offsetMinutes] = match;
  const month = MONTHS[monthName];
  if (month === undefined) {
    return null;
  }

  const utc = Date.UTC(
    Number(year),
    month,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second)
  );
  const offsetMs = (Number(offsetHours) * 60 + Number(offsetMinutes)) * 60 * 1000;
  return sign === '+' ? utc - offsetMs : utc + offsetMs;
}

// Read status from the outer nginx combined record, never its referrer or agent.
const combined = /^\S+\s+\S+\s+\S+\s+(\[[^\]]+\])\s+"([^"]*)"\s+(\d{3})(?:\s|$)/;
const heldRequest = /^(?:GET|HEAD) \/(?:(en|zh)\/)?(advertise|add-business)(?:\?([^\s#]{1,2048}))? HTTP\/(?:1\.[01]|[23](?:\.0)?)$/;
const maxTail = 4 * 1024 * 1024;

function isHeldPage(request, intakeOnly) {
  const match = heldRequest.exec(request);
  if (!match) return false;
  const [, locale, page, query] = match;
  // The public intake guard runs before the English redirect. The snapshot
  // redirects /en instead, so its 503 responses must remain actionable.
  if (locale === 'en' && intakeOnly !== true) return false;
  if (!query) return true;
  if (page !== 'add-business') return false;
  // Older listing pages link to the paused owner form with a business name
  // and optionally a slug. Never copy either value into a finding.
  const pairs = query.split('&');
  if (pairs.length > 2) return false;
  const names = pairs.filter((part) => /^businessName=[^&]+$/.test(part));
  const slugs = pairs.filter((part) => /^businessSlug=[a-z0-9-]+$/.test(part));
  return names.length === 1 && names.length + slugs.length === pairs.length;
}

function accessTail(path, sampleSize) {
  const fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const file = fstatSync(fd);
    if (!file.isFile() || file.size === 0) return [];
    const start = Math.max(0, file.size - maxTail);
    const data = Buffer.alloc(file.size - start);
    if (readSync(fd, data, 0, data.length, start) !== data.length) return [];
    const lines = data.toString('utf8').split(/\r?\n/);
    if (start) lines.shift(); // The first record may be partial.
    if (!lines.at(-1)) lines.pop();
    return lines.slice(-sampleSize);
  } finally {
    closeSync(fd);
  }
}

// Only healthy sites can report an expected hold. Keep these visible as a count.
export function independentAccessSample(path, { healthy, intakeOnly = false, now = Date.now(), sampleSize, windowMinutes }) {
  let lines;
  try {
    lines = accessTail(path, sampleSize);
  } catch {
    return { unavailable: true };
  }
  if (!lines.length) return { unavailable: true };
  let count = 0;
  let held = 0;
  let unavailable = false;
  for (const line of lines) {
    const match = combined.exec(line);
    const timestamp = match && timestampFromAccessLogLine(match[1]);
    if (timestamp === null) {
      unavailable = true;
      continue;
    }
    if (now - timestamp > windowMinutes * 60_000 || !match[3].startsWith('5')) continue;
    if (healthy === true && match[3] === '503' && isHeldPage(match[2], intakeOnly)) held += 1;
    else count += 1;
  }
  return { count, held, unavailable };
}

function isServerError(line) {
  return /^5\d\d$/.test(line.split(/\s+/)[8] || '');
}

// Returns the 5xx lines that happened within the window, so an old burst
// (for example one deploy restart) stops counting once it ages out.
export function recentServerErrorLines(lines, options = {}) {
  const now = options.now ?? Date.now();
  const windowMinutes =
    Number.isFinite(Number(options.windowMinutes)) && Number(options.windowMinutes) > 0
      ? Number(options.windowMinutes)
      : DEFAULT_WINDOW_MINUTES;
  const windowMs = windowMinutes * 60 * 1000;
  const serverErrors = lines.filter(isServerError);
  const sawTimestamp = lines.some((line) => timestampFromAccessLogLine(line) !== null);

  if (!sawTimestamp) {
    return serverErrors;
  }

  return serverErrors.filter((line) => {
    const timestamp = timestampFromAccessLogLine(line);
    return timestamp !== null && now - timestamp <= windowMs;
  });
}
