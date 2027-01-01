<template>
    <div class="block-routine-form modal-content">
        <!-- Header -->
        <div class="form-header d-flex flex-row align-items-center">
            <span class="title">{{ routineID > 0 ? 'Edit routine' : 'New routine' }}</span>
            <button type="button" class="btn-close ms-auto" data-bs-dismiss="modal" aria-label="Close"></button>
        </div>

        <div class="form-body d-flex flex-column">
            <!-- Routine kind -->
            <div class="segmented d-flex flex-row">
                <button type="button" @click="$emit('switchKind', 'task')">Task routine</button>
                <button type="button" class="active">Block routine</button>
            </div>

            <input class="name" type="text" placeholder="Name" v-model.trim="text" @keyup.enter="save" spellcheck="true"/>

            <!-- What goes in it -->
            <section class="d-flex flex-column">
                <span class="section-head">What goes in it</span>

                <div class="sub d-flex flex-column">
                    <span class="sub-head">Always included</span>
                    <span class="hint">The same todos every block, in this order.</span>
                    <div v-for="todo in fixedTodos" :key="todo.id" class="fixed-todo d-flex flex-row align-items-center">
                        <span class="text flex-grow-1 text-start">{{ todo.text }}</span>
                        <span class="minutes">{{ formatMinutes(estimateOf(todo)) }}</span>
                        <button type="button" class="remove" :aria-label="`Remove ${todo.text}`" @click="removeTodo(todo.id)">×</button>
                    </div>
                    <span v-if="fixedTodos.length == 0" class="empty">None. Every task is chosen when the block is planned.</span>
                    <div class="picker-anchor align-self-start">
                        <button type="button" class="link text-start" :disabled="isSaving" @click="isTodoPickerOpen = !isTodoPickerOpen">+ Add todo</button>
                        <BlockTodoPicker v-if="isTodoPickerOpen" class="picker"
                                         :todos="todoStore ? todoStore.todos : []" :selectedIDs="draftTodoIDs" :typeOptions="typeOptions"
                                         @toggle="toggleTodo" @close="isTodoPickerOpen = false"/>
                    </div>
                </div>

                <div class="sub d-flex flex-column">
                    <span class="sub-head">Chosen when planned</span>
                    <span class="hint">Tasks of todos with these types fill the rest of the block, including upcoming ones from repeats.</span>
                    <div class="chips d-flex flex-row flex-wrap align-items-center">
                        <span v-for="type in selectedTypes" :key="type.id" class="chip d-flex flex-row align-items-center">
                            <span class="dot"></span>{{ type.text }}
                            <button type="button" class="chip-remove" :aria-label="`Remove ${type.text}`" @click="toggleType(type.id)">×</button>
                        </span>
                        <span v-if="selectedTypes.length == 0" class="empty">None. This block has the same tasks every time.</span>
                        <div class="picker-anchor">
                            <button type="button" class="add-type" :class="{ open: isPickerOpen }" @click="isPickerOpen = !isPickerOpen">+ Add type</button>
                            <BlockTypePicker v-if="isPickerOpen" class="picker"
                                             :options="blockTypeChoices" :selectedIDs="todoTypeIDs" :todoCounts="todoCounts"
                                             :universalStore="universalStore"
                                             @toggle="toggleType" @close="isPickerOpen = false"/>
                        </div>
                    </div>
                </div>

                <div class="fill-summary d-flex flex-row flex-wrap">
                    <span class="strong">{{ fillSummary.lead }}</span>
                    <span>{{ fillSummary.rest }}</span>
                </div>
            </section>

            <!-- Recommended times: the routine's block repeats -->
            <section class="d-flex flex-column">
                <div class="d-flex flex-row align-items-center">
                    <span class="section-head">Recommended times</span>
                    <button type="button" class="link ms-auto" :disabled="isSaving || editing != null" @click="addTime">+ Add time</button>
                </div>
                <template v-for="time in recommendedTimes" :key="time.key">
                    <div v-if="editing && editing.key == time.key" class="time-editor d-flex flex-column">
                        <div class="days d-flex flex-row">
                            <button v-for="day in DAYS" :key="day.index" type="button" class="day"
                                    :class="{ selected: editing.dayIndecies.includes(day.index) }"
                                    :aria-label="day.text" @click="toggleDay(day.index)">{{ day.alt }}</button>
                        </div>
                        <div class="d-flex flex-row align-items-center gap-2">
                            <input class="time-input" type="time" v-model="editing.startTime"/>
                            <span>–</span>
                            <input class="time-input" type="time" v-model="editing.endTime"/>
                            <span class="minutes">{{ editingLength }}</span>
                        </div>
                        <span v-if="editingError" class="error">{{ editingError }}</span>
                        <div class="d-flex flex-row align-items-center gap-2">
                            <button v-if="!editing.isNew" type="button" class="link danger" @click="deleteTime(editing)">Delete</button>
                            <button type="button" class="btn-secondary-sm ms-auto" @click="cancelTime">Cancel</button>
                            <button type="button" class="btn-primary-sm" :disabled="!!editingError" @click="applyTime">Done</button>
                        </div>
                    </div>
                    <div v-else class="time-row d-flex flex-row align-items-center">
                        <span class="days-label">{{ time.daysLabel }}</span>
                        <span class="range flex-grow-1 text-start">{{ time.rangeLabel }}</span>
                        <span class="minutes">{{ formatMinutes(time.minutes) }}</span>
                        <button type="button" class="link" :disabled="editing != null" @click="editTime(time)">Edit</button>
                    </div>
                </template>
                <span v-if="recommendedTimes.length == 0" class="empty">
                    No times yet. Add one so the block shows on the calendar and can be planned.
                </span>
                <span class="hint">Shown as blocks on the calendar and in the dynamic planner.</span>
            </section>

            <!-- Average times -->
            <section class="d-flex flex-column">
                <span class="section-head">Average times</span>
                <div class="d-flex flex-row gap-2">
                    <div class="avg-tile d-flex flex-column flex-grow-1">
                        <span class="label">Time you get per block</span>
                        <span class="value">{{ usualMinutes ? formatMinutes(usualMinutes) : '—' }}</span>
                        <span class="source">{{ usualMinutes ? 'From the recommended times' : 'Add a recommended time' }}</span>
                    </div>
                    <div class="avg-tile d-flex flex-column flex-grow-1">
                        <span class="label">Time you actually work</span>
                        <span class="value">—</span>
                        <span class="source">Shown once blocks have tracked tasks</span>
                    </div>
                </div>
            </section>
        </div>

        <!-- Footer -->
        <div class="form-footer d-flex flex-row align-items-center">
            <span class="note">{{ hasChanges ? 'Nothing is saved until you click Save. No events or tasks are created.' : 'No events or tasks are created on save.' }}</span>
            <button type="button" class="btn-secondary-sm ms-auto" data-bs-dismiss="modal">Cancel</button>
            <button type="button" class="btn-primary-sm" :disabled="!text || isSaving || !!editingError" @click="save">{{ isSaving ? 'Saving…' : 'Save' }}</button>
        </div>
    </div>
