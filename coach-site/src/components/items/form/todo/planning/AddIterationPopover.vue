<template>
    <div class="add-layer" @click.self="$emit('close')">
        <form class="add-popover d-flex flex-column" :style="position" role="dialog" @submit.prevent="submit" @click.stop>
            <span class="grabber"></span>
            <div class="head d-flex flex-row align-items-start">
                <div class="d-flex flex-column flex-grow-1">
                    <span class="title">{{ mode == 'through' ? 'Add iterations' : 'Add iteration' }}</span>
                    <span class="subtitle">{{ subtitle }}</span>
                </div>
                <button type="button" class="close" aria-label="Close" @click="$emit('close')">✕</button>
            </div>

            <!-- Repeats: one day, or every repeat day through a date -->
            <div v-if="isRepeat" class="segmented d-flex flex-row">
                <button type="button" :class="{ active: mode == 'day' }" @click="setMode('day')">One day</button>
                <button type="button" :class="{ active: mode == 'through' }" :disabled="!canFill"
                        :title="canFill ? '' : 'This repeat isn\'t on set days'" @click="setMode('through')">Through a date</button>
            </div>
            <div v-if="mode == 'day' && nextDays.length" class="chips d-flex flex-row">
                <button v-for="day in nextDays" :key="+day" type="button" class="chip" :class="{ active: isSameDay(day, selectedDay) }"
                        @click="pickDay(day)">{{ formatPlanned(day) }}</button>
            </div>
            <div v-if="mode == 'through'" class="row-fields d-flex flex-row">
                <label class="field d-flex flex-column">
                    <span>From</span>
                    <input class="control" type="date" v-model="fromInput"/>
                </label>
                <label class="field d-flex flex-column">
                    <span>Through</span>
                    <input class="control" type="date" v-model="throughInput" :min="fromInput"/>
                </label>
            </div>

            <!-- Calendar: dot = planned, dashed ring = repeat day not planned, filled = selected, shaded = outside range -->
            <div class="calendar d-flex flex-column">
                <div class="month-head d-flex flex-row align-items-center">
                    <span class="month flex-grow-1">{{ monthTitle }}</span>
                    <button type="button" class="form-btn outline sm today-btn" @click="goToToday">Today</button>
                    <button type="button" class="nav" aria-label="Previous month" @click="shiftMonth(-1)">‹</button>
                    <button type="button" class="nav" aria-label="Next month" @click="shiftMonth(1)">›</button>
                </div>
                <div class="week d-flex flex-row">
                    <span v-for="(dow, index) in daysOfWeek" :key="index" class="dow">{{ dow }}</span>
                </div>
                <div v-for="(week, weekIndex) in weeks" :key="weekIndex" class="week d-flex flex-row">
                    <button v-for="date in week" :key="+date" type="button" class="day" :class="dayClasses(date)"
                            :aria-pressed="isSelected(date)" @click="clickDay(date)">
                        <span class="num">{{ date.getDate() }}</span>
                        <i v-if="todoDays.has(dayKey(date))" class="dot"></i>
                    </button>
                </div>
                <span v-if="rangeCaption" class="range-caption">{{ rangeCaption }}</span>
            </div>
            <div class="legend d-flex flex-row flex-wrap align-items-center">
                <span class="item"><i class="swatch planned"></i>Planned</span>
                <span v-if="isRepeat && canFill" class="item"><i class="swatch unplanned"></i>Not planned</span>
                <span class="item"><i class="swatch selected"></i>Selected</span>
                <span v-if="range.start || range.end" class="item"><i class="swatch out"></i>Outside range</span>
            </div>

            <div v-if="warning" class="alert-outside d-flex flex-row">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M7 1.5l6 10.5H1L7 1.5z" fill="#E8590C"/><path d="M7 5.5v3" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/><circle cx="7" cy="10.2" r=".8" fill="#fff"/></svg>
                <div class="d-flex flex-column">
                    <span>{{ warning }}</span>
                    <button v-if="extension" type="button" class="link" @click="extend">{{ extension.text }}</button>
                </div>
            </div>
            <span v-if="mode == 'through'" class="note">
                {{ selectedDays.length ? 'Days already planned are skipped. Click a selected day to leave it out.' : 'No unplanned repeat days in these dates.' }}
            </span>

            <label class="field d-flex flex-column">
                <span>Text</span>
                <input class="control" type="text" v-model="text" spellcheck="true"/>
            </label>
            <div class="row-fields d-flex flex-row">
                <label v-if="mode == 'day' && !isRepeat" class="field d-flex flex-column">
                    <span>Planned</span>
                    <input class="control" type="date" :value="toDateInput(selectedDay)" @change="onPlannedInput($event.target.value)"/>
                </label>
                <label v-if="mode == 'day'" class="field d-flex flex-column">
                    <span>Window ends</span>
                    <input class="control" type="date" v-model="windowEndInput" :min="toDateInput(selectedDay)"/>
                </label>
                <label class="field points d-flex flex-column">
                    <span>{{ mode == 'through' ? 'Points each' : 'Points' }}</span>
                    <input class="control" type="number" min="0" v-model="points" :placeholder="todo.points ?? ''"/>
                </label>
            </div>

            <!-- Event -->
            <div class="event d-flex flex-column">
                <div class="event-head d-flex flex-row align-items-center">
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><rect x="1.5" y="2.5" width="11" height="10" rx="1.5" stroke="#495057"/><path d="M1.5 5.5h11M4.5 1v3M9.5 1v3" stroke="#495057" stroke-linecap="round"/></svg>
                    <span>Event</span>
                </div>
                <div class="segmented d-flex flex-row">
                    <button type="button" :class="{ active: event.mode == 'none' }" @click="event.mode = 'none'">None</button>
                    <button type="button" :class="{ active: event.mode == 'new' }" @click="event.mode = 'new'">New</button>
                    <button type="button" :class="{ active: event.mode == 'existing' }" :disabled="mode == 'through'"
                            @click="event.mode = 'existing'">Existing event</button>
                </div>
                <span class="hint">{{ eventDefaultHint }}</span>
                <template v-if="event.mode == 'new'">
                    <label class="field d-flex flex-column">
                        <span>Title</span>
                        <input class="control" type="text" v-model="event.title" :placeholder="text || todo.text"/>
                    </label>
                    <div class="row-fields d-flex flex-row align-items-end">
                        <label class="field d-flex flex-column">
                            <span>Start</span>
                            <input class="control" type="time" v-model="event.start" :disabled="event.isAllDay"/>
                        </label>
                        <label class="field d-flex flex-column">
                            <span>End</span>
                            <input class="control" type="time" v-model="event.end" :disabled="event.isAllDay" @input="event.endEdited = true"/>
                        </label>
                        <span v-if="!event.isAllDay" class="length">{{ lengthText }}</span>
                    </div>
                    <label class="check d-flex flex-row align-items-center">
                        <input type="checkbox" class="form-check-input" v-model="event.isAllDay"/> All day
                    </label>
                    <span class="note">{{ eventNote }}</span>
                </template>
                <template v-if="event.mode == 'existing'">
                    <span class="sub">Events on {{ formatPlanned(selectedDay) }}</span>
                    <button v-for="option in dayEvents" :key="option.id" type="button" class="event-option d-flex flex-row align-items-center"
                            :class="{ selected: event.idExisting == option.id }" @click="event.idExisting = option.id">
                        <i class="radio"></i>
                        <i class="bar"></i>
                        <span class="d-flex flex-column">
                            <span class="event-title">{{ option.text }}</span>
                            <span class="event-meta">{{ eventMeta(option) }}</span>
                        </span>
                    </button>
                    <span v-if="!dayEvents.length" class="note">No events on this day</span>
                    <span v-else class="note">The iteration is added to the event's tasks. The event's times stay the same.</span>
                </template>
            </div>

            <span v-if="pastNote" class="note past">{{ pastNote }}</span>
            <div class="footer d-flex flex-row align-items-center">
                <span class="hint flex-grow-1">{{ footerHint }}</span>
                <button type="button" class="form-btn outline" @click="$emit('close')">Cancel</button>
                <button type="submit" class="form-btn primary" :disabled="!canSubmit || saving">{{ submitText }}</button>
            </div>
        </form>
    </div>
