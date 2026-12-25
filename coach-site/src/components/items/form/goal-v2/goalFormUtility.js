import moment from 'moment'
import { repeatLines, repeatIDOf, toDate } from '../todo/planning/planningUtility'

/* Shared by the goal form's header (active planning chips) and its Planning tab */

export function timePairStart(timePair) {
    return toDate(timePair.startTime?.dateTime);
}

export function timePairEnd(timePair) {
    return toDate(timePair.endTime?.dateTime);
}

/** Repeats that haven't ended (endDate is date-only) */
export function activeRepeats(goal, now = new Date()) {
    return (goal?.repeats || []).filter(repeat => repeat.id > 0 &&
        (!repeat.endDate || moment(repeat.endDate, "YYYY-MM-DD").isSameOrAfter(now, 'day')));
}

/** Time pairs that haven't ended */
export function activeTimePairs(goal, now = new Date()) {
    return (goal?.timePairs || []).filter(timePair => {
        let end = timePairEnd(timePair);
        return timePair.id > 0 && (!end || +end >= +moment(now).startOf('day'));
    });
}

/** Short chip text, e.g. "On Mon, Wed, Fri" or "Every week" */
export function repeatChipText(repeat) {
    let lines = repeatLines(repeat);
    return lines.find(line => line.startsWith("On ")) || lines[0];
}

/** Short chip text, e.g. "Dec 1 – Mar 15" or "From Dec 1" */
export function timePairChipText(timePair) {
    let start = timePairStart(timePair), end = timePairEnd(timePair);
    let format = date => moment(date).format("MMM D");
    if (start && end) return `${format(start)} – ${format(end)}`;
    if (start) return `From ${format(start)}`;
    if (end) return `Until ${format(end)}`;
    return "Time pair";
}

export function iterationTodoID(iteration) {
    return iteration.todoID ?? iteration.idTodo;
}

/**
 * Whether a descendant iteration was planned by one of the goal's repeats / time pairs ({ type, id }).
 * Goal repeats are shared with the descendant todos they're copied to, so the iteration keeps the repeat's id;
 * a goal time pair covers the todos mapped to it (goalTimePairTodos), within its start and end.
 */
export function isFromGoalSource(iteration, source, goal) {
    if (!source) return false;
    if (source.type == "repeat") return repeatIDOf(iteration) == source.id;

    let timePair = (goal?.timePairs || []).find(x => x.id == source.id);
    if (!timePair) return false;
    let todoIDs = (timePair.goalTimePairTodos || []).map(x => x.todoID ?? x.idTodo);
    if (!todoIDs.includes(iterationTodoID(iteration))) return false;
    let startAt = toDate(iteration.startAt), start = timePairStart(timePair), end = timePairEnd(timePair);
    if (!startAt) return false;
    return (!start || +startAt >= +moment(start).startOf('day')) && (!end || +startAt <= +moment(end).endOf('day'));
}

/** An actual image/video file at media.url (an upload, or a link straight to one) - same test as MediaViewer */
export function isDirectFile(media) {
    return media?.source == 'upload' ||
        (!!media?.mimeType && (media.mimeType.startsWith('image/') || media.mimeType.startsWith('video/')));
}

/** A video this page can play and seek itself - what marks, sections and clips need */
export function isEditableVideo(media) {
    return media?.kind == 'video' && media.status == 'ready' && !media.embedUrl && isDirectFile(media);
}

export function mediaTitle(media) {
    return media?.title || media?.originalFileName || (media?.kind == 'video' ? 'Video' : 'Photo');
}
