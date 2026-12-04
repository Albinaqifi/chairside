import {
  expect,
  test,
  type Locator,
  type Page,
  type Request,
  type TestInfo,
} from '@playwright/test';
import pg from 'pg';
import { SEEDED_CLINICS, SEEDED_PEOPLE, SEEDED_PROVIDERS } from '@/db/seed/seeded';
import messages from '@/i18n/en.json' with { type: 'json' };
import { addDays, dayInZone, isoWeekday, weekStart } from '@/lib/calendar-day';
import { DOUBLE_CLICK_MS } from '@/ui/double-click-guard';
import { e2eDatabase } from './e2e-database.ts';
import { APP } from './servers.ts';

// E01-T07b in real browsers, on the production build, as the seeded front desk (the global setup's
// session; no sign-in of its own): the week's headers, lanes and counts; the filter shared with the
// day view; the week navigation and Day | Week; a day header and a visit opening the day; the
// keyboard. E01-T07c: a visit's day opens with its drawer, once per arrival, and a double click on a
// week visit changes nothing.
// Every week is in 2056 or later, which no other check uses, one
// per check and browser; the visits are written as the migration role, for patients of this file's
// own, and removed. Names are invented; the assertions on the database name ids only.

const t = messages.calendar;
const w = messages.calendar.week;

const CHECKS = [
  'counts',
  'filter',
  'booking',
  'open',
  'keys',
  'drawer',
  'unknown',
  'closed',
  'twice',
  'foreign',
  'again',
  'left',
] as const;
type Check = (typeof CHECKS)[number];
const BROWSERS = ['chromium', 'firefox', 'webkit'];

/** The first of the weeks this file writes on, a Monday; 2056 has no other check's rows. */
const FIRST_WEEK = '2056-03-06';

/** The Monday of the week this browser's check works on. */
function weekOf(testInfo: TestInfo, check: Check): string {
  const browser = BROWSERS.indexOf(testInfo.project.name);
  if (browser < 0) throw new Error(`No weeks for the browser ${testInfo.project.name}.`);
  return addDays(FIRST_WEEK, 7 * (browser * CHECKS.length + CHECKS.indexOf(check)));
}

const DENTIST = SEEDED_PROVIDERS.harbourStreetDentist;
const SECOND = SEEDED_PROVIDERS.harbourStreetSecondDentist;
const HYGIENIST = SEEDED_PROVIDERS.harbourStreetHygienist;

let db: pg.Pool;
test.beforeAll(() => {
  db = new pg.Pool({ connectionString: e2eDatabase().migratorUrl, max: 1 });
});
test.afterAll(async () => {
  await db.end();
});

interface Person {
  id: string;
  first: string;
  last: string;
  full: string;
}

/** A patient of this check's own, so no other check's rows or lists are touched. */
async function patient(testInfo: TestInfo, check: Check, first: string): Promise<Person> {
  const last = `Weekova-${testInfo.project.name}-${check}-${first}`;
  const { rows } = await db.query<{ id: string }>(
    `insert into patients (id, clinic_id, first_name, last_name, language)
     values (gen_random_uuid(), $1, $2, $3, 'en') returning id`,
    [SEEDED_CLINICS.harbourStreet, first, last],
  );
  const id = rows[0]?.id;
  if (!id) throw new Error('The patient was not written.');
  return { id, first, last, full: `${first} ${last}` };
}

/** A visit at a local time of the seeded clinic's zone. */
async function visit(
  person: Person,
  day: string,
  start: string,
  provider: string = DENTIST,
  status = 'booked',
  minutes = 30,
): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    `insert into appointments (id, clinic_id, patient_id, provider_id, title, starts_at, ends_at,
                               status, source, created_by)
     values (gen_random_uuid(), $1, $2, $3, 'Checkup',
             ($4::date + $5::time) at time zone 'Europe/Skopje',
             (($4::date + $5::time) at time zone 'Europe/Skopje') + make_interval(mins => $6),
             $7, 'staff', $8)
     returning id`,
    [
      SEEDED_CLINICS.harbourStreet,
      person.id,
      provider,
      day,
      start,
      minutes,
      status,
      SEEDED_PEOPLE.frontDesk.id,
    ],
  );
  const id = rows[0]?.id;
  if (!id) throw new Error('The visit was not written.');
  return id;
}

/** Removes the patients of a check, their visits and the week's closed date. */
async function clear(week: string, ...people: Person[]): Promise<void> {
  const ids = people.map((person) => person.id);
  await db.query('delete from appointments where patient_id = any($1)', [ids]);
  await db.query('delete from patients where id = any($1)', [ids]);
  await db.query(
    `delete from closed_days where clinic_id = $1 and date between $2::date and $2::date + 6`,
    [SEEDED_CLINICS.harbourStreet, week],
  );
}

const weekAddress = (day: string) => `${APP}/calendar?view=week&day=${day}`;

const toggle = (page: Page, name: string) =>
  page.getByRole('navigation', { name: t.view.label }).getByRole('link', { name, exact: true });

