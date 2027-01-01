<template>
    <div class="goal-panel-priority">
        <div class="priority-plan d-flex flex-column">
            <!-- Header -->
            <!-- One row when wide; narrow panels put the toggle on its own full-width row -->
            <div class="plan-header">
                <div class="plan-heading d-flex flex-column">
                    <span class="plan-title">{{ periodTitle }}</span>
                    <span class="plan-subtitle">{{ dateLabel }} · {{ totals.completed }} of {{ totals.potential }} pts</span>
                </div>
                <div class="timeframe-toggle d-flex">
                    <span v-for="timeframe in timeframes" :key="timeframe.id"
                          class="toggle-option" :class="{ on: idTimeframe == timeframe.id }"
                          @click="idTimeframe = timeframe.id">{{ timeframe.label }}</span>
                </div>
                <button class="plan-btn" :class="{ on: isPlanning }" type="button"
                        @click="isPlanning = !isPlanning">{{ isPlanning ? 'Done' : 'Plan' }}</button>
            </div>
            <!-- Add search -->
            <PriorityGoalSearch v-if="isPlanning" :lanes="lanes" :placements="placements"
                                :idTimeframe="idTimeframe" :selectedDate="selectedDate" :dateRange="dateRange"
                                :periodTitle="periodTitle"
                                @add="addGoal" @create="createGoal" />
            <!-- Lanes -->
            <PriorityLane v-for="lane in lanes" :key="lane.key"
                          :lane="lane" :nodes="nodesByLane[lane.key]" :isPlanning="isPlanning"
                          :dragged="dragged"
                          @drag-start="node => dragged = { node, fromKey: lane.key }"
                          @drag-end="dragged = null"
                          @drop-node="beforeItemID => moveGoal(lane.key, beforeItemID)"
                          @points="setPoints"
                          @remove="node => removeGoal(lane.key, node)"
                          @add-sub="(parent, payload) => addSubGoal(lane.key, parent, payload)"
                          @reorder="ids => reorderSiblings(lane.key, ids)" />
            <!-- Goals set to this day/week through a timepair but not in any lane -->
            <PriorityLane v-if="unrankedNodes.length > 0" :lane="unrankedLane" :nodes="unrankedNodes"
                          :isPlanning="isPlanning" :dragged="dragged"
                          @drag-start="node => dragged = { node, fromKey: unrankedLane.key }"
                          @drag-end="dragged = null"
                          @points="setPoints" />
        </div>
    </div>
</template>

<script>
import PriorityLane from './component/PriorityLane.vue';
import PriorityGoalSearch from './component/PriorityGoalSearch.vue';
import { resolveCardTree, computeNodePoints, isOneOffNode, getDueLabel } from './component/priorityGoalTree';
import { PRIORITY_GOAL, TIMEFRAME, KANBAN_TO_REPEAT_TIMEFRAME, ITEMTYPES } from '../../../../model/constants';
import { timeframes as TIMEFRAME_TYPES } from '../../../../model/types';
import { today, getTimeframeEndpoints } from '../../../../../utility/timeUtility';

const LANES = [
    { key: 'PRIMARY', n: 1, label: 'Primary', color: '#1f6f5c' },
    { key: 'SECONDARY', n: 2, label: 'Secondary', color: '#5b8c7e' },
    { key: 'TERTIARY', n: 3, label: 'Tertiary', color: '#a9c4bb' }
];
const UNRANKED_KEY = 'NONE';
// The periods the panel plans for, in toggle order
const PANEL_TIMEFRAMES = [TIMEFRAME.DAY, TIMEFRAME.WEEK, TIMEFRAME.MONTH, TIMEFRAME.YEAR];
const PERIOD_NAMES = {
    [TIMEFRAME.DAY]: { title: 'Today', phrase: 'today' },
    [TIMEFRAME.WEEK]: { title: 'This week', phrase: 'this week' },
    [TIMEFRAME.MONTH]: { title: 'This month', phrase: 'this month' },
    [TIMEFRAME.YEAR]: { title: 'This year', phrase: 'this year' }
};
const timeframeLabel = id => (TIMEFRAME_TYPES.find(timeframe => timeframe.id == id) || {}).text;

