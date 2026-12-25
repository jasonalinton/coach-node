<template>
    <!-- Figma: Goal Form / Blurbs -->
    <div class="blurbs-tab d-flex flex-column">
        <!-- Composer, with the type of the new blurb -->
        <div class="composer d-flex flex-column">
            <div class="type-toggle d-flex" role="radiogroup" aria-label="New blurb type">
                <button v-for="option in typeOptions" :key="option.id" type="button" role="radio"
                        :class="{ active: newType == option.id }" :aria-checked="newType == option.id"
                        @click="newType = option.id">{{ option.text }}</button>
            </div>
            <BlurbComposer :stores="stores" :exclude="ownLink"
                           :placeholder="newType == BLURBTYPE.REASON ? 'Why does this goal matter?' : 'Write a blurb…'"
                           :save="values => saveBlurb(undefined, values)"/>
        </div>

        <!-- Filters -->
        <div class="filters d-flex flex-wrap align-items-center">
            <button v-for="option in filterOptions" :key="option.id" type="button" class="filter"
                    :class="{ active: filter == option.id }" @click="filter = option.id">
                {{ option.text }} <span class="n">{{ option.count }}</span>
            </button>
        </div>

        <!-- The goal's own blurbs -->
        <div v-if="filter != 'descendants'" class="notes d-flex flex-column">
            <template v-for="blurb in shownBlurbs" :key="blurb.id">
                <BlurbComposer v-if="blurb.id == editingID" :blurb="blurb" :stores="stores" :exclude="ownLink"
                               :save="values => saveBlurb(blurb.id, values)" @close="editingID = undefined"/>
                <div v-else class="note-row" :class="{ pinned: isPinned(blurb) }">
                    <BlurbNote class="note" :blurb="blurb" :stores="stores" :exclude="ownLink" @edit="editingID = blurb.id"/>
                    <div class="note-actions d-flex align-items-center">
                        <span v-if="isReason(blurb)" class="gf-tag reason">Reason</span>
                        <button type="button" class="pin-btn" :class="{ on: isPinned(blurb) }"
                                :title="isPinned(blurb) ? 'Unpin from Summary' : 'Pin to Summary'"
                                @click="togglePin(blurb)">
                            <svg width="13" height="13" viewBox="0 0 24 24" :fill="isPinned(blurb) ? 'currentColor' : 'none'"
                                 stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" v-html="PIN_ICON"></svg>
                            {{ isPinned(blurb) ? 'Pinned' : 'Pin' }}
                        </button>
                    </div>
                </div>
            </template>
            <span v-if="!shownBlurbs.length" class="gf-empty">{{ emptyText }}</span>
        </div>

        <!-- Blurbs written on descendant goals, todos and iterations -->
        <DescendantBlurbs v-if="filter == 'all' || filter == 'descendants'" header="From descendants" :descendants="descendantRefs"/>
    </div>
</template>

<script>
import BlurbComposer from '../../component/blurbs/BlurbComposer.vue';
import BlurbNote from '../../component/blurbs/BlurbNote.vue';
import DescendantBlurbs from '../../component/DescendantBlurbs.vue';
import { mappingKey } from '../../component/blurbs/blurbUtility';
import { sortAsc } from '../../../../../../utility';
import { BLURBTYPE, BLURB_MAPPING_TYPE } from '../../../../../model/constants';
import { PIN_ICON } from './GoalSummaryTab.vue';

