import type { TenantTransaction } from '@/db/tenant';
import { dayInZone, isoWeekday, weekStart, type CalendarDay } from '@/lib/calendar-day';
import { patientNames } from '@/modules/patients';
import { appointmentsOnDay, breaksOnWeekday, listProviders } from '@/modules/scheduling';
import { clinicPlace, closedDaysBetween, openingHours } from '@/modules/tenancy';
import { layoutDay } from './day';
import { daysOfWeek, layoutWeek, type CalendarWeekView } from './week';

/**
 * The calendar's week (E01-T07a): the week of the day asked for, or of the clinic's today in its
 * zone, from the same modules as the day's read (./read-day.ts) in the one transaction. The zone,
 * the hours and the providers are read once; each day's closed date, breaks and appointments as the
 * day's read takes them, laid out by the same layoutDay, so each is the day view of that date; the
 * patients' names once for the whole week. Then laid out as a week (./week.ts). One query at a time:
 * a transaction has one connection.
 */
export async function readWeek(
  tx: TenantTransaction,
  asked: CalendarDay | null,
  now: Date,
): Promise<CalendarWeekView> {
  const { timeZone } = await clinicPlace(tx);
  const today = dayInZone(now, timeZone);
  const start = weekStart(asked ?? today);
  const hours = await openingHours(tx);
  const providers = await listProviders(tx);
  const read = [];
  for (const day of daysOfWeek(start)) {
    const weekday = isoWeekday(day);
    const [closedDay = null] = await closedDaysBetween(tx, day, day);
    const breaks = await breaksOnWeekday(tx, weekday);
    const appointments = await appointmentsOnDay(tx, day, timeZone, now);
    read.push({ day, weekday, closedDay, breaks, appointments });
  }
  // patientNames asks for each id once, however many of the week's visits are the patient's.
  const names = await patientNames(
    tx,
    read.flatMap(({ appointments }) => appointments.map((appointment) => appointment.patientId)),
  );
  const days = read.map(({ appointments, ...rows }) =>
    layoutDay({
      ...rows,
      today,
      hours,
      providers,
      appointments: appointments.map((appointment) => {
        const patient = names.get(appointment.patientId);
        // The foreign key holds an appointment to a patient of its clinic: a missing name is loud.
        if (!patient) throw new Error("calendar: an appointment's patient was not found");
        return { ...appointment, patient };
      }),
    }),
  );
  return layoutWeek({ start, today, hours, providers, days });
}
