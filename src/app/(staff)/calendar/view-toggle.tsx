import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { CalendarDay } from '@/lib/calendar-day';
import { cn } from '@/ui/cn';
import { dayViewHref, weekHref } from './address';

const LINK =
  'rounded-control px-3.5 py-1.5 font-medium text-text outline-none hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus focus-visible:outline-solid';

/**
 * Day | Week, in the header of both views (E01-T07b, demo line 232): two links, the current view's
 * marked `aria-current`. Each keeps the day the address names, so a week opens on the week of the
 * day shown and a day on the day the week was asked with; without one, the clinic's today.
 */
export function ViewToggle({ view, day }: { view: 'day' | 'week'; day: CalendarDay | null }) {
  const t = useTranslations('calendar.view');
  return (
    <nav aria-label={t('label')} className="flex rounded-control bg-border/50 p-0.75">
      <Link
        href={dayViewHref(day)}
        aria-current={view === 'day' ? 'page' : undefined}
        className={cn(LINK, view === 'day' && 'bg-surface')}
      >
        {t('day')}
      </Link>
      <Link
        href={weekHref(day)}
        aria-current={view === 'week' ? 'page' : undefined}
        className={cn(LINK, view === 'week' && 'bg-surface')}
      >
        {t('week')}
      </Link>
    </nav>
  );
}