export default {
    name: 'GoalBlurbsTab',
    components: { BlurbComposer, BlurbNote, DescendantBlurbs },
    props: {
        goal: Object
    },
    data: function() {
        return {
            PIN_ICON,
            BLURBTYPE,
            universalStore: undefined,
            goalStore: undefined,
            todoStore: undefined,
            stores: {},
            editingID: undefined,
            newType: BLURBTYPE.BLURB,
            filter: 'all',
            typeOptions: [{ id: BLURBTYPE.BLURB, text: 'Blurb' }, { id: BLURBTYPE.REASON, text: 'Reason' }],
        }
    },
    created: async function() {
        let [universalStore, goalStore, todoStore, metricStore, iterationStore, workoutStore, physicalStore] = await Promise.all([
            import(`@/store/universalStore`), import(`@/store/goalStore`), import(`@/store/todoStore`),
            import(`@/store/metricStore`), import(`@/store/iterationStore`), import(`@/store/workoutStore`),
            import(`@/store/physicalStore`)
        ]);
        this.universalStore = universalStore.useUniversalStore();
        this.goalStore = goalStore.useGoalStore();
        this.todoStore = todoStore.useTodoStore();
        this.stores = {
            goalStore: this.goalStore,
            todoStore: this.todoStore,
            metricStore: metricStore.useMetricStore(),
            iterationStore: iterationStore.useIterationStore(),
            workoutStore: workoutStore.useWorkoutStore(),
            physicalStore: physicalStore.usePhysicalStore(),
        };
    },
    computed: {
        // Every blurb here links to this goal, so that link isn't shown as a chip
        ownLink() {
            return { mappingType: BLURB_MAPPING_TYPE.GOAL, idEntity: this.goal.id };
        },
        pinnedIDs() {
            return this.goal.pinnedBlurbIDs || [];
        },
        /* The goal's blurbs (reasons included), pinned first */
        blurbs() {
            if (!this.universalStore) return [];
            let ids = (this.goal.blurbs || []).map(x => x.id);
            let loaded = this.universalStore.getBlurbsWithID(ids);
            let blurbs = (this.goal.blurbs || []).map(x => ({ ...x, ...(loaded.find(b => b.id == x.id) || {}), position: x.position }));
            blurbs = sortAsc(blurbs, "position");
            return [...blurbs.filter(x => this.isPinned(x)), ...blurbs.filter(x => !this.isPinned(x))];
        },
        shownBlurbs() {
            switch (this.filter) {
                case 'pinned': return this.blurbs.filter(x => this.isPinned(x));
                case 'reasons': return this.blurbs.filter(x => this.isReason(x));
                case 'blurbs': return this.blurbs.filter(x => !this.isReason(x));
                default: return this.blurbs;
            }
        },
        filterOptions() {
            return [
                { id: 'all', text: 'All', count: this.blurbs.length },
                { id: 'pinned', text: 'Pinned', count: this.blurbs.filter(x => this.isPinned(x)).length },
                { id: 'reasons', text: 'Reasons', count: this.blurbs.filter(x => this.isReason(x)).length },
                { id: 'blurbs', text: 'Blurbs', count: this.blurbs.filter(x => !this.isReason(x)).length },
                { id: 'descendants', text: 'From descendants', count: '' },
            ];
        },
        emptyText() {
            return (this.filter == 'pinned') ? 'Nothing pinned yet' : 'No blurbs yet';
        },
        /* Descendant goals/todos/iterations for "From descendants" - same refs the old goal form built */
        descendantRefs() {
            if (!this.goalStore || !this.todoStore) return [];
            let { goalIDs, todoIDs, iterationIDs } = this.goalStore.getDescendantIDs(this.goal.id);
            let refs = [];
            goalIDs.forEach(id => {
                let goal = this.goalStore.getItem(id);
                if (goal) refs.push({ itemType: 'goal', itemId: id, label: goal.text });
            });
            todoIDs.forEach(id => {
                let todo = this.todoStore.getItem(id);
                if (todo) refs.push({ itemType: 'todo', itemId: id, label: todo.text });
            });
            iterationIDs.forEach(id => refs.push({ itemType: 'iteration', itemId: id }));
            return refs;
        }
    },
    methods: {
        isPinned(blurb) {
            return this.pinnedIDs.includes(blurb.id);
        },
        isReason(blurb) {
            return blurb.idType == BLURBTYPE.REASON;
        },
        togglePin(blurb) {
            this.goalStore.setBlurbPinned(this.goal.id, blurb.id, !this.isPinned(blurb));
        },
        /* Same flow as BlurbNotes.saveBlurb: the goal endpoints save the blurb (keeping its goal-time-pair
         * mappings), then link changes go through the universal UpdateBlurb */
        async saveBlurb(idBlurb, { title, json, text, mappings, originalMappings }) {
            let currentKeys = mappings.map(mappingKey);
            let originalKeys = originalMappings.map(mappingKey);
            let toMappingProps = m => ({ mappingType: m.mappingType, idEntity: m.idEntity, position: null, idTimeframe: null, idMetric: null });
            let mappings_Added = mappings.filter(m => !originalKeys.includes(mappingKey(m))).map(toMappingProps);
            let mappings_Removed = originalMappings.filter(m => !currentKeys.includes(mappingKey(m))).map(toMappingProps);
            let originalIDsOfType = type => originalMappings.filter(m => m.mappingType == type).map(m => m.idEntity);

            let existing = idBlurb ? this.blurbs.find(x => x.id == idBlurb) : undefined;
            let blurb = {
                id: idBlurb,
                title,
                text,
                json: JSON.stringify(json),
                datetime: (!idBlurb) ? new Date() : undefined,
                // An edit keeps the blurb's type; a new one gets the type picked above the composer
                idType: existing?.idType ?? this.newType,
                goalTimePairIDs: originalIDsOfType(BLURB_MAPPING_TYPE.GOALTIMEPAIR),
                goalTimePairTodoIDs: originalIDsOfType(BLURB_MAPPING_TYPE.GOALTIMEPAIRTODO),
            };
            let saved = idBlurb ? await this.goalStore.updateBlurb(blurb) : await this.goalStore.addBlurb(this.goal.id, blurb);

            if (mappings_Added.length == 0 && mappings_Removed.length == 0) return;
            idBlurb = idBlurb || saved?.id;
            if (idBlurb) {
                await this.universalStore.updateBlurb(idBlurb, undefined, [], [], undefined, undefined, undefined,
                    mappings_Added, mappings_Removed, undefined);
            }
        }
    }
}
</script>

