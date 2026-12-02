import { describe, expect, it } from 'vitest';
import { addDays, dayInZone, isoWeekday, weekStart, type CalendarDay } from '@/lib/calendar-day';
import type {
  AppointmentStatus,
  DayAppointment,
  Provider,
  ProviderBreak,
} from '@/modules/scheduling';
import type { OpeningHours } from '@/modules/tenancy';
import { layoutDay, type AppointmentBlock, type CalendarDayView, type DayRows } from './day';
import { dayCounts, daysOfWeek, daysShown, layoutWeek, type CalendarWeekView } from './week';

// E01-T07a: the calendar's week laid out, without a database. Each day is the day view's own
// layoutDay of the rows given here, as the week's read gives them (the read against PostgreSQL, in
// the clinic's zone, is in tests/integration/calendar-week.test.ts). The days are named in each
// case; where a zone plays a part it is named too (D-099). Names are from the seed's invented lists;
// ids are made up.

const H = 60;
const MONDAY: CalendarDay = '2026-10-19';
const SATURDAY: CalendarDay = '2026-10-24';
const SUNDAY: CalendarDay = '2026-10-25';
const WEEKDAYS: CalendarDay[] = [0, 1, 2, 3, 4].map((n) => addDays(MONDAY, n));

/** 08:00 to 18:00, Monday to Friday. */
const WEEKDAY_HOURS: OpeningHours[] = [1, 2, 3, 4, 5].map((weekday) => ({
  weekday,
  opens: 8 * H,
  closes: 18 * H,
}));
const SATURDAY_HOURS: OpeningHours[] = [
  ...WEEKDAY_HOURS,
  { weekday: 6, opens: 9 * H, closes: 13 * H },
];

function provider(n: number, fields: Partial<Provider> = {}): Provider {
  return {
    id: `01970000-0000-7000-8000-00000000010${n}`,
    name: 'Elena Planinska',
    shortName: 'Dr. Planinska',
    chairLabel: `Chair ${n}`,
    colorHue: 195,
    active: true,
    ...fields,
  };
}

const planinska = provider(1);
const lumi = provider(2, {
  name: 'Mimoza Lumi',
  shortName: 'M. Lumi',
  colorHue: 55,
  active: false,
});
const kodra = provider(3, { name: 'Arben Kodra', shortName: 'Dr. Kodra', colorHue: 290 });

type Visit = DayAppointment & { patient: { firstName: string; lastName: string } };

let nextId = 1;

function visit(
  of: Provider,
  from: number,
  to: number,
  status: AppointmentStatus = 'booked',
  fields: Partial<Visit> = {},
): Visit {
  const id = `01970000-0000-7000-8000-000000000${String(200 + nextId++)}`;
  return {
    id,
    providerId: of.id,
    patientId: '01970000-0000-7000-8000-000000000999',
    title: 'Checkup',
    status,
    note: '',
    startsAt: new Date('2026-10-19T08:00:00Z'),
    endsAt: new Date('2026-10-19T08:30:00Z'),
    startMinute: from,
    endMinute: to,
    actions: [],
    movable: true,
    patient: { firstName: 'Ana', lastName: 'Brezovska' },
    ...fields,
  };
}

interface Week {
  hours?: OpeningHours[];
  providers?: Provider[];
  today?: CalendarDay;
  /** The visits of a day, by the day. */
  visits?: Record<CalendarDay, Visit[]>;
  /** The days with a `closed_days` row. */
  closed?: CalendarDay[];
  breaks?: ProviderBreak[];
}

/** The week of `start`, as the read builds it: every day laid out as the day view lays it out. */
function week(start: CalendarDay, rows: Week = {}): CalendarWeekView {
  const hours = rows.hours ?? WEEKDAY_HOURS;
  const providers = rows.providers ?? [planinska, kodra];
  const today = rows.today ?? start;
  const days = daysOfWeek(start).map((day) => {
    const dayRows: DayRows = {
      day,
      today,
      weekday: isoWeekday(day),
      hours,
      closedDay: rows.closed?.includes(day) ? { date: day, label: 'Holiday' } : null,
      providers,
      breaks: rows.breaks ?? [],
      appointments: rows.visits?.[day] ?? [],
    };
    return layoutDay(dayRows);
  });
  return layoutWeek({ start, today, hours, providers, days });
}

const shownDays = (view: CalendarWeekView) => view.days.map((day) => day.day);

