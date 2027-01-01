import { taskKey, isRemovedTask } from './replan';
import { isSameBlockIteration } from './taskCompletion';
import { startOfDay, endOfDay } from '../../../../../utility/timeUtility';
import { sortAsc } from '../../../../../utility';
import { EVENTTYPE } from '../../../../model/constants';
import { blockTodoTypes } from '../event/blockCandidates';

/* The day's routine blocks, as the dynamic planner shows them. Shared by DynamicPlannerPanel and the dashboard's
 * routines (DashRoutines). `stores` is { plannerStore, eventStore, routineStore, todoStore, iterationStore }:
 * pass them from a component's computed so the result recomputes when the stores change */

const DEFAULT_TIME_ESTIMATE_MINUTES = 15;

function hasStores(stores) {
    return !!(stores && stores.plannerStore && stores.eventStore && stores.routineStore && stores.todoStore && stores.iterationStore);
}

/* Requests what the blocks are built from: the day's events, its approved replan and its iterations */
export function fetchDayBlocks(stores, selectedDate) {
    if (!stores || !selectedDate) return;
    let start = startOfDay(selectedDate);
    let end = endOfDay(selectedDate);
    if (stores.eventStore) stores.eventStore.getEvents(start, end, true);
    // The day's approved replan: what it removed, its block order and its splits
    if (stores.plannerStore) stores.plannerStore.fetchDayPlan(selectedDate);
    // The day's iterations, so tasks can find matching iterations (incl. ones scheduled to a time)
    if (stores.iterationStore) stores.iterationStore.getIterationsInRange(+start, +end);
}

/* The saved block events on the day */
export function getBlockEvents(stores, selectedDate) {
    if (!stores || !stores.eventStore || !selectedDate) return [];
    let start = +startOfDay(selectedDate);
    let end = +endOfDay(selectedDate);
    let events = stores.eventStore.getEvents(start, end, false);
    return events.filter(e => e.id > 0 && e.type && e.type.id == EVENTTYPE.BLOCKROUTINE);
}

/* Returns { allBlocks, blocks, blockEvents, dayPlan }.
 *
 * A block is a routine block repeat on the selected day. Its event is the saved block event for that
 * repeat + day, or an unsaved (negative ID) one until it's started. Tasks don't need to be mapped to
 * the event: each routine todo's task is found from that day's iterations.
 * allBlocks includes blocks and tasks an approved replan removed; blocks leaves them out (what's shown).
 * A replan that split a block saved the rest as a new block event; the tasks it moved are taken out of the
 * split block and put in the new one here (see applySplits). Each block's routine is the routine of its repeat,
 * or for a split's new block, the routine of the block it continues */
export function getDayBlocks(stores, selectedDate) {
    let blockEvents = getBlockEvents(stores, selectedDate);
    let dayPlan = (stores && stores.plannerStore && selectedDate) ? stores.plannerStore.getDayPlan(selectedDate) : undefined;
    if (!selectedDate || !hasStores(stores)) return { allBlocks: [], blocks: [], blockEvents, dayPlan };

    let { plannerStore, routineStore } = stores;
    let phantomID = -1;
    let blocks = plannerStore.activeBlockRepeats.map(repeat => {
        let routine = routineStore.routines.find(routine => routine.id == repeat.idRoutine);
        let event = blockEvents.find(e => e.idRepeat == repeat.id)
            || newBlockEvent(selectedDate, repeat, routine, phantomID--);
        return {
            key: `repeat-${repeat.id}`,
            repeat,
            routine,
            event,
            // A block routine with block types can be empty until it's planned, so it's still shown
            hasTodoTypes: blockTodoTypes(routine).length > 0,
            orderTime: repeatOrderTime(repeat),
            ...getBlockTasks(stores, selectedDate, event, repeat, routine),
        };
    });

    // Saved block events that aren't tied to an active repeat (e.g. created before events stored their repeat)
    blockEvents
        .filter(e => !blocks.some(b => b.event === e))
        .forEach(event => {
            let repeat = plannerStore.repeats.find(r => r.id == event.idRepeat);
            let routine = repeat ? routineStore.routines.find(routine => routine.id == repeat.idRoutine) : undefined;
            blocks.push({ key: `event-${event.id}`, repeat: undefined, routine, event,
                ...getBlockTasks(stores, selectedDate, event), orderTime: repeatOrderTime(repeat) });
        });

    applySplits(blocks, dayPlan?.splits);
    let allBlocks = blocks.filter(b => b.tasks.length > 0 || b.hasTodoTypes);

    let shown = allBlocks;
    if (dayPlan) {
        let removedBlockKeys = new Set(dayPlan.removedBlockKeys || []);
        let removedTaskKeys = new Set(dayPlan.removedTaskKeys || []);
        shown = allBlocks
            .filter(block => !removedBlockKeys.has(block.key))
            .map(block => ({ ...block, tasks: block.tasks.filter(task => !isRemovedTask(removedTaskKeys, block, task)) }))
            .filter(block => block.tasks.length > 0 || block.hasTodoTypes);
    }

    return { allBlocks, blocks: shown, blockEvents, dayPlan };
}