const weekLink = (page: Page, name: string) =>
  page.getByRole('navigation', { name: w.navigation }).getByRole('link', { name, exact: true });

const chips = (page: Page) =>
  page.getByRole('group', { name: t.providerFilter }).getByRole('button');
const chip = (page: Page, name: string) =>
  page.getByRole('group', { name: t.providerFilter }).getByRole('button', { name, exact: true });

/** The week's day headers, each a link to its day (Day | Week links to a day too, so by their row). */
const headers = (page: Page) => page.locator('[data-week-headers] a');
const header = (page: Page, day: string) =>
  page.locator(`[data-week-headers] a[href="/calendar?day=${day}"]`);

/** A provider's lane on a day of the week. */
const lane = (page: Page, day: string, provider: string) =>
  page.locator(`[data-day="${day}"] ul[data-lane="${provider}"]`);

/** A visit's link in the week. */
const weekVisit = (page: Page, id: string) => page.locator(`li[data-visit="${id}"] a`);

/** Waits until React has hydrated the element and the page has settled. */
async function hydrated(page: Page, element: Locator): Promise<void> {
  await expect
    .poll(
      () =>
        element.evaluate((node) => Object.keys(node).some((key) => key.startsWith('__reactProps'))),
      { message: 'React has hydrated the calendar' },
    )
    .toBe(true);
  await page.waitForLoadState('networkidle');
}

async function openWeek(page: Page, day: string): Promise<void> {
  await page.goto(weekAddress(day));
  await hydrated(page, toggle(page, t.view.day));
}

/** Every error the page throws or writes to its console from now on. */
function errorsOf(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

/**
 * Follows the page's requests from now on; the function it returns waits until none has been on its
 * way for half a second. A case that collects errors waits so before a `goto` or a reload leaves a
 * day: the day prefetches its links after it has rendered, and WebKit reports a prefetch cut off
 * there as an error. `networkidle` does not wait for them once the page has reached it.
 */
function requestsOf(page: Page): () => Promise<void> {
  const underWay = new Set<Request>();
  let changed = 0;
  const note = () => (changed = Date.now());
  page.on('request', (request) => {
    underWay.add(request);
    note();
  });
  const ended = (request: Request) => {
    underWay.delete(request);
    note();
  };
  page.on('requestfinished', ended);
  page.on('requestfailed', ended);
  return async () => {
    note();
    await expect
      .poll(() => underWay.size === 0 && Date.now() - changed >= 500, {
        message: 'no request is on its way',
        timeout: 15_000,
      })
      .toBe(true);
  };
}

/** The address a visit pressed in the week opens: its day, and the visit (E01-T07c). */
const visitAddress = (day: string, id: string) => `${APP}/calendar?day=${day}&open=${id}`;

/** The appointment drawer, named by the patient. */
const drawerOf = (page: Page, person: Person) => page.getByRole('dialog', { name: person.full });

/** Whether the focus is inside the element. */
const holdsFocus = (element: Locator) =>
  element.evaluate((node) => node.contains(document.activeElement));

/** The drawer's half second, before a pointer's first press in it (E01-T05c). */
async function pressable(page: Page): Promise<void> {
  await page.waitForTimeout(DOUBLE_CLICK_MS + 100);
}

test.describe('the week (acceptance 1)', () => {
  test("Monday to Friday, the headers' counts as each day's own, each visit in its lane at its time, a closed day, an empty week, today", async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    const monday = weekOf(testInfo, 'counts');
    const [wednesday, thursday, saturday] = [2, 3, 5].map((n) => addDays(monday, n)) as [
      string,
      string,
      string,
    ];
    const ana = await patient(testInfo, 'counts', 'Ana');
    const bojan = await patient(testInfo, 'counts', 'Bojan');
    try {
      const booked = await visit(ana, monday, '09:00');
      const noShow = await visit(bojan, monday, '10:00', SECOND, 'no_show');
      await visit(bojan, monday, '11:00', DENTIST, 'cancelled');
      await visit(ana, wednesday, '14:00', SECOND);
      await db.query(
        `insert into closed_days (id, clinic_id, date, label)
         values (gen_random_uuid(), $1, $2, 'Staff training')`,
        [SEEDED_CLINICS.harbourStreet, thursday],
      );

      await openWeek(page, monday);
      await expect(headers(page)).toHaveCount(5);
      await expect(header(page, monday)).toContainText('3 appointments · 1 no-show');
      await expect(header(page, addDays(monday, 1))).toContainText('0 appointments');
      await expect(header(page, wednesday)).toContainText('1 appointment');
      await expect(header(page, wednesday)).not.toContainText('no-show');
      await expect(header(page, thursday)).toContainText('Closed: Staff training');
      await expect(page.getByText('4 appointments · 3 chairs', { exact: true })).toBeVisible();

      // Each visit in its provider's lane, at its time: 0.95 px a minute from the axis's 08:00.
      await expect(lane(page, monday, DENTIST).locator('li')).toHaveCount(2);
      await expect(lane(page, monday, SECOND).locator('li')).toHaveCount(1);
      await expect(lane(page, monday, HYGIENIST).locator('li')).toHaveCount(0);
      await expect(lane(page, wednesday, SECOND).locator('li')).toHaveCount(1);
      const top = async (id: string) => {
        const item = page.locator(`li[data-visit="${id}"]`);
        const column = page.locator(`[data-day="${monday}"]`);
        const [at, from] = [await item.boundingBox(), await column.boundingBox()];
        return Math.round((at?.y ?? NaN) - (from?.y ?? NaN));
      };
      expect(await top(booked)).toBe(58);
      expect(await top(noShow)).toBe(115);
      await expect(weekVisit(page, noShow)).toHaveText(bojan.last);
      await expect(weekVisit(page, noShow).locator('span')).toHaveCSS(
        'text-decoration-line',
        'line-through',
      );
      // The closed day's column is shaded whole.
      const shaded = page.locator(`[data-day="${thursday}"] [data-shaded]`);
      await expect(shaded).toHaveCount(1);
      expect((await shaded.boundingBox())?.height).toBe(
        (await page.locator(`[data-day="${thursday}"]`).boundingBox())?.height,
      );

      // Each header's count is the count of that day's own view.
      for (const [day, count] of [
        [monday, 3],
        [wednesday, 1],
        [thursday, 0],
      ] as const) {
        await page.goto(`${APP}/calendar?day=${day}`);
        await expect(
          page.getByText(`${count} appointment${count === 1 ? '' : 's'} · 3 chairs`),
        ).toBeVisible();
      }

      // A Saturday only with a visit (the clinic has no Saturday hours).
      await visit(ana, saturday, '09:00');
      await openWeek(page, monday);
      await expect(headers(page)).toHaveCount(6);
      await expect(header(page, saturday)).toContainText('1 appointment');
      await expect(header(page, saturday)).toContainText('Closed');

      // A week with nothing in it: its days, with 0.
      await openWeek(page, '2056-12-25');
      await expect(headers(page)).toHaveCount(5);
      await expect(headers(page).filter({ hasText: '0 appointments' })).toHaveCount(5);

      // This week, with no day: today's header is marked, on a day the week shows.
      await page.goto(`${APP}/calendar?view=week`);
      const today = dayInZone(new Date(), 'Europe/Skopje');
      await expect(headers(page).first()).toHaveAttribute(
        'href',
        `/calendar?day=${weekStart(today)}`,
      );
      if (isoWeekday(today) <= 5) {
        await expect(page.locator('a[aria-current="date"]')).toHaveAttribute(
          'href',
          `/calendar?day=${today}`,
        );
      }
    } finally {
      await clear(monday, ana, bojan);
    }
  });
});