</template>

<script>
import BlockTodoPicker from './BlockTodoPicker.vue';
import BlockTypePicker from './BlockTypePicker.vue';
import { todoTypeOptions } from '../todo/todoTypeOptions';
import { blockTodoTypes, blockTypeOptions, todoTypeIDsOf } from '../../../planner/item-panel/event/blockCandidates';
import { REPETITION } from '../../../../model/constants';
import { sortItems } from '../../../../../utility';

// Day indexes used by repeats (RepeatControl2): 1 = Sunday ... 7 = Saturday
const DAYS = [
    { index: 1, text: 'Sunday', short: 'Sun', alt: 'S' },
    { index: 2, text: 'Monday', short: 'Mon', alt: 'M' },
    { index: 3, text: 'Tuesday', short: 'Tue', alt: 'T' },
    { index: 4, text: 'Wednesday', short: 'Wed', alt: 'W' },
    { index: 5, text: 'Thursday', short: 'Thu', alt: 'T' },
    { index: 6, text: 'Friday', short: 'Fri', alt: 'F' },
    { index: 7, text: 'Saturday', short: 'Sat', alt: 'S' },
];
const WEEKDAYS = [2, 3, 4, 5, 6];
const WEEKEND = [1, 7];
// Same default as the dynamic planner when a todo has no estimate
const DEFAULT_TIME_ESTIMATE_MINUTES = 15;

/* The block routine form: what goes in a block (todos always included, todo types chosen when it's planned),
 * its recommended times (the routine's block repeats) and average times */
