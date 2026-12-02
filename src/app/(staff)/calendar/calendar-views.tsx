'use client';

import {
  createContext,
  useContext,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { firstChoice, type ColumnChoice } from './filter';

type Held = readonly [ColumnChoice, Dispatch<SetStateAction<ColumnChoice>>];

const Choice = createContext<Held | null>(null);

/**
 * The calendar in the browser, over both views (E01-T07b): it holds the provider filter's choice
 * (./filter.ts, E01-T04b) and renders the screen the page gives it, the day's
 * (./calendar-screen.tsx) or the week's (./week-screen.tsx), so the choice holds from one view to the
 * other. The choice starts from the first read's `ownProviderId`: a member linked to a provider opens
 * on that provider alone. A later read does not change it. The page keys this component by its clinic
 * (D-098), so a render for another clinic starts again, and a reload does too.
 */
export function CalendarViews({
  ownProviderId,
  children,
}: {
  ownProviderId: string | null;
  children: ReactNode;
}) {
  const held = useState<ColumnChoice>(() => firstChoice(ownProviderId));
  return <Choice value={held}>{children}</Choice>;
}

/** The filter's choice and its setter, in a screen that CalendarViews renders. */
export function useColumnChoice(): Held {
  const held = useContext(Choice);
  if (held === null) throw new Error('useColumnChoice: no CalendarViews above this screen.');
  return held;
}
