import { NextIntlClientProvider } from 'next-intl';
import { createElement, type ComponentProps } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import messages from '@/i18n/en.json';
import { LOCALE } from '@/i18n/locale';
import type { CalendarDay } from '@/lib/calendar-day';
import type { AppointmentStatus, DayAppointment, Provider } from '@/modules/scheduling';
import type { ClosedDay, OpeningHours } from '@/modules/tenancy';
import { CalendarViews } from './calendar-views';
import { layoutDay } from './day';
import { firstChoice, type ColumnChoice } from './filter';
import { ViewToggle } from './view-toggle';
import { daysOfWeek, layoutWeek, type CalendarWeekView } from './week';
import { WeekCalendar } from './week-calendar';
import { WeekScreen } from './week-screen';
import { weekShown } from './week-shown';

// E01-T07b: the week as the server sends it, with next-intl's provider as the root layout gives it.
// Each case names the zone it renders in, never the computer's (CI runs once, in UTC: D-099). The
// weeks are laid out from rows as the read gives them (./week.ts, ./day.ts). Clicks, the drawer and
// the keyboard are in tests/e2e/calendar-week.spec.ts. Names are from the seed's invented lists; ids
// are made up.

const H = 60;
const HOURS: OpeningHours[] = [1, 2, 3, 4, 5].map((weekday) => ({
  weekday,
  opens: 8 * H,
  closes: 18 * H,
}));

const FIRST: Provider = {
  id: '01970000-0000-7000-8000-000000000701',
  name: 'Elena Planinska',
  shortName: 'Dr. Planinska',
  chairLabel: 'Chair 1',
  colorHue: 195,
  active: true,
};
const SECOND: Provider = {
  ...FIRST,
  id: '01970000-0000-7000-8000-000000000702',
  name: 'Arben Kodra',
  shortName: 'Dr. Kodra',
  colorHue: 290,
};

type Row = DayAppointment & { patient: { firstName: string; lastName: string } };

let nextId = 1;
/** A visit from a minute of the day on a clinic's clock one hour ahead of UTC (Skopje, in winter). */
function visit(
  day: CalendarDay,
  of: Provider,
  from: number,
  status: AppointmentStatus = 'booked',
  minutes = 30,
  lastName = 'Brezovska',
): Row {
  const startsAt = new Date(Date.parse(`${day}T00:00:00Z`) + (from - H) * 60_000);
  return {
    id: `01970000-0000-7000-8000-0000000008${String(nextId++).padStart(2, '0')}`,
    providerId: of.id,
    patientId: '01970000-0000-7000-8000-000000000301',
    title: 'Filling',
    status,
    note: '',
    startsAt,
    endsAt: new Date(startsAt.getTime() + minutes * 60_000),
    startMinute: from,
    endMinute: from + minutes,
    actions: [],
    movable: true,
    patient: { firstName: 'Ana', lastName },
  };
}

function week({
  start = '2031-03-03',
  today = '2031-03-05',
  rows = [],
  closed = [],
  hours = HOURS,
  providers = [FIRST, SECOND],
  breaks = false,
}: {
  start?: CalendarDay;
  today?: CalendarDay;
  rows?: { day: CalendarDay; row: Row }[];
  closed?: ClosedDay[];
  hours?: OpeningHours[];
  providers?: Provider[];
  breaks?: boolean;
} = {}): CalendarWeekView {
  return layoutWeek({
    start,
    today,
    hours,
    providers,
    days: daysOfWeek(start).map((day, index) =>
      layoutDay({
        day,
        today,
        weekday: index + 1,
        hours,
        closedDay: closed.find((found) => found.date === day) ?? null,
        providers,
        breaks: breaks
          ? [
              {
                id: `01970000-0000-7000-8000-0000000009${String(index).padStart(2, '0')}`,
                providerId: FIRST.id,
                startMinute: 12 * H,
                endMinute: 12 * H + 30,
                label: 'Lunch',
              },
            ]
          : [],
        appointments: rows.filter((found) => found.day === day).map((found) => found.row),
      }),
    ),
  });
}