test.describe('the filter over Day and Week (acceptance 2)', () => {
  test('a chip off in Day is a lane missing in Week, in no count; on again in Week it is back in Day', async ({
    page,
  }, testInfo) => {
    const monday = weekOf(testInfo, 'filter');
    const ana = await patient(testInfo, 'filter', 'Ana');
    try {
      await visit(ana, monday, '09:00');
      await visit(ana, monday, '10:00', SECOND);
      await page.goto(`${APP}/calendar?day=${monday}`);
      await hydrated(page, chips(page).first());
      await chip(page, 'Dr. Kodra').click();
      await expect(page.getByText('1 appointment · 2 chairs', { exact: true })).toBeVisible();

      await toggle(page, t.view.week).click();
      await expect(page).toHaveURL(weekAddress(monday));
      await expect(chip(page, 'Dr. Kodra')).toHaveAttribute('aria-pressed', 'false');
      await expect(chip(page, 'Dr. Planinska')).toHaveAttribute('aria-pressed', 'true');
      await expect(lane(page, monday, DENTIST).locator('li')).toHaveCount(1);
      await expect(lane(page, monday, SECOND)).toHaveCount(0);
      await expect(header(page, monday)).toContainText('1 appointment');
      await expect(page.getByText('1 appointment · 2 chairs', { exact: true })).toBeVisible();

      await chip(page, 'Dr. Kodra').click();
      await expect(lane(page, monday, SECOND).locator('li')).toHaveCount(1);
      await expect(header(page, monday)).toContainText('2 appointments');

      await toggle(page, t.view.day).click();
      await expect(page).toHaveURL(`${APP}/calendar?day=${monday}`);
      await expect(chip(page, 'Dr. Kodra')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByText('2 appointments · 3 chairs', { exact: true })).toBeVisible();
      await page.waitForLoadState('networkidle');
    } finally {
      await clear(monday, ana);
    }
  });
});

