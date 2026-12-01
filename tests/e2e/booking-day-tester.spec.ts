import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import pg from 'pg';
import { SEEDED_CLINICS, SEEDED_PEOPLE, SEEDED_PROVIDERS } from '@/db/seed/seeded';
import messages from '@/i18n/en.json' with { type: 'json' };
import { DOUBLE_CLICK_MS } from '@/ui/double-click-guard';
import { e2eDatabase } from './e2e-database.ts';
import { APP, OWNER_SESSION } from './servers.ts';

// E01-T06h, the tester's checks (what the architect and the reviewer asked to be tried), on the
// production build. In the second seeded clinic, as its owner, on a provider, a patient and a treatment
// type of each check's own (written and removed as the migration role, so no other spec's column or
// list changes): Book next visit for a visit whose provider was made inactive meanwhile (the refusal
// shows above Book, nothing is written; read again, the provider is not offered), for a patient
// archived meanwhile (the refusal shows, nothing is written), and for a visit that runs past
// midnight (the booking drawer opens on the day the calendar shows). In the first clinic, as the
// seeded front desk: the Day field in a browser whose zone is behind UTC and one far ahead (the line
// under the title, the toast and the stored start), a Sunday on which the clocks change, a leap day
// and a day the clocks change back. Days of 2044 to 2052 (those odd days, one set a browser) and of 2060
// and 2061 (the rest, each check and browser a stretch of its own), ranges no other spec uses.

const t = messages.calendar.booking;
const app = messages.calendar.appointment;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
const DENTIST = SEEDED_PROVIDERS.harbourStreetDentist;
const SONCOGLED = SEEDED_CLINICS.soncogled;
const SONCOGLED_NAME = 'Забна клиника Сончоглед';

const BROWSERS = ['chromium', 'firefox', 'webkit'];
const CHECKS = ['inactive', 'archived', 'midnight', 'newyork', 'auckland'] as const;
type Check = (typeof CHECKS)[number];

/** Five weeks of the check's and the browser's own, from the first Monday of 2060. */
function daysOf(testInfo: TestInfo, check: Check) {
  const browser = BROWSERS.indexOf(testInfo.project.name);
  if (browser < 0) throw new Error(`No days for the browser ${testInfo.project.name}.`);
  const first = new Date(Date.UTC(2060, 0, 1));
  while (first.getUTCDay() !== 1) first.setUTCDate(first.getUTCDate() + 1);
  const monday = first.getTime() + (CHECKS.indexOf(check) * 3 + browser) * 5 * WEEK_MS;
  const at = (n: number) => new Date(monday + n * DAY_MS).toISOString().slice(0, 10);
  return { main: at(1), next: at(2), saturday: at(5), sunday: at(6), ahead: at(1 + 28) };
}

let db: pg.Pool;
test.beforeAll(() => {
  db = new pg.Pool({ connectionString: e2eDatabase().migratorUrl, max: 1 });
});
test.afterAll(async () => {
  await db.end();
});

const drawer = (page: Page) => page.getByRole('dialog', { name: t.title });
const dayField = (open: Locator) => open.getByLabel(t.day, { exact: true });
const providerField = (open: Locator) => open.getByLabel(t.provider, { exact: true });
const bookButton = (open: Locator) => open.getByRole('button', { name: /^Book (?!anyway)/ });
const toasts = (page: Page) => page.getByRole('region', { name: 'Notifications (F8)' });
const newAppointment = (page: Page) => page.getByRole('button', { name: t.open, exact: true });

function dateText(day: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(day));
}

async function openCalendar(page: Page, day: string): Promise<void> {
  await page.goto(`${APP}/calendar?day=${day}`);
  const button = newAppointment(page);
  await expect
    .poll(
      () =>
        button.evaluate((node) => Object.keys(node).some((key) => key.startsWith('__reactProps'))),
      { message: 'React has hydrated the calendar' },
    )
    .toBe(true);
  await page.waitForLoadState('networkidle');
}

async function openBooking(page: Page): Promise<Locator> {
  await newAppointment(page).click();
  const open = drawer(page);
  await expect(open).toBeVisible();
  await page.waitForTimeout(DOUBLE_CLICK_MS + 100);
  return open;
}

async function pick(open: Locator, typed: string, name: string): Promise<void> {
  await open.getByRole('combobox', { name: t.patient }).fill(typed);
  await open
    .getByRole('listbox', { name: t.suggestions })
    .getByRole('option')
    .filter({ hasText: name })
    .click();
  await expect(open.getByRole('combobox', { name: t.patient })).toHaveValue(name);
}

