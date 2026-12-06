import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PageClinic } from '@/app/_lib/frame-clinic';
import { readCalendarDay } from '@/app/(staff)/calendar/actions';
import type { CalendarRead } from '@/app/(staff)/calendar/day';
import TodayPage from '@/app/(staff)/page';
import { TodayScreen } from '@/app/(staff)/today-screen';
import { visitsFor } from '@/app/(staff)/today';
import { closeDb } from '@/db/client';
import { addDays, dayInZone } from '@/lib/calendar-day';
import { CLINIC_COOKIE } from '@/lib/cookies';
import { newId } from '@/lib/ids';
import { createStaffUser, type Role } from '@/modules/auth';
import { insertClinic, insertMembership, migratorPool, signInCookie, testEmail } from './fixtures';
import {
  insertProvider,
  insertRow,
  validRow,
  type ClinicRefs,
  type Row,
} from './scheduling-fixtures';

// E01-T10: Today as Next.js calls it. The page reads the calendar's own read for the clinic's today,
// checks the session itself and hands the screen the read, the member's role and name. The list the
// screen draws is what visitsFor makes of that read: the same ids as readCalendarDay for today's day,
// in start order, for every member of the clinic and never another clinic's; a dentist or hygienist
// linked to a provider gets only that provider's. Only Next.js's request functions and next-intl's
// server side are replaced, as there is no running Next.js. Every value is synthetic.

const PASSWORD = 'MARKER-pw-8b1d-correct';
const ZONE = 'Europe/Skopje';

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
let clinic: string;
let otherClinic: string;
const provider = {} as Record<'dentist' | 'hygienist' | 'third', string>;
/** The ids of the visits the test seeds, by what each is. */
const visit = {} as Record<string, string>;
const email = {} as Record<string, string>;

let nextAddress = 1;
/** A client address no other test uses: the sign-in rate limit counts per address. */
const freshAddress = () => `10.48.0.${nextAddress++}`;

/** Every element of `type` in a tree of elements, without calling any component in it. */
function elementsOf<P>(node: ReactNode, type: unknown): ReactElement<P>[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => elementsOf<P>(child, type));
  if (!isValidElement<{ children?: ReactNode }>(node)) return [];
  const own = node.type === type ? [node as ReactElement<P>] : [];
  return [...own, ...elementsOf<P>(node.props.children, type)];
}

async function member(
  who: string,
  memberships: { clinicId: string; role: Role; providerId?: string }[],
): Promise<void> {
  email[who] = testEmail();
  const { id } = await createStaffUser({
    email: email[who]!,
    name: 'Vesna Lumi',
    password: PASSWORD,
  });
  for (const membership of memberships)
    await insertMembership(admin, { ...membership, userId: id });
}

async function signedIn(who: string, clinicId: string): Promise<void> {
  request.cookie = await signInCookie(email[who]!, PASSWORD, freshAddress());
  request.clinic = clinicId;
}

/** What the page hands the screen, and the clinics its PageClinic names. */
async function shown() {
  const page = await TodayPage();
  const screens = elementsOf<React.ComponentProps<typeof TodayScreen>>(page, TodayScreen);
  expect(screens).toHaveLength(1);
  return {
    props: screens[0]!.props,
    key: screens[0]!.key,
    clinics: elementsOf<{ clinicId: unknown }>(page, PageClinic).map((e) => e.props.clinicId),
  };
}

async function book(
  refs: ClinicRefs,
  providerId: string,
  name: string,
  startsAt: string,
  endsAt: string,
  status: string,
): Promise<string> {
  const patient: Row = { ...validRow('patients', refs), first_name: name };
  await insertRow(admin, 'patients', patient);
  const id = newId();
  await insertRow(admin, 'appointments', {
    ...validRow('appointments', refs),
    id,
    patient_id: patient.id,
    provider_id: providerId,
    starts_at: startsAt,
    ends_at: endsAt,
    status,
    ...(status === 'cancelled' ? { cancelled_by: 'staff', cancelled_at: startsAt } : {}),
  });
  return id;
}

