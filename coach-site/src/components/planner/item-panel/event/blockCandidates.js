import { ITEMTYPES, BLOCKTYPE } from '../../../../model/constants';

// Same default as the dynamic planner when a todo has no estimate
export const DEFAULT_TIME_ESTIMATE_MINUTES = 15;

export const todoIDOf = iteration => iteration.idTodo ?? iteration.todoID;

/* The routine's block types: the types a block of it is planned from. They share the routine's types with its kinds
 * (task routine, block routine, ...), which are the Routine type's children */
export function blockTodoTypes(routine) {
    return (routine?.types || []).filter(type => type.parentID != ITEMTYPES.ROUTINE);
}

/* Every type a block can be planned from: BLOCKTYPE.ROOT's descendants at any depth, depth first.
 * [{ id, text, path }], path is the parents below the root ("Physical Activity") for nested types */
export function blockTypeOptions(universalStore) {
    if (!universalStore?.typesLoaded) return [];
    let options = [];
    let seen = new Set();
    let visit = (parentID, path) => (universalStore.typesByParent[parentID] || []).forEach(type => {
        if (seen.has(type.id)) return;
        seen.add(type.id);
        options.push({ id: type.id, text: type.text, path: path.join(' › ') });
        visit(type.id, [...path, type.text]);
    });
    visit(BLOCKTYPE.ROOT, []);
    return options;
}

/* The todo's own repeat (not a routine block's), so a task planned from it is that repeat's task */
export function ownRepeat(todo) {
    return (todo.repeats || []).find(repeat => !repeat.routineRepeatID && !repeat.isRoutineRepeat);
}

/* "Primary · Charisma University" */
export function priorityText(label) {
    return label.goal ? `${label.priority} · ${label.goal}` : `${label.priority} goal`;
}

/* The minutes the routine's own todos take in a block of the repeat */
export function fixedTodoMinutes(routine, repeat, todoStore) {
    return (routine?.todoIDs || []).reduce((sum, idTodo) => {
        let todo = todoStore.getItem(idTodo);
        if (!todo) return sum;
        let repeat_Todo = (todo.repeats || []).find(r => r.routineRepeatID == repeat?.id);
        return sum + (repeat_Todo?.timeEstimate || todo.timeEstimate || DEFAULT_TIME_ESTIMATE_MINUTES);
    }, 0);
}

/* Todos of the block's types that could go in a block on the day: not the routine's todos, not in excludeTodoIDs (e.g.
 * already in the block), not done that day. Real when the todo has an open iteration that day (it can be moved here or a
 * new task added), otherwise phantom: its task is made when it's planned, as its own repeat's task when it has one.
 * Ranked by priority ({ todoIDs, labels } from getTodosInOrder): priority goals' todos first, then by type and name */
export function getBlockCandidates({ todoStore, iterationStore, routine, day, priority, excludeTodoIDs = [] }) {
    let types = blockTodoTypes(routine);
    if (!todoStore || !iterationStore || !day || types.length == 0) return [];
    let typeIDs = types.map(type => type.id);
    let fixedIDs = routine?.todoIDs || [];
    priority = priority || { todoIDs: [], labels: {} };
    return todoStore.todos
        .filter(todo => typeIDs.includes(todo.typeID) && !todo.isDeleted && !fixedIDs.includes(todo.id) && !excludeTodoIDs.includes(todo.id))
        .map(todo => {
            let dayIterations = iterationStore.getTodoIterationsOnDate(todo.id, day);
            if (dayIterations.some(i => i.completedAt)) return undefined;
            let iteration = dayIterations.find(i => i.id > 0 && !i.attemptedAt);
            let repeat = ownRepeat(todo);
            let type = types.find(type => type.id == todo.typeID);
            let source = iteration ? 'Already planned that day' : (repeat ? 'From a repeat' : 'New task');
            let label = priority.labels[todo.id];
            let rank = priority.todoIDs.indexOf(todo.id);
            return {
                todo, iteration, repeat,
                isPhantom: !iteration,
                minutes: todo.timeEstimate || DEFAULT_TIME_ESTIMATE_MINUTES,
                meta: [label ? priorityText(label) : undefined, type.text, source].filter(x => x).join(' · '),
                rank: rank < 0 ? Infinity : rank,
                typeIndex: typeIDs.indexOf(todo.typeID),
            };
        })
        .filter(candidate => candidate)
        .sort((a, b) => (a.rank - b.rank) || a.typeIndex - b.typeIndex || a.todo.text.localeCompare(b.todo.text));
}

/* Todos that already have a task on another day of the sprint (start..end) that counts: done, or not over yet. A task
 * that ended without being completed was missed, so its todo can be suggested again. Tasks in events (blocks included)
 * aren't in the store's range lookup, so the events' tasks are read too */
export function sprintPlannedTodoIDs({ iterationStore, events = [], start, end, day, now = new Date() }) {
    if (!iterationStore || !start || !end || !day) return [];
    let dayKey = new Date(day).toDateString();
    let byID = new Map();
    events.filter(event => event.startAt && +new Date(event.startAt) >= +start && +new Date(event.startAt) <= +end)
        .forEach(event => (event.iterations || []).forEach(iteration => byID.set(iteration.id, iteration)));
    iterationStore.getIterationsInRange(+start, +end).forEach(iteration => byID.set(iteration.id, iteration));
    return [...byID.values()]
        .filter(iteration => iteration.id > 0 && iteration.startAt && new Date(iteration.startAt).toDateString() != dayKey)
        .filter(iteration => iteration.completedAt || +new Date(iteration.endAt || iteration.startAt) > +now)
        .map(iteration => todoIDOf(iteration) ?? iterationStore.getLoadedIterationsWithIDs([iteration.id])[0]?.idTodo)
        .filter(idTodo => idTodo != null);
}

/* The dynamic plan for open minutes: candidates taken in order while they fit */
export function dynamicFill(candidates, openMinutes) {
    let picked = [];
    let left = openMinutes;
    candidates.forEach(candidate => {
        if (candidate.minutes <= left) {
            picked.push(candidate);
            left -= candidate.minutes;
        }
    });
    return picked;
}
