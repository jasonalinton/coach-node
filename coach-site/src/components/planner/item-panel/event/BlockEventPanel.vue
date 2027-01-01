<template>
    <div class="block-event-panel d-flex flex-column">
        <!-- Header -->
        <div class="head d-flex flex-column">
            <div class="d-flex flex-row align-items-center title-row">
                <span class="bar"></span>
                <span class="title">{{ title }}</span>
                <span class="status" :class="status.key">{{ status.text }}</span>
                <button v-if="view == 'planned' && hasTypes" type="button" class="link ms-auto" @click="beginPlanning(false)">Edit</button>
            </div>
            <div v-if="!timeEdit" class="d-flex flex-row align-items-center when">
                <span class="date">{{ dateText }}</span>
                <button v-if="view != 'planning'" type="button" class="time-link" :disabled="isSaving" title="Change the time" @click="beginTimeEdit">
                    {{ timeText }} <span class="pencil">✎</span>
                </button>
                <span v-else>{{ timeText }}</span>
            </div>
            <div v-else class="time-edit d-flex flex-column">
                <div class="d-flex flex-row align-items-center">
                    <span class="date">{{ dateText }}</span>
                    <span class="ms-auto muted">{{ timeEditMinutes > 0 ? formatMinutes(timeEditMinutes) : '' }}</span>
                </div>
                <div class="times d-flex flex-row align-items-center">
                    <input class="time-input" type="time" v-model="timeEdit.startTime" aria-label="Start time"/>
                    <span>–</span>
                    <input class="time-input" type="time" v-model="timeEdit.endTime" aria-label="End time"/>
                </div>
                <span v-if="timeEditError" class="error">{{ timeEditError }}</span>
                <span v-else-if="openTaskCount > 0" class="muted">Its {{ openTaskCount }} unfinished {{ openTaskCount == 1 ? 'task moves' : 'tasks move' }} with it</span>
                <div class="d-flex flex-row align-items-center justify-content-end">
                    <button type="button" class="link muted-link" :disabled="isSaving" @click="timeEdit = null">Cancel</button>
                    <button type="button" class="primary-btn ms-3" :disabled="isSaving || !!timeEditError" @click="saveTime">Save time</button>
                </div>
            </div>
            <div v-if="todoTypes.length > 0" class="chips d-flex flex-row flex-wrap">
                <span v-for="type in todoTypes.slice(0, 3)" :key="type.id" class="chip"><span class="dot"></span>{{ type.text }}</span>
                <span v-if="todoTypes.length > 3" class="chip more">+{{ todoTypes.length - 3 }}</span>
            </div>
        </div>

        <!-- Not planned: one primary action, or plan the open time -->
        <div v-if="view == 'notPlanned'" class="body d-flex flex-column">
            <template v-if="fixedTasks.length > 0">
                <div class="section-head d-flex flex-row"><span>Always in this block · {{ fixedTasks.length }}</span><span class="ms-auto muted">from the routine</span></div>
                <div v-for="item in fixedTasks" :key="item.key" class="row-card" :class="{ phantom: item.task.id < 0 }">
                    <div class="d-flex flex-column flex-grow-1"><span class="text">{{ item.todo.text }}</span><span class="meta">Always included</span></div>
                    <span class="minutes">{{ formatMinutes(item.minutes) }}</span>
                </div>
            </template>
            <span class="info">{{ notPlannedInfo }}</span>
            <button type="button" class="start-now d-flex flex-row align-items-center" :disabled="isSaving" @click="startNow">
                <span class="play">▶</span>
                <span class="d-flex flex-column text-start">
                    <span class="label">Start now</span>
                    <span class="sub">{{ fixedTasks.length > 0 ? 'Fixed tasks first, then pick as you go' : 'Pick tasks as you go' }}</span>
                </span>
            </button>
            <span class="section-head">{{ fixedTasks.length > 0 ? 'Or plan the open time' : 'Or plan it' }}</span>
            <div class="tiles d-flex flex-row">
                <button type="button" class="tile" @click="beginPlanning(false)">
                    <span class="icon">≡</span><span class="label">Manual</span><span class="sub">Choose tasks</span>
                </button>
                <button type="button" class="tile" @click="beginPlanning(true)">
                    <span class="icon">⚡</span><span class="label">Dynamic</span><span class="sub">Fill the open time</span>
                </button>
                <button type="button" class="tile" disabled title="Sprint planning isn't built yet">
                    <span class="icon">⊞</span><span class="label">Sprint</span><span class="sub">Coming soon</span>
                </button>
            </div>
        </div>

        <!-- Planning -->
        <div v-if="view == 'planning'" class="body d-flex flex-column">
            <div class="time-box d-flex flex-column">
                <div class="d-flex flex-row align-items-center gap-2">
                    <input class="time-input" type="time" v-model="draft.startTime" aria-label="Start time"/>
                    <span>–</span>
                    <input class="time-input" type="time" v-model="draft.endTime" aria-label="End time"/>
                    <span class="ms-auto strong">{{ formatMinutes(draftBlockMinutes) }}</span>
                </div>
                <div class="d-flex flex-row">
                    <span class="strong">{{ formatMinutes(draftPlannedMinutes) }} planned</span>
                    <span class="ms-auto muted" :class="{ over: draftOpenMinutes < 0 }">
                        {{ draftOpenMinutes >= 0 ? `${formatMinutes(draftOpenMinutes)} left` : `${formatMinutes(-draftOpenMinutes)} over` }}
                    </span>
                </div>
                <div class="track"><div class="fill" :class="{ over: draftOpenMinutes < 0 }" :style="{ width: `${Math.min(100, draftPercent)}%` }"></div></div>
            </div>

            <template v-if="fixedTasks.length > 0">
                <div class="section-head d-flex flex-row"><span>Always in this block · {{ fixedTasks.length }}</span><span class="ms-auto muted">from the routine</span></div>
                <div v-for="item in fixedTasks" :key="item.key" class="row-card" :class="{ phantom: item.task.id < 0 }">
                    <div class="d-flex flex-column flex-grow-1"><span class="text">{{ item.todo.text }}</span><span class="meta">Always included</span></div>
                    <span class="minutes">{{ formatMinutes(item.minutes) }}</span>
                </div>
            </template>

            <div class="section-head">From types · {{ draft.items.length }}</div>
            <div v-for="item in draft.items" :key="item.key" class="row-card" :class="{ phantom: item.mode == 'new' }">
                <div class="d-flex flex-column flex-grow-1">
                    <span class="text">{{ item.todo.text }}</span>
                    <span class="meta">{{ draftItemMeta(item) }}</span>
                </div>
                <span class="minutes">{{ formatMinutes(item.minutes) }}</span>
                <button type="button" class="remove" :aria-label="`Remove ${item.todo.text}`" @click="removeDraftItem(item)">×</button>
            </div>
            <span v-if="draft.items.length == 0" class="hint">Nothing yet. Add tasks from the list below.</span>

            <div class="d-flex flex-row align-items-center">
                <div class="switch d-flex flex-row">
                    <button type="button" :class="{ active: listMode == 'suggested' }" @click="listMode = 'suggested'">Suggested</button>
                    <button type="button" :class="{ active: listMode == 'all' }" @click="listMode = 'all'">All {{ draftCandidates.length }}</button>
                </div>
                <span v-if="listMode == 'suggested'" class="ms-auto muted">{{ draftOpenMinutes > 0 ? `fits ${formatMinutes(draftOpenMinutes)}` : 'no time left' }}</span>
            </div>
            <template v-if="listMode == 'all'">
                <div class="type-filter d-flex flex-row flex-wrap">
                    <button type="button" class="filter" :class="{ active: typeFilter == null }" @click="typeFilter = null">All types</button>
                    <button v-for="type in todoTypes" :key="type.id" type="button" class="filter" :class="{ active: typeFilter == type.id }"
                            @click="typeFilter = type.id">{{ type.text }} {{ draftCandidates.filter(c => c.blockType?.id == type.id).length }}</button>
                </div>
                <input class="search" type="text" placeholder="Search" v-model.trim="search"/>
            </template>
            <template v-for="candidate in shownCandidates" :key="candidate.todo.id">
                <div class="row-card candidate" :class="{ phantom: candidate.isPhantom, choosing: choosingTodoID == candidate.todo.id }">
                    <button type="button" class="add" :aria-label="`Add ${candidate.todo.text}`" @click="addCandidate(candidate)">+</button>
                    <div class="d-flex flex-column flex-grow-1"><span class="text">{{ candidate.todo.text }}</span><span class="meta">{{ candidate.meta }}</span></div>
                    <span class="minutes">{{ formatMinutes(candidate.minutes) }}</span>
                </div>
                <div v-if="choosingTodoID == candidate.todo.id" class="choice d-flex flex-column">
                    <span class="strong">This task already exists. Add it how?</span>
                    <button type="button" class="choice-option primary d-flex flex-row" @click="chooseCandidate(candidate, 'move')">
                        <span class="icon">↓</span>
                        <span class="d-flex flex-column text-start"><span class="label">Move it here</span><span class="sub">{{ moveText(candidate) }}</span></span>
                    </button>
                    <button type="button" class="choice-option d-flex flex-row" @click="chooseCandidate(candidate, 'new')">
                        <span class="icon">+</span>
                        <span class="d-flex flex-column text-start"><span class="label">Add a new task</span><span class="sub">The existing task stays. A new one is created here when you save.</span></span>
                    </button>
                    <button type="button" class="link align-self-end" @click="choosingTodoID = null">Cancel</button>
                </div>
            </template>
            <span v-if="shownCandidates.length == 0" class="hint">{{ emptyCandidatesText }}</span>

            <div class="footer d-flex flex-row align-items-center">
                <button type="button" class="link muted-link" :disabled="isSaving" @click="cancelPlanning">Cancel</button>
                <span v-if="draftError" class="error ms-2">{{ draftError }}</span>
                <button type="button" class="primary-btn ms-auto" :disabled="isSaving || !!draftError" @click="savePlan">
                    Save plan · {{ fixedTasks.length + draft.items.length }} {{ fixedTasks.length + draft.items.length == 1 ? 'task' : 'tasks' }}
                </button>
            </div>
        </div>

        <!-- Planned / in progress / todos only -->
        <div v-if="view == 'planned'" class="body d-flex flex-column">
            <div class="time-box d-flex flex-column">
                <div class="d-flex flex-row">
                    <span class="strong">{{ formatMinutes(doneMinutes) }} done · {{ formatMinutes(Math.max(plannedMinutes - doneMinutes, 0)) }} to go</span>
                    <span class="ms-auto muted">of {{ formatMinutes(plannedMinutes) }} planned · {{ formatMinutes(blockMinutes) }} block</span>
                </div>
                <div class="track"><div class="fill" :style="{ width: `${plannedMinutes ? Math.min(100, doneMinutes / plannedMinutes * 100) : 0}%` }"></div></div>
            </div>

            <template v-if="fixedTasks.length > 0">
                <div class="section-head d-flex flex-row"><span>Always in this block · {{ fixedTasks.length }}</span><span class="ms-auto muted">{{ hasTypes ? 'from the routine' : 'same every time' }}</span></div>
                <DyTaskItem v-for="item in fixedTasks" :key="item.key" class="task-row"
                            :iterationId="item.task.id" :points="item.points" :saveEvent="saveEvent"/>
            </template>

            <template v-if="hasTypes">
                <div class="section-head d-flex flex-row align-items-center">
                    <span>From types · {{ typeTasks.length }}</span>
                    <button type="button" class="link ms-auto" @click="beginPlanning(false)">Replan</button>
                </div>
                <div v-for="item in typeTasks" :key="item.iteration.id" class="d-flex flex-row align-items-center">
                    <DyTaskItem class="task-row flex-grow-1" :iterationId="item.iteration.id" :saveEvent="saveEvent" :showDelete="false"/>
                    <button type="button" class="remove" :disabled="isSaving" :aria-label="`Take ${item.todo?.text || 'task'} out of this block`"
                            title="Take it out of this block" @click="unmapTask(item)">×</button>
                </div>
                <span v-if="typeTasks.length == 0" class="hint">Nothing planned from types yet.</span>

                <button type="button" class="link text-start" @click="isQuickAdding = !isQuickAdding">{{ isQuickAdding ? 'Done adding' : '+ Add task' }}</button>
                <template v-if="isQuickAdding">
                    <input class="search" type="text" placeholder="Search" v-model.trim="search"/>
                    <template v-for="candidate in quickCandidates" :key="candidate.todo.id">
                        <div class="row-card candidate" :class="{ phantom: candidate.isPhantom }">
                            <button type="button" class="add" :disabled="isSaving" :aria-label="`Add ${candidate.todo.text}`" @click="quickAdd(candidate)">+</button>
                            <div class="d-flex flex-column flex-grow-1"><span class="text">{{ candidate.todo.text }}</span><span class="meta">{{ candidate.meta }}</span></div>
                            <span class="minutes">{{ formatMinutes(candidate.minutes) }}</span>
                        </div>
                        <div v-if="choosingTodoID == candidate.todo.id" class="choice d-flex flex-column">
                            <span class="strong">This task already exists. Add it how?</span>
                            <button type="button" class="choice-option primary d-flex flex-row" :disabled="isSaving" @click="quickAdd(candidate, 'move')">
                                <span class="icon">↓</span>
                                <span class="d-flex flex-column text-start"><span class="label">Move it here</span><span class="sub">{{ moveText(candidate) }}</span></span>
                            </button>
                            <button type="button" class="choice-option d-flex flex-row" :disabled="isSaving" @click="quickAdd(candidate, 'new')">
                                <span class="icon">+</span>
                                <span class="d-flex flex-column text-start"><span class="label">Add a new task</span><span class="sub">The existing task stays. A new one is created here.</span></span>
                            </button>
                        </div>
                    </template>
                    <span v-if="quickCandidates.length == 0" class="hint">No other todos with these types.</span>
                </template>
            </template>

            <span v-if="fixedTasks.length == 0 && !hasTypes" class="hint">This routine has no todos or types yet. Add them in the routine’s form.</span>
        </div>
    </div>
