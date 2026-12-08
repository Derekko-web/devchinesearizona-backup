import type { Business } from '@/lib/types';

type BusinessHoursState = 'open' | 'closed' | 'unknown';

export function normalize(value?: string | null): string {
  return value?.trim().toLowerCase() ?? '';
}

const arizonaTimeFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Phoenix',
  weekday: 'long',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const weekdayIndexByLabel: Record<string, number> = {
  sunday: 0,
  sun: 0,
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  wednesday: 3,
  wed: 3,
  thursday: 4,
  thu: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
};

function getArizonaDateParts(date: Date) {
  const parts = arizonaTimeFormatter.formatToParts(date);
  const weekday = parts.find((part) => part.type === 'weekday')?.value;
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? '-1');
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? '-1');

  return {
    weekdayIndex: weekday ? weekdayIndexByLabel[normalize(weekday)] : undefined,
    // Some engines print midnight as "24" with hour12: false; it is minute 0.
    minutesSinceMidnight: hour >= 0 && minute >= 0 ? (hour % 24) * 60 + minute : undefined,
  };
}

function weekdayIndexesForLabel(label: string): number[] {
  const normalized = normalize(label);
  if (!normalized) {
    return [];
  }

  const rangeMatch = normalized.match(/^([a-z]+)\s*-\s*([a-z]+)$/);
  if (rangeMatch) {
    const start = weekdayIndexByLabel[rangeMatch[1]];
    const end = weekdayIndexByLabel[rangeMatch[2]];

    if (start === undefined || end === undefined) {
      return [];
    }

    if (start <= end) {
      return Array.from({ length: end - start + 1 }, (_, index) => start + index);
    }

    return [
      ...Array.from({ length: 7 - start }, (_, index) => start + index),
      ...Array.from({ length: end + 1 }, (_, index) => index),
    ];
  }

  return normalized
    .split(',')
    .map((part) => weekdayIndexByLabel[part.trim()])
    .filter((value): value is number => value !== undefined);
}

function parseClockMinutes(value: string): number | undefined {
  const twelveHourMatch = value.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (twelveHourMatch) {
    const hour = Number(twelveHourMatch[1]) % 12;
    const minute = Number(twelveHourMatch[2]);
    const isPm = twelveHourMatch[3].toUpperCase() === 'PM';
    return (isPm ? hour + 12 : hour) * 60 + minute;
  }

  const twentyFourHourMatch = value.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (twentyFourHourMatch) {
    return Number(twentyFourHourMatch[1]) * 60 + Number(twentyFourHourMatch[2]);
  }

  return undefined;
}

function parseTimeRange(value: string): { start: number; end: number } | undefined {
  const [startLabel, endLabel] = value.split(/\s*-\s*/);
  if (!startLabel || !endLabel) {
    return undefined;
  }

  const start = parseClockMinutes(startLabel);
  const end = parseClockMinutes(endLabel);
  if (start === undefined || end === undefined) {
    return undefined;
  }

  return { start, end };
}

// One row can hold several windows for the same days, e.g.
// "11:30 - 15:00, 17:00 - 21:30, 22:00 - 00:30". A row with any part we cannot
// read is skipped as a whole, as before.
function parseTimeRanges(value: string): Array<{ start: number; end: number }> | undefined {
  const ranges = value
    .split(/\s*[,;]\s*/)
    .filter(Boolean)
    .map(parseTimeRange);

  if (ranges.length === 0 || ranges.some((range) => !range)) {
    return undefined;
  }

  return ranges as Array<{ start: number; end: number }>;
}

// An overnight range ("11:00 - 02:00", start later than end) belongs to the day
// it starts on (#641). On that day it counts from the start time to midnight;
// the early-morning part is read from the row of the day before, below. An end
// of 00:00 is midnight at the end of the day. The same start and end
// ("00:00 - 00:00") means open all day.
function isOpenOnStartDay(
  minutesSinceMidnight: number,
  range: {
    start: number;
    end: number;
  }
): boolean {
  if (range.start === range.end) {
    return true;
  }

  if (range.start < range.end) {
    return minutesSinceMidnight >= range.start && minutesSinceMidnight < range.end;
  }

  return minutesSinceMidnight >= range.start;
}

// The part of yesterday's overnight range that runs into this morning.
function isOpenAfterMidnight(
  minutesSinceMidnight: number,
  range: {
    start: number;
    end: number;
  }
): boolean {
  return range.start > range.end && minutesSinceMidnight < range.end;
}

// The state right now in Arizona time, plus the stored values of today's own
// rows that we can read ("11:00 - 21:00", "Closed"), in order. Lunch and dinner
// are often separate rows for the same day (#651).
function readBusinessHours(
  business: Pick<Business, 'hours'>,
  date: Date
): { state: BusinessHoursState; todayValues: string[] } {
  if (business.hours.length === 0) {
    return { state: 'unknown', todayValues: [] };
  }

  const { weekdayIndex, minutesSinceMidnight } = getArizonaDateParts(date);
  if (weekdayIndex === undefined || minutesSinceMidnight === undefined) {
    return { state: 'unknown', todayValues: [] };
  }

  const yesterdayIndex = (weekdayIndex + 6) % 7;
  const todayValues: string[] = [];
  let isOpen = false;

  for (const row of business.hours) {
    const weekdayIndexes = weekdayIndexesForLabel(row.label);
    const isToday = weekdayIndexes.includes(weekdayIndex);
    const isYesterday = weekdayIndexes.includes(yesterdayIndex);
    if (!isToday && !isYesterday) {
      continue;
    }

    const normalizedValue = normalize(row.value);
    if (normalizedValue === 'closed') {
      if (isToday) {
        todayValues.push(row.value);
      }
      continue;
    }

    const ranges = parseTimeRanges(row.value);
    if (!ranges) {
      continue;
    }

    if (isToday) {
      todayValues.push(row.value);
      isOpen ||= ranges.some((range) => isOpenOnStartDay(minutesSinceMidnight, range));
    }

    if (isYesterday) {
      isOpen ||= ranges.some((range) => isOpenAfterMidnight(minutesSinceMidnight, range));
    }
  }

  if (isOpen) {
    return { state: 'open', todayValues };
  }

  return { state: todayValues.length > 0 ? 'closed' : 'unknown', todayValues };
}

export function getBusinessHoursState(business: Business, date: Date = new Date()): BusinessHoursState {
  return readBusinessHours(business, date).state;
}

export type BusinessHoursToday = {
  state: 'open' | 'closed';
  todayValues: string[];
};

// For the listing page (#649): whether the business is open right now, and
// today's own rows. Nothing when today's hours cannot be read.
export function getBusinessHoursToday(
  business: Pick<Business, 'hours'>,
  date: Date = new Date()
): BusinessHoursToday | undefined {
  const { state, todayValues } = readBusinessHours(business, date);
  return state === 'unknown' ? undefined : { state, todayValues };
}