<style scoped>
.blurbs-tab {
    gap: 16px;
}

.composer {
    gap: 8px;
}

.type-toggle {
    align-self: flex-start;
    gap: 2px;
    padding: 2px;
    border-radius: 8px;
    background-color: #F1F5F9;
}

.type-toggle button {
    padding: 4px 10px;
    border: none;
    border-radius: 6px;
    background: transparent;
    font-size: 12px;
    font-weight: 500;
    color: var(--gf-mute);
}

.type-toggle button.active {
    background-color: white;
    color: var(--gf-ink);
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
}

.filters {
    gap: 6px;
}

.filter {
    padding: 5px 10px;
    border: 1px solid var(--gf-line);
    border-radius: 16px;
    background-color: white;
    font-size: 12px;
    font-weight: 500;
    color: var(--gf-slate);
}

.filter .n {
    margin-left: 4px;
    color: var(--gf-faint);
}

.filter.active {
    border-color: var(--gf-ink);
    background-color: var(--gf-ink);
    color: white;
}

.notes {
    gap: 10px;
}

.note-row {
    position: relative;
    border: 1px solid var(--gf-line);
    border-radius: 14px;
    background-color: white;
}

.note-row.pinned {
    border-color: #DDD6FE;
}

.note-row .note {
    padding-right: 140px;
}

.note-actions {
    position: absolute;
    top: 10px;
    right: 12px;
    gap: 6px;
}

.pin-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 8px;
    border: 1px solid var(--gf-line);
    border-radius: 6px;
    background-color: white;
    font-size: 11px;
    font-weight: 500;
    color: var(--gf-mute);
}

.pin-btn:hover {
    color: var(--gf-accent);
}

.pin-btn.on {
    border-color: transparent;
    background-color: var(--gf-accent-soft);
    color: var(--gf-accent);
}

@media (max-width: 575.98px) {
    .note-row .note {
        padding-right: 0;
        padding-top: 36px;
    }
}
</style>
