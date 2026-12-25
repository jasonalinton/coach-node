<template>
    <!-- Figma: Goal Form / Items. compact: the Summary tab's items column (no mapping, removing or quick add) -->
    <div class="items-tab d-flex flex-column" :class="{ compact }">
        <!-- Map existing items (replaces the lists while open) -->
        <section v-if="mapper" class="gf-card">
            <ItemMapper :itemType="mapper.itemType" :selectedIDs="mapper.selectedIDs"
                        @close="mapper = undefined" @cancel="mapper = undefined" @select="selectItems"/>
        </section>

        <template v-else>
            <section v-for="list in lists" :key="list.type" class="gf-card item-list">
                <div class="gf-card-head">
                    <span class="gf-card-icon" v-html="list.icon"></span>
                    <span class="gf-card-title">{{ list.title }}</span>
                    <span class="gf-tag">{{ list.items.length }}</span>
                    <span class="flex-grow-1"></span>
                    <button v-if="!compact" type="button" class="gf-btn" @click="openMapper(list)">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                        Map existing
                    </button>
                </div>

                <div class="rows d-flex flex-column">
                    <div v-for="item in list.items" :key="item.id" class="item-row d-flex align-items-center">
                        <span class="item-icon" :class="[list.itemType, { done: item.isDone }]">
                            <svg v-if="item.isDone" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
                            <svg v-else-if="list.itemType == 'goal'" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>
                        </span>
                        <div class="item-text d-flex flex-column">
                            <button type="button" class="open" :class="{ done: item.isDone }" :title="`Open ${list.itemType}`"
                                    @click="openItem(list.itemType, item.id)">{{ item.text }}</button>
                            <span v-if="item.sub" class="sub">{{ item.sub }}</span>
                        </div>
                        <span class="flex-grow-1"></span>
                        <span v-for="chip in item.repeatChips" :key="chip" class="repeat-chip">
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--gf-accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>
                            {{ chip }}
                        </span>
                        <span v-if="item.points != null && !compact" class="points">{{ item.points }} {{ item.points == 1 ? 'pt' : 'pts' }}</span>
                        <button v-if="!compact" type="button" class="gf-ghost unmap" :title="`Remove from this goal`" @click="unmap(list, item.id)">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
                        </button>
                    </div>
                    <span v-if="!list.items.length" class="gf-empty">{{ list.empty }}</span>
                </div>

                <!-- Quick add: creates the item and maps it to this goal -->
                <label v-if="!compact" class="quick-add d-flex align-items-center">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gf-accent)" stroke-width="2" stroke-linecap="round"><path d="M5 12h14M12 5v14"/></svg>
                    <input type="text" :placeholder="list.placeholder" spellcheck="true"
                           v-model="newText[list.type]" @keyup.enter="addItem(list)"/>
                </label>
            </section>
        </template>
    </div>
</template>

<script>
import moment from 'moment';
import ItemMapper from '../../component/ItemMapper.vue';
import { sortItems } from '../../../../../../utility';
import { toDate } from '../../todo/planning/planningUtility';
import { repeatChipText } from '../goalFormUtility';

const GOAL_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>';
const TODO_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>';
const UP_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m18 15-6-6-6 6"/></svg>';
const DOWN_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>';

