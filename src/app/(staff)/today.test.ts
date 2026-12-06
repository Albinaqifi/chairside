import { describe, expect, it } from 'vitest';
import { ROLES } from '@/modules/auth';
import type { AppointmentStatus, Provider } from '@/modules/scheduling';
import { layoutDay, type CalendarDayView, type DayRows } from './calendar/day';
import { greetingFor, ownOnly, shownColumnIds, todayCounts, visitsFor } from './today';

// E01-T10: what Today shows, as pure rules over the calendar's own day. Names are from the seed's
// invented lists; ids are made up.

const H = 60;

const DENTIST: Provider = {
  id: '01970000-0000-7000-8000-0000000005d1',
  name: 'Elena Planinska',
  shortName: 'Dr. Planinska',
  chairLabel: 'Chair 1',
  colorHue: 195,
  active: true,
};
const SECOND: Provider = {
  ...DENTIST,
  id: '01970000-0000-7000-8000-0000000005d2',
  name: 'Arben Kodra',
  shortName: 'Dr. Kodra',
  chairLabel: 'Chair 2',
  colorHue: 290,
};
/** Inactive, nothing booked: no column on the day. */
const LEFT: Provider = { ...DENTIST, id: '01970000-0000-7000-8000-0000000005d3', active: false };

let next = 1;

function visit(
  provider: Provider,
  at: string,
  from: number,
  status: AppointmentStatus = 'booked',
  id = `01970000-0000-7000-8000-0000000006${String(next++).padStart(2, '0')}`,
): DayRows['appointments'][number] {
  const startsAt = new Date(at);
  return {
    id,
    providerId: provider.id,
    patientId: '01970000-0000-7000-8000-000000000701',
    title: 'Filling',
    status,
    note: '',
    startsAt,
    endsAt: new Date(startsAt.getTime() + 30 * 60_000),
    startMinute: from,
    endMinute: from + 30,
    actions: [],
    movable: true,
    patient: { firstName: 'Ana', lastName: 'Brezovska' },
  };
}

/** A Monday in Skopje with the two providers' columns and the visits given. */
function day(appointments: DayRows['appointments']): CalendarDayView {
  return layoutDay({
    day: '2026-10-26',
    today: '2026-10-26',
    weekday: 1,
    hours: [{ weekday: 1, opens: 8 * H, closes: 18 * H }],
    closedDay: null,
    providers: [DENTIST, SECOND, LEFT],
    breaks: [
      { id: 'b1', providerId: DENTIST.id, startMinute: 720, endMinute: 780, label: 'Lunch' },
    ],
    appointments,
  });
}

const ids = (view: CalendarDayView, role: (typeof ROLES)[number], own: string | null) =>
  visitsFor(view, role, own).map((found) => found.block.id);

describe('who sees what (owner, 2026-12-06)', () => {
  const a = visit(DENTIST, '2026-10-26T08:00:00Z', 9 * H);
  const b = visit(SECOND, '2026-10-26T09:00:00Z', 10 * H);
  const c = visit(DENTIST, '2026-10-26T10:00:00Z', 11 * H);
  const view = day([c, b, a]);

  it('the owner and the front desk see every provider’s visits, whoever their membership is linked to', () => {
    for (const role of ['owner', 'front_desk'] as const) {
      expect(ids(view, role, null)).toEqual([a.id, b.id, c.id]);
      expect(ids(view, role, DENTIST.id)).toEqual([a.id, b.id, c.id]);
      expect(ownOnly(role, DENTIST.id)).toBeNull();
    }
  });

  it('a dentist and a hygienist linked to a provider see only theirs', () => {
    for (const role of ['dentist', 'hygienist'] as const) {
      expect(ids(view, role, DENTIST.id)).toEqual([a.id, c.id]);
      expect(ids(view, role, SECOND.id)).toEqual([b.id]);
      expect(ownOnly(role, SECOND.id)).toBe(SECOND.id);
    }
  });

  it('a dentist or a hygienist linked to none see every provider’s', () => {
    for (const role of ['dentist', 'hygienist'] as const) {
      expect(ids(view, role, null)).toEqual([a.id, b.id, c.id]);
      expect(ownOnly(role, null)).toBeNull();
    }
  });

  it('linked to a provider with no column that day: none of the visits, and every column to book in', () => {
    expect(ids(view, 'dentist', LEFT.id)).toEqual([]);
    expect(shownColumnIds(view, 'dentist', LEFT.id)).toEqual([DENTIST.id, SECOND.id]);
    expect(shownColumnIds(view, 'dentist', SECOND.id)).toEqual([SECOND.id]);
    expect(shownColumnIds(view, 'owner', SECOND.id)).toEqual([DENTIST.id, SECOND.id]);
  });
});

describe('the list is the calendar’s day, in start order', () => {
  it('flattens the columns by start, then id; no break; one that began yesterday is in', () => {
    const early = visit(SECOND, '2026-10-25T23:30:00Z', -30);
    const same1 = visit(
      DENTIST,
      '2026-10-26T09:00:00Z',
      10 * H,
      'booked',
      '01970000-0000-7000-8000-000000000a02',
    );
    const same2 = visit(
      SECOND,
      '2026-10-26T09:00:00Z',
      10 * H,
      'booked',
      '01970000-0000-7000-8000-000000000a01',
    );
    const late = visit(DENTIST, '2026-10-26T15:00:00Z', 16 * H);
    const view = day([late, same1, early, same2]);
    expect(ids(view, 'owner', null)).toEqual([early.id, same2.id, same1.id, late.id]);
    expect(
      visitsFor(view, 'owner', null).every((found) => found.block.kind === 'appointment'),
    ).toBe(true);
  });

  it('an empty day lists nothing', () => {
    expect(visitsFor(day([]), 'owner', null)).toEqual([]);
  });
});

describe('the counts', () => {
  it('confirmed, arrived and completed are confirmed; booked is booked; cancelled and no-show are one', () => {
    const statuses: AppointmentStatus[] = [
      'confirmed',
      'arrived',
      'completed',
      'completed',
      'booked',
      'cancelled',
      'no_show',
      'no_show',
    ];
    const view = day(
      statuses.map((status, i) => visit(DENTIST, `2026-10-26T0${i}:00:00Z`, (i + 1) * H, status)),
    );
    expect(todayCounts(visitsFor(view, 'owner', null))).toEqual({
      confirmed: 4,
      booked: 1,
      cancelled: 3,
    });
  });

  it('shows 0 when none, and counts only the list shown', () => {
    expect(todayCounts([])).toEqual({ confirmed: 0, booked: 0, cancelled: 0 });
    const view = day([
      visit(DENTIST, '2026-10-26T08:00:00Z', 9 * H, 'confirmed'),
      visit(SECOND, '2026-10-26T09:00:00Z', 10 * H, 'booked'),
    ]);
    expect(todayCounts(visitsFor(view, 'hygienist', SECOND.id))).toEqual({
      confirmed: 0,
      booked: 1,
      cancelled: 0,
    });
  });
});

describe('the greeting', () => {
  it.each([
    [0, 'morning'],
    [11 * 60 + 59, 'morning'],
    [12 * 60, 'afternoon'],
    [17 * 60 + 59, 'afternoon'],
    [18 * 60, 'evening'],
    [23 * 60 + 59, 'evening'],
  ] as const)('minute %i is the %s', (minute, expected) => {
    expect(greetingFor(minute)).toBe(expected);
  });
});
