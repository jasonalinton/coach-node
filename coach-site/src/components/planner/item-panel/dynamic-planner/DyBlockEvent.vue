<template>
    <div class="dp-block-event d-flex flex-column" :class="phase" :data-event-id="eventId">
        <div class="progress-edge" :style="edgeStyle"></div>
        <div class="header d-flex flex-row align-items-center">
            <div class="title d-flex flex-column flex-grow-1">
                <span class="text" @click="openEventForm">{{ event ? event.text : '' }}</span>
                <span v-if="statusText" class="status" :class="{ [band?.name]: phase == 'ended' }">{{ statusText }}</span>
            </div>
            <span class="points" :class="band?.name" @click="onPointsClick">{{ points.text }}</span>
            <button v-if="action" class="action-button" type="button" @click.stop="action.run">{{ action.text }}</button>
            <div v-if="eventId > 0" class="delete-button" @click="onDeleteEvent">
                <img :src="iconDeleteX" width="13" height="13" />
            </div>
        </div>
        <div v-if="isExpanded" class="task-list d-flex flex-column">
            <DyTaskItem v-for="task in tasks" :key="task.idTodo ?? task.id" :iteration-id="task.id" 
                        :points="blockTaskPoints(block, task)" :save-event="saveEvent" />
        </div>
    </div>
</template>

<script>
import DyTaskItem from './DyTaskItem.vue';
import { blockTaskPoints, progressBand, progressEdgeStyle, taskKey } from './replan';
import { dayPlanDate } from '@/store/plannerStore';
import iconDeleteX from '@/assets/icons/icon-delete-x.svg';
import { EVENTTYPE } from '../../../../model/constants';
import { isToday } from '../../../../../utility/timeUtility';

export default {
    name: 'DyBlockEvent',
    components: { DyTaskItem },
    props: {
        // { repeat, event, tasks } from DynamicPlannerPanel
        block: { type: Object, required: true },
    },
    data: function () {
        return {
            eventStore: undefined,
            appStore: undefined,
            iterationStore: undefined,
            isExpanded: false,
            isStartingAgain: false,
            plannerStore: undefined,
            iconDeleteX,
            blockTaskPoints,
        }
    },
    created: async function() {
        let eventStore = await import('@/store/eventStore');
        this.eventStore = eventStore.useEventStore();
        let appStore = await import('@/store/appStore');
        this.appStore = appStore.useAppStore();
        let iterationStore = await import('@/store/iterationStore');
        this.iterationStore = iterationStore.useIterationStore();
        let plannerStore = await import('@/store/plannerStore');
        this.plannerStore = plannerStore.usePlannerStore();
    },
    computed: {
        event() {
            return this.block.event;
        },
        eventId() {
            return this.event ? this.event.id : undefined;
        },
        isViewingToday() {
            let selectedDate = this.plannerStore ? this.plannerStore.selectedDate : undefined;
            return !selectedDate || isToday(selectedDate);
        },
        // The planner's clock, which ticks every minute
        now() {
            return (this.plannerStore && this.plannerStore.currentTime) || new Date();
        },
        // Started: the event is saved (Start, or a task logged saves it) or a task in it was logged
        hasStarted() {
            return (!!this.event && this.event.id > 0) || this.tasks.some(t => t.completedAt || t.attemptedAt);
        },
        /* notStarted: before its time, or in its time but not started. inProgress: in its time and started.
         * ended: its time is over (End sets the end to now) */
        phase() {
            if (!this.event) return 'notStarted';
            let now = +this.now;
            if (now >= +new Date(this.event.endAt)) return 'ended';
            if (now >= +new Date(this.event.startAt) && this.hasStarted) return 'inProgress';
            return 'notStarted';
        },
        // Progress band of the points earned (see progressBand); none before the block has started
        band() {
            if (this.phase == 'notStarted') return undefined;
            return progressBand(this.points.actual, this.points.potential);
        },
        edgeStyle() {
            return progressEdgeStyle(this.band && this.points.actual > 0 ? this.band : undefined);
        },
        // Its time is over and it never started
        isMissed() {
            return this.phase == 'ended' && !this.hasStarted;
        },
        // How long it's been going, or how long it ran. No clock times: the time rail shows those
        statusText() {
            if (!this.event) return '';
            let start = +new Date(this.event.startAt);
            if (this.phase == 'inProgress') return `In progress · ${formatMinutes((+this.now - start) / 60000)}`;
            if (this.phase == 'ended') {
                if (this.isMissed) return 'Missed';
                return `Ended · ${formatMinutes((+new Date(this.event.endAt) - start) / 60000)}`;
            }
            return '';
        },
        // The one action, shown on hover. Only today: Start and End use the current time, which would move a block
        // on another day to today. A missed block can still be started: it moves to now, keeping its length
        action() {
            if (!this.isViewingToday) return undefined;
            if (this.phase == 'notStarted' || this.isMissed) return { text: 'Start', run: this.onStart };
            if (this.phase == 'inProgress') return { text: 'End', run: this.onEnd };
            if (this.phase == 'ended' && this.incompleteTasks.length > 0) return { text: 'Start again', run: this.onStartAgain };
            return undefined;
        },
        tasks() {
            return this.block.tasks;
        },
        incompleteTasks() {
            return this.tasks.filter(t => !t.completedAt);
        },
        points() {
            let actual = 0;
            let potential = 0;
            this.tasks.forEach(t => {
                let points = blockTaskPoints(this.block, t);
                if (points) {
                    potential += points;
                    if (t.completedAt) actual += points;
                }
            });
            return { actual, potential, text: `${actual}/${potential} pts` };
        },
    },
    methods: {
        onStart, onEnd, onStartAgain, syncClock, onPointsClick, openEventForm, onDeleteEvent, fetchTaskIterations, saveEvent,
    },
    watch: {
        isExpanded(isExpanded) {
            if (isExpanded) this.fetchTaskIterations();
        },
    },
}

