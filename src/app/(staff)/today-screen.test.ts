import { NextIntlClientProvider } from 'next-intl';
import { createElement, type ComponentProps } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { FrameClinic } from '@/app/_lib/frame-clinic';
import messages from '@/i18n/en.json';
import { LOCALE } from '@/i18n/locale';
import type { Role } from '@/modules/auth';
import type { AppointmentStatus, DayAppointment, Provider } from '@/modules/scheduling';
import { layoutDay, type CalendarRead, type DayRows } from './calendar/day';
import { TodayScreen } from './today-screen';

// E01-T10: Today as the server first sends it, inside the staff frame, with next-intl's provider as
// the root layout gives it. Each case names the zone it renders in, never the computer's (CI runs
// once, in UTC: D-099). Clicks, the drawer and the read on use are tests/e2e/today.spec.ts. Names are
// from the seed's invented lists; ids are made up.

// The read is server code: the screen only hands it to readAgain.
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
const SECOND: Provider = {
  ...DENTIST,
  id: '01970000-0000-7000-8000-0000000008d2',
  name: 'Arben Kodra',
  shortName: 'Dr. Kodra',
  chairLabel: 'Chair 2',
  colorHue: 290,
};

let next = 1;

function visit(
  provider: Provider,
  at: string,
  from: number,
  status: AppointmentStatus,
  patient: { firstName: string; lastName: string },
  fields: Partial<DayAppointment> = {},
): DayRows['appointments'][number] {
  const startsAt = new Date(at);
  return {
    id: `01970000-0000-7000-8000-0000000009${String(next++).padStart(2, '0')}`,
    providerId: provider.id,
    patientId: `01970000-0000-7000-8000-0000000007${String(next).padStart(2, '0')}`,
    title: 'Filling',
    status,
    note: '',
    startsAt,
    endsAt: new Date(startsAt.getTime() + 30 * 60_000),
    startMinute: from,
    endMinute: from + 30,
    actions: [],
    movable: true,
    patient,
    ...fields,
  };
}

/** Monday 26 October 2026, every status once: 09:00 to 14:00 in Skopje (UTC+1). */
const ROWS = [
  visit(DENTIST, '2026-10-26T08:00:00Z', 9 * H, 'completed', {
    firstName: 'Ana',
    lastName: 'Brezovska',
  }),
  visit(DENTIST, '2026-10-26T09:00:00Z', 10 * H, 'arrived', {
    firstName: 'Marko',
    lastName: 'Petrov',
  }),
  visit(
    SECOND,
    '2026-10-26T10:00:00Z',
    11 * H,
    'confirmed',
    { firstName: 'Sara', lastName: 'Ilieva' },
    { note: 'Bring the form' },
  ),
  visit(SECOND, '2026-10-26T11:00:00Z', 12 * H, 'booked', {
    firstName: 'Nik',
    lastName: 'Stojanov',
  }),
  visit(DENTIST, '2026-10-26T12:00:00Z', 13 * H, 'cancelled', {
    firstName: 'Mira',
    lastName: 'Dimova',
  }),
  visit(SECOND, '2026-10-26T13:00:00Z', 14 * H, 'no_show', {
    firstName: 'Dino',
    lastName: 'Velkov',
  }),
];

function read(fields: Partial<DayRows> = {}, ownProviderId: string | null = null): CalendarRead {
  return {
    view: layoutDay({
      day: '2026-10-26',
      today: '2026-10-26',
      weekday: 1,
      hours: [{ weekday: 1, opens: 8 * H, closes: 18 * H }],
      closedDay: null,
      providers: [DENTIST, SECOND],
      breaks: [],
      appointments: ROWS,
      ...fields,
    }),
    ownProviderId,
    treatmentTypes: [],
  };
}

function render(
  initial: CalendarRead | null,
  options: { role?: Role; renderedAt?: string; timeZone?: string } = {},
): string {
  const screen: ComponentProps<typeof TodayScreen> = {
    initial,
    role: options.role ?? 'owner',
    name: 'Vesna Lumi',
    renderedAt: options.renderedAt ?? '2026-10-26T08:30:00Z',
  };
  const frame: ComponentProps<typeof FrameClinic> = {
    clinicId: CLINIC,
    children: createElement(TodayScreen, screen),
  };
  const provider: ComponentProps<typeof NextIntlClientProvider> = {
    locale: LOCALE,
    messages,
    timeZone: options.timeZone ?? 'Europe/Skopje',
    children: createElement(FrameClinic, frame),
  };
  return renderToString(createElement(NextIntlClientProvider, provider));
}

/** The page's text without its tags, entities as characters, runs of space as one. */
function text(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');
}

describe('the head', () => {
  it('names the part of the day by the clinic’s clock, with the member’s name', () => {
    // 08:30 UTC is 09:30 in Skopje, 04:30 in New York, 20:30 in Auckland (the next day: UTC+13).
    expect(text(render(read(), { renderedAt: '2026-10-26T08:30:00Z' }))).toContain(
      'Good morning, Vesna Lumi',
    );
    expect(text(render(read(), { renderedAt: '2026-10-26T11:00:00Z' }))).toContain(
      'Good afternoon, Vesna Lumi',
    );
    expect(text(render(read(), { renderedAt: '2026-10-26T17:00:00Z' }))).toContain(
      'Good evening, Vesna Lumi',
    );
    expect(
      text(render(read(), { renderedAt: '2026-10-26T08:30:00Z', timeZone: 'Pacific/Auckland' })),
    ).toContain('Good evening, Vesna Lumi');
  });

  it('shows the clinic’s today, not the day before, in a zone behind UTC', () => {
    const html = render(read(), { timeZone: 'America/New_York' });
    expect(text(html)).toContain('Monday, October 26');
    expect(text(html)).not.toContain('Sunday, October 25');
  });

  it('has Open calendar, a link to /calendar, and New appointment', () => {
    const html = render(read());
    expect(html).toMatch(/<a [^>]*href="\/calendar"[^>]*>Open calendar<\/a>/);
    expect(text(html)).toContain('New appointment');
    expect(text(html)).not.toContain('Start a visit');
  });
});

