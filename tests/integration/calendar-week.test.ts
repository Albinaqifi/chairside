import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readCalendarWeek } from '@/app/(staff)/calendar/actions';
import type { AppointmentBlock, CalendarDayView } from '@/app/(staff)/calendar/day';
import { readDay } from '@/app/(staff)/calendar/read-day';
import { readWeek } from '@/app/(staff)/calendar/read-week';
import { dayCounts, type CalendarWeekView } from '@/app/(staff)/calendar/week';
import { closeDb } from '@/db/client';
import { scheduling as seededScheduling } from '@/db/seed/02-scheduling';
import type { SeedRow, SeedValue } from '@/db/seed/seed-files';
import { SEEDED_CLINICS, SEEDED_TIME_ZONE } from '@/db/seed/seeded';
import { withTenant } from '@/db/tenant';
import { addDays, type CalendarDay } from '@/lib/calendar-day';
import { CLINIC_COOKIE } from '@/lib/cookies';
import { newId } from '@/lib/ids';
import { createStaffUser } from '@/modules/auth';
import { insertClinic, insertMembership, migratorPool, signInCookie, testEmail } from './fixtures';
import { insertProvider, insertRow, insertUser } from './scheduling-fixtures';

// E01-T07a: the calendar's week as the app reads it, as the app role under Row-Level Security,
// against the day's read of the same dates. The rows are the seed's own scheduling rows for a fixed
// day, copied under new ids into two clinics of this file's own (the seed itself belongs to
// seed.test.ts, which expects to be the first to write it), and a few rows more, all written as the
// migration role. Moments are written in UTC or with their zone's name, and each case names its
// clinic's zone (D-099). Only Next.js's request functions are replaced. Every value is synthetic.

const PASSWORD = 'MARKER-pw-07a1-correct';
/** The seed's day: a Wednesday, so its week is 19 to 23 October 2026, in Europe/Skopje. */
const SEED_DAY: CalendarDay = '2026-10-21';
const MONDAY: CalendarDay = '2026-10-19';
/** The Monday after the seeded week: the seed's closed day, with no appointment in its week. */
const NEXT_MONDAY: CalendarDay = '2026-10-26';
const NOW = new Date('2026-10-21T10:00:00Z');
const H = 60;

const request = vi.hoisted(() => ({ cookie: '', clinic: undefined as string | undefined }));
vi.mock('next/headers', () => ({
  headers: () => Promise.resolve(new Headers(request.cookie ? { cookie: request.cookie } : {})),
  cookies: () =>
    Promise.resolve({
      get: (name: string) =>
        name === CLINIC_COOKIE && request.clinic ? { name, value: request.clinic } : undefined,
    }),
}));

// A member without calendar.manage, which no role is today (as appointments-book-new-patient.test.ts
// does for patients.manage): while the flag is set, can() answers no for that permission alone.
const permission = vi.hoisted(() => ({ withoutCalendarManage: false }));
vi.mock('@/modules/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/auth')>();
  return {
    ...actual,
    can: (...args: Parameters<typeof actual.can>) =>
      permission.withoutCalendarManage && args[2] === 'calendar.manage'
        ? false
        : actual.can(...args),
  };
});

const admin = migratorPool();
let userId: string;

interface Copy {
  clinic: string;
  /** Each seeded id of this clinic's rows, as the id it has here. */
  ids: Map<string, string>;
}

/**
 * The seed's scheduling rows of one seeded clinic, for SEED_DAY, written into a new clinic: every id
 * a new one, the booker this file's user.
 */