export default {
    name: 'GoalItemsTab',
    components: { ItemMapper },
    props: {
        goal: Object,
        // The Summary tab's read-only column
        compact: Boolean
    },
    data: function() {
        return {
            goalStore: undefined,
            todoStore: undefined,
            iterationStore: undefined,
            appStore: undefined,
            // { type, itemType, selectedIDs } while mapping existing items
            mapper: undefined,
            newText: { parent: '', child: '', todo: '' },
            now: new Date(),
        }
    },
    created: async function() {
        let [goalStore, todoStore, iterationStore, appStore] = await Promise.all([
            import(`@/store/goalStore`), import(`@/store/todoStore`), import(`@/store/iterationStore`), import(`@/store/appStore`)
        ]);
        this.goalStore = goalStore.useGoalStore();
        this.todoStore = todoStore.useTodoStore();
        this.iterationStore = iterationStore.useIterationStore();
        this.appStore = appStore.useAppStore();
    },
    computed: {
        lists() {
            if (!this.goalStore || !this.todoStore) return [];
            return [
                { type: 'parent', itemType: 'goal', title: 'Parents', icon: UP_ICON, empty: 'No parent goals',
                  placeholder: 'Add a parent goal…', ids: this.sortedIDs(this.goal.parents), items: this.goalRows(this.goal.parents) },
                { type: 'child', itemType: 'goal', title: 'Child goals', icon: DOWN_ICON, empty: 'No child goals',
                  placeholder: 'Add a child goal…', ids: this.sortedIDs(this.goal.children), items: this.goalRows(this.goal.children) },
                { type: 'todo', itemType: 'todo', title: 'Todos', icon: TODO_ICON, empty: 'No todos',
                  placeholder: 'Add a todo…', ids: this.sortedIDs(this.goal.todos), items: this.todoRows(this.goal.todos) },
            ];
        }
    },
    methods: {
        /* In the order they're positioned under this goal */
        sorted(items) {
            let list = [...(items || [])];
            try {
                return sortItems(list, "goal", this.goal.id);
            } catch (e) {
                return list; // an item without a position under this goal yet
            }
        },
        sortedIDs(items) {
            return this.sorted(items).map(x => x.id);
        },
        goalRows(goals) {
            return this.sorted(goals).map(goal => {
                let parts = [];
                if (goal.todoIDs?.length) parts.push(`${goal.todoIDs.length} ${goal.todoIDs.length == 1 ? 'todo' : 'todos'}`);
                if (goal.childIDs?.length) parts.push(`${goal.childIDs.length} child ${goal.childIDs.length == 1 ? 'goal' : 'goals'}`);
                return {
                    id: goal.id,
                    text: goal.text,
                    sub: parts.join(' · '),
                    isDone: !!goal.completedAt,
                    repeatChips: [],
                    points: null,
                };
            });
        },
        todoRows(todos) {
            return this.sorted(todos).map(todo => {
                let next = this.nextIteration(todo.id);
                return {
                    id: todo.id,
                    text: todo.text,
                    sub: todo.completedAt ? `Done ${moment(todo.completedAt).format("MMM D")}`
                        : next ? `Next: ${moment(next).format("ddd, MMM D")}` : '',
                    isDone: !!todo.completedAt,
                    repeatChips: (todo.repeats || []).filter(x => x.id > 0).map(repeatChipText),
                    points: todo.points ?? null,
                };
            });
        },
        /* The todo's earliest upcoming iteration, from what's loaded */
        nextIteration(todoID) {
            let start = +moment(this.now).startOf('day');
            let upcoming = this.iterationStore.getIterationsForTodo(todoID)
                .filter(x => x.id > 0 && x.startAt && !x.completedAt && !x.attemptedAt)
                .map(x => toDate(x.startAt))
                .filter(date => +date >= start)
                .sort((a, b) => a - b);
            return upcoming[0];
        },
        openItem(itemType, id) {
            if (itemType == 'goal') this.appStore.selectGoalForm(id);
            else this.appStore.selectTodoForm(id);
        },
        addItem(list) {
            let text = (this.newText[list.type] || '').trim();
            if (!text) return;
            this.goalStore.createAndMapItem(this.goal.id, list.type, text);
            this.newText[list.type] = '';
        },
        unmap(list, id) {
            this.goalStore.mapItems(this.goal.id, list.type, [], [id]);
        },
        openMapper(list) {
            this.mapper = { type: list.type, itemType: list.itemType, selectedIDs: list.ids };
        },
        selectItems(addedIDs, removedIDs) {
            this.goalStore.mapItems(this.goal.id, this.mapper.type, addedIDs, removedIDs);
            this.mapper = undefined;
        }
    }
}
</script>

<style scoped>
.items-tab {
    gap: 16px;
}

.item-list {
    gap: 12px;
}

.rows {
    gap: 0;
}

.item-row {
    gap: 10px;
    padding: 10px 4px;
    border-bottom: 1px solid var(--gf-line);
}

.item-row:last-of-type {
    border-bottom: none;
}

.item-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 24px;
    height: 24px;
    border-radius: 6px;
}

.item-icon.goal {
    background-color: #E8F0FE;
    color: #4285F4;
}

.item-icon.todo {
    width: 18px;
    height: 18px;
    margin: 3px;
    border: 1.5px solid var(--gf-faint);
    border-radius: 5px;
}

.item-icon.done {
    border-color: var(--gf-green);
    background-color: #ECFDF5;
    color: var(--gf-green);
}

.item-text {
    min-width: 0;
    gap: 2px;
}

.item-text .open {
    padding: 0;
    border: none;
    background: none;
    text-align: start;
    font-size: 14px;
    font-weight: 500;
    color: var(--gf-ink);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.item-text .open:hover {
    color: var(--gf-accent);
    text-decoration: underline;
}

.item-text .open.done {
    color: var(--gf-faint);
}

.item-text .sub {
    font-size: 12px;
    color: var(--gf-mute);
}

.repeat-chip {
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
    gap: 4px;
    padding: 2px 7px;
    border: 1px solid var(--gf-line);
    border-radius: 6px;
    font-size: 11px;
    font-weight: 500;
    color: var(--gf-slate);
}

.points {
    flex-shrink: 0;
    padding: 2px 7px;
    border-radius: 6px;
    background-color: var(--gf-accent-soft);
    font-size: 11px;
    font-weight: 600;
    color: var(--gf-accent);
}

.unmap {
    visibility: hidden;
}

.item-row:hover .unmap {
    visibility: visible;
}

.quick-add {
    gap: 8px;
    padding: 8px 12px;
    border: 1px dashed var(--gf-line);
    border-radius: 10px;
    background-color: var(--gf-soft);
    cursor: text;
}

.quick-add input {
    flex-grow: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: transparent;
    font-size: 13px;
    color: var(--gf-ink);
}

.compact {
    gap: 16px;
}

.compact .item-list {
    gap: 8px;
    padding: 16px 20px;
}

.compact .gf-card-title {
    font-size: 16px;
}

.compact .item-row {
    padding: 8px 0;
}

.compact .item-text .open {
    font-size: 13px;
}

@media (max-width: 575.98px) {
    .repeat-chip {
        display: none;
    }

    .unmap {
        visibility: visible;
    }
}
</style>
