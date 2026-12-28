<template>
    <div class="sprint-view d-flex flex-column h-100">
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
            <div class="legend ms-auto d-flex flex-row">
                <span class="key scheduled">Scheduled</span>
                <span class="key empty">Empty</span>
                <span class="key queued">To schedule</span>
                <span class="key event">Event</span>
            </div>
        </div>

        <div class="main d-flex flex-row">
            <!-- Week grid -->
            <div class="grid-scroll" ref="grid" @scroll="closePopover">
                <div class="grid" :style="{ 'min-width': `${56 + days.length * 92}px` }">
                    <div class="day-heads d-flex flex-row">
                        <div class="hour-gutter"></div>
                        <div v-for="column in columns" :key="column.key" class="day-head d-flex flex-column" :class="{ today: column.isToday }">
                            <span class="dow">{{ column.dow }}</span>
                            <span class="date">{{ column.date }}</span>
                        </div>
                    </div>
                    <div class="body d-flex flex-row" :style="{ height: `${hourCount * hourHeight}px` }">
                        <div class="hour-gutter position-relative">
                            <span v-for="(hour, index) in hourLabels" :key="hour.value" class="hour-label"
                                  :style="{ top: `${index * hourHeight - 6}px` }">{{ index == 0 ? '' : hour.text }}</span>
                        </div>
                        <div v-for="column in columns" :key="column.key" class="day-column position-relative" :class="{ past: column.isPast }">
                            <div v-for="n in hourCount" :key="n" class="hour-line" :style="{ top: `${n * hourHeight}px` }"></div>
                            <div v-if="column.nowTop != null" class="now-line" :style="{ top: `${column.nowTop}px` }"></div>
                            <button v-for="item in column.items" :key="item.key" type="button"
                                    class="block" :class="[item.kind, { skipped: item.isSkipped, selected: isSelected(item) }]"
                                    :style="blockStyle(item)" :title="`${item.title} · ${item.timeText}`"
                                    @click="onBlockClick(item, $event)">
                                <span class="block-title">{{ item.title }}</span>
                                <span class="block-sub">{{ item.sub }}</span>
                            </button>
                        </div>
                    </div>
                </div>

                <SprintBlockPopover v-if="popoverItem" :key="popoverItem.key"
                                    :style="{ left: `${popover.left}px`, top: `${popover.top}px` }"
                                    :title="`${popoverItem.title} · ${popoverItem.dayText}`" :color="popoverItem.color"
                                    :day="popoverItem.day" :recommended="popoverItem.recommended"
                                    :queued="queue[popoverItem.key]" :isSkipped="!!skipped[popoverItem.key]"
                                    :candidates="popoverCandidates" :fixedMinutes="popoverItem.fixedMinutes" :fixedCount="popoverItem.fixedCount"
                                    :hasTypes="popoverItem.hasTypes"
                                    @close="closePopover" @schedule="queueBlock(popoverItem, $event)" @planNow="planNow(popoverItem, $event)"
                                    @skip="skip(popoverItem)" @unskip="unskip(popoverItem)" @unqueue="unqueue(popoverItem)"/>
            </div>

            <!-- Side: the breakdown, or a block's panel -->
            <div class="side d-flex flex-column">
                <template v-if="docked">
                    <div class="d-flex flex-row align-items-center">
                        <button type="button" class="link" @click="docked = null">‹ Back to breakdown</button>
                    </div>
                    <div class="docked">
                        <BlockEventPanel :key="docked.key" :_event="docked.event" :startPlanning="docked.startPlanning"/>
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
import BlockEventPanel from '../item-panel/event/BlockEventPanel.vue';
import { getTodosInOrder } from '../item-panel/dynamic-planner/todosInOrder';
import { getBlockCandidates, blockTodoTypes, fixedTodoMinutes, dynamicFill, todoIDOf } from '../item-panel/event/blockCandidates';
import { routineColor, isBlockRoutine, repeatIsOnDay, repeatTimes, atTime, toTimeInput, minutesBetween, formatMinutes, layOutLanes } from './sprintBlocks';
import { EVENTTYPE } from '../../../model/constants';
import { firstDayOfWeek, addDay, startOfDay, endOfDay, toShortTimeString, toShortWeekdayString } from '../../../../utility/timeUtility';

const EVENT_COLOR = { main: '#9AA1AA', tint: '#F1F3F5', text: '#4B5563' };

