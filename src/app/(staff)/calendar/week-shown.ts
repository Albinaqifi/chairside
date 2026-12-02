import type { CalendarDayView } from './day';
import { shownColumns, type ColumnChoice } from './filter';
import type { CalendarWeekView, WeekLane } from './week';

/*
 * What the week shows for the filter's choice (E01-T07b): pure, no React. A day of the week shows
 * what its Day view shows, so each day goes by the day view's own rule on its own columns
 * (./filter.ts, shownColumns), never by the week's lanes as a whole.
 */

export interface WeekShown {
  /** The week's chips that are pressed: shownColumns over the lanes' ids. */
  pressed: string[];
  /** The lanes drawn, on every day at the same place: those shown on any day, in the layout's order. */
  lanes: WeekLane[];
  /** Each day shown, with the providers whose visits it draws and counts. */
  days: { view: CalendarDayView; shown: string[] }[];
}

/**
 * `pressed` and the lanes differ only when the choice names inactive providers alone: a day without
 * their column then shows every one of its columns, as its Day view does, so its count never says 0
 * for a day that has visits (E01-T07a tester).
 */
export function weekShown(choice: ColumnChoice, week: CalendarWeekView): WeekShown {
  const days = week.days.map((view) => ({
    view,
    shown: shownColumns(
      choice,
      view.columns.map((column) => column.providerId),
    ),
  }));
  const drawn = new Set(days.flatMap((day) => day.shown));
  return {
    pressed: shownColumns(
      choice,
      week.lanes.map((lane) => lane.providerId),
    ),
    lanes: week.lanes.filter((lane) => drawn.has(lane.providerId)),
    days,
  };
}
