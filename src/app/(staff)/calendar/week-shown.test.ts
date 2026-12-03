import { describe, expect, it } from 'vitest';
import type { DayAppointment, Provider } from '@/modules/scheduling';
import type { OpeningHours } from '@/modules/tenancy';
import { layoutDay } from './day';
import { firstChoice, shownColumns, toggleColumn, type ColumnChoice } from './filter';
import { dayCounts, daysOfWeek, layoutWeek, type CalendarWeekView } from './week';
import { weekShown, type WeekShown } from './week-shown';

// E01-T07b: which lanes and visits the week shows for the filter's choice. Each day goes by what its
// Day view would show. The week is laid out from rows as the read gives them (./week.ts); no zone is
// read here. Names are from the seed's invented lists; ids are made up.

const H = 60;
const HOURS: OpeningHours[] = [1, 2, 3, 4, 5].map((weekday) => ({
  weekday,
  opens: 8 * H,
  closes: 18 * H,
}));

const provider = (n: number, name: string, active = true): Provider => ({
  id: `01970000-0000-7000-8000-00000000050${n}`,
  name,
  shortName: name,
  chairLabel: `Chair ${n}`,
  colorHue: 195,
  active,
});

const FIRST = provider(1, 'Elena Planinska');
const SECOND = provider(2, 'Arben Kodra');
/** Left the clinic: a lane for the one Wednesday visit still booked. */
const LEFT = provider(3, 'Vesna Lumi', false);

let nextId = 1;
function visit(
  of: Provider,
): DayAppointment & { patient: { firstName: string; lastName: string } } {
  const startsAt = new Date('2031-03-05T09:00:00Z');
  return {
    id: `01970000-0000-7000-8000-0000000006${String(nextId++).padStart(2, '0')}`,
    providerId: of.id,
    patientId: '01970000-0000-7000-8000-000000000301',
    title: 'Checkup',
    status: 'booked',
    note: '',
    startsAt,
    endsAt: new Date(startsAt.getTime() + 30 * 60_000),
    startMinute: 10 * H,
    endMinute: 10 * H + 30,
    actions: [],
    movable: true,
    patient: { firstName: 'Ana', lastName: 'Brezovska' },
  };
}

/** The week of Monday 3 March 2031: a visit of each provider named, on that day of the week. */
function week(visits: Partial<Record<number, Provider[]>>): CalendarWeekView {
  const providers = [FIRST, SECOND, LEFT];
  return layoutWeek({
    start: '2031-03-03',
    today: '2031-03-03',
    hours: HOURS,
    providers,
    days: daysOfWeek('2031-03-03').map((day, index) =>
      layoutDay({
        day,
        today: '2031-03-03',
        weekday: index + 1,
        hours: HOURS,
        closedDay: null,
        providers,
        breaks: [],
        appointments: (visits[index + 1] ?? []).map(visit),
      }),
    ),
  });
}

/** Monday: the first. Wednesday: the second and the one who left. */
const WEEK = week({ 1: [FIRST], 3: [SECOND, LEFT] });

const ids = (shown: WeekShown) => ({
  pressed: shown.pressed,
  lanes: shown.lanes.map((lane) => lane.providerId),
  days: shown.days.map((day) => day.shown),
  counts: shown.days.map((day) => dayCounts(day.view, day.shown).appointments),
});

const laneIds = WEEK.lanes.map((lane) => lane.providerId);
const off = (choice: ColumnChoice, ...providers: Provider[]) =>
  providers.reduce((before, of) => toggleColumn(before, laneIds, of.id), choice);

describe('what the week shows', () => {
  it('every provider on: a lane for each, and each day its own columns', () => {
    const both = [FIRST.id, SECOND.id];
    expect(ids(weekShown(firstChoice(null), WEEK))).toEqual({
      pressed: [FIRST.id, SECOND.id, LEFT.id],
      lanes: [FIRST.id, SECOND.id, LEFT.id],
      days: [both, both, [FIRST.id, SECOND.id, LEFT.id], both, both],
      counts: [1, 0, 2, 0, 0],
    });
  });

  it('a chip off: that lane is gone, and its visits are in no count', () => {
    const shown = weekShown(off(firstChoice(null), SECOND), WEEK);
    expect(shown.pressed).toEqual([FIRST.id, LEFT.id]);
    expect(shown.lanes.map((lane) => lane.providerId)).toEqual([FIRST.id, LEFT.id]);
    expect(ids(shown).counts).toEqual([1, 0, 1, 0, 0]);
  });

  it('a member linked to a provider: that lane alone', () => {
    expect(ids(weekShown(firstChoice(SECOND.id), WEEK))).toEqual({
      pressed: [SECOND.id],
      lanes: [SECOND.id],
      days: Array(5).fill([SECOND.id]),
      counts: [0, 0, 1, 0, 0],
    });
  });

  it('a chip turned off in a day is a lane missing in the week; on in the week, back in the day', () => {
    const monday = WEEK.days[0]!.columns.map((column) => column.providerId);
    const inDay = toggleColumn(firstChoice(null), monday, SECOND.id);
    expect(weekShown(inDay, WEEK).lanes.map((lane) => lane.providerId)).toEqual([
      FIRST.id,
      LEFT.id,
    ]);
    const inWeek = toggleColumn(inDay, laneIds, SECOND.id);
    expect(shownColumns(inWeek, monday)).toEqual([FIRST.id, SECOND.id]);
  });

  it('only an inactive provider chosen: their day shows that visit alone, another day what its Day view shows', () => {
    const choice = off(firstChoice(null), FIRST, SECOND);
    const shown = weekShown(choice, WEEK);
    // The chips say what was chosen; the lanes are every one a day shows.
    expect(shown.pressed).toEqual([LEFT.id]);
    expect(shown.lanes.map((lane) => lane.providerId)).toEqual([FIRST.id, SECOND.id, LEFT.id]);
    expect(shown.days[2]!.shown).toEqual([LEFT.id]);
    // Monday has no column for the one who left: every column, and its visit is counted.
    expect(shown.days[0]!.shown).toEqual([FIRST.id, SECOND.id]);
    expect(ids(shown).counts).toEqual([1, 0, 1, 0, 0]);
    for (const day of shown.days) {
      expect(day.shown).toEqual(
        shownColumns(
          choice,
          day.view.columns.map((column) => column.providerId),
        ),
      );
    }
  });
});