</template>

<script>
import DyTaskItem from '../dynamic-planner/DyTaskItem.vue';
import { getTodosInOrder } from '../dynamic-planner/todosInOrder';
import { EVENTTYPE } from '../../../../model/constants';
import { startOfDay, endOfDay, firstDayOfWeek, addDay, toShortWeekdayString, toShortTimeString } from '../../../../../utility/timeUtility';
import { sortAsc } from '../../../../../utility';
import { DEFAULT_TIME_ESTIMATE_MINUTES, todoIDOf, blockTodoTypes, getBlockCandidates, sprintPlannedTodoIDs, dynamicFill, blockTypeCoverage, coveringType } from './blockCandidates';

/* A block routine's event. A block holds the routine's todos (always included) and tasks planned from its todo types.
 * Not planned yet -> Start now or plan it (manual / dynamic); planning edits the time and picks tasks, saved together;
 * planned -> work through the tasks. A routine with only todos has nothing to plan, so it goes straight to its tasks */
export default {
    name: 'BlockEventPanel',
    components: { DyTaskItem },
    props: {
        _event: Object,
        // Opens straight into planning (e.g. Plan tasks now in sprint planning)
        startPlanning: { type: Boolean, default: false },
        // The sprint the block is planned in ({ start, end }): todos planned on its other days aren't suggested.
        // Sprint planning passes its range; elsewhere it's the block's week
        sprintRange: Object,
    },
    data: function() {
        return {
            todoStore: undefined,
            routineStore: undefined,
            eventStore: undefined,
            plannerStore: undefined,
            iterationStore: undefined,
            appStore: undefined,
            goalStore: undefined,
            // The priority goals' todo order, which ranks the suggestions: { todoIDs, labels }
            priority: { todoIDs: [], labels: {} },
            isPlanning: false,
            // Set by Start now so the planned view shows even before anything is added
            hasStarted: false,
            isSaving: false,
            isQuickAdding: false,
            // { startTime, endTime } while the header's time is being changed
            timeEdit: null,
            // { startTime, endTime, items: [{ key, todo, iteration, mode: 'saved' | 'move' | 'new', repeat, minutes }], removed: [iteration] }
            draft: { startTime: '', endTime: '', items: [], removed: [] },
            listMode: 'suggested',
            typeFilter: null,
            search: '',
            choosingTodoID: null,
        }
    },
    created: async function() {
        this.eventStore = (await import(`@/store/eventStore`)).useEventStore();
        this.todoStore = (await import(`@/store/todoStore`)).useTodoStore();
        this.routineStore = (await import(`@/store/routineStore`)).useRoutineStore();
        this.plannerStore = (await import(`@/store/plannerStore`)).usePlannerStore();
        this.iterationStore = (await import(`@/store/iterationStore`)).useIterationStore();
        this.appStore = (await import(`@/store/appStore`)).useAppStore();
        this.goalStore = (await import(`@/store/goalStore`)).useGoalStore();
        this.loadDay();
        this.loadPriority();
        // Sprint planning has its range's events loaded; elsewhere the block's week may not be
        if (!this.sprintRange && this.sprint) this.eventStore.fetchEvents(this.sprint.start, this.sprint.end);
        if (this.startPlanning) this.beginPlanning(false);
    },
    computed: {
        /* Blocks that aren't saved yet carry their repeat (the calendar's use the repeat's ID as theirs, so the ID alone
         * doesn't say whether it's saved); saved events only have its ID */
        isUnsavedBlock() {
            return !!this._event && (!!this._event.repeat || !(this._event.id > 0));
        },
        /* The store's copy of the saved event: updates replace events in the store, not the one the panel was opened with.
         * An unsaved block whose event was saved since (e.g. from the dynamic planner) shows that event */
        liveEvent() {
            if (!this._event || !this.eventStore) return this._event;
            if (this.isUnsavedBlock) {
                let idRepeat = this._event.repeat?.id ?? this._event.idRepeat;
                let day = +startOfDay(this._event.startAt);
                let saved = idRepeat != null && this.eventStore.events.find(e => e.id > 0 && e.idRepeat == idRepeat
                    && e.type?.id == EVENTTYPE.BLOCKROUTINE && +startOfDay(e.startAt) == day);
                return saved || this._event;
            }
            return this.eventStore.events.find(e => e.id == this._event.id) || this._event;
        },
        isSaved() {
            if (!this._event) return false;
            // The store's copy was found: it's saved
            if (this.liveEvent !== this._event) return true;
            return !this.isUnsavedBlock;
        },
        /* Unsaved events carry their repeat; saved ones only have its ID */
        repeat() {
            if (!this._event) return undefined;
            if (this._event.repeat) return this._event.repeat;
            let idRepeat = this.liveEvent?.idRepeat ?? this._event.idRepeat;
            return this.plannerStore ? this.plannerStore.repeats.find(r => r.id == idRepeat) : undefined;
        },
        routine() {
            if (!this.routineStore || !this.repeat || !this.repeat.isRoutineRepeat) return undefined;
            return this.routineStore.routines.find(routine => routine.id == this.repeat.idRoutine);
        },
        title() {
            return this.liveEvent?.text || this.routine?.text || 'Block';
        },
        todoTypes() {
            return blockTodoTypes(this.routine);
        },
        hasTypes() {
            return this.todoTypes.length > 0;
        },
        day() {
            return this.liveEvent ? startOfDay(this.liveEvent.startAt) : undefined;
        },
        startAt() {
            return this.liveEvent ? new Date(this.liveEvent.startAt) : undefined;
        },
        endAt() {
            return this.liveEvent ? new Date(this.liveEvent.endAt) : undefined;
        },
        blockMinutes() {
            return (this.startAt && this.endAt) ? Math.round((+this.endAt - +this.startAt) / 60000) : 0;
        },
        dateText() {
            return this.liveEvent ? toShortWeekdayString(this.liveEvent.startAt, true) : '';
        },
        timeText() {
            return (this.startAt && this.endAt) ? `${toShortTimeString(this.startAt)} – ${toShortTimeString(this.endAt)}` : '';
        },
        mappedIterations() {
            if (!this.iterationStore || !this.liveEvent) return [];
            return (this.liveEvent.iterations || []).map(i => this.iterationStore.getLoadedIterationsWithIDs([i.id])[0] || i);
        },
        /* The routine's todos, each with its task in this block: the iteration mapped to the event, its iteration completed
         * that day, any iteration that day, or a new unsaved one (same as the dynamic planner) */
        fixedTasks() {
            if (!this.routine || !this.todoStore || !this.iterationStore || !this.day) return [];
            return (this.routine.todoIDs || []).map(idTodo => {
                let todo = this.todoStore.getItem(idTodo);
                if (!todo) return undefined;
                let repeat_Todo = (todo.repeats || []).find(r => r.routineRepeatID == this.repeat?.id);
                let dayIterations = sortAsc(this.iterationStore.getTodoIterationsOnDate(idTodo, this.day), 'attemptedAt');
                let task = this.mappedIterations.find(i => todoIDOf(i) == idTodo)
                    || dayIterations.find(i => i.completedAt)
                    || dayIterations[0]
                    || this.iterationStore.newTask(todo, repeat_Todo);
                return {
                    key: `todo-${idTodo}`, todo, task,
                    minutes: repeat_Todo?.timeEstimate || todo.timeEstimate || DEFAULT_TIME_ESTIMATE_MINUTES,
                    points: repeat_Todo?.points || (task.id < 0 ? todo.points : task.points),
                };
            }).filter(item => item);
        },
        /* Tasks planned into the block from its types: iterations mapped to the event that aren't the routine's todos */
        typeTasks() {
            if (!this.todoStore) return [];
            let fixedIDs = this.routine?.todoIDs || [];
            return this.mappedIterations
                .filter(i => !fixedIDs.includes(todoIDOf(i)))
                .map(iteration => {
                    let todo = this.todoStore.getItem(todoIDOf(iteration));
                    return { iteration, todo, minutes: todo?.timeEstimate || DEFAULT_TIME_ESTIMATE_MINUTES };
                });
        },
        hasStartedWork() {
            return this.fixedTasks.some(item => item.task.attemptedAt) || this.typeTasks.some(item => item.iteration.attemptedAt);
        },
        view() {
            if (this.isPlanning) return 'planning';
            if (this.hasTypes && this.typeTasks.length == 0 && !this.hasStarted && !this.hasStartedWork) return 'notPlanned';
            return 'planned';
        },
        status() {
            if (this.view == 'planning') return { key: 'planning', text: 'Planning' };
            if (this.view == 'notPlanned') return { key: 'not-planned', text: 'Not planned' };
            let tasks = [...this.fixedTasks.map(item => item.task), ...this.typeTasks.map(item => item.iteration)];
            if (tasks.length > 0 && tasks.every(task => task.completedAt)) return { key: 'done', text: 'Done' };
            if (this.hasStartedWork || this.hasStarted) return { key: 'in-progress', text: 'In progress' };
            return { key: 'planned', text: this.hasTypes ? 'Planned' : 'Ready' };
        },
        fixedMinutes() {
            return this.fixedTasks.reduce((sum, item) => sum + item.minutes, 0);
        },
        plannedMinutes() {
            return this.fixedMinutes + this.typeTasks.reduce((sum, item) => sum + item.minutes, 0);
        },
        doneMinutes() {
            return this.fixedTasks.filter(item => item.task.completedAt).reduce((sum, item) => sum + item.minutes, 0)
                + this.typeTasks.filter(item => item.iteration.completedAt).reduce((sum, item) => sum + item.minutes, 0);
        },
        notPlannedInfo() {
            let open = Math.max(this.blockMinutes - this.fixedMinutes, 0);
            let types = this.todoTypes.map(type => type.text).join(', ');
            if (this.fixedTasks.length > 0) return `${formatMinutes(this.fixedMinutes)} is set. About ${formatMinutes(open)} is open for ${types}.`;
            return `${formatMinutes(this.blockMinutes)} to plan from ${types}.`;
        },
        /* Todos of the block's types that could go in it, ranked by priority (see getBlockCandidates) */
        candidates() {
            if (!this.hasTypes) return [];
            let exclude = [...this.typeTasks.map(item => todoIDOf(item.iteration)), ...sprintPlannedTodoIDs({ iterationStore: this.iterationStore,
                events: this.eventStore?.events, start: this.sprint?.start, end: this.sprint?.end, day: this.day, now: this.plannerStore?.currentTime })];
            return getBlockCandidates({ todoStore: this.todoStore, iterationStore: this.iterationStore, routine: this.routine,
                day: this.day, priority: this.priority, excludeTodoIDs: exclude });
        },
        sprint() {
            if (this.sprintRange) return this.sprintRange;
            if (!this.day) return undefined;
            let start = firstDayOfWeek(this.day);
            return { start, end: endOfDay(addDay(start, 6)) };
        },
        /* Planning */
        draftBlockMinutes() {
            return minutesBetween(this.draft.startTime, this.draft.endTime);
        },
        draftPlannedMinutes() {
            return this.fixedMinutes + this.draft.items.reduce((sum, item) => sum + item.minutes, 0);
        },
        draftOpenMinutes() {
            return this.draftBlockMinutes - this.draftPlannedMinutes;
        },
        draftPercent() {
            return this.draftBlockMinutes > 0 ? this.draftPlannedMinutes / this.draftBlockMinutes * 100 : 0;
        },
        draftCandidates() {
            let inDraft = this.draft.items.map(item => item.todo.id);
            let removed = this.draft.removed.map(iteration => todoIDOf(iteration));
            // A task taken out in this draft can be added back
            let back = this.typeTasks.filter(item => removed.includes(todoIDOf(item.iteration))).map(item => ({
                todo: item.todo, iteration: item.iteration, repeat: undefined, isPhantom: false, isRemoved: true,
                minutes: item.minutes, meta: 'In this block before', typeIndex: -1,
            })).filter(candidate => candidate.todo);
            return [...back, ...this.candidates.filter(candidate => !inDraft.includes(candidate.todo.id))];
        },
        shownCandidates() {
            if (this.listMode == 'suggested') {
                // Ones that fit the time left, in priority order
                return this.draftCandidates.filter(candidate => candidate.minutes <= this.draftOpenMinutes).slice(0, 8);
            }
            let search = this.search.toLowerCase();
            return this.draftCandidates.filter(candidate => (this.typeFilter == null || candidate.blockType?.id == this.typeFilter)
                && (!search || candidate.todo.text.toLowerCase().includes(search)));
        },
        emptyCandidatesText() {
            if (this.listMode == 'suggested' && this.draftCandidates.length > 0) return 'Nothing fits the time left. See All for everything.';
            return 'No other todos with these types.';
        },
        timeEditMinutes() {
            if (!this.timeEdit?.startTime || !this.timeEdit?.endTime) return 0;
            let [start, end] = timesOnDay(this.day, this.timeEdit.startTime, this.timeEdit.endTime);
            return Math.round((+end - +start) / 60000);
        },
        timeEditError() {
            if (!this.timeEdit) return '';
            if (!this.timeEdit.startTime || !this.timeEdit.endTime) return 'Set a start and end time';
            if (this.timeEditMinutes <= 0) return 'End after it starts';
            return '';
        },
        // Tasks that move with the block when its time changes
        openTaskCount() {
            return this.mappedIterations.filter(iteration => !iteration.completedAt).length;
        },
        draftError() {
            if (!this.draft.startTime || !this.draft.endTime) return 'Set a start and end time';
            if (this.draftBlockMinutes <= 0) return 'End after it starts';
            return '';
        },
        quickCandidates() {
            let search = this.search.toLowerCase();
            return this.candidates.filter(candidate => !search || candidate.todo.text.toLowerCase().includes(search));
        },
    },
    methods: {
        formatMinutes, loadDay, loadPriority, saveEvent, beginPlanning, cancelPlanning, addCandidate, chooseCandidate, removeDraftItem,
        draftItemMeta, moveText, savePlan, planTask, startNow, quickAdd, unmapTask, beginTimeEdit, saveTime, moveTo,
    },
    watch: {
        // Load the planned tasks' iterations so their rows can show them
        mappedIterations: {
            handler(iterations) {
                if (!this.iterationStore) return;
                let ids = iterations.filter(i => i.id > 0 && !this.iterationStore.getLoadedIterationsWithIDs([i.id])[0]).map(i => i.id);
                if (ids.length > 0) this.iterationStore.getIterationsWithIDs(ids);
            },
            immediate: true
        },
        // Another block was opened in the panel. Not when this block's unsaved event is swapped for the saved one
        _event(value, old) {
            let blockOf = e => e ? `${e.repeat?.id ?? e.idRepeat}-${+startOfDay(e.startAt)}` : '';
            if (old && value && (value.id == old.id || (blockOf(value) == blockOf(old) && (value.repeat?.id ?? value.idRepeat) != null))) return;
            this.isPlanning = false;
            this.hasStarted = false;
            this.isQuickAdding = false;
            this.choosingTodoID = null;
            this.loadDay();
        },
    },
}