export default {
    name: 'BlockRoutineForm',
    components: { BlockTodoPicker, BlockTypePicker },
    props: {
        id: Number
    },
    emits: ['closeItemModal', 'switchKind'],
    data: function() {
        return {
            routineStore: null,
            todoStore: null,
            universalStore: null,
            plannerStore: null,
            // A new routine gets its ID when it's saved
            routineID: this.id,
            // The form is a draft: nothing is saved until Save, which sends it all in one request
            text: '',
            draftTodoIDs: [],
            todoTypeIDs: [],
            // Recommended times: { key, id, dayIndecies, startTime, endTime, isDirty }
            times: [],
            removedTimeIDs: [],
            nextTimeKey: -1,
            isPickerOpen: false,
            isTodoPickerOpen: false,
            isSaving: false,
            // A copy of the recommended time being edited: { key, isNew, dayIndecies, startTime, endTime }
            editing: null,
            DAYS,
        }
    },
    created: async function() {
        let routineStore = await import(`@/store/routineStore`);
        this.routineStore = routineStore.useRoutineStore();
        let todoStore = await import(`@/store/todoStore`);
        this.todoStore = todoStore.useTodoStore();
        let universalStore = await import(`@/store/universalStore`);
        this.universalStore = universalStore.useUniversalStore();
        let plannerStore = await import(`@/store/plannerStore`);
        this.plannerStore = plannerStore.usePlannerStore();
        this.setProps();
    },
    computed: {
        routine() {
            return (this.routineStore && this.routineID > 0) ? this.routineStore.getItem(this.routineID) : undefined;
        },
        todoIDs() {
            if (!this.routine) return [];
            return sortItems(this.routine.todos, "routine", this.routineID).map(todo => todo.id);
        },
        fixedTodos() {
            if (!this.todoStore) return [];
            return this.draftTodoIDs.map(id => this.todoStore.getItem(id)).filter(todo => todo);
        },
        hasChanges() {
            let routine = this.routine;
            if (!routine) return !!this.text || this.draftTodoIDs.length > 0 || this.todoTypeIDs.length > 0 || this.times.length > 0;
            return this.text != routine.text
                || this.draftTodoIDs.join() != this.todoIDs.join()
                || this.todoTypeIDs.join() != savedTodoTypeIDs(routine).join()
                || this.removedTimeIDs.length > 0
                || this.times.some(time => time.isDirty);
        },
        typeOptions() {
            return todoTypeOptions(this.universalStore);
        },
        /* What + Add type offers: the block type root's descendants, at any depth */
        blockTypeChoices() {
            return blockTypeOptions(this.universalStore);
        },
        selectedTypes() {
            return this.todoTypeIDs.map(id => this.blockTypeChoices.find(type => type.id == id)
                || this.routine?.types?.find(type => type.id == id)
                || { id, text: `Type ${id}` });
        },
        todoCounts() {
            let counts = {};
            (this.todoStore?.todos || []).forEach(todo => {
                // Its kind and every type mapped to it (the event block types the todo form sets)
                new Set(todoTypeIDsOf(todo)).forEach(id => counts[id] = (counts[id] || 0) + 1);
            });
            return counts;
        },
        // The draft times, plus a new one while it's being added
        recommendedTimes() {
            let times = [...this.times];
            if (this.editing?.isNew) times.push(this.editing);
            return times.map(time => ({
                ...time,
                daysLabel: daysLabel(time.dayIndecies),
                rangeLabel: `${formatTime(time.startTime)} – ${formatTime(time.endTime)}`,
                minutes: minutesBetween(time.startTime, time.endTime),
            }));
        },
        // Until blocks are tracked, the usual time is the recommended times' average length
        usualMinutes() {
            let lengths = this.times.map(time => minutesBetween(time.startTime, time.endTime)).filter(minutes => minutes > 0);
            if (lengths.length == 0) return 0;
            return Math.round(lengths.reduce((a, b) => a + b, 0) / lengths.length);
        },
        fixedMinutes() {
            return this.fixedTodos.reduce((sum, todo) => sum + this.estimateOf(todo), 0);
        },
        fillSummary() {
            let fixed = this.fixedMinutes;
            let hasTypes = this.todoTypeIDs.length > 0;
            if (this.fixedTodos.length == 0 && !hasTypes) return { lead: 'Empty', rest: '· add todos, types, or both' };
            if (!hasTypes) return { lead: `${this.formatMinutes(fixed)} fixed`, rest: '· nothing to plan; the block starts with these' };
            if (this.fixedTodos.length == 0) {
                return { lead: 'Everything is planned from types', rest: this.usualMinutes ? `· a usual block is ${this.formatMinutes(this.usualMinutes)}` : '' };
            }
            if (!this.usualMinutes) return { lead: `${this.formatMinutes(fixed)} fixed`, rest: '· the rest of the block is planned from types' };
            let open = Math.max(this.usualMinutes - fixed, 0);
            return { lead: `${this.formatMinutes(fixed)} fixed`,
                     rest: `· about ${this.formatMinutes(open)} of a usual ${this.formatMinutes(this.usualMinutes)} is planned from types` };
        },
        editingLength() {
            if (!this.editing) return '';
            let minutes = minutesBetween(this.editing.startTime, this.editing.endTime);
            return minutes > 0 ? this.formatMinutes(minutes) : '';
        },
        editingError() {
            if (!this.editing) return '';
            if (this.editing.dayIndecies.length == 0) return 'Pick at least one day';
            if (!this.editing.startTime || !this.editing.endTime) return 'Set a start and end time';
            if (minutesBetween(this.editing.startTime, this.editing.endTime) <= 0) return 'End after it starts';
            return '';
        },
    },
    methods: {
        setProps() {
            let routine = this.routine;
            this.text = routine ? routine.text : '';
            this.draftTodoIDs = [...this.todoIDs];
            // A routine's types hold its kinds (task/block routine) and, for a block routine, its todo types
            this.todoTypeIDs = routine ? savedTodoTypeIDs(routine) : [];
            this.times = (routine?.repeats || [])
                .filter(repeat => repeat.isBlock !== false && repeat.startTime && !hasEnded(repeat))
                .map(repeat => ({
                    key: repeat.id,
                    id: repeat.id,
                    dayIndecies: repeatDays(repeat),
                    startTime: toInputTime(repeat.startTime),
                    endTime: toInputTime(repeat.endTime),
                    isDirty: false,
                }));
            this.removedTimeIDs = [];
        },
        estimateOf(todo) {
            return todo.timeEstimate || DEFAULT_TIME_ESTIMATE_MINUTES;
        },
        formatMinutes,
        toggleType(id) {
            if (this.todoTypeIDs.includes(id)) this.todoTypeIDs = this.todoTypeIDs.filter(x => x != id);
            else this.todoTypeIDs = [...this.todoTypeIDs, id];
        },
        /* Saves the whole form in one request: the routine, its todos, todo types and recommended times */
        async save() {
            if (!this.text || this.isSaving) return;
            // A time still open in the editor is kept, as if Done was clicked
            if (this.editing) {
                if (this.editingError) return;
                this.applyTime();
            }
            this.isSaving = true;
            try {
                let routine = await this.routineStore.saveBlockRoutine({
                    id: this.routineID > 0 ? this.routineID : -1,
                    text: this.text,
                    todoIDs: [...this.draftTodoIDs],
                    todoTypeIDs: [...this.todoTypeIDs],
                    times: this.times.filter(time => time.isDirty).map(time => ({
                        id: time.id > 0 ? time.id : -1,
                        dayIndecies: time.dayIndecies.length == 7 ? [] : [...time.dayIndecies],
                        startTime: time.startTime,
                        endTime: time.endTime,
                    })),
                    removedTimeIDs: [...this.removedTimeIDs],
                });
                // On an error the API shows it and the form stays open with the draft
                if (!routine?.id) return;
                this.routineID = routine.id;
                // The calendar and dynamic planner read the planner store's repeats, which only load at startup
                this.plannerStore.getRepeatsAndTimePairs();
                this.$emit('closeItemModal');
            } finally {
                this.isSaving = false;
            }
        },
        toggleTodo(id) {
            if (this.draftTodoIDs.includes(id)) this.draftTodoIDs = this.draftTodoIDs.filter(x => x != id);
            else this.draftTodoIDs = [...this.draftTodoIDs, id];
        },
        removeTodo(todoID) {
            this.draftTodoIDs = this.draftTodoIDs.filter(id => id != todoID);
        },
        addTime() {
            this.editing = { key: this.nextTimeKey--, isNew: true, dayIndecies: [...WEEKDAYS], startTime: '07:00', endTime: '09:00' };
        },
        editTime(time) {
            this.editing = { key: time.key, isNew: false, dayIndecies: [...time.dayIndecies], startTime: time.startTime, endTime: time.endTime };
        },
        toggleDay(index) {
            let days = this.editing.dayIndecies;
            this.editing.dayIndecies = days.includes(index) ? days.filter(x => x != index) : [...days, index].sort();
        },
        /* Keeps the edited time in the draft */
        applyTime() {
            if (this.editingError) return;
            let edited = { dayIndecies: [...this.editing.dayIndecies], startTime: this.editing.startTime, endTime: this.editing.endTime, isDirty: true };
            if (this.editing.isNew) {
                this.times = [...this.times, { key: this.editing.key, id: undefined, ...edited }];
            } else {
                this.times = this.times.map(time => time.key == this.editing.key ? { ...time, ...edited } : time);
            }
            this.editing = null;
        },
        cancelTime() {
            this.editing = null;
        },
        deleteTime(editing) {
            let time = this.times.find(time => time.key == editing.key);
            if (time?.id > 0) this.removedTimeIDs = [...this.removedTimeIDs, time.id];
            this.times = this.times.filter(time => time.key != editing.key);
            this.editing = null;
        },
    },
    watch: {
        // The routine arrives (or a new one is created) after the form opens
        routine(routine, old) {
            if (routine && !old) this.setProps();
        },
    },
}

