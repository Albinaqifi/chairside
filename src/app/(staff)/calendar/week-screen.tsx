'use client';

import type { CalendarDay } from '@/lib/calendar-day';
import { useColumnChoice } from './calendar-views';
import { toggleColumn } from './filter';
import type { CalendarWeekView } from './week';
import { WeekCalendar } from './week-calendar';
import { weekShown } from './week-shown';

/**
 * The calendar's week in the browser (E01-T07b): the week the page read, drawn by WeekCalendar, for
 * the filter's choice, which the day view shares (./calendar-views.tsx). Nothing is read again on use
 * and nothing is done from here: the week is as old as its render, and a day or a visit opens the day
 * view, a visit with its drawer there (E01-T07c).
 */
export function WeekScreen({
  week,
  asked,
}: {
  week: CalendarWeekView;
  /** The day the page's address asks for, or null for the clinic's today. */
  asked: CalendarDay | null;
}) {
  const [choice, setChoice] = useColumnChoice();
  const laneIds = week.lanes.map((lane) => lane.providerId);
  return (
    <WeekCalendar
      week={week}
      asked={asked}
      shown={weekShown(choice, week)}
      onToggle={(providerId) => setChoice((before) => toggleColumn(before, laneIds, providerId))}
    />
  );
}
