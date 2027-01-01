<template>
    <div class="sprint-view d-flex flex-column h-100" ref="view">
        <!-- Header -->
        <div class="head d-flex flex-row align-items-center">
            <span class="page-title">Sprint</span>
            <button type="button" class="arrow" aria-label="Previous" @click="move(-1)">‹</button>
            <span class="range">{{ rangeText }}</span>
            <button type="button" class="arrow" aria-label="Next" @click="move(1)">›</button>
            <div class="segmented d-flex flex-row">
                <button type="button" :class="{ active: span == 7 }" @click="setSpan(7)">Week</button>
                <button type="button" :class="{ active: span == 14 }" @click="setSpan(14)">2 weeks</button>
            </div>
            <div class="ms-auto d-flex flex-row align-items-center gap-2">
                <span v-if="notice" class="notice">{{ notice }}</span>
                <button type="button" class="btn-outline" :disabled="isBusy" @click="repeatLastWeek">↻ Repeat last week</button>
                <button type="button" class="btn-outline" :disabled="isBusy || openItems.length == 0" @click="fillEmptyBlocks">Fill empty blocks</button>
                <button type="button" class="btn-primary-pill" :disabled="isBusy || queuedCount == 0" @click="scheduleQueued">
                    {{ isScheduling ? 'Scheduling…' : `Schedule ${queuedCount} ${queuedCount == 1 ? 'block' : 'blocks'}` }}
                </button>
            </div>
        </div>

        <!-- Filters and legend -->
        <div class="filters d-flex flex-row align-items-center">
            <label class="check"><input type="checkbox" v-model="showEmpty"/> Empty blocks</label>
            <label class="check"><input type="checkbox" v-model="showEvents"/> Events</label>
            <button v-if="isNarrow" type="button" class="btn-outline small" :class="{ active: sideOpen }" @click="sideOpen = !sideOpen">Time by routine</button>
            <div class="legend ms-auto d-flex flex-row">
                <span class="key scheduled">Scheduled</span>
                <span class="key empty">Empty</span>
                <span class="key queued">To schedule</span>
                <span class="key event">Event</span>
            </div>
        </div>

        <div class="main d-flex flex-row position-relative">
            <!-- Week grid -->
            <div class="grid-scroll" ref="grid">
                <div class="grid" :style="{ 'min-width': `${56 + days.length * 84}px` }">
                    <div class="day-heads d-flex flex-row" ref="dayHeads">
                        <div class="hour-gutter"></div>
                        <div v-for="column in columns" :key="column.key" class="day-head d-flex flex-column" :class="{ today: column.isToday }">
                            <span class="dow">{{ column.dow }}</span>
                            <span class="date">{{ column.date }}</span>
                        </div>
                    </div>
                    <div class="body d-flex flex-row" ref="body" :class="{ dragging: drag && drag.started }" :style="{ height: `${hourCount * hourHeight}px` }">
                        <div class="hour-gutter position-relative">
                            <span v-for="(hour, index) in hourLabels" :key="hour.value" class="hour-label"
                                  :style="{ top: `${index * hourHeight - 6}px` }">{{ index == 0 ? '' : hour.text }}</span>
                        </div>
                        <div v-for="column in columns" :key="column.key" class="day-column position-relative" :class="{ past: column.isPast }">
                            <div v-for="n in hourCount" :key="n" class="hour-line" :style="{ top: `${n * hourHeight}px` }"></div>
                            <div v-if="column.nowTop != null" class="now-line" :style="{ top: `${column.nowTop}px` }"></div>
                            <!-- While dragging: the routine's recommended slots across the range -->
                            <div v-for="slot in (dragSlots[column.key] || [])" :key="+slot.start" class="rec-slot" :style="spanStyle(slot.start, slot.end)">
                                <span>Recommended</span>
                            </div>
                            <button v-for="item in column.items" :key="item.key" type="button" :data-key="item.key"
                                    class="block" :class="[item.kind, sizeClass(item), { skipped: item.isSkipped, selected: isSelected(item), draggable: canDrag(item), 'drag-source': isDragSource(item) }]"
                                    :style="blockStyle(item)" :title="`${item.title} · ${item.timeText}`"
                                    @mousedown="onBlockMousedown(item, $event)" @click="onBlockClick(item, $event)">
                                <span class="block-title">{{ item.title }}</span>
                                <span class="block-sub">{{ isDragSource(item) ? `was ${item.rangeText}` : item.sub }}</span>
                                <span v-if="canDrag(item)" class="resize-handle" title="Drag to resize" @mousedown.stop="onResizeMousedown(item, $event)" @click.stop></span>
                            </button>
                            <!-- Where the dragged block would land, what's over the plan, and why it lands there -->
                            <template v-if="dragPreview && dragPreview.dayKey == column.key">
                                <div class="block ghost" :class="[drag.item.kind, sizeClass(dragPreview)]" :style="ghostStyle">
                                    <span class="block-title">{{ drag.item.title }}</span>
                                    <span class="block-sub">{{ dragPreview.rangeText }}</span>
                                </div>
                                <div v-if="dragPreview.overMinutes > 0" class="over-area" :style="spanStyle(dragPreview.end, dragPreview.planEnd)">
                                    <span>{{ formatMinutes(dragPreview.overMinutes) }} over</span>
                                </div>
                                <div class="drag-tag" :class="{ 'from-right': column.index >= days.length - 2 }" :style="{ top: `${dragPreview.tagTop}px` }">
                                    <span class="tag-label">{{ dragPreview.label }}</span>
                                    <span class="tag-note" :class="{ warn: dragPreview.overMinutes > 0 }">{{ dragPreview.note }}</span>
                                </div>
                            </template>
                        </div>
                    </div>
                </div>

                <SprintBlockPopover v-if="popoverItem" :key="`${popoverItem.key}-${+popoverItem.start}-${+popoverItem.end}`"
                                    :style="{ left: `${popover.left}px`, top: `${popover.top}px` }"
                                    :title="`${popoverItem.title} · ${popoverItem.dayText}`" :color="popoverItem.color"
                                    :day="popoverItem.day" :recommended="popoverItem.recommended"
                                    :queued="queue[popoverItem.key]" :isSkipped="!!skipped[popoverItem.key]"
                                    :candidates="popoverCandidates" :fixedMinutes="popoverItem.fixedMinutes" :fixedCount="popoverItem.fixedCount"
                                    :hasTypes="popoverItem.hasTypes" :timeSource="popoverItem.timeSource"
                                    :current="{ start: popoverItem.start, end: popoverItem.end }"
                                    @close="closePopover" @schedule="queueBlock(popoverItem, $event)" @planNow="planNow(popoverItem, $event)"
                                    @skip="skip(popoverItem)" @unskip="unskip(popoverItem)" @unqueue="unqueue(popoverItem)"
                                    @useRecommended="useRecommended(popoverItem)"/>

                <SprintOverflowPopover v-if="overflowItem" :key="overflowItem.key"
                                       :style="{ left: `${overflow.left}px`, top: `${overflow.top}px` }"
                                       :title="`${overflowItem.title} · ${overflowItem.dayText} · ${overflowItem.timeOnlyText}`" :color="overflowItem.color"
                                       :planMinutes="overflowItem.planMinutes" :blockMinutes="overflowItem.minutes" :rows="overflowRows"
                                       :nextBlock="overflowNextBlock" :planRangeText="overflowPlanRange" :isBusy="isMoving"
                                       @close="closeOverflow" @moveLeftovers="moveLeftovers(overflowItem)"
                                       @backToPlan="backToPlan(overflowItem)" @replan="replan(overflowItem)"/>
            </div>

            <!-- Side: the breakdown, or a block's panel -->
            <div v-if="!isNarrow || sideOpen || docked" class="side d-flex flex-column" :class="{ drawer: isNarrow }">
                <button v-if="isNarrow && !docked" type="button" class="link align-self-end" @click="sideOpen = false">Close</button>
                <template v-if="docked">
                    <div class="d-flex flex-row align-items-center">
                        <button type="button" class="link" @click="docked = null">{{ isNarrow ? '× Close' : '‹ Back to breakdown' }}</button>
                    </div>
                    <div class="docked">
                        <BlockEventPanel :key="docked.key" :_event="docked.event" :startPlanning="docked.startPlanning" :sprintRange="{ start: rangeStart, end: rangeEnd }"/>
                    </div>
                </template>
                <template v-else>
                    <SprintBreakdown :rows="breakdownRows"/>
                    <span class="hint">Click an empty block to schedule it, or a scheduled one to see its plan.</span>
                </template>
            </div>
        </div>
    </div>
