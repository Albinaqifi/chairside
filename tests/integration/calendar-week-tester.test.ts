import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readCalendarWeek } from '@/app/(staff)/calendar/actions';
import type { AppointmentBlock, CalendarDayView } from '@/app/(staff)/calendar/day';
import { readDay } from '@/app/(staff)/calendar/read-day';
import { readWeek } from '@/app/(staff)/calendar/read-week';
import { dayCounts, type CalendarWeekView } from '@/app/(staff)/calendar/week';
import { closeDb } from '@/db/client';
import { withTenant } from '@/db/tenant';
import { addDays, isoWeekday, type CalendarDay } from '@/lib/calendar-day';
import { CLINIC_COOKIE } from '@/lib/cookies';
import { newId } from '@/lib/ids';
import { createStaffUser } from '@/modules/auth';
import { listProviders } from '@/modules/scheduling';
import { openingHours } from '@/modules/tenancy';
import { insertClinic, insertMembership, migratorPool, signInCookie, testEmail } from './fixtures';
import { insertProvider, insertRow, insertUser } from './scheduling-fixtures';

// E01-T07a, the tester's cases: the week against the day view at the edges the builder's file does
// not reach (a clinic with nothing in it, midnight at both ends of a day and of the week in zones far
// ahead of and behind UTC, weekend hours and closed dates read from the database, many random visits
// around a change of clocks at midnight), reads of two clinics at once, and the action's own
// provider and input. Moments are written with their zone's name (D-099). Every value is synthetic.

const PASSWORD = 'MARKER-pw-07a2-correct';
const NOW = new Date('2026-10-21T10:00:00Z');

const request = vi.hoisted(() => ({ cookie: '', clinic: undefined as string | undefined }));
vi.mock('next/headers', () => ({
  headers: () => Promise.resolve(new Headers(request.cookie ? { cookie: request.cookie } : {})),
  cookies: () =>
    Promise.resolve({
      get: (name: string) =>
        name === CLINIC_COOKIE && request.clinic ? { name, value: request.clinic } : undefined,
    }),
}));

const admin = migratorPool();
let userId: string;

beforeAll(async () => {
  userId = await insertUser(admin);
});

afterAll(async () => {
  await closeDb();
  await admin.end();
});

