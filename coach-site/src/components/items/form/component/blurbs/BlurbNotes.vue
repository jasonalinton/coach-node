<template>
    <!-- Figma: TodoForm — Blurbs tab (v4 blurbs) -->
    <div class="blurb-notes d-flex flex-column">
        <!-- Figma: Blurbs rethink (v4) / Header; left out where a tab already names the section -->
        <div v-if="header" class="notes-header d-flex align-items-center">
            <span class="notes-title">{{ header }}</span>
            <span v-if="blurbs_Sorted.length" class="count">{{ blurbs_Sorted.length }}</span>
        </div>
        <BlurbComposer :stores="stores" :exclude="exclude" :placeholder="placeholder"
                       :save="values => saveBlurb(undefined, values)" />
        <div v-if="blurbs_Sorted.length" class="notes d-flex flex-column">
            <template v-for="blurb in blurbs_Sorted" :key="blurb.id">
                <BlurbComposer v-if="blurb.id == editingID" :blurb="blurb" :stores="stores" :exclude="exclude"
                               :save="values => saveBlurb(blurb.id, values)" @close="editingID = undefined" />
                <BlurbNote v-else :blurb="blurb" :stores="stores" :exclude="exclude" @edit="editingID = blurb.id" />
            </template>
        </div>
    </div>
</template>

<script>
import { sortAsc } from '../../../../../../utility';
import { BLURB_MAPPING_TYPE } from '../../../../../model/constants';
import { mappingKey } from './blurbUtility';
import BlurbComposer from './BlurbComposer.vue';
import BlurbNote from './BlurbNote.vue';

const T = BLURB_MAPPING_TYPE;

export default {
    name: 'BlurbNotes',
    components: { BlurbComposer, BlurbNote },
    props: {
        blurbs: { type: Array, default: () => [] },
        // The item whose form this is ({ mappingType, idEntity }); its own link isn't shown as a chip
        exclude: Object,
        placeholder: { type: String, default: 'Write a blurb…' },
        // Section title, e.g. "Blurbs"; omit when a tab already names the section
        header: String,
    },
    data: function () {
        return {
            universalStore: undefined,
            stores: {},
            editingID: undefined,
        }
    },
    created: async function () {
        let [universalStore, goalStore, todoStore, metricStore, iterationStore, workoutStore, physicalStore] = await Promise.all([
            import(`@/store/universalStore`), import(`@/store/goalStore`), import(`@/store/todoStore`),
            import(`@/store/metricStore`), import(`@/store/iterationStore`), import(`@/store/workoutStore`),
            import(`@/store/physicalStore`)
        ]);
        this.universalStore = universalStore.useUniversalStore();
        this.stores = {
            goalStore: goalStore.useGoalStore(),
            todoStore: todoStore.useTodoStore(),
            metricStore: metricStore.useMetricStore(),
            iterationStore: iterationStore.useIterationStore(),
            workoutStore: workoutStore.useWorkoutStore(),
            physicalStore: physicalStore.usePhysicalStore(),
        };
    },
    computed: {
        blurbs_Sorted() {
            if (!this.universalStore) return [];
            let blurbs = this.blurbs.map(x => this.universalStore.getBlurb(x.id)).filter(Boolean);
            return sortAsc([...blurbs], "position");
        },
    },
    methods: {
        /* Calls the parent's @addBlurb / @saveBlurb listener directly instead of using $emit, so the promise it
         * returns (resolving to the saved blurb) can be awaited before the blurb's mappings are saved */
        callParentListener(listenerName, blurb) {
            let listener = this.$attrs[listenerName];
            return Promise.resolve(typeof listener == 'function' ? listener(blurb) : undefined);
        },
        /* Saves a new blurb (idBlurb undefined) or an edited one, then its link changes through the
         * universal UpdateBlurb - same flow as BlurbFormControl's saveBlurb */
        async saveBlurb(idBlurb, { title, json, text, mappings, originalMappings }) {
            let currentKeys = mappings.map(mappingKey);
            let originalKeys = originalMappings.map(mappingKey);
            let toMappingProps = m => ({ mappingType: m.mappingType, idEntity: m.idEntity, position: null, idTimeframe: null, idMetric: null });
            let mappings_Added = mappings.filter(m => !originalKeys.includes(mappingKey(m))).map(toMappingProps);
            let mappings_Removed = originalMappings.filter(m => !currentKeys.includes(mappingKey(m))).map(toMappingProps);

            /* The goal endpoints get the blurb's original goal-time-pair IDs, which leaves those
             * mappings unchanged instead of syncing them; link changes go through UpdateBlurb below */
            let originalIDsOfType = type => originalMappings.filter(m => m.mappingType == type).map(m => m.idEntity);
            let blurb = {
                id: idBlurb,
                title,
                text,
                json: JSON.stringify(json),
                datetime: (!idBlurb) ? new Date() : undefined,
                goalTimePairIDs: originalIDsOfType(T.GOALTIMEPAIR),
                goalTimePairTodoIDs: originalIDsOfType(T.GOALTIMEPAIRTODO),
            };

            let savedBlurb = await this.callParentListener(idBlurb ? "onSaveBlurb" : "onAddBlurb", blurb);
            if (mappings_Added.length == 0 && mappings_Removed.length == 0) return;
            idBlurb = idBlurb || savedBlurb?.id;
            if (idBlurb) {
                await this.universalStore.updateBlurb(idBlurb, undefined, [], [], undefined, undefined, undefined,
                    mappings_Added, mappings_Removed, undefined);
            }
        },
    },
}
</script>

<style scoped>
.blurb-notes {
    gap: 12px;
    padding: 16px;
    border-radius: 14px;
    background-color: #F7F8FA;
}

.notes {
    gap: 8px;
}

.notes-header {
    gap: 8px;
}

.notes-title {
    font-size: 17px;
    font-weight: 600;
    line-height: 24px;
    color: #1A1C1E;
}

.count {
    padding: 1px 7px;
    border-radius: 999px;
    background-color: #E5E7EB;
    font-size: 12px;
    font-weight: 500;
    line-height: 16px;
    color: #6B7280;
}
</style>