function formatMinutes(minutes) {
    minutes = Math.max(Math.round(minutes), 0);
    if (minutes < 60) return `${minutes} min`;
    let rest = minutes % 60;
    return rest ? `${Math.floor(minutes / 60)}h ${rest}m` : `${Math.floor(minutes / 60)}h`;
}

/* Load every task's iteration in one GetIterations request before the DyTaskItems render,
 * instead of one GetIteration per item. Only requests when some aren't loaded yet. */
function fetchTaskIterations() {
    let ids = this.tasks.map(t => t.id).filter(id => id > 0);
    if (!this.iterationStore || ids.length == 0) return;
    this.iterationStore.getIterationsWithIDs(ids);
}

/* Resolves to the saved event, creating it first if it only exists client-side */
function saveEvent(event = this.event) {
    if (event.id > 0) return Promise.resolve(event);
    return this.eventStore.saveOrUpdateEvent(event, { idType: EVENTTYPE.BLOCKROUTINE, idRepeat: this.block.repeat?.id });
}

/* The planner's clock only ticks each minute. Start, End and Start again set times to the current time, so the clock
 * is moved up to it first; otherwise the phase (and the button) wouldn't change until the next tick */
function syncClock() {
    let now = new Date();
    if (this.plannerStore) this.plannerStore.currentTime = now;
    return now;
}

function onStart() {
    let duration = (new Date(this.event.endAt)).getTime() - (new Date(this.event.startAt)).getTime();
    let now = this.syncClock();
    let startAt = now.toJSON();
    let endAt = new Date(now.getTime() + duration).toJSON();
    if (this.event.id < 0) {
        this.saveEvent({ ...this.event, startAt, endAt });
    } else {
        this.event.startAt = startAt;
        this.event.endAt = endAt;
        this.eventStore.updateEvent(this.event.id, this.event.text, this.event.startAt, this.event.endAt);
    }
    this.isExpanded = true;
}