export default {
    name: 'GoalPanelByPriority',
    components: { PriorityLane, PriorityGoalSearch },
    data: function () {
        return {
            plannerStore: undefined,
            goalStore: null,
            todoStore: null,
            iterationStore: null,
            TIMEFRAME,
            timeframes: PANEL_TIMEFRAMES.map(id => ({ id, label: timeframeLabel(id) })),
            idTimeframe: TIMEFRAME.DAY,
            isPlanning: false,
            dragged: null,
            kanbanRows: { PRIMARY: [], SECONDARY: [], TERTIARY: [] }
        }
    },
    created: async function() {
        let plannerStore = await import(`@/store/plannerStore`);
        this.plannerStore = plannerStore.usePlannerStore();

        let goalStore = await import(`@/store/goalStore`);
        this.goalStore = goalStore.useGoalStore();

        let todoStore = await import(`@/store/todoStore`);
        this.todoStore = todoStore.useTodoStore();

        let iterationStore = await import(`@/store/iterationStore`);
        this.iterationStore = iterationStore.useIterationStore();

        this.loadIterationsInRange();
        await this.loadKanbanRows();
    },
    watch: {
        idTimeframe() {
            this.loadIterationsInRange();
        },
        selectedDate() {
            this.loadIterationsInRange();
        }
    },
    computed: {
        selectedDate() {
            if (this.plannerStore) {
                return this.plannerStore.selectedDate;
            }
            return today(new Date());
        },
        dateRange() {
            return getTimeframeEndpoints(this.idTimeframe, this.selectedDate);
        },
        lanes() {
            return LANES.map(lane => ({ ...lane, idPriority: PRIORITY_GOAL[lane.key] }));
        },
        // Each lane's goal tree with points worked out for the selected day/week
        nodesByLane() {
            let result = { PRIMARY: [], SECONDARY: [], TERTIARY: [] };
            if (!this.goalStore || !this.todoStore || !this.iterationStore) {
                return result;
            }
            let { start, end } = this.dateRange;
            LANES.forEach(({ key }) => {
                result[key] = this.repeatsFirst(resolveCardTree(this.kanbanRows[key], this.idTimeframe, this.goalStore, this.todoStore)
                    .map(node => computeNodePoints(node, this.iterationStore, this.goalStore, start, end, this.idTimeframe)));
            });
            return result;
        },
        periodTitle() {
            return PERIOD_NAMES[this.idTimeframe].title;
        },
        unrankedLane() {
            let period = PERIOD_NAMES[this.idTimeframe].phrase;
            return { key: UNRANKED_KEY, n: '–', label: `No priority · set for ${period}`, color: '#cfc7b9', isUnranked: true };
        },
        // Goals set to the selected day/week through a timepair that aren't in a lane (or under a goal in one)
        unrankedNodes() {
            if (!this.goalStore || !this.todoStore || !this.iterationStore) {
                return [];
            }
            let laneIDs = new Set();
            let collect = node => {
                laneIDs.add(node.item.id);
                node.children.forEach(collect);
            };
            Object.values(this.nodesByLane).flat().forEach(collect);

            let rows = this.goalStore.getGoalsInTimeframe(this.idTimeframe, this.selectedDate)
                .filter(goal => !laneIDs.has(goal.id) && !hasAncestorIn(goal, laneIDs))
                .map((goal, index) => ({ idItem: goal.id, idType: ITEMTYPES.GOAL, idTimeframe: this.idTimeframe,
                                         dateAdded: 0, positionDescendant: index }));
            let { start, end } = this.dateRange;
            return this.repeatsFirst(resolveCardTree(rows, this.idTimeframe, this.goalStore, this.todoStore)
                .map(node => computeNodePoints(node, this.iterationStore, this.goalStore, start, end, this.idTimeframe)));
        },
        totals() {
            let potential = 0;
            let completed = 0;
            [...Object.values(this.nodesByLane).flat(), ...this.unrankedNodes].forEach(node => {
                potential += node.potentialPoints;
                completed += node.completedPoints;
            });
            return { potential, completed };
        },
        dateLabel() {
            let { start, end } = this.dateRange;
            let format = (date, options) => new Date(date).toLocaleDateString(undefined, options);
            if (this.idTimeframe == TIMEFRAME.DAY) {
                return format(start, { weekday: 'short', month: 'short', day: 'numeric' });
            }
            if (this.idTimeframe == TIMEFRAME.MONTH) {
                return format(start, { month: 'long', year: 'numeric' });
            }
            if (this.idTimeframe == TIMEFRAME.YEAR) {
                return format(start, { year: 'numeric' });
            }
            return `${format(start, { month: 'short', day: 'numeric' })} – ${format(end, { month: 'short', day: 'numeric' })}`;
        },
        // Where each goal currently sits (newest open row per priority), for the search results
        placements() {
            let placements = {};
            LANES.forEach(({ key, label }) => {
                let latest = {};
                this.kanbanRows[key].forEach(row => {
                    if (!latest[row.idItem] || new Date(row.dateAdded) > new Date(latest[row.idItem].dateAdded)) {
                        latest[row.idItem] = row;
                    }
                });
                Object.values(latest)
                    .filter(row => !row.dateRemoved && PANEL_TIMEFRAMES.includes(row.idTimeframe))
                    .forEach(row => {
                        placements[row.idItem] = `${label} · ${timeframeLabel(row.idTimeframe)}`;
                    });
            });
            return placements;
        }
    },
    methods: {
        // Marks each top-level one-off (and when it's due), then lists repeats before one-offs
        repeatsFirst(nodes) {
            let { start, end } = this.dateRange;
            let marked = nodes.map(node => {
                let isOneOff = isOneOffNode(node, this.idTimeframe, start, end);
                let dueLabel = (isOneOff) ? getDueLabel(node.item, this.idTimeframe, this.selectedDate, start, end) : null;
                return { ...node, isOneOff, dueLabel };
            });
            return [...marked.filter(node => !node.isOneOff), ...marked.filter(node => node.isOneOff)];
        },
        async loadKanbanRows() {
            for (let { key } of LANES) {
                this.kanbanRows[key] = (await this.goalStore.getGoalKanban(PRIORITY_GOAL[key])) || [];
            }
        },
        // Make sure every iteration in the selected day/week is loaded, not just the days viewed so far
        loadIterationsInRange() {
            if (!this.iterationStore) {
                return;
            }
            let { start, end } = this.dateRange;
            this.iterationStore.getIterationsInRange(start, end);
        },
        // schedule: the time pair or repeat set up in the add form (none when dragged from the no-priority group)
        async addGoal(goalID, laneKey, schedule) {
            await this.goalStore.addPriorityGoals(PRIORITY_GOAL[laneKey], this.idTimeframe, [goalID], this.kanbanRows[laneKey], schedule);
            await this.loadKanbanRows();
        },
        async createGoal(text, laneKey, schedule) {
            await this.goalStore.createPriorityGoal(PRIORITY_GOAL[laneKey], this.idTimeframe, this.kanbanRows[laneKey], text, schedule);
            await this.loadKanbanRows();
        },
        async moveGoal(toKey, beforeItemID) {
            if (!this.dragged) return;
            let { node, fromKey } = this.dragged;
            this.dragged = null;
            if (beforeItemID == node.item.id) return;
            // A goal dragged out of the no-priority group is added to the lane
            if (fromKey == UNRANKED_KEY) {
                await this.addGoal(node.item.id, toKey);
                return;
            }
            await this.goalStore.movePriorityGoal(node, PRIORITY_GOAL[fromKey], PRIORITY_GOAL[toKey], this.idTimeframe,
                this.kanbanRows[fromKey], this.kanbanRows[toKey], beforeItemID);
            await this.loadKanbanRows();
        },
        async removeGoal(laneKey, node) {
            await this.goalStore.removePriorityGoal(node, this.kanbanRows[laneKey]);
            await this.loadKanbanRows();
        },
        // The updated repeat comes back through the socket, which refreshes the points
        setPoints(goal, points) {
            this.goalStore.setPriorityGoalPoints(goal, KANBAN_TO_REPEAT_TIMEFRAME[this.idTimeframe], points);
        },
        async reorderSiblings(laneKey, siblingIDs) {
            await this.goalStore.reorderPrioritySiblings(PRIORITY_GOAL[laneKey], this.idTimeframe, this.kanbanRows[laneKey], siblingIDs);
            await this.loadKanbanRows();
        },
        async addSubGoal(laneKey, parent, payload) {
            await this.goalStore.addPrioritySubGoal(parent.id, PRIORITY_GOAL[laneKey], this.idTimeframe, this.kanbanRows[laneKey], payload);
            await this.loadKanbanRows();
        }
    }
}

