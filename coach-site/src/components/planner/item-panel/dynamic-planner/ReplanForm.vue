<template>
    <div class="replan-form d-flex flex-column">
        <div class="form-header d-flex flex-column">
            <div class="d-flex flex-row justify-content-between align-items-center">
                <div class="date-label">
                    <span class="title">{{ step == 'settings' ? 'Replan' : 'Review plan' }}</span>
                    <span class="dash">-</span>
                    <span class="sub">{{ step == 'settings' ? dateText : `until ${endText}` }}</span>
                </div>
                <div class="close-button" @click="$emit('close')">
                    <img :src="iconDeleteX" width="13" height="13" />
                </div>
            </div>
            <div class="divider"></div>
        </div>

        <!-- Past day -->
        <template v-if="!start">
            <div class="help">This day is over, so there's nothing left to replan.</div>
            <div class="form-footer d-flex flex-row justify-content-end">
                <button class="form-button" type="button" @click="$emit('close')">Close</button>
            </div>
        </template>

        <!-- 1. End time & rules -->
        <template v-else-if="step == 'settings'">
            <div class="section-label">Plan until</div>
            <div class="end-time d-flex flex-row align-items-center">
                <input type="time" class="textbox time-input" v-model="endTime" />
                <div v-for="chip in endChips" :key="chip.value" class="chip" :class="{ active: endTime == chip.value }"
                     @click="endTime = chip.value">{{ chip.text }}</div>
            </div>
            <div class="help">Starts from {{ startText }}.</div>

            <div class="capacity d-flex flex-column">
                <div class="d-flex flex-row justify-content-between">
                    <div class="metric d-flex flex-column">
                        <span class="metric-label">Time left</span>
                        <span class="metric-value">{{ formatMinutes(proposal.capacity.available) }}</span>
                    </div>
                    <div class="metric d-flex flex-column">
                        <span class="metric-label">Remaining work</span>
                        <span class="metric-value">{{ formatMinutes(proposal.capacity.needed) }}</span>
                    </div>
                    <div class="metric d-flex flex-column align-items-end">
                        <span class="metric-label">{{ overBy > 0 ? 'Over by' : 'Spare' }}</span>
                        <span class="metric-value" :class="{ over: overBy > 0 }">{{ formatMinutes(Math.abs(overBy)) }}</span>
                    </div>
                </div>
                <div class="capacity-bar d-flex flex-row">
                    <div class="fits" :style="{ width: `${capacityBar.fits}%` }"></div>
                    <div class="over" :style="{ width: `${capacityBar.over}%` }"></div>
                </div>
                <div class="help">{{ capacityHint }}</div>
            </div>

            <div class="section-label">When things don't fit</div>
            <div class="options d-flex flex-column">
                <label class="option d-flex flex-row">
                    <input type="checkbox" checked disabled />
                    <span class="d-flex flex-column">
                        <span class="option-title">Keep completed and in-progress tasks</span>
                        <span class="option-help">Always kept where they are</span>
                    </span>
                </label>
                <label class="option d-flex flex-row">
                    <input type="checkbox" v-model="moveUnlogged" />
                    <span class="d-flex flex-column">
                        <span class="option-title">Replan blocks that started with nothing logged</span>
                        <span class="option-help">They move to after now, in order, fit to their tasks. Blocks with logged tasks that were interrupted end at their last task and continue in a new block</span>
                    </span>
                </label>
                <label class="option d-flex flex-row">
                    <input type="checkbox" v-model="removeEmpty" />
                    <span class="d-flex flex-column">
                        <span class="option-title">Remove blocks with no tasks left</span>
                    </span>
                </label>
            </div>

            <template v-if="proposal.orderList.length">
                <div class="block-order d-flex flex-column">
                    <div class="d-flex flex-row justify-content-between align-items-center">
                        <div class="section-label">Block order</div>
                        <span v-if="proposal.isCustomOrder" class="link" @click="blockOrder = []">Reset to routine times</span>
                    </div>
                    <div class="help">Blocks are planned in this order. A moved block starts when the one before it ends; an upcoming block never starts before its time.</div>
                    <div class="order-list d-flex flex-column">
                        <div v-for="(block, index) in proposal.orderList" :key="block.key"
                             class="order-row d-flex flex-row align-items-center"
                             :class="{ dragging: draggedKey == block.key }"
                             draggable="true"
                             @dragstart="onDragStart($event, block.key)"
                             @dragover.prevent="onDragOver(block.key)"
                             @drop.prevent="draggedKey = null"
                             @dragend="draggedKey = null">
                            <img :src="iconDragHandle" class="drag-handle" width="10" height="16" />
                            <span class="position">{{ index + 1 }}</span>
                            <div class="d-flex flex-column flex-grow-1">
                                <span class="order-name">{{ block.text }}</span>
                                <span class="order-meta">{{ orderMeta(block) }}</span>
                            </div>
                            <span class="change-pill" :class="orderKinds[block.kind].tone">{{ orderKinds[block.kind].text }}</span>
                            <div class="move-buttons d-flex flex-row">
                                <button type="button" class="move-button" :disabled="index == 0" @click="moveBlock(block.key, -1)">
                                    <img :src="iconChevronUp" width="12" height="12" />
                                </button>
                                <button type="button" class="move-button" :disabled="index == proposal.orderList.length - 1" @click="moveBlock(block.key, 1)">
                                    <img :src="iconChevronDown" width="12" height="12" />
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </template>

            <div class="section-label">Priority</div>
            <div class="priority d-flex flex-row flex-wrap align-items-center">
                <template v-for="(label, index) in priorityOrder" :key="label">
                    <span v-if="index > 0" class="arrow">→</span>
                    <span class="chip static">{{ label }}</span>
                </template>
            </div>

            <div class="divider"></div>
            <div class="form-footer d-flex flex-row justify-content-end">
                <button class="form-button" type="button" @click="$emit('close')">Cancel</button>
                <button class="form-button primary" type="button" :disabled="!canPreview" @click="step = 'review'">Preview plan</button>
            </div>
        </template>

        <!-- 2 & 3. Review -->
        <template v-else>
            <div class="summary d-flex flex-column">
                <div class="d-flex flex-row flex-wrap justify-content-between align-items-center summary-head">
                    <div class="view-toggle d-flex flex-row">
                        <div class="segment" :class="{ active: view == 'changes' }" @click="view = 'changes'">Changes</div>
                        <div class="segment" :class="{ active: view == 'compare' }" @click="view = 'compare'">Before / After</div>
                        <div class="segment" :class="{ active: view == 'details' }" @click="view = 'details'">Details</div>
                    </div>
                    <span class="capacity-result" :class="{ over: proposal.capacity.over > 0 }">{{ capacityResult }}</span>
                </div>
                <div v-if="summaryPills.length" class="summary-pills d-flex flex-row flex-wrap">
                    <span v-for="pill in summaryPills" :key="pill.text" class="change-pill" :class="pill.tone">{{ pill.text }}</span>
                </div>
                <div v-else class="help">No changes. The current plan already fits.</div>
            </div>

            <!-- Changes -->
            <template v-if="view == 'changes'">
                <div class="timeline d-flex flex-column">
                    <div v-for="item in timelineBlocks" :key="item.key" class="time-block d-flex flex-row">
                        <div class="time-rail d-flex flex-column align-items-end" :class="{ changed: item.timeChanged }">
                            <span class="start-time">{{ toNumberTimeString(item.after.startAt) }}</span>
                            <span class="end-time">{{ toNumberTimeString(item.after.endAt) }}</span>
                            <template v-if="item.timeChanged">
                                <span class="old-time">{{ toNumberTimeString(item.before.startAt) }}</span>
                                <span class="old-time">{{ toNumberTimeString(item.before.endAt) }}</span>
                            </template>
                        </div>
                        <div class="block-card flex-grow-1 d-flex flex-column" :class="blockClass(item)">
                            <div class="progress-edge" :style="progressEdgeStyle(blockProgress(item).band)"></div>
                            <div class="header d-flex flex-row align-items-center">
                                <span class="block-text">{{ item.block.event.text }}</span>
                                <span v-if="blockPill(item)" class="change-pill" :class="blockPill(item).tone">{{ blockPill(item).text }}</span>
                                <span class="points" :class="blockProgress(item).band?.name">{{ blockProgress(item).text }}</span>
                            </div>
                            <div v-if="blockNote(item)" class="block-note">{{ blockNote(item) }}</div>
                            <div v-if="!item.after.removed" class="task-list d-flex flex-column">
                                <ReplanTaskRow v-for="task in item.tasks.filter(t => (t.wasVisible || t.kept) && t.change != 'movedOut')" :key="task.key"
                                               :item="task" :text="taskText(task.task)" />
                            </div>
                        </div>
                    </div>
                </div>

                <template v-if="removedTasks.length">
                    <div class="divider"></div>
                    <div class="section-label">Not in today's plan</div>
                    <div class="d-flex flex-column">
                        <ReplanTaskRow v-for="task in removedTasks" :key="task.key" :item="task" :text="taskText(task.task)"
                                       :context="task.blockText" show-actions
                                       @keep="keep(task.key)" @undo="undoKeep(task.key)" />
                    </div>
                </template>
                <template v-if="keptByUser.length">
                    <div class="section-label">Kept by you</div>
                    <div class="d-flex flex-column">
                        <ReplanTaskRow v-for="task in keptByUser" :key="task.key" :item="task" :text="taskText(task.task)"
                                       :context="task.blockText" show-actions
                                       @undo="undoKeep(task.key)" />
                    </div>
                </template>
            </template>

            <!-- Details: how the plan was made -->
            <template v-else-if="view == 'details'">
                <div class="section-label">How it's planned</div>
                <ol class="process d-flex flex-column">
                    <li v-for="(step, index) in processSteps" :key="index" class="process-step d-flex flex-row">
                        <span class="step-number">{{ index + 1 }}</span>
                        <div class="d-flex flex-column flex-grow-1">
                            <span class="step-title">{{ step.title }}</span>
                            <span class="step-text">{{ step.text }}</span>
                            <div v-if="step.rows" class="step-rows d-flex flex-column">
                                <span v-for="row in step.rows" :key="row.key" class="step-row">
                                    <span class="step-row-name">{{ row.name }}</span> · {{ row.text }}
                                </span>
                            </div>
                        </div>
                    </li>
                </ol>

                <div class="section-label">Tasks, in the order they're picked</div>
                <div class="pick-grid">
                    <div class="pick-row head">
                        <span>#</span><span>Task</span><span>Priority</span><span>Time</span><span>Result</span>
                    </div>
                    <div v-for="(pick, index) in (proposal.details ? proposal.details.picks : [])" :key="pick.key" class="pick-row" :class="pick.result">
                        <span class="pick-index">{{ index + 1 }}</span>
                        <span class="d-flex flex-column">
                            <span class="pick-task">{{ taskText(pick.task) }}</span>
                            <span class="pick-sub">{{ pick.blockText }}</span>
                        </span>
                        <span class="d-flex flex-column">
                            <span>{{ priorityText(pick) }}</span>
                            <span v-if="priorityGoal(pick)" class="pick-sub">{{ priorityGoal(pick) }}</span>
                        </span>
                        <span class="d-flex flex-column">
                            <span>{{ pick.minutes }}m</span>
                            <span class="pick-sub" :class="{ warn: pick.estimateSource == 'default' }">{{ pick.estimateSource || '' }}</span>
                        </span>
                        <span class="d-flex flex-column">
                            <span class="pick-result">{{ pickResults[pick.result] }}</span>
                            <span class="pick-sub">{{ pick.why }}</span>
                        </span>
                    </div>
                </div>
            </template>

            <!-- Before / After -->
            <template v-else>
                <div class="compare-table d-flex flex-column">
                    <div class="compare-row head d-flex flex-row">
                        <span class="col-block">Block</span>
                        <span class="col-before">Before</span>
                        <span class="col-after">After</span>
                    </div>
                    <div v-for="item in compareBlocks" :key="item.key" class="compare-row d-flex flex-row align-items-center"
                         :class="{ moved: item.timeChanged, removed: item.change == 'removed' }">
                        <span class="col-block">{{ item.block.event.text }}</span>
                        <span class="col-before" :class="{ strike: item.timeChanged }">{{ rangeText(item.before) }}</span>
                        <span class="col-after d-flex flex-row align-items-center">
                            <span class="after-text" :class="{ highlight: item.timeChanged, strike: item.after.removed }">{{ item.after.removed ? '—' : rangeText(item.after) }}</span>
                            <span v-if="compareLabel(item)" class="change-pill" :class="compareLabel(item).tone">{{ compareLabel(item).text }}</span>
                        </span>
                    </div>
                </div>

                <div class="section-label">Totals</div>
                <div class="totals d-flex flex-column">
                    <div v-for="row in totalRows" :key="row.label" class="total-row d-flex flex-row align-items-center">
                        <span class="flex-grow-1">{{ row.label }}</span>
                        <span class="before">{{ row.before }}</span>
                        <span class="arrow">→</span>
                        <span class="after" :class="{ changed: row.before != row.after }">{{ row.after }}</span>
                    </div>
                </div>
            </template>

            <div v-if="error" class="error">{{ error }}</div>
            <div class="divider"></div>
            <div class="form-footer d-flex flex-row align-items-center">
                <span class="help flex-grow-1">Nothing is saved until you approve</span>
                <button class="form-button" type="button" @click="step = 'settings'">Back</button>
                <button class="form-button primary" type="button" :disabled="isSaving" @click="onApprove">
                    {{ isSaving ? 'Saving…' : 'Approve & save' }}
                </button>
            </div>
        </template>
    </div>
