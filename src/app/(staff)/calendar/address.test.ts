import { describe, expect, it } from 'vitest';
import { askedOpen, askedWeek, dayHref, dayViewHref, visitHref, weekHref } from './address';

// E01-T07b: the calendar's addresses and the part that chooses the view. The day's part is
// ./day.ts's askedDay (day.test.ts). E01-T07c: the visit a day opens with.

const VISIT = '01970000-0000-7000-8000-0000000005ab';

describe('?open=', () => {
  it('one lower-case UUID names the visit', () => {
    expect(askedOpen(VISIT)).toBe(VISIT);
  });

  it('none, repeated, upper-case or malformed names no visit', () => {
    const values = [
      undefined,
      '',
      'abc',
      VISIT.toUpperCase(),
      VISIT.replace('ab', 'aB'),
      VISIT.slice(1),
      `${VISIT}0`,
      ` ${VISIT}`,
      `${VISIT}\n`,
      VISIT.replaceAll('-', ''),
      [VISIT],
      [VISIT, VISIT],
    ];
    for (const value of values) expect(askedOpen(value), JSON.stringify(value)).toBeNull();
  });
});

describe('?view=', () => {
  it('week, and only that, is the week view', () => {
    expect(askedWeek('week')).toBe(true);
    for (const value of [undefined, '', 'day', 'Week', 'weeks', ['week'], ['week', 'week']]) {
      expect(askedWeek(value), String(value)).toBe(false);
    }
  });
});

describe('the addresses', () => {
  it('Day and Week keep the day the address names; without one, none', () => {
    expect(dayViewHref('2031-03-05')).toBe('/calendar?day=2031-03-05');
    expect(dayViewHref(null)).toBe('/calendar');
    expect(weekHref('2031-03-05')).toBe('/calendar?view=week&day=2031-03-05');
    expect(weekHref(null)).toBe('/calendar?view=week');
  });

  it('a day: the day and nothing else', () => {
    expect(dayHref('2031-03-05')).toBe('/calendar?day=2031-03-05');
  });

  it('a visit: its day, and the visit to open there', () => {
    expect(visitHref('2031-03-05', VISIT)).toBe(`/calendar?day=2031-03-05&open=${VISIT}`);
  });
});
