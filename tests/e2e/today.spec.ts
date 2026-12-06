import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import pg from 'pg';
import { SEEDED_CLINICS, SEEDED_PEOPLE, SEEDED_PROVIDERS } from '@/db/seed/seeded';
import messages from '@/i18n/en.json' with { type: 'json' };
import { addDays, dayInZone } from '@/lib/calendar-day';
import { DOUBLE_CLICK_MS } from '@/ui/double-click-guard';
import { expectNoAxeViolations } from './axe.ts';
import { e2eDatabase } from './e2e-database.ts';
import { APP } from './servers.ts';
import { GREETING } from './today-heading.ts';

// E01-T10 in real browsers, on the production build, as the seeded front desk (the global setup's
// session; no sign-in of its own): Today's head, its list and the drawer a row opens (click, Enter,
// Space), a status change following at once in the row, a double click on a row, a booking from New
// appointment (for today a row, for another day a toast and no row), the list read again on use, the
// keyboard, the accessibility check with a visit of every status. The counts and who sees what are
// the rendered and integration cases'. Today's seeded visits are there on a weekday and not on a
// weekend, and another spec may book on today meanwhile, so this file writes rows of its own, with
// patients of its own (invented names, one set a browser and check), finds them by those names,
// asserts no count of the whole page, and removes its visits. Its visits are written with
// `overlap_ok`, so they never clash with a seeded or another spec's visit of the same provider.

const t = messages.calendar;
const status = messages.appointmentStatus;
const ZONE = 'Europe/Skopje';

let db: pg.Pool;
test.beforeAll(() => {
  db = new pg.Pool({ connectionString: e2eDatabase().migratorUrl, max: 1 });
});
test.afterAll(async () => {
  await db.end();
});

/** The clinic's today, in its zone. */
const today = () => dayInZone(new Date(), ZONE);

interface Person {
  id: string;
  full: string;
  last: string;
}

/** The ids of what a check wrote, to remove. */
const written = new Map<string, string[]>();

function key(testInfo: TestInfo): string {
  return testInfo.testId;
}

/** A patient of this check's own: no other check's rows or lists are touched. */
async function patient(testInfo: TestInfo, first: string): Promise<Person> {
  const last = `Todayova-${testInfo.project.name}-${first}-${testInfo.workerIndex}`;
  const { rows } = await db.query<{ id: string }>(
    `insert into patients (id, clinic_id, first_name, last_name, language)
     values (gen_random_uuid(), $1, $2, $3, 'en') returning id`,
    [SEEDED_CLINICS.harbourStreet, first, last],
  );
  const id = rows[0]?.id;
  if (!id) throw new Error('The patient was not written.');
  return { id, last, full: `${first} ${last}` };
}

/** A visit of the person on a day, from a local time, as the migration role writes it. */
async function visit(
  testInfo: TestInfo,
  person: Person,
  start: string,
  options: { day?: string; status?: string; provider?: string; minutes?: number } = {},
): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    `insert into appointments (id, clinic_id, patient_id, provider_id, title, starts_at, ends_at,
                               status, source, created_by, overlap_ok)
     values (gen_random_uuid(), $1, $2, $3, 'Checkup',
             ($4::date + $5::time) at time zone 'Europe/Skopje',
             (($4::date + $5::time) at time zone 'Europe/Skopje') + make_interval(mins => $6),
             $7, 'staff', $8, true)
     returning id`,
    [
      SEEDED_CLINICS.harbourStreet,
      person.id,
      options.provider ?? SEEDED_PROVIDERS.harbourStreetDentist,
      options.day ?? today(),
      start,
      options.minutes ?? 30,
      options.status ?? 'booked',
      SEEDED_PEOPLE.frontDesk.id,
    ],
  );
  const id = rows[0]?.id;
  if (!id) throw new Error('The visit was not written.');
  written.set(key(testInfo), [...(written.get(key(testInfo)) ?? []), person.last]);
  return id;
}