</template>

<script>
import ReplanTaskRow from './ReplanTaskRow.vue';
import { proposePlan, planStart, progressBand, progressEdgeStyle } from './replan';
import { toShortWeekdayString, toNumberTimeString, toShortTimeString, timeToDate } from '../../../../../utility/timeUtility';
import { EVENTTYPE } from '../../../../model/constants';
import { dayPlanDate } from '@/store/plannerStore';
import iconDeleteX from '@/assets/icons/icon-delete-x.svg';
import iconDragHandle from '@/assets/icons/icon-drag-handle.svg';
import iconChevronUp from '@/assets/icons/icon-chevron-up.svg';
import iconChevronDown from '@/assets/icons/icon-chevron-down.svg';

const DEFAULT_END_TIME = '17:00';
const END_CHIPS = [
    { value: '18:00', text: '6 PM' },
    { value: '20:00', text: '8 PM' },
    { value: '21:00', text: '9 PM' },
];

/* Replan flow for the dynamic planner: end time & rules → review the proposed plan against the current one
 * → approve to save. Nothing is saved before Approve.
 *
 * Saving is one request (see onApprove): event times, new block events, and the day plan, which holds what events
 * can't (removed blocks and tasks, block order, and which tasks moved to a split's new block) */
export default {
    name: 'ReplanForm',
    components: { ReplanTaskRow },
    props: {
        // Every block for the day with all of its tasks, including ones hidden by a previous replan
        blocks: { type: Array, required: true },
        selectedDate: { type: Date, required: true },
        // Todo IDs in priority order (primary, secondary, tertiary goals)
        todoIDs: { type: Array, default: () => [] },
        // The day's last approved replan, if any
        dayPlan: { type: Object, default: undefined },
        // What's already on the day's calendar outside the blocks, to plan around (see getBusyTimes in dayBlocks.js)
        busy: { type: Array, default: () => [] },
        // Where each todo's priority comes from, by todo ID: { priority, position, goal }
        priorityLabels: { type: Object, default: () => ({}) },
    },
    emits: ['close'],
    data: function () {
        return {
            eventStore: undefined,
            plannerStore: undefined,
            todoStore: undefined,
            step: 'settings',
            view: 'changes',
            endTime: this.dayPlan?.endTime || DEFAULT_END_TIME,
            moveUnlogged: true,
            removeEmpty: false,
            keptKeys: [],
            // Block keys in the order to plan them; empty for the default (moved blocks by repeat time, upcoming by time)
            blockOrder: this.dayPlan?.blockOrder || [],
            draggedKey: null,
            pickResults: { kept: 'Kept', skipped: "Won't fit", always: 'Kept', forced: 'Kept by you' },
            stateTexts: {
                current: 'In progress: keeps its times',
                past: 'Over: unchanged',
                unlogged: 'Started or missed with nothing logged: moves to after now',
                split: 'Interrupted with open tasks: ends at its last logged task, the rest continues in a new block',
                upcoming: 'Upcoming: keeps its time unless pushed',
                later: 'Starts after the end time: unchanged',
            },
            orderKinds: {
                moves: { text: 'Moves', tone: 'blue' },
                upcoming: { text: 'Upcoming', tone: 'gray' },
                continues: { text: 'Continues', tone: 'green' },
            },
            isSaving: false,
            error: '',
            start: planStart(this.selectedDate),
            endChips: END_CHIPS,
            priorityOrder: ['Primary', 'Secondary', 'Tertiary', 'Routine order'],
            iconDeleteX,
            iconDragHandle,
            iconChevronUp,
            iconChevronDown,
            toNumberTimeString,
            progressEdgeStyle,
        }
    },
    created: async function() {
        let eventStore = await import('@/store/eventStore');
        this.eventStore = eventStore.useEventStore();
        let plannerStore = await import('@/store/plannerStore');
        this.plannerStore = plannerStore.usePlannerStore();
        let todoStore = await import('@/store/todoStore');
        this.todoStore = todoStore.useTodoStore();
    },
    computed: {
        end() {
            return this.endTime ? timeToDate(this.endTime, this.selectedDate) : undefined;
        },
        canPreview() {
            return !!this.start && !!this.end && +this.end > +this.start;
        },
        proposal() {
            let empty = { blocks: [], capacity: { available: 0, needed: 0, planned: 0, over: 0 }, counts: {},
                totals: { before: {}, after: {} } };
            if (!this.start || !this.end) return empty;
            return proposePlan(this.blocks, {
                start: this.start,
                end: +this.end > +this.start ? this.end : this.start,
                todoIDs: this.todoIDs,
                moveUnlogged: this.moveUnlogged,
                removeEmpty: this.removeEmpty,
                keptKeys: this.keptKeys,
                removedBefore: { blockKeys: this.dayPlan?.removedBlockKeys, taskKeys: this.dayPlan?.removedTaskKeys },
                blockOrder: this.blockOrder,
                busy: this.busy,
            });
        },
        dateText() {
            return toShortWeekdayString(this.selectedDate, true);
        },
        endText() {
            return this.end ? toShortTimeString(this.end) : '';
        },
        startText() {
            return (+this.start > +this.selectedDate) ? `now (${toShortTimeString(this.start)})` : 'the start of the day';
        },
        overBy() {
            return this.proposal.capacity.needed - this.proposal.capacity.available;
        },
        capacityBar() {
            let { needed, available } = this.proposal.capacity;
            let total = Math.max(needed, available) || 1;
            return {
                fits: Math.min(needed, available) / total * 100,
                over: Math.max(needed - available, 0) / total * 100,
            };
        },
        capacityHint() {
            if (!this.canPreview) return 'Pick an end time after the plan start.';
            let count = this.proposal.counts.removedTasks || 0;
            if (count == 0) return 'Everything fits. You\'ll still review the plan before anything is saved.';
            return `About ${count} ${count == 1 ? 'task' : 'tasks'} won't fit. You'll see which before anything is saved.`;
        },
        capacityResult() {
            let { planned, available, over } = this.proposal.capacity;
            if (over > 0) return `Over by ${this.formatMinutes(over)}`;
            return `Fits: ${this.formatMinutes(planned)} of ${this.formatMinutes(available)}`;
        },
        summaryPills() {
            let c = this.proposal.counts;
            let pills = [];
            if (c.splitBlocks) pills.push({ text: `${c.splitBlocks} ${c.splitBlocks == 1 ? 'block' : 'blocks'} split`, tone: 'blue' });
            if (c.movedBlocks) pills.push({ text: `${c.movedBlocks} ${c.movedBlocks == 1 ? 'block' : 'blocks'} moved`, tone: 'blue' });
            if (c.restoredBlocks) pills.push({ text: `${c.restoredBlocks} ${c.restoredBlocks == 1 ? 'block' : 'blocks'} back`, tone: 'green' });
            if (c.addedTasks) pills.push({ text: `${c.addedTasks} ${c.addedTasks == 1 ? 'task' : 'tasks'} back`, tone: 'green' });
            if (c.removedTasks) pills.push({ text: `${c.removedTasks} won't fit`, tone: 'red' });
            if (c.removedBlocks) pills.push({ text: `${c.removedBlocks} ${c.removedBlocks == 1 ? 'block' : 'blocks'} removed`, tone: 'red' });
            return pills;
        },
        // Blocks that are in either plan
        timelineBlocks() {
            return this.proposal.blocks.filter(b => !(b.before.removed && b.after.removed));
        },
        compareBlocks() {
            return this.timelineBlocks;
        },
        removedTasks() {
            return this.proposal.blocks.flatMap(b => b.tasks
                .filter(t => !t.kept && t.change != 'movedOut' && (!b.before.removed || !b.after.removed || b.splitFrom))
                .map(t => ({ ...t, blockText: b.block.event.text })));
        },
        keptByUser() {
            return this.proposal.blocks.flatMap(b => b.tasks.filter(t => t.byUser)
                .map(t => ({ ...t, blockText: b.block.event.text })));
        },
        processSteps() {
            let details = this.proposal.details;
            if (!details) return [];
            let picks = details.picks;
            let ranked = picks.filter(p => p.rank != null).length;
            let kept = picks.filter(p => p.result != 'skipped').length;
            return [
                { title: 'Time window', 
                  text: `${toShortTimeString(this.start)} to ${this.endText}: ${formatMinutes(this.proposal.capacity.available)} to plan`
                      + (details.busy.length ? ', not counting what\'s already on the calendar' : ''),
                  rows: details.busy.map(b => ({ key: b.key, name: b.texts.join(', ') || 'Event',
                      text: `${toShortTimeString(new Date(b.startAt))} – ${toShortTimeString(new Date(b.endAt))}` })) },
                { title: 'Sort out the blocks', text: 'Blocks that have started are handled by what was logged in them',
                  rows: details.blocks.map(b => ({ key: b.key, name: b.text, text: this.stateTexts[b.state] || b.state })) },
                { title: 'Rank the open tasks', 
                  text: `${picks.length} open tasks. ${ranked} have a goal priority (primary, secondary, tertiary Day lanes, in lane order). The rest tie and go by block order, then routine order.` },
                { title: 'Pick tasks', 
                  text: `In rank order, each task is added if the whole plan still fits before ${this.endText}. ${kept} kept, ${picks.length - kept} won't fit.` },
                { title: 'Place the blocks', 
                  text: 'In block order. Moved blocks start when the one before ends and are sized to their kept tasks (15m at least); upcoming blocks keep their time unless pushed. No block overlaps what\'s already on the calendar; it goes after it instead. Blocks with nothing kept are removed.' },
            ];
        },
        totalRows() {
            let { before, after } = this.proposal.totals;
            return [
                { label: 'Tasks planned', before: before.tasks, after: after.tasks },
                { label: 'Points possible', before: `${before.points} pts`, after: `${after.points} pts` },
                { label: 'Work left', before: this.formatMinutes(before.minutes), after: this.formatMinutes(after.minutes) },
                { label: 'Day ends', before: this.timeText(before.endsAt), after: this.timeText(after.endsAt) },
            ];
        },
    },
    methods: {
        formatMinutes, timeText, rangeText, taskText, blockClass, blockPill, blockNote, blockProgress, compareLabel,
        keep, undoKeep, onApprove, orderMeta, moveBlock, onDragStart, onDragOver, priorityText, priorityGoal,
    },
}

