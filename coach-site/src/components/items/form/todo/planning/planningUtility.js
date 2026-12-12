import moment from 'moment'
import { repetitions, timeframes } from '../../../../../model/types'
import { REPETITION } from '../../../../../model/constants'

const daysOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const STATUS = {
    DONE: "done",
    ATTEMPTED: "attempted",
    MISSED: "missed",
    UPCOMING: "upcoming"
};

export const STATUS_TEXT = {
    done: "Done",
    attempted: "Attempted",
    missed: "Missed",
    upcoming: "Upcoming"
};

export function toDate(value) {
    if (!value) return undefined;
    return (value instanceof Date) ? value : value.toDate();
}

export function dayKey(date) {
    return moment(date).format("YYYY-MM-DD");
}

/** Done/attempted come from the iteration; otherwise it's missed once its window has passed */
export function iterationStatus(iteration, now = new Date()) {
    if (iteration.completedAt) return STATUS.DONE;
    if (iteration.attemptedAt) return STATUS.ATTEMPTED;
    let end = toDate(iteration.endAt) || toDate(iteration.startAt);
    return (end && moment(end).endOf('day').isBefore(now)) ? STATUS.MISSED : STATUS.UPCOMING;
}

export function iterationPoints(iteration, todo) {
    return Number(iteration.points ?? todo?.points ?? 1) || 0;
}

export function repeatIDOf(iteration) {
    return iteration.repeatID ?? iteration.todoRepeatID;
}

/** Whether the iteration was planned by the given repeat / time pair ({ type, id }) */
export function isFromSchedule(iteration, schedule) {
    if (!schedule) return false;
    if (schedule.type == "repeat") return repeatIDOf(iteration) == schedule.id;
    return iteration.idTodoTimePair == schedule.id;
}

export function repeatTimeframe(repeat) {
    // Repeat timeframes use repetition ids, not timeframe ids (see RepeatControl2)
    return repetitions.find(x => x.id == repeat.idTimeframe)?.unit || "";
}

export function repeatLines(repeat) {
    let timeframe = repeatTimeframe(repeat);
    let interval = (repeat.interval > 1) ? `${repeat.interval} ${timeframe}s` : timeframe;
    let lines = [`Every ${interval}`];
    if (repeat.frequency) {
        lines.push(`${(repeat.frequency == 1) ? "Once" : `${repeat.frequency} times`} a ${timeframe}`);
    }
    if (repeat.idTimeframe == 68 && repeat.dayIndecies?.length) {
        lines.push(`On ${repeat.dayIndecies.map(x => daysOfWeek[x - 1]).join(", ")}`);
    }
    return lines;
}

/** Whether the repeat runs at any point between start and end (startDate/endDate are date-only) */
export function repeatOverlaps(repeat, start, end) {
    let startsBy = !repeat.startDate || moment(repeat.startDate, "YYYY-MM-DD").isSameOrBefore(end, 'day');
    let endsAfter = !repeat.endDate || moment(repeat.endDate, "YYYY-MM-DD").isSameOrAfter(start, 'day');
    return startsBy && endsAfter;
}

/** Tells apart repeats that otherwise read the same, e.g. "Since Oct 4, 2026" */
export function repeatDates(repeat) {
    let format = date => moment(date, "YYYY-MM-DD").format("MMM D, YYYY");
    if (repeat.startDate && repeat.endDate) return `${format(repeat.startDate)} – ${format(repeat.endDate)}`;
    if (repeat.startDate) return `Since ${format(repeat.startDate)}`;
    if (repeat.endDate) return `Until ${format(repeat.endDate)}`;
    return null;
}

export function timePairTimeframe(timePair) {
    return timeframes.find(x => x.id == timePair.idTimeframe)?.text || "Time";
}

export function repeatLabel(repeat) {
    return `Repeat · ${repeatLines(repeat)[0]}`;
}

export function timePairLabel(timePair) {
    return `Time pair · ${timePairTimeframe(timePair)}`;
}

export function formatPlanned(date) {
    return date ? moment(date).format("ddd MMM D") : "—";
}

export function formatWindow(startAt, endAt) {
    if (!startAt) return "—";
    let start = moment(startAt);
    if (!endAt || start.isSame(endAt, 'day')) return start.format("MMM D");
    let end = moment(endAt);
    return `${start.format("MMM D")} – ${end.format(start.isSame(end, 'month') ? "D" : "MMM D")}`;
}

export function formatDateTime(date) {
    return date ? moment(date).format("MMM D, h:mm A") : "—";
}

