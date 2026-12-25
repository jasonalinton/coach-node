<template>
    <!-- Figma: Goal Form / Planning -->
    <div class="planning-tab d-flex flex-column">
        <!-- Heat map: shading = total points planned per day -->
        <section class="gf-card">
            <div class="gf-card-head">
                <span class="gf-card-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                </span>
                <span class="gf-card-title">Planned days</span>
                <span class="flex-grow-1"></span>
                <span class="legend d-flex align-items-center">
                    Less <i class="level-0"></i><i class="level-1"></i><i class="level-2"></i><i class="level-3"></i> More
                </span>
            </div>
            <div class="range-bar d-flex align-items-center">
                <button type="button" class="nav" aria-label="Previous month" @click="shiftRange(-1)">‹</button>
                <span class="range">{{ rangeTitle }}</span>
                <button type="button" class="nav" aria-label="Next month" @click="shiftRange(1)">›</button>
                <span class="flex-grow-1"></span>
                <label class="show-missed d-flex align-items-center">
                    Show missed
                    <input type="checkbox" role="switch" class="switch" v-model="showMissed"/>
                </label>
            </div>
            <div class="months d-flex">
                <PlanningMonth v-for="month in months" :key="+month" :month="month"
                               :levels="heat.levels" :highlighted="heat.highlighted" :dimmed="heat.dimmed"/>
            </div>
        </section>

        <!-- Repeats + time pairs -->
        <div class="sources d-flex">
            <section v-for="group in sourceGroups" :key="group.type" class="gf-card source-group">
                <div class="gf-card-head">
                    <span class="gf-card-icon" v-html="group.icon"></span>
                    <span class="gf-card-title">{{ group.title }}</span>
                    <span class="flex-grow-1"></span>
                    <button type="button" class="gf-ghost" :title="`Add ${group.kind.toLowerCase()}`" @click="addSource(group.type)">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--gf-accent)" stroke-width="2" stroke-linecap="round"><path d="M5 12h14M12 5v14"/></svg>
                    </button>
                </div>
                <!-- Adding / editing: the controls save through the goal store themselves -->
                <template v-if="editing && editing.type == group.type">
                    <RepeatControl v-if="group.type == 'repeat'" :repeat="editing.item" :itemID="goal.id" itemType="goal" :canEdit="true"
                                   @saveRepeat="editing = undefined" @cancelRepeatEditing="editing = undefined"/>
                    <GoalTimePairControl v-else :timePair="editing.item" :itemID="goal.id" :canEdit="true"
                                         @saveTimePair="editing = undefined" @cancelTimePairEditing="editing = undefined"/>
                </template>
                <div v-for="source in group.sources" :key="source.key" class="source-row">
                    <PlanningScheduleCard :kind="group.kind" :lines="source.lines" :statuses="statusesFor(source)"
                                        :isSelected="isSelectedSource(source)"
                                        @hover="hoverSource(source, $event)" @toggle="toggleSource(source)"/>
                    <button type="button" class="gf-ghost edit" :title="`Edit ${group.kind.toLowerCase()}`" @click="editSource(source)">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                    </button>
                </div>
                <span v-if="!group.sources.length && !(editing && editing.type == group.type)" class="gf-empty">{{ group.empty }}</span>
            </section>
        </div>

        <!-- Iterations of the goal's descendant todos -->
        <section class="gf-card iterations">
            <div class="gf-card-head">
                <span class="gf-card-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 12h18M3 6h18M3 18h18"/></svg>
                </span>
                <span class="gf-card-title">Iterations</span>
                <span class="flex-grow-1"></span>
                <button v-if="selectedSource" type="button" class="filter-chip" :class="selectedSource.type" @click="setSelectedSource(undefined)">
                    {{ selectedSourceLabel }} <span aria-hidden="true">✕</span>
                </button>
            </div>
            <span class="summary">{{ summary }}</span>
            <table v-if="shownRows.length" class="iteration-table">
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Iteration</th>
                        <th class="hide-sm">Todo</th>
                        <th class="num">Points</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="row in shownRows" :key="row.id" :class="row.status">
                        <td class="date">{{ row.plannedText }}</td>
                        <td class="text" :title="row.iteration.text">{{ row.iteration.text }}</td>
                        <td class="todo hide-sm" :title="row.todoText">{{ row.todoText }}</td>
                        <td class="num">{{ row.points }}</td>
                        <td><span class="status-pill" :class="row.status">{{ statusText[row.status] }}</span></td>
                    </tr>
                </tbody>
            </table>
            <span v-else class="gf-empty">Nothing planned under this goal in {{ rangeTitle }}</span>
            <button v-if="shownRows.length < visibleRows.length" type="button" class="show-all" @click="showAll = true">
                Show {{ visibleRows.length - shownRows.length }} more
            </button>
        </section>
    </div>