/** Starts the stored rows of a day of the first clinic: local start, and the length in minutes. */
async function rowsOn(clinic: string, day: string) {
  const { rows } = await db.query<{ starts: string; minutes: number; provider: string }>(
    `select to_char(starts_at at time zone 'Europe/Skopje', 'HH24:MI') as starts,
            (extract(epoch from ends_at - starts_at) / 60)::int as minutes,
            provider_id as provider
       from appointments
      where clinic_id = $1 and (starts_at at time zone 'Europe/Skopje')::date = $2::date
      order by starts_at`,
    [clinic, day],
  );
  return rows;
}

async function clearDays(...days: string[]): Promise<void> {
  await db.query(
    `delete from appointments
      where clinic_id = $1 and (starts_at at time zone 'Europe/Skopje')::date = any($2::date[])`,
    [SEEDED_CLINICS.harbourStreet, days],
  );
}

/** Opens the calendar of the first clinic on `main`, books a treatment on `typed`, returns the drawer. */
async function bookOn(page: Page, main: string, typed: string): Promise<Locator> {
  await openCalendar(page, main);
  const open = await openBooking(page);
  await pick(open, 'Mimoza K', 'Mimoza Kodra');
  await open.getByRole('button', { name: 'Filling', exact: true }).click();
  await dayField(open).fill(typed);
  await bookButton(open).click();
  return open;
}

for (const [zone, check] of [
  ['America/New_York', 'newyork'],
  ['Pacific/Auckland', 'auckland'],
] as const) {
  test.describe(`a browser in ${zone}`, () => {
    test.use({ timezoneId: zone });

    test('the line under the title, the toast and the stored start name the day typed', async ({
      page,
    }, testInfo) => {
      test.setTimeout(120_000);
      const { main, ahead } = daysOf(testInfo, check);
      try {
        await openCalendar(page, main);
        const open = await openBooking(page);
        await pick(open, 'Mimoza K', 'Mimoza Kodra');
        await open.getByRole('button', { name: 'Filling', exact: true }).click();
        await dayField(open).fill(ahead);
        await expect(open).toContainText(dateText(ahead));
        await bookButton(open).click();
        await expect(open).toBeHidden();
        await expect(
          toasts(page).getByText(`Booked Mimoza Kodra on ${dateText(ahead)}, 08:00.`),
        ).toBeVisible();
        expect(await rowsOn(SEEDED_CLINICS.harbourStreet, ahead)).toEqual([
          { starts: '08:00', minutes: 45, provider: DENTIST },
        ]);
        expect(page.url()).toContain(`day=${main}`);
      } finally {
        await clearDays(main, ahead);
      }
    });
  });
}

test.describe('days the clinic’s clock and the calendar treat oddly', () => {
  // One set of days a browser (the browsers run at once, and a visit of the same time would overlap):
  // the last Sundays of March and October, when the clocks go forward and back, and a leap day.
  const ODD: Record<string, string[]> = {
    chromium: ['2044-03-27', '2044-10-30', '2044-02-29'],
    firefox: ['2048-03-29', '2048-10-25', '2048-02-29'],
    webkit: ['2052-03-31', '2052-10-27', '2052-02-29'],
  };

  test('a Sunday the clocks change and a leap day book at the time held, on that day', async ({
    page,
  }, testInfo) => {
    test.setTimeout(150_000);
    const days = ODD[testInfo.project.name] ?? [];
    expect(days).toHaveLength(3);
    try {
      for (const typed of days) {
        const open = await bookOn(page, '2060-06-07', typed);
        await expect(open).toBeHidden();
        await expect(
          toasts(page).getByText(`Booked Mimoza Kodra on ${dateText(typed)}, 08:00.`),
        ).toBeVisible();
        expect(await rowsOn(SEEDED_CLINICS.harbourStreet, typed), typed).toEqual([
          { starts: '08:00', minutes: 45, provider: DENTIST },
        ]);
        await page.keyboard.press('Escape');
        await expect(toasts(page).getByRole('listitem')).toHaveCount(0);
      }
    } finally {
      await clearDays(...days);
    }
  });
});

