<template>
    <div class="dynamic-planner-panel d-flex flex-column">
        <ReplanForm v-if="isReplanning"
                    :blocks="allBlocks"
                    :selected-date="selectedDate"
                    :todoIDs="replanTodoIDs"
                    :priorityLabels="replanPriorityLabels"
                    :day-plan="dayPlan"
                    @close="isReplanning = false" />
        <template v-else>
        <div class="date-header d-flex flex-column">
            <div class="d-flex flex-row justify-content-between align-items-center">
                <div class="date-label">
                    <span class="relative">{{ isToday ? 'Today' : 'Day' }}</span>
                    <span class="dot">·</span>
                    <span class="date">{{ dateText }}</span>
                </div>
                <div class="cta d-flex flex-row align-items-center">
                    <button class="plan-button" type="button" @click="onPlanClick">
                        <img :src="iconRefreshCw" width="14" height="14" />
                        <span>{{ planButtonText }}</span>
                    </button>
                    <button class="trim-button" type="button" title="Trim" @click="onTrimClick">
                        <img :src="iconTrim" width="14" height="14" />
                    </button>
                </div>
            </div>
            <div class="divider"></div>
        </div>
        <div class="timeline d-flex flex-column">
            <div v-for="block in timeline" :key="block.key" class="time-block d-flex flex-row">
                <div class="time-rail d-flex flex-column align-items-center">
                    <span class="start-time">{{ toNumberTimeString(block.event.startAt) }}</span>
                    <span class="end-time">{{ toNumberTimeString(block.event.endAt) }}</span>
                </div>
                <DyBlockEvent class="flex-grow-1" :block="block" />
            </div>
        </div>
        </template>
    </div>
</template>

<script>
import DyBlockEvent from './DyBlockEvent.vue';
import ReplanForm from './ReplanForm.vue';
import { taskKey } from './replan';
import { toShortWeekdayString, startOfDay, endOfDay, isToday, 
    toNumberTimeString } from '../../../../../utility/timeUtility';
import { sortAsc } from '../../../../../utility';
import { currentKanbanRows } from '@/store/goalStore';
import { EVENTTYPE, PRIORITY_GOAL, ITEMTYPES, TIMEFRAME, KANBAN_COLUMN } from '../../../../model/constants';
import iconRefreshCw from '@/assets/icons/icon-refresh-cw.svg';
import iconTrim from '@/assets/icons/icon-trim.svg';

const DEFAULT_TIME_ESTIMATE_MINUTES = 15;