</template>

<script>
import date from 'date-and-time';
import SprintBlockPopover from './SprintBlockPopover.vue';
import SprintBreakdown from './SprintBreakdown.vue';
import SprintOverflowPopover from './SprintOverflowPopover.vue';
import BlockEventPanel from '../item-panel/event/BlockEventPanel.vue';
import { getTodosInOrder } from '../item-panel/dynamic-planner/todosInOrder';
import { getBlockCandidates, sprintPlannedTodoIDs, blockTodoTypes, fixedTodoMinutes, dynamicFill, todoIDOf, DEFAULT_TIME_ESTIMATE_MINUTES } from '../item-panel/event/blockCandidates';
import { routineColor, isBlockRoutine, repeatIsOnDay, repeatTimes, atTime, toTimeInput, minutesBetween, formatMinutes, layOutLanes,
    minuteOfDay, routineEstimate, snapMove, snapResize, fitRows, rangeText } from './sprintBlocks';
import { EVENTTYPE } from '../../../model/constants';
import { firstDayOfWeek, addDay, startOfDay, endOfDay, toShortTimeString, toShortWeekdayString } from '../../../../utility/timeUtility';

const EVENT_COLOR = { main: '#9AA1AA', tint: '#F1F3F5', text: '#4B5563' };
// A half-hour block is 28px at this, room for one line
const MIN_HOUR_HEIGHT = 56;
// Blocks shorter than this show their name and time on one line
const TWO_LINE_HEIGHT = 38;

/* Sprint planning: the week's (or two weeks') blocks. Each block routine's recommended times are its blocks: scheduled
 * when the block event exists, otherwise empty. Click an empty block to queue it (with how it's planned), then
 * Schedule N blocks saves the queue in one request. Plan tasks now and scheduled blocks open the block's panel here */
