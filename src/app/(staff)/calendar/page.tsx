import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { currentStaff } from '@/app/_lib/auth';
import { PageClinic } from '@/app/_lib/frame-clinic';
import type { CalendarDay } from '@/lib/calendar-day';
import { readCalendarDay, readCalendarWeek } from './actions';
import { askedOpen, askedWeek } from './address';
import { CalendarScreen } from './calendar-screen';
import { CalendarViews } from './calendar-views';
import { askedDay } from './day';
import { WeekScreen } from './week-screen';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t('shell.pageTitle', { page: t('nav.calendar') }) };
}

/**
 * The calendar: the day view (E01-T04a), or the week view with `?view=week` (E01-T07b, D-128), of the
 * day its address names (`?day=YYYY-MM-DD`) or the clinic's today, read when the page is opened and on
 * each Previous and Next; the day again in the browser when the calendar is used (E01-T04b, D-108),
 * the week never. Each read checks calendar.manage itself (readCalendarDay, readCalendarWeek), and
 * gives the provider the member's membership is linked to, whose column the calendar opens on. A day's
 * address may name a visit (`&open=`, E01-T07c: the week's link): the day screen opens its drawer
 * when the day holds it. The week ignores it.
 *
 * The calendar keeps state in the browser made from the page's rows (the filter's choice, the day
 * read again), so it is keyed by the clinic the page was rendered for (D-098): a render in place for
 * another clinic starts it again with that clinic's day and columns. Next.js always passes
 * `searchParams`; called without it, as a test may, the page shows today.
 */
export default async function CalendarPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
} = {}) {
  const staff = await currentStaff();
  const params = await searchParams;
  const day = askedDay(params?.day);
  const { ownProviderId, screen } = askedWeek(params?.view)
    ? await weekView(day)
    : await dayView(day, askedOpen(params?.open));
  return (
    <div className="motion-safe:animate-enter">
      <PageClinic clinicId={staff.clinic.clinicId} />
      <CalendarViews key={staff.clinic.clinicId} ownProviderId={ownProviderId}>
        {screen}
      </CalendarViews>
    </div>
  );
}

/** The day view's read, and its screen. */
async function dayView(day: CalendarDay | null, open: string | null) {
  const read = await readCalendarDay.forPage({ day });
  if (!read.ok) throw new Error(`The calendar could not be read (${read.error.code}).`);
  return {
    ownProviderId: read.value.ownProviderId,
    screen: <CalendarScreen initial={read.value} asked={day} open={open} />,
  };
}

/** The week view's read, and its screen. */
async function weekView(day: CalendarDay | null) {
  const read = await readCalendarWeek.forPage({ day });
  if (!read.ok) throw new Error(`The calendar could not be read (${read.error.code}).`);
  return {
    ownProviderId: read.value.ownProviderId,
    screen: <WeekScreen week={read.value.week} asked={day} />,
  };
}