async function copyOfSeed(seededClinic: string): Promise<Copy> {
  const clinic = await insertClinic(admin);
  await admin.query('update clinics set timezone = $2 where id = $1', [clinic, SEEDED_TIME_ZONE]);
  const tables = [
    ...(seededScheduling.tables ?? []),
    ...(seededScheduling.dayTables?.(SEED_DAY) ?? []),
  ].map(({ table, rows }) => ({
    table,
    rows: rows.filter((row) => row.clinic_id === seededClinic),
  }));
  const ids = new Map<string, string>([[seededClinic, clinic]]);
  for (const { rows } of tables) for (const row of rows) ids.set(row.id, newId());
  const here = (column: string, value: SeedValue): SeedValue => {
    if (column === 'created_by') return userId;
    return typeof value === 'string' ? (ids.get(value) ?? value) : value;
  };
  for (const { table, rows } of tables) {
    for (const row of rows) {
      const copied = Object.fromEntries(
        Object.entries(row as SeedRow).map(([column, value]) => [column, here(column, value)]),
      );
      await insertRow(admin, table, copied);
    }
  }
  return { clinic, ids };
}

async function patient(clinicId: string): Promise<string> {
  const id = newId();
  await insertRow(admin, 'patients', {
    id,
    clinic_id: clinicId,
    first_name: 'Ana',
    last_name: 'Brezovska',
    language: 'en',
  });
  return id;
}

/** An appointment from a moment (UTC, or a local time with its zone's name), for `minutes`. */
async function appointment(
  clinicId: string,
  providerId: string,
  patientId: string,
  startsAt: string,
  minutes: number,
  status = 'booked',
): Promise<string> {
  const id = newId();
  await admin.query(
    `insert into appointments (id, clinic_id, patient_id, provider_id, title, starts_at, ends_at,
                               status, source, created_by)
     values ($1, $2, $3, $4, 'Checkup', $5::timestamptz, $5::timestamptz + make_interval(mins => $6),
             $7, 'staff', $8)`,
    [id, clinicId, patientId, providerId, startsAt, minutes, status, userId],
  );
  return id;
}

const week = (clinicId: string, day: CalendarDay | null, now = NOW): Promise<CalendarWeekView> =>
  withTenant(clinicId, (tx) => readWeek(tx, day, now));

const dayRead = (clinicId: string, day: CalendarDay): Promise<CalendarDayView> =>
  withTenant(clinicId, (tx) => readDay(tx, day, NOW));

const visits = (view: CalendarDayView): AppointmentBlock[] =>
  view.columns
    .flatMap((column) => column.blocks)
    .filter((block): block is AppointmentBlock => block.kind === 'appointment');

/** Every id the week holds of a visit, a patient or a provider. */
function idsIn(view: CalendarWeekView): Set<string> {
  return new Set([
    ...view.lanes.map((lane) => lane.providerId),
    ...view.days.flatMap((day) => day.columns.map((column) => column.providerId)),
    ...view.days.flatMap((day) => visits(day).flatMap((visit) => [visit.id, visit.patientId])),
  ]);
}

let first: Copy;
let second: Copy;
/**
 * Rows of the first clinic beyond the seed's: weekend visits of the seeded week, an inactive
 * provider with a Wednesday visit, and a break on Tuesdays alone (the seed's lunch is the same every
 * weekday).
 */
const extra = {} as Record<'lateFriday' | 'saturdayCancelled' | 'inactive' | 'wednesday', string>;

beforeAll(async () => {
  userId = await insertUser(admin);
  first = await copyOfSeed(SEEDED_CLINICS.harbourStreet);
  second = await copyOfSeed(SEEDED_CLINICS.soncogled);
  const providerId = await insertProvider(admin, first.clinic, 'dentist');
  const patientId = await patient(first.clinic);
  // Friday 23 October 23:30 to Saturday 00:30 in Skopje (UTC+2), and a cancelled visit that day.
  extra.lateFriday = await appointment(
    first.clinic,
    providerId,
    patientId,
    '2026-10-23T21:30:00Z',
    60,
  );
  extra.saturdayCancelled = await appointment(
    first.clinic,
    providerId,
    patientId,
    '2026-10-24T08:00:00Z',
    30,
    'cancelled',
  );
  await insertRow(admin, 'provider_breaks', {
    id: newId(),
    clinic_id: first.clinic,
    provider_id: providerId,
    weekday: 2,
    starts: '14:00',
    ends: '14:30',
    label: 'Tuesday meeting',
  });
  extra.inactive = await insertProvider(admin, first.clinic, 'hygienist');
  await admin.query('update providers set active = false where id = $1', [extra.inactive]);
  extra.wednesday = await appointment(
    first.clinic,
    extra.inactive,
    patientId,
    '2026-10-21T08:00:00Z',
    30,
  );
});