test.describe('the week navigation (acceptance 3)', () => {
  test("any day shows its Monday's week; Previous, This week, Next; across a year's end; Day and Week keep the day", async ({
    page,
  }) => {
    // Thursday 3 January 2058: the week of Monday 31 December 2057.
    await openWeek(page, '2058-01-03');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'December 31, 2057 – January 4, 2058',
    );
    await expect(headers(page).first()).toHaveAttribute('href', '/calendar?day=2057-12-31');
    await expect(toggle(page, t.view.week)).toHaveAttribute('aria-current', 'page');

    await toggle(page, t.view.day).click();
    await expect(page).toHaveURL(`${APP}/calendar?day=2058-01-03`);
    await expect(toggle(page, t.view.day)).toHaveAttribute('aria-current', 'page');
    await toggle(page, t.view.week).click();
    await expect(page).toHaveURL(weekAddress('2058-01-03'));

    await weekLink(page, w.next).click();
    await expect(page).toHaveURL(weekAddress('2058-01-07'));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'January 7 – January 11, 2058',
    );
    await weekLink(page, w.previous).click();
    await expect(page).toHaveURL(weekAddress('2057-12-31'));
    await weekLink(page, w.previous).click();
    await expect(page).toHaveURL(weekAddress('2057-12-24'));

    await weekLink(page, w.thisWeek).click();
    await expect(page).toHaveURL(`${APP}/calendar?view=week`);
    const monday = weekStart(dayInZone(new Date(), 'Europe/Skopje'));
    await expect(headers(page).first()).toHaveAttribute('href', `/calendar?day=${monday}`);
    await toggle(page, t.view.day).click();
    await expect(page).toHaveURL(`${APP}/calendar`);
    await page.waitForLoadState('networkidle');
  });

  test("the calendar's first and last week have no link past them", async ({ page }) => {
    await page.goto(weekAddress('0001-01-03'));
    await expect(weekLink(page, w.next)).toBeVisible();
    await expect(weekLink(page, w.previous)).toHaveCount(0);
    await page.goto(weekAddress('9999-12-31'));
    await expect(weekLink(page, w.previous)).toBeVisible();
    await expect(weekLink(page, w.next)).toHaveCount(0);
    await expect(headers(page).last()).toHaveAttribute('href', '/calendar?day=9999-12-31');
    await page.waitForLoadState('networkidle');
  });

  test('a visit booked in Day shows in Week on the toggle', async ({ page }, testInfo) => {
    const monday = weekOf(testInfo, 'booking');
    const ana = await patient(testInfo, 'booking', 'Ana');
    try {
      // The week is seen first, so a week the router kept would show without the visit.
      await openWeek(page, monday);
      await expect(header(page, monday)).toContainText('0 appointments');
      await toggle(page, t.view.day).click();
      await expect(page).toHaveURL(`${APP}/calendar?day=${monday}`);

      await page.getByRole('button', { name: t.booking.open, exact: true }).click();
      const open = page.getByRole('dialog', { name: t.booking.title });
      await expect(open).toBeVisible();
      await pressable(page);
      await open.getByRole('combobox', { name: t.booking.patient }).fill(ana.last);
      await open.getByRole('option').filter({ hasText: ana.full }).first().click();
      await open.getByRole('button', { name: 'Checkup', exact: true }).click();
      await open.getByRole('button', { name: 'Book 08:00 with Dr. Planinska' }).click();
      await expect(open).toBeHidden();
      await expect(page.locator('li[data-status]')).toHaveCount(1);

      await toggle(page, t.view.week).click();
      await expect(page).toHaveURL(weekAddress(monday));
      await expect(header(page, monday)).toContainText('1 appointment');
      await expect(lane(page, monday, DENTIST).locator('li')).toHaveText(ana.last);
      await page.waitForLoadState('networkidle');
    } finally {
      await clear(monday, ana);
    }
  });
});

test.describe('a day and a visit open the day (acceptance 4)', () => {
  test('a header and a visit open that day; a visit gone by then opens it with no error', async ({
    page,
  }, testInfo) => {
    const monday = weekOf(testInfo, 'open');
    const tuesday = addDays(monday, 1);
    const ana = await patient(testInfo, 'open', 'Ana');
    const bojan = await patient(testInfo, 'open', 'Bojan');
    try {
      const first = await visit(ana, tuesday, '09:00');
      const gone = await visit(bojan, tuesday, '11:00', SECOND);
      const errors = errorsOf(page);

      await openWeek(page, monday);
      await header(page, tuesday).click();
      await expect(page).toHaveURL(`${APP}/calendar?day=${tuesday}`);
      await expect(page.locator('li[data-status]')).toHaveCount(2);

      await toggle(page, t.view.week).click();
      await expect(page).toHaveURL(weekAddress(tuesday));
      await weekVisit(page, first).click();
      await expect(page).toHaveURL(visitAddress(tuesday, first));
      await expect(page.locator(`button[data-appointment="${first}"]`)).toBeVisible();
      await expect(drawerOf(page, ana)).toBeVisible();

      // A visit that has gone since the week was read: its day, without it, nothing said.
      await openWeek(page, monday);
      await expect(weekVisit(page, gone)).toBeVisible();
      await db.query('delete from appointments where id = $1', [gone]);
      await weekVisit(page, gone).click();
      await expect(page).toHaveURL(visitAddress(tuesday, gone));
      await expect(page.locator('li[data-status]')).toHaveCount(1);
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await page.waitForLoadState('networkidle');
      expect(errors).toEqual([]);
    } finally {
      await clear(monday, ana, bojan);
    }
  });
});

