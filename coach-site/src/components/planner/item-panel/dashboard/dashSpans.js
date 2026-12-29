import { startOfDay, addDay, addMonth, firstDayOfWeek, firstDayOfMonth, isToday } from '../../../../../utility/timeUtility';

/* The dashboard charts' time spans (Nutrition, Inventory Log). The span sets the size of a bar or candle, so a chart
 * never has more than 30: Week and Month are a bar per day, 6 mo a bar per week, Year a bar per month */
export const SPANS = [
    { key: 'week', text: 'Week', unit: 'day', count: 7, previous: 'previous 7 days' },
    { key: 'month', text: 'Month', unit: 'day', count: 30, previous: 'previous 30 days' },
    { key: 'sixMonths', text: '6 mo', unit: 'week', count: 26, previous: 'previous 6 months' },
    { key: 'year', text: 'Year', unit: 'month', count: 12, previous: 'last year' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function getSpan(key) {
    return SPANS.find(s => s.key == key) || SPANS[0];
}

/* [{ start, end, days }] oldest first, for the span ending on the selected day. offset goes back whole spans
 * (1 = the span before). end is a day start; the current week or month only counts up to the selected day */
export function spanRanges(span, selectedDate, offset = 0) {
    let { unit, count } = span;
    let selected = startOfDay(selectedDate);
    let ranges = [];
    for (let i = count * (offset + 1) - 1; i >= count * offset; i--) {
        let start, end;
        if (unit == 'day') {
            start = startOfDay(addDay(selected, -i));
            end = start;
        } else if (unit == 'week') {
            start = startOfDay(addDay(firstDayOfWeek(selected), -7 * i));
            end = addDay(start, 6);
        } else {
            start = firstDayOfMonth(addMonth(selected, -i));
            end = startOfDay(addDay(addMonth(start, 1), -1));
        }
        if (+end > +selected) end = selected;
        let days = Math.round((+startOfDay(end) - +startOfDay(start)) / 86400000) + 1;
        ranges.push({ start, end, days });
    }
    return ranges;
}

/* A few labels under the bars; the last bar is always labeled */
export function spanTick(span, range, index) {
    let { unit, count } = span;
    let isLast = index == count - 1;
    if (unit == 'day' && count <= 7) {
        if (isLast && isToday(range.start)) return 'Today';
        return range.start.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2);
    }
    if (unit == 'day') {
        if (isLast) return isToday(range.start) ? 'Today' : shortDate(range.start);
        return (count - 1 - index) % 7 == 0 ? shortDate(range.start) : '';
    }
    if (unit == 'week') {
        if (isLast) return 'This wk';
        return (count - 1 - index) % 4 == 0 && index > 1 ? shortDate(range.start) : '';
    }
    let month = MONTHS[range.start.getMonth()];
    return isLast ? month : month[0];
}

/* The bar's tooltip title: "Fri, Dec 18", "Week of Oct 19" or "February 2026" */
export function spanTitle(span, range) {
    if (span.unit == 'day') return range.start.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    if (span.unit == 'week') return `Week of ${shortDate(range.start)}`;
    return range.start.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function shortDate(date) {
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