async function clinicIn(zone: string): Promise<string> {
  const id = await insertClinic(admin);
  await admin.query('update clinics set timezone = $2 where id = $1', [id, zone]);
  return id;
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

/** From a moment (a local time with its zone's name, or with an offset), for `minutes`. */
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

const visits = (view: CalendarDayView): AppointmentBlock[] =>
  view.columns
    .flatMap((column) => column.blocks)
    .filter((block): block is AppointmentBlock => block.kind === 'appointment');

const idsOn = (view: CalendarWeekView, day: CalendarDay): string[] =>
  visits(view.days.find((found) => found.day === day)!)
    .map((visit) => visit.id)
    .sort();

const shownDays = (view: CalendarWeekView) => view.days.map((found) => found.day);

/**
 * The whole week worked out again from seven readDay calls and the task's own words, and compared:
 * the days shown, each day's view, the lanes, the grid, and the counts for several sets of lanes.
 */
async function expectTheWeekOfItsDays(
  clinicId: string,
  day: CalendarDay,
  now = NOW,
): Promise<CalendarWeekView> {
  const view = await week(clinicId, day, now);
  const { days, providers, hours } = await withTenant(clinicId, async (tx) => {
    const read: CalendarDayView[] = [];
    for (let n = 0; n < 7; n += 1) read.push(await readDay(tx, addDays(view.start, n), now));
    return { days: read, providers: await listProviders(tx), hours: await openingHours(tx) };
  });
  const expected = days.filter(
    (found) =>
      isoWeekday(found.day) <= 5 ||
      found.appointmentCount > 0 ||
      hours.some((open) => open.weekday === isoWeekday(found.day)),
  );
  expect(view.days).toEqual(expected);
  const columns = new Set(expected.flatMap((found) => found.columns.map((c) => c.providerId)));
  const lanes = providers.filter((p) => columns.has(p.id)).map((p) => p.id);
  expect(view.lanes.map((lane) => lane.providerId)).toEqual(lanes);
  expect(view.grid).toEqual({
    from: Math.min(...expected.map((found) => found.grid.from)),
    to: Math.max(...expected.map((found) => found.grid.to)),
  });
  const sets = [lanes, lanes.slice(0, 1), lanes.slice(1), lanes.filter((_, n) => n % 2 === 0)];
  for (const found of view.days) {
    for (const shown of sets) {
      const inColumns = found.columns
        .filter((column) => shown.includes(column.providerId))
        .flatMap((column) => column.blocks)
        .filter((block): block is AppointmentBlock => block.kind === 'appointment');
      expect(dayCounts(found, shown)).toEqual({
        appointments: inColumns.length,
        noShows: inColumns.filter((block) => block.status === 'no_show').length,
      });
    }
  }
  return view;
}

describe('a clinic with nothing in it, as clinic:create makes one', () => {
  it('five empty days, no lane, the grid of a clinic without hours', async () => {
    const clinic = await clinicIn('Europe/Skopje');
    const view = await expectTheWeekOfItsDays(clinic, '2026-10-24');
    expect(shownDays(view)).toHaveLength(5);
    expect(view.lanes).toEqual([]);
    expect(view.grid).toEqual({ from: 8 * 60, to: 18 * 60 });
  });
});

describe('midnight, at both ends of a day and of the week', () => {
  // Far ahead of UTC and far behind it: a local midnight is another date in UTC in one of them.
  it.each(['Pacific/Auckland', 'America/Los_Angeles'])(
    '%s: a visit is in the days, and the week, its local minutes fall in',
    async (zone) => {
      const clinic = await clinicIn(zone);
      const provider = await insertProvider(admin, clinic);
      const someone = await patient(clinic);
      const at = (local: string, minutes: number) =>
        appointment(clinic, provider, someone, `${local}:00 ${zone}`, minutes);
      // Week of Monday 8 June 2026. Friday 23:00 to Saturday 00:00 exactly: Saturday has nothing.
      const untilSaturday = await at('2026-06-12 23:00', 60);
      // Sunday 7 June 23:30 to Monday 8 June 00:30: in both weeks.
      const intoTheWeek = await at('2026-06-07 23:30', 60);
      // Starts at the next Monday's midnight: not in this week's Sunday.
      const nextMonday = await at('2026-06-15 00:00', 30);

      const view = await expectTheWeekOfItsDays(clinic, '2026-06-10');
      expect(view.start).toBe('2026-06-08');
      expect(shownDays(view)).toEqual([0, 1, 2, 3, 4].map((n) => addDays('2026-06-08', n)));
      expect(idsOn(view, '2026-06-08')).toEqual([intoTheWeek]);
      expect(idsOn(view, '2026-06-12')).toEqual([untilSaturday]);

      const before = await expectTheWeekOfItsDays(clinic, '2026-06-07');
      expect(before.start).toBe('2026-06-01');
      expect(before.days.at(-1)?.day).toBe('2026-06-07');
      expect(idsOn(before, '2026-06-07')).toEqual([intoTheWeek]);

      const after = await expectTheWeekOfItsDays(clinic, '2026-06-15');
      expect(idsOn(after, '2026-06-15')).toEqual([nextMonday]);

      // A Saturday 23:30 visit of an hour shows both weekend days.
      const overTheWeekend = await at('2026-06-13 23:30', 60);
      const again = await expectTheWeekOfItsDays(clinic, '2026-06-08');
      expect(shownDays(again)).toHaveLength(7);
      expect(idsOn(again, '2026-06-13')).toEqual([overTheWeekend]);
      expect(idsOn(again, '2026-06-14')).toEqual([overTheWeekend]);

      // No day asked for: the last second of Sunday and the first of Monday on the clinic's clock.
      const lastSecond = await admin.query<{ at: Date }>(
        `select ($1::timestamp at time zone $2) as at`,
        ['2026-06-14 23:59:59', zone],
      );
      const sunday = lastSecond.rows[0]!.at;
      expect(await week(clinic, null, sunday)).toMatchObject({
        start: '2026-06-08',
        today: '2026-06-14',
      });
      expect(await week(clinic, null, new Date(sunday.getTime() + 1000))).toMatchObject({
        start: '2026-06-15',
        today: '2026-06-15',
      });
    },
  );
});

describe('weekend hours and closed dates, read from the database', () => {
  it('a closed Saturday with hours shows as closed; a closed Sunday without hours does not', async () => {
    const clinic = await clinicIn('Europe/Skopje');
    await insertProvider(admin, clinic);
    for (const weekday of [1, 6]) {
      await insertRow(admin, 'clinic_hours', {
        id: newId(),
        clinic_id: clinic,
        weekday,
        opens: '09:00',
        closes: '13:00',
      });
    }
    for (const date of ['2026-10-24', '2026-10-25']) {
      await insertRow(admin, 'closed_days', {
        id: newId(),
        clinic_id: clinic,
        date,
        label: 'Holiday',
      });
    }
    const view = await expectTheWeekOfItsDays(clinic, '2026-10-19');
    expect(view.days.at(-1)).toMatchObject({
      day: '2026-10-24',
      closed: { why: 'closed_day', label: 'Holiday' },
      open: null,
    });
    expect(view.days).toHaveLength(6);
  });
});

describe('many visits around a change of clocks at midnight', () => {
  /** A small seeded generator (mulberry32): the same visits on every run. */
  function random(seed: number): () => number {
    let a = seed;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const STATUSES = ['booked', 'confirmed', 'arrived', 'completed', 'cancelled', 'no_show'];

  // Santiago's clocks change at midnight: 5 April 2026 back, 6 September 2026 forward.
  it.each([
    {
      zone: 'America/Santiago',
      from: '2026-08-24T00:00:00Z',
      mondays: ['2026-08-31', '2026-09-07'],
    },
    {
      zone: 'America/Santiago',
      from: '2026-03-23T00:00:00Z',
      mondays: ['2026-03-30', '2026-04-06'],
    },
  ])('$zone from $from: each week is its seven days', async ({ zone, from, mondays }) => {
    const next = random(Date.parse(from) % 100_000);
    const clinic = await clinicIn(zone);
    const providers: string[] = [];
    for (let n = 0; n < 4; n += 1) providers.push(await insertProvider(admin, clinic));
    // Two inactive providers, whose lanes depend on the days they have a visit.
    await admin.query('update providers set active = false where id = any($1)', [
      [providers[1], providers[3]],
    ]);
    await insertRow(admin, 'clinic_hours', {
      id: newId(),
      clinic_id: clinic,
      weekday: 2,
      opens: '09:00',
      closes: '17:00',
    });
    const people = [await patient(clinic), await patient(clinic), await patient(clinic)];
    const end = Date.parse(from) + 21 * 86_400_000;
    // One after another for each provider, so none overlaps another of theirs.
    for (const [n, provider] of providers.entries()) {
      // The inactive ones visit seldom.
      const gap = n % 2 === 0 ? 14 : 160;
      let at = Date.parse(from) + Math.floor(next() * gap) * 3_600_000;
      while (at < end) {
        const minutes = 15 * (1 + Math.floor(next() * 12));
        await appointment(
          clinic,
          provider,
          people[Math.floor(next() * people.length)]!,
          new Date(at).toISOString(),
          minutes,
          STATUSES[Math.floor(next() * STATUSES.length)],
        );
        at += (minutes + 15 * Math.floor(next() * gap * 4)) * 60_000;
      }
    }
    for (const monday of mondays) {
      const view = await expectTheWeekOfItsDays(clinic, addDays(monday, 3));
      expect(view.start).toBe(monday);
      expect(view.days.reduce((sum, found) => sum + found.appointmentCount, 0)).toBeGreaterThan(10);
    }
  });
});

describe('reads of two clinics at once', () => {
  it('each week holds its own clinic’s visits alone, every time', async () => {
    const clinics: { clinic: string; provider: string; visit: string }[] = [];
    for (let n = 0; n < 2; n += 1) {
      const clinic = await clinicIn('Europe/Skopje');
      const provider = await insertProvider(admin, clinic);
      const visit = await appointment(
        clinic,
        provider,
        await patient(clinic),
        '2026-10-21 10:00:00 Europe/Skopje',
        30,
      );
      clinics.push({ clinic, provider, visit });
    }
    const asked = Array.from({ length: 20 }, (_, n) => clinics[n % 2]!);
    const read = await Promise.all(asked.map(({ clinic }) => week(clinic, '2026-10-21')));
    for (const [n, view] of read.entries()) {
      expect(view.lanes.map((lane) => lane.providerId)).toEqual([asked[n]!.provider]);
      expect(view.days.flatMap((found) => visits(found).map((v) => v.id))).toEqual([
        asked[n]!.visit,
      ]);
    }
  });
});

describe('readCalendarWeek: whose lane, and what it takes', () => {
  let email: string;
  let linkedClinic: string;
  let otherClinic: string;
  let provider: string;
  let address = 1;

  beforeAll(async () => {
    linkedClinic = await clinicIn('Europe/Skopje');
    otherClinic = await clinicIn('Europe/Skopje');
    provider = await insertProvider(admin, linkedClinic);
    email = testEmail();
    const { id } = await createStaffUser({ email, name: 'Dentist', password: PASSWORD });
    await insertMembership(admin, {
      clinicId: linkedClinic,
      userId: id,
      role: 'dentist',
      providerId: provider,
    });
    // The same person at the front desk of another clinic, linked to no provider there.
    await insertMembership(admin, { clinicId: otherClinic, userId: id, role: 'front_desk' });
  });

  async function signedInAt(clinic: string): Promise<void> {
    request.cookie = await signInCookie(email, PASSWORD, `10.78.0.${address++}`);
    request.clinic = clinic;
  }

  it("the link of the clinic read, never of the person's other clinic", async () => {
    await signedInAt(otherClinic);
    const other = await readCalendarWeek(otherClinic, { day: '2026-10-21' });
    expect(other).toMatchObject({ ok: true, value: { ownProviderId: null, week: { lanes: [] } } });
    await signedInAt(linkedClinic);
    const linked = await readCalendarWeek(linkedClinic, { day: '2026-10-21' });
    expect(linked).toMatchObject({ ok: true, value: { ownProviderId: provider } });
  });

  it.each([
    { what: 'no day at all', input: {} },
    { what: 'no input', input: null },
    { what: 'a number', input: { day: 20261021 } },
    { what: 'two days', input: { day: ['2026-10-19', '2026-10-26'] } },
    { what: 'a day after the calendar', input: { day: '10000-01-01' } },
    { what: 'the six-digit form of it', input: { day: '+010000-01-01' } },
    { what: 'a moment', input: { day: '2026-10-21T00:00:00Z' } },
    { what: 'a day with a space', input: { day: ' 2026-10-21' } },
  ])('refuses $what', async ({ input }) => {
    await signedInAt(linkedClinic);
    const call = readCalendarWeek as unknown as (clinic: string, input: unknown) => unknown;
    expect(await call(linkedClinic, input)).toMatchObject({
      ok: false,
      error: { code: 'invalid_input' },
    });
  });
});