afterAll(async () => {
  await closeDb();
  await admin.end();
});

beforeEach(() => {
  request.cookie = '';
  request.clinic = undefined;
  permission.withoutCalendarManage = false;
});

/** Each shown day is the day view of its date, and its counts are that day's; the others are empty. */
async function expectTheDaysOf(clinicId: string, view: CalendarWeekView): Promise<void> {
  const lanes = view.lanes.map((lane) => lane.providerId);
  for (let n = 0; n < 7; n += 1) {
    const day = addDays(view.start, n);
    const expected = await dayRead(clinicId, day);
    const shown = view.days.find((found) => found.day === day);
    if (!shown) {
      expect(expected.appointmentCount, `${day} is not shown`).toBe(0);
      expect(expected.closed, `${day} is not shown`).toEqual({ why: 'no_hours' });
      continue;
    }
    expect(shown, day).toEqual(expected);
    const counts = dayCounts(shown, lanes);
    expect(counts.appointments, day).toBe(expected.appointmentCount);
    expect(counts.noShows, day).toBe(
      visits(expected).filter((visit) => visit.status === 'no_show').length,
    );
  }
}

describe('the week against the day view of each of its dates (acceptance 5)', () => {
  it("the seed's week: each shown day deep-equals readDay's, with its count", async () => {
    const view = await week(first.clinic, SEED_DAY);
    expect(view).toMatchObject({
      start: MONDAY,
      today: SEED_DAY,
      previous: '2026-10-12',
      next: NEXT_MONDAY,
    });
    // Saturday for its visits; no Sunday.
    expect(view.days.map((day) => day.day)).toEqual(
      [0, 1, 2, 3, 4, 5].map((n) => addDays(MONDAY, n)),
    );
    await expectTheDaysOf(first.clinic, view);
    // The inactive provider has a lane for the whole week, and a column on Wednesday alone.
    expect(view.lanes).toContainEqual(
      expect.objectContaining({ providerId: extra.inactive, active: false }),
    );
    expect(
      view.days.map((day) => day.columns.some((column) => column.providerId === extra.inactive)),
    ).toEqual([false, false, true, false, false, false]);
    expect(visits(view.days[2]!).map((visit) => visit.id)).toContain(extra.wednesday);
    // The Tuesday break is on Tuesday alone.
    expect(
      view.days.map((day) =>
        day.columns.some((column) =>
          column.blocks.some((b) => b.kind === 'break' && b.label === 'Tuesday meeting'),
        ),
      ),
    ).toEqual([false, true, false, false, false, false]);
    // The seeded week is not an empty one: visits of every day, no-shows among them.
    const lanes = view.lanes.map((lane) => lane.providerId);
    const counts = view.days.map((day) => dayCounts(day, lanes));
    expect(counts.every((count) => count.appointments > 0)).toBe(true);
    expect(counts.reduce((sum, count) => sum + count.noShows, 0)).toBeGreaterThan(0);
    // The visit past Friday's midnight is in both days; the cancelled one is on the Saturday.
    const on = (n: number) => visits(view.days[n]!).map((visit) => visit.id);
    expect(on(4)).toContain(extra.lateFriday);
    expect(on(5).sort()).toEqual([extra.lateFriday, extra.saturdayCancelled].sort());
  });

  it("the week of the seed's closed day, with no visit: five days, the Monday closed", async () => {
    const view = await week(first.clinic, addDays(NEXT_MONDAY, 3));
    expect(view.start).toBe(NEXT_MONDAY);
    expect(view.days.map((day) => day.day)).toEqual(
      [0, 1, 2, 3, 4].map((n) => addDays(NEXT_MONDAY, n)),
    );
    expect(view.days[0]!.closed).toEqual({ why: 'closed_day', label: 'Staff training day' });
    expect(view.days.map((day) => day.appointmentCount)).toEqual([0, 0, 0, 0, 0]);
    await expectTheDaysOf(first.clinic, view);
  });

  it("the second clinic's week, the same dates: its own days", async () => {
    const view = await week(second.clinic, SEED_DAY);
    expect(view.days).toHaveLength(5);
    expect(view.lanes).toHaveLength(1);
    await expectTheDaysOf(second.clinic, view);
  });

  it("a visit of the other clinic is in no day: each clinic's transaction reads only its own", async () => {
    // The ids each clinic's rows have, as the migration role reads them.
    const owned = async (clinicId: string) => {
      const { rows } = await admin.query<{ id: string }>(
        `select id from providers where clinic_id = $1
         union all select id from patients where clinic_id = $1
         union all select id from appointments where clinic_id = $1`,
        [clinicId],
      );
      return new Set(rows.map((row) => row.id));
    };
    for (const { clinic } of [first, second]) {
      const found = idsIn(await week(clinic, SEED_DAY));
      expect(found.size).toBeGreaterThan(5);
      const own = await owned(clinic);
      expect([...found].filter((id) => !own.has(id))).toEqual([]);
    }
  });
});