function savedTodoTypeIDs(routine) {
    return blockTodoTypes(routine).map(type => type.id);
}

/* A repeat's days, 1 = Sunday ... 7 = Saturday; a daily repeat is every day */
function repeatDays(repeat) {
    if (repeat.idTimeframe == REPETITION.WEEKLY && repeat.dayIndecies?.length > 0) return [...repeat.dayIndecies].sort();
    return DAYS.map(day => day.index);
}

/* A removed time that was used is ended rather than deleted */
function hasEnded(repeat) {
    if (!repeat.endDate) return false;
    let now = new Date();
    let today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return String(repeat.endDate).slice(0, 10) <= today;
}

/* "HH:mm" or "HH:mm:ss" -> "HH:mm" for a time input */
function toInputTime(time) {
    return time ? time.slice(0, 5) : '';
}

function minutesBetween(start, end) {
    if (!start || !end) return 0;
    let [sh, sm] = start.split(':').map(Number);
    let [eh, em] = end.split(':').map(Number);
    return (eh * 60 + em) - (sh * 60 + sm);
}

/* "07:00" -> "7:00 AM" */
function formatTime(time) {
    if (!time) return '';
    let [h, m] = time.split(':').map(Number);
    let suffix = h < 12 ? 'AM' : 'PM';
    let hour = h % 12 == 0 ? 12 : h % 12;
    return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
}