function formatMinutes(minutes) {
    minutes = Math.round(minutes || 0);
    let hours = Math.floor(minutes / 60);
    let rest = minutes % 60;
    if (hours == 0) return `${rest}m`;
    return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

function timeText(ms) {
    return ms ? toShortTimeString(new Date(ms)) : '—';
}

function rangeText(side) {
    if (side.removed) return '—';
    return `${toNumberTimeString(side.startAt)} – ${toNumberTimeString(side.endAt)}`;
}

function taskText(task) {
    if (task.text) return task.text;
    let todo = this.todoStore ? this.todoStore.getItem(task.idTodo ?? task.todoID) : undefined;
    return todo ? todo.text : '';
}

function blockClass(item) {
    return { moved: item.timeChanged || ['restored', 'ended', 'continued'].includes(item.change), removed: item.after.removed };
}

function blockPill(item) {
    if (item.change == 'moved') return { text: 'Moved', tone: 'blue' };
    if (item.change == 'shortened') return { text: 'Shortened', tone: 'blue' };
    if (item.change == 'removed') return { text: 'Removed', tone: 'red' };
    if (item.change == 'restored') return { text: 'Back', tone: 'green' };
    if (item.change == 'ended') return { text: 'Ended', tone: 'blue' };
    if (item.change == 'continued') return { text: 'New', tone: 'green' };
    return undefined;
}

function blockNote(item) {
    if (item.change == 'removed') {
        let count = item.tasks.filter(t => t.wasVisible && !t.task.completedAt).length;
        return `${item.reason}. ${count} ${count == 1 ? 'task is' : 'tasks are'} listed below.`;
    }
    if (item.change == 'ended') {
        let count = item.tasks.filter(t => t.change == 'movedOut').length;
        let ended = item.timeChanged ? `Ends at ${toShortTimeString(new Date(item.after.endAt))}, after its last logged task. ` : '';
        return `${ended}${count} open ${count == 1 ? 'task continues' : 'tasks continue'} in a new block.`;
    }
    if (item.change == 'continued') return `Continues ${item.block.event.text} with its open tasks`;
    if (item.change == 'moved' && item.reason) return `${item.reason} (was ${rangeText(item.before)})`;
    if (item.change == 'shortened') return `Cut short to end at ${this.endText}`;
    if (item.overMinutes > 0) return `Over by ${formatMinutes(item.overMinutes)} with the tasks you kept`;
    return '';
}

/* Points earned of the points planned in the block, and its progress band (see progressBand). A removed block,
 * or one with nothing earned yet, has no band: its edge is the empty gray track */
function blockProgress(item) {
    let actual = 0;
    let potential = 0;
    item.tasks.filter(t => t.kept).forEach(t => {
        if (t.points) {
            potential += t.points;
            if (t.task.completedAt) actual += t.points;
        }
    });
    let band = (actual > 0 && !item.after.removed) ? progressBand(actual, potential) : undefined;
    return { actual, potential, band, text: `${actual}/${potential} pts` };
}



function compareLabel(item) {
    if (item.change == 'removed') return { text: 'Removed', tone: 'red' };
    if (item.change == 'continued') return { text: 'New', tone: 'green' };
    if (item.change == 'ended') return { text: 'Ended', tone: 'blue' };
    if (item.change == 'restored') return { text: 'Back', tone: 'green' };
    if (item.timeChanged) {
        let minutes = Math.round((item.after.startAt - item.before.startAt) / 60000);
        if (minutes == 0) return { text: 'Shorter', tone: 'blue' };
        return { text: `${minutes > 0 ? '+' : '−'}${formatMinutes(Math.abs(minutes))}`, tone: 'blue' };
    }
    return undefined;
}

/* "7:00 AM · 2 tasks · 20m": an upcoming block's scheduled time, otherwise its repeat time */
function orderMeta(block) {
    let time;
    if (block.time) time = toShortTimeString(new Date(block.time));
    else if (block.orderTime != null) {
        let date = new Date(this.selectedDate);
        date.setHours(Math.floor(block.orderTime / 60), block.orderTime % 60, 0, 0);
        time = toShortTimeString(date);
    }
    let tasks = `${block.tasks} ${block.tasks == 1 ? 'task' : 'tasks'}`;
    return [time, tasks, formatMinutes(block.minutes)].filter(Boolean).join(' · ');
}

/* Moves the block up (-1) or down (1) one place */
function moveBlock(key, delta) {
    let keys = this.proposal.orderList.map(b => b.key);
    let index = keys.indexOf(key);
    let target = index + delta;
    if (index == -1 || target < 0 || target >= keys.length) return;
    keys.splice(index, 1);
    keys.splice(target, 0, key);
    this.blockOrder = keys;
}

function onDragStart(event, key) {
    this.draggedKey = key;
    event.dataTransfer.effectAllowed = 'move';
}

/* Moves the dragged block into the hovered block's place as it's dragged over */
function onDragOver(key) {
    if (!this.draggedKey || key == this.draggedKey) return;
    let keys = this.proposal.orderList.map(b => b.key);
    let from = keys.indexOf(this.draggedKey);
    let to = keys.indexOf(key);
    if (from == -1 || to == -1) return;
    keys.splice(from, 1);
    keys.splice(to, 0, this.draggedKey);
    this.blockOrder = keys;
}

function priorityText(pick) {
    let todoID = pick.task.idTodo ?? pick.task.todoID;
    let label = this.priorityLabels[todoID];
    if (label) return `${label.priority} ${label.position}`;
    return pick.rank != null ? `#${pick.rank}` : 'None';
}

/* The lane goal the todo's priority comes through, if it's in the lane through a goal */
function priorityGoal(pick) {
    let label = this.priorityLabels[pick.task.idTodo ?? pick.task.todoID];
    return label && label.goal ? label.goal : '';
}

function keep(key) {
    if (!this.keptKeys.includes(key)) this.keptKeys = [...this.keptKeys, key];
}

function undoKeep(key) {
    this.keptKeys = this.keptKeys.filter(k => k != key);
}

/* Saves the plan in one request (eventStore.applyDayPlan), all or nothing:
 *   - Saved blocks with new times: event updates
 *   - Unsaved routine blocks with new times: new events tied to their repeat
 *   - A split block's rest: a new block event with the same name, not tied to the repeat (so the routine's own block
 *     stays the split one). The plan's split points at it by its client key until the server gives it an ID
 *   - The day plan: what's removed, the block order, and the splits (this plan's plus earlier ones) */
async function onApprove() {
    if (this.isSaving) return;
    this.isSaving = true;
    this.error = '';
    try {
        let eventUpdates = [];
        let newEvents = [];
        let splits = [];
        for (let item of this.proposal.blocks) {
            if (item.after.removed) continue;
            let event = item.block.event;
            let start = new Date(item.after.startAt).toJSON();
            let end = new Date(item.after.endAt).toJSON();
            if (item.splitFrom) {
                newEvents.push({ clientKey: item.key, text: event.text, start, end, idType: EVENTTYPE.BLOCKROUTINE });
                splits.push({ fromKey: item.splitFrom, newEventKey: item.key, taskKeys: item.tasks.map(t => t.taskKey) });
            } else if (item.timeChanged && event.id > 0) {
                eventUpdates.push({ eventID: event.id, start, end });
            } else if (item.timeChanged) {
                newEvents.push({ clientKey: item.key, text: event.text, start, end, idType: EVENTTYPE.BLOCKROUTINE,
                    idRepeat: item.block.repeat?.id });
            }
        }

        let plan = {
            endTime: this.endTime,
            removedBlockKeys: this.proposal.blocks.filter(b => b.after.removed && !b.splitFrom).map(b => b.key),
            removedTaskKeys: this.proposal.blocks.flatMap(b => b.tasks.filter(t => !t.kept && t.change != 'movedOut').map(t => t.key)),
            blockOrder: this.proposal.isCustomOrder ? this.proposal.orderList.map(b => b.key) : [],
            splits: [...(this.dayPlan?.splits || []), ...splits],
        };
        let result = await this.eventStore.applyDayPlan(dayPlanDate(this.selectedDate), eventUpdates, newEvents, plan);
        this.plannerStore.setDayPlan(this.selectedDate, result.plan);
        this.$emit('close');
    } catch (error) {
        this.error = `${error.message}. Nothing was saved; try again.`;
    } finally {
        this.isSaving = false;
    }
}
</script>

<style scoped>
.replan-form {
    gap: 16px;
}

.date-label {
    font-size: 16px;
}

.date-label .title {
    font-weight: 600;
    color: #3B5BDB;
}

.date-label .dash {
    margin: 0 4px;
    color: #374151;
}

.date-label .sub {
    font-weight: 600;
    color: #374151;
}

.close-button {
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

.divider {
    height: 1px;
    background-color: #E5E7EB;
}

.form-header .divider {
    margin-top: 12px;
}

.section-label {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.6px;
    text-transform: uppercase;
    color: #6B7280;
}

.help {
    font-size: 11px;
    color: #6B7280;
}

.end-time {
    gap: 8px;
}

.time-input {
    width: 110px;
}

.chip {
    font-size: 12px;
    font-weight: 500;
    color: #374151;
    background-color: #F3F4F6;
    border: 1px solid transparent;
    border-radius: 14px;
    padding: 4px 10px;
    cursor: pointer;
}

.chip.active {
    color: #3B5BDB;
    font-weight: 600;
    background-color: #EEF2FF;
    border-color: #3B5BDB;
}

.chip.static {
    cursor: default;
}

.capacity {
    gap: 8px;
    padding: 10px 12px;
    border-radius: 8px;
    background-color: #F9FAFB;
    border: 1px solid #E5E7EB;
}

.metric-label {
    font-size: 11px;
    font-weight: 500;
    color: #6B7280;
}

.metric-value {
    font-size: 16px;
    font-weight: 700;
    color: #111827;
}

.metric-value.over {
    color: #B91C1C;
}

.capacity-bar {
    height: 6px;
    border-radius: 3px;
    background-color: #E5E7EB;
    overflow: hidden;
}

.capacity-bar .fits {
    background-color: #3B5BDB;
}

.capacity-bar .over {
    background-color: #EF4444;
}

.options {
    gap: 12px;
}

.option {
    gap: 10px;
    align-items: flex-start;
    cursor: pointer;
}

.option input {
    margin-top: 2px;
}

.option-title {
    font-size: 13px;
    font-weight: 500;
    color: #1F2937;
}

.option-help {
    font-size: 11px;
    color: #6B7280;
}

.priority {
    gap: 6px;
}

.block-order {
    gap: 8px;
}

.link {
    font-size: 11px;
    font-weight: 600;
    color: #3B5BDB;
    cursor: pointer;
}

.order-list {
    border: 1px solid #E5E7EB;
    border-radius: 8px;
    background-color: white;
}

.order-row {
    gap: 10px;
    padding: 8px 8px 8px 10px;
    border-bottom: 1px solid #F3F4F6;
    cursor: grab;
}

.order-row:last-child {
    border-bottom: none;
}

.order-row.dragging {
    background-color: #EEF2FF;
    outline: 1px solid #3B5BDB;
    border-radius: 8px;
}

.position {
    width: 12px;
    font-size: 11px;
    font-weight: 600;
    color: #9CA3AF;
    text-align: center;
}

.order-name {
    font-size: 13px;
    font-weight: 600;
    color: #3B5BDB;
}

.order-meta {
    font-size: 11px;
    color: #6B7280;
}

.move-buttons {
    gap: 2px;
}

.move-button {
    width: 24px;
    height: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    background-color: white;
    border: 1px solid #DDE3DF;
    padding: 0;
}

.move-button:disabled {
    opacity: 0.4;
}

.priority .arrow {
    font-size: 12px;
    color: #9CA3AF;
}

.form-footer {
    gap: 8px;
}

.form-button {
    font-size: 13px;
    font-weight: 600;
    color: #374151;
    background-color: white;
    border: 1px solid #D1D5DB;
    border-radius: 16px;
    padding: 6px 14px;
}

.form-button.primary {
    color: white;
    background-color: #3B5BDB;
    border-color: #3B5BDB;
}

.form-button:disabled {
    opacity: 0.6;
}

.summary {
    gap: 12px;
}

.summary-head {
    gap: 6px;
}

.view-toggle {
    padding: 2px;
    border-radius: 8px;
    background-color: #F3F4F6;
}

.segment {
    font-size: 12px;
    font-weight: 500;
    color: #6B7280;
    padding: 4px 10px;
    border-radius: 6px;
    cursor: pointer;
}

.segment.active {
    font-weight: 600;
    color: #111827;
    background-color: white;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
}

.capacity-result {
    font-size: 11px;
    font-weight: 600;
    color: #047857;
}

.capacity-result.over {
    color: #B91C1C;
}

.summary-pills {
    gap: 6px;
}

.change-pill {
    flex-shrink: 0;
    font-size: 10px;
    font-weight: 600;
    padding: 2px 7px;
    border-radius: 6px;
}

.change-pill.blue { background-color: #EEF2FF; color: #3B5BDB; }
.change-pill.red { background-color: #FEE2E2; color: #B91C1C; }
.change-pill.green { background-color: #DCFCE7; color: #047857; }
.change-pill.gray { background-color: #F3F4F6; color: #4B5563; }

.timeline {
    gap: 16px;
}

.time-block {
    gap: 10px;
}

.time-rail {
    width: 36px;
    flex-shrink: 0;
    font-size: 11px;
    color: #6B7280;
}

.time-rail .start-time {
    font-weight: 600;
    color: #171F1D;
}

.time-rail .end-time {
    font-size: 10px;
    opacity: 0.7;
}

.time-rail.changed .start-time,
.time-rail.changed .end-time {
    color: #3B5BDB;
    opacity: 1;
}

.time-rail .old-time {
    font-size: 10px;
    color: #9CA3AF;
    text-decoration: line-through;
}

.time-rail .old-time:first-of-type {
    margin-top: 4px;
}

.block-card {
    position: relative;
    overflow: hidden;
    background-color: #F9FAFB;
    border: 1px solid #E5E7EB;
    border-radius: 8px;
    padding: 8px 14px;
    gap: 6px;
    min-width: 0;
}

/* Progress: band color, filled from the bottom to how far the block is within its band */
.progress-edge {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 5px;
}

.block-card.moved {
    border-color: #A5B4FC;
}

.block-card.removed {
    background-color: #FEF2F2;
    border: 1px dashed #FCA5A5;
}

.block-card .header {
    gap: 12px;
}

.block-text {
    flex-grow: 1;
    font-size: 14px;
    font-weight: 600;
    color: #3B5BDB;
}

.block-card.removed .block-text {
    color: #9CA3AF;
    text-decoration: line-through;
}

.block-card .points {
    font-size: 12px;
    font-weight: 600;
    color: #6B7280;
    flex-shrink: 0;
}

.block-card .points.failed { color: #B91C1C; }
.block-card .points.almost { color: #B45309; }
.block-card .points.success { color: #047857; }
.block-card.removed .points { color: #9CA3AF; }

.block-note {
    font-size: 11px;
    color: #4B5563;
}

.block-card.removed .block-note {
    color: #B91C1C;
}

.process {
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
}

.process-step {
    gap: 10px;
}

.step-number {
    width: 20px;
    height: 20px;
    flex-shrink: 0;
    border-radius: 10px;
    background-color: #EEF2FF;
    color: #3B5BDB;
    font-size: 11px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
}

.step-title {
    font-size: 13px;
    font-weight: 600;
    color: #1F2937;
}

.step-text,
.step-row {
    font-size: 11px;
    color: #4B5563;
}

.step-rows {
    margin-top: 4px;
    gap: 2px;
}

.step-row-name {
    font-weight: 600;
    color: #374151;
}

.pick-grid {
    border: 1px solid #E5E7EB;
    border-radius: 8px;
    overflow: hidden;
}

.pick-row {
    display: grid;
    grid-template-columns: 18px minmax(0, 1.4fr) minmax(0, 1fr) 44px minmax(0, 1.2fr);
    gap: 6px;
    padding: 6px 8px;
    font-size: 11px;
    color: #1F2937;
    border-bottom: 1px solid #F3F4F6;
}

.pick-row:last-child {
    border-bottom: none;
}

.pick-row.head {
    font-weight: 600;
    text-transform: uppercase;
    color: #6B7280;
    background-color: #F9FAFB;
}

.pick-row.skipped {
    background-color: #FEF7F7;
}

.pick-index {
    color: #9CA3AF;
}

.pick-task {
    font-weight: 600;
}

.pick-sub {
    font-size: 10px;
    color: #6B7280;
}

.pick-sub.warn {
    color: #B45309;
    font-weight: 600;
}

.pick-row.skipped .pick-result {
    color: #B91C1C;
    font-weight: 600;
}

.pick-row.kept .pick-result,
.pick-row.always .pick-result,
.pick-row.forced .pick-result {
    color: #047857;
    font-weight: 600;
}

.compare-table,
.totals {
    border: 1px solid #E5E7EB;
    border-radius: 8px;
    overflow: hidden;
}

.compare-row {
    gap: 8px;
    padding: 8px 12px;
    font-size: 12px;
    color: #1F2937;
    border-bottom: 1px solid #F3F4F6;
}

.compare-row:last-child {
    border-bottom: none;
}

.compare-row.head {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    color: #6B7280;
    background-color: #F9FAFB;
}

.compare-row.moved {
    background-color: #F5F7FF;
}

.compare-row.removed {
    background-color: #FEF7F7;
}

.col-block {
    width: 112px;
    flex-shrink: 0;
    font-weight: 500;
}

.col-before {
    width: 80px;
    flex-shrink: 0;
    color: #4B5563;
}

.col-after {
    flex-grow: 1;
    gap: 6px;
}

.strike {
    color: #9CA3AF;
    text-decoration: line-through;
}

.after-text {
    font-weight: 600;
}

.after-text.highlight {
    color: #3B5BDB;
}

.total-row {
    gap: 6px;
    padding: 8px 12px;
    font-size: 12px;
    color: #374151;
    border-bottom: 1px solid #F3F4F6;
}

.total-row:last-child {
    border-bottom: none;
}

.total-row .before {
    color: #6B7280;
}

.total-row .arrow {
    color: #9CA3AF;
}

.total-row .after {
    font-weight: 600;
}

.total-row .after.changed {
    color: #3B5BDB;
}

.error {
    font-size: 12px;
    color: #B91C1C;
}
</style>