</template>

<script>
import moment from 'moment'
import { today } from '../../../../../../utility'
import { toDate, dayKey, monthWeeks, isFromSchedule, scheduleRange, outsideRange, rangeText, hasRepeatDays, isRepeatDay,
         repeatDaysBetween, formatPlanned, toDateInput } from './planningUtility'

const DEFAULT_EVENT_MINUTES = 60;
const DEFAULT_EVENT_START = "09:00";
const formatDay = date => moment(date).format("ddd MMM D");

/** Adds planned iterations to one of a todo's repeats or time pairs, optionally with an event for each.
 *  Anchored under the card's "+ Iteration" button on wider screens, a bottom sheet on phones. */
export default {
    name: 'AddIterationPopover',
    props: {
        todo: Object,
        schedule: Object,   // { type: 'repeat' | 'timePair', id, label, item: the repeat / time pair }
        anchor: Object    // the button's getBoundingClientRect()
    },
    emits: ['close', 'added', 'extendRepeat'],
    data: function() {
        let estimate = Number(this.todo?.timeEstimate) || 0;
        return {
            iterationStore: undefined,
            eventStore: undefined,
            mode: 'day', // 'day' | 'through'
            month: today(),
            selectedDay: undefined,
            fromInput: '',
            throughInput: '',
            excluded: new Set(), // day keys left out of 'through'
            windowEndInput: '',
            text: this.todo?.text || '',
            points: '',
            event: {
                mode: this.schedule?.item?.isEventVisible ? 'new' : 'none',
                title: '',
                start: DEFAULT_EVENT_START,
                end: '',
                endEdited: false,
                isAllDay: false,
                idExisting: undefined
            },
            estimate,
            saving: false,
            daysOfWeek: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
            today: today()
        }
    },
    created: async function() {
        let iterationStore = await import(`@/store/iterationStore`);
        this.iterationStore = iterationStore.useIterationStore();
        let eventStore = await import(`@/store/eventStore`);
        this.eventStore = eventStore.useEventStore();

        this.event.start = this.scheduleStartTime() || DEFAULT_EVENT_START;
        this.event.end = this.addMinutes(this.event.start, this.estimate || DEFAULT_EVENT_MINUTES);
        this.pickDay(this.defaultDay());
        this.loadMonth();
    },
    computed: {
        isRepeat() { return this.schedule?.type == 'repeat' },
        scheduleName() { return this.isRepeat ? 'repeat' : 'time pair' },
        range() { return scheduleRange(this.schedule) },
        canFill() { return this.isRepeat && hasRepeatDays(this.schedule.item) },
        subtitle() { return [this.schedule?.label, rangeText(this.range)].filter(x => x).join(' · ') },
        rangeCaption() {
            let text = rangeText(this.range);
            return text ? `${this.isRepeat ? 'Repeat' : 'Time pair'} runs ${text}` : undefined;
        },
        monthTitle() { return moment(this.month).format("MMMM YYYY") },
        weeks() { return monthWeeks(this.month) },

        /* This todo's dated iterations: any of them puts a dot on the day; this schedule's mark the day as planned */
        todoIterations() {
            if (!this.iterationStore || !this.todo) return [];
            return this.iterationStore.getIterationsForTodo(this.todo.id).filter(x => x.id > 0 && x.startAt);
        },
        todoDays() { return new Set(this.todoIterations.map(x => dayKey(toDate(x.startAt)))) },
        scheduleDays() {
            return new Set(this.todoIterations.filter(x => isFromSchedule(x, this.schedule)).map(x => dayKey(toDate(x.startAt))));
        },
        /** The next 3 repeat days, from today, that this repeat hasn't planned */
        nextDays() {
            if (!this.canFill) return [];
            let days = [];
            for (let day = moment(this.today); days.length < 3 && day.diff(this.today, 'days') < 366; day.add(1, 'day')) {
                if (this.range.end && day.isAfter(this.range.end, 'day')) break;
                if (!outsideRange(day, this.range) && isRepeatDay(this.schedule.item, day) && !this.scheduleDays.has(dayKey(day))) {
                    days.push(day.toDate());
                }
            }
            return days;
        },
        /** 'through': every unplanned repeat day from From through Through, inside the range, less the ones left out */
        candidateDays() {
            if (this.mode != 'through' || !this.fromInput || !this.throughInput) return [];
            let from = moment(this.fromInput, "YYYY-MM-DD"), through = moment(this.throughInput, "YYYY-MM-DD");
            return repeatDaysBetween(this.schedule.item, from, through, this.range).filter(day => !this.scheduleDays.has(dayKey(day)));
        },
        selectedDays() { return this.candidateDays.filter(day => !this.excluded.has(dayKey(day))) },
        selectedSide() { return (this.mode == 'day') ? outsideRange(this.selectedDay, this.range) : undefined },

        warning() {
            let what = `this ${this.scheduleName}`;
            if (this.mode == 'day' && this.selectedSide) {
                let day = formatDay(this.selectedDay);
                let flagged = this.isRepeat ? "It will still belong to the repeat, but it will be flagged as outside its range."
                                            : "It will be flagged as outside the pair's range.";
                return (this.selectedSide == 'after')
                    ? `${day} is after ${what} ends (${formatDay(this.range.end)}). ${flagged}`
                    : `${day} is before ${what} starts (${formatDay(this.range.start)}). ${flagged}`;
            }
            if (this.mode == 'through' && this.throughInput && this.range.end && moment(this.throughInput).isAfter(this.range.end, 'day')) {
                let from = moment(this.range.end).add(1, 'day');
                return `The repeat ends ${formatDay(this.range.end)}, so no days after it are added (${from.format("MMM D")} – ${moment(this.throughInput).format("MMM D")}).`;
            }
            return undefined;
        },
        /** Moving the repeat's start or end to cover the picked days, instead of adding outside its range */
        extension() {
            if (!this.isRepeat) return undefined;
            if (this.mode == 'day' && this.selectedSide == 'after') {
                return { text: `Extend repeat to ${moment(this.selectedDay).format("MMM D")} instead`, endDate: toDateInput(this.selectedDay) };
            }
            if (this.mode == 'day' && this.selectedSide == 'before') {
                return { text: `Start repeat on ${moment(this.selectedDay).format("MMM D")} instead`, startDate: toDateInput(this.selectedDay) };
            }
            if (this.mode == 'through' && this.warning) {
                return { text: `Extend repeat to ${moment(this.throughInput).format("MMM D")}`, endDate: this.throughInput };
            }
            return undefined;
        },

        /* Event */
        eventDefaultHint() {
            return this.schedule?.item?.isEventVisible
                ? `New by default: this ${this.scheduleName} is shown as an event.`
                : `None by default: this ${this.scheduleName} isn't shown as an event.`;
        },
        eventMinutes() {
            let start = moment(this.event.start, "HH:mm"), end = moment(this.event.end, "HH:mm");
            if (!start.isValid() || !end.isValid()) return 0;
            let minutes = end.diff(start, 'minutes');
            return (minutes <= 0) ? minutes + 24 * 60 : minutes;
        },
        lengthText() { return durationText(this.eventMinutes) },
        eventNote() {
            let length = (this.event.isAllDay || this.event.endEdited) ? ''
                : (this.estimate) ? `Ends ${durationText(this.estimate)} later: the todo's time estimate. `
                : `This todo has no time estimate, so the event defaults to 1 hour. `;
            if (this.mode == 'through') {
                let count = this.selectedDays.length;
                return `${length}Adds ${count} ${count == 1 ? 'event' : 'events'}, one on each day, each linked to its iteration.`;
            }
            return `${length}Adds an event on ${formatDay(this.selectedDay)} and links this iteration to it.`;
        },
        dayEvents() {
            if (!this.eventStore || !this.selectedDay) return [];
            let key = dayKey(this.selectedDay);
            return this.eventStore.events
                .filter(x => x.id > 0 && x.startAt && dayKey(new Date(x.startAt)) == key)
                .sort((a, b) => new Date(a.startAt) - new Date(b.startAt));
        },

        /** Days (or event times) that have already passed: those iterations are added as completed */
        pastDays() {
            let days = (this.mode == 'day') ? (this.selectedDay ? [this.selectedDay] : []) : this.selectedDays;
            return days.filter(day => this.completedAtFor(day));
        },
        pastNote() {
            let count = this.pastDays.length;
            if (!count) return undefined;
            if (this.mode == 'day') return `${formatDay(this.selectedDay)} has passed, so it's added as completed.`;
            return (count == this.count) ? `These days have passed, so they're added as completed.`
                                         : `${count} of these days have passed. They're added as completed.`;
        },

        /* Footer */
        count() { return (this.mode == 'day') ? (this.selectedDay ? 1 : 0) : this.selectedDays.length },
        canSubmit() {
            if (!this.count) return false;
            return this.event.mode != 'existing' || !!this.dayEvents.find(x => x.id == this.event.idExisting);
        },
        footerHint() {
            if (this.mode == 'through') return `${this.count} ${this.count == 1 ? 'day' : 'days'}`;
            if (!this.selectedDay) return '';
            let time = (this.event.mode == 'new' && !this.event.isAllDay) ? ` · ${moment(this.event.start, "HH:mm").format("h:mm A")}` : '';
            return `${moment(this.selectedDay).format("MMM D")}${time}`;
        },
        submitText() {
            let withEvent = (this.event.mode == 'new') ? (this.count > 1 ? ' + events' : ' + event') : '';
            if (this.mode == 'through') return `Add ${this.count}${withEvent}`;
            return `${this.selectedSide ? 'Add anyway' : 'Add'}${withEvent}`;
        },
        position() {
            if (!this.anchor) return {};
            let width = 320;
            let left = Math.min(Math.max(8, this.anchor.right - width), window.innerWidth - width - 8);
            let top = Math.max(8, Math.min(this.anchor.bottom + 6, window.innerHeight - 440));
            return { left: `${left}px`, top: `${top}px`, maxHeight: `${window.innerHeight - top - 8}px` };
        }
    },
    methods: {
        dayKey,
        formatPlanned,
        toDateInput,
        isSameDay(a, b) { return !!a && !!b && dayKey(a) == dayKey(b) },

        /** Repeat: the next unplanned repeat day. Time pair: today, kept inside the pair */
        defaultDay() {
            if (this.nextDays.length) return this.nextDays[0];
            let day = this.today;
            if (this.range.start && moment(day).isBefore(this.range.start, 'day')) day = this.range.start;
            if (!this.isRepeat && this.range.end && moment(day).isAfter(this.range.end, 'day')) day = this.range.start || this.range.end;
            return moment(day).startOf('day').toDate();
        },
        pickDay(day) {
            this.selectedDay = moment(day).startOf('day').toDate();
            this.month = moment(this.selectedDay).startOf('month').toDate();
            // A time pair's iteration runs to the end of the pair; a repeat's covers the day
            let windowEnd = (!this.isRepeat && this.range.end && !outsideRange(this.selectedDay, this.range)) ? this.range.end : this.selectedDay;
            this.windowEndInput = toDateInput(windowEnd);
            if (this.event.mode == 'existing') this.event.idExisting = undefined;
            this.loadDayEvents();
        },
        onPlannedInput(value) {
            if (value) this.pickDay(moment(value, "YYYY-MM-DD").toDate());
        },
        setMode(mode) {
            this.mode = mode;
            if (mode == 'through') {
                let from = this.selectedDay || this.today;
                this.fromInput = toDateInput(from);
                this.throughInput = toDateInput(moment(from).endOf('month'));
                this.excluded = new Set();
                if (this.event.mode == 'existing') this.event.mode = 'none';
            }
        },
        isSelected(date) {
            if (this.mode == 'day') return this.isSameDay(date, this.selectedDay);
            return this.selectedDays.some(day => this.isSameDay(day, date));
        },
        dayClasses(date) {
            let key = dayKey(date);
            let side = outsideRange(date, this.range);
            let selected = this.isSelected(date);
            return {
                'other-month': date.getMonth() != this.month.getMonth(),
                today: key == dayKey(this.today),
                out: !!side,
                start: this.range.start && this.isSameDay(date, this.range.start),
                end: this.range.end && this.isSameDay(date, this.range.end),
                unplanned: !selected && !side && this.canFill && isRepeatDay(this.schedule.item, date) && !this.scheduleDays.has(key),
                selected,
                warn: selected && !!side
            };
        },
        clickDay(date) {
            if (this.mode == 'day') return this.pickDay(date);
            // 'through': leave a day out, or put it back
            let key = dayKey(date);
            if (!this.candidateDays.some(day => dayKey(day) == key)) return;
            let excluded = new Set(this.excluded);
            if (excluded.has(key)) excluded.delete(key);
            else excluded.add(key);
            this.excluded = excluded;
        },
        shiftMonth(count) {
            this.month = moment(this.month).add(count, 'month').toDate();
        },
        /** One day: picks today. Through a date: brings the calendar back to this month */
        goToToday() {
            if (this.mode == 'day') this.pickDay(this.today);
            else this.month = moment(this.today).startOf('month').toDate();
        },
        loadMonth() {
            if (!this.iterationStore) return;
            let start = moment(this.month).startOf('month').startOf('week').toDate();
            let end = moment(this.month).endOf('month').endOf('week').toDate();
            this.iterationStore.getAllIterationsInRange(start, end);
        },
        loadDayEvents() {
            if (!this.eventStore || !this.selectedDay) return;
            this.eventStore.getEvents(+moment(this.selectedDay).startOf('day'), +moment(this.selectedDay).endOf('day'), true);
        },
        extend() {
            let { startDate, endDate } = this.extension;
            this.$emit('extendRepeat', { startDate, endDate });
        },

        /* Event */
        /** The repeat's or time pair's own time of day, as "HH:mm" */
        scheduleStartTime() {
            let item = this.schedule?.item;
            if (!item) return undefined;
            if (this.isRepeat) return item.startTime ? moment(item.startTime, "HH:mm:ss").format("HH:mm") : undefined;
            let time = item.startTime;
            return (time?.dateTime && time.idMoment != 87) ? moment(time.dateTime).format("HH:mm") : undefined; // 87: date only
        },
        addMinutes(time, minutes) {
            return moment(time, "HH:mm").add(minutes, 'minutes').format("HH:mm");
        },
        eventTimes(day) {
            if (this.event.isAllDay) return { start: moment(day).startOf('day').toDate(), end: moment(day).endOf('day').toDate() };
            let at = time => {
                let [hours, minutes] = time.split(':').map(Number);
                return moment(day).startOf('day').hours(hours).minutes(minutes);
            };
            let start = at(this.event.start);
            let end = at(this.event.end);
            if (!end.isAfter(start)) end.add(1, 'day');
            return { start: start.toDate(), end: end.toDate() };
        },
        /** When an iteration added for the day counts as completed: its event has started, or (without a timed event)
         *  the day is before today. Completed now, or at the event's end if that has passed too. Otherwise undefined. */
        completedAtFor(day) {
            let now = new Date();
            let times;
            if (this.event.mode == 'new' && !this.event.isAllDay) {
                times = this.eventTimes(day);
            } else if (this.event.mode == 'existing') {
                let event = this.dayEvents.find(x => x.id == this.event.idExisting);
                if (event && !event.isAllDay) times = { start: new Date(event.startAt), end: new Date(event.endAt) };
            }
            if (times) return (times.start < now) ? ((times.end < now) ? times.end : now) : undefined;
            return moment(day).isBefore(now, 'day') ? now : undefined;
        },
        eventMeta(option) {
            let times = option.isAllDay ? 'All day'
                : `${moment(option.startAt).format("h:mm")} – ${moment(option.endAt).format("h:mm A")}`;
            let count = option.iterations?.length || 0;
            return count ? `${times} · ${count} ${count == 1 ? 'task' : 'tasks'}` : times;
        },

        async submit() {
            if (!this.canSubmit || this.saving) return;
            this.saving = true;
            let days = (this.mode == 'day') ? [this.selectedDay] : this.selectedDays;
            let text = this.text.trim() || this.todo.text;
            let points = (this.points === '' || this.points == null) ? null : Number(this.points);

            // A new event is created in the same request, one per iteration, already mapped to it
            let title = this.event.title.trim() || text;
            let windowEnd = this.windowEndInput ? moment(this.windowEndInput, "YYYY-MM-DD").toDate() : undefined;
            let planned = days.map(day => {
                let startAt = moment(day).startOf('day').toDate();
                let endAt = (this.mode == 'day' && windowEnd && windowEnd > startAt) ? windowEnd : startAt;
                let item = { startAt, endAt, completedAt: this.completedAtFor(day) };
                if (this.event.mode == 'new') {
                    let { start, end } = this.eventTimes(day);
                    item.newEvent = { text: title, startAt: start, endAt: end, isAllDay: this.event.isAllDay };
                } else if (this.event.mode == 'existing') {
                    item.idEvent = this.event.idExisting;
                }
                return item;
            });
            let ids = this.isRepeat ? { idRepeat: this.schedule.id } : { idTimePair: this.schedule.id };
            let iterations = await this.iterationStore.addIterationsToSchedule(this.todo.id, ids, text, points, planned);
            if (!iterations) {
                this.saving = false;
                return;
            }
            // The events this created, so Undo can delete them (not an existing event the iteration was added to)
            let eventIDs = (this.event.mode == 'new') ? iterations.map(x => x.eventID).filter(x => x) : [];
            this.$emit('added', { iterations, eventIDs });
        }
    },
    watch: {
        month() { this.loadMonth() },
        'event.start'(value) {
            if (!this.event.endEdited && value) this.event.end = this.addMinutes(value, this.estimate || DEFAULT_EVENT_MINUTES);
        },
        'event.mode'(mode) {
            if (mode == 'existing') this.loadDayEvents();
        },
        fromInput() { this.excluded = new Set() },
        throughInput() { this.excluded = new Set() }
    },
    mounted() {
        this.onKeydown = (e) => { if (e.key == 'Escape') this.$emit('close') };
        document.addEventListener('keydown', this.onKeydown);
    },
    unmounted() {
        document.removeEventListener('keydown', this.onKeydown);
    }
}