export default {
    name: 'SprintView',
    components: { SprintBlockPopover, SprintBreakdown, SprintOverflowPopover, BlockEventPanel },
    data: function() {
        return {
            appStore: undefined,
            plannerStore: undefined,
            eventStore: undefined,
            iterationStore: undefined,
            routineStore: undefined,
            todoStore: undefined,
            goalStore: undefined,
            span: Number(localStorage.getItem('sprint-span')) == 14 ? 14 : 7,
            showEmpty: true,
            showEvents: true,
            // Blocks to schedule, by block key: { start, end, plan: 'later' | 'dynamic', tasks: [candidate] }
            queue: {},
            // Empty blocks skipped this sprint, by block key
            skipped: {},
            // Empty blocks dragged to another time (not saved until scheduled), by block key: { start, end, source }
            moved: {},
            // The block being dragged: { mode: 'move' | 'resize', item, x, y, grabOffset, started, preview }
            drag: null,
            // A click right after a drag is the drop, not a click
            suppressClick: false,
            // The planned block dropped shorter than its plan, whose choices are shown: { key, left, top }
            overflow: { key: null, left: 0, top: 0 },
            isMoving: false,
            priority: { todoIDs: [], labels: {} },
            popover: { key: null, left: 0, top: 0 },
            // The block whose panel is shown in the side: { key, event, startPlanning }
            docked: null,
            // The grid's visible height, so the hours can stretch to fill it
            gridHeight: 0,
            // Too narrow for the week and the side panel together: the side panel opens as a drawer
            isNarrow: false,
            sideOpen: false,
            isScheduling: false,
            isRepeating: false,
            notice: '',
        }
    },
    created: async function() {
        this.appStore = (await import(`@/store/appStore`)).useAppStore();
        this.plannerStore = (await import(`@/store/plannerStore`)).usePlannerStore();
        this.eventStore = (await import(`@/store/eventStore`)).useEventStore();
        this.iterationStore = (await import(`@/store/iterationStore`)).useIterationStore();
        this.routineStore = (await import(`@/store/routineStore`)).useRoutineStore();
        this.todoStore = (await import(`@/store/todoStore`)).useTodoStore();
        this.goalStore = (await import(`@/store/goalStore`)).useGoalStore();
        this.plannerStore.startClock();
        this.loadRange();
        this.priority = await getTodosInOrder(this.goalStore);
    },
    mounted() {
        // The hours fill the grid's height; when there are too many to fit at a readable size, the grid scrolls
        this.resizeObserver = new ResizeObserver(() => this.measureGrid());
        this.resizeObserver.observe(this.$refs.grid);
        this.resizeObserver.observe(this.$refs.view);
        this.measureGrid();
    },
    unmounted() {
        this.resizeObserver?.disconnect();
        document.removeEventListener('mousedown', this.closePopover);
        document.removeEventListener('mousedown', this.closeOverflow);
        document.removeEventListener('keydown', this.onKeydown);
        document.removeEventListener('mousemove', this.onDragMove);
        document.removeEventListener('mouseup', this.onDragEnd);
    },
    computed: {
        now() {
            return this.plannerStore ? this.plannerStore.currentTime : new Date();
        },
        rangeStart() {
            return firstDayOfWeek(this.plannerStore ? this.plannerStore.selectedDate : new Date());
        },
        days() {
            return Array.from({ length: this.span }, (x, i) => addDay(this.rangeStart, i));
        },
        rangeEnd() {
            return endOfDay(this.days[this.days.length - 1]);
        },
        rangeText() {
            return `${date.format(this.rangeStart, 'MMM D')} – ${date.format(this.days[this.days.length - 1], 'MMM D')}`;
        },
        isBusy() {
            return this.isScheduling || this.isRepeating;
        },
        /* Block routines in routine order; each one's index picks its color */
        blockRoutines() {
            if (!this.routineStore) return [];
            return this.routineStore.routines.filter(isBlockRoutine).sort((a, b) => a.id - b.id);
        },
        blockRepeats() {
            if (!this.plannerStore) return [];
            let routineIDs = this.blockRoutines.map(routine => routine.id);
            return this.plannerStore.repeats.filter(repeat => repeat.isBlock && repeat.isRoutineRepeat && routineIDs.includes(repeat.idRoutine));
        },
        rangeEvents() {
            if (!this.eventStore) return [];
            return this.eventStore.events.filter(event => event.startAt && event.endAt
                && +new Date(event.startAt) >= +this.rangeStart && +new Date(event.startAt) <= +this.rangeEnd);
        },
        blockEvents() {
            return this.rangeEvents.filter(event => event.type?.id == EVENTTYPE.BLOCKROUTINE);
        },
        /* Every block in the range, shown or not: [{ key, kind, day, start, end, routine, repeat, event, ... }] */
        allItems() {
            if (!this.todoStore || !this.iterationStore) return [];
            let items = [];
            let used = new Set();
            this.days.forEach(day => {
                let dayKey = day.toDateString();
                this.blockRepeats.filter(repeat => repeatIsOnDay(repeat, day)).forEach(repeat => {
                    let routine = this.blockRoutines.find(routine => routine.id == repeat.idRoutine);
                    let key = `repeat-${repeat.id}-${dayKey}`;
                    let recommended = repeatTimes(repeat, day);
                    let event = this.blockEvents.find(e => e.idRepeat == repeat.id && startOfDay(e.startAt).toDateString() == dayKey);
                    if (event) {
                        used.add(event.id);
                        items.push(this.scheduledItem(event, routine, repeat, day));
                        return;
                    }
                    let queued = this.queue[key];
                    let times = queued || this.moved[key] || recommended;
                    items.push({
                        key, routine, repeat, recommended,
                        day: startOfDay(times.start),
                        timeSource: this.sourceText(times.source, routine),
                        kind: queued ? 'queued' : 'empty',
                        isSkipped: !!this.skipped[key],
                        start: times.start, end: times.end,
                        ...this.routineFacts(routine, repeat),
                    });
                });
            });
            // Block events that aren't one of the repeats' blocks (e.g. a block planned at another time)
            this.blockEvents.filter(event => !used.has(event.id)).forEach(event => {
                let repeat = this.plannerStore.repeats.find(r => r.id == event.idRepeat);
                let routine = repeat ? this.blockRoutines.find(routine => routine.id == repeat.idRoutine) : undefined;
                items.push(this.scheduledItem(event, routine, repeat, startOfDay(event.startAt)));
            });
            this.rangeEvents.filter(event => event.type?.id != EVENTTYPE.BLOCKROUTINE && !event.isAllDay).forEach(event => {
                items.push({ key: `event-${event.id}`, kind: 'event', event, day: startOfDay(event.startAt),
                    start: new Date(event.startAt), end: new Date(event.endAt), title: event.text, color: EVENT_COLOR });
            });
            return items.map(item => this.decorate(item));
        },
        /* Empty blocks that can still be scheduled: not skipped, not over */
        openItems() {
            return this.allItems.filter(item => item.kind == 'empty' && !item.isSkipped && +item.end > +this.now);
        },
        shownItems() {
            return this.allItems.filter(item => {
                if (item.kind == 'event') return this.showEvents;
                if (item.kind == 'empty') return this.showEmpty && +item.end > +this.now;
                return true;
            });
        },
        hourRange() {
            let first = 7, last = 22;
            this.shownItems.forEach(item => {
                first = Math.min(first, item.start.getHours());
                let endHour = item.end.getHours() + (item.end.getMinutes() > 0 ? 1 : 0);
                if (item.end.toDateString() != item.start.toDateString()) endHour = 24;
                last = Math.max(last, endHour);
            });
            return { first, last: Math.min(last, 24) };
        },
        hourCount() {
            return this.hourRange.last - this.hourRange.first;
        },
        /* Pixels per hour: enough to fill the grid, but never so few that a half-hour block can't show its name */
        hourHeight() {
            let fill = this.gridHeight > 0 ? Math.floor(this.gridHeight / this.hourCount) : 0;
            return Math.max(MIN_HOUR_HEIGHT, fill);
        },
        hourLabels() {
            return Array.from({ length: this.hourCount }, (x, i) => {
                let hour = this.hourRange.first + i;
                let text = hour == 0 ? '12 AM' : hour < 12 ? `${hour} AM` : hour == 12 ? '12 PM' : `${hour - 12} PM`;
                return { value: hour, text };
            });
        },
        columns() {
            let today = startOfDay(this.now).toDateString();
            return this.days.map((day, index) => {
                let dayKey = day.toDateString();
                let items = layOutLanes(this.shownItems.filter(item => item.day.toDateString() == dayKey));
                let isToday = dayKey == today;
                let nowMinutes = (this.now.getHours() - this.hourRange.first) * 60 + this.now.getMinutes();
                return {
                    key: dayKey, index, items, isToday,
                    isPast: +day < +startOfDay(this.now),
                    dow: date.format(day, 'ddd'),
                    date: date.format(day, 'D'),
                    nowTop: isToday && nowMinutes >= 0 && nowMinutes <= this.hourCount * 60 ? nowMinutes / 60 * this.hourHeight : null,
                };
            });
        },
        queuedCount() {
            return Object.keys(this.queue).length;
        },
        breakdownRows() {
            return this.blockRoutines.map((routine, index) => {
                let mine = this.allItems.filter(item => item.routine?.id == routine.id);
                let minutes = list => list.reduce((sum, item) => sum + minutesBetween(item.start, item.end), 0);
                return {
                    routine, color: routineColor(index),
                    scheduled: minutes(mine.filter(item => item.kind == 'scheduled')),
                    queued: minutes(mine.filter(item => item.kind == 'queued')),
                    open: minutes(mine.filter(item => item.kind == 'empty' && !item.isSkipped && +item.end > +this.now)),
                };
            }).filter(row => row.scheduled + row.queued + row.open > 0);
        },
        popoverItem() {
            return this.popover.key ? this.allItems.find(item => item.key == this.popover.key && item.kind != 'scheduled' && item.kind != 'event') : undefined;
        },
        popoverCandidates() {
            return this.popoverItem ? this.candidatesFor(this.popoverItem) : [];
        },
        /* The dragged routine's recommended slots, by day key */
        dragSlots() {
            if (!this.drag || !this.drag.started) return {};
            let slots = {};
            this.days.forEach(day => { slots[day.toDateString()] = this.slotsFor(this.drag.item.routine, day).filter(slot => +slot.end > +this.now); });
            return slots;
        },
        /* Where the dragged block would land, with the tag that says why */
        dragPreview() {
            let preview = this.drag?.preview;
            if (!preview) return null;
            let item = this.drag.item;
            let minutes = minutesBetween(preview.start, preview.end);
            let range = rangeText(preview.start, preview.end);
            let rows = item.planRows || [];
            let overMinutes = rows.length > 0 ? Math.max(item.planMinutes - minutes, 0) : 0;
            let label, note;
            if (this.drag.mode == 'move') {
                label = preview.source == 'recommended' ? `Recommended · ${range}`
                    : preview.source == 'estimate' ? `Estimate · ${formatMinutes(minutes)} · ${range}` : `15-min steps · ${range}`;
                // Only tasks on the event move; the routine's todos are the routine's on whatever day the block is
                let taskCount = rows.filter(row => row.isMapped && !row.isDone).length;
                note = item.kind == 'scheduled' && taskCount > 0
                    ? `${taskCount} ${taskCount == 1 ? 'task moves' : 'tasks move'} with it · ${overMinutes > 0 ? `${formatMinutes(overMinutes)} over the plan` : `${formatMinutes(minutes - item.planMinutes)} to spare`}`
                    : preview.source == 'estimate' ? 'your usual length' : preview.source == 'steps' ? 'keeps its length' : 'snaps here first';
            } else {
                label = `${range} · ${overMinutes > 0 ? `${formatMinutes(overMinutes)} over the plan` : formatMinutes(minutes)}`;
                let wontFit = fitRows(rows, minutes).filter(row => !row.fits);
                let first = wontFit[0];
                note = first ? `${first.text} (${formatMinutes(first.minutes)})${wontFit.length > 1 ? ` and ${wontFit.length - 1} more` : ''} won’t fit`
                    : { plan: 'fits the plan exactly', recommended: 'the recommended end', estimate: 'snapped to your usual length', steps: '15-minute steps' }[preview.source];
            }
            let bottom = this.topOf(preview.end);
            let planEnd = new Date(+preview.start + item.planMinutes * 60000);
            return {
                ...preview, label, note, overMinutes, planEnd,
                rangeText: range,
                dayKey: preview.start.toDateString(),
                tagTop: (overMinutes > 0 ? this.topOf(planEnd) : bottom) + 4,
            };
        },
        ghostStyle() {
            let preview = this.dragPreview;
            let color = this.drag.item.color;
            return { ...this.spanStyle(preview.start, preview.end), '--main': color.main, '--tint': color.tint, '--text': color.text };
        },
        overflowItem() {
            return this.overflow.key ? this.allItems.find(item => item.key == this.overflow.key && item.kind == 'scheduled') : undefined;
        },
        overflowRows() {
            return this.overflowItem ? fitRows(this.overflowItem.planRows, this.overflowItem.minutes) : [];
        },
        /* The routine's next scheduled block after this one, for the tasks that no longer fit */
        overflowNextBlock() {
            let item = this.overflowItem;
            if (!item || !item.routine) return undefined;
            let next = this.allItems.filter(other => other.kind == 'scheduled' && other.routine?.id == item.routine.id && +other.start > +item.start)
                .sort((a, b) => +a.start - +b.start)[0];
            if (!next) return undefined;
            return { idEvent: next.event.id, label: `${date.format(next.start, 'ddd')}’s ${item.routine.text} block` };
        },
        overflowPlanRange() {
            let item = this.overflowItem;
            return item ? rangeText(item.start, new Date(+item.start + item.planMinutes * 60000), false) : '';
        },
    },
    methods: {
        formatMinutes,
        loadRange() {
            if (!this.eventStore) return;
            this.eventStore.fetchEvents(this.rangeStart, this.rangeEnd);
            this.iterationStore.getIterationsInRange(+this.rangeStart, +this.rangeEnd);
        },
        move(direction) {
            this.closePopover();
            this.plannerStore.selectDate(addDay(this.rangeStart, direction * this.span));
        },
        setSpan(span) {
            this.span = span;
            localStorage.setItem('sprint-span', span);
        },
        colorOf(routine) {
            let index = this.blockRoutines.findIndex(r => r.id == routine?.id);
            return index < 0 ? EVENT_COLOR : routineColor(index);
        },
        /* What a block of the routine always has: its todos' minutes, and whether it has types to plan from */
        routineFacts(routine, repeat) {
            return {
                title: routine?.text || 'Block',
                fixedCount: (routine?.todoIDs || []).length,
                fixedMinutes: this.todoStore ? fixedTodoMinutes(routine, repeat, this.todoStore) : 0,
                hasTypes: blockTodoTypes(routine).length > 0,
            };
        },
        scheduledItem(event, routine, repeat, day) {
            let planRows = this.planRowsOf(event, routine, repeat);
            return {
                key: `event-${event.id}`, kind: 'scheduled', event, routine, repeat, day,
                start: new Date(event.startAt), end: new Date(event.endAt),
                ...this.routineFacts(routine, repeat),
                title: event.text || routine?.text || 'Block',
                planRows,
                planMinutes: planRows.reduce((sum, row) => sum + row.minutes, 0),
            };
        },
        /* A scheduled block's plan, in order: the routine's todos, then the tasks planned from its types.
         * [{ key, text, minutes, isDone, isMapped (its task is on the event, so it moves with it), idIteration (tasks from types
         * only, the ones that can move to another block) }] */
        planRowsOf(event, routine, repeat) {
            let fixedIDs = routine?.todoIDs || [];
            let mapped = (event.iterations || []).map(iteration => this.iterationStore.getLoadedIterationsWithIDs([iteration.id])[0] || iteration);
            let fixed = fixedIDs.map(idTodo => {
                let todo = this.todoStore.getItem(idTodo);
                if (!todo) return undefined;
                let repeat_Todo = (todo.repeats || []).find(r => r.routineRepeatID == repeat?.id);
                let task = mapped.find(iteration => todoIDOf(iteration) == idTodo);
                return { key: `todo-${idTodo}`, text: todo.text, isDone: !!task?.completedAt, isMapped: !!task,
                    minutes: repeat_Todo?.timeEstimate || todo.timeEstimate || DEFAULT_TIME_ESTIMATE_MINUTES };
            }).filter(row => row);
            let fromTypes = mapped.filter(iteration => !fixedIDs.includes(todoIDOf(iteration))).map(iteration => {
                let todo = this.todoStore.getItem(todoIDOf(iteration));
                return { key: `iteration-${iteration.id}`, idIteration: iteration.id, isMapped: true, text: iteration.text || todo?.text || 'Task',
                    isDone: !!iteration.completedAt, minutes: todo?.timeEstimate || DEFAULT_TIME_ESTIMATE_MINUTES };
            });
            return [...fixed, ...fromTypes];
        },
        sourceText(source, routine) {
            if (source == 'estimate') return `estimate · your usual ${formatMinutes(this.estimateFor(routine) || 0)}`;
            if (source == 'steps') return 'moved in 15-minute steps';
            if (source == 'recommended') return 'a recommended time that day';
            return '';
        },
        /* Adds what every block shows: its color, time and second line */
        decorate(item) {
            let minutes = minutesBetween(item.start, item.end);
            let timeText = `${toShortTimeString(item.start)} – ${toShortTimeString(item.end)}`;
            let sub;
            if (item.kind == 'scheduled') {
                // Everything in the block, as its panel lists it: the routine's todos and the tasks planned from types
                let count = item.planRows.length;
                sub = count > 0 ? `${count} ${count == 1 ? 'task' : 'tasks'} · ${formatMinutes(minutes)}`
                    : item.hasTypes ? `Not planned · ${formatMinutes(minutes)}` : formatMinutes(minutes);
            } else if (item.kind == 'queued') {
                let queued = this.queue[item.key];
                sub = queued.plan == 'dynamic' ? `+ Dynamic · ${queued.tasks.length} ${queued.tasks.length == 1 ? 'task' : 'tasks'}` : `+ Plan later · ${formatMinutes(minutes)}`;
            } else if (item.kind == 'empty') {
                sub = item.isSkipped ? 'Skipped' : `Empty · ${formatMinutes(minutes)}`;
            } else {
                sub = timeText;
            }
            return {
                ...item, sub, timeText, minutes,
                rangeText: rangeText(item.start, item.end),
                timeOnlyText: rangeText(item.start, item.end, false),
                color: item.color || this.colorOf(item.routine),
                dayText: toShortWeekdayString(item.day, true),
            };
        },
        measureGrid() {
            let grid = this.$refs.grid;
            if (!grid) return;
            this.gridHeight = Math.max(grid.clientHeight - (this.$refs.dayHeads?.offsetHeight || 0) - 8, 0);
            // The week needs about 56 + 7 × 84px; next to a 300px side panel that's ~1000px
            this.isNarrow = (this.$refs.view?.clientWidth || 0) < 1000;
        },
        /* Short blocks put their name and time on one line, and the shortest drop the time */
        sizeClass(item) {
            let height = minutesBetween(item.start, item.end) / 60 * this.hourHeight;
            if (height < 22) return 'tiny';
            return height < TWO_LINE_HEIGHT ? 'one-line' : '';
        },
        blockStyle(item) {
            let top = ((item.start.getHours() - this.hourRange.first) * 60 + item.start.getMinutes()) / 60 * this.hourHeight;
            let height = Math.max(minutesBetween(item.start, item.end) / 60 * this.hourHeight, 18);
            let width = 100 / (item.lanes || 1);
            let style = {
                top: `${top}px`, height: `${height - 2}px`,
                left: `calc(${width * (item.lane || 0)}% + 2px)`, width: `calc(${width}% - 4px)`,
                '--main': item.color.main, '--tint': item.color.tint, '--text': item.color.text,
            };
            return style;
        },
        isSelected(item) {
            return item.key == this.popover.key || (this.docked && this.docked.key == item.key);
        },
        onBlockClick(item, ev) {
            if (item.kind == 'event' || this.suppressClick) return;
            if (item.kind == 'scheduled') {
                this.closePopover();
                this.docked = { key: item.key, event: item.event, startPlanning: false };
                return;
            }
            this.openPopover(item, ev.currentTarget);
        },
        /* Where a popover beside the block's element goes, in the grid's scrolled coordinates */
        anchorTo(element) {
            let grid = this.$refs.grid;
            let gridRect = grid.getBoundingClientRect();
            let rect = element.getBoundingClientRect();
            let width = 340;
            let left = rect.right - gridRect.left + grid.scrollLeft + 8;
            if (left + width > grid.scrollLeft + grid.clientWidth) left = Math.max(grid.scrollLeft, rect.left - gridRect.left + grid.scrollLeft - width);
            let top = Math.max(grid.scrollTop, rect.top - gridRect.top + grid.scrollTop - 8);
            return { left, top };
        },
        openPopover(item, element) {
            this.closeOverflow();
            this.popover = { key: item.key, ...this.anchorTo(element) };
            document.addEventListener('mousedown', this.closePopover);
            document.addEventListener('keydown', this.onKeydown);
        },
        closePopover() {
            if (!this.popover.key) return;
            this.popover = { key: null, left: 0, top: 0 };
            document.removeEventListener('mousedown', this.closePopover);
            document.removeEventListener('keydown', this.onKeydown);
        },
        onKeydown(e) {
            if (e.key != 'Escape') return;
            this.closePopover();
            this.closeOverflow();
        },
        /* The block's candidates, without todos already going in another block that day (queued, or mapped to a
         * scheduled block), so one task isn't planned into two blocks */
        /* extraExclude: todos picked for other blocks that aren't in this.queue yet (Fill empty blocks builds its own) */
        candidatesFor(item, extraExclude = []) {
            let dayKey = item.day.toDateString();
            // Not suggested again: todos in other queued blocks this sprint, and todos planned on other days of it
            let exclude = [...extraExclude, ...sprintPlannedTodoIDs({ iterationStore: this.iterationStore, events: this.rangeEvents,
                start: this.rangeStart, end: this.rangeEnd, day: item.day, now: this.now })];
            Object.entries(this.queue).forEach(([key, queued]) => {
                if (key != item.key) exclude.push(...queued.tasks.map(task => task.todo.id));
            });
            this.allItems.filter(other => other.kind == 'scheduled' && other.day.toDateString() == dayKey).forEach(other => {
                (other.event.iterations || []).forEach(iteration => {
                    let idTodo = todoIDOf(iteration) ?? this.iterationStore.getLoadedIterationsWithIDs([iteration.id])[0]?.idTodo;
                    if (idTodo != null) exclude.push(idTodo);
                });
            });
            return getBlockCandidates({ todoStore: this.todoStore, iterationStore: this.iterationStore, routine: item.routine,
                day: item.day, priority: this.priority, excludeTodoIDs: exclude });
        },
        queueBlock(item, { start, end, plan, tasks }) {
            // A time typed in the popover has no snap source; one from a drag keeps it
            let source = (+start == +item.start && +end == +item.end) ? (this.queue[item.key] || this.moved[item.key])?.source : undefined;
            this.queue = { ...this.queue, [item.key]: { start, end, plan, tasks, source, repeat: item.repeat, routine: item.routine } };
            this.unskip(item);
            this.closePopover();
        },
        unqueue(item) {
            let queue = { ...this.queue };
            delete queue[item.key];
            this.queue = queue;
            this.closePopover();
        },
        /* Back to the block's recommended time (and day) */
        useRecommended(item) {
            let moved = { ...this.moved };
            delete moved[item.key];
            this.moved = moved;
            let queued = this.queue[item.key];
            if (queued) this.queue = { ...this.queue, [item.key]: { ...queued, start: item.recommended.start, end: item.recommended.end, source: undefined } };
        },

        /* ---- Moving and resizing ---- */
        canDrag(item) {
            return ['empty', 'queued', 'scheduled'].includes(item.kind) && !item.isSkipped && !this.isBusy && !this.isMoving;
        },
        isDragSource(item) {
            return !!this.drag?.started && this.drag.item.key == item.key;
        },
        topOf(time) {
            return ((time.getHours() - this.hourRange.first) * 60 + time.getMinutes()) / 60 * this.hourHeight;
        },
        spanStyle(start, end) {
            return { top: `${this.topOf(start)}px`, height: `${Math.max(minutesBetween(start, end) / 60 * this.hourHeight, 14) - 2}px` };
        },
        /* The routine's recommended slots on the day */
        slotsFor(routine, day) {
            if (!routine) return [];
            return this.blockRepeats.filter(repeat => repeat.idRoutine == routine.id && repeatIsOnDay(repeat, day)).map(repeat => repeatTimes(repeat, day));
        },
        estimateFor(routine) {
            return routine ? routineEstimate(this.blockRepeats.filter(repeat => repeat.idRoutine == routine.id)) : undefined;
        },
        /* The day and minute of day under the pointer */
        pointerAt(e) {
            let rect = this.$refs.body.getBoundingClientRect();
            let columnWidth = (rect.width - 56) / this.days.length;
            let index = Math.min(Math.max(Math.floor((e.clientX - rect.left - 56) / columnWidth), 0), this.days.length - 1);
            let minute = this.hourRange.first * 60 + (e.clientY - rect.top) / this.hourHeight * 60;
            minute = Math.min(Math.max(minute, this.hourRange.first * 60), this.hourRange.last * 60);
            return { day: this.days[index], minute };
        },
        startDrag(mode, item, e) {
            if (e.button != 0 || !this.canDrag(item)) return;
            e.preventDefault();
            let { minute } = this.pointerAt(e);
            this.drag = { mode, item, x: e.clientX, y: e.clientY, grabOffset: minute - minuteOfDay(item.start), started: false, preview: null };
            document.addEventListener('mousemove', this.onDragMove);
            document.addEventListener('mouseup', this.onDragEnd);
        },
        onBlockMousedown(item, e) {
            this.startDrag('move', item, e);
        },
        onResizeMousedown(item, e) {
            this.startDrag('resize', item, e);
        },
        onDragMove(e) {
            let drag = this.drag;
            if (!drag) return;
            if (!drag.started) {
                if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 5) return;
                drag.started = true;
                this.closePopover();
                this.closeOverflow();
            }
            let item = drag.item;
            let { day, minute } = this.pointerAt(e);
            let estimate = this.estimateFor(item.routine);
            if (drag.mode == 'move') {
                drag.preview = snapMove({ day, rawStartMinute: minute - drag.grabOffset, pointerMinute: minute,
                    lengthMinutes: minutesBetween(item.start, item.end), slots: this.slotsFor(item.routine, day), estimate });
                return;
            }
            let startMinute = minuteOfDay(item.start);
            let stops = this.slotsFor(item.routine, item.start).filter(slot => +slot.end > +item.start)
                .map(slot => ({ minute: minuteOfDay(slot.end), source: 'recommended' }));
            if (estimate) stops.push({ minute: startMinute + estimate, source: 'estimate' });
            if (item.planRows?.length) stops.push({ minute: startMinute + item.planMinutes, source: 'plan' });
            let { end, source } = snapResize({ day: item.start, startMinute, rawEndMinute: minute, stops });
            drag.preview = { start: item.start, end, source };
        },
        onDragEnd() {
            document.removeEventListener('mousemove', this.onDragMove);
            document.removeEventListener('mouseup', this.onDragEnd);
            let drag = this.drag;
            this.drag = null;
            if (!drag?.started || !drag.preview) return;
            // The click that follows this mouseup is the drop
            this.suppressClick = true;
            setTimeout(() => this.suppressClick = false, 0);
            this.drop(drag.item, drag.preview);
        },
        async drop(item, { start, end, source }) {
            if (+start == +item.start && +end == +item.end) return;
            if (item.kind == 'empty') {
                this.moved = { ...this.moved, [item.key]: { start, end, source } };
                return;
            }
            if (item.kind == 'queued') {
                let queued = this.queue[item.key];
                let tasks = queued.tasks;
                // A dynamic plan is for the block's length, so it's refilled for the new one
                if (queued.plan == 'dynamic' && item.hasTypes) {
                    let open = Math.max(minutesBetween(start, end) - item.fixedMinutes, 0);
                    tasks = dynamicFill(this.candidatesFor({ ...item, day: startOfDay(start) }), open);
                }
                this.queue = { ...this.queue, [item.key]: { ...queued, start, end, source, tasks } };
                return;
            }
            // A scheduled block is saved now; its unfinished tasks move with it
            this.isMoving = true;
            try {
                let events = await this.eventStore.moveBlock(item.event.id, start.toJSON(), end.toJSON());
                if (!events) return;
                this.iterationStore.getIterationsInRange(+this.rangeStart, +this.rangeEnd);
                let open = item.planRows.filter(row => !row.isDone);
                if (open.length > 0 && minutesBetween(start, end) < item.planMinutes) this.openOverflow(item.key);
            } finally {
                this.isMoving = false;
            }
        },
        openOverflow(key) {
            this.$nextTick(() => {
                let element = this.$refs.grid?.querySelector(`[data-key="${key}"]`);
                if (!element) return;
                this.overflow = { key, ...this.anchorTo(element) };
                document.addEventListener('mousedown', this.closeOverflow);
                document.addEventListener('keydown', this.onKeydown);
            });
        },
        closeOverflow() {
            if (!this.overflow.key) return;
            this.overflow = { key: null, left: 0, top: 0 };
            document.removeEventListener('mousedown', this.closeOverflow);
        },
        /* Sends the tasks that don't fit to the routine's next block */
        async moveLeftovers(item) {
            let next = this.overflowNextBlock;
            let leftovers = this.overflowRows.filter(row => !row.fits && row.idIteration);
            if (!next || leftovers.length == 0) return;
            await this.moveScheduled(item, item.start, item.end, leftovers.map(row => ({ idIteration: row.idIteration, idEvent: next.idEvent })));
        },
        /* Resizes the block back to its plan's length */
        async backToPlan(item) {
            await this.moveScheduled(item, item.start, new Date(+item.start + item.planMinutes * 60000));
        },
        replan(item) {
            this.closeOverflow();
            this.docked = { key: item.key, event: item.event, startPlanning: true };
        },
        async moveScheduled(item, start, end, moveOut = []) {
            this.isMoving = true;
            try {
                let events = await this.eventStore.moveBlock(item.event.id, start.toJSON(), end.toJSON(), moveOut);
                if (!events) return;
                this.iterationStore.getIterationsInRange(+this.rangeStart, +this.rangeEnd);
                this.closeOverflow();
            } finally {
                this.isMoving = false;
            }
        },
        skip(item) {
            this.skipped = { ...this.skipped, [item.key]: true };
            this.closePopover();
        },
        unskip(item) {
            if (!this.skipped[item.key]) return;
            let skipped = { ...this.skipped };
            delete skipped[item.key];
            this.skipped = skipped;
        },
        /* Plan tasks now: opens the block's panel in planning, at the chosen time. Its Save plan creates the block */
        planNow(item, { start, end }) {
            let queue = { ...this.queue };
            delete queue[item.key];
            this.queue = queue;
            this.closePopover();
            this.docked = { key: item.key, startPlanning: true, event: {
                id: -1, repeat: item.repeat, idRepeat: item.repeat.id, text: item.routine?.text || '',
                startAt: start.toJSON(), endAt: end.toJSON(),
                isBlock: true, isAllDay: false, isRecommended: false, isVisible: true, itemType: 'event', iterations: [],
                type: { id: EVENTTYPE.BLOCKROUTINE, text: 'Block', description: 'Event', altText: '', position: null, iterations: [] },
            } };
        },
        /* Queues every open block with a dynamic plan, at its recommended time */
        fillEmptyBlocks() {
            this.closePopover();
            let added = 0;
            let queue = { ...this.queue };
            this.openItems.forEach(item => {
                let open = Math.max(minutesBetween(item.start, item.end) - item.fixedMinutes, 0);
                // Todos picked for earlier blocks this sprint aren't picked again
                let picked = Object.entries(queue).filter(([key]) => key != item.key)
                    .flatMap(([, q]) => q.tasks.map(task => task.todo.id));
                let tasks = item.hasTypes ? dynamicFill(this.candidatesFor(item, picked), open) : [];
                queue[item.key] = { start: item.start, end: item.end, plan: 'dynamic', tasks, repeat: item.repeat, routine: item.routine };
                added++;
            });
            this.queue = queue;
            this.notice = `Queued ${added} ${added == 1 ? 'block' : 'blocks'} with a dynamic plan`;
        },
        /* Queues the blocks scheduled last week, at the same times, where this week's block is still empty */
        async repeatLastWeek() {
            this.closePopover();
            this.isRepeating = true;
            try {
                let lastStart = addDay(this.rangeStart, -7);
                await this.eventStore.fetchEvents(lastStart, endOfDay(addDay(this.rangeStart, -1)));
                let lastWeek = this.eventStore.events.filter(event => event.type?.id == EVENTTYPE.BLOCKROUTINE && event.idRepeat != null
                    && +new Date(event.startAt) >= +lastStart && +new Date(event.startAt) < +this.rangeStart);
                let queue = { ...this.queue };
                let added = 0;
                lastWeek.forEach(event => {
                    let day = addDay(startOfDay(event.startAt), 7);
                    let item = this.openItems.find(item => item.repeat?.id == event.idRepeat && item.day.toDateString() == day.toDateString());
                    if (!item || queue[item.key]) return;
                    let start = atTime(day, toTimeInput(new Date(event.startAt)));
                    let end = atTime(day, toTimeInput(new Date(event.endAt)));
                    if (+end <= +start) return;
                    queue[item.key] = { start, end, plan: 'later', tasks: [], repeat: item.repeat, routine: item.routine };
                    added++;
                });
                this.queue = queue;
                this.notice = added > 0 ? `Queued ${added} ${added == 1 ? 'block' : 'blocks'} from last week` : 'Nothing from last week to repeat';
            } finally {
                this.isRepeating = false;
            }
        },
        /* Saves the queue in one request: each block's event and its dynamic plan's tasks (an existing task is moved in) */
        async scheduleQueued() {
            if (this.queuedCount == 0) return;
            this.closePopover();
            this.isScheduling = true;
            try {
                let blocks = Object.entries(this.queue).map(([key, queued]) => ({
                    clientKey: key,
                    text: queued.routine?.text || 'Block',
                    start: queued.start.toJSON(),
                    end: queued.end.toJSON(),
                    idRepeat: queued.repeat?.id,
                    tasks: queued.tasks.map(task => ({
                        idTodo: task.todo.id,
                        idIteration: task.iteration ? task.iteration.id : null,
                        idRepeat: task.iteration ? null : (task.repeat?.id ?? null),
                        points: task.todo.points ?? null,
                    })),
                }));
                let created = await this.eventStore.scheduleBlocks(blocks);
                if (!created) return;
                this.queue = {};
                this.notice = `Scheduled ${created.length} ${created.length == 1 ? 'block' : 'blocks'}`;
                // Pick up the tasks it created and moved
                this.iterationStore.getIterationsInRange(+this.rangeStart, +this.rangeEnd);
            } finally {
                this.isScheduling = false;
            }
        },
    },
    watch: {
        rangeStart(value, old) {
            if (+value == +old) return;
            this.loadRange();
        },
        span() {
            this.loadRange();
        },
    },
}
</script>