/** Removes every visit of this check's patients, with their audit rows. */
async function clear(testInfo: TestInfo): Promise<void> {
  const lasts = written.get(key(testInfo)) ?? [];
  written.delete(key(testInfo));
  if (lasts.length === 0) return;
  await db.query(
    `delete from appointments
      where clinic_id = $1 and patient_id in
            (select id from patients where clinic_id = $1 and last_name = any($2))`,
    [SEEDED_CLINICS.harbourStreet, lasts],
  );
}

async function statusOf(id: string): Promise<string | undefined> {
  const { rows } = await db.query<{ status: string }>(
    'select status from appointments where id = $1',
    [id],
  );
  return rows[0]?.status;
}

async function changesOf(id: string): Promise<number> {
  const { rows } = await db.query<{ n: string }>(
    `select count(*) as n from audit_log
      where clinic_id = $1 and action = 'appointment.status_changed' and entity_id = $2`,
    [SEEDED_CLINICS.harbourStreet, id],
  );
  return Number(rows[0]?.n);
}

/** The row of a visit, a button, by the patient's name. */
const row = (page: Page, person: Person) =>
  page.locator('button[data-appointment]').filter({ hasText: person.full });

/** The open drawer, named by the patient. */
const drawer = (page: Page, person: Person) => page.getByRole('dialog', { name: person.full });

const action = (open: Locator, name: string) => open.getByRole('button', { name, exact: true });
const pill = (open: Locator) => open.locator('[data-slot="badge"]');

/** Opens Today once React has hydrated the row and the page has settled: a press before opens nothing. */
async function openToday(page: Page, ...people: Person[]): Promise<void> {
  await page.goto(`${APP}/`);
  await expect(page.getByRole('heading', { level: 1, name: GREETING })).toBeVisible();
  for (const person of people) await hydrated(page, row(page, person));
  await page.waitForLoadState('networkidle');
}

async function hydrated(page: Page, element: Locator): Promise<void> {
  await expect(element).toBeVisible();
  await expect
    .poll(
      () =>
        element.evaluate((node) => Object.keys(node).some((key) => key.startsWith('__reactProps'))),
      { message: 'React has hydrated Today' },
    )
    .toBe(true);
}

/** Past the half second after a drawer opens, in which a pointer press in it is dropped. */
const pressable = (page: Page) => page.waitForTimeout(DOUBLE_CLICK_MS + 100);