/** Values for <input type="date"> / <input type="datetime-local"> */
export function toDateInput(date) {
    return date ? moment(date).format("YYYY-MM-DD") : "";
}

export function toDateTimeInput(date) {
    return date ? moment(date).format("YYYY-MM-DDTHH:mm") : "";
}

/** Puts a date input's day onto the original date, keeping its time of day */
export function withDay(original, dateInput) {
    if (!dateInput) return original;
    let day = moment(dateInput, "YYYY-MM-DD");
    let result = original ? moment(original) : moment(day).startOf('day');
    result.year(day.year()).month(day.month()).date(day.date());
    return result.toDate();
}

/** The days a repeat or time pair covers: { start, end } (start of day, either may be undefined for open-ended) */
export function scheduleRange(schedule) {
    if (!schedule?.item) return {};
    let item = schedule.item;
    if (schedule.type == "repeat") {
        return {
            start: item.startDate ? moment(item.startDate, "YYYY-MM-DD").toDate() : undefined,
            end: item.endDate ? moment(item.endDate, "YYYY-MM-DD").toDate() : undefined
        };
    }
    let day = time => time?.dateTime ? moment(time.dateTime).startOf('day').toDate() : undefined;
    return { start: day(item.startTime), end: day(item.endTime) };
}

/** "before" / "after" when the day falls outside the range, otherwise undefined */
export function outsideRange(date, range) {
    if (!date || !range) return undefined;
    if (range.start && moment(date).isBefore(range.start, 'day')) return "before";
    if (range.end && moment(date).isAfter(range.end, 'day')) return "after";
    return undefined;
}

/** Why an iteration is flagged, e.g. "After repeat ends" */
export function outsideRangeText(side, scheduleType) {
    if (!side) return undefined;
    if (scheduleType == "repeat") return (side == "after") ? "After repeat ends" : "Before repeat starts";
    return (side == "after") ? "After time pair ends" : "Before time pair starts";
}

/** Human range, e.g. "Sep 7 – Dec 18, 2026", "Since Sep 7, 2026" */
export function rangeText(range) {
    let format = date => moment(date).format("ddd MMM D, YYYY");
    if (range.start && range.end) return `${moment(range.start).format("MMM D")} – ${format(range.end)}`;
    if (range.start) return `Since ${format(range.start)}`;
    if (range.end) return `Until ${format(range.end)}`;
    return undefined;
}

/** Whether the repeat lands on set days (daily, or weekly on chosen days), so its days can be listed */
export function hasRepeatDays(repeat) {
    if (repeat?.idTimeframe == REPETITION.DAILY) return true;
    return repeat?.idTimeframe == REPETITION.WEEKLY && repeat.dayIndecies?.length > 0;
}

/** Whether the repeat lands on the day: daily every `interval` days, weekly on its days every `interval` weeks.
 *  Ignores the repeat's start/end dates (see scheduleRange) */
export function isRepeatDay(repeat, date) {
    let interval = Math.max(1, repeat.interval || 1);
    let day = moment(date).startOf('day');
    let anchor = repeat.startDate ? moment(repeat.startDate, "YYYY-MM-DD") : undefined;
    if (repeat.idTimeframe == REPETITION.DAILY) {
        return !anchor || day.diff(anchor, 'days') % interval == 0;
    }
    if (repeat.idTimeframe == REPETITION.WEEKLY && repeat.dayIndecies?.length) {
        if (!repeat.dayIndecies.includes(day.day() + 1)) return false; // dayIndecies: 1 = Sunday
        return !anchor || day.clone().startOf('week').diff(anchor.clone().startOf('week'), 'weeks') % interval == 0;
    }
    return false;
}

/** The repeat's days from `from` through `to`, inside its range */
export function repeatDaysBetween(repeat, from, to, range) {
    let days = [];
    if (!hasRepeatDays(repeat) || !from || !to) return days;
    for (let day = moment(from).startOf('day'); day.isSameOrBefore(to, 'day'); day.add(1, 'day')) {
        if (!outsideRange(day, range) && isRepeatDay(repeat, day)) days.push(day.toDate());
    }
    return days;
}

/** Sunday-first weeks covering the month */
export function monthWeeks(month) {
    let start = moment(month).startOf('month').startOf('week');
    let end = moment(month).endOf('month').endOf('week');
    let weeks = [];
    for (let day = start.clone(); day.isBefore(end); day.add(1, 'week')) {
        weeks.push(Array.from({ length: 7 }, (_, i) => day.clone().add(i, 'day').toDate()));
    }
    return weeks;
}
