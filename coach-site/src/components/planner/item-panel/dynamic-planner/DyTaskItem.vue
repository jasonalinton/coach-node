<template>
    <div class="dp-task-item d-flex flex-row justify-content-between align-items-center" :data-iteration-id="`${iterationId}`">
        <div class="d-flex flex-row align-items-center flex-grow-1 gap-3">
            <div class="status-icon" :class="status" @click="onStatusClick">
                <img v-if="status === 'incomplete'" :src="iconStatusIncomplete" class="status-img" />
                <img v-else-if="status === 'complete'" :src="iconStatusCheck" class="check-img" />
                <div v-else-if="status === 'partial'" class="minus-line"></div>
            </div>
            <div class="d-flex" :class="{ 'flex-column': taskPoints }">
                <span v-if="taskPoints" class="points">{{ taskPoints }} pts</span>
                <span class="text" @click="onTextClick" @dblclick="onTextDblClick">{{ text }}</span>
            </div>
        </div>
        <div v-if="showDelete" class="button-group">
            <div class="delete-button" @click="onDelete">
                <img :src="iconDeleteX" width="13" height="13" />
            </div>
        </div>
    </div>
</template>

<script>
import iconStatusIncomplete from '@/assets/icons/icon-status-incomplete.svg';
import iconStatusCheck from '@/assets/icons/icon-status-check.svg';
import iconDeleteX from '@/assets/icons/icon-delete-x.svg';
import { startOfDay, endOfDay } from '../../../../../utility/timeUtility';

export default {
    name: 'DyTaskItem',
    components: {  },
    props: {
        iterationId: { type: Number },
        // The task's points in its block (the routine block's points for the todo can override the iteration's)
        points: { type: Number, default: undefined },
        // Resolves to the block's saved event (creating it if needed) so completed iterations can be mapped to it
        saveEvent: { type: Function },
        // Hide delete where removing the row shouldn't delete the iteration (e.g. a task planned into a block from its types)
        showDelete: { type: Boolean, default: true },
    },
    data: function () {
        return {
            todoStore: undefined,
            iterationStore: undefined,
            eventStore: undefined,
            appStore: undefined,
            plannerStore: undefined,
            clickTimer: null,
            iconStatusIncomplete,
            iconStatusCheck,
            iconDeleteX,
        }
    },
    created: async function() {
        let todoStore = await import('@/store/todoStore');
        this.todoStore = todoStore.useTodoStore();
        let iterationStore = await import('@/store/iterationStore');
        this.iterationStore = iterationStore.useIterationStore();
        let eventStore = await import('@/store/eventStore');
        this.eventStore = eventStore.useEventStore();
        let appStore = await import('@/store/appStore');
        this.appStore = appStore.useAppStore();
        let plannerStore = await import('@/store/plannerStore');
        this.plannerStore = plannerStore.usePlannerStore();
    },
    computed: {
        selectedDate() {
            return this.plannerStore ? this.plannerStore.selectedDate : undefined;
        },
        iteration() {
            // if (this.phantomTask) {
            //     let iteraton = {
            //         text: this.phantomTask.text,
            //         points: this.phantomTask.points
            //     };
            //     return iteration;
            // }
            if (this.iterationStore) {
                // Read-only lookup: DyBlockEvent batch-fetches its tasks' iterations when it expands
                let iteration = this.iterationStore.getLoadedIterationsWithIDs([this.iterationId])[0];
                return iteration;
            }
        },
        taskPoints() {
            if (this.points != null) return this.points;
            return this.iteration ? this.iteration.points : undefined;
        },
        text() {
            if (this.iteration && !this.iteration.text) {
                let todo = this.todoStore.getItem(this.iteration.idTodo);
                return todo ? todo.text : "";
            }
            return this.iteration ? this.iteration.text : "";
        },
        idTodo() {
            return this.iteration ? (this.iteration.idTodo ?? this.iteration.todoID) : undefined;
        },
        /* The todo's iterations on the selected day, including ones scheduled to a specific time */
        dayIterations() {
            if (!this.iterationStore || !this.selectedDate || this.idTodo == null) return [];
            return this.iterationStore.getTodoIterationsOnDate(this.idTodo, this.selectedDate);
        },
        status() {
            if (!this.iteration) return 'incomplete';
            if (this.iteration.completedAt || this.dayIterations.some(i => i.completedAt)) return 'complete';
            if (this.iteration.attemptedAt) return 'partial';
            return 'incomplete';
        },
    },
    methods: {
        markComplete, markIncomplete, onStatusClick,
        openTaskForm, openTodoForm, onTextClick, onTextDblClick,
        onDelete,
    },
}

