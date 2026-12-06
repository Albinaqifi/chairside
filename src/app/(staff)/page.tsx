import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { currentStaff } from '@/app/_lib/auth';
import { PageClinic } from '@/app/_lib/frame-clinic';
import { systemClock } from '@/lib/clock';
import { readCalendarDay } from './calendar/actions';
import { TodayScreen } from './today-screen';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t('shell.pageTitle', { page: t('nav.today') }) };
}

/**
 * Today (E01-T10): the greeting, the date, and today's visits with their counts, from the calendar's
 * own read for the clinic's today (readCalendarDay checks calendar.manage itself, which every role
 * has; no audit row, D-098). Every member may open it. A read answered `forbidden` (a role without
 * the calendar) shows the head and no list; any other failure throws, as the calendar's page does.
 *
 * The screen keeps state made from the page's rows (the opened visit, the list read again), so it is
 * keyed by the clinic the page was rendered for (D-098).
 */
export default async function TodayPage() {
  const staff = await currentStaff();
  const read = await readCalendarDay.forPage({ day: null });
  if (!read.ok && read.error.code !== 'forbidden') {
    throw new Error(`Today could not be read (${read.error.code}).`);
  }
  return (
    <div className="motion-safe:animate-enter">
      <PageClinic clinicId={staff.clinic.clinicId} />
      <TodayScreen
        key={staff.clinic.clinicId}
        initial={read.ok ? read.value : null}
        role={staff.clinic.role}
        name={staff.user.name}
        renderedAt={systemClock.now().toISOString()}
      />
    </div>
  );
}
