import { ITEMTYPES } from '../../../../model/constants';

// Same default as the dynamic planner when a todo has no estimate
export const DEFAULT_TIME_ESTIMATE_MINUTES = 15;

export const todoIDOf = iteration => iteration.idTodo ?? iteration.todoID;

/* The routine's todo types: the types a block of it is planned from */
export function blockTodoTypes(routine) {
    return (routine?.types || []).filter(type => type.parentID == ITEMTYPES.TODO);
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
