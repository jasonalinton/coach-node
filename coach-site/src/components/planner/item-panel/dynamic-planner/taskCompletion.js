import { startOfDay, endOfDay } from '../../../../../utility/timeUtility';
import { EVENTTYPE } from '../../../../model/constants';

/* Checking off a block's tasks. Shared by DyTaskItem/DyBlockEvent and the dashboard's routines (DashRoutines) */

/* When to log a completion: now when viewing today. On another day, when the block ended (or the day's edge when
 * the block's time isn't known), kept within that day, so it counts for the day being viewed, not today */
export function logTime(selectedDate, event) {
    let now = new Date();
    let dayStart = startOfDay(selectedDate);
    let dayEnd = endOfDay(selectedDate);
    if (+now >= +dayStart && +now <= +dayEnd) return now;
    let at = (event && event.endAt) ? new Date(event.endAt) : (+now < +dayStart ? dayStart : dayEnd);
    return new Date(Math.min(Math.max(+at, +dayStart), +dayEnd));
}

/* Resolves to the block's saved event, creating it first if it only exists client-side */
export function saveBlockEvent(eventStore, block, event = block.event) {
    if (event.id > 0) return Promise.resolve(event);
    return eventStore.saveOrUpdateEvent(event, { idType: EVENTTYPE.BLOCKROUTINE, idRepeat: block.repeat?.id });
}

/* Whether the iteration is logged for the same block as the task (both of the same todo). A todo in more than one
 * routine block (Wash your face in Morning Hygiene and in Night) has a repeat for each block, so completing it in one
 * block doesn't complete it in the other. It isn't when they're from different repeats, or mapped to different
 * events. An iteration with neither (logged outside any block) counts for every block */
export function isSameBlockIteration(task, iteration) {
    if (!task || !iteration) return false;
    if (task.repeatID != null && iteration.repeatID != null && task.repeatID != iteration.repeatID) return false;
    if (task.eventID != null && iteration.eventID != null && task.eventID != iteration.eventID) return false;
    return true;
}

/* The task counts as done: it's completed, or another of its todo's iterations that day is, logged for the same
 * block (see isSameBlockIteration) */
export function isTaskComplete(iterationStore, task, selectedDate) {
    if (!task) return false;
    if (task.completedAt) return true;
    let idTodo = task.idTodo ?? task.todoID;
    if (!iterationStore || !selectedDate || idTodo == null) return false;
    return iterationStore.getTodoIterationsOnDate(idTodo, selectedDate)
        .some(i => i.completedAt && isSameBlockIteration(task, i));
}

/* Completes the task. A phantom (unsaved) task is created as a completed repeat iteration; a saved one is toggled
 * and mapped to the block's event, unless it's already mapped to an event. saveEvent resolves to the block's saved
 * event (see saveBlockEvent) */
export async function completeTask({ iterationStore, eventStore }, iteration, { points, selectedDate, saveEvent }) {
    let idTodo = iteration.idTodo ?? iteration.todoID;
    let event = saveEvent ? await saveEvent() : undefined;
    let at = logTime(selectedDate, event).toJSON();
    iteration.attemptedAt = at;
    iteration.completedAt = at;

    if (iteration.id < 0) {
        iterationStore.completeRepeatIteration(idTodo, iteration.repeatID, null, points, at,
            selectedDate, selectedDate, event?.id);
    } else {
        iterationStore.toggleCompletion(iteration.id, at, at);
        if (event && iteration.eventID == null) {
            eventStore.mapIterationToEvent(event.id, iteration.id);
        }
    }
}

export function uncompleteTask(iterationStore, iteration) {
    // Shown complete because of another matching iteration that day, rather than this task
    if (!iteration.completedAt) return;
    iteration.attemptedAt = null;
    iteration.completedAt = null;
    iterationStore.toggleCompletion(iteration.id, iteration.attemptedAt, iteration.completedAt);
}
