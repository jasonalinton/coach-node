import { startOfDay } from '../../../../../utility/timeUtility';

/* The Sleep section's clock axis runs from 9 PM the evening before a night's date to noon on it */
export const AXIS_START_HOUR = 21;
export const AXIS_MINUTES = 15 * 60;

const MINUTE = 60000;

/* Minutes after 9 PM of a time of day (a TimeOnly, "23:30:00") */
function axisMinutes(time) {
    let minutes = timeOnlyMinutes(time);
    if (minutes == undefined) return undefined;
    return (minutes - AXIS_START_HOUR * 60 + 1440) % 1440;
}

/* The sleep targets from the SleepRequirement table: { bed, wake } on the clock axis and slept in minutes.
 * Each is undefined when it isn't set */
export function sleepTargets(physicalStore) {
    let requirement = physicalStore?.sleepRequirement;
    if (!requirement) return {};
    return {
        bed: axisMinutes(requirement.bedtime),
        wake: axisMinutes(requirement.awaketime),
        slept: requirement.requiredSleepHours ? requirement.requiredSleepHours * 60 : undefined,
    };
}

/* "11:48 PM" for minutes after 9 PM; short drops ":00" ("12 AM") */
export function clockText(minutes, short = false) {
    let total = Math.round(AXIS_START_HOUR * 60 + minutes) % 1440;
    let hours = Math.floor(total / 60);
    let mins = total % 60;
    let suffix = hours < 12 ? 'AM' : 'PM';
    let hour = hours % 12 || 12;
    if (short && mins == 0) return `${hour} ${suffix}`;
    return `${hour}:${String(mins).padStart(2, '0')} ${suffix}`;
}

/* "7h 12m" */
export function durationText(minutes) {
    let total = Math.round(minutes || 0);
    let hours = Math.floor(total / 60);
    let mins = total % 60;
    if (hours == 0) return `${mins}m`;
    return mins ? `${hours}h ${mins}m` : `${hours}h`;
}

/* Minutes in a TimeOnly ("07:12:00" or "07:12:00.0000000") */
function timeOnlyMinutes(value) {
    if (!value || typeof value != 'string') return undefined;
    let [hours, minutes, seconds] = value.split(':').map(Number);
    if (isNaN(hours) || isNaN(minutes)) return undefined;
    return hours * 60 + minutes + (seconds || 0) / 60;
}

/* The nights in the physical store, one per date (the day the night ended), oldest first:
 * [{ date, bedAt, outAt, bed, wake, slept }]. bed and wake are minutes after 9 PM the evening before, slept is
 * minutes asleep. Naps are left out; when a date has more than one night, the longest is kept */
export function sleepNights(physicalStore) {
    if (!physicalStore) return [];
    let byDate = new Map();
    for (let session of physicalStore.sleepSessions) {
        if (session.kind == 'nap' || session.isActive === false) continue;
        let bedAt = session.timeInBed || session.timeAsleep;
        let outAt = session.timeOutBed || session.timeAwake;
        if (!bedAt || !outAt) continue;
        let date = startOfDay(new Date(session.date));
        let axisStart = +date - (24 - AXIS_START_HOUR) * 60 * MINUTE;
        let asleepAt = session.timeAsleep || bedAt;
        let awakeAt = session.timeAwake || outAt;
        let slept = timeOnlyMinutes(session.durationAsleep) ?? timeOnlyMinutes(session.duration)
            ?? (+new Date(awakeAt) - +new Date(asleepAt)) / MINUTE;
        let night = {
            date,
            bedAt: new Date(bedAt),
            outAt: new Date(outAt),
            bed: (+new Date(bedAt) - axisStart) / MINUTE,
            wake: (+new Date(outAt) - axisStart) / MINUTE,
            slept,
        };
        let existing = byDate.get(+date);
        if (!existing || night.slept > existing.slept) byDate.set(+date, night);
    }
    return [...byDate.values()].sort((a, b) => +a.date - +b.date);
}

/* The night that ended on the day */
export function nightOf(physicalStore, date) {
    let day = +startOfDay(date);
    return sleepNights(physicalStore).find(n => +n.date == day);
}

/* The night's checks: logged, then each target that's set (in bed by the bedtime, up by the wake time, enough sleep) */
export function sleepChecks(night, targets) {
    let checks = [{ key: 'logged', text: 'Sleep logged', met: !!night, value: night ? 'Logged' : 'Missing' }];
    if (targets.bed != undefined) checks.push({ key: 'bed', text: `In bed by ${clockText(targets.bed)}`,
        met: !!night && night.bed <= targets.bed, value: night ? clockText(night.bed) : '–' });
    if (targets.wake != undefined) checks.push({ key: 'wake', text: `Out of bed by ${clockText(targets.wake)}`,
        met: !!night && night.wake <= targets.wake, value: night ? clockText(night.wake) : '–' });
    if (targets.slept != undefined) checks.push({ key: 'slept', text: `${durationText(targets.slept)} of sleep`,
        met: !!night && night.slept >= targets.slept, value: night ? durationText(night.slept) : '–' });
    return checks;
}

/* "7h 12m · 2 of 4 checks" for the collapsed card */
export function sleepSummary(physicalStore, date) {
    let night = nightOf(physicalStore, date);
    if (!night) return 'No sleep logged';
    let checks = sleepChecks(night, sleepTargets(physicalStore));
    return `${durationText(night.slept)} · ${checks.filter(c => c.met).length} of ${checks.length} checks`;
}