</template>

<script>
import moment from 'moment'
import PlanningMonth from '../../todo/planning/PlanningMonth.vue'
import PlanningScheduleCard from '../../todo/planning/PlanningScheduleCard.vue'
import RepeatControl from '../../component/RepeatControl2.vue'
import GoalTimePairControl from '../../component/GoalTimePairControl.vue'
import { STATUS, STATUS_TEXT, toDate, dayKey, iterationStatus, iterationPoints, repeatLines, repeatOverlaps,
         repeatDates, formatPlanned } from '../../todo/planning/planningUtility'
import { timeModelToString } from '../../../../../../utility/timeUtility'
import { INHERITANCE } from '../../../../../model/constants'
import { isFromGoalSource, iterationTodoID, repeatChipText, timePairChipText } from '../goalFormUtility'

const ROW_LIMIT = 8;
const REPEAT_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>';
const CLOCK_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>';

export default {
    name: 'GoalPlanningTab',
    components: { PlanningMonth, PlanningScheduleCard, RepeatControl, GoalTimePairControl },
    emits: ['update:selectedSource'],
    props: {
        goal: Object,
        // { type: 'repeat' | 'timePair', id } - set by the header's active planning chips
        selectedSource: Object
    },
    data: function() {
        return {
            goalStore: undefined,
            todoStore: undefined,
            iterationStore: undefined,
            plannerStore: undefined,
            rangeStart: moment().subtract(1, 'month').startOf('month').toDate(),
            now: new Date(),
            hoveredSource: undefined,
            showAll: false,
            // { type, item } while adding or editing a repeat / time pair
            editing: undefined,
            // Shared with the todo form's Planning tab
            showMissed: localStorage.getItem('todo-planning-show-missed') != 'false',
            statusText: STATUS_TEXT,
        }
    },
    created: async function() {
        let [goalStore, todoStore, iterationStore, plannerStore] = await Promise.all([
            import(`@/store/goalStore`), import(`@/store/todoStore`), import(`@/store/iterationStore`), import(`@/store/plannerStore`)
        ]);
        this.goalStore = goalStore.useGoalStore();
        this.todoStore = todoStore.useTodoStore();
        this.iterationStore = iterationStore.useIterationStore();
        this.plannerStore = plannerStore.usePlannerStore();
        this.loadRange();
    },
    computed: {
        months() {
            return [0, 1, 2].map(i => moment(this.rangeStart).add(i, 'month').toDate());
        },
        rangeEnd() {
            return moment(this.rangeStart).add(2, 'month').endOf('month').toDate();
        },
        rangeTitle() {
            let start = moment(this.rangeStart), end = moment(this.rangeEnd);
            return (start.year() == end.year())
                ? `${start.format("MMM")} – ${end.format("MMM YYYY")}`
                : `${start.format("MMM YYYY")} – ${end.format("MMM YYYY")}`;
        },
        repeatSources() {
            return (this.goal.repeats || []).filter(x => x.id > 0)
                .filter(repeat => repeatOverlaps(repeat, this.rangeStart, this.rangeEnd) || this.isSelectedSource({ type: 'repeat', id: repeat.id }))
                .map(repeat => ({
                    key: `repeat-${repeat.id}`, type: 'repeat', id: repeat.id, item: repeat,
                    lines: [...repeatLines(repeat), repeatDates(repeat)].filter(x => x), label: repeatChipText(repeat)
                }));
        },
        timePairSources() {
            return (this.goal.timePairs || []).filter(x => x.id > 0).map(timePair => ({
                key: `timePair-${timePair.id}`, type: 'timePair', id: timePair.id, item: timePair,
                lines: [timePairChipText(timePair),
                        timePair.startTime ? `Start ${timeModelToString(timePair.startTime)}` : null,
                        timePair.endTime ? `End ${timeModelToString(timePair.endTime)}` : null,
                        timePair.points ? `${timePair.points} pts` : null].filter(x => x),
                label: timePairChipText(timePair)
            }));
        },
        sourceGroups() {
            return [
                { type: 'repeat', kind: 'Repeat', title: 'Repetition', icon: REPEAT_ICON, sources: this.repeatSources, empty: 'No repeats in this range' },
                { type: 'timePair', kind: 'Time pair', title: 'Time', icon: CLOCK_ICON, sources: this.timePairSources, empty: 'No time pairs' },
            ];
        },
        sources() {
            return [...this.repeatSources, ...this.timePairSources];
        },
        /* Iterations of the goal's descendant todos planned in the visible months, newest first */
        rangeIterations() {
            if (!this.goalStore || !this.iterationStore) return [];
            let { iterationIDs } = this.goalStore.getDescendantIDs(this.goal.id);
            let start = +this.rangeStart, end = +this.rangeEnd;
            return this.iterationStore.getLoadedIterationsWithIDs(iterationIDs)
                .filter(x => x.id > 0 && x.startAt)
                .map(iteration => ({ iteration, startAt: toDate(iteration.startAt) }))
                .filter(x => +x.startAt >= start && +x.startAt <= end)
                .sort((a, b) => b.startAt - a.startAt);
        },
        rows() {
            return this.rangeIterations.map(({ iteration, startAt }) => {
                let todo = this.todoStore?.getItem(iterationTodoID(iteration));
                return {
                    id: iteration.id, iteration, startAt,
                    status: iterationStatus(iteration, this.now),
                    points: iterationPoints(iteration, todo),
                    plannedText: formatPlanned(startAt),
                    todoText: todo?.text || '—'
                };
            });
        },
        visibleRows() {
            if (!this.selectedSource) return this.rows;
            return this.rows.filter(row => isFromGoalSource(row.iteration, this.selectedSource, this.goal));
        },
        shownRows() {
            return (this.showAll) ? this.visibleRows : this.visibleRows.slice(0, ROW_LIMIT);
        },
        summary() {
            let parts = [`${this.visibleRows.length} planned`];
            [STATUS.DONE, STATUS.ATTEMPTED, STATUS.MISSED, STATUS.UPCOMING].forEach(status => {
                let count = this.visibleRows.filter(x => x.status == status).length;
                if (count) parts.push(`${count} ${STATUS_TEXT[status].toLowerCase()}`);
            });
            return parts.join(' · ');
        },
        selectedSourceLabel() {
            return this.sources.find(x => this.isSelectedSource(x))?.label;
        },
        /* Day shading = total points planned that day, in 3 steps relative to the busiest day */
        heat() {
            let points = new Map(), fromHovered = new Set();
            let rows = (this.showMissed) ? this.visibleRows : this.visibleRows.filter(row => row.status != STATUS.MISSED);
            rows.forEach(row => {
                let key = dayKey(row.startAt);
                points.set(key, (points.get(key) || 0) + row.points);
                if (this.hoveredSource && isFromGoalSource(row.iteration, this.hoveredSource, this.goal)) fromHovered.add(key);
            });
            let max = Math.max(0, ...points.values());
            let levels = new Map(), highlighted = new Set(), dimmed = new Set();
            points.forEach((total, key) => {
                if (total > 0) levels.set(key, Math.min(3, Math.ceil(total / max * 3)));
                if (this.hoveredSource) (fromHovered.has(key) ? highlighted : dimmed).add(key);
            });
            return { levels, highlighted, dimmed };
        }
    },
    methods: {
        // GetAllIterationsInRange, since GetIterationsInRange leaves out iterations mapped to a routine
        loadRange() {
            if (this.iterationStore) this.iterationStore.getAllIterationsInRange(this.rangeStart, this.rangeEnd);
        },
        shiftRange(count) {
            this.rangeStart = moment(this.rangeStart).add(count, 'month').toDate();
        },
        statusesFor(source) {
            return this.rows.filter(row => isFromGoalSource(row.iteration, source, this.goal)).map(row => row.status);
        },
        isSelectedSource(source) {
            return this.selectedSource?.type == source.type && this.selectedSource?.id == source.id;
        },
        setSelectedSource(source) {
            this.$emit('update:selectedSource', source ? { type: source.type, id: source.id } : undefined);
        },
        toggleSource(source) {
            this.setSelectedSource(this.isSelectedSource(source) ? undefined : source);
        },
        hoverSource(source, isHovered) {
            this.hoveredSource = isHovered ? source : undefined;
        },
        addSource(type) {
            let item = (type == 'repeat') ? this.plannerStore.createRepeat() : this.plannerStore.createTimePair();
            item.id = -1; // a negative id opens the control straight into editing
            item.idInheritance = INHERITANCE.SELF;
            if (type == 'repeat') item.idTodoMappingType = null;
            this.editing = { type, item };
        },
        editSource(source) {
            this.editing = { type: source.type, item: source.item };
        }
    },
    watch: {
        rangeStart() {
            this.showAll = false;
            this.loadRange();
        },
        selectedSource() {
            this.showAll = false;
        },
        showMissed(value) {
            localStorage.setItem('todo-planning-show-missed', value);
        }
    }
}
</script>

