import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PageClinic } from '@/app/_lib/frame-clinic';
import { CalendarScreen } from '@/app/(staff)/calendar/calendar-screen';
import { CalendarViews } from '@/app/(staff)/calendar/calendar-views';
import type { CalendarDayView, CalendarRead } from '@/app/(staff)/calendar/day';
import CalendarPage from '@/app/(staff)/calendar/page';
import type { CalendarWeekView } from '@/app/(staff)/calendar/week';
import { WeekScreen } from '@/app/(staff)/calendar/week-screen';
import { closeDb } from '@/db/client';
import { dayInZone, weekStart } from '@/lib/calendar-day';
import { CLINIC_COOKIE } from '@/lib/cookies';
import { newId } from '@/lib/ids';
import { createStaffUser } from '@/modules/auth';
import {
  insertClinic,
  insertMembership,
  migratorPool,
  redirectOf,
  signInCookie,
  testEmail,
} from './fixtures';
import { insertRow } from './scheduling-fixtures';

// E01-T04a, acceptance 6: the calendar page as Next.js calls it, with the day its address asks for:
// the page reads `?day=`, the read's wrapper checks who asks and opens the clinic's transaction, and
// the day comes back laid out. Anything but one day of the calendar is the clinic's today. Only
// Next.js's request functions and next-intl's server side are replaced, as there is no running
// Next.js; the view is read from the element the page returns, never rendered (the page's own
// render is src/app/(staff)/calendar/day-calendar.test.ts). Every value is synthetic.

const PASSWORD = 'MARKER-pw-9e3b-correct';

const request = vi.hoisted(() => ({ cookie: '', clinic: undefined as string | undefined }));
vi.mock('next/headers', () => ({
  headers: () => Promise.resolve(new Headers(request.cookie ? { cookie: request.cookie } : {})),
  cookies: () =>
    Promise.resolve({
      get: (name: string) =>
        name === CLINIC_COOKIE && request.clinic ? { name, value: request.clinic } : undefined,
    }),
}));
vi.mock('next-intl/server', () => ({
  getTranslations: () => Promise.resolve((key: string) => key),
}));

const admin = migratorPool();
let firstClinic: string;
let secondClinic: string;
let firstProvider: string;
let secondProvider: string;
let twoClinics: string;

let nextAddress = 1;
/** A client address no other test uses: the sign-in rate limit counts per address. */
const freshAddress = () => `10.46.0.${nextAddress++}`;

/** Every element of `type` in a tree of elements, without calling any component in it. */
function elementsOf<P>(node: ReactNode, type: unknown): ReactElement<P>[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => elementsOf<P>(child, type));
  if (!isValidElement<{ children?: ReactNode }>(node)) return [];
  const own = node.type === type ? [node as ReactElement<P>] : [];
  return [...own, ...elementsOf<P>(node.props.children, type)];
}

/** The page for this address's `day`, as Next.js passes it: the view it shows, and its clinic. */
async function page(
  day?: string | string[],
): Promise<{ view: CalendarDayView; clinics: unknown[] }> {
  const shown = await CalendarPage({
    searchParams: Promise.resolve(day === undefined ? {} : { day }),
  });
  // E01-T04b: the page hands the read to the calendar in the browser, which draws the day.
  const views = elementsOf<{ initial: CalendarRead }>(shown, CalendarScreen);
  expect(views).toHaveLength(1);
  return {
    view: views[0]!.props.initial.view,
    clinics: elementsOf<{ clinicId: unknown }>(shown, PageClinic).map((e) => e.props.clinicId),
  };
}

/** The clinic's today in Skopje, either side of the call: a run at midnight sees one of the two. */
async function todayAround<T>(call: () => Promise<T>): Promise<{ result: T; days: string[] }> {
  const before = dayInZone(new Date(), 'Europe/Skopje');
  const result = await call();
  return { result, days: [before, dayInZone(new Date(), 'Europe/Skopje')] };
}

beforeAll(async () => {
  firstClinic = await insertClinic(admin);
  secondClinic = await insertClinic(admin);
  for (const [clinicId, set] of [
    [firstClinic, (id: string) => (firstProvider = id)],
    [secondClinic, (id: string) => (secondProvider = id)],
  ] as const) {
    const id = newId();
    await insertRow(admin, 'providers', {
      id,
      clinic_id: clinicId,
      name: 'Elena Planinska',
      short_name: 'Dr. Planinska',
      kind: 'dentist',
      chair_label: 'Chair 1',
      color_hue: 195,
    });
    set(id);
  }
  twoClinics = testEmail();
  const { id } = await createStaffUser({
    email: twoClinics,
    name: 'Front desk',
    password: PASSWORD,
  });
  await insertMembership(admin, { clinicId: firstClinic, userId: id });
  await insertMembership(admin, { clinicId: secondClinic, userId: id });
});

afterAll(async () => {
  await closeDb();
  await admin.end();
});

beforeEach(() => {
  request.cookie = '';
  request.clinic = undefined;
});

describe('the calendar page checks the session itself', () => {
  it('signed out: to the login page; a member of two clinics who has not chosen one: to the picker', async () => {
    expect(await redirectOf(page('2026-10-26'))).toBe('/login');
    request.cookie = await signInCookie(twoClinics, PASSWORD, freshAddress());
    expect(await redirectOf(page('2026-10-26'))).toBe('/choose-clinic');
  });
});