describe('the list and its counts', () => {
  it('lists every visit in start order with its time, name, treatment, provider and status', () => {
    const html = render(read());
    const t = text(html);
    const order = [
      'Ana Brezovska',
      'Marko Petrov',
      'Sara Ilieva',
      'Nik Stojanov',
      'Mira Dimova',
      'Dino Velkov',
    ];
    const places = order.map((name) => t.indexOf(name));
    expect(places.every((place) => place >= 0)).toBe(true);
    expect([...places].sort((a, b) => a - b)).toEqual(places);
    expect(t).toContain('09:00 Ana Brezovska Filling Dr. Planinska Done');
    expect(t).toContain('11:00 Sara Ilieva Filling · Bring the form Dr. Kodra Confirmed');
    expect(t).toContain('In the chair');
    expect(t).toContain('No-show');
    expect(html.match(/data-appointment="/g)).toHaveLength(6);
    expect(html.match(/<button type="button" data-appointment/g)).toHaveLength(6);
  });

  it('counts confirmed (confirmed, arrived, completed), booked, and cancelled / no-show', () => {
    const t = text(render(read()));
    expect(t).toContain('3 confirmed');
    expect(t).toContain('1 booked');
    expect(t).toContain('2 cancelled / no-show');
  });

  it('shows 0 for a count with none', () => {
    const only = [ROWS[3]!];
    const t = text(render(read({ appointments: only })));
    expect(t).toContain('0 confirmed');
    expect(t).toContain('1 booked');
    expect(t).toContain('0 cancelled / no-show');
  });

  it('a finished visit reads in the muted text colour, and nothing is faded with opacity', () => {
    const html = render(read());
    const rows = html.match(/<li class="border-t[\s\S]*?<\/li>/g) ?? [];
    expect(rows).toHaveLength(6);
    expect(rows.join('')).not.toMatch(/opacity/);
    // The tag of each row's button, by the patient's first name (React splits a name into text nodes).
    const tag = (first: string) =>
      rows.find((row) => row.includes(`>${first}<`))?.match(/<button[^>]*>/)?.[0] ?? '';
    for (const first of ['Ana', 'Mira', 'Dino']) expect(tag(first), first).toContain('text-muted');
    for (const first of ['Marko', 'Sara', 'Nik']) expect(tag(first), first).toContain('text-text');
  });

  it('holds the head, the counts and the list, and no other heading or invented panel', () => {
    const html = render(read());
    const headings = [...html.matchAll(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/g)].map(
      ([, level, body]) => [level, text(body ?? '').trim()],
    );
    expect(headings).toEqual([
      ['1', 'Good morning, Vesna Lumi'],
      ['2', 'Today’s appointments'.replace('’', "'")],
    ]);
  });
});

describe('who sees what, in the title and the list', () => {
  it('a dentist linked to a provider: their visits alone, "Your patients today", counts of those', () => {
    const t = text(render(read({}, DENTIST.id), { role: 'dentist' }));
    expect(t).toContain('Your patients today');
    expect(t).toContain('Ana Brezovska');
    expect(t).toContain('Marko Petrov');
    expect(t).toContain('Mira Dimova');
    expect(t).not.toContain('Sara Ilieva');
    expect(t).not.toContain('Dino Velkov');
    expect(t).toContain('2 confirmed');
    expect(t).toContain('0 booked');
    expect(t).toContain('1 cancelled / no-show');
  });

  it('the owner and the front desk, and a dentist linked to none: everyone’s, "Today’s appointments"', () => {
    for (const [role, own] of [
      ['owner', DENTIST.id],
      ['front_desk', null],
      ['dentist', null],
    ] as const) {
      const t = text(render(read({}, own), { role }));
      expect(t, role).toContain("Today's appointments");
      expect(t, role).not.toContain('Your patients today');
      expect(t, role).toContain('Sara Ilieva');
    }
  });
});

describe('empty, closed and forbidden', () => {
  it('no visits: the empty line; for a member who sees only their own, their own line', () => {
    expect(text(render(read({ appointments: [] })))).toContain('No appointments today.');
    expect(text(render(read({ appointments: [] }, DENTIST.id), { role: 'hygienist' }))).toContain(
      'No appointments for you today.',
    );
  });

  it('a closed day says so above the list, and still lists the visit it holds', () => {
    const t = text(
      render(read({ closedDay: { id: 'c1', date: '2026-10-26', label: 'Day off' } as never })),
    );
    expect(t).toContain('Closed: Day off');
    expect(t).toContain('Ana Brezovska');
    const week = text(render(read({ hours: [], appointments: [] })));
    expect(week).toContain('Closed: no opening hours on Monday');
  });

  it('a forbidden read: the head and no list, no buttons', () => {
    const html = render(null, { role: 'owner' });
    const t = text(html);
    expect(t).toContain('Good morning, Vesna Lumi');
    expect(t).toContain('Monday, October 26');
    expect(html).not.toContain('data-appointment');
    expect(t).not.toContain('appointments');
    expect(t).not.toContain('New appointment');
    expect(t).not.toContain('Open calendar');
  });
});

describe('the slot for later panels', () => {
  it('with none given, the list takes the full width; the page gives none', () => {
    expect(render(read())).not.toContain('lg:grid-cols');
  });
});