function durationText(minutes) {
    if (!minutes) return '';
    let hours = Math.floor(minutes / 60), rest = minutes % 60;
    if (!hours) return `${rest} min`;
    return rest ? `${hours} hr ${rest} min` : `${hours} hr`;
}
</script>

<style scoped>
.add-layer {
    position: fixed;
    inset: 0;
    z-index: 1060;
}

.add-popover {
    position: absolute;
    width: 320px;
    gap: 12px;
    padding: 12px 14px;
    overflow-y: auto;
    text-align: start;
    background-color: white;
    border: 1px solid #DEE2E6;
    border-radius: 8px;
    box-shadow: 0 6px 16px rgba(0, 0, 0, .15);
}

.grabber {
    display: none;
}

.title {
    font-size: 14px;
    font-weight: 600;
    color: #212529;
}

.subtitle {
    font-size: 12px;
    color: #6C757D;
}

.close {
    border: none;
    background: none;
    padding: 0 2px;
    color: #6C757D;
    font-size: 13px;
}

.segmented {
    gap: 2px;
    padding: 2px;
    border-radius: 6px;
    background-color: #F1F3F4;
}

.segmented button {
    flex: 1;
    padding: 4px 6px;
    border: none;
    border-radius: 5px;
    background: none;
    font-size: 12px;
    font-weight: 500;
    color: #6C757D;
    white-space: nowrap;
}