describe('the day the address asks for, in the chosen clinic (acceptance 6)', () => {
  beforeEach(async () => {
    request.cookie = await signInCookie(twoClinics, PASSWORD, freshAddress());
  });

  it('a day of the calendar: that day, with the day before and after', async () => {
    request.clinic = firstClinic;
    const { view, clinics } = await page('2026-10-26');
    expect(view).toMatchObject({ day: '2026-10-26', previous: '2026-10-25', next: '2026-10-27' });
    expect(clinics).toEqual([firstClinic]);
  });

  it.each([
    { what: 'no day', day: undefined },
    { what: 'a day the month lacks', day: '2026-02-30' },
    { what: 'a word', day: 'tomorrow' },
    { what: 'two days', day: ['2026-10-26', '2026-10-27'] },
    { what: 'the year 0', day: '0000-12-31' },
  ])("$what: the clinic's today", async ({ day }) => {
    request.clinic = firstClinic;
    const { result, days } = await todayAround(() => page(day));
    expect(days).toContain(result.view.day);
    expect(result.view.today).toBe(result.view.day);
  });

  it("each clinic's own columns, as the member chose it", async () => {
    for (const [chosen, provider] of [
      [firstClinic, firstProvider],
      [secondClinic, secondProvider],
    ] as const) {
      request.clinic = chosen;
      const { view, clinics } = await page('2026-10-26');
      expect(view.columns.map((column) => column.providerId)).toEqual([provider]);
      expect(clinics).toEqual([chosen]);
    }
  });
});

describe('the visit the address asks to open (E01-T07c)', () => {
  it('?open= reaches the day screen as one lower-case UUID, else none; the week stays the week', async () => {
    request.cookie = await signInCookie(twoClinics, PASSWORD, freshAddress());
    request.clinic = firstClinic;
    const shownFor = (params: Record<string, string | string[]>) =>
      CalendarPage({ searchParams: Promise.resolve(params) });
    const id = newId();
    const handed = async (params: Record<string, string | string[]>) => {
      const shown = await shownFor({ day: '2026-10-26', ...params });
      const screens = elementsOf<{ open: string | null }>(shown, CalendarScreen);
      expect(screens).toHaveLength(1);
      return screens[0]!.props.open;
    };

    expect(await handed({ open: id })).toBe(id);
    for (const params of [
      {},
      { open: [id, id] },
      { open: id.toUpperCase() },
      { open: 'not-an-id' },
    ] as Record<string, string | string[]>[]) {
      expect(await handed(params), JSON.stringify(params)).toBeNull();
    }

    const week = await shownFor({ view: 'week', day: '2026-10-26', open: id });
    expect(elementsOf(week, WeekScreen)).toHaveLength(1);
    expect(elementsOf(week, CalendarScreen)).toHaveLength(0);
  });
});

describe('the view the address asks for (E01-T07b)', () => {
  beforeEach(async () => {
    request.cookie = await signInCookie(twoClinics, PASSWORD, freshAddress());
    request.clinic = secondClinic;
  });

  const shownFor = (params: Record<string, string | string[]>) =>
    CalendarPage({ searchParams: Promise.resolve(params) });

  it('?view=week: the week of that day, of the chosen clinic, keyed by it; no day screen', async () => {
    const shown = await shownFor({ view: 'week', day: '2026-10-28' });
    const weeks = elementsOf<{ week: CalendarWeekView; asked: string }>(shown, WeekScreen);
    expect(weeks).toHaveLength(1);
    expect(weeks[0]!.props.asked).toBe('2026-10-28');
    expect(weeks[0]!.props.week.start).toBe('2026-10-26');
    expect(weeks[0]!.props.week.lanes.map((lane) => lane.providerId)).toEqual([secondProvider]);
    expect(elementsOf(shown, CalendarScreen)).toHaveLength(0);
    expect(elementsOf(shown, CalendarViews).map((views) => views.key)).toEqual([secondClinic]);
  });

  it('?view=week with no day: the week of the clinic’s today, asked for as no day', async () => {
    const { result, days } = await todayAround(() => shownFor({ view: 'week' }));
    const [week] = elementsOf<{ week: CalendarWeekView; asked: string | null }>(result, WeekScreen);
    expect(week?.props.asked).toBeNull();
    expect(days.map(weekStart)).toContain(week?.props.week.start);
  });

  it('anything but view=week is the day view', async () => {
    const asked: Record<string, string | string[]>[] = [
      { day: '2026-10-26' },
      { view: 'month', day: '2026-10-26' },
      { view: ['week', 'week'], day: '2026-10-26' },
    ];
    for (const params of asked) {
      const shown = await shownFor(params);
      expect(elementsOf(shown, CalendarScreen)).toHaveLength(1);
      expect(elementsOf(shown, WeekScreen)).toHaveLength(0);
    }
  });

  it('signed out, the week sends to the login page too', async () => {
    request.cookie = '';
    expect(await redirectOf(shownFor({ view: 'week' }))).toBe('/login');
  });
});