async function onEnd() {
    let now = this.syncClock().toJSON();
    // Started by a logged task alone, it may not be saved yet
    let event = await this.saveEvent();
    if (!event) return;
    event.endAt = now;
    this.eventStore.updateEvent(event.id, event.text, event.startAt, event.endAt);
    this.tasks.filter(t => t.id > 0 && !t.completedAt).forEach(t => this.iterationStore.deleteIteration(t.id));
    this.isExpanded = false;
}

/* Continues an ended block that has tasks left: a new block event with the same name starts now, sized to the left
 * tasks' estimates (at least 15 min), and the day plan records a split that moves those tasks to it (the same way a
 * replan continues an interrupted block; see applySplits in DynamicPlannerPanel) */
async function onStartAgain() {
    if (this.isStartingAgain) return;
    this.isStartingAgain = true;
    try {
        let event = await this.saveEvent();
        if (!event) return;
        let taskKeys = this.incompleteTasks.map(taskKey);
        let minutes = taskKeys.reduce((sum, key) => sum + ((this.block.timeEstimates || {})[key] || 15), 0);
        let start = this.syncClock();
        let end = new Date(+start + Math.max(minutes, 15) * 60000);

        let date = this.plannerStore.selectedDate;
        let dayPlan = this.plannerStore.getDayPlan(date) || {};
        let fromKey = this.block.key;
        let clientKey = `restart-${fromKey}-${+start}`;
        let plan = {
            endTime: dayPlan.endTime,
            removedBlockKeys: dayPlan.removedBlockKeys || [],
            removedTaskKeys: dayPlan.removedTaskKeys || [],
            blockOrder: dayPlan.blockOrder || [],
            splits: [...(dayPlan.splits || []), { fromKey, newEventKey: clientKey, taskKeys }],
        };
        let newEvents = [{ clientKey, text: event.text, start: start.toJSON(), end: end.toJSON(), idType: EVENTTYPE.BLOCKROUTINE }];
        let result = await this.eventStore.applyDayPlan(dayPlanDate(date), [], newEvents, plan);
        this.plannerStore.setDayPlan(date, result.plan);
    } finally {
        this.isStartingAgain = false;
    }
}

function onPointsClick() {
    this.isExpanded = !this.isExpanded;
}

function openEventForm() {
    this.appStore.setSelectedEvent(this.event);
}

function onDeleteEvent() {
    if (this.event.id < 0) return;
    this.eventStore.deleteEvent(this.event.id);
}
</script>

<style scoped>
.dp-block-event {
    position: relative;
    overflow: hidden;
    background-color: #F9FAFB;
    user-select: none;
    border: 1px solid #E5E7EB;
    border-radius: 8px;
}

/* Progress: band color, filled from the bottom to how far the block is within its band (see progressEdgeStyle) */
.progress-edge {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 5px;
}

.header {
    padding: 8px 14px;
    gap: 12px;
}

.title {
    min-width: 0;
}

.text {
    font-size: 14px;
    font-weight: 600;
    color: #3B5BDB;
}

.text:hover {
    text-decoration: underline;
    cursor: pointer;
}

.status {
    font-size: 11px;
    font-weight: 500;
    color: #4B5563;
}

.status.failed { color: #B91C1C; }
.status.almost { color: #B45309; }
.status.success { color: #047857; }

.points {
    font-size: 12px;
    font-weight: 600;
    color: #6B7280;
    cursor: pointer;
    flex-shrink: 0;
}

.points.failed { color: #B91C1C; }
.points.almost { color: #B45309; }
.points.success { color: #047857; }

.notStarted .points {
    color: #1E40AF;
}

.action-button {
    font-size: 11px;
    font-weight: 600;
    color: #374151;
    background-color: white;
    border: 1px solid #DDE3DF;
    border-radius: 6px;
    padding: 3px 8px;
    flex-shrink: 0;
    visibility: hidden;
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
    visibility: hidden;
    flex-shrink: 0;
}

.dp-block-event:hover .action-button,
.dp-block-event:hover .delete-button {
    visibility: visible;
}

.task-list {
    padding: 0px 14px 8px 14px;
}
</style>
