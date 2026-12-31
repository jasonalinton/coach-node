<template>
    <div class="dash-routines d-flex flex-column">
        <span v-if="routines.length == 0" class="empty">No routines today</span>
        <div v-for="routine in routines" :key="routine.key" class="routine d-flex flex-column">
            <div class="routine-top d-flex flex-row align-items-center" @click="toggle(routine)">
                <div class="names d-flex flex-column flex-grow-1">
                    <span class="routine-name">{{ routine.text }}</span>
                    <span class="routine-meta">{{ routine.isBlockRoutine ? 'Block' : 'Routine' }} · {{ routine.done }}/{{ routine.total }} done</span>
                </div>
                <!-- Verification isn't saved yet: it only toggles here -->
                <button class="verification d-flex flex-row align-items-center" type="button"
                        :class="{ verified: verified[routine.key] }"
                        @click.stop="verified[routine.key] = !verified[routine.key]">
                    <span>{{ verified[routine.key] ? 'Verified' : 'Verify' }}</span>
                    <span class="status" :class="{ verified: verified[routine.key] }">
                        <svg v-if="verified[routine.key]" viewBox="0 0 16 16"><path d="M4.5 8.2l2.3 2.3 4.7-4.8" /></svg>
                    </span>
                </button>
            </div>

            <!-- One dot per task: filled when done -->
            <div class="dots d-flex flex-row flex-wrap" @click="toggle(routine)">
                <span v-for="item in routine.tasks" :key="item.key" class="dot" :class="{ done: isComplete(item.task) }"
                      :title="taskText(item.task)"></span>
            </div>

            <!-- Expanded: the routine's events and its tasks to check off -->
            <div v-if="expanded[routine.key]" class="routine-detail d-flex flex-column">
                <div class="events d-flex flex-row flex-wrap align-items-center">
                    <button v-for="block in routine.blocks" :key="block.key" class="event-chip" type="button"
                            :class="{ phantom: block.event.id < 0 }" title="Open event"
                            @click="openEventForm(block)">
                        {{ timeRange(block.event) }}
                    </button>
                </div>
                <div v-for="item in routine.tasks" :key="item.key" class="task d-flex flex-row align-items-center"
                     :class="{ done: isComplete(item.task), phantom: item.task.id < 0 }">
                    <span class="status task-status" :class="{ verified: isComplete(item.task), partial: isPartial(item.task) }"
                          @click="toggleTask(item)">
                        <svg v-if="isComplete(item.task)" viewBox="0 0 16 16"><path d="M4.5 8.2l2.3 2.3 4.7-4.8" /></svg>
                        <span v-else-if="isPartial(item.task)" class="minus"></span>
                    </span>
                    <span class="task-text flex-grow-1" title="Open iteration" @click="openIterationForm(item)">{{ taskText(item.task) }}</span>
                    <span v-if="item.points" class="task-points">{{ item.points }} pts</span>
                </div>
            </div>
        </div>
    </div>
</template>

<script>
import { completeTask, uncompleteTask, isTaskComplete, saveBlockEvent } from '../dynamic-planner/taskCompletion';
import { toNumberTimeString } from '../../../../../utility/timeUtility';

/* The day's routines in the dashboard's Routines section: each routine once, with its tasks as dots (see
 * getDayRoutines). A routine expands to check off its tasks, open its events and open a task's iteration */