test.describe('the week by keyboard (acceptance 6)', () => {
  test("Tab reaches the week links, the chips, Day | Week, the headers and the visits in the page's order; Enter on a visit opens its day", async ({
    page,
    browserName,
  }, testInfo) => {
    const monday = weekOf(testInfo, 'keys');
    const ana = await patient(testInfo, 'keys', 'Ana');
    const bojan = await patient(testInfo, 'keys', 'Bojan');
    try {
      const first = await visit(ana, monday, '09:00');
      const second = await visit(bojan, addDays(monday, 2), '11:00', SECOND, 'no_show');
      await openWeek(page, monday);
      await expect(weekVisit(page, first)).toHaveAccessibleName(
        `09:00, ${ana.full}, Checkup, Booked`,
      );
      await expect(weekVisit(page, second)).toHaveAccessibleName(
        `11:00, ${bojan.full}, Checkup, No-show`,
      );

      const filter = [chips(page).nth(0), chips(page).nth(1), chips(page).nth(2)];
      const links = {
        before: [weekLink(page, w.previous), weekLink(page, w.thisWeek), weekLink(page, w.next)],
        after: [
          toggle(page, t.view.day),
          toggle(page, t.view.week),
          ...[0, 1, 2, 3, 4].map((n) => header(page, addDays(monday, n))),
          weekVisit(page, first),
          weekVisit(page, second),
        ],
      };
      // WebKit's Tab skips links, as Safari's does by default (j1.spec.ts): there the chips, the only
      // buttons, are walked; Chromium and Firefox walk the whole page.
      const expected =
        browserName === 'webkit' ? filter : [...links.before, ...filter, ...links.after];
      await hydrated(page, filter[0]!);
      await expected[0]!.focus();
      for (const [index, target] of expected.entries()) {
        if (index > 0) await page.keyboard.press('Tab');
        await expect(target, `stop ${index + 1}`).toBeFocused();
      }

      // Back to the first visit, and into it with Enter.
      await weekVisit(page, first).focus();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(visitAddress(monday, first));
      await expect(page.locator(`button[data-appointment="${first}"]`)).toBeVisible();
      await expect(drawerOf(page, ana)).toBeVisible();
      await page.waitForLoadState('networkidle');
    } finally {
      await clear(monday, ana, bojan);
    }
  });
});

