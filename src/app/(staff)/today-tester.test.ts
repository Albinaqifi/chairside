import { NextIntlClientProvider } from 'next-intl';
import { createElement, type ComponentProps } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { FrameClinic } from '@/app/_lib/frame-clinic';
import messages from '@/i18n/en.json';
import { LOCALE } from '@/i18n/locale';
import type { DayAppointment, Provider } from '@/modules/scheduling';
import { layoutDay, type CalendarRead, type DayRows } from './calendar/day';
import { TodayScreen } from './today-screen';

// E01-T10, the tester's cases: Today on the days the clock misleads. The times of a row and the
// greeting on a daylight-saving day in a zone ahead of UTC and one far ahead, the greeting and the
// date either side of the clinic's midnight, and the head of a forbidden read there. Each case names
// its zone (CI runs once, in UTC: D-099). Invented names.

vi.mock('./calendar/actions', () => ({ readCalendarDay: vi.fn() }));

const CLINIC = '01970000-0000-7000-8000-0000000000e1';
const H = 60;
const DENTIST: Provider = {
  id: '01970000-0000-7000-8000-0000000008d1',
  name: 'Elena Planinska',
  shortName: 'Dr. Planinska',
  chairLabel: 'Chair 1',
  colorHue: 195,
  active: true,
};

let next = 1;
function visit(
  at: string,
  from: number,
  firstName: string,
  fields: Partial<DayAppointment> = {},
): DayRows['appointments'][number] {
  const startsAt = new Date(at);
  return {
    id: `01970000-0000-7000-8000-0000000009${String(next++).padStart(2, '0')}`,
    providerId: DENTIST.id,
    patientId: `01970000-0000-7000-8000-0000000007${String(next).padStart(2, '0')}`,
    title: 'Filling',
    status: 'booked',
    note: '',
    startsAt,
    endsAt: new Date(startsAt.getTime() + 30 * 60_000),
    startMinute: from,
    endMinute: from + 30,
    actions: [],
    movable: true,
    patient: { firstName, lastName: 'Testova' },
    ...fields,
  };
}

function read(day: string, appointments: DayRows['appointments']): CalendarRead {
  return {
    view: layoutDay({
      day,
      today: day,
      weekday: 0,
      hours: [{ weekday: 0, opens: 0, closes: 24 * H }],
      closedDay: null,
      providers: [DENTIST],
      breaks: [],
      appointments,
    }),
    ownProviderId: null,
    treatmentTypes: [],
  };
}

function render(initial: CalendarRead | null, renderedAt: string, timeZone: string): string {
  const screen: ComponentProps<typeof TodayScreen> = {
    initial,
    role: 'front_desk',
    name: 'Vesna Lumi',
    renderedAt,
  };
  const frame: ComponentProps<typeof FrameClinic> = {
    clinicId: CLINIC,
    children: createElement(TodayScreen, screen),
  };
  const provider: ComponentProps<typeof NextIntlClientProvider> = {
    locale: LOCALE,
    messages,
    timeZone,
    children: createElement(FrameClinic, frame),
  };
  return renderToString(createElement(NextIntlClientProvider, provider));
}

function text(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');
}