beforeAll(async () => {
  [clinic, otherClinic] = [await insertClinic(admin), await insertClinic(admin)];
  provider.dentist = await insertProvider(admin, clinic, 'dentist');
  provider.hygienist = await insertProvider(admin, clinic, 'hygienist');
  provider.third = await insertProvider(admin, clinic, 'dentist');
  const other = await insertProvider(admin, otherClinic, 'dentist');
  const user = newId();
  await admin.query(`insert into users (id, name, email) values ($1, 'Booker', $2)`, [
    user,
    testEmail(),
  ]);
  const treatment = { ...validRow('treatment_types', { clinicId: clinic } as ClinicRefs) };
  const otherTreatment = {
    ...validRow('treatment_types', { clinicId: otherClinic } as ClinicRefs),
  };
  await insertRow(admin, 'treatment_types', treatment);
  await insertRow(admin, 'treatment_types', otherTreatment);
  const refs = (clinicId: string, treatmentTypeId: unknown, providerId: string) =>
    ({ clinicId, userId: user, treatmentTypeId, providerId, patientId: '' }) as ClinicRefs;

  // The clinic's day: its today in its zone, at midday UTC (13:00 or 14:00 there: the same day).
  const today = dayInZone(new Date(), ZONE);
  const at = (day: string, time: string) => `${day}T${time}:00Z`;
  const here = refs(clinic, treatment.id, provider.dentist);
  visit.completed = await book(
    here,
    provider.dentist,
    'Ana',
    at(today, '08:00'),
    at(today, '08:30'),
    'completed',
  );
  visit.arrived = await book(
    here,
    provider.hygienist,
    'Marko',
    at(today, '09:00'),
    at(today, '09:30'),
    'arrived',
  );
  visit.confirmed = await book(
    here,
    provider.dentist,
    'Sara',
    at(today, '10:00'),
    at(today, '10:30'),
    'confirmed',
  );
  visit.booked = await book(
    here,
    provider.third,
    'Nik',
    at(today, '11:00'),
    at(today, '11:30'),
    'booked',
  );
  visit.cancelled = await book(
    here,
    provider.hygienist,
    'Mira',
    at(today, '12:00'),
    at(today, '12:30'),
    'cancelled',
  );
  visit.noShow = await book(
    here,
    provider.third,
    'Dino',
    at(today, '13:00'),
    at(today, '13:30'),
    'no_show',
  );
  // Began yesterday evening, ends after midnight: it is in today's day (21:30 to 23:30 UTC is
  // 22:30 or 23:30 to 00:30 or 01:30 in Skopje).
  visit.overnight = await book(
    here,
    provider.dentist,
    'Late',
    at(addDays(today, -1), '21:30'),
    at(addDays(today, -1), '23:30'),
    'booked',
  );
  // Another day of the clinic, and another clinic's today.
  visit.tomorrow = await book(
    here,
    provider.dentist,
    'Next',
    at(addDays(today, 1), '10:00'),
    at(addDays(today, 1), '10:30'),
    'booked',
  );
  visit.otherClinic = await book(
    refs(otherClinic, otherTreatment.id, other),
    other,
    'Other',
    at(today, '10:00'),
    at(today, '10:30'),
    'booked',
  );

  await member('owner', [{ clinicId: clinic, role: 'owner' }]);
  await member('frontDesk', [{ clinicId: clinic, role: 'front_desk' }]);
  await member('dentist', [{ clinicId: clinic, role: 'dentist', providerId: provider.dentist }]);
  await member('hygienist', [
    { clinicId: clinic, role: 'hygienist', providerId: provider.hygienist },
  ]);
  await member('unlinkedDentist', [{ clinicId: clinic, role: 'dentist' }]);
  await member('twoClinics', [
    { clinicId: clinic, role: 'owner' },
    { clinicId: otherClinic, role: 'front_desk' },
  ]);
});

afterAll(async () => {
  await closeDb();
  await admin.end();
});

beforeEach(() => {
  request.cookie = '';
  request.clinic = undefined;
});

/** The ids the screen lists for what the page handed it, as the screen computes them. */
const listed = (props: { initial: CalendarRead | null; role: Role }) =>
  visitsFor(props.initial!.view, props.role, props.initial!.ownProviderId).map((v) => v.block.id);

describe('the list is the calendar’s day (acceptance 1)', () => {
  it('the page’s read holds the same ids as readCalendarDay for today’s day, in start order, and never another clinic’s', async () => {
    await signedIn('owner', clinic);
    const { props, clinics } = await shown();
    expect(clinics).toEqual([clinic]);
    const calendar = await readCalendarDay.forPage({ day: null });
    expect(calendar.ok).toBe(true);
    const day = calendar.ok ? calendar.value.view : null;
    const calendarIds = day!.columns.flatMap((column) =>
      column.blocks.filter((block) => block.kind === 'appointment').map((block) => block.id),
    );
    // Every visit of the clinic's day: both that began yesterday and the six of today; not tomorrow's.
    expect([...listed(props)].sort()).toEqual([...calendarIds].sort());
    expect(listed(props)).toEqual([
      visit.overnight,
      visit.completed,
      visit.arrived,
      visit.confirmed,
      visit.booked,
      visit.cancelled,
      visit.noShow,
    ]);
    expect(listed(props)).not.toContain(visit.tomorrow);
    expect(listed(props)).not.toContain(visit.otherClinic);
  });

  it('a member of two clinics who chose the other one: that clinic’s visit alone, the screen keyed by it', async () => {
    await signedIn('twoClinics', otherClinic);
    const { props, key, clinics } = await shown();
    expect(clinics).toEqual([otherClinic]);
    expect(key).toBe(otherClinic);
    expect(listed(props)).toEqual([visit.otherClinic]);
  });
});

describe('who sees what (acceptance 2)', () => {
  const everyone = () => [
    visit.overnight,
    visit.completed,
    visit.arrived,
    visit.confirmed,
    visit.booked,
    visit.cancelled,
    visit.noShow,
  ];

  it('the owner, the front desk and a dentist linked to none: every provider’s visits', async () => {
    for (const who of ['owner', 'frontDesk', 'unlinkedDentist']) {
      await signedIn(who, clinic);
      const { props } = await shown();
      expect(listed(props), who).toEqual(everyone());
    }
  });

  it('a dentist linked to a provider: only theirs', async () => {
    await signedIn('dentist', clinic);
    const { props } = await shown();
    expect(props.role).toBe('dentist');
    expect(props.initial?.ownProviderId).toBe(provider.dentist);
    expect(listed(props)).toEqual([visit.overnight, visit.completed, visit.confirmed]);
  });

  it('a hygienist linked to a provider: only theirs', async () => {
    await signedIn('hygienist', clinic);
    const { props } = await shown();
    expect(listed(props)).toEqual([visit.arrived, visit.cancelled]);
  });

  it('hands the screen the member’s whole name and a render moment', async () => {
    await signedIn('owner', clinic);
    const { props } = await shown();
    expect(props.name).toBe('Vesna Lumi');
    expect(Number.isNaN(Date.parse(props.renderedAt))).toBe(false);
    expect(props.aside).toBeUndefined();
  });
});

describe('the session is checked by the page itself', () => {
  it('signed out: to the login page', async () => {
    await expect(TodayPage()).rejects.toMatchObject({ digest: expect.stringContaining('/login') });
  });
});