export default {
    name: 'DashRoutines',
    props: {
        // From getDayRoutines
        routines: { type: Array, default: () => [] },
    },
    data: function () {
        return {
            appStore: undefined,
            eventStore: undefined,
            iterationStore: undefined,
            todoStore: undefined,
            plannerStore: undefined,
            expanded: {},
            verified: {},
        }
    },
    created: async function() {
        this.appStore = (await import('@/store/appStore')).useAppStore();
        this.eventStore = (await import('@/store/eventStore')).useEventStore();
        this.iterationStore = (await import('@/store/iterationStore')).useIterationStore();
        this.todoStore = (await import('@/store/todoStore')).useTodoStore();
        this.plannerStore = (await import('@/store/plannerStore')).usePlannerStore();
    },
    computed: {
        selectedDate() {
            return this.plannerStore ? this.plannerStore.selectedDate : undefined;
        },
    },
    methods: {
        toggle(routine) {
            this.expanded[routine.key] = !this.expanded[routine.key];
            if (this.expanded[routine.key]) this.fetchIterations(routine);
        },
        /* Tasks mapped to an event may only be stubs until their iterations load */
        fetchIterations(routine) {
            let ids = routine.tasks.map(item => item.task.id).filter(id => id > 0);
            if (ids.length > 0 && this.iterationStore) this.iterationStore.getIterationsWithIDs(ids);
        },
        isComplete(task) {
            return isTaskComplete(this.iterationStore, task, this.selectedDate);
        },
        isPartial(task) {
            return !this.isComplete(task) && !!task.attemptedAt;
        },
        taskText(task) {
            if (task.text) return task.text;
            if (!this.todoStore) return '';
            let todo = this.todoStore.getItem(task.idTodo ?? task.todoID);
            return todo ? todo.text : '';
        },
        toggleTask(item) {
            if (!this.iterationStore || !this.eventStore) return;
            if (this.isComplete(item.task)) {
                uncompleteTask(this.iterationStore, item.task);
            } else {
                completeTask({ iterationStore: this.iterationStore, eventStore: this.eventStore }, item.task, {
                    points: item.points,
                    selectedDate: this.selectedDate,
                    saveEvent: () => saveBlockEvent(this.eventStore, item.block),
                });
            }
        },
        // TODO: open the new event form once it's designed (the current one for now)
        openEventForm(block) {
            this.appStore.setSelectedEvent(block.event);
        },
        // TODO: open the new iteration form once it's designed (the current one for now)
        openIterationForm(item) {
            this.appStore.setSelectedTask(item.task, { saveEvent: () => saveBlockEvent(this.eventStore, item.block) });
        },
        timeRange(event) {
            return `${toNumberTimeString(event.startAt)} – ${toNumberTimeString(event.endAt)}`;
        },
    },
}
</script>

<style scoped>
.dash-routines {
    padding-top: 4px;
}

.empty {
    padding: 12px 0 4px;
    font-size: 14px;
    color: var(--dash-muted);
}

.routine {
    gap: 8px;
    padding: 12px 0;
    border-top: 1px solid #ECEEF1;
}

.routine:first-child {
    border-top: none;
}

.routine-top,
.dots {
    cursor: pointer;
}

.names {
    min-width: 0;
}

.routine-name {
    font-size: 16px;
    line-height: 20px;
    font-weight: 500;
}

.routine-meta {
    font-size: 13px;
    line-height: 18px;
    color: var(--dash-muted);
}

.verification {
    gap: 8px;
    padding: 0;
    border: none;
    background: none;
    font-size: 14px;
    font-weight: 500;
    color: var(--dash-faint);
}

.verification.verified {
    color: var(--dash-green-text);
}

.dots {
    gap: 6px;
}

.dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    border: 1px solid #D5D8DD;
    background-color: white;
}

.dot.done {
    background-color: var(--dash-green);
    border-color: var(--dash-green-dark);
}

/* Expanded routine */
.routine-detail {
    gap: 2px;
    margin-top: 4px;
}

.events {
    gap: 6px;
    margin-bottom: 4px;
}

.event-chip {
    height: 24px;
    padding: 0 10px;
    border-radius: 12px;
    border: 1px solid var(--dash-border);
    background-color: #F7F8FA;
    font-size: 12px;
    font-weight: 500;
    color: var(--dash-muted);
}

.event-chip.phantom {
    border-style: dashed;
}

.event-chip:hover {
    color: var(--dash-text);
    border-color: #CDD0D5;
}

.task {
    gap: 10px;
    min-height: 34px;
    padding: 0 4px;
    border-radius: 8px;
}

.task:hover {
    background-color: #F7F8FA;
}

.task-status {
    cursor: pointer;
    align-items: center;
    justify-content: center;
}

.task-status.partial {
    border-color: var(--dash-green-dark);
}

.minus {
    width: 8px;
    height: 2px;
    border-radius: 1px;
    background-color: var(--dash-green-dark);
}

.task-text {
    min-width: 0;
    font-size: 14px;
    line-height: 18px;
    cursor: pointer;
}

.task.done .task-text {
    color: var(--dash-muted);
}

.task-points {
    flex-shrink: 0;
    font-size: 12px;
    color: var(--dash-faint);
}

/* Status circle (same as DashboardV3's) */
.status {
    display: inline-flex;
    flex-shrink: 0;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: 1px solid #CDD0D5;
    background-color: white;
}

.status.verified {
    background-color: var(--dash-green);
    border-color: var(--dash-green-dark);
}

.status svg {
    width: 100%;
    height: 100%;
    fill: none;
    stroke: var(--dash-text);
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
}
</style>
