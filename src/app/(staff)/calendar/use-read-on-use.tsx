'use client';

import { useTranslations } from 'next-intl';
import { startTransition, useEffect, useRef, useState } from 'react';
import { useFrameClinic } from '@/app/_lib/frame-clinic';
import type { CalendarDay } from '@/lib/calendar-day';
import { Button } from '@/ui/button';
import { readCalendarDay } from './actions';
import type { CalendarDayView, CalendarRead } from './day';
import { readAgain, readIsDue, readTimeOf, USE_EVENTS } from './read-on-use';

/** Why the day could not be read again: shown above the list or the grid until a read works. */
export type Problem = 'clinic_changed' | 'failed';

/**
 * When each day a screen showed was read, by the browser's clock (./read-on-use.ts, readTimeOf).
 * Outside the hook, so it outlives a render for another day and a remount (Back from another page);
 * weak, so a day Next.js's router lets go of goes from here too. Written only in the browser.
 */
const readTimes = new WeakMap<CalendarDayView, number>();

/**
 * A fresh day on use (E01-T04b; E01-T10, D-108), for the calendar's day and for Today, which read the
 * same way: focus, a visible window, a pointer, a key or a touch reads the day again through the
 * calendar's read, at most once every 30 seconds after the last read; never on a timer. `asked` is the
 * day the page's address asks for, null for the clinic's today (so a page left open overnight shows the
 * new day). An ended session sends that use to the login page (the read's wrapper, D-074).
 *
 * `read` is what the screen shows: the page's own read until a read on use brings a newer one for the
 * same render of the page; a later render of the page (Previous, Today, Next, a booking's refresh())
 * shows its own day, and an answer for an earlier one is dropped. `problem` is why the last read did
 * not work, for the same render.
 */
export function useReadOnUse(
  initial: CalendarRead,
  asked: CalendarDay | null,
): { read: CalendarRead; problem: Problem | null } {
  const clinicId = useFrameClinic();
  const [read, setRead] = useState<{ after: CalendarDayView; read: CalendarRead } | null>(null);
  const [problem, setProblem] = useState<{ after: CalendarDayView; kind: Problem } | null>(null);
  const current = read !== null && read.after === initial.view ? read.read : initial;
  const view = current.view;

  const lastReadAt = useRef(0);
  const reading = useRef(false);

  // The next read may come 30 seconds after the read of the day shown: a day the page rendered was
  // read when the browser first drew it, a day a read on use brought when that read started. A day
  // Back or Forward shows again is the same day, so it keeps its time (readTimes).
  useEffect(() => {
    lastReadAt.current = readTimeOf(readTimes, view, Date.now());
  }, [view]);

  useEffect(() => {
    const after = initial.view;
    const onUse = () => {
      const at = Date.now();
      if (reading.current || !readIsDue(lastReadAt.current, at)) return;
      lastReadAt.current = at;
      reading.current = true;
      // In a transition, so Next.js's redirect after an ended session reaches its boundary.
      startTransition(async () => {
        try {
          const answer = await readAgain(readCalendarDay, clinicId, asked);
          if (answer.kind === 'read') {
            readTimes.set(answer.read.view, at);
            setRead({ after, read: answer.read });
            setProblem(null);
          } else {
            setProblem({ after, kind: answer.kind });
          }
        } finally {
          reading.current = false;
        }
      });
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') onUse();
    };
    for (const name of USE_EVENTS) window.addEventListener(name, onUse, { passive: true });
    window.addEventListener('focus', onUse);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      for (const name of USE_EVENTS) window.removeEventListener(name, onUse);
      window.removeEventListener('focus', onUse);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [clinicId, asked, initial.view]);

  return {
    read: current,
    problem: problem !== null && problem.after === initial.view ? problem.kind : null,
  };
}

/** The notice for a read on use that did not work: the clinic changed in another tab, or a failure. */
export function ReadNotice({ problem }: { problem: Problem | null }) {
  const t = useTranslations();
  if (problem === 'clinic_changed') {
    return (
      <div
        role="alert"
        className="mb-3 grid justify-items-start gap-2 rounded-control border border-warn-border bg-warn-bg px-3 py-2"
      >
        <p>{t('calendar.clinicChanged')}</p>
        <Button type="button" variant="secondary" onClick={() => window.location.reload()}>
          {t('form.reload')}
        </Button>
      </div>
    );
  }
  if (problem === 'failed') {
    return (
      <p role="alert" className="mb-3 rounded-control bg-error-bg px-3 py-2 text-error">
        {t('calendar.readFailed')}
      </p>
    );
  }
  return null;
}