function daysLabel(dayIndecies) {
    let days = [...(dayIndecies || [])].sort();
    if (days.length == 0 || days.length == 7) return 'Every day';
    if (days.join() == WEEKDAYS.join()) return 'Weekdays';
    if (days.join() == WEEKEND.join()) return 'Weekends';
    if (days.length == 1) return DAYS.find(day => day.index == days[0]).text;
    return days.map(index => DAYS.find(day => day.index == index).short).join(', ');
}

function formatMinutes(minutes) {
    let hours = Math.floor(minutes / 60);
    let rest = minutes % 60;
    if (hours == 0) return `${rest}m`;
    return rest ? `${hours}h ${rest}m` : `${hours}h`;
}
</script>

<style scoped>
.block-routine-form {
    font-size: 13px;
    color: #212529;
    text-align: start;
}

.form-header {
    padding: 16px 20px 8px;
}

.form-header .title {
    font-size: 16px;
    font-weight: 600;
}

.form-body {
    padding: 8px 20px 16px;
    gap: 18px;
}

.segmented {
    align-self: flex-start;
    padding: 3px;
    gap: 2px;
    border-radius: 8px;
    background-color: #f1f3f5;
}

.segmented button {
    padding: 4px 12px;
    border: none;
    border-radius: 6px;
    background: transparent;
    font-size: 12px;
    color: #6c757d;
}