<style scoped>
.sprint-view {
    padding: 14px 18px 0;
    font-size: 13px;
    text-align: left;
    overflow: hidden;
}

.head {
    gap: 8px;
    flex-wrap: wrap;
}

.page-title {
    font-size: 20px;
    font-weight: 700;
    color: #1F2328;
    margin-right: 6px;
}

.arrow {
    border: none;
    background: transparent;
    font-size: 18px;
    line-height: 1;
    color: #4B5563;
    padding: 0 4px;
}

.range {
    font-size: 15px;
    font-weight: 500;
    color: #2F5BEA;
}

.segmented {
    margin-left: 10px;
    padding: 2px;
    border-radius: 8px;
    background-color: #F1F3F5;
}

.segmented button {
    border: none;
    background: transparent;
    padding: 3px 12px;
    border-radius: 6px;
    font-size: 12px;
    color: #6B7280;
}

.segmented button.active {
    background-color: white;
    color: #1F2328;
    font-weight: 500;
    box-shadow: 0 1px 2px rgba(0, 0, 0, .08);
}

.notice {
    font-size: 12px;
    color: #4B5563;
}

.btn-outline,
.btn-primary-pill {
    height: 32px;
    padding: 0 14px;
    border-radius: 16px;
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
}

.btn-outline {
    border: 1px solid #D0D5DB;
    background-color: white;
    color: #1F2328;
}