test.describe("a visit in the week opens its day with the visit's drawer (E01-T07c)", () => {
  test('a click, and Enter: the drawer with the visit and the focus in it; again on a reload and Back from the profile; Escape leaves the focus on the block', async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    const monday = weekOf(testInfo, 'drawer');
    const tuesday = addDays(monday, 1);
    const ana = await patient(testInfo, 'drawer', 'Ana');
    try {
      const id = await visit(ana, tuesday, '09:00');
      const errors = errorsOf(page);
      const settled = requestsOf(page);
      const drawer = drawerOf(page, ana);
      const shows = async () => {
        await expect(page).toHaveURL(visitAddress(tuesday, id));
        await expect(drawer).toBeVisible();
        await expect(drawer).toContainText('09:00–09:30');
        await expect(drawer.locator('[data-slot="badge"]')).toHaveText(
          messages.appointmentStatus.booked,
        );
        await expect.poll(() => holdsFocus(drawer), { message: 'the focus is inside' }).toBe(true);
      };

      await openWeek(page, monday);
      await weekVisit(page, id).click();
      await shows();

      // A load of the address itself: the server renders the page, the browser opens the drawer.
      await settled();
      await page.reload();
      await shows();
      await page.waitForLoadState('networkidle');

      await pressable(page);
      await drawer.getByRole('link', { name: t.appointment.profile }).click();
      await expect(page).toHaveURL(/\/patients\/[0-9a-f-]{36}$/);
      await page.waitForLoadState('networkidle');
      await page.goBack();
      await shows();

      await settled();
      await openWeek(page, monday);
      await weekVisit(page, id).focus();
      await page.keyboard.press('Enter');
      await shows();
      await page.keyboard.press('Escape');
      await expect(drawer).toBeHidden();
      await expect(page.locator(`button[data-appointment="${id}"]`)).toBeFocused();
      await page.waitForLoadState('networkidle');
      expect(errors).toEqual([]);
    } finally {
      await clear(monday, ana);
    }
  });

  test("an unknown, malformed or upper-case `open`, and another day's visit: the day, no drawer, no error", async ({
    page,
  }, testInfo) => {
    const monday = weekOf(testInfo, 'unknown');
    const ana = await patient(testInfo, 'unknown', 'Ana');
    try {
      const id = await visit(ana, monday, '09:00');
      const elsewhere = await visit(ana, addDays(monday, 1), '09:00');
      const errors = errorsOf(page);
      const settled = requestsOf(page);
      for (const open of [
        '01970000-0000-7000-8000-00000000dead',
        'not-a-visit',
        id.toUpperCase(),
        elsewhere,
        `${id}&open=${id}`,
      ]) {
        await page.goto(visitAddress(monday, open));
        const block = page.locator(`button[data-appointment="${id}"]`);
        await hydrated(page, block);
        await expect(page.getByRole('dialog'), open).toHaveCount(0);
        await settled();
      }
      expect(errors).toEqual([]);
    } finally {
      await clear(monday, ana);
    }
  });

  test('closed, it stays closed through a status change before, one on another visit and a booking; Back to its address opens it again', async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    const monday = weekOf(testInfo, 'closed');
    const ana = await patient(testInfo, 'closed', 'Ana');
    const bojan = await patient(testInfo, 'closed', 'Bojan');
    try {
      const first = await visit(ana, monday, '09:00');
      const second = await visit(bojan, monday, '11:00', SECOND);
      const confirm = t.appointment.actions.confirm.label;
      // Close, not Escape: after a change the first Escape goes to the toast.
      const close = (drawer: Locator) =>
        drawer.getByRole('button', { name: messages.drawer.close, exact: true });
      const confirmIn = async (drawer: Locator) => {
        await pressable(page);
        await drawer.getByRole('button', { name: confirm, exact: true }).click();
        await expect(drawer.locator('[data-slot="badge"]')).toHaveText(
          messages.appointmentStatus.confirmed,
        );
        await page.waitForLoadState('networkidle');
      };

      await openWeek(page, monday);
      await weekVisit(page, first).click();
      const drawer = drawerOf(page, ana);
      await expect(drawer).toBeVisible();
      await confirmIn(drawer);
      await close(drawer).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);

      // A status change on another visit renders the page again with the same address.
      await page.locator(`button[data-appointment="${second}"]`).click();
      const other = drawerOf(page, bojan);
      await expect(other).toBeVisible();
      await confirmIn(other);
      await expect(other, "the other visit's drawer stays").toBeVisible();
      await expect(drawer).toHaveCount(0);
      await close(other).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);

      // So does a booking.
      await page.getByRole('button', { name: t.booking.open, exact: true }).click();
      const booking = page.getByRole('dialog', { name: t.booking.title });
      await expect(booking).toBeVisible();
      await pressable(page);
      await booking.getByRole('combobox', { name: t.booking.patient }).fill(ana.last);
      await booking.getByRole('option').filter({ hasText: ana.full }).first().click();
      await booking.getByRole('button', { name: 'Checkup', exact: true }).click();
      await booking.getByRole('button', { name: 'Book 08:00 with Dr. Planinska' }).click();
      await expect(booking).toBeHidden();
      await expect(page.locator('li[data-status]')).toHaveCount(3);
      await page.waitForLoadState('networkidle');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page).toHaveURL(visitAddress(monday, first));

      // Another navigation drops it; Back to the address that names it opens it again.
      await page.getByRole('link', { name: t.nextDay, exact: true }).click();
      await expect(page).toHaveURL(`${APP}/calendar?day=${addDays(monday, 1)}`);
      await page.waitForLoadState('networkidle');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await page.goBack();
      await expect(page).toHaveURL(visitAddress(monday, first));
      await expect(drawer).toBeVisible();
      await page.waitForLoadState('networkidle');
    } finally {
      await clear(monday, ana, bojan);
    }
  });
});