test.describe('the head, the list and the drawer', () => {
  test('the greeting, the date and the two buttons; a row has its time, treatment, provider and status', async ({
    page,
  }, testInfo) => {
    try {
      const ana = await patient(testInfo, 'Ana');
      await visit(testInfo, ana, '07:00', { status: 'confirmed' });
      await openToday(page, ana);
      await expect(
        page.getByRole('heading', { level: 2, name: messages.today.title }),
      ).toBeVisible();
      await expect(row(page, ana)).toContainText('07:00');
      await expect(row(page, ana)).toContainText('Checkup');
      await expect(row(page, ana)).toContainText('Dr. Planinska');
      await expect(row(page, ana)).toContainText(status.confirmed);
      await expect(page.getByRole('link', { name: messages.today.openCalendar })).toHaveAttribute(
        'href',
        '/calendar',
      );
      await page.getByRole('link', { name: messages.today.openCalendar }).click();
      await expect(page).toHaveURL(`${APP}/calendar`);
    } finally {
      await clear(testInfo);
    }
  });

  test('a click opens the drawer; a status change shows in the row at once; Close puts the focus back on the row', async ({
    page,
  }, testInfo) => {
    try {
      const mira = await patient(testInfo, 'Mira');
      const id = await visit(testInfo, mira, '07:10');
      await openToday(page, mira);
      await row(page, mira).click();
      const open = drawer(page, mira);
      await expect(open).toBeVisible();
      await expect(pill(open)).toHaveText(status.booked);
      await pressable(page);
      await action(open, 'Confirm').click();
      await expect(pill(open)).toHaveText(status.confirmed);
      await expect(row(page, mira)).toContainText(status.confirmed);
      await expect(open, 'the drawer stays open').toBeVisible();
      expect(await statusOf(id)).toBe('confirmed');
      expect(await changesOf(id)).toBe(1);

      await open.getByRole('button', { name: messages.drawer.close }).click();
      await expect(open).toBeHidden();
      await expect(row(page, mira), 'the focus is back on the row').toBeFocused();
    } finally {
      await clear(testInfo);
    }
  });

  test('Enter and Space open it; Escape closes it and the focus goes back to the row; the accessibility check passes with it open', async ({
    page,
  }, testInfo) => {
    try {
      const sara = await patient(testInfo, 'Sara');
      await visit(testInfo, sara, '07:20');
      await openToday(page, sara);
      for (const key of ['Enter', 'Space']) {
        await row(page, sara).focus();
        await page.keyboard.press(key);
        const open = drawer(page, sara);
        await expect(open, key).toBeVisible();
        await pressable(page);
        if (key === 'Enter') await expectNoAxeViolations(page);
        await page.keyboard.press('Escape');
        await expect(open, key).toBeHidden();
        await expect(row(page, sara), `${key}: the focus is back on the row`).toBeFocused();
      }
    } finally {
      await clear(testInfo);
    }
  });

  test('Tab reaches Open calendar, New appointment and then the rows', async ({
    page,
  }, testInfo) => {
    try {
      const nik = await patient(testInfo, 'Nik');
      await visit(testInfo, nik, '07:30');
      await openToday(page, nik);
      const link = page.getByRole('link', { name: messages.today.openCalendar });
      await link.focus();
      await page.keyboard.press('Tab');
      await expect(page.getByRole('button', { name: t.booking.open, exact: true })).toBeFocused();
      await page.keyboard.press('Tab');
      expect(
        await page.evaluate(() => document.activeElement?.hasAttribute('data-appointment')),
        'the first row follows New appointment',
      ).toBe(true);
    } finally {
      await clear(testInfo);
    }
  });

  test('a double click on a row, 80 and 250 ms between the presses: the drawer is open and nothing is written or changed', async ({
    page,
  }, testInfo) => {
    try {
      const dino = await patient(testInfo, 'Dino');
      const id = await visit(testInfo, dino, '07:40');
      await openToday(page, dino);
      for (const delay of [80, 250]) {
        let writes = 0;
        page.on('request', (request) => {
          if (request.method() === 'POST' && request.headers()['next-action'] !== undefined) {
            writes += 1;
          }
        });
        await row(page, dino).dblclick({ delay });
        await expect(drawer(page, dino), `${delay} ms`).toBeVisible();
        await page.waitForTimeout(600);
        expect(writes, `${delay} ms: no action sent`).toBe(0);
        expect(await statusOf(id)).toBe('booked');
        expect(await changesOf(id)).toBe(0);
        await pressable(page);
        await page.keyboard.press('Escape');
        await expect(drawer(page, dino)).toBeHidden();
        page.removeAllListeners('request');
      }
    } finally {
      await clear(testInfo);
    }
  });

  test('a visit of every status is listed, and the accessibility check passes', async ({
    page,
  }, testInfo) => {
    try {
      const people: Person[] = [];
      let minute = 0;
      for (const [first, state] of [
        ['Bea', 'booked'],
        ['Cora', 'confirmed'],
        ['Dara', 'arrived'],
        ['Eva', 'completed'],
        ['Fani', 'cancelled'],
        ['Gina', 'no_show'],
      ] as const) {
        const person = await patient(testInfo, first);
        await visit(testInfo, person, `06:${String(10 * minute++).padStart(2, '0')}`, {
          status: state,
        });
        people.push(person);
      }
      await openToday(page, ...people);
      await expectNoAxeViolations(page);
    } finally {
      await clear(testInfo);
    }
  });
});