.btn-primary-pill {
    border: none;
    background-color: #2F5BEA;
    color: white;
}

.btn-outline:disabled,
.btn-primary-pill:disabled {
    opacity: .5;
}

.filters {
    gap: 16px;
    margin: 10px 0 8px;
}

.check {
    display: flex;
    align-items: center;
    gap: 6px;
    color: #1F2328;
    cursor: pointer;
}

.legend {
    gap: 8px;
}

.key {
    padding: 2px 8px;
    border-radius: 4px;
    font-size: 11px;
    font-weight: 500;
}

.key.scheduled {
    background-color: #EDE7FB;
    color: #5B21B6;
}

.key.empty {
    border: 1px dashed #7C3AED;
    color: #5B21B6;
}

.key.queued {
    border: 1px dotted #7C3AED;
    background-color: #F6F2FE;
    color: #5B21B6;
}

.key.event {
    background-color: #F1F3F5;
    color: #4B5563;
}

.main {
    flex: 1 1 auto;
    min-height: 0;
    gap: 18px;
}

.grid-scroll {
    position: relative;
    /* Opening a popover mustn't make the grid jump */
    overflow-anchor: none;
    flex: 1 1 auto;
    min-width: 0;
    overflow: auto;
    border: 1px solid #E3E6EA;
    border-radius: 10px 10px 0 0;
    border-bottom: none;
}

