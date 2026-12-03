import { describe, expect, it } from 'vitest';
import { askedWeek, dayHref, dayViewHref, weekHref } from './address';

// E01-T07b: the calendar's addresses and the part that chooses the view. The day's part is
// ./day.ts's askedDay (day.test.ts).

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
});
