import { REPETITION, ROUTINETYPES } from '../../../model/constants';
import { startOfDay } from '../../../../utility/timeUtility';

/* One color per block routine, in routine order, for its blocks and its row in the breakdown */
const PALETTE = [
    { main: '#7C3AED', tint: '#EDE7FB', text: '#5B21B6' },
    { main: '#10B981', tint: '#DDF5EA', text: '#047857' },
    { main: '#3B82F6', tint: '#E0ECFD', text: '#1D4ED8' },
    { main: '#F59E0B', tint: '#FDF0DA', text: '#B45309' },
    { main: '#F97316', tint: '#FDE6D6', text: '#C2410C' },
    { main: '#14B8A6', tint: '#DAF3F0', text: '#0F766E' },
    { main: '#EC4899', tint: '#FBE2EF', text: '#BE185D' },
    { main: '#64748B', tint: '#E9EDF2', text: '#475569' },
];

export function routineColor(index) {
    return PALETTE[((index % PALETTE.length) + PALETTE.length) % PALETTE.length];
}

export function isBlockRoutine(routine) {
    return !!routine && (routine.isBlockRoutine || (routine.types || []).some(type => type.id == ROUTINETYPES.BLOCKROUTINE));
}

/* Whether the repeat has a block on the day: within its dates, and on one of its days */
export function repeatIsOnDay(repeat, day) {
    if (!repeat.startDate || !repeat.startTime) return false;
    if (+repeat.startDate.toDate() > +day) return false;
    if (repeat.endDate && +repeat.endDate.toDate() < +day) return false;
    let days = repeat.dayIndecies || [];
    if (repeat.idTimeframe == REPETITION.WEEKLY) return days.length == 0 || days.includes(day.getDay() + 1);
    if (repeat.idTimeframe == REPETITION.MONTHLY) return days.length == 0 || days.includes(day.getDate());
    if (repeat.idTimeframe == REPETITION.WEEKDAYLY) return day.getDay() >= 1 && day.getDay() <= 5;
    if (repeat.idTimeframe == REPETITION.WEEKENDDAYLY) return day.getDay() == 0 || day.getDay() == 6;
    return true;
}

/* "HH:mm" on the day */
export function atTime(day, time) {
    let [h, m] = time.split(':').map(Number);
    let date = startOfDay(day);
    date.setHours(h, m, 0, 0);
    return date;
}

export function toTimeInput(date) {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/* The repeat's block on the day: { start, end }. A block without an end time is an hour */
export function repeatTimes(repeat, day) {
    let start = atTime(day, repeat.startTime);
    let end = repeat.endTime ? atTime(day, repeat.endTime) : new Date(+start + 60 * 60000);
    if (+end <= +start) end = new Date(+start + 60 * 60000);
    return { start, end };
}

export function minutesBetween(start, end) {
    return Math.round((+end - +start) / 60000);
}

export function formatMinutes(minutes) {
    minutes = Math.round(minutes);
    let hours = Math.floor(minutes / 60);
    let rest = minutes % 60;
    if (hours == 0) return `${rest}m`;
    return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

/* Hours for the breakdown: 35h, 5.5h, 0h */
export function formatHours(minutes) {
    let hours = Math.round(minutes / 6) / 10;
    return `${hours}h`;
}

/* Side-by-side lanes for blocks that overlap in a day: sets lane and lanes on each item */
export function layOutLanes(items) {
    let sorted = [...items].sort((a, b) => (+a.start - +b.start) || (+b.end - +a.end));
    let group = [];
    let groupEnd = 0;
    let finish = () => {
        let lanes = Math.max(...group.map(item => item.lane)) + 1;
        group.forEach(item => item.lanes = lanes);
        group = [];
    };
    sorted.forEach(item => {
        if (group.length > 0 && +item.start >= groupEnd) finish();
        let laneEnds = [];
        group.forEach(other => { laneEnds[other.lane] = Math.max(laneEnds[other.lane] || 0, +other.end); });
        let lane = laneEnds.findIndex(end => end <= +item.start);
        item.lane = lane < 0 ? laneEnds.length : lane;
        group.push(item);
        groupEnd = Math.max(groupEnd, +item.end);
    });
    if (group.length > 0) finish();
    return sorted;
}