/* When to log a completion: now when viewing today. On another day, when the block ended (or the day's edge when
 * the block's time isn't known), kept within that day, so it counts for the day being viewed, not today */
function logTime(selectedDate, event) {
    let now = new Date();
    let dayStart = startOfDay(selectedDate);
    let dayEnd = endOfDay(selectedDate);
    if (+now >= +dayStart && +now <= +dayEnd) return now;
    let at = (event && event.endAt) ? new Date(event.endAt) : (+now < +dayStart ? dayStart : dayEnd);
    return new Date(Math.min(Math.max(+at, +dayStart), +dayEnd));
}

async function markComplete() {
    let iteration = this.iteration;
    let event = this.saveEvent ? await this.saveEvent() : undefined;
    let at = logTime(this.selectedDate, event).toJSON();
    iteration.attemptedAt = at;
    iteration.completedAt = at;

    if (iteration.id < 0) {
        this.iterationStore.completeRepeatIteration(this.idTodo, iteration.repeatID, null, this.taskPoints, at, 
            this.selectedDate, this.selectedDate, event?.id);
    } else {
        this.iterationStore.toggleCompletion(iteration.id, at, at);
        // Map it to the block event, unless it's already mapped to an event
        if (event && iteration.eventID == null) {
            this.eventStore.mapIterationToEvent(event.id, iteration.id);
        }
    }
}

function markIncomplete() {
    // Shown complete because of another matching iteration that day, rather than this task
    if (!this.iteration.completedAt) return;
    this.iteration.attemptedAt = null;
    this.iteration.completedAt = null;
    this.iterationStore.toggleCompletion(this.iteration.id, this.iteration.attemptedAt, this.iteration.completedAt);
}

function onStatusClick() {
    if (this.status === 'incomplete') this.markComplete();
    else if (this.status === 'complete') this.markIncomplete();
}

function openTaskForm() {
    this.appStore.setSelectedTask(this.iteration);
}

function openTodoForm() {
    this.appStore.selectTodoForm(this.idTodo);
}

function onTextClick() {
    if (this.clickTimer) return;
    this.clickTimer = setTimeout(() => {
        this.openTaskForm();
        this.clickTimer = null;
    }, 250);
}

function onTextDblClick() {
    clearTimeout(this.clickTimer);
    this.clickTimer = null;
    this.openTodoForm();
}

function onDelete() {
    this.iterationStore.deleteIteration(this.iteration.id);
}
</script>

<style scoped>
.dp-task-item {
    background-color: #F9FAFB;
    user-select: none;
    padding: 4px 0px;
    gap: 12px;
}

.dp-task-item:hover {
    background-color: #F5F5F5;
}

.status-icon {
    width: 18px;
    height: 18px;
    border-radius: 9px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
}

.status-icon.incomplete,
.status-icon.complete {
    cursor: pointer;
}

.status-icon.complete {
    background-color: #10B981;
}

.status-icon.partial {
    background-color: #F59E0B;
}

.status-img {
    width: 18px;
    height: 18px;
}

.check-img {
    width: 10px;
    height: 10px;
}

.minus-line {
    width: 8px;
    height: 2px;
    border-radius: 1px;
    background-color: white;
}

.points {
    font-size: 11px;
    font-style: italic;
    color: #4B5563;
}

.text {
    font-size: 13px;
    color: #4B5563;
}

.text:hover {
    text-decoration: underline;
    cursor: pointer;
}

.button-group {
    visibility: hidden;
    margin: 0px 8px;
}

.dp-task-item:hover .button-group {
    visibility: visible;
}

.delete-button {
    width: 24px;
    height: 24px;
    border-radius: 8px;
    background-color: white;
    border: 1px solid #DDE3DF;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
}
</style>
