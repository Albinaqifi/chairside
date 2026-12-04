import type { CalendarDay } from '@/lib/calendar-day';
import { isUuid } from '@/lib/ids';

/*
 * The calendar's addresses (E01-T07b, D-128): `/calendar?day=…` is the day view and
 * `/calendar?view=week&day=…` the week of that day; without `day`, the clinic's today. `&open=…` on a
 * day names a visit whose drawer the day opens with (E01-T07c). Pure, so the rules are unit-tested.
 * The day itself is read by ./day.ts (askedDay).
 */

/** True for `?view=week`; anything else (none, repeated, another word) is the day view. */
export function askedWeek(value: string | string[] | undefined): boolean {
  return value === 'week';
}

/** The address of a day of the calendar: the day and nothing else. */
export function dayHref(day: CalendarDay): string {
  return `/calendar?day=${day}`;
}

/**
 * The visit `?open=` names: one lower-case UUID, as the ids are stored and the week writes them; else
 * (none, repeated, upper-case, anything else) null. It is only looked up among the visits the day's
 * own read returned.
 */
export function askedOpen(value: string | string[] | undefined): string | null {
  return isUuid(value) && value === value.toLowerCase() ? value : null;
}

/** The address of a day that opens with a visit's drawer: the week's link to a visit. */
export function visitHref(day: CalendarDay, appointmentId: string): string {
  return `${dayHref(day)}&open=${appointmentId}`;
}

/** The day view of the day the address names, or of the clinic's today (null). */
export function dayViewHref(day: CalendarDay | null): string {
  return day === null ? '/calendar' : dayHref(day);
}

/** The week of the day the address names, or of the clinic's today (null). */
export function weekHref(day: CalendarDay | null): string {
  return day === null ? '/calendar?view=week' : `/calendar?view=week&day=${day}`;
}