test.describe('a double click on a week visit (E01-T07c)', () => {
  // At 1280 px the drawer covers the week's right part, Friday; Monday lies under its overlay.
  test.use({ viewport: { width: 1280, height: 800 } });

  test('80 and 250 ms apart, and a second press as the drawer arrives: the day with the drawer, nothing written', async ({
    page,
  }, testInfo) => {
    test.setTimeout(150_000);
    const monday = weekOf(testInfo, 'twice');
    const friday = addDays(monday, 4);
    const ana = await patient(testInfo, 'twice', 'Ana');
    const bojan = await patient(testInfo, 'twice', 'Bojan');
    try {
      const underOverlay = await visit(ana, monday, '09:00');
      // All day, in the week's last lane: whatever the drawer opens over it is under the pointer.
      const underDrawer = await visit(bojan, friday, '08:00', HYGIENIST, 'booked', 600);
      const written = async () => {
        const { rows } = await db.query(
          `select id, patient_id, provider_id, status, starts_at, ends_at, updated_at
             from appointments
            where clinic_id = $1
              and (starts_at at time zone 'Europe/Skopje')::date between $2::date and $2::date + 6
            order by id`,
          [SEEDED_CLINICS.harbourStreet, monday],
        );
        return rows;
      };
      const before = await written();
      expect(before).toHaveLength(2);

      for (const [id, person, day, where] of [
        [underOverlay, ana, monday, 'overlay'],
        [underDrawer, bojan, friday, 'drawer'],
      ] as const) {
        // Where the drawer opens its controls, measured on the address the visit leads to.
        await page.goto(visitAddress(day, id));
        const drawer = drawerOf(page, person);
        await expect(drawer).toBeVisible();
        await page.waitForLoadState('networkidle');
        const panel = await drawer.boundingBox();
        const controls = await drawer.locator('button, select, input').all();
        const boxes = [];
        for (const control of controls) boxes.push(await control.boundingBox());

        await openWeek(page, monday);
        const link = await weekVisit(page, id).boundingBox();
        if (!panel || !link) throw new Error('The drawer or the visit has no box.');
        let at = { x: link.x + link.width / 2, y: link.y + link.height / 2 };
        if (where === 'overlay') {
          expect(at.x, 'the visit lies left of the drawer').toBeLessThan(panel.x);
        } else {
          // A point of the visit with a control of the drawer over it.
          const over = boxes.flatMap((box) => {
            if (!box) return [];
            const left = Math.max(box.x, link.x);
            const right = Math.min(box.x + box.width, link.x + link.width);
            const top = Math.max(box.y, link.y);
            const bottom = Math.min(box.y + box.height, link.y + link.height, 800);
            return right - left > 4 && bottom - top > 4
              ? [{ x: (left + right) / 2, y: (top + bottom) / 2 }]
              : [];
          });
          if (!over[0]) throw new Error('No control of the drawer lies over the visit.');
          at = over[0];
        }

        for (const gap of [80, 250, 'as the drawer arrives'] as const) {
          await openWeek(page, monday);
          await page.mouse.click(at.x, at.y);
          if (typeof gap === 'number') await page.waitForTimeout(gap);
          // The guard's half second starts when the drawer takes the focus. Looked for every frame:
          // `expect` looks as seldom as every 500 ms, so it would press at the guard's end or past it.
          else {
            await page.waitForFunction(
              () =>
                document
                  .querySelector('[data-slot="sheet-content"]')
                  ?.contains(document.activeElement) === true,
            );
          }
          await page.mouse.click(at.x, at.y);
          await expect(page, `${where}, ${gap}`).toHaveURL(visitAddress(day, id));
          await expect(drawer, `${where}, ${gap}: the drawer is open`).toBeVisible();
          await page.waitForTimeout(700);
          await page.waitForLoadState('networkidle');
          await expect(drawer, `${where}, ${gap}: and stays`).toBeVisible();
          await expect(page.getByRole('dialog'), `${where}, ${gap}: no other`).toHaveCount(1);
          expect(await written(), `${where}, ${gap}: nothing written`).toEqual(before);
        }
      }
    } finally {
      await clear(monday, ana, bojan);
    }
  });
});

// E01-T07c, the tester's checks. None collects console errors: WebKit reports a day's prefetches
// that the next goto cuts off as errors.
test.describe('the visit an address names, in another clinic and past midnight (tester)', () => {
  // The browser's zone is not the clinic's: the day a visit opens is the clinic's.
  test.use({ timezoneId: 'Pacific/Auckland' });

  test("another clinic's visit: the day, no drawer, nothing of it; a visit past midnight opens on either of its days", async ({
    page,
  }, testInfo) => {
    const monday = weekOf(testInfo, 'foreign');
    const tuesday = addDays(monday, 1);
    const ana = await patient(testInfo, 'foreign', 'Ana');
    const theirs = `Elsewhere-${testInfo.project.name}`;
    const other = await db.query<{ id: string }>(
      `insert into patients (id, clinic_id, first_name, last_name, language)
       values (gen_random_uuid(), $1, 'Vera', $2, 'en') returning id`,
      [SEEDED_CLINICS.soncogled, theirs],
    );
    try {
      const foreign = await db.query<{ id: string }>(
        `insert into appointments (id, clinic_id, patient_id, provider_id, title, starts_at,
                                   ends_at, status, source, created_by)
         values (gen_random_uuid(), $1, $2, $3, 'Checkup',
                 ($4::date + time '09:00') at time zone 'Europe/Skopje',
                 ($4::date + time '09:30') at time zone 'Europe/Skopje', 'booked', 'staff', $5)
         returning id`,
        [
          SEEDED_CLINICS.soncogled,
          other.rows[0]?.id,
          SEEDED_PROVIDERS.soncogledDentist,
          monday,
          SEEDED_PEOPLE.soncogledFrontDesk.id,
        ],
      );
      const late = await visit(ana, monday, '23:30', DENTIST, 'booked', 60);

      await page.goto(visitAddress(monday, foreign.rows[0]?.id ?? ''));
      await hydrated(page, page.locator(`button[data-appointment="${late}"]`));
      await expect(page.getByRole('dialog')).toHaveCount(0);
      expect((await page.content()).includes(theirs), "the other clinic's patient").toBe(false);

      for (const [part, day] of [
        [0, monday],
        [1, tuesday],
      ] as const) {
        await openWeek(page, monday);
        await weekVisit(page, late).nth(part).click();
        await expect(page).toHaveURL(visitAddress(day, late));
        await expect(drawerOf(page, ana)).toContainText('23:30');
        await page.waitForLoadState('networkidle');
      }
    } finally {
      await clear(monday, ana);
      const id = other.rows[0]?.id;
      await db.query('delete from appointments where patient_id = $1', [id]);
      await db.query('delete from patients where id = $1', [id]);
    }
  });
});