.day-heads {
    position: sticky;
    top: 0;
    z-index: 20;
    background-color: white;
    border-bottom: 1px solid #E3E6EA;
}

.hour-gutter {
    width: 56px;
    flex-shrink: 0;
}

.day-head {
    flex: 1 1 0;
    align-items: center;
    padding: 6px 0;
    border-left: 1px solid #EEF0F2;
}

.dow {
    font-size: 11px;
    color: #6B7280;
}

.date {
    font-size: 16px;
    font-weight: 600;
    color: #1F2328;
}

.day-head.today .date,
.day-head.today .dow {
    color: #2F5BEA;
}

.hour-label {
    position: absolute;
    right: 8px;
    font-size: 10px;
    color: #8A9099;
    white-space: nowrap;
}

.day-column {
    flex: 1 1 0;
    min-width: 84px;
    border-left: 1px solid #EEF0F2;
}

.day-column.past {
    background-color: #FAFBFC;
}

.hour-line {
    position: absolute;
    left: 0;
    right: 0;
    border-top: 1px solid #F1F3F5;
}

.now-line {
    position: absolute;
    left: 0;
    right: 0;
    z-index: 15;
    border-top: 2px solid #E53935;
}

.block {
    position: absolute;
    z-index: 10;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    overflow: hidden;
    padding: 3px 7px;
    border-radius: 5px;
    border: 1px solid transparent;
    text-align: left;
    line-height: 1.25;
    cursor: pointer;
}

