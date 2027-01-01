<template>
    <div class="dynamic-planner-panel d-flex flex-column">
        <ReplanForm v-if="isReplanning"
                    :blocks="allBlocks"
                    :busy="busyTimes"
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
import { getDayBlocks, fetchDayBlocks, getBusyTimes } from './dayBlocks';
import { toShortWeekdayString, isToday, toNumberTimeString } from '../../../../../utility/timeUtility';
import { getTodosInOrder as todosInOrder } from './todosInOrder';
import iconRefreshCw from '@/assets/icons/icon-refresh-cw.svg';
import iconTrim from '@/assets/icons/icon-trim.svg';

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
        /* The day's blocks, including what an approved replan removed (see getDayBlocks in dayBlocks.js) */
        allBlocks() {
            return this.dayBlocks.allBlocks;
        },
        dayPlan() {
            return (this.plannerStore && this.selectedDate) ? this.plannerStore.getDayPlan(this.selectedDate) : undefined;
        },
        // The day's blocks without what the approved replan removed
        blocks() {
            return this.dayBlocks.blocks;
        },
        blockEvents() {
            return this.dayBlocks.blockEvents;
        },
        dayBlocks() {
            return getDayBlocks(this.stores, this.selectedDate);
        },
        // What's already on the day's calendar outside the blocks, which a replan plans around
        busyTimes() {
            return getBusyTimes(this.stores, this.selectedDate);
        },
        stores() {
            return { plannerStore: this.plannerStore, eventStore: this.eventStore, routineStore: this.routineStore,
                todoStore: this.todoStore, iterationStore: this.iterationStore };
        },
        timeline() {
            return [...this.blocks].sort((a, b) => +new Date(a.event.startAt) - +new Date(b.event.startAt));
        },
        planButtonText() {
            return (this.blockEvents.length === 0 && !this.dayPlan) ? 'Plan' : 'Replan';
        },
    },
    methods: {
        onPlanClick, onTrimClick, getTodosInOrder,
        fetchBlockEvents() {
            fetchDayBlocks(this.stores, this.selectedDate);
        },
    },
    watch: {
        selectedDate() {
            this.isReplanning = false;
            this.fetchBlockEvents();
        }
    }
}

/* Opens the Replan form with the todos' priority order. The form proposes the plan and saves it on approve */
async function onPlanClick() {
    let { todoIDs, labels } = await this.getTodosInOrder();
    this.replanTodoIDs = todoIDs;
    this.replanPriorityLabels = labels;
    this.isReplanning = true;
}

/* Todo IDs in priority order, from the priority goals' Day lanes (shared with the block event panel) */
function getTodosInOrder() {
    return todosInOrder(this.goalStore);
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