/* What's already on the day's calendar outside the routine blocks, which a replan plans around:
 * [{ key, text, startAt, endAt }] in ms, by start. That's saved events that aren't blocks, and iterations scheduled
 * to a time that aren't mapped to an event (the same ones the calendar shows on their own). All-day events, and
 * iterations without a time (they start and end at the same moment, or span the whole day), don't take up time */
export function getBusyTimes(stores, selectedDate) {
    if (!stores || !selectedDate) return [];
    let dayStart = +startOfDay(selectedDate);
    let dayEnd = +endOfDay(selectedDate);
    let DAY = 24 * 60 * 60000;
    let busy = [];
    let time = value => +(typeof value == 'string' ? value.toDate() : new Date(value));
    let add = (key, text, startAt, endAt) => {
        let s = time(startAt);
        let e = time(endAt);
        if (!(e > s) || e - s >= DAY - 60000) return;
        busy.push({ key, text: text || '', startAt: s, endAt: e });
    };

    if (stores.eventStore) {
        stores.eventStore.getEvents(dayStart, dayEnd, false)
            .filter(e => e.id > 0 && !e.isAllDay && !e.isBlock && !(e.type && e.type.id == EVENTTYPE.BLOCKROUTINE))
            .forEach(e => add(`event-${e.id}`, e.text, e.startAt, e.endAt));
    }
    if (stores.iterationStore) {
        stores.iterationStore.getIterationsInRange(dayStart, dayEnd)
            .filter(i => i.id > 0 && i.eventID == null && i.startAt && i.endAt)
            .forEach(i => add(`iteration-${i.id}`, i.text, i.startAt, i.endAt));
    }
    return sortAsc(busy, 'startAt');
}

/* Minutes after midnight of the repeat's start time ("HH:mm"), or undefined without one */
function repeatOrderTime(repeat) {
    if (!repeat || !repeat.startTime) return undefined;
    const [hours, minutes] = repeat.startTime.split(':').map(Number);
    return hours * 60 + minutes;
}

/* Moves each split's tasks from the split block to the new block event that continues it. A task already in the
 * new block (e.g. completed there, so its iteration is mapped to that event) isn't added twice */
function applySplits(blocks, splits) {
    (splits || []).forEach(split => {
        let from = blocks.find(b => b.key == split.fromKey);
        let to = blocks.find(b => b.key == `event-${split.eventID}`);
        if (!from || !to) return;

        // The new block takes the split block's place in the day, and continues its routine
        if (from.orderTime != null) to.orderTime = from.orderTime;
        if (!to.routine) to.routine = from.routine;
        // The key the replan that made it knew it by, which what it removed is recorded under (see isRemovedTask)
        to.continuesKey = `continue-${split.fromKey}`;

        let keys = new Set(split.taskKeys);
        let moving = from.tasks.filter(task => keys.has(taskKey(task)));
        from.tasks = from.tasks.filter(task => !keys.has(taskKey(task)));
        moving.forEach(task => {
            let key = taskKey(task);
            if (!to.tasks.some(t => taskKey(t) == key)) to.tasks.push(task);
            to.timeEstimates[key] = from.timeEstimates[key] ?? to.timeEstimates[key];
            to.points[key] = from.points[key] ?? to.points[key];
            to.estimateSources[key] = from.estimateSources[key] ?? to.estimateSources[key];
        });
    });
}

/* Unsaved block event for a repeat on the selected day. It's created when it's started or a task is completed */
function newBlockEvent(selectedDate, repeat, routine, id) {
    const [sh, sm] = repeat.startTime.split(':').map(Number);
    let startAt = startOfDay(selectedDate);
    startAt.setHours(sh, sm, 0, 0);

    let endAt;
    if (repeat.endTime) {
        const [eh, em] = repeat.endTime.split(':').map(Number);
        endAt = startOfDay(selectedDate);
        endAt.setHours(eh, em, 0, 0);
    } else {
        endAt = new Date(startAt.getTime() + 60 * 60000);
    }

    return {
        id,
        repeat,
        idRepeat: repeat.id,
        text: routine ? routine.text : "",
        startAt: startAt.toJSON(),
        endAt: endAt.toJSON(),
        isBlock: true,
        isAllDay: false,
        isRecommended: false,
        isVisible: true,
        itemType: "event",
        iterations: [],
        type: {
            altText: "",
            description: "Event",
            id: EVENTTYPE.BLOCKROUTINE,
            parentID: EVENTTYPE.EVENTTYPE,
            position: null,
            iterations: [],
            text: "Block",
        }
    };
}