test.describe('Book next visit, and a booking from New appointment', () => {
  test('Book next visit opens the booking drawer on that patient', async ({ page }, testInfo) => {
    try {
      const hana = await patient(testInfo, 'Hana');
      await visit(testInfo, hana, '07:50');
      await openToday(page, hana);
      await row(page, hana).click();
      const open = drawer(page, hana);
      await expect(open).toBeVisible();
      await pressable(page);
      await action(open, messages.calendar.appointment.bookNext).click();
      const booking = page.getByRole('dialog', { name: t.booking.title });
      await expect(booking).toBeVisible();
      await expect(booking.getByRole('combobox', { name: t.booking.patient })).toHaveValue(
        hana.full,
      );
      await expect(open).toBeHidden();
    } finally {
      await clear(testInfo);
    }
  });

  test('a booking for today is a row at once; one for another day is a toast and no row', async ({
    page,
  }, testInfo) => {
    try {
      const iva = await patient(testInfo, 'Iva');
      const jana = await patient(testInfo, 'Jana');
      // They must be found by the drawer's search: a patient of the clinic, never the seed's.
      written.set(key(testInfo), [iva.last, jana.last]);
      const anchor = await patient(testInfo, 'Kata');
      await visit(testInfo, anchor, '07:55');
      await openToday(page, anchor);

      const book = async (person: Person, day: string | null) => {
        await page.getByRole('button', { name: t.booking.open, exact: true }).click();
        const open = page.getByRole('dialog', { name: t.booking.title });
        await expect(open).toBeVisible();
        await pressable(page);
        const field = open.getByRole('combobox', { name: t.booking.patient });
        await field.fill(person.last);
        await open
          .getByRole('listbox', { name: t.booking.suggestions })
          .getByRole('option')
          .filter({ hasText: person.full })
          .click();
        await open.getByRole('button', { name: 'Filling', exact: true }).click();
        if (day !== null) await open.getByLabel(t.booking.day, { exact: true }).fill(day);
        const submit = open.getByRole('button', { name: /^Book( anyway,)? \d\d:\d\d with / });
        await expect(submit).toBeEnabled();
        await submit.click();
        await expect(open).toBeHidden();
      };

      await book(iva, null);
      await expect(row(page, iva), 'booked for today: a row at once').toBeVisible();
      await page.keyboard.press('Escape');

      const tomorrow = addDays(today(), 1);
      await book(jana, tomorrow);
      await expect(
        page
          .getByRole('region', { name: 'Notifications (F8)' })
          .getByText(new RegExp(`^Booked ${jana.full} on `)),
      ).toBeVisible();
      await expect(row(page, jana), 'booked for another day: no row').toHaveCount(0);
    } finally {
      await clear(testInfo);
    }
  });
});

test.describe('a fresh list on use', () => {
  test('a visit booked by someone else shows after the next use 30 seconds after the last read, and not before; one moved to another day leaves the list and closes its drawer', async ({
    page,
  }, testInfo) => {
    try {
      const lena = await patient(testInfo, 'Lena');
      const anchor = await patient(testInfo, 'Mila');
      await visit(testInfo, anchor, '08:05');
      await page.clock.install();
      await page.goto(`${APP}/`);
      await hydrated(page, row(page, anchor));
      await page.waitForLoadState('networkidle');
      await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);

      const id = await visit(testInfo, lena, '08:15');
      const touch = async () => {
        // By tag: an open drawer hides the heading from the accessibility tree.
        const title = page.locator('h1');
        const box = await title.boundingBox();
        if (!box) throw new Error('The title has no box to move the pointer over.');
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.move(box.x + box.width / 2 + 5, box.y + box.height / 2);
        await page.keyboard.press('Shift');
      };

      await page.clock.fastForward(20_000);
      await touch();
      await page.waitForTimeout(500);
      await expect(row(page, lena), 'not before 30 seconds').toHaveCount(0);

      await page.clock.fastForward(11_000);
      await touch();
      await expect(row(page, lena), 'after 31 seconds, at the next use').toBeVisible();
      await page.waitForLoadState('networkidle');

      // No use, no read: moved to tomorrow meanwhile, the row stays until the next use.
      await row(page, lena).click();
      await expect(drawer(page, lena)).toBeVisible();
      await db.query(
        `update appointments
            set starts_at = starts_at + interval '1 day', ends_at = ends_at + interval '1 day'
          where id = $1`,
        [id],
      );
      await page.clock.fastForward(60_000);
      await page.waitForTimeout(500);
      await expect(drawer(page, lena), 'no use, no read').toBeVisible();
      await touch();
      await expect(row(page, lena), 'moved to another day: gone from the list').toHaveCount(0);
      await expect(drawer(page, lena), 'and its drawer closed').toHaveCount(0);
    } finally {
      await clear(testInfo);
    }
  });
});