describe('a daylight-saving day', () => {
  it('Europe/Skopje, 29 March 2026 (02:00 becomes 03:00): a visit before and one after the change read their own wall time', () => {
    // 00:30 UTC is 01:30 in Skopje (UTC+1); 01:30 UTC is 03:30 (UTC+2): an hour apart by the clock, two by the wall.
    const t = text(
      render(
        read('2026-03-29', [
          visit('2026-03-29T00:30:00Z', 1 * H + 30, 'Ana'),
          visit('2026-03-29T01:30:00Z', 3 * H + 30, 'Boris'),
        ]),
        '2026-03-29T01:30:00Z',
        'Europe/Skopje',
      ),
    );
    expect(t).toContain('Sunday, March 29');
    expect(t).toContain('01:30 Ana Testova');
    expect(t).toContain('03:30 Boris Testova');
    // 03:30 on the clinic's wall: still the morning.
    expect(t).toContain('Good morning, Vesna Lumi');
  });

  it('Pacific/Auckland, 27 September 2026 (02:00 becomes 03:00, UTC+12 to UTC+13): the same, far ahead of UTC', () => {
    // 13:30 UTC on the 26th is 01:30 on the 27th in Auckland; 14:30 UTC is 03:30.
    const t = text(
      render(
        read('2026-09-27', [
          visit('2026-09-26T13:30:00Z', 1 * H + 30, 'Ana'),
          visit('2026-09-26T14:30:00Z', 3 * H + 30, 'Boris'),
        ]),
        '2026-09-26T14:30:00Z',
        'Pacific/Auckland',
      ),
    );
    expect(t).toContain('Sunday, September 27');
    expect(t).toContain('01:30 Ana Testova');
    expect(t).toContain('03:30 Boris Testova');
    expect(t).toContain('Good morning, Vesna Lumi');
  });

  it('America/New_York, 1 November 2026 (the clocks go back at 02:00): the repeated hour reads twice, one hour apart', () => {
    // 05:30 UTC is 01:30 EDT, 06:30 UTC is 01:30 EST: two visits at "01:30".
    const t = text(
      render(
        read('2026-11-01', [
          visit('2026-11-01T05:30:00Z', 1 * H + 30, 'Ana'),
          visit('2026-11-01T06:30:00Z', 1 * H + 30, 'Boris'),
        ]),
        '2026-11-01T06:30:00Z',
        'America/New_York',
      ),
    );
    expect(t).toContain('Sunday, November 1');
    expect(t).toContain('01:30 Ana Testova');
    expect(t).toContain('01:30 Boris Testova');
    // Ana's (the earlier moment) is listed first.
    expect(t.indexOf('Ana Testova')).toBeLessThan(t.indexOf('Boris Testova'));
  });
});

describe('either side of the clinic’s midnight', () => {
  const ZONE = 'Europe/Skopje';
  it('23:00 and 23:59 on the clinic’s wall are the evening of the day shown', () => {
    // 22:00 UTC on 26 October 2026 is 23:00 in Skopje (UTC+1 after the change of the 25th).
    for (const at of ['2026-10-26T22:00:00Z', '2026-10-26T22:59:00Z']) {
      const t = text(render(read('2026-10-26', []), at, ZONE));
      expect(t, at).toContain('Good evening, Vesna Lumi');
      expect(t, at).toContain('Monday, October 26');
    }
  });

  it('00:00 on the clinic’s wall is the morning, and a forbidden read’s head names the new day', () => {
    // 23:00 UTC on the 26th is 00:00 on the 27th in Skopje.
    const at = '2026-10-26T23:00:00Z';
    const forbidden = text(render(null, at, ZONE));
    expect(forbidden).toContain('Good morning, Vesna Lumi');
    expect(forbidden).toContain('Tuesday, October 27');
    expect(forbidden).not.toContain('Monday, October 26');
    // The same moment with the read of the day before still on screen: the date follows the read
    // (the next read on use brings the new day), the greeting follows the render.
    const stale = text(render(read('2026-10-26', []), at, ZONE));
    expect(stale).toContain('Good morning, Vesna Lumi');
    expect(stale).toContain('Monday, October 26');
  });

  it('a forbidden read in a zone behind UTC: the clinic’s day, not the computer’s', () => {
    // 03:00 UTC on 27 October is 23:00 on the 26th in New York (UTC-4 until 1 November): the evening of the 26th.
    const t = text(render(null, '2026-10-27T03:00:00Z', 'America/New_York'));
    expect(t).toContain('Monday, October 26');
    expect(t).toContain('Good evening, Vesna Lumi');
  });
});