/* One task per routine todo, plus any iterations mapped to the event. A todo's task is, in order: the iteration
 * mapped to the event, its iteration completed that day, any iteration that day, or a new unsaved task. Only the
 * day's iterations logged for this block count (isSameBlockIteration): a todo that's also in another block keeps
 * its own task here.
 * Returns { tasks, timeEstimates, points, estimateSources }: these map each task's key (taskKey) to its minutes,
 * points, and where the minutes came from ('routine block', 'todo' or 'default'). They're kept apart from the tasks, which are the store's iterations, so they don't overwrite the
 * iterations' own values and a todo's estimate or points changing is picked up on the next recompute */
function getBlockTasks(stores, selectedDate, event, repeat, routine) {
    let { iterationStore, todoStore } = stores;
    let mapped = (event.iterations || []).map(i => iterationStore.getLoadedIterationsWithIDs([i.id])[0] || i);
    let todoIDOf = iteration => iteration.idTodo ?? iteration.todoID;
    let tasks = [];
    let timeEstimates = {};
    let points = {};
    let estimateSources = {};

    // routine.todoIDs comes from the API in the routine's sort order (RoutineTodo.PositionTodo)
    (routine ? routine.todoIDs : []).forEach(idTodo => {
        let todo = todoStore.getItem(idTodo);
        if (!todo) return;

        let repeat_Todo = todo.repeats.find(r => r.routineRepeatID == repeat.id);
        let own = { repeatID: repeat_Todo?.id, eventID: event.id > 0 ? event.id : undefined };
        let iterations = sortAsc(iterationStore.getTodoIterationsOnDate(idTodo, selectedDate), 'attemptedAt')
            .filter(i => isSameBlockIteration(own, i));
        let task = mapped.find(i => todoIDOf(i) == idTodo)
            || iterations.find(i => i.completedAt)
            || iterations[0]
            || iterationStore.newTask(todo, repeat_Todo);

        // The todo's estimate for this routine block, then the todo's own. Default to 15 minutes.
        timeEstimates[taskKey(task)] = repeat_Todo?.timeEstimate || todo.timeEstimate || DEFAULT_TIME_ESTIMATE_MINUTES;
        estimateSources[taskKey(task)] = repeat_Todo?.timeEstimate ? 'routine block' : (todo.timeEstimate ? 'todo' : 'default');

        // The todo's points for this routine block override the task's. An unsaved task uses the todo's current points
        points[taskKey(task)] = repeat_Todo?.points || (task.id < 0 ? todo.points : task.points);

        tasks.push(task);
    });

    // Mapped iterations for todos that aren't in the routine
    mapped.filter(i => !tasks.includes(i) && !tasks.some(t => todoIDOf(t) == todoIDOf(i)))
        .forEach(i => {
            let todo = todoIDOf(i) != null ? todoStore.getItem(todoIDOf(i)) : undefined;
            timeEstimates[taskKey(i)] = todo?.timeEstimate || DEFAULT_TIME_ESTIMATE_MINUTES;
            estimateSources[taskKey(i)] = todo?.timeEstimate ? 'todo' : 'default';
            points[taskKey(i)] = i.points;
            tasks.push(i);
        });

    return { tasks, timeEstimates, points, estimateSources };
}

/* The day's routines from its shown blocks (see getDayBlocks): one per routine, however many block events it has
 * that day, so no task is counted twice. A routine's tasks are its blocks' tasks, one per todo (taskKey). When the
 * same todo is in more than one of its blocks, the task that's furthest along counts: completed, then attempted,
 * then a saved iteration, then a phantom one. Tasks a replan removed from every block aren't counted.
 * Returns [{ key, routine, text, isBlockRoutine, blocks, tasks: [{ key, task, block, points }], done, total }],
 * in order of each routine's first block */
export function getDayRoutines(blocks, isTaskComplete = task => !!task.completedAt) {
    let routines = [];
    [...blocks]
        .sort((a, b) => +new Date(a.event.startAt) - +new Date(b.event.startAt))
        .forEach(block => {
            let key = block.routine ? `routine-${block.routine.id}` : `event-${block.event.text}`;
            let entry = routines.find(r => r.key == key);
            if (!entry) {
                entry = { key, routine: block.routine, text: block.routine ? block.routine.text : block.event.text,
                    isBlockRoutine: !!block.routine?.isBlockRoutine, blocks: [], tasks: [] };
                routines.push(entry);
            }
            entry.blocks.push(block);

            block.tasks.forEach(task => {
                let key = taskKey(task);
                let item = { key, task, block, points: (block.points || {})[key] };
                let index = entry.tasks.findIndex(t => t.key == key);
                if (index < 0) entry.tasks.push(item);
                else if (taskRank(task, isTaskComplete) > taskRank(entry.tasks[index].task, isTaskComplete)) entry.tasks[index] = item;
            });
        });

    routines.forEach(entry => {
        entry.total = entry.tasks.length;
        entry.done = entry.tasks.filter(t => isTaskComplete(t.task)).length;
    });
    return routines;
}

function taskRank(task, isTaskComplete) {
    if (isTaskComplete(task)) return 3;
    if (task.attemptedAt) return 2;
    return task.id > 0 ? 1 : 0;
}