/* Sprint planning: the week's (or two weeks') blocks. Each block routine's recommended times are its blocks: scheduled
 * when the block event exists, otherwise empty. Click an empty block to queue it (with how it's planned), then
 * Schedule N blocks saves the queue in one request. Plan tasks now and scheduled blocks open the block's panel here */
export default {
    name: 'SprintView',
    components: { SprintBlockPopover, SprintBreakdown, BlockEventPanel },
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
            priority: { todoIDs: [], labels: {} },
            popover: { key: null, left: 0, top: 0 },
            // The block whose panel is shown in the side: { key, event, startPlanning }
            docked: null,
            hourHeight: 32,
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
    unmounted() {
        document.removeEventListener('mousedown', this.closePopover);
        document.removeEventListener('keydown', this.onKeydown);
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
                    let times = queued || recommended;
                    items.push({
                        key, day, routine, repeat, recommended,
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
        hourLabels() {
            return Array.from({ length: this.hourCount }, (x, i) => {
                let hour = this.hourRange.first + i;
                let text = hour == 0 ? '12 AM' : hour < 12 ? `${hour} AM` : hour == 12 ? '12 PM' : `${hour - 12} PM`;
                return { value: hour, text };
            });
        },
        columns() {
            let today = startOfDay(this.now).toDateString();
            return this.days.map(day => {
                let dayKey = day.toDateString();
                let items = layOutLanes(this.shownItems.filter(item => item.day.toDateString() == dayKey));
                let isToday = dayKey == today;
                let nowMinutes = (this.now.getHours() - this.hourRange.first) * 60 + this.now.getMinutes();
                return {
                    key: dayKey, items, isToday,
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
            return {
                key: `event-${event.id}`, kind: 'scheduled', event, routine, repeat, day,
                start: new Date(event.startAt), end: new Date(event.endAt),
                ...this.routineFacts(routine, repeat),
                title: event.text || routine?.text || 'Block',
            };
        },
        /* Adds what every block shows: its color, time and second line */
        decorate(item) {
            let minutes = minutesBetween(item.start, item.end);
            let timeText = `${toShortTimeString(item.start)} – ${toShortTimeString(item.end)}`;
            let sub;
            if (item.kind == 'scheduled') {
                let count = (item.event.iterations || []).length;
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
                ...item, sub, timeText,
                color: item.color || this.colorOf(item.routine),
                dayText: toShortWeekdayString(item.day, true),
            };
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
            if (item.kind == 'event') return;
            if (item.kind == 'scheduled') {
                this.closePopover();
                this.docked = { key: item.key, event: item.event, startPlanning: false };
                return;
            }
            this.openPopover(item, ev.currentTarget);
        },
        openPopover(item, element) {
            let grid = this.$refs.grid;
            let gridRect = grid.getBoundingClientRect();
            let rect = element.getBoundingClientRect();
            let width = 340;
            let left = rect.right - gridRect.left + grid.scrollLeft + 8;
            if (left + width > grid.scrollLeft + grid.clientWidth) left = Math.max(grid.scrollLeft, rect.left - gridRect.left + grid.scrollLeft - width);
            let top = Math.max(grid.scrollTop, rect.top - gridRect.top + grid.scrollTop - 8);
            this.popover = { key: item.key, left, top };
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
            if (e.key == 'Escape') this.closePopover();
        },
        /* The block's candidates, without todos already going in another block that day (queued, or mapped to a
         * scheduled block), so one task isn't planned into two blocks */
        candidatesFor(item, extraExclude = []) {
            let dayKey = item.day.toDateString();
            let exclude = [...extraExclude];
            Object.entries(this.queue).forEach(([key, queued]) => {
                if (key != item.key && queued.start.toDateString() == dayKey) exclude.push(...queued.tasks.map(task => task.todo.id));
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
            this.queue = { ...this.queue, [item.key]: { start, end, plan, tasks, repeat: item.repeat, routine: item.routine } };
            this.unskip(item);
            this.closePopover();
        },
        unqueue(item) {
            let queue = { ...this.queue };
            delete queue[item.key];
            this.queue = queue;
            this.closePopover();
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
                // Todos picked for earlier blocks that day aren't picked again
                let picked = Object.entries(queue).filter(([key, q]) => key != item.key && q.start.toDateString() == item.day.toDateString())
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
    min-width: 92px;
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

.side {
    width: 380px;
    flex-shrink: 0;
    gap: 10px;
    overflow-y: auto;
    padding-bottom: 12px;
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