function dayOf(view: CalendarWeekView, day: CalendarDay): CalendarDayView {
  const found = view.days.find((shown) => shown.day === day);
  if (!found) throw new Error(`the week does not show ${day}`);
  return found;
}

const blocksOf = (view: CalendarDayView) =>
  view.columns
    .flatMap((column) => column.blocks)
    .filter((block): block is AppointmentBlock => block.kind === 'appointment');

describe('the days of a week, cut at the calendar’s last day', () => {
  it('are the seven from its Monday to its Sunday', () => {
    expect(daysOfWeek(MONDAY)).toEqual([...WEEKDAYS, SATURDAY, SUNDAY]);
  });

  it('are the five to 9999-12-31 in the last week, and seven in the one before it', () => {
    expect(daysOfWeek('9999-12-27')).toEqual([
      '9999-12-27',
      '9999-12-28',
      '9999-12-29',
      '9999-12-30',
      '9999-12-31',
    ]);
    expect(daysOfWeek('9999-12-20').at(-1)).toBe('9999-12-26');
    expect(daysOfWeek('9999-12-20')).toHaveLength(7);
  });
});

describe('the days shown (acceptance 2)', () => {
  const none: Week = {};
  const saturdayVisit = (status: AppointmentStatus = 'booked') => ({
    [SATURDAY]: [visit(planinska, 10 * H, 11 * H, status)],
  });

  it.each([
    {
      what: 'Monday to Friday, with no weekend hours and no weekend visit',
      rows: none,
      shown: WEEKDAYS,
    },
    {
      what: 'Monday to Friday even in a clinic with no hours at all',
      rows: { hours: [] },
      shown: WEEKDAYS,
    },
    {
      what: 'Monday to Friday even when each is a closed date',
      rows: { closed: WEEKDAYS },
      shown: WEEKDAYS,
    },
    {
      what: 'Saturday too, with hours that weekday',
      rows: { hours: SATURDAY_HOURS },
      shown: [...WEEKDAYS, SATURDAY],
    },
    {
      what: 'Sunday with a visit only',
      rows: { visits: { [SUNDAY]: [visit(planinska, 10 * H, 11 * H)] } },
      shown: [...WEEKDAYS, SUNDAY],
    },
    {
      what: 'a Saturday with hours and a closed date',
      rows: { hours: SATURDAY_HOURS, closed: [SATURDAY] },
      shown: [...WEEKDAYS, SATURDAY],
    },
    {
      what: 'a Saturday without hours and a closed date, no visit: not shown',
      rows: { closed: [SATURDAY] },
      shown: WEEKDAYS,
    },
    {
      what: 'a Saturday with a cancelled visit: any status shows it',
      rows: { visits: saturdayVisit('cancelled') },
      shown: [...WEEKDAYS, SATURDAY],
    },
    {
      what: 'a Saturday with a no-show',
      rows: { visits: saturdayVisit('no_show') },
      shown: [...WEEKDAYS, SATURDAY],
    },
  ])('$what', ({ rows, shown }) => {
    expect(shownDays(week(MONDAY, rows))).toEqual(shown);
  });

  it('a Saturday with hours but a closed date shows as closed, with its label', () => {
    const view = week(MONDAY, { hours: SATURDAY_HOURS, closed: [SATURDAY] });
    expect(dayOf(view, SATURDAY).closed).toEqual({ why: 'closed_day', label: 'Holiday' });
    expect(dayOf(view, SATURDAY).open).toBeNull();
  });

  it('daysShown keeps the days in their order and changes none', () => {
    const days = week(MONDAY, { hours: SATURDAY_HOURS }).days;
    expect(daysShown(days, SATURDAY_HOURS)).toEqual(days);
    // The hours decide, not what a day view says of itself: without Saturday's, it is not shown.
    expect(daysShown(days, WEEKDAY_HOURS)).toEqual(days.slice(0, 5));
  });
});