export default {
    name: 'DynamicPlannerPanel',
    components: { DyBlockEvent, ReplanForm },
    props: {

    },
    data: function () {
        return {
            plannerStore: undefined,
            eventStore: undefined,
            routineStore: undefined,
            todoStore: undefined,
            iterationStore: undefined,
            goalStore: undefined,
            iconRefreshCw,
            iconTrim,
            toNumberTimeString,
            isReplanning: false,
            replanTodoIDs: [],
            replanPriorityLabels: {},
        }
    },
    created: async function() {
        let plannerStore = await import('@/store/plannerStore');
        this.plannerStore = plannerStore.usePlannerStore();
        let eventStore = await import('@/store/eventStore');
        this.eventStore = eventStore.useEventStore();
        let routineStore = await import('@/store/routineStore');
        this.routineStore = routineStore.useRoutineStore();
        let todoStore = await import('@/store/todoStore');
        this.todoStore = todoStore.useTodoStore();
        let iterationStore = await import('@/store/iterationStore');
        this.iterationStore = iterationStore.useIterationStore();
        let goalStore = await import('@/store/goalStore');
        this.goalStore = goalStore.useGoalStore();
        this.fetchBlockEvents();
    },
    computed: {
        selectedDate() {
            return this.plannerStore ? this.plannerStore.selectedDate : undefined;
        },
        isToday() {
            return this.selectedDate ? isToday(this.selectedDate) : true;
        },
        dateText() {
            return this.selectedDate ? toShortWeekdayString(this.selectedDate, true) : '';
        },
        blockRepeats() {
            let blockRepeats = (this.plannerStore) ? this.plannerStore.activeBlockRepeats : [];
            return blockRepeats;
        },
        /* A block is a routine block repeat on the selected day. Its event is the saved block event for that
         * repeat + day, or an unsaved (negative ID) one until it's started. Tasks don't need to be mapped to
         * the event: each routine todo's task is found from that day's iterations.
         * Includes blocks and tasks an approved replan removed; see blocks for what's shown.
         * A replan that split a block saved the rest as a new block event; the tasks it moved are taken out of the
         * split block and put in the new one here (see applySplits) */
        allBlocks() {
            if (!this.selectedDate || !this.routineStore || !this.todoStore || !this.iterationStore) return [];

            let phantomID = -1;
            let blocks = this.blockRepeats.map(repeat => {
                let routine = this.routineStore.routines.find(routine => routine.id == repeat.idRoutine);
                let event = this.blockEvents.find(e => e.idRepeat == repeat.id)
                    || this.newBlockEvent(repeat, routine, phantomID--);
                return {
                    key: `repeat-${repeat.id}`,
                    repeat,
                    event,
                    // A block routine with todo types can be empty until it's planned, so it's still shown
                    hasTodoTypes: (routine?.types || []).some(type => type.parentID == ITEMTYPES.TODO),
                    orderTime: repeatOrderTime(repeat),
                    ...this.getBlockTasks(event, repeat, routine),
                };
            });

            // Saved block events that aren't tied to an active repeat (e.g. created before events stored their repeat)
            this.blockEvents
                .filter(e => !blocks.some(b => b.event === e))
                .forEach(event => blocks.push({ key: `event-${event.id}`, repeat: undefined, event, ...this.getBlockTasks(event),
                    orderTime: repeatOrderTime(this.plannerStore.repeats.find(r => r.id == event.idRepeat)) }));

            applySplits(blocks, this.dayPlan?.splits);
            return blocks.filter(b => b.tasks.length > 0 || b.hasTodoTypes);
        },
        dayPlan() {
            return (this.plannerStore && this.selectedDate) ? this.plannerStore.getDayPlan(this.selectedDate) : undefined;
        },
        // The day's blocks without what the approved replan removed
        blocks() {
            if (!this.dayPlan) return this.allBlocks;
            let removedBlockKeys = new Set(this.dayPlan.removedBlockKeys || []);
            let removedTaskKeys = new Set(this.dayPlan.removedTaskKeys || []);
            return this.allBlocks
                .filter(block => !removedBlockKeys.has(block.key))
                .map(block => ({ ...block, tasks: block.tasks.filter(task => !removedTaskKeys.has(taskKey(task))) }))
                .filter(block => block.tasks.length > 0 || block.hasTodoTypes);
        },
        blockEvents() {
            if (!this.eventStore || !this.selectedDate) return [];
            let start = +startOfDay(this.selectedDate);
            let end = +endOfDay(this.selectedDate);
            let events = this.eventStore.getEvents(start, end, false);
            return events.filter(e => e.id > 0 && e.type && e.type.id == EVENTTYPE.BLOCKROUTINE);
        },
        timeline() {
            return [...this.blocks].sort((a, b) => +new Date(a.event.startAt) - +new Date(b.event.startAt));
        },
        planButtonText() {
            return (this.blockEvents.length === 0 && !this.dayPlan) ? 'Plan' : 'Replan';
        },
    },
    methods: {
        onPlanClick, onTrimClick, fetchBlockEvents, getTodosInOrder, newBlockEvent, getBlockTasks,
    },
    watch: {
        selectedDate() {
            this.isReplanning = false;
            this.fetchBlockEvents();
        }
    }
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

        // The new block takes the split block's place in the day
        if (from.orderTime != null) to.orderTime = from.orderTime;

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

function fetchBlockEvents() {
    if (!this.eventStore || !this.selectedDate) return;
    let start = startOfDay(this.selectedDate);
    let end = endOfDay(this.selectedDate);
    this.eventStore.getEvents(start, end, true);
    // The day's approved replan: what it removed, its block order and its splits
    if (this.plannerStore) this.plannerStore.fetchDayPlan(this.selectedDate);
    // The day's iterations, so tasks can find matching iterations (incl. ones scheduled to a time)
    if (this.iterationStore) this.iterationStore.getIterationsInRange(+start, +end);
}

/* Unsaved block event for a repeat on the selected day. It's created when it's started or a task is completed */
function newBlockEvent(repeat, routine, id) {
    const [sh, sm] = repeat.startTime.split(':').map(Number);
    let startAt = startOfDay(this.selectedDate);
    startAt.setHours(sh, sm, 0, 0);

    let endAt;
    if (repeat.endTime) {
        const [eh, em] = repeat.endTime.split(':').map(Number);
        endAt = startOfDay(this.selectedDate);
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
 * mapped to the event, its iteration completed that day, any iteration that day, or a new unsaved task.
 * Returns { tasks, timeEstimates, points, estimateSources }: these map each task's key (taskKey) to its minutes,
 * points, and where the minutes came from ('routine block', 'todo' or 'default'). They're kept apart from the tasks, which are the store's iterations, so they don't overwrite the
 * iterations' own values and a todo's estimate or points changing is picked up on the next recompute */
function getBlockTasks(event, repeat, routine) {
    let mapped = (event.iterations || []).map(i => this.iterationStore.getLoadedIterationsWithIDs([i.id])[0] || i);
    let todoIDOf = iteration => iteration.idTodo ?? iteration.todoID;
    let tasks = [];
    let timeEstimates = {};
    let points = {};
    let estimateSources = {};

    // routine.todoIDs comes from the API in the routine's sort order (RoutineTodo.PositionTodo)
    (routine ? routine.todoIDs : []).forEach(idTodo => {
        let todo = this.todoStore.getItem(idTodo);
        if (!todo) return;

        let repeat_Todo = todo.repeats.find(r => r.routineRepeatID == repeat.id);
        let iterations = sortAsc(this.iterationStore.getTodoIterationsOnDate(idTodo, this.selectedDate), 'attemptedAt');
        let task = mapped.find(i => todoIDOf(i) == idTodo)
            || iterations.find(i => i.completedAt)
            || iterations[0]
            || this.iterationStore.newTask(todo, repeat_Todo);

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
            let todo = todoIDOf(i) != null ? this.todoStore.getItem(todoIDOf(i)) : undefined;
            timeEstimates[taskKey(i)] = todo?.timeEstimate || DEFAULT_TIME_ESTIMATE_MINUTES;
            estimateSources[taskKey(i)] = todo?.timeEstimate ? 'todo' : 'default';
            points[taskKey(i)] = i.points;
            tasks.push(i);
        });

    return { tasks, timeEstimates, points, estimateSources };
}

/* Opens the Replan form with the todos' priority order. The form proposes the plan and saves it on approve */
async function onPlanClick() {
    let { todoIDs, labels } = await this.getTodosInOrder();
    this.replanTodoIDs = todoIDs;
    this.replanPriorityLabels = labels;
    this.isReplanning = true;
}

/* Todo IDs in priority order, from the priority goals' Day lanes: primary, then secondary, then tertiary, each in
 * lane order. A lane is each item's newest kanban row that's open and Active in the Day timeframe (as the priority
 * goal panel shows it). A todo in the lane counts as itself; a goal counts as its todos and its sub-goals' todos.
 * Returns { todoIDs, labels }, labels by todo ID saying where its priority came from (for Replan's Details) */
async function getTodosInOrder() {
    if (!this.goalStore) return { todoIDs: [], labels: {} };

    let todoIDs = [];
    let labels = {};
    let priorities = [['PRIMARY', 'Primary'], ['SECONDARY', 'Secondary'], ['TERTIARY', 'Tertiary']];
    let rowsByPriority = await Promise.all(priorities.map(([key]) => this.goalStore.getGoalKanban(PRIORITY_GOAL[key])));

    priorities.forEach(([, name], index) => {
        let lane = Object.values(currentKanbanRows(rowsByPriority[index] || []))
            .filter(row => !row.dateRemoved && row.idColumn == KANBAN_COLUMN.ACTIVE && row.idTimeframe == TIMEFRAME.DAY)
            .sort((a, b) => a.positionDescendant - b.positionDescendant);

        lane.forEach((row, position) => {
            let isGoal = row.idType == ITEMTYPES.GOAL;
            let ids = isGoal ? this.goalStore.getDescendantIDs(row.idItem).todoIDs
                : (row.idType == ITEMTYPES.TODO ? [row.idItem] : []);
            let goal = isGoal ? this.goalStore.getItem(row.idItem) : undefined;
            ids.forEach(id => {
                if (labels[id]) return;
                todoIDs.push(id);
                labels[id] = { priority: name, position: position + 1, goal: goal ? goal.text : undefined };
            });
        });
    });

    return { todoIDs, labels };
}

function onTrimClick() {
    // TODO: no behavior specified for Trim yet.
}
</script>

<style scoped>
.dynamic-planner-panel {
    text-align: start;
    padding: 12px 20px;
}

.date-label {
    font-size: 14px;
}

.date-label .relative {
    font-weight: 500;
    color: #3B5BDB;
}

.date-label .dot {
    margin: 0 6px;
    color: #9CA3AF;
}

.date-label .date {
    font-weight: 400;
    color: #374151;
}

.cta {
    gap: 4px;
}

.cta button {
    display: flex;
    flex-direction: row;
    align-items: center;
    border: none;
    border-radius: 14px;
    background-color: transparent;
}

.plan-button {
    gap: 5px;
    padding: 4px 12px 4px 10px;
    font-size: 12px;
    font-weight: 500;
    color: #3B5BDB;
    background-color: #EEF2FF !important;
}

.plan-button:hover {
    background-color: #E0E7FF !important;
}

.trim-button {
    padding: 5px;
}

.trim-button:hover {
    background-color: #F3F4F6 !important;
}

.divider {
    height: 1px;
    background-color: #E5E7EB;
    margin-top: 12px;
}

.timeline {
    margin-top: 16px;
    gap: 24px;
}

.time-block {
    gap: 12px;
}

.time-rail {
    width: 32px;
    flex-shrink: 0;
    font-size: 11px;
    color: #6B7280;
    text-align: center;
}

.start-time {
    font-weight: 600;
}

.end-time {
    opacity: 0.7;
}
</style>
