import { addDays, isoWeekday, type CalendarDay } from '@/lib/calendar-day';
import type { Provider } from '@/modules/scheduling';
import type { OpeningHours } from '@/modules/tenancy';
import type { AppointmentBlock, CalendarDayView, Span } from './day';

/*
 * The calendar's week (E01-T07a, D-128), laid out: pure functions, no database and no clock. A week
 * runs Monday to Sunday, and each of its days is the day view's own CalendarDayView (./day.ts), so a
 * block or a count cannot differ between the two views. Nothing in a day is changed here: its `grid`
 * and `shaded` are still the day's own, narrower than the week's `grid` at times.
 */

/** The last day the calendar can show (./day.ts, isShownDay): a day after it is no `YYYY-MM-DD`. */
const LAST_DAY: CalendarDay = '9999-12-31';

/** The first day the calendar can show, a Monday: no week starts before it. */
const FIRST_MONDAY: CalendarDay = '0001-01-01';

/** One provider's lane, at the same place on every day of the week. */
export interface WeekLane {
  providerId: string;
  name: string;
  /** The provider's short name: its chip in the filter. */
  shortName: string;
  chairLabel: string;
  hue: number;
  /** False for an inactive provider, who has a lane for a visit on one of the shown days. */
  active: boolean;
}

/** The week as the calendar shows it. */
export interface CalendarWeekView {
  /** The week's Monday. */
  start: CalendarDay;
  /** The clinic's today, in its zone. */
  today: CalendarDay;
  /** The Monday a week before, or null when that week holds no day the calendar can show. */
  previous: CalendarDay | null;
  /** The Monday a week after, or null in the calendar's last week. */
  next: CalendarDay | null;
  /** The days shown (daysShown), in order. */
  days: CalendarDayView[];
  /** The providers with a column on any shown day, in the order the day view gives its columns. */
  lanes: WeekLane[];
  /** The hours the week's grid runs: every shown day's grid together, whole hours. */
  grid: Span;
}

/**
 * What the week's read gives (./actions.ts): the week, and the provider the reader's membership is
 * linked to, whose lane the calendar opens on, or null. No treatment types: the week books nothing.
 */
export interface CalendarWeekRead {
  week: CalendarWeekView;
  ownProviderId: string | null;
}

/**
 * The days of the week that starts on this Monday: seven, but fewer in the calendar's last week,
 * which is cut at 9999-12-31. addDays is never asked for the day after it.
 */
export function daysOfWeek(start: CalendarDay): CalendarDay[] {
  const days = [start];
  let day = start;
  while (days.length < 7 && day < LAST_DAY) {
    day = addDays(day, 1);
    days.push(day);
  }
  return days;
}

/**
 * The days the week shows (D-128): Monday to Friday always; Saturday and Sunday only when the clinic
 * has opening hours on that weekday (a closed date then shows, as closed) or the day holds a visit
 * of any status.
 */
export function daysShown(
  days: readonly CalendarDayView[],
  hours: readonly OpeningHours[],
): CalendarDayView[] {
  return days.filter((view) => {
    const weekday = isoWeekday(view.day);
    return (
      weekday <= 5 || view.appointmentCount > 0 || hours.some((found) => found.weekday === weekday)
    );
  });
}

/** What the week is laid out from. */
export interface WeekRows {
  /** The week's Monday. */
  start: CalendarDay;
  /** The clinic's today, in its zone. */
  today: CalendarDay;
  /** The clinic's opening hours on every weekday it opens. */
  hours: readonly OpeningHours[];
  /** Every provider of the clinic, active or not, in the calendar's order. */
  providers: readonly Provider[];
  /** Each day of the week (daysOfWeek), laid out as the day view lays it out. */
  days: readonly CalendarDayView[];
}

/**
 * The week laid out: the days it shows; a lane for each provider with a column on any of them, in
 * the provider list's order; the grid from the earliest start to the latest end of their grids, so
 * every day's blocks sit on one axis; the Mondays a week away.
 */
export function layoutWeek(rows: WeekRows): CalendarWeekView {
  const days = daysShown(rows.days, rows.hours);
  const withColumn = new Set(days.flatMap((view) => view.columns.map((found) => found.providerId)));
  return {
    start: rows.start,
    today: rows.today,
    previous: rows.start > FIRST_MONDAY ? addDays(rows.start, -7) : null,
    next: rows.start <= addDays(LAST_DAY, -7) ? addDays(rows.start, 7) : null,
    days,
    lanes: rows.providers
      .filter((provider) => withColumn.has(provider.id))
      .map((provider) => ({
        providerId: provider.id,
        name: provider.name,
        shortName: provider.shortName,
        chairLabel: provider.chairLabel,
        hue: provider.colorHue,
        active: provider.active,
      })),
    // Monday to Friday are always shown, so there is a day to take each end from.
    grid: {
      from: Math.min(...days.map((view) => view.grid.from)),
      to: Math.max(...days.map((view) => view.grid.to)),
    },
  };
}

/** One day's counts in the week. */
export interface DayCounts {
  /** The visits in the shown providers' columns, of every status. */
  appointments: number;
  /** How many of those are a no-show. */
  noShows: number;
}

/**
 * A day's counts for the providers whose lanes show (`shown`, from ./filter.ts's shownColumns), as
 * the day view counts its own line: the visits of the shown columns, of every status. A visit in a
 * hidden column counts nowhere.
 */
export function dayCounts(view: CalendarDayView, shown: readonly string[]): DayCounts {
  const visits = view.columns
    .filter((column) => shown.includes(column.providerId))
    .flatMap((column) => column.blocks)
    .filter((block): block is AppointmentBlock => block.kind === 'appointment');
  return {
    appointments: visits.length,
    noShows: visits.filter((visit) => visit.status === 'no_show').length,
  };
}