function minutesBetween(start, end) {
    if (!start || !end) return 0;
    let [sh, sm] = start.split(':').map(Number);
    let [eh, em] = end.split(':').map(Number);
    return (eh * 60 + em) - (sh * 60 + sm);
}

function toTimeInput(date) {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/* The start and end of a block on its day, from two "HH:MM" inputs */
function timesOnDay(day, startTime, endTime) {
    let start = new Date(day);
    let [sh, sm] = startTime.split(':').map(Number);
    start.setHours(sh, sm, 0, 0);
    let end = new Date(day);
    let [eh, em] = endTime.split(':').map(Number);
    end.setHours(eh, em, 0, 0);
    return [start, end];
}

function formatMinutes(minutes) {
    minutes = Math.round(minutes);
    let hours = Math.floor(minutes / 60);
    let rest = minutes % 60;
    if (hours == 0) return `${rest}m`;
    return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

/* The priority goals' todo order, as the dynamic planner's Replan uses it */
async function loadPriority() {
    this.priority = await getTodosInOrder(this.goalStore);
}

/* The day's iterations, so candidates and the routine's todos can find theirs */
function loadDay() {
    if (!this.iterationStore || !this.day) return;
    this.iterationStore.getIterationsInRange(+startOfDay(this.day), +endOfDay(this.day));
}

/* Resolves to the saved event, creating it first if it only exists client-side (optionally at new times), and shows it */
async function saveEvent(times) {
    let event = this.liveEvent;
    if (this.isSaved) return event;
    // A negative ID makes the store create it (the calendar's unsaved blocks use their repeat's ID)
    let toSave = { ...event, id: -1, startAt: times?.startAt || event.startAt, endAt: times?.endAt || event.endAt };
    let saved = await this.eventStore.saveOrUpdateEvent(toSave, { idType: EVENTTYPE.BLOCKROUTINE, idRepeat: this.repeat?.id });
    if (saved) {
        this.appStore.setSelectedEvent(saved, true);
        // The event the panel shows is replaced; keep going with the saved one
        return saved;
    }
    return undefined;
}

/* Opens planning with the block's time and its planned tasks. dynamic: also fills the open time from the suggestions */
async function beginPlanning(dynamic) {
    // The priority lanes may have changed since the panel opened
    if (dynamic) await this.loadPriority();
    else this.loadPriority();
    this.draft = {
        startTime: toTimeInput(this.startAt),
        endTime: toTimeInput(this.endAt),
        items: this.typeTasks.filter(item => item.todo).map(item => ({
            key: `saved-${item.iteration.id}`, todo: item.todo, iteration: item.iteration, mode: 'saved', minutes: item.minutes,
        })),
        removed: [],
    };
    this.listMode = 'suggested';
    this.typeFilter = null;
    this.search = '';
    this.choosingTodoID = null;
    this.isPlanning = true;
    if (dynamic) {
        // Greedy fill in suggestion order. An existing task is moved here (it's already planned for this day)
        dynamicFill(this.candidates, this.draftOpenMinutes).forEach(candidate => {
            this.draft.items.push({ key: `new-${candidate.todo.id}`, todo: candidate.todo, iteration: candidate.iteration,
                repeat: candidate.repeat, mode: candidate.iteration ? 'move' : 'new', minutes: candidate.minutes });
        });
    }
}

function cancelPlanning() {
    this.isPlanning = false;
    this.choosingTodoID = null;
}

function addCandidate(candidate) {
    if (candidate.isRemoved) {
        // Put a task taken out in this draft back
        this.draft.removed = this.draft.removed.filter(iteration => iteration.id != candidate.iteration.id);
        this.draft.items.push({ key: `saved-${candidate.iteration.id}`, todo: candidate.todo, iteration: candidate.iteration, mode: 'saved', minutes: candidate.minutes });
        return;
    }
    if (candidate.iteration) {
        // It already exists: ask whether to move it or add a new task
        this.choosingTodoID = this.choosingTodoID == candidate.todo.id ? null : candidate.todo.id;
        return;
    }
    this.chooseCandidate(candidate, 'new');
}

function chooseCandidate(candidate, mode) {
    this.draft.items.push({ key: `${mode}-${candidate.todo.id}`, todo: candidate.todo, iteration: candidate.iteration,
        repeat: candidate.repeat, mode, minutes: candidate.minutes });
    this.choosingTodoID = null;
}

function removeDraftItem(item) {
    if (item.mode == 'saved') this.draft.removed.push(item.iteration);
    this.draft.items = this.draft.items.filter(x => x !== item);
}

function draftItemMeta(item) {
    let type = coveringType(item.todo, blockTypeCoverage(this.todoTypes))?.text;
    let what = item.mode == 'saved' ? 'In this block' : item.mode == 'move' ? 'Moving here' : 'New task · created on save';
    return type ? `${type} · ${what}` : what;
}

function moveText(candidate) {
    let iteration = candidate.iteration;
    let when = (iteration && iteration.startAt && iteration.endAt && iteration.startAt != iteration.endAt)
        ? `${toShortTimeString(new Date(iteration.startAt))}` : 'its current spot';
    return `Takes it off ${when}. Same task, progress kept.`;
}

/* Puts one task in the block: move maps the existing iteration here (off any other event); new creates a task for
 * the block's time, its repeat's task when it has one, otherwise a one-off */
async function planTask(event, { todo, iteration, repeat, mode }) {
    if (mode == 'move') {
        await this.eventStore.moveIterationToEvent(event.id, iteration.id);
    } else {
        await this.iterationStore.addIterationsToSchedule(todo.id, { idRepeat: repeat?.id }, undefined, todo.points,
            [{ startAt: event.startAt, endAt: event.endAt, idEvent: event.id }]);
    }
}

/* Saves the time and the tasks together: the event (created if needed), tasks taken out, its time, then tasks added */
async function savePlan() {
    if (this.draftError || this.isSaving) return;
    this.isSaving = true;
    try {
        let [start, end] = timesOnDay(this.day, this.draft.startTime, this.draft.endTime);

        let wasSaved = this.isSaved;
        let event = await this.saveEvent({ startAt: start.toJSON(), endAt: end.toJSON() });
        if (!event) return;
        // Before the time changes: a task made for the block is told apart by having the block's time
        for (let iteration of this.draft.removed) {
            await this.eventStore.removeTaskFromBlock(event.id, iteration.id);
        }
        if (wasSaved && !(await this.moveTo(event, start, end))) return;
        let timed = { ...event, startAt: start.toJSON(), endAt: end.toJSON() };

        for (let item of this.draft.items.filter(item => item.mode != 'saved')) {
            await this.planTask(timed, item);
        }
        this.isPlanning = false;
    } finally {
        this.isSaving = false;
    }
}

/* Moves a saved block to new times; its unfinished tasks go with it. False if it failed (the error is shown) */
async function moveTo(event, start, end) {
    if (+new Date(event.startAt) == +start && +new Date(event.endAt) == +end) return true;
    let events = await this.eventStore.moveBlock(event.id, start.toJSON(), end.toJSON());
    if (!events) return false;
    this.iterationStore.getIterationsInRange(+startOfDay(this.day), +startOfDay(this.day) + 86400000);
    return true;
}

function beginTimeEdit() {
    this.timeEdit = { startTime: toTimeInput(this.startAt), endTime: toTimeInput(this.endAt) };
}

/* Saves the header's new time: a block not saved yet is created at it */
async function saveTime() {
    if (this.timeEditError || this.isSaving) return;
    this.isSaving = true;
    try {
        let [start, end] = timesOnDay(this.day, this.timeEdit.startTime, this.timeEdit.endTime);
        if (this.isSaved) {
            if (!(await this.moveTo(this.liveEvent, start, end))) return;
        } else if (!(await this.saveEvent({ startAt: start.toJSON(), endAt: end.toJSON() }))) {
            return;
        }
        this.timeEdit = null;
    } finally {
        this.isSaving = false;
    }
}

/* Saves the block's event and shows its tasks; tasks are picked as you go with + Add task */
async function startNow() {
    this.isSaving = true;
    try {
        let event = await this.saveEvent();
        if (!event) return;
        this.hasStarted = true;
        this.isQuickAdding = this.hasTypes;
    } finally {
        this.isSaving = false;
    }
}

/* Adds a task to the block right away (the planned view). An existing task asks first: move it or add a new one */
async function quickAdd(candidate, mode) {
    if (!mode && candidate.iteration) {
        this.choosingTodoID = this.choosingTodoID == candidate.todo.id ? null : candidate.todo.id;
        return;
    }
    this.isSaving = true;
    try {
        let event = await this.saveEvent();
        if (!event) return;
        await this.planTask(event, { todo: candidate.todo, iteration: candidate.iteration, repeat: candidate.repeat, mode: mode || 'new' });
        this.choosingTodoID = null;
    } finally {
        this.isSaving = false;
    }
}

/* Takes a planned task out of the block. The task itself stays */
async function unmapTask(item) {
    if (!this.isSaved) return;
    this.isSaving = true;
    try {
        await this.eventStore.removeTaskFromBlock(this.liveEvent.id, item.iteration.id);
    } finally {
        this.isSaving = false;
    }
}
</script>

<style scoped>
.block-event-panel {
    height: calc(100vh - 64px);
    overflow-y: auto;
    padding: 12px 14px 16px;
    gap: 12px;
    font-size: 13px;
    color: #212529;
    text-align: start;
}

.head {
    gap: 4px;
}

.title-row {
    gap: 8px;
}

.bar {
    width: 4px;
    height: 18px;
    border-radius: 2px;
    background-color: #7048e8;
}

.title {
    font-size: 17px;
    font-weight: 600;
}

.status {
    padding: 1px 6px;
    border-radius: 4px;
    font-size: 10px;
    font-weight: 600;
    background-color: #f1f3f5;
    color: #495057;
}

.status.planning, .status.planned {
    background-color: #edf2ff;
    color: #3b5bdb;
}

.status.in-progress, .status.done {
    background-color: #ebfbee;
    color: #2b8a3e;
}

.when {
    gap: 8px;
    font-size: 13px;
}

.time-link {
    border: none;
    background: transparent;
    padding: 0 4px;
    margin-left: -4px;
    border-radius: 4px;
    color: inherit;
    font-size: 13px;
}

.time-link:hover:not(:disabled) {
    background-color: #f1f3f5;
}

.time-link .pencil {
    color: #adb5bd;
    font-size: 11px;
}

.time-edit {
    gap: 6px;
    padding: 8px 10px;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    font-size: 12px;
}

.time-edit .times {
    gap: 6px;
}

.time-edit .times .time-input {
    flex: 1 1 0;
    min-width: 0;
}

.time-edit .primary-btn {
    white-space: nowrap;
}

.time-edit .date {
    color: #3b5bdb;
    font-weight: 500;
}

.when .date {
    color: #3b5bdb;
    font-weight: 500;
}

.chips {
    gap: 6px;
    margin-top: 2px;
}

.chip {
    padding: 1px 8px;
    border-radius: 10px;
    background-color: #f3f0ff;
    font-size: 11px;
}

.chip.more {
    background-color: #f1f3f5;
}

.dot {
    display: inline-block;
    width: 5px;
    height: 5px;
    margin-right: 4px;
    border-radius: 3px;
    background-color: #7048e8;
    vertical-align: middle;
}

.body {
    gap: 8px;
}

.section-head {
    margin-top: 4px;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #6c757d;
}

.muted {
    color: #6c757d;
    font-size: 11px;
    font-weight: 400;
    text-transform: none;
    letter-spacing: 0;
}

.muted.over {
    color: #e67700;
}

.strong {
    font-weight: 600;
}

.info, .hint {
    font-size: 12px;
    color: #6c757d;
}

.row-card {
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    background: white;
}

/* Phantom: not created in the backend yet */
.row-card.phantom {
    border-style: dashed;
    border-color: #c7d2fe;
}

.row-card.candidate.phantom {
    border-color: #d1d5db;
}

.row-card.choosing {
    border: 1px solid #3b5bdb;
    background-color: #edf2ff;
}

.row-card .text {
    font-size: 13px;
}

.row-card .meta {
    font-size: 11px;
    color: #6c757d;
}

.minutes {
    font-size: 12px;
    font-weight: 500;
    color: #495057;
}

.remove {
    border: none;
    background: transparent;
    color: #adb5bd;
    font-size: 15px;
    line-height: 1;
    padding: 0 4px;
}

.add {
    width: 22px;
    height: 22px;
    flex-shrink: 0;
    border-radius: 11px;
    border: 1px solid #3b5bdb;
    background: white;
    color: #3b5bdb;
    line-height: 18px;
    padding: 0;
}

.start-now {
    gap: 12px;
    padding: 12px 16px;
    border: none;
    border-radius: 10px;
    background-color: #3b5bdb;
    color: white;
}

.start-now .play {
    font-size: 12px;
}

.start-now .label {
    font-size: 15px;
    font-weight: 600;
}

.start-now .sub {
    font-size: 11px;
    opacity: 0.85;
}

.tiles {
    gap: 8px;
}

.tile {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 12px 6px;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    background: white;
}

.tile:disabled {
    opacity: 0.5;
}

.tile .icon {
    width: 26px;
    height: 26px;
    line-height: 26px;
    border-radius: 6px;
    background-color: #edf2ff;
    color: #3b5bdb;
    font-size: 13px;
}

.tile .label {
    font-size: 13px;
    font-weight: 600;
}

.tile .sub {
    font-size: 10px;
    color: #6c757d;
}

.time-box {
    gap: 8px;
    padding: 10px 12px;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
}

.time-input {
    height: 28px;
    padding: 0 6px;
    border: 1px solid #dee2e6;
    border-radius: 6px;
    font-size: 12px;
}

.track {
    height: 6px;
    border-radius: 3px;
    background-color: #e9ecef;
    overflow: hidden;
}

.fill {
    height: 100%;
    background-color: #3b5bdb;
}

.fill.over {
    background-color: #e67700;
}

.switch {
    padding: 3px;
    gap: 2px;
    border-radius: 8px;
    background-color: #f1f3f5;
}

.switch button {
    padding: 3px 10px;
    border: none;
    border-radius: 6px;
    background: transparent;
    font-size: 12px;
    color: #6c757d;
}

.switch button.active {
    background: white;
    color: #212529;
    font-weight: 600;
}

.type-filter {
    gap: 6px;
}

.filter {
    padding: 2px 8px;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    background: white;
    font-size: 11px;
}

.filter.active {
    border-color: #212529;
    background-color: #212529;
    color: white;
}

.search {
    height: 28px;
    padding: 0 8px;
    border: 1px solid #dee2e6;
    border-radius: 6px;
    font-size: 12px;
}

.choice {
    gap: 6px;
    padding: 10px 12px;
    border: 1px solid #dee2e6;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.choice-option {
    gap: 10px;
    padding: 8px 10px;
    border: 1px solid #dee2e6;
    border-radius: 6px;
    background: white;
}

.choice-option.primary {
    border-color: #3b5bdb;
    background-color: #edf2ff;
}

.choice-option .icon {
    width: 24px;
    height: 24px;
    line-height: 24px;
    flex-shrink: 0;
    border-radius: 6px;
    background-color: #f1f3f5;
    text-align: center;
    font-weight: 700;
}

.choice-option.primary .icon {
    background-color: #3b5bdb;
    color: white;
}

.choice-option .label {
    font-weight: 600;
}

.choice-option.primary .label {
    color: #3b5bdb;
}

.choice-option .sub {
    font-size: 11px;
    color: #6c757d;
}

.link {
    border: none;
    background: transparent;
    padding: 0;
    color: #3b5bdb;
    font-size: 12px;
    font-weight: 600;
}

.muted-link {
    color: #6c757d;
}

.footer {
    margin-top: 8px;
}

.primary-btn {
    padding: 6px 14px;
    border: none;
    border-radius: 14px;
    background-color: #3b5bdb;
    color: white;
    font-size: 12px;
    font-weight: 600;
}

.primary-btn:disabled {
    background-color: #a5b4fc;
}

.error {
    font-size: 11px;
    color: #c92a2a;
}

.task-row {
    border-radius: 6px;
    padding-left: 6px;
    padding-right: 6px;
}
</style>