// Whether any of the goal's ancestors is in the set
function hasAncestorIn(goal, ids, visited = new Set()) {
    for (let parent of (goal.parents || [])) {
        if (visited.has(parent.id)) continue;
        visited.add(parent.id);
        if (ids.has(parent.id) || hasAncestorIn(parent, ids, visited)) {
            return true;
        }
    }
    return false;
}
</script>

<style scoped>
.goal-panel-priority {
    padding: 12px 12px 16px 12px;
}
.priority-plan {
    container-type: inline-size;
    background-color: #faf7f2;
    border-radius: 16px;
    padding: 20px;
    gap: 18px;
    font-family: 'DM Sans', system-ui, sans-serif;
    color: #1c2b27;
    text-align: start;
}
.plan-header {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    grid-template-areas: "heading toggle plan";
    align-items: center;
    column-gap: 10px;
    row-gap: 12px;
}
.plan-heading {
    grid-area: heading;
    min-width: 0;
}
.plan-header .timeframe-toggle {
    grid-area: toggle;
}
.plan-header .plan-btn {
    grid-area: plan;
}
/* Narrow panel: title and Plan share the top row, the toggle gets its own row with equal segments */
@container (max-width: 479px) {
    .plan-header {
        grid-template-columns: minmax(0, 1fr) auto;
        grid-template-areas: "heading plan" "toggle toggle";
        align-items: start;
    }
    .plan-header .toggle-option {
        flex: 1;
        text-align: center;
    }
}
.plan-title {
    white-space: nowrap;
    font-family: 'Fraunces', Georgia, serif;
    font-size: 24px;
    font-weight: 600;
    line-height: 1.15;
}
.plan-subtitle {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12px;
    font-weight: 500;
    color: #7a847f;
}
.timeframe-toggle {
    background-color: #efe9df;
    border-radius: 8px;
    padding: 2px;
}
.toggle-option {
    padding: 4px 10px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 500;
    color: #7a847f;
    cursor: pointer;
    user-select: none;
}
.toggle-option.on {
    background-color: #ffffff;
    color: #1c2b27;
    font-weight: 600;
}
.plan-btn {
    padding: 6px 12px;
    border-radius: 8px;
    border: 1px solid #e8e2d8;
    background-color: transparent;
    font-size: 12px;
    font-weight: 600;
    color: #1f6f5c;
}
.plan-btn.on {
    background-color: #1f6f5c;
    border-color: #1f6f5c;
    color: #ffffff;
}
</style>