describe('the week laid out (acceptance 3)', () => {
  const wednesday = addDays(MONDAY, 2);

  it('its Monday, today, the Mondays a week away', () => {
    const view = week(MONDAY, { today: wednesday });
    expect(view).toMatchObject({
      start: '2026-10-19',
      today: '2026-10-21',
      previous: '2026-10-12',
      next: '2026-10-26',
    });
    expect(week('2026-12-28')).toMatchObject({ previous: '2026-12-21', next: '2027-01-04' });
  });

  it('lanes are the union of the days’ columns, in the provider list’s order', () => {
    // Lumi is inactive: a column on Wednesday alone, for the visit there; second in the list.
    const view = week(MONDAY, {
      providers: [planinska, lumi, kodra],
      visits: { [wednesday]: [visit(lumi, 10 * H, 11 * H)] },
    });
    expect(view.lanes).toEqual([
      {
        providerId: planinska.id,
        name: 'Elena Planinska',
        shortName: 'Dr. Planinska',
        chairLabel: 'Chair 1',
        hue: 195,
        active: true,
      },
      {
        providerId: lumi.id,
        name: 'Mimoza Lumi',
        shortName: 'M. Lumi',
        chairLabel: 'Chair 2',
        hue: 55,
        active: false,
      },
      {
        providerId: kodra.id,
        name: 'Arben Kodra',
        shortName: 'Dr. Kodra',
        chairLabel: 'Chair 3',
        hue: 290,
        active: true,
      },
    ]);
    // The lane is there on every day; the column, and so a visit in it, on Wednesday alone.
    expect(
      view.days.map((day) => day.columns.some((column) => column.providerId === lumi.id)),
    ).toEqual([false, false, true, false, false]);
  });

  it('an inactive provider with no visit on a shown day has no lane', () => {
    const view = week(MONDAY, { providers: [planinska, lumi, kodra] });
    expect(view.lanes.map((lane) => lane.providerId)).toEqual([planinska.id, kodra.id]);
  });

  it('no providers: no lanes, and the days still shown', () => {
    const view = week(MONDAY, { providers: [] });
    expect(view.lanes).toEqual([]);
    expect(shownDays(view)).toEqual(WEEKDAYS);
  });

  it('the grid is the union of the days’ grids, wider than a day’s own', () => {
    // Monday to Friday 08:00 to 18:00; a visit at 06:30 on Tuesday and one to 20:15 on Thursday.
    const view = week(MONDAY, {
      visits: {
        [addDays(MONDAY, 1)]: [visit(planinska, 6 * H + 30, 7 * H)],
        [addDays(MONDAY, 3)]: [visit(planinska, 19 * H, 20 * H + 15)],
      },
    });
    expect(view.grid).toEqual({ from: 6 * H, to: 21 * H });
    expect(dayOf(view, MONDAY).grid).toEqual({ from: 8 * H, to: 18 * H });
    expect(dayOf(view, addDays(MONDAY, 1)).grid).toEqual({ from: 6 * H, to: 18 * H });
    expect(dayOf(view, addDays(MONDAY, 3)).grid).toEqual({ from: 8 * H, to: 21 * H });
  });

  it('a day that opens earlier than the others widens it, and so every day’s own', () => {
    const hours = WEEKDAY_HOURS.map((found) =>
      found.weekday === 5 ? { ...found, opens: 7 * H, closes: 19 * H } : found,
    );
    expect(week(MONDAY, { hours }).grid).toEqual({ from: 7 * H, to: 19 * H });
  });
});

describe('a week with the clocks changing places each block at its local minute (acceptance 3)', () => {
  // The module gives each visit's place in minutes on the clinic's clock, with its moment; the
  // layout takes the minutes and never works them out from the moment, whose distance from the
  // day's midnight is an hour more or less on the Sunday the clocks change.
  it.each([
    {
      zone: 'Europe/Skopje', // ahead of UTC; 29 March 2026 has 23 hours
      monday: '2026-03-23',
      sunday: '2026-03-29',
      visits: [
        { day: '2026-03-27', at: '2026-03-27T08:00:00Z' }, // Friday 09:00, UTC+1
        { day: '2026-03-29', at: '2026-03-29T07:00:00Z' }, // Sunday 09:00, UTC+2
      ],
    },
    {
      zone: 'America/New_York', // behind UTC; 1 November 2026 has 25 hours
      monday: '2026-10-26',
      sunday: '2026-11-01',
      visits: [
        { day: '2026-10-30', at: '2026-10-30T13:00:00Z' }, // Friday 09:00, UTC-4
        { day: '2026-11-01', at: '2026-11-01T14:00:00Z' }, // Sunday 09:00, UTC-5
      ],
    },
  ])('$zone, the week of $monday: 09:00 is 09:00 on both days', ({ zone, monday, ...rows }) => {
    const visits: Record<CalendarDay, Visit[]> = {};
    for (const { day, at } of rows.visits) {
      expect(dayInZone(new Date(at), zone)).toBe(day);
      expect(weekStart(day)).toBe(monday);
      const startsAt = new Date(at);
      const endsAt = new Date(startsAt.getTime() + 30 * 60_000);
      visits[day] = [visit(planinska, 9 * H, 9 * H + 30, 'booked', { startsAt, endsAt })];
    }
    const view = week(monday, { visits });
    expect(shownDays(view).at(-1)).toBe(rows.sunday);
    expect(view.days).toHaveLength(6);
    for (const { day, at } of rows.visits) {
      expect(blocksOf(dayOf(view, day)).map((b) => [b.from, b.to, b.startsAt])).toEqual([
        [9 * H, 9 * H + 30, new Date(at).toISOString()],
      ]);
    }
    expect(view.grid).toEqual({ from: 8 * H, to: 18 * H });
  });
});

