import type { Event, ResourceLink } from '@/lib/types';

const DAY_MS = 86_400_000;
const ARIZONA_OFFSET = 7 * 60 * 60 * 1000; // Metro Phoenix stays at UTC-7.

// Calendar records need a real ISO date with an explicit time zone. JS would
// otherwise silently normalize February 30, or interpret a time in the host zone.
function instant(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    return Number.NaN;
  }
  const date = value.slice(0, 10);
  if (!Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) {
    return Number.NaN;
  }
  return Date.parse(value);
}

export function eventStatus(
  event: Pick<Event, 'startDate' | 'endDate'>,
  now: Date = new Date()
): 'upcoming' | 'past' | 'undated' {
  const start = instant(event.startDate);
  const end = event.endDate === undefined
    ? Math.floor((start - ARIZONA_OFFSET) / DAY_MS) * DAY_MS + DAY_MS + ARIZONA_OFFSET
    : instant(event.endDate);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 'undated';
  return end <= now.getTime() ? 'past' : 'upcoming';
}

export function liveEventLinks(event: Event, now: Date): ResourceLink[] {
  if (eventStatus(event, now) !== 'upcoming') return [];
  if (event.ticketOptions) {
    return event.ticketOptions
      .filter((option) => instant(option.until) > now.getTime())
      .map(({ url, label }) => ({ url, label, source: event.organizer }));
  }
  return event.ticketUrl ? [{ url: event.ticketUrl, label: event.title, source: event.organizer }] : [];
}
