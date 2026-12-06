import { expect, test, type Page } from '@playwright/test';
import pg from 'pg';
import { SEED_PASSWORD, SEEDED_CLINICS, SEEDED_PEOPLE, SEEDED_PROVIDERS } from '@/db/seed/seeded';
import messages from '@/i18n/en.json' with { type: 'json' };
import { dayInZone } from '@/lib/calendar-day';
import { e2eDatabase } from './e2e-database.ts';
import { DOUBLE_CLICK_MS } from '@/ui/double-click-guard';
import { APP, SIGNED_OUT } from './servers.ts';
import { GREETING } from './today-heading.ts';

// E01-T10, the tester's check (acceptance 2, "who sees what", in a real browser with a real login):
// the seeded dentist and hygienist sign in, each linked to a provider, and Today lists their own
// visits alone under "Your patients today"; the front desk's session lists everyone's under "Today's
// appointments". The integration case reads the page's props and the rendered case draws a made-up
// read; this one goes through the sign-in, the membership's provider and the browser. The rows are the
// file's own (invented names, found by name, no page-wide count), written with `overlap_ok` and
// removed. Chromium only: who sees what does not depend on the browser, and a run's sign-ins count
// against the limit of ten a minute (global-setup.ts): this file adds two, so a run signs in ten times.

const today = messages.today;
const ZONE = 'Europe/Skopje';

let db: pg.Pool;
const lasts: string[] = [];

test.beforeAll(() => {
  db = new pg.Pool({ connectionString: e2eDatabase().migratorUrl, max: 1 });
});
test.afterAll(async () => {
  await db.query(
    `delete from appointments
      where clinic_id = $1 and patient_id in
            (select id from patients where clinic_id = $1 and last_name = any($2))`,
    [SEEDED_CLINICS.harbourStreet, lasts],
  );
  await db.end();
});

/** A patient of its own with one visit today with `provider`; the full name to look for. */
async function booked(provider: string, first: string, time: string): Promise<string> {
  const last = `Whosees-${first}`;
  lasts.push(last);
  const patient = await db.query<{ id: string }>(
    `insert into patients (id, clinic_id, first_name, last_name, language)
     values (gen_random_uuid(), $1, $2, $3, 'en') returning id`,
    [SEEDED_CLINICS.harbourStreet, first, last],
  );
  await db.query(
    `insert into appointments (id, clinic_id, patient_id, provider_id, title, starts_at, ends_at,
                               status, source, created_by, overlap_ok)
     values (gen_random_uuid(), $1, $2, $3, 'Checkup',
             ($4::date + $5::time) at time zone 'Europe/Skopje',
             (($4::date + $5::time) at time zone 'Europe/Skopje') + interval '30 minutes',
             'booked', 'staff', $6, true)`,
    [
      SEEDED_CLINICS.harbourStreet,
      patient.rows[0]?.id,
      provider,
      dayInZone(new Date(), ZONE),
      time,
      SEEDED_PEOPLE.frontDesk.id,
    ],
  );
  return `${first} ${last}`;
}

const row = (page: Page, full: string) =>
  page.locator('button[data-appointment]').filter({ hasText: full });

async function signInAs(page: Page, email: string): Promise<void> {
  const answer = await page.request.post(`${APP}/api/auth/sign-in/email`, {
    headers: { origin: APP },
    data: { email, password: SEED_PASSWORD },
  });
  expect(answer.ok(), 'the sign-in').toBe(true);
}