.block-title {
    max-width: 100%;
    font-size: 12px;
    font-weight: 600;
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.block-sub {
    max-width: 100%;
    font-size: 11px;
    color: #4B5563;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.block.scheduled {
    background-color: var(--tint);
    border-left: 3px solid var(--main);
}

.block.empty {
    background-color: white;
    border: 1px dashed var(--main);
}

.block.queued {
    background-color: var(--tint);
    border: 1.5px dotted var(--main);
}

.block.one-line {
    flex-direction: row;
    align-items: center;
    gap: 6px;
    padding-top: 0;
    padding-bottom: 0;
}

.block.one-line .block-title {
    flex-shrink: 0;
    max-width: 65%;
}

.block.one-line .block-sub {
    flex-shrink: 1;
    min-width: 0;
}

.block.tiny {
    flex-direction: row;
    align-items: center;
    padding: 0 6px;
}

.block.tiny .block-title {
    font-size: 11px;
}

.block.tiny .block-sub {
    display: none;
}

.block.event {
    background-color: #F1F3F5;
    cursor: default;
}

.block.event .block-title {
    font-weight: 500;
}

.block.skipped {
    opacity: .45;
}

.block.selected {
    box-shadow: 0 0 0 2px #2F5BEA;
    z-index: 12;
}

/* ---- Moving and resizing ---- */
.body.dragging,
.body.dragging .block {
    cursor: grabbing;
    user-select: none;
}

.block.draggable {
    cursor: grab;
}

.resize-handle {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 7px;
    cursor: ns-resize;
}

.block.draggable:hover .resize-handle::after {
    content: '';
    position: absolute;
    left: 50%;
    bottom: 2px;
    width: 18px;
    height: 3px;
    margin-left: -9px;
    border-radius: 2px;
    background-color: var(--main);
    opacity: .6;
}

.block.drag-source {
    opacity: .4;
    background-color: white;
    border: 1px dashed var(--main);
}

.block.ghost {
    z-index: 25;
    left: 2px;
    width: calc(100% - 4px);
    pointer-events: none;
    background-color: var(--tint);
    border: 2px solid var(--main);
    box-shadow: 0 6px 18px rgba(15, 23, 42, .18);
}

.rec-slot {
    position: absolute;
    z-index: 5;
    left: 0;
    right: 0;
    pointer-events: none;
    background: repeating-linear-gradient(135deg, rgba(124, 58, 237, .10) 0 6px, rgba(124, 58, 237, .04) 6px 12px);
    border-top: 1px solid rgba(124, 58, 237, .35);
    border-bottom: 1px solid rgba(124, 58, 237, .35);
}

.rec-slot span {
    position: absolute;
    right: 4px;
    bottom: 2px;
    font-size: 9px;
    font-weight: 600;
    color: #6D28D9;
    text-transform: uppercase;
    letter-spacing: .03em;
}

.over-area {
    position: absolute;
    z-index: 24;
    left: 2px;
    width: calc(100% - 4px);
    pointer-events: none;
    border-radius: 0 0 5px 5px;
    border: 1.5px dashed #D97706;
    border-top: none;
    background-color: rgba(253, 230, 138, .55);
}

.over-area span {
    position: absolute;
    left: 6px;
    top: 2px;
    font-size: 10px;
    font-weight: 600;
    color: #B45309;
}

.drag-tag {
    position: absolute;
    z-index: 30;
    left: 2px;
    display: flex;
    flex-direction: column;
    min-width: 170px;
    padding: 5px 8px;
    border-radius: 8px;
    background-color: #1F2328;
    color: white;
    pointer-events: none;
    box-shadow: 0 4px 12px rgba(15, 23, 42, .2);
}

.drag-tag.from-right {
    left: auto;
    right: 2px;
}

.tag-label {
    font-size: 11px;
    font-weight: 600;
    white-space: nowrap;
}

.tag-note {
    font-size: 10px;
    color: #C9CED6;
    white-space: nowrap;
}

.tag-note.warn {
    color: #FCD34D;
}

.side {
    width: 300px;
    flex-shrink: 0;
    gap: 10px;
    overflow-y: auto;
    padding-bottom: 12px;
}

.side.drawer {
    position: absolute;
    z-index: 45;
    top: 0;
    right: 0;
    bottom: 0;
    width: 340px;
    padding: 12px;
    background-color: white;
    border-left: 1px solid #E3E6EA;
    box-shadow: -8px 0 24px rgba(15, 23, 42, .12);
}

.btn-outline.small {
    height: 26px;
    padding: 0 10px;
    font-size: 12px;
}

.btn-outline.small.active {
    border-color: #2F5BEA;
    color: #2F5BEA;
}

.side .docked {
    border: 1px solid #E3E6EA;
    border-radius: 10px;
    overflow: hidden;
}

.side .docked :deep(.block-event-panel) {
    height: auto;
    max-height: calc(100vh - 220px);
}

.hint {
    font-size: 12px;
    color: #8A9099;
}

.link {
    border: none;
    background: transparent;
    padding: 0;
    font-size: 12px;
    color: #2F5BEA;
}
</style>
