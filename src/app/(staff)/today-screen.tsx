'use client';

import Link from 'next/link';
import { useFormatter, useTimeZone, useTranslations } from 'next-intl';
import { useRef, useState, type ReactNode } from 'react';
import { dayInZone, type CalendarDay } from '@/lib/calendar-day';
import type { Role } from '@/modules/auth';
import { Badge } from '@/ui/badge';
import { buttonVariants } from '@/ui/button';
import { cn } from '@/ui/cn';
import { PILL, AppointmentDrawer } from './calendar/appointment-drawer';
import { visitById, type CalendarRead } from './calendar/day';
import { cssVariables, STRUCK, TIME } from './calendar/day-calendar';
import { NewAppointment, type NewAppointmentHandle } from './calendar/new-appointment';
import { minuteInZone } from './calendar/now-line';
import { ReadNotice, useReadOnUse } from './calendar/use-read-on-use';
import {
  greetingFor,
  ownOnly,
  shownColumnIds,
  todayCounts,
  visitsFor,
  type TodayVisit,
} from './today';

/** Each count's dot, in its status's colour (the day view's legend uses the same). */
const COUNT_DOT = {
  confirmed: 'bg-status-confirmed-dot',
  booked: 'bg-status-booked-dot',
  cancelled: 'bg-status-cancelled-dot',
} as const;

/**
 * Today (E01-T10, demo lines 62–137): the head, the counts and the list of today's visits, drawn from
 * the calendar's own read (`initial`, ./calendar/actions.ts readCalendarDay with today's day), so the list is the
 * calendar's day. What a member sees follows their role (./today.ts, visitsFor): a dentist or hygienist
 * linked to a provider sees that provider's visits alone. A row opens the appointment drawer, kept as
 * the visit's id and looked up in the day held now (as the calendar does), so a status change's answer
 * updates the pill, the buttons and the counts at once and a visit the day no longer holds closes it.
 * New appointment is the calendar's. The list is read again when the page is used, at most every 30
 * seconds, never on a timer (D-108, ./calendar/use-read-on-use.tsx).
 *
 * `initial` is null when the read was forbidden: the head alone. `renderedAt` is the moment the page was
 * rendered, which names the greeting by the clinic's clock. `aside` is the slot for the panels later
 * epics add (E02, E05, E06); with none the list takes the full width.
 */
export function TodayScreen({
  initial,
  role,
  name,
  renderedAt,
  aside,
}: {
  initial: CalendarRead | null;
  role: Role;
  name: string;
  renderedAt: string;
  aside?: ReactNode;
}) {
  const timeZone = useTimeZone() ?? 'UTC';
  const t = useTranslations('today');
  const greeting = t(`greeting.${greetingFor(minuteInZone(new Date(renderedAt), timeZone))}`, {
    name,
  });
  if (initial === null) {
    return <Head greeting={greeting} today={dayInZone(new Date(renderedAt), timeZone)} />;
  }
  return <TodayDay initial={initial} role={role} greeting={greeting} aside={aside} />;
}