function wrap(children: ComponentProps<typeof NextIntlClientProvider>['children'], zone: string) {
  const provider: ComponentProps<typeof NextIntlClientProvider> = {
    locale: LOCALE,
    messages,
    timeZone: zone,
    children,
  };
  return renderToString(createElement(NextIntlClientProvider, provider));
}

function render(
  view: CalendarWeekView,
  {
    zone = 'Europe/Skopje',
    asked = null,
    choice = firstChoice(null),
  }: { zone?: string; asked?: CalendarDay | null; choice?: ColumnChoice } = {},
): string {
  return wrap(
    createElement(WeekCalendar, {
      week: view,
      asked,
      shown: weekShown(choice, view),
      onToggle: () => {},
    }),
    zone,
  );
}

/** The page's text without its tags. */
const text = (html: string) =>
  html
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ');

/** The attributes of each `tag` element in `html`, by name, as React writes them. */
function tags(html: string, tag: string): Map<string, string>[] {
  return [...html.matchAll(new RegExp(`<${tag}\\b([^>]*)>`, 'gi'))].map(([, inside = '']) => {
    const attributes = [...inside.matchAll(/([^\s"'>/=]+)(?:="([^"]*)")?/g)];
    return new Map(attributes.map(([, name = '', value = '']) => [name.toLowerCase(), value]));
  });
}

/** The day headers: where each links, its text, and whether it is marked as today. */
function headers(html: string) {
  const row = html.slice(html.indexOf('data-week-headers'), html.indexOf('data-day='));
  return [
    ...row.matchAll(/<a([^>]*href="\/calendar\?day=(\d{4}-\d{2}-\d{2})"[^>]*)>([\s\S]*?)<\/a>/g),
  ].map(([, attributes = '', day = '', inside = '']) => ({
    day,
    today: attributes.includes('aria-current="date"'),
    tinted: /class="[^"]*\bbg-today\b/.test(attributes),
    text: text(inside).trim(),
  }));
}

/** Each day's column of the grid: its part of the HTML. */
function dayColumns(html: string): Map<string, string> {
  const parts = html.split(/<div data-day="/).slice(1);
  return new Map(parts.map((part) => [part.slice(0, 10), part]));
}

const links = (html: string) => tags(html, 'a').map((found) => found.get('href'));

const MONDAY_ROW = { day: '2031-03-03', row: visit('2031-03-03', FIRST, 9 * H) };

describe('the header of each day', () => {
  const view = week({
    rows: [
      MONDAY_ROW,
      { day: '2031-03-03', row: visit('2031-03-03', SECOND, 10 * H, 'no_show') },
      { day: '2031-03-03', row: visit('2031-03-03', SECOND, 11 * H, 'cancelled') },
      { day: '2031-03-05', row: visit('2031-03-05', FIRST, 9 * H) },
    ],
    closed: [{ date: '2031-03-06', label: 'Staff training' }],
    hours: HOURS.filter((found) => found.weekday !== 2),
  });

  it('weekday and date, the count with the no-shows, Closed; it links to the day', () => {
    expect(headers(render(view))).toEqual(
      [
        ['2031-03-03', 'Mon, Mar 3 3 appointments · 1 no-show'],
        ['2031-03-04', 'Tue, Mar 4 0 appointments Closed'],
        ['2031-03-05', 'Wed, Mar 5 1 appointment'],
        ['2031-03-06', 'Thu, Mar 6 0 appointments Closed: Staff training'],
        ['2031-03-07', 'Fri, Mar 7 0 appointments'],
      ].map(([day, shown]) => ({
        day,
        today: day === '2031-03-05',
        tinted: day === '2031-03-05',
        text: shown,
      })),
    );
  });

  it('a week without today tints none', () => {
    const html = render(week({ today: '2031-04-01' }));
    expect(headers(html).map((found) => found.today || found.tinted)).toEqual(Array(5).fill(false));
  });

  it("the line under the title adds the days' counts up and counts the lanes", () => {
    expect(text(render(view))).toContain('4 appointments · 2 chairs');
    const first = render(view, { choice: firstChoice(FIRST.id) });
    expect(text(first)).toContain('2 appointments · 1 chair ');
    expect(headers(first)[0]?.text).toBe('Mon, Mar 3 1 appointment');
  });

  it('the dates are those of the calendar in a zone behind UTC too', () => {
    const html = render(view, { zone: 'America/New_York' });
    expect(headers(html)[0]?.text).toMatch(/^Mon, Mar 3 /);
    expect(text(html)).toContain('March 3 – March 7');
  });
});

describe('the title and the week navigation', () => {
  it('Monday to the last day shown, the year only when it is not the current one', () => {
    expect(text(render(week({ today: '2031-01-01' })))).toContain('March 3 – March 7 ');
    expect(text(render(week({ today: '2030-01-01' })))).toContain('March 3 – March 7, 2031');
    const across = week({ start: '2031-12-29', today: '2031-12-30' });
    expect(text(render(across))).toContain('December 29, 2031 – January 2, 2032');
    const saturday = week({
      rows: [{ day: '2031-03-08', row: visit('2031-03-08', FIRST, 9 * H) }],
    });
    expect(text(render(saturday))).toContain('March 3 – March 8');
  });

  it('Previous week, This week, Next week: the Mondays, and this week without a day', () => {
    const html = render(week({ start: '2031-12-29' }));
    const nav = html.match(/<nav aria-label="Choose the week"[\s\S]*?<\/nav>/)?.[0] ?? '';
    expect(
      tags(nav, 'a').map((found) => [found.get('aria-label') ?? 'This week', found.get('href')]),
    ).toEqual([
      ['Previous week', '/calendar?view=week&amp;day=2031-12-22'],
      ['This week', '/calendar?view=week'],
      ['Next week', '/calendar?view=week&amp;day=2032-01-05'],
    ]);
  });

  it("the calendar's first and last week have no link past them", () => {
    const first = render(week({ start: '0001-01-01', today: '2031-03-05' }));
    expect(first).not.toContain('aria-label="Previous week"');
    expect(first).toContain('aria-label="Next week"');
    const last = render(week({ start: '9999-12-27', today: '2031-03-05' }));
    expect(last).toContain('aria-label="Previous week"');
    expect(last).not.toContain('aria-label="Next week"');
    expect(headers(last).map((found) => found.day)).toEqual([
      '9999-12-27',
      '9999-12-28',
      '9999-12-29',
      '9999-12-30',
      '9999-12-31',
    ]);
  });

  it('Day and Week keep the day of the address, the current view marked', () => {
    const toggle = (html: string) => {
      const nav = html.match(/<nav aria-label="Calendar view"[\s\S]*?<\/nav>/)?.[0] ?? '';
      return tags(nav, 'a').map((found) => [found.get('href'), found.get('aria-current') ?? '']);
    };
    expect(toggle(render(week(), { asked: '2031-03-05' }))).toEqual([
      ['/calendar?day=2031-03-05', ''],
      ['/calendar?view=week&amp;day=2031-03-05', 'page'],
    ]);
    expect(toggle(render(week()))).toEqual([
      ['/calendar', ''],
      ['/calendar?view=week', 'page'],
    ]);
    const day = wrap(createElement(ViewToggle, { view: 'day', day: null }), 'Europe/Skopje');
    expect(toggle(day)).toEqual([
      ['/calendar', 'page'],
      ['/calendar?view=week', ''],
    ]);
  });
});

describe('the grid and its visits', () => {
  /** Monday: an 09:00 visit beside a cancelled one, and an early one on Tuesday at 07:00. */
  const rows = [
    { day: '2031-03-03', row: visit('2031-03-03', FIRST, 9 * H, 'booked', 60, 'Brezovska') },
    { day: '2031-03-03', row: visit('2031-03-03', FIRST, 9 * H, 'cancelled', 30, 'Lumi') },
    { day: '2031-03-04', row: visit('2031-03-04', SECOND, 7 * H, 'completed', 30, 'Kodra') },
  ];
  const view = week({ rows, breaks: true });
  const html = render(view);

  /** The visits drawn: each one's status, style and link. */
  const visits = [
    ...html.matchAll(/<li data-status="(\w+)" data-visit="[^"]+" class="([^"]*)" style="([^"]*)"/g),
  ].map(([, status = '', classes = '', style = '']) => ({ status, classes, style }));

  it('each at its time on the shared axis, in its lane, side by side where they overlap', () => {
    expect(view.grid).toEqual({ from: 7 * H, to: 18 * H });
    expect(visits.map((found) => found.status)).toEqual(['booked', 'cancelled', 'completed']);
    // 09:00 is two hours down a grid from 07:00, at 0.95 px a minute; an hour is 57 px.
    expect(visits[0]?.style).toContain('top:115px;height:55px');
    expect(visits[0]?.style).toContain('left:calc(1px + (100% - 2px) * 0)');
    expect(visits[0]?.style).toContain('width:calc((100% - 2px) / 2)');
    expect(visits[1]?.style).toContain('left:calc(1px + (100% - 2px) * 0.5)');
    expect(visits[2]?.style).toContain('top:1px');

    const columns = dayColumns(html);
    expect([...columns.keys()]).toEqual([
      '2031-03-03',
      '2031-03-04',
      '2031-03-05',
      '2031-03-06',
      '2031-03-07',
    ]);
    const lanes = (day: string) =>
      (columns.get(day) ?? '')
        .split('<ul ')
        .slice(1)
        .map((part) => part.split('<li ').length - 1);
    expect(lanes('2031-03-03')).toEqual([2, 0]);
    expect(lanes('2031-03-04')).toEqual([0, 1]);
  });

  it("shades what is outside each day's hours over the week's grid, wider than the day's own", () => {
    expect(view.days[0]?.grid).toEqual({ from: 8 * H, to: 18 * H });
    expect(view.days[0]?.shaded).toEqual([]);
    // Monday's own grid starts at its opening; in the week the hour before it is shaded.
    expect(dayColumns(html).get('2031-03-03')).toContain(
      'data-shaded="" class="absolute inset-x-0 bg-outside-hours" style="top:0px;height:57px"',
    );
  });

  it('a closed day is shaded whole, and a day with no column for a lane draws it empty', () => {
    const left: Provider = { ...SECOND, active: false };
    const closed = render(
      week({
        providers: [FIRST, left],
        rows: [{ day: '2031-03-04', row: visit('2031-03-04', left, 9 * H) }],
        closed: [{ date: '2031-03-03', label: 'Staff training' }],
      }),
    );
    const monday = dayColumns(closed).get('2031-03-03') ?? '';
    expect(monday).toContain('style="top:0px;height:570px"');
    expect(monday.split('<ul ')).toHaveLength(3);
    expect(monday).not.toContain('<li ');
  });

  it('a visit shows the last name; its link opens its day, named by time, name, treatment and status', () => {
    const column = dayColumns(html).get('2031-03-03') ?? '';
    const [link] = tags(column, 'a');
    // The day and the visit to open there (E01-T07c); React writes the `&` as an entity.
    expect(link?.get('href')).toBe(`/calendar?day=2031-03-03&amp;open=${rows[0]?.row.id}`);
    expect(link?.get('aria-label')).toBe('09:00, Ana Brezovska, Filling, Booked');
    expect(link?.get('title')).toBe('09:00 Ana Brezovska · Filling');
    const shown = [...column.matchAll(/<span class="([^"]*)">([^<]*)<\/span><\/a>/g)];
    expect(shown.map(([, , name]) => name)).toEqual(['Brezovska', 'Lumi']);
    expect(shown.map(([, classes = '']) => classes.includes('line-through'))).toEqual([
      false,
      true,
    ]);
    expect(visits[1]?.classes).toContain('bg-cancelled-block');
    expect(visits[2]?.classes).toContain('opacity-60');
  });

  it("each lane's list is named by its provider and day", () => {
    expect(
      tags(dayColumns(html).get('2031-03-03') ?? '', 'ul').map((found) => found.get('aria-label')),
    ).toEqual(['Elena Planinska, Monday, March 3', 'Arben Kodra, Monday, March 3']);
  });

  it('shows the time in the zone it renders in', () => {
    const away = render(view, { zone: 'America/New_York' });
    // 08:00 UTC on 3 March 2031 is 03:00 in New York.
    expect(away).toContain('aria-label="03:00, Ana Brezovska, Filling, Booked"');
  });

  it('draws no break, no "now" line and nothing that books: its only buttons are the chips', () => {
    expect(text(html)).not.toContain('Lunch');
    expect(html).not.toContain('data-now-line');
    expect(html).not.toContain('data-slot-layer');
    expect(tags(html, 'button').map((found) => found.has('aria-pressed'))).toEqual([true, true]);
    expect(text(html)).toContain(messages.calendar.week.hint);
    expect(links(html)).not.toContain('/calendar/new');
  });

  it('an empty week shows its days with 0; a clinic with no provider says so', () => {
    expect(headers(render(week())).map((found) => found.text.slice(-14))).toEqual(
      Array(5).fill('0 appointments'),
    );
    const nobody = render(week({ providers: [] }));
    expect(text(nobody)).toContain(messages.calendar.noProviders);
    expect(text(nobody)).toContain('0 appointments · 0 chairs');
  });
});

// Added by the tester (E01-T07b): what no case above renders.
describe('the week screen, from the choice held above it', () => {
  const view = week({
    rows: [MONDAY_ROW, { day: '2031-03-03', row: visit('2031-03-03', SECOND, 10 * H) }],
  });

  /** The screen as the page mounts it, for a member linked to this provider or to none. */
  function screen(ownProviderId: string | null): string {
    const children = createElement(WeekScreen, { week: view, asked: null });
    const views: ComponentProps<typeof CalendarViews> = { ownProviderId, children };
    return wrap(createElement(CalendarViews, views), 'Europe/Skopje');
  }

  const lanes = (html: string) => tags(html, 'ul').map((found) => found.get('data-lane'));
  const pressed = (html: string) => tags(html, 'button').map((found) => found.get('aria-pressed'));

  it('a member linked to a provider opens the week on their own lane and counts alone', () => {
    const html = screen(SECOND.id);
    expect(lanes(html)).toEqual(Array(5).fill(SECOND.id));
    expect(pressed(html)).toEqual(['false', 'true']);
    expect(headers(html)[0]?.text).toBe('Mon, Mar 3 1 appointment');
    expect(text(html)).toContain('1 appointment · 1 chair ');
  });

  it('a member linked to none opens on every lane', () => {
    const html = screen(null);
    expect(lanes(html)).toEqual(Array(5).fill([FIRST.id, SECOND.id]).flat());
    expect(headers(html)[0]?.text).toBe('Mon, Mar 3 2 appointments');
  });
});

describe('a visit past midnight', () => {
  /** Monday 23:30 to Tuesday 00:30, as the read gives it for each of its two days. */
  const late = visit('2031-03-03', FIRST, 23 * H + 30, 'booked', 60);
  const html = render(
    week({
      rows: [
        { day: '2031-03-03', row: late },
        { day: '2031-03-04', row: { ...late, startMinute: -30, endMinute: 30 } },
      ],
    }),
  );

  it('is drawn on both days at its part, each opening its own day, named by its start', () => {
    const parts = ['2031-03-03', '2031-03-04'].map((day) => {
      const column = dayColumns(html).get(day) ?? '';
      const [link] = tags(column, 'a');
      const [item] = tags(column, 'li');
      return [link?.get('href'), link?.get('aria-label'), item?.get('style')?.split(';left')[0]];
    });
    const name = '23:30, Ana Brezovska, Filling, Booked';
    // The grid runs the whole day, 00:00 to 24:00: 0.95 px a minute.
    expect(parts).toEqual([
      [`/calendar?day=2031-03-03&amp;open=${late.id}`, name, 'top:1340.5px;height:26.5px'],
      [`/calendar?day=2031-03-04&amp;open=${late.id}`, name, 'top:1px;height:26.5px'],
    ]);
    expect(headers(html).map((found) => found.text.slice(11))).toEqual([
      '1 appointment',
      '1 appointment',
      '0 appointments',
      '0 appointments',
      '0 appointments',
    ]);
  });
});
