import type { Role } from '@/modules/auth';
import type { AppointmentBlock, CalendarDayView, Column } from './calendar/day';

/*
 * What Today shows (E01-T10): pure rules over the calendar's own day, no React, no database and no
 * clock, so they are unit-tested. The screen (./today-screen.tsx) draws them.
 */

/** A visit of the day with the column it is in: the provider's name, short name and colour. */
export interface TodayVisit {
  block: AppointmentBlock;
  column: Column;
}

/**
 * The provider whose visits alone a member sees on Today, or null for everyone's (owner,
 * 2026-12-06): a dentist or a hygienist whose membership is linked to a provider sees that provider's
 * visits; the owner, the front desk, and a dentist or hygienist linked to none see every provider's.
 * Every visit is in the calendar.
 */
export function ownOnly(role: Role, ownProviderId: string | null): string | null {
  return (role === 'dentist' || role === 'hygienist') && ownProviderId !== null
    ? ownProviderId
    : null;
}

/**
 * The visits Today lists: the day's appointment blocks of the columns the member sees, flattened and
 * in start order, then by id, so two visits that start together keep a fixed order. The day is the
 * calendar's, a visit that began yesterday and runs past midnight included; a break is no visit.
 */
export function visitsFor(
  view: CalendarDayView,
  role: Role,
  ownProviderId: string | null,
): TodayVisit[] {
  const only = ownOnly(role, ownProviderId);
  const visits: TodayVisit[] = [];
  for (const column of view.columns) {
    if (only !== null && column.providerId !== only) continue;
    for (const block of column.blocks) {
      if (block.kind === 'appointment') visits.push({ block, column });
    }
  }
  return visits.sort(
    (a, b) => compare(a.block.startsAt, b.block.startsAt) || compare(a.block.id, b.block.id),
  );
}

/**
 * The ids of the columns the list shows, for New appointment's first provider: the member's own
 * column alone, or every column (also when the own column is not in the day: nothing is booked with
 * a provider who has no column).
 */
export function shownColumnIds(
  view: CalendarDayView,
  role: Role,
  ownProviderId: string | null,
): string[] {
  const ids = view.columns.map((column) => column.providerId);
  const only = ownOnly(role, ownProviderId);
  return only !== null && ids.includes(only) ? [only] : ids;
}

/** The three counts above the list. */
export interface TodayCounts {
  /** Confirmed, arrived and completed, as the demo counts them. */
  confirmed: number;
  /** Booked: not confirmed yet. It is the demo's "no reply" once E02 sends reminders. */
  booked: number;
  /** Cancelled and no-show. */
  cancelled: number;
}

/** The counts of the visits listed, 0 included. */
export function todayCounts(visits: readonly TodayVisit[]): TodayCounts {
  const counts: TodayCounts = { confirmed: 0, booked: 0, cancelled: 0 };
  for (const { block } of visits) {
    if (block.status === 'booked') counts.booked += 1;
    else if (block.status === 'cancelled' || block.status === 'no_show') counts.cancelled += 1;
    else counts.confirmed += 1;
  }
  return counts;
}

/** The part of the day a greeting names. */
export type Greeting = 'morning' | 'afternoon' | 'evening';

/** The greeting for a minute of the clinic's day: morning before 12:00, afternoon from 12:00, evening from 18:00. */
export function greetingFor(minute: number): Greeting {
  if (minute >= 18 * 60) return 'evening';
  if (minute >= 12 * 60) return 'afternoon';
  return 'morning';
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