<style scoped>
.planning-tab {
    gap: 20px;
}

.legend {
    gap: 4px;
    font-size: 11px;
    color: var(--gf-mute);
}

.legend i {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 2px;
}

.legend .level-0 { background-color: #F1F5F9; }
.legend .level-1 { background-color: #DDD6FE; }
.legend .level-2 { background-color: #A78BFA; }
.legend .level-3 { background-color: #7C3AED; }

.range-bar {
    gap: 8px;
}

.range-bar .nav {
    width: 24px;
    height: 24px;
    padding: 0;
    border: 1px solid var(--gf-line);
    border-radius: 6px;
    background-color: white;
    line-height: 1;
    color: var(--gf-slate);
}

.range {
    font-size: 13px;
    font-weight: 600;
}

.show-missed {
    gap: 6px;
    font-size: 12px;
    color: var(--gf-mute);
}

.switch {
    accent-color: var(--gf-accent);
}

.months {
    gap: 32px;
    flex-wrap: wrap;
}

.sources {
    gap: 20px;
    align-items: flex-start;
}

.source-group {
    flex: 1 1 0;
    min-width: 0;
    gap: 12px;
}

.source-group .gf-card-icon :deep(svg) {
    display: block;
}

.source-row {
    position: relative;
}

.source-row .edit {
    position: absolute;
    top: 6px;
    right: 6px;
    visibility: hidden;
}

.source-row:hover .edit {
    visibility: visible;
}

.filter-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px 4px 10px;
    border: 1px solid var(--gf-accent);
    border-radius: 6px;
    background-color: var(--gf-accent-soft);
    font-size: 12px;
    font-weight: 500;
    color: var(--gf-accent);
}

.filter-chip.timePair {
    border-color: var(--gf-blue);
    background-color: var(--gf-blue-soft);
    color: var(--gf-blue);
}

.iterations {
    gap: 8px;
}

.summary {
    font-size: 12px;
    color: var(--gf-mute);
}

.iteration-table {
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
    font-size: 13px;
}

.iteration-table th {
    padding: 8px 8px 8px 0;
    border-bottom: 1px solid var(--gf-line);
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    color: var(--gf-mute);
}

.iteration-table td {
    padding: 10px 8px 10px 0;
    border-bottom: 1px solid var(--gf-line);
    color: var(--gf-slate);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.iteration-table th:nth-child(1) { width: 110px; }
.iteration-table th:nth-child(4) { width: 64px; }
.iteration-table th:nth-child(5) { width: 104px; }

.iteration-table td.text {
    font-weight: 500;
    color: var(--gf-ink);
}

.num {
    text-align: end;
    padding-right: 16px !important;
}

.status-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px 8px;
    border-radius: 10px;
    font-size: 11px;
    font-weight: 500;
    background-color: var(--gf-soft);
    color: var(--gf-mute);
}

.status-pill::before {
    content: "";
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background-color: currentColor;
}

.status-pill.done { background-color: #ECFDF5; color: var(--gf-green); }
.status-pill.attempted { background-color: #FFFBEB; color: var(--gf-amber); }
.status-pill.missed { background-color: #FEF2F2; color: var(--gf-red); }

.show-all {
    align-self: flex-start;
    padding: 4px 0;
    border: none;
    background: none;
    font-size: 12px;
    font-weight: 500;
    color: var(--gf-accent);
}

@media (max-width: 700px) {
    .sources {
        flex-direction: column;
        align-items: stretch;
    }

    .hide-sm {
        display: none;
    }
}
</style>