.segmented button.active {
    background: white;
    color: #212529;
    font-weight: 600;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
}

.name {
    height: 48px;
    padding: 0 12px;
    font-size: 26px;
    border: 1px solid #3b5bdb;
    border-radius: 8px;
    outline: none;
}

section {
    gap: 8px;
}

.section-head {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
}

.sub {
    gap: 6px;
}

.sub-head {
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #6c757d;
}

.hint, .empty {
    font-size: 11px;
    color: #6c757d;
}

.empty {
    color: #adb5bd;
    font-size: 12px;
}

.fixed-todo {
    gap: 10px;
    padding: 7px 10px;
    border: 1px solid #dee2e6;
    border-radius: 6px;
}

.minutes {
    font-size: 12px;
    font-weight: 500;
    color: #6c757d;
}

.remove, .chip-remove {
    border: none;
    background: transparent;
    color: #adb5bd;
    padding: 0 2px;
    line-height: 1;
}

.link {
    border: none;
    background: transparent;
    padding: 0;
    color: #3b5bdb;
    font-size: 12px;
    font-weight: 600;
}

.link:disabled {
    color: #adb5bd;
}

.link.danger {
    color: #c92a2a;
}

.chips {
    gap: 6px;
}

.chip {
    gap: 4px;
    padding: 2px 6px 2px 8px;
    border-radius: 10px;
    background-color: #f3f0ff;
    font-size: 12px;
}

.dot {
    width: 6px;
    height: 6px;
    border-radius: 3px;
    background-color: #7048e8;
}

/* The picker opens under the whole chips row (.chips is its containing block), so it never runs past the form's
 * right edge when + Add type sits at the end of a long row */
.chips {
    position: relative;
}

.picker-anchor {
    position: static;
}

.add-type {
    padding: 2px 8px;
    border: 1px dashed #adb5bd;
    border-radius: 10px;
    background: white;
    font-size: 12px;
    color: #495057;
}

.add-type.open {
    border: 1px solid #3b5bdb;
    background-color: #edf2ff;
}

.picker {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    max-width: 100%;
    z-index: 5;
}

.fill-summary {
    gap: 6px;
    padding: 7px 10px;
    border-radius: 6px;
    background-color: #f1f3f5;
    font-size: 12px;
    color: #6c757d;
}

.fill-summary .strong {
    font-weight: 600;
    color: #212529;
}

.time-row {
    gap: 12px;
    padding: 7px 10px;
    border: 1px solid #e9ecef;
    border-radius: 6px;
}

.days-label {
    width: 90px;
    font-weight: 600;
}

.time-editor {
    gap: 8px;
    padding: 10px;
    border: 1px solid #3b5bdb;
    border-radius: 6px;
}

.days {
    gap: 4px;
}

.day {
    width: 26px;
    height: 26px;
    border: 1px solid #dee2e6;
    border-radius: 13px;
    background: white;
    font-size: 11px;
    font-weight: 600;
    color: #495057;
}

.day.selected {
    border-color: #3b5bdb;
    background-color: #3b5bdb;
    color: white;
}

.time-input {
    height: 28px;
    padding: 0 6px;
    border: 1px solid #dee2e6;
    border-radius: 6px;
    font-size: 12px;
}

.error {
    font-size: 11px;
    color: #c92a2a;
}

.avg-tile {
    gap: 2px;
    padding: 10px 12px;
    border: 1px solid #e9ecef;
    border-radius: 8px;
}

.avg-tile .label {
    font-size: 11px;
    color: #6c757d;
}

.avg-tile .value {
    font-size: 20px;
    font-weight: 600;
}

.avg-tile .source {
    font-size: 10px;
    color: #adb5bd;
}

.form-footer {
    gap: 8px;
    padding: 12px 20px;
    border-top: 1px solid #e9ecef;
}

.note {
    font-size: 11px;
    color: #6c757d;
}

.btn-primary-sm, .btn-secondary-sm {
    padding: 5px 14px;
    border-radius: 14px;
    font-size: 12px;
    font-weight: 600;
}

.btn-primary-sm {
    border: none;
    background-color: #3b5bdb;
    color: white;
}

.btn-primary-sm:disabled {
    background-color: #a5b4fc;
}

.btn-secondary-sm {
    border: 1px solid #dee2e6;
    background: white;
    color: #212529;
}
</style>