describe("the week of the clinic's today, in its zone", () => {
  it('when no day is asked for: at 23:30 UTC on a Sunday, the week it is in the clinic', async () => {
    // Sunday 25 October 23:30 UTC: Monday the 26th in Europe/Skopje, still Sunday in America/New_York.
    const now = new Date('2026-10-25T23:30:00Z');
    const inNewYork = await insertClinic(admin);
    await admin.query("update clinics set timezone = 'America/New_York' where id = $1", [
      inNewYork,
    ]);
    expect(await week(first.clinic, null, now)).toMatchObject({
      start: NEXT_MONDAY,
      today: NEXT_MONDAY,
    });
    expect(await week(inNewYork, null, now)).toMatchObject({
      start: MONDAY,
      today: '2026-10-25',
    });
  });
});

describe('a week with the clocks changing (acceptance 3)', () => {
  it.each([
    {
      zone: 'Europe/Skopje', // ahead of UTC; Sunday 29 March 2026 has 23 hours
      monday: '2026-03-23',
      sunday: '2026-03-29',
      at: ['2026-03-27T08:00:00Z', '2026-03-29T07:00:00Z', '2026-03-29T00:30:00Z'],
      placed: {
        '2026-03-27': [[9 * H, 9 * H + 30]],
        // 01:30 winter time to 03:00 summer time is half an hour of the clock's 90 minutes.
        '2026-03-29': [
          [1 * H + 30, 3 * H],
          [9 * H, 9 * H + 30],
        ],
      },
    },
    {
      zone: 'America/New_York', // behind UTC; Sunday 1 November 2026 has 25 hours
      monday: '2026-10-26',
      sunday: '2026-11-01',
      at: ['2026-10-30T13:00:00Z', '2026-11-01T14:00:00Z', '2026-11-02T04:30:00Z'],
      placed: {
        '2026-10-30': [[9 * H, 9 * H + 30]],
        '2026-11-01': [
          [9 * H, 9 * H + 30],
          [23 * H + 30, 24 * H],
        ],
      },
    },
  ])('$zone, the week of $monday: each block at its local minute', async (given) => {
    const clinic = await insertClinic(admin);
    await admin.query('update clinics set timezone = $2 where id = $1', [clinic, given.zone]);
    const providerId = await insertProvider(admin, clinic, 'dentist');
    const patientId = await patient(clinic);
    for (const at of given.at) await appointment(clinic, providerId, patientId, at, 30);
    const view = await week(clinic, given.sunday);
    expect(view.start).toBe(given.monday);
    expect(view.days.at(-1)?.day).toBe(given.sunday);
    const placed = Object.fromEntries(
      view.days
        .filter((day) => day.appointmentCount > 0)
        .map((day) => [day.day, visits(day).map((visit) => [visit.from, visit.to])]),
    );
    expect(placed).toEqual(given.placed);
    await expectTheDaysOf(clinic, view);
  });
});

