import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import type { CalendarDay } from '@/lib/calendar-day';
import { cn } from '@/ui/cn';
import { dayHref, visitHref, weekHref } from './address';
import { outsideHours, type AppointmentBlock, type CalendarDayView, type Span } from './day';
import {
  cssVariables,
  HOUR_LABEL,
  NAV_LINK,
  ProviderChip,
  STATUS_LOOK,
  STRUCK,
  TIME,
} from './day-calendar';
import { ViewToggle } from './view-toggle';
import { dayCounts, type CalendarWeekView, type WeekLane } from './week';
import type { WeekShown } from './week-shown';

/** Pixels per minute in the week, the demo's `WPX` (logic line 1519): an hour is 57 px. */
export const WEEK_PX_PER_MINUTE = 0.95;

/** A date of the week is no moment: it is formatted in UTC (CLAUDE.md, Dates and times). */
const DAY_HEADER = { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' } as const;
const DAY_IN_NAME = { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' } as const;

/**
 * The calendar's week (E01-T07b, demo lines 284–314 and logic lines 1835–1845): Previous week, This
 * week and Next week, the week's days as the title, the filter's chips and Day | Week, the count of
 * the appointments and lanes shown, then a column per day shown on one hour axis, each with a lane
 * per provider drawn. A day's header counts what its Day view counts and opens it; a visit opens its
 * day with the visit's drawer (E01-T07c). No breaks, no "now" line and no booking here (D-128).
 *
 * Each day is the day view's own CalendarDayView: its blocks sit where the day view put them, and the
 * time outside its hours is worked out again over the week's grid, which can be wider than the day's.
 */
export function WeekCalendar({
  week,
  asked,
  shown,
  onToggle,
}: {
  week: CalendarWeekView;
  /** The day the page's address asks for, or null for the clinic's today: Day keeps it. */
  asked: CalendarDay | null;
  /** The lanes and visits that show for the filter's choice (./week-shown.ts). */
  shown: WeekShown;
  /** Turns a provider's lanes off or on: a chip's click. */
  onToggle: (providerId: string) => void;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const first = week.days[0]?.day ?? week.start;
  const last = week.days.at(-1)?.day ?? week.start;
  // The year is shown when it is not the current one; the first day's only when it differs from the
  // last's too, so a week of one year names it once.
  const thisYear = week.today.slice(0, 4);
  const yearShown = first.slice(0, 4) !== thisYear || last.slice(0, 4) !== thisYear;
  const dated = (day: CalendarDay, withYear: boolean) =>
    format.dateTime(new Date(day), {
      day: 'numeric',
      month: 'long',
      year: withYear ? 'numeric' : undefined,
      timeZone: 'UTC',
    });
  const counts = shown.days.map((day) => ({ ...day, counts: dayCounts(day.view, day.shown) }));
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <nav
            aria-label={t('calendar.week.navigation')}
            className="flex overflow-hidden rounded-control border border-border-strong bg-surface"
          >
            <WeekStep to={week.previous} label={t('calendar.week.previous')}>
              <ChevronLeft aria-hidden="true" className="size-4" />
            </WeekStep>
            <Link
              href={weekHref(null)}
              className={cn(NAV_LINK, 'border-x border-border font-medium')}
            >
              {t('calendar.week.thisWeek')}
            </Link>
            <WeekStep to={week.next} label={t('calendar.week.next')}>
              <ChevronRight aria-hidden="true" className="size-4" />
            </WeekStep>
          </nav>
          <h1 className="font-serif text-heading tracking-heading">
            {t('calendar.week.title', {
              from: dated(first, first.slice(0, 4) !== last.slice(0, 4)),
              to: dated(last, yearShown),
            })}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3.5">
          {week.lanes.length > 0 && (
            <div
              role="group"
              aria-label={t('calendar.providerFilter')}
              className="flex flex-wrap gap-1.5"
            >
              {week.lanes.map((lane) => (
                <ProviderChip
                  key={lane.providerId}
                  column={lane}
                  on={shown.pressed.includes(lane.providerId)}
                  onToggle={onToggle}
                />
              ))}
            </div>
          )}
          <ViewToggle view="week" day={asked} />
        </div>
      </div>
      <p className="-mt-1.5 mb-3 text-small text-muted">
        {t('calendar.summary', {
          appointments: counts.reduce((sum, day) => sum + day.counts.appointments, 0),
          chairs: shown.lanes.length,
        })}
      </p>
      {week.lanes.length === 0 && <p className="mb-3 text-muted">{t('calendar.noProviders')}</p>}
      <div className="overflow-hidden rounded-card border border-border bg-surface">
        <div data-week-headers="" className="flex border-b border-border">
          <div className="w-14.5 shrink-0" />
          {counts.map(({ view, counts: { appointments, noShows } }) => (
            <Link
              key={view.day}
              href={dayHref(view.day)}
              aria-current={view.day === week.today ? 'date' : undefined}
              className={cn(
                'min-w-0 flex-1 border-l border-border px-3 py-2.5 text-text outline-none hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus focus-visible:outline-solid',
                view.day === week.today ? 'bg-today' : 'hover:bg-bg',
              )}
            >
              <span className="block font-semibold">
                {format.dateTime(new Date(view.day), DAY_HEADER)}
              </span>
              <span className="block text-caption text-muted">
                {noShows === 0
                  ? t('calendar.week.count', { appointments })
                  : t('calendar.week.countWithNoShows', { appointments, noShows })}
              </span>
              {view.closed && (
                <span className="block text-caption font-semibold">
                  {view.closed.why === 'closed_day'
                    ? t('calendar.closedDay', { label: view.closed.label })
                    : t('calendar.week.closed')}
                </span>
              )}
            </Link>
          ))}
        </div>
        <WeekGrid grid={week.grid} lanes={shown.lanes} days={shown.days} />
      </div>
      <p className="mt-2.5 text-small text-muted">{t('calendar.week.hint')}</p>
    </>
  );
}

/** Previous week or Next week: a link, or its arrow faded where the calendar's days end. */
function WeekStep({
  to,
  label,
  children,
}: {
  to: CalendarDay | null;
  label: string;
  children: React.ReactNode;
}) {
  if (to === null)
    return <span className="flex items-center px-3 py-2 opacity-40">{children}</span>;
  return (
    <Link href={weekHref(to)} aria-label={label} className={NAV_LINK}>
      {children}
    </Link>
  );
}

/** The hours, then a column per day, each split into the lanes drawn. */
function WeekGrid({
  grid,
  lanes,
  days,
}: {
  grid: Span;
  lanes: readonly WeekLane[];
  days: WeekShown['days'];
}) {
  const format = useFormatter();
  const hours: number[] = [];
  for (let hour = grid.from / 60; hour < grid.to / 60; hour++) hours.push(hour);
  return (
    <div className="flex" style={{ height: px(grid.to - grid.from) }}>
      <div aria-hidden="true" className="relative w-14.5 shrink-0">
        {hours.map((hour) => (
          <div
            key={hour}
            className="absolute right-2.5 -translate-y-1.75 text-caption text-muted tabular-nums"
            style={{ top: px(hour * 60 - grid.from) }}
          >
            {format.dateTime(new Date(Date.UTC(2000, 0, 1, hour)), HOUR_LABEL)}
          </div>
        ))}
      </div>
      {days.map(({ view, shown }) => (
        <div
          key={view.day}
          data-day={view.day}
          className="relative min-w-0 flex-1 border-l border-border"
          style={cssVariables({ '--calendar-hour': px(60) })}
        >
          {outsideHours(view.open, grid).map((span) => (
            <div
              key={span.from}
              data-shaded=""
              className="absolute inset-x-0 bg-outside-hours"
              style={{ top: px(span.from - grid.from), height: px(span.to - span.from) }}
            />
          ))}
          <div aria-hidden="true" className="hour-lines absolute inset-0" />
          <div className="absolute inset-0 flex">
            {lanes.map((lane) => (
              <Lane key={lane.providerId} lane={lane} view={view} shown={shown} grid={grid} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * One provider's lane on one day, a list named by both: the visits of the day's column of that
 * provider, when the day shows it. Empty when the day has no column for them (an inactive provider
 * with nothing booked that day) or does not show it.
 */
function Lane({
  lane,
  view,
  shown,
  grid,
}: {
  lane: WeekLane;
  view: CalendarDayView;
  shown: readonly string[];
  grid: Span;
}) {
  const t = useTranslations('calendar.week');
  const format = useFormatter();
  const column = shown.includes(lane.providerId)
    ? view.columns.find((found) => found.providerId === lane.providerId)
    : undefined;
  const visits = (column?.blocks ?? []).filter(
    (block): block is AppointmentBlock => block.kind === 'appointment',
  );
  return (
    <ul
      data-lane={lane.providerId}
      aria-label={t('lane', {
        provider: lane.name,
        day: format.dateTime(new Date(view.day), DAY_IN_NAME),
      })}
      className="relative min-w-0 flex-1"
      style={cssVariables({ '--provider-hue': String(lane.hue) })}
    >
      {visits.map((block) => (
        <Visit key={block.id} block={block} day={view.day} grid={grid} />
      ))}
    </ul>
  );
}

/**
 * A visit, compact: its patient's last name, in the day view's status look (cancelled and a no-show
 * on red and struck through, completed faded). Its link opens the visit's day with its drawer
 * (E01-T07c), never prefetched; it is named by its time, the patient's full name, the treatment and
 * the status, and its `title` shows the first three to a pointer. Its place is the day view's: its
 * span, and its lane of the column's lanes, which count the day view's breaks too, though the week
 * draws none.
 */
function Visit({ block, day, grid }: { block: AppointmentBlock; day: CalendarDay; grid: Span }) {
  const t = useTranslations();
  const format = useFormatter();
  const about = {
    time: format.dateTime(new Date(block.startsAt), TIME),
    name: t('patients.fullName', {
      first: block.patient.firstName,
      last: block.patient.lastName,
    }),
    title: block.title,
  };
  const inner = '(100% - 2px)';
  return (
    <li
      data-status={block.status}
      data-visit={block.id}
      className={cn(
        'absolute overflow-hidden rounded-dot border text-provider-ink',
        STATUS_LOOK[block.status],
      )}
      style={{
        top: `${(block.from - grid.from) * WEEK_PX_PER_MINUTE + 1}px`,
        height: `${Math.max((block.to - block.from) * WEEK_PX_PER_MINUTE - 2, 0)}px`,
        left: `calc(1px + ${inner} * ${block.lane / block.lanes})`,
        width: `calc(${inner} / ${block.lanes})`,
      }}
    >
      <Link
        href={visitHref(day, block.id)}
        prefetch={false}
        aria-label={t('calendar.week.visit', {
          ...about,
          status: t(`appointmentStatus.${block.status}`),
        })}
        title={t('calendar.week.visitTitle', about)}
        className="block size-full px-1 text-overline leading-tight font-semibold text-provider-ink outline-none hover:text-provider-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus focus-visible:outline-solid"
      >
        <span className={cn('block truncate', STRUCK.has(block.status) && 'line-through')}>
          {block.patient.lastName}
        </span>
      </Link>
    </li>
  );
}

/** Minutes of the week's grid as pixels. */
function px(minutes: number): string {
  return `${minutes * WEEK_PX_PER_MINUTE}px`;
}