function TodayDay({
  initial,
  role,
  greeting,
  aside,
}: {
  initial: CalendarRead;
  role: Role;
  greeting: string;
  aside: ReactNode;
}) {
  const t = useTranslations('today');
  const tAll = useTranslations();
  const format = useFormatter();
  const { read: current, problem } = useReadOnUse(initial, null);
  const view = current.view;
  const own = ownOnly(role, current.ownProviderId) !== null;
  const visits = visitsFor(view, role, current.ownProviderId);
  const counts = todayCounts(visits);

  const booking = useRef<NewAppointmentHandle>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = openId === null ? null : visitById(view, openId);
  // A visit the day no longer holds (moved to another day, or gone after a read) closes the drawer.
  if (openId !== null && opened === null) setOpenId(null);

  return (
    <>
      <Head
        greeting={greeting}
        today={view.today}
        actions={
          <>
            <Link href="/calendar" className={buttonVariants({ variant: 'secondary' })}>
              {t('openCalendar')}
            </Link>
            <NewAppointment
              ref={booking}
              view={view}
              treatmentTypes={current.treatmentTypes}
              shown={shownColumnIds(view, role, current.ownProviderId)}
              onBooked={() => undefined}
            />
          </>
        }
      />
      <ReadNotice problem={problem} />
      {view.closed && (
        <p className="mb-3 rounded-control border border-border bg-outside-hours px-3 py-2">
          {view.closed.why === 'closed_day'
            ? tAll('calendar.closedDay', { label: view.closed.label })
            : tAll('calendar.closedWeekday', {
                weekday: format.dateTime(new Date(view.day), { weekday: 'long', timeZone: 'UTC' }),
              })}
        </p>
      )}
      <div
        className={cn(
          aside && 'grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]',
        )}
      >
        <section
          aria-labelledby="today-list-title"
          className="overflow-hidden rounded-card border border-border bg-surface"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2.5 px-4.5 pt-4 pb-3">
            <h2 id="today-list-title" className="text-section font-semibold">
              {own ? t('titleOwn') : t('title')}
            </h2>
            <ul className="flex flex-wrap gap-3 text-small text-muted">
              {(['confirmed', 'booked', 'cancelled'] as const).map((kind) => (
                <li key={kind} className="flex items-center gap-1.25">
                  <span
                    aria-hidden="true"
                    className={cn('size-1.75 rounded-dot', COUNT_DOT[kind])}
                  />
                  {t(
                    kind === 'confirmed'
                      ? 'countConfirmed'
                      : kind === 'booked'
                        ? 'countBooked'
                        : 'countCancelled',
                    { count: counts[kind] },
                  )}
                </li>
              ))}
            </ul>
          </div>
          {visits.length === 0 ? (
            <p className="border-t border-border px-4.5 py-4 text-muted">
              {own ? t('emptyOwn') : t('empty')}
            </p>
          ) : (
            <ul>
              {visits.map((visit) => (
                <Row key={visit.block.id} visit={visit} onOpen={setOpenId} />
              ))}
            </ul>
          )}
        </section>
        {aside}
      </div>
      {opened && (
        <AppointmentDrawer
          key={opened.block.id}
          block={opened.block}
          column={opened.column}
          view={view}
          year={false}
          onClose={() => setOpenId(null)}
          onMoved={() => undefined}
          onBookNext={() => {
            const { block, column } = opened;
            setOpenId(null);
            booking.current?.openFor({
              patient: {
                id: block.patientId,
                firstName: block.patient.firstName,
                lastName: block.patient.lastName,
              },
              providerId: column.providerId,
            });
          }}
        />
      )}
    </>
  );
}

/** The date over the greeting, and the buttons at the end. The date is a calendar day: in UTC. */
function Head({
  greeting,
  today,
  actions,
}: {
  greeting: string;
  today: CalendarDay;
  actions?: ReactNode;
}) {
  const format = useFormatter();
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-muted">
          {format.dateTime(new Date(today), {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            timeZone: 'UTC',
          })}
        </p>
        <h1 className="font-serif text-heading tracking-heading">{greeting}</h1>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/**
 * A visit's row: a button named by what it holds, the time, the patient, the treatment and the staff
 * note, the provider and the status. A visit that is over reads in the muted text colour, never
 * faded with opacity (it would fail the contrast check); one that no longer holds the chair has the
 * name struck, as the calendar's blocks do.
 */
function Row({ visit, onOpen }: { visit: TodayVisit; onOpen: (appointmentId: string) => void }) {
  const t = useTranslations();
  const format = useFormatter();
  const { block, column } = visit;
  const over = block.status === 'completed' || STRUCK.has(block.status);
  return (
    <li className="border-t border-border">
      <button
        type="button"
        data-appointment={block.id}
        onClick={() => onOpen(block.id)}
        className={cn(
          'grid w-full cursor-pointer grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-4.5 py-2.5 text-left outline-none hover:bg-bg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus focus-visible:outline-solid sm:grid-cols-[3.5rem_minmax(0,1fr)_7rem_7.5rem]',
          over ? 'text-muted' : 'text-text',
        )}
      >
        <span className="font-semibold tabular-nums">
          {format.dateTime(new Date(block.startsAt), TIME)}
        </span>
        <span className="min-w-0">
          <span
            className={cn('block truncate font-medium', STRUCK.has(block.status) && 'line-through')}
          >
            {block.patient.firstName} {block.patient.lastName}
          </span>
          <span className="block truncate text-small text-muted">
            {block.note === ''
              ? block.title
              : t('today.treatmentAndNote', { treatment: block.title, note: block.note })}
          </span>
        </span>
        <span className="flex items-center gap-1.5 text-small">
          <span
            aria-hidden="true"
            className="size-2 shrink-0 rounded-dot bg-provider-strong"
            style={cssVariables({ '--provider-hue': String(column.hue) })}
          />
          {column.shortName}
        </span>
        <span>
          <Badge variant={PILL[block.status]}>{t(`appointmentStatus.${block.status}`)}</Badge>
        </span>
      </button>
    </li>
  );
}
