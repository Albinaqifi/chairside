import type { CalendarDay } from '@/lib/calendar-day';

/*
 * The calendar's addresses (E01-T07b, D-128): `/calendar?day=…` is the day view and
 * `/calendar?view=week&day=…` the week of that day; without `day`, the clinic's today. Pure, so the
 * rules are unit-tested. The day itself is read by ./day.ts (askedDay).
 */

/** True for `?view=week`; anything else (none, repeated, another word) is the day view. */
export function askedWeek(value: string | string[] | undefined): boolean {
  return value === 'week';
}

/** The address of a day of the calendar: the day and nothing else. */
export function dayHref(day: CalendarDay): string {
  return `/calendar?day=${day}`;
}

/** The day view of the day the address names, or of the clinic's today (null). */
export function dayViewHref(day: CalendarDay | null): string {
  return day === null ? '/calendar' : dayHref(day);
}

/** The week of the day the address names, or of the clinic's today (null). */
export function weekHref(day: CalendarDay | null): string {
  return day === null ? '/calendar?view=week' : `/calendar?view=week&day=${day}`;
}