.segmented button.active {
    background-color: white;
    color: #212529;
    box-shadow: 0 1px 2px rgba(0, 0, 0, .12);
}

.segmented button:disabled {
    opacity: .5;
}

.chips {
    gap: 6px;
}

.chip {
    padding: 2px 8px;
    border: 1px solid #CED4DA;
    border-radius: 12px;
    background-color: white;
    font-size: 12px;
    font-weight: 500;
    color: #495057;
    white-space: nowrap;
}

.chip.active {
    border-color: #1A73E8;
    background-color: #E8F0FE;
    color: #1A73E8;
}

/* Calendar */
.month-head {
    gap: 4px;
    margin-bottom: 2px;
}

.month {
    font-size: 13px;
    font-weight: 600;
    color: #212529;
}

.today-btn {
    height: 22px;
    margin-right: 2px;
    padding: 0 6px;
    font-size: 12px;
    line-height: 20px;
}

.nav {
    width: 22px;
    height: 22px;
    border: none;
    border-radius: 4px;
    background: none;
    color: #5F6368;
    font-size: 18px;
    line-height: 18px;
}

.nav:hover {
    background-color: rgba(60, 64, 67, .08);
}

.week {
    justify-content: space-between;
}

.dow {
    width: 36px;
    font-size: 11px;
    font-weight: 500;
    line-height: 20px;
    text-align: center;
    color: #6C757D;
}

