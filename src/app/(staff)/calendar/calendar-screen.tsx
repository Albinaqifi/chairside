'use client';

import { useTimeZone } from 'next-intl';
import { useRef, useState, useSyncExternalStore } from 'react';
import type { CalendarDay } from '@/lib/calendar-day';
import { AppointmentDrawer } from './appointment-drawer';
import { useColumnChoice } from './calendar-views';
import { visitById, type CalendarRead } from './day';
import { DayCalendar } from './day-calendar';
import { showColumn, shownColumns, toggleColumn } from './filter';
import { NewAppointment, type NewAppointmentHandle } from './new-appointment';
import { MINUTE_MS, nowLineMinute, untilNextMinute } from './now-line';
import { ReadNotice, useReadOnUse } from './use-read-on-use';
import { ViewToggle } from './view-toggle';

/**
 * The calendar's day in the browser (E01-T04b): the day the page read, drawn by DayCalendar, with
 * what the browser holds.
 * - The provider filter's choice (./filter.ts): the member's own column alone when their membership
 *   is linked to a provider, else every column; it holds over Previous, Today and Next, which render
 *   the page again in place, over a read on use, and over Day and Week (E01-T07b): it is held above
 *   this screen (./calendar-views.tsx).
 * - The "now" line (./now-line.ts), by the browser's clock in the clinic's zone, moved each minute
 *   without a request. Drawn once the page runs in the browser: the server's clock and the browser's
 *   differ, and a line drawn on both would not match.
 * - A fresh day on use (./use-read-on-use.tsx, ./read-on-use.ts, D-108): focus, a visible window, a
 *   pointer, a key or a touch reads the day again through the calendar's read, at most once every 30
 *   seconds after the last read; never on a timer. An ended session sends that use to the login page
 *   (the read's wrapper, D-074).
 * - New appointment and its drawer (./new-appointment.tsx, E01-T05a), with the treatment types the
 *   last read brought. After a booking, the provider's column is turned on if the filter had it off.
 *   A click on an empty slot of the grid opens the same drawer on that slot (E01-T05c).
 * - The appointment drawer (./appointment-drawer.tsx, E01-T06b): a click or Enter on a visit's block
 *   opens it. What is kept is the opened visit's id; the visit shown is looked up in the day held now,
 *   in every column (the filter hides columns, not visits), so a read on use or a change's answer
 *   updates it, and a visit the day no longer holds closes it. A move turns the column of the provider
 *   the visit moved to on, as a booking does (E01-T06f). Its Book next visit hands the patient and the
 *   visit's provider to New appointment's drawer, which opens as the appointment drawer closes (E01-T06h).
 *   The address may name a visit to open (`open`, E01-T07c: a visit pressed in the week). It is taken
 *   once per arrival, when the screen mounts and when `open` itself changes, never from a new `view`:
 *   every booking and change renders the page again with the same address, and a drawer closed since
 *   stays closed. A day that does not hold the visit shows with no drawer and says nothing.
 */
export function CalendarScreen({
  initial,
  asked,
  open,
}: {
  initial: CalendarRead;
  /** The day the page's address asks for, or null for the clinic's today. */
  asked: CalendarDay | null;
  /** The visit the page's address names (`?open=`), or null. */
  open: string | null;
}) {
  const timeZone = useTimeZone();
  const [choice, setChoice] = useColumnChoice();
  // The day as the page read it, or as a read on use brought it (./use-read-on-use.tsx).
  const { read: current, problem } = useReadOnUse(initial, asked);
  const view = current.view;

  const booking = useRef<NewAppointmentHandle>(null);
  const [openId, setOpenId] = useState(open);
  // The `open` last taken from the address. Closing the drawer leaves the address as it is.
  const [arrival, setArrival] = useState(open);

  const minute = useSyncExternalStore(everyMinute, currentMinute, noMinuteOnServer);
  // Every request names the clinic's zone (src/i18n/request.ts); without one, no line rather than
  // one in the computer's zone.
  const nowMinute =
    minute === null || timeZone === undefined
      ? null
      : nowLineMinute(new Date(minute), timeZone, view);
  const columnIds = view.columns.map((column) => column.providerId);
  const shown = shownColumns(choice, columnIds);
  const opened = openId === null ? null : visitById(view, openId);
  // State set while rendering, as React allows for state that follows what the render found. A new
  // `open` is taken; else a visit the day no longer holds (read again without it, or another day
  // shown) closes the drawer for good, so a visit that comes back is not opened again. One `if` /
  // `else`: while a new `open` is taken, `opened` is still the last visit's and must not undo it.
  if (arrival !== open) {
    setArrival(open);
    setOpenId(open);
  } else if (openId !== null && opened === null) {
    setOpenId(null);
  }

  return (
    <DayCalendar
      view={view}
      shown={shown}
      onToggle={(providerId) => setChoice((before) => toggleColumn(before, columnIds, providerId))}
      nowMinute={nowMinute}
      onSlot={(slot, at) => booking.current?.openAt(slot, at)}
      onOpen={setOpenId}
      toggle={<ViewToggle view="day" day={asked} />}
      newAppointment={
        <NewAppointment
          ref={booking}
          view={view}
          treatmentTypes={current.treatmentTypes}
          shown={shown}
          onBooked={(providerId) =>
            setChoice((before) => showColumn(before, columnIds, providerId))
          }
        />
      }
      appointmentDrawer={
        opened && (
          <AppointmentDrawer
            key={opened.block.id}
            block={opened.block}
            column={opened.column}
            view={view}
            year={view.day.slice(0, 4) !== view.today.slice(0, 4)}
            onClose={() => setOpenId(null)}
            onMoved={(providerId) =>
              setChoice((before) => showColumn(before, columnIds, providerId))
            }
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
        )
      }
      notice={<ReadNotice problem={problem} />}
    />
  );
}

/**
 * The browser's clock, to the minute, for useSyncExternalStore: the same value all minute long, so
 * the calendar draws again only when the minute changes. The browser's own timer, never a request.
 */
function currentMinute(): number {
  const now = Date.now();
  return now - (now % MINUTE_MS);
}

/** On the server, and while the page hydrates, no clock: the line is drawn once in the browser. */
function noMinuteOnServer(): null {
  return null;
}

/** Calls `changed` at each whole minute of the browser's clock, until unsubscribed. */
function everyMinute(changed: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const wait = () => {
    timer = setTimeout(() => {
      changed();
      wait();
    }, untilNextMinute(Date.now()));
  };
  wait();
  return () => clearTimeout(timer);
}