test.describe('who sees what on Today, by a real sign-in', () => {
  test.skip(
    ({ browserName }) => browserName !== 'chromium',
    'not browser-specific; sign-in budget',
  );

  test('the dentist and the hygienist see their own visits and "Your patients today", the front desk everyone’s; a visit the dentist moves to the hygienist changes lists', async ({
    page,
    browser,
  }) => {
    const dentist = await booked(SEEDED_PROVIDERS.harbourStreetDentist, 'Dena', '06:00');
    const moving = await booked(SEEDED_PROVIDERS.harbourStreetDentist, 'Mova', '06:30');
    const second = await booked(SEEDED_PROVIDERS.harbourStreetSecondDentist, 'Sekan', '07:30');
    const hygienist = await booked(SEEDED_PROVIDERS.harbourStreetHygienist, 'Higa', '08:00');

    // The front desk (the run's session): all four, "Today's appointments".
    await page.goto(`${APP}/`);
    await expect(page.getByRole('heading', { level: 1, name: GREETING })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: today.title })).toBeVisible();
    for (const full of [dentist, moving, second, hygienist]) {
      await expect(row(page, full)).toHaveCount(1);
    }

    // The dentist, signed in over a context with no session.
    const own = await browser.newContext({ storageState: SIGNED_OUT });
    try {
      const mine = await own.newPage();
      await signInAs(mine, SEEDED_PEOPLE.dentist.email);
      await mine.goto(`${APP}/`);
      await expect(mine.getByRole('heading', { level: 1, name: GREETING })).toBeVisible();
      await expect(mine.getByRole('heading', { level: 2, name: today.titleOwn })).toBeVisible();
      await expect(row(mine, dentist)).toHaveCount(1);
      await expect(row(mine, moving)).toHaveCount(1);
      await expect(row(mine, second)).toHaveCount(0);
      await expect(row(mine, hygienist)).toHaveCount(0);
      // Not in the page's text either: the screen drew nobody else's name.
      await expect(mine.locator('main')).not.toContainText(second);
      await expect(mine.locator('main')).not.toContainText(hygienist);

      // The dentist moves one visit to the hygienist from its drawer: the row leaves their list, the
      // drawer stays on it until closed (the visit is looked up in the whole day, as the calendar does).
      await expect
        .poll(() =>
          row(mine, moving).evaluate((node) =>
            Object.keys(node).some((key) => key.startsWith('__reactProps')),
          ),
        )
        .toBe(true);
      await mine.waitForLoadState('networkidle');
      await row(mine, moving).click();
      const open = mine.getByRole('dialog', { name: moving });
      await expect(open).toBeVisible();
      await mine.waitForTimeout(DOUBLE_CLICK_MS + 100);
      await open
        .getByLabel(messages.calendar.appointment.move.provider, { exact: true })
        .selectOption(SEEDED_PROVIDERS.harbourStreetHygienist);
      await open.getByRole('button', { name: /^Move( anyway)?$/ }).click();
      await expect(row(mine, moving), 'the row leaves their list').toHaveCount(0);
      await expect(row(mine, dentist), 'the other visit stays').toHaveCount(1);
      await expect(open, 'the drawer stays until closed').toBeVisible();
      await mine.waitForTimeout(DOUBLE_CLICK_MS + 100);
      for (let tries = 0; tries < 8 && (await open.isVisible()); tries++) {
        await mine.keyboard.press('Escape');
        await mine.waitForTimeout(300);
      }
      await expect(open).toBeHidden();
      await expect(mine.locator('main')).not.toContainText(moving);
    } finally {
      await own.close();
    }

    // The hygienist: their own, and now the moved visit; not the dentist's.
    const other = await browser.newContext({ storageState: SIGNED_OUT });
    try {
      const mine = await other.newPage();
      await signInAs(mine, SEEDED_PEOPLE.hygienist.email);
      await mine.goto(`${APP}/`);
      await expect(mine.getByRole('heading', { level: 2, name: today.titleOwn })).toBeVisible();
      await expect(row(mine, hygienist)).toHaveCount(1);
      await expect(row(mine, moving), 'the moved visit is theirs now').toHaveCount(1);
      await expect(row(mine, dentist)).toHaveCount(0);
      await expect(row(mine, second)).toHaveCount(0);
      await expect(mine.locator('main')).not.toContainText(dentist);
    } finally {
      await other.close();
    }
  });
});