test.describe('the second clinic, as its owner', () => {
  test.use({ storageState: OWNER_SESSION });

  /** The check's own provider, patient, treatment type and a visit with them. */
  async function own(testInfo: TestInfo, visit: { day: string; from: string; to: string }) {
    const tag = testInfo.project.name;
    const provider = `Next ${tag} Mira Testova`;
    const treatment = `Next ${tag} Filling`;
    const last = `Next${tag}`;
    const remove = async () => {
      await db.query(
        `delete from appointments where clinic_id = $1 and patient_id in
           (select id from patients where clinic_id = $1 and last_name = $2)`,
        [SONCOGLED, last],
      );
      await db.query(`delete from patients where clinic_id = $1 and last_name = $2`, [
        SONCOGLED,
        last,
      ]);
      await db.query(`delete from providers where clinic_id = $1 and name = $2`, [
        SONCOGLED,
        provider,
      ]);
      await db.query(`delete from treatment_types where clinic_id = $1 and name = $2`, [
        SONCOGLED,
        treatment,
      ]);
    };
    await remove();
    const one = async (sql: string, values: unknown[]) => {
      const { rows } = await db.query<{ id: string }>(sql, values);
      if (!rows[0]) throw new Error('Nothing written.');
      return rows[0].id;
    };
    const providerId = await one(
      `insert into providers (id, clinic_id, name, short_name, kind, chair_label, color_hue, sort_order)
       values (gen_random_uuid(), $1, $2, $3, 'dentist', 'Chair 8', 40, 100) returning id`,
      [SONCOGLED, provider, `N-${tag.slice(0, 3)}`],
    );
    const patientId = await one(
      `insert into patients (id, clinic_id, first_name, last_name, language)
       values (gen_random_uuid(), $1, 'Tester', $2, 'en') returning id`,
      [SONCOGLED, last],
    );
    await one(
      `insert into treatment_types (id, clinic_id, name, default_duration_min)
       values (gen_random_uuid(), $1, $2, 45) returning id`,
      [SONCOGLED, treatment],
    );
    const appointmentId = await one(
      `insert into appointments (id, clinic_id, patient_id, provider_id, title, starts_at, ends_at,
                                 status, source, created_by)
       values (gen_random_uuid(), $1, $2, $3, 'Checkup',
               ($4::date + $5::time) at time zone 'Europe/Skopje',
               ($4::date + $6::time) at time zone 'Europe/Skopje', 'booked', 'staff', $7)
       returning id`,
      [
        SONCOGLED,
        patientId,
        providerId,
        visit.day,
        visit.from,
        visit.to,
        SEEDED_PEOPLE.soncogledFrontDesk.id,
      ],
    );
    return {
      name: `Tester ${last}`,
      treatment,
      providerId,
      patientId,
      appointmentId,
      remove,
    };
  }

  async function intoSecondClinic(page: Page): Promise<void> {
    await page.goto(`${APP}/choose-clinic`);
    await page.getByRole('button', { name: SONCOGLED_NAME }).click();
    await expect(page).toHaveURL(`${APP}/`);
  }

  const block = (page: Page, name: string) =>
    page.locator('button[data-appointment]').filter({ hasText: name });

  async function openNext(page: Page, name: string): Promise<Locator> {
    await block(page, name).click();
    const visitDrawer = page.getByRole('dialog', { name });
    await expect(visitDrawer).toBeVisible();
    await page.waitForTimeout(DOUBLE_CLICK_MS + 100);
    return visitDrawer;
  }

  async function bookedFor(patientId: string): Promise<number> {
    const { rows } = await db.query<{ n: string }>(
      `select count(*) as n from appointments where clinic_id = $1 and patient_id = $2`,
      [SONCOGLED, patientId],
    );
    return Number(rows[0]?.n);
  }

  test('a provider made inactive meanwhile: Book is refused above the button and writes nothing; read again, the provider is not offered', async ({
    page,
  }, testInfo) => {
    test.setTimeout(150_000);
    const { main, ahead } = daysOf(testInfo, 'inactive');
    const made = await own(testInfo, { day: main, from: '09:00', to: '09:30' });
    try {
      await intoSecondClinic(page);
      await openCalendar(page, main);
      const visitDrawer = await openNext(page, made.name);

      // Another desk makes the provider inactive; this page has not read it.
      await db.query(`update providers set active = false where id = $1`, [made.providerId]);
      await visitDrawer.getByRole('button', { name: app.bookNext, exact: true }).click();
      const open = drawer(page);
      await expect(open).toBeVisible();
      await expect(providerField(open)).toHaveValue(made.providerId);
      await page.waitForTimeout(DOUBLE_CLICK_MS + 100);
      await open.getByRole('button', { name: made.treatment, exact: true }).click();
      // The day the drawer opened on: it still offers what it offered then, and the server refuses.
      await bookButton(open).click();
      await expect(open.getByText(t.providerNotBookable)).toBeVisible();
      await expect(open).toBeVisible();
      expect(await bookedFor(made.patientId), 'only the visit that was there').toBe(1);

      // A day typed is read: the inactive provider is replaced by the first active one, and it books.
      await dayField(open).fill(ahead);
      await expect(providerField(open)).not.toHaveValue(made.providerId);
      await bookButton(open).click();
      await expect(open).toBeHidden();
      expect(await rowsOn(SONCOGLED, ahead)).toEqual([
        { starts: '08:00', minutes: 45, provider: SEEDED_PROVIDERS.soncogledDentist },
      ]);

      // Read again, the provider is inactive for this page too: another is chosen at once.
      await openCalendar(page, main);
      const again = await openNext(page, made.name);
      await again.getByRole('button', { name: app.bookNext, exact: true }).click();
      const second = drawer(page);
      await expect(second).toBeVisible();
      await expect(providerField(second)).not.toHaveValue(made.providerId);
      await expect(providerField(second)).not.toHaveValue('');
    } finally {
      await made.remove();
    }
  });

  test('a patient archived meanwhile: Book is refused above the button and writes nothing', async ({
    page,
  }, testInfo) => {
    test.setTimeout(150_000);
    const { main, ahead } = daysOf(testInfo, 'archived');
    const made = await own(testInfo, { day: main, from: '09:00', to: '09:30' });
    try {
      await intoSecondClinic(page);
      await openCalendar(page, main);
      const visitDrawer = await openNext(page, made.name);
      await db.query(`update patients set status = 'archived' where id = $1`, [made.patientId]);
      await visitDrawer.getByRole('button', { name: app.bookNext, exact: true }).click();
      const open = drawer(page);
      await expect(open).toBeVisible();
      await page.waitForTimeout(DOUBLE_CLICK_MS + 100);
      await open.getByRole('button', { name: made.treatment, exact: true }).click();
      await dayField(open).fill(ahead);
      await bookButton(open).click();
      await expect(open.getByText(t.patientNotBookable)).toBeVisible();
      await expect(open).toBeVisible();
      expect(await bookedFor(made.patientId), 'only the visit that was there').toBe(1);
    } finally {
      await made.remove();
    }
  });

  test('a visit that runs past midnight: the booking drawer opens on the day the calendar shows', async ({
    page,
  }, testInfo) => {
    test.setTimeout(150_000);
    const { main, next, ahead } = daysOf(testInfo, 'midnight');
    // 23:30 to 00:30 the next day: written as two local times a day apart.
    const made = await own(testInfo, { day: main, from: '23:30', to: '23:59' });
    try {
      await db.query(
        `update appointments set ends_at = ((($2::date + 1) + time '00:30') at time zone 'Europe/Skopje')
          where id = $1`,
        [made.appointmentId, main],
      );
      await intoSecondClinic(page);
      for (const [shown, label] of [
        [main, 'the first day'],
        [next, 'the day after, from 00:00'],
      ] as const) {
        await openCalendar(page, shown);
        const visitDrawer = await openNext(page, made.name);
        await visitDrawer.getByRole('button', { name: app.bookNext, exact: true }).click();
        const open = drawer(page);
        await expect(open).toBeVisible();
        await expect(dayField(open), label).toHaveValue(shown);
        await expect(open).toContainText(dateText(shown));
        await expect(providerField(open)).toHaveValue(made.providerId);
        await page.keyboard.press('Escape');
        await expect(open).toBeHidden();
      }
      // And it books weeks ahead from the second day.
      await openCalendar(page, next);
      const visitDrawer = await openNext(page, made.name);
      await visitDrawer.getByRole('button', { name: app.bookNext, exact: true }).click();
      const open = drawer(page);
      await expect(open).toBeVisible();
      await page.waitForTimeout(DOUBLE_CLICK_MS + 100);
      await open.getByRole('button', { name: made.treatment, exact: true }).click();
      await dayField(open).fill(ahead);
      await bookButton(open).click();
      await expect(open).toBeHidden();
      expect(await rowsOn(SONCOGLED, ahead)).toHaveLength(1);
    } finally {
      await made.remove();
    }
  });
});