describe('the ends of the calendar, read from the database (acceptance 1)', () => {
  it.each([
    { day: '0001-01-03', start: '0001-01-01', days: 5, previous: null, next: '0001-01-08' },
    { day: '9999-12-31', start: '9999-12-27', days: 5, previous: '9999-12-20', next: null },
  ])('the week of $day', async ({ day, start, days, previous, next }) => {
    const view = await week(first.clinic, day);
    expect(view).toMatchObject({ start, previous, next });
    expect(view.days).toHaveLength(days);
    expect(view.days.every((found) => found.day >= '0001-01-01' && found.day <= '9999-12-31')).toBe(
      true,
    );
  });
});

describe('readCalendarWeek, as the browser calls it', () => {
  let email: string;
  let clinic: string;
  let column: string;
  let address = 1;

  beforeAll(async () => {
    clinic = first.clinic;
    column = await insertProvider(admin, clinic, 'dentist');
    email = testEmail();
    const { id } = await createStaffUser({ email, name: 'Dentist', password: PASSWORD });
    await insertMembership(admin, {
      clinicId: clinic,
      userId: id,
      role: 'dentist',
      providerId: column,
    });
  });

  async function signedIn(): Promise<void> {
    request.cookie = await signInCookie(email, PASSWORD, `10.77.0.${address++}`);
    request.clinic = clinic;
  }

  const auditRows = async () => {
    const { rows } = await admin.query<{ n: string }>(
      'select count(*) as n from audit_log where clinic_id = $1',
      [clinic],
    );
    return Number(rows[0]?.n);
  };

  it("gives the week of the day asked for and the member's provider, with no audit row", async () => {
    await signedIn();
    const before = await auditRows();
    const answer = await readCalendarWeek(clinic, { day: SEED_DAY });
    if (!answer.ok) throw new Error(`refused: ${answer.error.code}`);
    expect(Object.keys(answer.value).sort()).toEqual(['ownProviderId', 'week']);
    expect(answer.value.ownProviderId).toBe(column);
    expect(answer.value.week.start).toBe(MONDAY);
    expect(answer.value.week.days).toHaveLength(6);
    const forPage = await readCalendarWeek.forPage({ day: null });
    expect(forPage).toMatchObject({ ok: true });
    expect(await auditRows()).toBe(before);
  });

  it('is refused without calendar.manage, as readCalendarDay is, and writes nothing', async () => {
    await signedIn();
    const before = await auditRows();
    permission.withoutCalendarManage = true;
    const forbidden = { ok: false, error: { code: 'forbidden' } };
    expect(await readCalendarWeek(clinic, { day: SEED_DAY })).toEqual(forbidden);
    expect(await readCalendarWeek.forPage({ day: SEED_DAY })).toEqual(forbidden);
    expect(await auditRows()).toBe(before);
  });

  it.each(['2026-02-30', '0000-12-31', 'next week', ''])(
    'refuses a day the calendar cannot show: "%s"',
    async (day) => {
      await signedIn();
      expect(await readCalendarWeek(clinic, { day })).toMatchObject({
        ok: false,
        error: { code: 'invalid_input' },
      });
    },
  );

  it('another clinic than the one the request resolves to: clinic_changed, nothing read', async () => {
    await signedIn();
    expect(await readCalendarWeek(second.clinic, { day: SEED_DAY })).toEqual({
      ok: false,
      error: { code: 'clinic_changed' },
    });
  });
});