.day {
    position: relative;
    width: 36px;
    height: 32px;
    padding: 0;
    border: none;
    background: none;
}

.day .num {
    position: relative;
    z-index: 1;
    display: inline-block;
    width: 26px;
    height: 26px;
    border-radius: 13px;
    font-size: 12px;
    line-height: 26px;
    color: #212529;
}

.day .dot {
    position: absolute;
    z-index: 2;
    left: calc(50% - 2px);
    bottom: 5px;
    width: 4px;
    height: 4px;
    border-radius: 2px;
    background-color: #1A73E8;
}

.day:hover .num {
    background-color: rgba(60, 64, 67, .08);
}

.day.other-month .num { color: #ADB5BD; }
.day.today .num { color: #1A73E8; font-weight: 700; }

.day.out::before {
    content: "";
    position: absolute;
    inset: 3px 0;
    background-color: #F1F3F5;
}

.day.out .num { color: #868E96; }
.day.out .dot { background-color: #E8590C; }

.day.start::after,
.day.end::after {
    content: "";
    position: absolute;
    top: 3px;
    bottom: 3px;
    width: 2px;
    border-radius: 1px;
    background-color: #E8590C;
}

.day.start::after { left: 0; }
.day.end::after { right: 0; }

.day.unplanned .num {
    outline: 1px dashed #8AB4F8;
    outline-offset: -1px;
}

.day.selected .num {
    background-color: #1A73E8;
    color: white;
    font-weight: 600;
}

.day.selected .dot { background-color: white; }
.day.warn .num { background-color: #E8590C; }

.range-caption {
    margin-top: 6px;
    padding-left: 8px;
    border-left: 2px solid #E8590C;
    font-size: 12px;
    color: #495057;
}

.legend {
    gap: 4px 12px;
    font-size: 11px;
    color: #6C757D;
}

.legend .item {
    display: inline-flex;
    align-items: center;
    gap: 4px;
}

.swatch {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 5px;
}

.swatch.planned { width: 4px; height: 4px; margin: 0 3px; background-color: #1A73E8; }
.swatch.unplanned { border: 1px dashed #8AB4F8; }
.swatch.selected { background-color: #1A73E8; }
.swatch.out { border-radius: 2px; background-color: #E9ECEF; }

.alert-outside {
    gap: 8px;
    padding: 8px 10px;
    border: 1px solid #FFC078;
    border-radius: 6px;
    background-color: #FFF4E6;
    font-size: 12px;
    color: #7A3E00;
}

.alert-outside svg {
    flex-shrink: 0;
    margin-top: 1px;
}

.link {
    align-self: flex-start;
    border: none;
    background: none;
    padding: 0;
    margin-top: 4px;
    font-size: 12px;
    font-weight: 500;
    color: #0D6EFD;
}

.note.past {
    color: #198754;
}

.note, .hint, .sub {
    font-size: 12px;
    color: #6C757D;
}

.hint {
    font-size: 11px;
}

/* Fields */
.row-fields {
    gap: 8px;
}

.field {
    flex: 1;
    gap: 4px;
    min-width: 0;
}

.field > span {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: .02em;
    text-transform: uppercase;
    color: #6C757D;
}

.field.points {
    flex: 0 0 64px;
}

.control {
    width: 100%;
    height: 28px;
    padding: 0 8px;
    border: 1px solid #CED4DA;
    border-radius: 4px;
    background-color: white;
    font-size: 13px;
    color: #212529;
}

.control:focus {
    outline: none;
    border-color: #86B7FE;
    box-shadow: 0 0 0 3px rgba(13, 110, 253, .25);
}

.control:disabled {
    background-color: #F8F9FA;
    color: #ADB5BD;
}

.length {
    flex-shrink: 0;
    padding-bottom: 5px;
    font-size: 12px;
    color: #6C757D;
}

.check {
    gap: 6px;
    font-size: 12px;
    color: #212529;
}

.check .form-check-input {
    margin: 0;
}

/* Event */
.event {
    gap: 8px;
    padding-top: 12px;
    border-top: 1px solid #E9ECEF;
}

.event-head {
    gap: 8px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: .02em;
    text-transform: uppercase;
    color: #6C757D;
}

.event-option {
    gap: 8px;
    padding: 6px 8px;
    border: 1px solid #DEE2E6;
    border-radius: 6px;
    background-color: white;
    text-align: start;
}

.event-option.selected {
    border-color: #1A73E8;
    background-color: #E8F0FE;
}

.event-option .radio {
    flex-shrink: 0;
    width: 14px;
    height: 14px;
    border: 1px solid #ADB5BD;
    border-radius: 7px;
    background-color: white;
}

.event-option.selected .radio {
    border: 4px solid #1A73E8;
}

.event-option .bar {
    flex-shrink: 0;
    width: 3px;
    height: 26px;
    border-radius: 2px;
    background-color: #8E7CC3;
}

.event-title {
    font-size: 13px;
    font-weight: 500;
    color: #212529;
}

.event-meta {
    font-size: 11px;
    color: #6C757D;
}

.footer {
    gap: 8px;
    padding-top: 12px;
    border-top: 1px solid #E9ECEF;
}

.footer .hint {
    font-size: 12px;
}

/* Phones: a bottom sheet */
@media (max-width: 575.98px) {
    .add-layer {
        background-color: rgba(0, 0, 0, .4);
    }

    .add-popover {
        inset: auto 0 0 0 !important;
        width: 100%;
        max-height: 88vh !important;
        padding: 8px 16px 16px;
        border-radius: 16px 16px 0 0;
    }

    .grabber {
        display: block;
        align-self: center;
        width: 36px;
        height: 4px;
        border-radius: 2px;
        background-color: #CED4DA;
    }

    .day {
        width: 40px;
        height: 36px;
    }
}
</style>
