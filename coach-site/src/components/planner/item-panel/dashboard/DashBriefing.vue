<template>
    <div class="dash-briefing d-flex flex-column">
        <div v-for="row in rows" :key="row.key" class="check d-flex flex-row align-items-center"
             :class="{ clickable: !!row.task }" @click="open(row)">
            <span class="status" :class="row.state">
                <svg v-if="row.state == 'done'" viewBox="0 0 16 16"><path d="M4.5 8.2l2.3 2.3 4.7-4.8" /></svg>
                <svg v-else-if="row.state == 'missed'" viewBox="0 0 16 16"><path d="M5.5 5.5l5 5M10.5 5.5l-5 5" /></svg>
            </span>
            <span class="check-text flex-grow-1">{{ row.text }}</span>
            <span class="check-value" :class="row.state">{{ row.value }}</span>
        </div>
    </div>
</template>

<script>
import { BRIEFING_TODO } from '../../../../model/constants';
import { startOfDay, toShortTimeString } from '../../../../../utility/timeUtility';

const ITEMS = [
    { key: 'briefing', idTodo: BRIEFING_TODO.BRIEFING, text: 'Briefing' },
    { key: 'debriefing', idTodo: BRIEFING_TODO.DEBRIEFING, text: 'Debriefing' },
];

/* The day's briefing and debriefing: [{ key, text, task, state, value }]. task is the day's iteration of the todo
 * (the completed one if there are several), or a phantom task when none has been created yet.
 * state: done, pending (today or later, not done yet) or missed (a past day) */
export function briefingRows(stores, date) {
    let { iterationStore, todoStore } = stores;
    if (!iterationStore) return [];
    let isPast = +startOfDay(date) < +startOfDay(new Date());
    return ITEMS.map(item => {
        let iterations = iterationStore.getTodoIterationsOnDate(item.idTodo, date);
        let todo = todoStore ? todoStore.getItem(item.idTodo) : undefined;
        let task = iterations.find(i => i.completedAt) || iterations[0]
            || (todo ? iterationStore.newTask(todo, (todo.repeats || [])[0]) : undefined);
        let completedAt = task && task.completedAt;
        let state = completedAt ? 'done' : (isPast ? 'missed' : 'pending');
        let value = completedAt ? `Done ${toShortTimeString(completedAt)}` : (isPast ? 'Not done' : 'Not yet');
        return { ...item, text: todo?.text || item.text, task, state, value };
    });
}

/* "1 of 2 done" for the collapsed card */
export function briefingSummary(stores, date) {
    let rows = briefingRows(stores, date);
    if (rows.length == 0) return '';
    return `${rows.filter(r => r.state == 'done').length} of ${rows.length} done`;
}

/* The dashboard's Briefing section (Figma "Briefing — was it briefed and debriefed"): whether the day's Briefing and
 * Debriefing todos were completed. Tapping a row opens its iteration */
export default {
    name: 'DashBriefing',
    data: function () {
        return {
            plannerStore: undefined,
            iterationStore: undefined,
            todoStore: undefined,
            appStore: undefined,
        }
    },
    created: async function() {
        this.plannerStore = (await import('@/store/plannerStore')).usePlannerStore();
        this.iterationStore = (await import('@/store/iterationStore')).useIterationStore();
        this.todoStore = (await import('@/store/todoStore')).useTodoStore();
        this.appStore = (await import('@/store/appStore')).useAppStore();
    },
    computed: {
        selectedDate() {
            return this.plannerStore ? startOfDay(this.plannerStore.selectedDate) : startOfDay(new Date());
        },
        rows() {
            return briefingRows({ iterationStore: this.iterationStore, todoStore: this.todoStore }, this.selectedDate);
        },
    },
    methods: {
        open(row) {
            if (row.task && this.appStore) this.appStore.setSelectedTask(row.task);
        },
    },
}
</script>

<style scoped>
.dash-briefing {
    padding-top: 4px;
}

.check {
    gap: 10px;
    padding: 11px 0;
    border-top: 1px solid #EEF0F2;
}

.check.clickable {
    cursor: pointer;
}

.check-text {
    font-size: 15px;
    font-weight: 500;
}

.check-value {
    font-size: 13px;
    white-space: nowrap;
    color: var(--dash-muted);
}

.check-value.missed {
    color: #D93025;
}

.status {
    display: inline-flex;
    flex-shrink: 0;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: 1px solid #CDD0D5;
    background-color: white;
}

.status.done {
    background-color: var(--dash-green);
    border-color: var(--dash-green-dark);
}

.status.missed {
    border-color: #E8A6A1;
    background-color: #FDF1F0;
}

.status svg {
    width: 100%;
    height: 100%;
    fill: none;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
}

.status.done svg {
    stroke: var(--dash-text);
}

.status.missed svg {
    stroke: #D93025;
}
</style>