test.describe('the drawer from the week, again and never by itself (tester)', () => {
  test('Back while it is open leaves the week free; the same visit opens again; the filter holds; a second Enter writes nothing', async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    const monday = weekOf(testInfo, 'again');
    const ana = await patient(testInfo, 'again', 'Ana');
    try {
      const id = await visit(ana, monday, '09:00');
      const written = async () =>
        (
          await db.query('select status, starts_at, updated_at from appointments where id = $1', [
            id,
          ])
        ).rows;
      const before = await written();
      const drawer = drawerOf(page, ana);
      const block = page.locator(`button[data-appointment="${id}"]`);

      await openWeek(page, monday);
      // Every chip but the first pressed off: the day the visit opens keeps the choice.
      const count = await chips(page).count();
      for (let index = 1; index < count; index += 1) await chips(page).nth(index).click();
      const pressed = () =>
        chips(page).evaluateAll((all) => all.map((one) => one.getAttribute('aria-pressed')));
      const choice = await pressed();
      expect(choice.filter((one) => one === 'true')).toHaveLength(1);

      await weekVisit(page, id).click();
      await expect(drawer).toBeVisible();
      await page.waitForLoadState('networkidle');

      // The browser's Back with the drawer open: the week, nothing left over it.
      await page.goBack();
      await expect(page).toHaveURL(weekAddress(monday));
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await weekVisit(page, id).click();
      await expect(page).toHaveURL(visitAddress(monday, id));
      await expect(drawer, 'the same visit again, after Back').toBeVisible();
      await page.waitForLoadState('networkidle');

      await page.keyboard.press('Escape');
      await expect(drawer).toBeHidden();
      await expect(block).toBeFocused();
      expect(await pressed()).toEqual(choice);

      // Closed, to the week by its toggle, and the same visit: a new arrival.
      await toggle(page, t.view.week).click();
      await expect(page).toHaveURL(weekAddress(monday));
      await weekVisit(page, id).click();
      await expect(drawer, 'the same visit again, after a close').toBeVisible();
      await page.waitForLoadState('networkidle');

      // A second Enter as the drawer arrives lands where its focus is: no change of the visit.
      await openWeek(page, monday);
      await weekVisit(page, id).focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction(
        () =>
          document
            .querySelector('[data-slot="sheet-content"]')
            ?.contains(document.activeElement) === true,
      );
      await page.keyboard.press('Enter');
      await page.waitForTimeout(700);
      await page.waitForLoadState('networkidle');
      expect(await written()).toEqual(before);
    } finally {
      await clear(monday, ana);
    }
  });

  test('a visit that left the day and came back is not opened again; Book next visit does not bring the drawer back', async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    const monday = weekOf(testInfo, 'left');
    const ana = await patient(testInfo, 'left', 'Ana');
    const bojan = await patient(testInfo, 'left', 'Bojan');
    try {
      const first = await visit(ana, monday, '09:00');
      const second = await visit(bojan, monday, '11:00', SECOND);
      const move = (days: number) =>
        db.query(
          `update appointments
              set starts_at = starts_at + make_interval(days => $2),
                  ends_at = ends_at + make_interval(days => $2)
            where id = $1`,
          [first, days],
        );
      const confirm = t.appointment.actions.confirm.label;
      const confirmIn = async (drawer: Locator) => {
        await pressable(page);
        await drawer.getByRole('button', { name: confirm, exact: true }).click();
      };

      await openWeek(page, monday);
      await weekVisit(page, first).click();
      const drawer = drawerOf(page, ana);
      await expect(drawer).toBeVisible();
      await page.waitForLoadState('networkidle');

      // Moved by someone else while it is open: the answer to a change brings a day without it.
      await move(1);
      await confirmIn(drawer);
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await page.waitForLoadState('networkidle');

      // Moved back, and the day rendered again by a change on another visit: still closed.
      await move(-1);
      await page.locator(`button[data-appointment="${second}"]`).click();
      const other = drawerOf(page, bojan);
      await confirmIn(other);
      await expect(page.locator(`button[data-appointment="${first}"]`)).toBeVisible();
      await expect(other.locator('[data-slot="badge"]')).toHaveText(
        messages.appointmentStatus.confirmed,
      );
      await page.waitForLoadState('networkidle');
      await expect(drawer).toHaveCount(0);

      // Book next visit from a drawer the week opened: the booking drawer, and only it.
      await openWeek(page, monday);
      await weekVisit(page, first).click();
      await expect(drawer).toBeVisible();
      await page.waitForLoadState('networkidle');
      await pressable(page);
      await drawer.getByRole('button', { name: t.appointment.bookNext, exact: true }).click();
      const booking = page.getByRole('dialog', { name: t.booking.title });
      await expect(booking).toBeVisible();
      await expect(drawer).toHaveCount(0);
      await pressable(page);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
    } finally {
      await clear(monday, ana, bojan);
    }
  });
});