describe('the ends of the calendar (acceptance 1)', () => {
  it('the first week: no previous, and the next a week on', () => {
    const view = week('0001-01-01');
    expect(view.previous).toBeNull();
    expect(view.next).toBe('0001-01-08');
    expect(week('0001-01-08').previous).toBe('0001-01-01');
  });

  it('the last week: no next, and no day past 9999-12-31', () => {
    const view = week('9999-12-27', { hours: SATURDAY_HOURS });
    expect(view.next).toBeNull();
    expect(view.previous).toBe('9999-12-20');
    // The clinic opens on Saturdays, but that Saturday is no day of the calendar.
    expect(shownDays(view)).toEqual([
      '9999-12-27',
      '9999-12-28',
      '9999-12-29',
      '9999-12-30',
      '9999-12-31',
    ]);
    expect(week('9999-12-20').next).toBe('9999-12-27');
  });
});

describe('a day’s counts (acceptance 4)', () => {
  const both = [planinska.id, kodra.id];
  const statuses: AppointmentStatus[] = [
    'booked',
    'confirmed',
    'arrived',
    'completed',
    'cancelled',
    'no_show',
  ];

  it('counts a visit of every status, and the no-show again as a no-show', () => {
    const view = week(MONDAY, {
      visits: {
        [MONDAY]: statuses.map((status, n) => visit(planinska, (8 + n) * H, (9 + n) * H, status)),
      },
    });
    expect(dayCounts(dayOf(view, MONDAY), both)).toEqual({ appointments: 6, noShows: 1 });
  });

  it('counts no visit in a hidden provider’s column', () => {
    const view = week(MONDAY, {
      visits: {
        [MONDAY]: [
          visit(planinska, 9 * H, 10 * H),
          visit(kodra, 9 * H, 10 * H, 'no_show'),
          visit(kodra, 10 * H, 11 * H),
        ],
      },
    });
    const monday = dayOf(view, MONDAY);
    expect(dayCounts(monday, both)).toEqual({ appointments: 3, noShows: 1 });
    expect(dayCounts(monday, [planinska.id])).toEqual({ appointments: 1, noShows: 0 });
    expect(dayCounts(monday, [kodra.id])).toEqual({ appointments: 2, noShows: 1 });
    expect(dayCounts(monday, [])).toEqual({ appointments: 0, noShows: 0 });
  });

  it('counts a visit that runs past midnight in both days, a Friday’s on the Saturday too', () => {
    // As the module gives it: on its day past 24:00, on the next from before 00:00.
    const friday = addDays(MONDAY, 4);
    const late = visit(planinska, 23 * H + 30, 24 * H + 30);
    const view = week(MONDAY, {
      visits: {
        [friday]: [late],
        [SATURDAY]: [{ ...late, startMinute: -30, endMinute: 30 }],
      },
    });
    expect(dayCounts(dayOf(view, friday), both).appointments).toBe(1);
    expect(dayCounts(dayOf(view, SATURDAY), both).appointments).toBe(1);
    expect(view.grid).toEqual({ from: 0, to: 24 * H });
  });

  it('gives zeros for a day with no appointment, breaks aside', () => {
    const view = week(MONDAY, {
      breaks: [
        {
          id: 'break',
          providerId: planinska.id,
          startMinute: 12 * H,
          endMinute: 13 * H,
          label: 'Lunch',
        },
      ],
    });
    expect(dayCounts(dayOf(view, MONDAY), both)).toEqual({ appointments: 0, noShows: 0 });
  });
});
