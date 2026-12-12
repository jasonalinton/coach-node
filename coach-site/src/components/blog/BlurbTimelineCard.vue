<template>
    <BlurbForm v-if="blurb && isEditing" :blurb="rawBlurb" @saved="onSaved" @cancel="onCancel"/>
    <div v-else-if="blurb" class="blurb-timeline-card" @dblclick="startEditing">
        <div class="universal-content">
            <div class="title-badges">
                <div class="badges-row">
                    <span v-if="mappingType" class="badge mapping-badge"
                          :style="{ backgroundColor: mappingTheme.bg, color: mappingTheme.text }">
                        {{ mappingType.text }}
                    </span>
                    <span v-for="typeBadge in typeBadges" :key="typeBadge.id" class="badge type-badge">
                        {{ typeBadge.text }}
                    </span>
                    <span v-if="thread.length" class="badge thread-badge">{{ thread.length + 1 }} entries</span>
                </div>
                <span class="date-time">{{ dateTimeDisplay }}</span>
                <span v-if="blurb.title" class="title" v-search-highlight="highlightTerms">{{ blurb.title }}</span>
            </div>
            <!-- Blurb thread: the root and every entry after it on one rail, each with its own time -->
            <div v-if="thread.length" class="thread" v-search-highlight="highlightTerms">
                <div v-for="(entry, index) in threadEntries" :key="entry.id" class="thread-entry"
                     :class="{ last: index == threadEntries.length - 1 }">
                    <div class="rail">
                        <span class="dot"></span>
                        <span class="line"></span>
                    </div>
                    <div class="segment">
                        <span class="segment-date-time" data-no-highlight>{{ entryDateTime(entry.datetime) }}</span>
                        <BlurbContent class="body-text" :blurb="entry"/>
                    </div>
                </div>
            </div>
            <BlurbContent v-else class="body-text" :blurb="blurb" v-search-highlight="highlightTerms"/>
        </div>
        <template v-if="mappingRows.length">
            <div class="divider"></div>
            <div class="mapping-content">
                <p class="mapping-heading" :style="{ color: mappingTheme.text }">Mapping Details</p>
                <div class="mapping-rows">
                    <div v-for="(row, index) in mappingRows" :key="index" class="mapping-row">
                        <img :src="row.icon" class="mapping-icon" alt="" />
                        <span class="mapping-label">{{ row.label }}</span>
                        <span class="mapping-value" :class="{ link: row.link }"
                              @click="openForm(row.link)"
                              @dblclick="onValueDblClick($event, row)">{{ row.value }}</span>
                    </div>
                </div>
            </div>
        </template>
    </div>
</template>

<script>
import moment from 'moment';
import { toShortDateTimeString } from '../../../utility/timeUtility';
import { BLURB_MAPPING_TYPE } from '../../model/constants';
import { toDateString } from '../../../utility';
import { metrics, blurbMappingTypes, blurbTypes, timeframes } from '../../model/types';
import iconActivity from '@/assets/icons/icon-activity.svg';
import iconClock from '@/assets/icons/icon-clock.svg';
import iconList from '@/assets/icons/icon-list.svg';
import iconTarget from '@/assets/icons/icon-target.svg';
import BlurbContent from '../controls/display/BlurbContent.vue';
import BlurbForm from './BlurbForm.vue';
import { vSearchHighlight } from '../../../utility/searchHighlight';

const MAPPING_THEMES = {
    [BLURB_MAPPING_TYPE.METRIC]: { bg: '#e0f2f1', text: '#00897b' },
    [BLURB_MAPPING_TYPE.GOAL]: { bg: '#e3f2fd', text: '#1e88e5' },
    [BLURB_MAPPING_TYPE.TODO]: { bg: '#fff8e1', text: '#d97706' },
};
const DEFAULT_MAPPING_THEME = { bg: '#f3f4f6', text: '#4b5563' };

const MAPPING_ICONS = {
    [BLURB_MAPPING_TYPE.METRIC]: iconActivity,
    [BLURB_MAPPING_TYPE.GOAL]: iconTarget,
    [BLURB_MAPPING_TYPE.FITNESSGOAL]: iconTarget,
    [BLURB_MAPPING_TYPE.GOALTIMEPAIR]: iconClock,
    [BLURB_MAPPING_TYPE.GOALTIMEPAIRTODO]: iconList,
    [BLURB_MAPPING_TYPE.TODO]: iconList,
    [BLURB_MAPPING_TYPE.TODOTIMEPAIR]: iconClock,
    [BLURB_MAPPING_TYPE.TODOREPEAT]: iconClock,
    [BLURB_MAPPING_TYPE.ITERATION]: iconClock,
    [BLURB_MAPPING_TYPE.BRIEFING]: iconClock,
};

export default {
    name: 'BlurbTimelineCard',
    components: { BlurbContent, BlurbForm },
    directives: { searchHighlight: vSearchHighlight },
    props: {
        idBlurb: Number,
        /* Words to highlight in the title and text (from the timeline's search) */
        highlightTerms: { type: Array, default: () => [] }
    },
    data: function () {
        return {
            universalStore: undefined,
            goalStore: undefined,
            todoStore: undefined,
            iterationStore: undefined,
            workoutStore: undefined,
            metricStore: undefined,
            physicalStore: undefined,
            appStore: undefined,
            isEditing: false,
        }
    },
    created: async function() {
        let appStore = await import(`@/store/appStore`);
        this.appStore = appStore.useAppStore();
        let universalStore = await import(`@/store/universalStore`);
        this.universalStore = universalStore.useUniversalStore();
        let goalStore = await import(`@/store/goalStore`);
        this.goalStore = goalStore.useGoalStore();
        let todoStore = await import(`@/store/todoStore`);
        this.todoStore = todoStore.useTodoStore();
        let iterationStore = await import(`@/store/iterationStore`);
        this.iterationStore = iterationStore.useIterationStore();
        let workoutStore = await import(`@/store/workoutStore`);
        this.workoutStore = workoutStore.useWorkoutStore();
        let metricStore = await import(`@/store/metricStore`);
        this.metricStore = metricStore.useMetricStore();
        let physicalStore = await import(`@/store/physicalStore`);
        this.physicalStore = physicalStore.usePhysicalStore();
    },
    computed: {
        blurb() {
            if (this.universalStore) {
                let blurb = this.universalStore.blurbs.find(x => x.id == this.idBlurb);
                if (blurb) {
                    return {
                        id: blurb.id,
                        idMappingType: blurb.idMappingType,
                        idMetric: blurb.idMetric,
                        datetime: blurb.datetime,
                        title: blurb.title,
                        text: blurb.text,
                        json: blurb.json,
                        metricIDs: blurb.metricIDs || [],
                        goalIDs: blurb.goalIDs || [],
                        todoIDs: blurb.todoIDs || [],
                        typeIDs: blurb.typeIDs || [],
                    };
                }
            }
            return undefined;
        },
        rawBlurb() {
            if (!this.universalStore) return undefined;
            return this.universalStore.blurbs.find(x => x.id == this.idBlurb);
        },
        mappingType() {
            if (!this.blurb) return undefined;
            return blurbMappingTypes.find(x => x.id == this.blurb.idMappingType);
        },
        mappingTheme() {
            if (this.mappingType && MAPPING_THEMES[this.mappingType.id]) {
                return MAPPING_THEMES[this.mappingType.id];
            }
            return DEFAULT_MAPPING_THEME;
        },
        typeBadges() {
            if (!this.blurb) return [];
            return this.blurb.typeIDs
                .map(typeID => blurbTypes.find(x => x.id == typeID.id))
                .filter(Boolean);
        },
        // The blurbs after this one in its thread (from the server), in order
        thread() {
            return this.rawBlurb?.thread || [];
        },
        threadEntries() {
            return this.rawBlurb ? [this.rawBlurb, ...this.thread] : [];
        },
        // A thread shows its span: first entry's date - last entry's date
        dateTimeDisplay() {
            if (!this.blurb) return '';
            if (!this.thread.length) return toShortDateTimeString(this.blurb.datetime);
            let first = moment(this.blurb.datetime);
            let last = moment(this.thread[this.thread.length - 1].datetime);
            if (first.isSame(last, 'day')) return first.format('MMM D, YYYY');
            return `${first.format(first.isSame(last, 'year') ? 'MMM D' : 'MMM D, YYYY')} \u2013 ${last.format('MMM D, YYYY')}`;
        },
        mappingRows() {
            let blurb = this.rawBlurb;
            if (!blurb) return [];

            const T = BLURB_MAPPING_TYPE;
            let rows = [];
            // links (optional) parallels values: { itemType, id } of the form to open on click
            let addRows = (idMappingType, values, links = []) => {
                let label = `${blurbMappingTypes.find(x => x.id == idMappingType)?.text || ''}:`;
                let icon = MAPPING_ICONS[idMappingType] || iconActivity;
                values.forEach((value, index) => rows.push({ idMappingType, icon, label, value, link: links[index] }));
            };
            let toLinks = (itemType, ids) => ids.map(id => ({ itemType, id }));
            let lookupIDs = (childIDs, lookup) => (childIDs || []).map(childID => lookup(childID.id) || `#${childID.id}`);

            addRows(T.METRIC, lookupIDs(blurb.metricIDs, id => this.getMetric(id)?.text));
            addRows(T.GOAL, lookupIDs(blurb.goalIDs, id => this.goalStore?.getItem(id)?.text),
                toLinks('goal', (blurb.goalIDs || []).map(x => x.id)));
            addRows(T.FITNESSGOAL, lookupIDs(blurb.fitnessGoalIDs, id => this.goalStore?.getItem(id)?.text),
                toLinks('goal', (blurb.fitnessGoalIDs || []).map(x => x.id)));
            addRows(T.GOALTIMEPAIR, (blurb.goalTimePairs || []).map(tp => this.timePairLabel(tp)));
            addRows(T.GOALTIMEPAIRTODO, (blurb.goalTimePairTodos || []).map(gtpt => this.todoStore?.getItem(gtpt.todoID)?.text || `#${gtpt.id}`),
                toLinks('todo', (blurb.goalTimePairTodos || []).map(x => x.todoID)));
            addRows(T.TODO, lookupIDs(blurb.todoIDs, id => this.todoStore?.getItem(id)?.text),
                toLinks('todo', (blurb.todoIDs || []).map(x => x.id)));
            addRows(T.TODOTIMEPAIR, lookupIDs(blurb.todoTimePairIDs, () => undefined));
            addRows(T.TODOREPEAT, lookupIDs(blurb.todoRepeatIDs, () => undefined));
            // Read-only lookup: BlogTimeline batch-fetches the iterations for every card in one request
            addRows(T.ITERATION, lookupIDs(blurb.iterationIDs, id => this.iterationStore?.getLoadedIterationsWithIDs([id])[0]?.text));
            addRows(T.FOODITEM, lookupIDs(blurb.foodItemIDs, id => this.physicalStore?.getFoodItem(id)?.name));
            addRows(T.MEAL, lookupIDs(blurb.mealIDs, () => undefined));
            addRows(T.WORKOUT, lookupIDs(blurb.workoutIDs, id => this.workoutStore?.getWorkout(id)?.name));
            addRows(T.EXERCISE, lookupIDs(blurb.exerciseIDs, id => this.workoutStore?.getExercise(id)?.name));
            addRows(T.LOGENTRY, lookupIDs(blurb.logEntryIDs, id => this.metricStore?.getLogItem(id)?.name));
            addRows(T.BRIEFING, (blurb.positions || [])
                .filter(position => position.parentType == 'Timeframe')
                .map(position => {
                    let timeframe = timeframes.find(t => t.id == position.parentID);
                    // Metric is optional on briefing blurbs
                    let metric = position.idMetric ? this.getMetric(position.idMetric) : null;
                    return [timeframe?.text, metric?.text].filter(Boolean).join(' / ');
                }));

            // Keep the blurb's primary mapping type first
            return rows.sort((a, b) => (b.idMappingType == blurb.idMappingType) - (a.idMappingType == blurb.idMappingType));
        }
    },
    methods: {
        entryDateTime(datetime) {
            return moment(datetime).format('MMM D \u00b7 h:mm A');
        },
        timePairLabel(timePair) {
            if (!timePair) return '';
            let start = timePair.startAt || timePair.startTime;
            let end = timePair.endAt || timePair.endTime;
            let startText = start ? toDateString(start.dateTime || start) : '?';
            let endText = end ? toDateString(end.dateTime || end) : '?';
            return `${startText} - ${endText}`;
        },
        getMetric(idMetric) {
            return metrics.find(x => x.id == idMetric);
        },
        onValueDblClick(event, row) {
            // Linked values open their form on click, so double-clicking one shouldn't also start editing the card
            if (row.link) event.stopPropagation();
        },
        openForm(link) {
            if (!link) return;
            if (link.itemType == 'goal') {
                this.appStore.selectGoalForm(link.id);
            } else if (link.itemType == 'todo') {
                this.appStore.selectTodoForm(link.id);
            }
        },
        startEditing() {
            this.isEditing = true;
        },
        onSaved() {
            this.isEditing = false;
        },
        onCancel() {
            this.isEditing = false;
        }
    },
}
</script>

<style scoped>
.blurb-timeline-card {
    background-color: white;
    border-radius: 12px;
    box-shadow: 0px 8px 12px rgba(0, 0, 0, 0.03);
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 18px;
    width: 100%;
    max-width: 720px;
    text-align: start;
    margin: auto;
    cursor: pointer;
}

.universal-content {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
}

.title-badges {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
}

.badges-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}

.badge {
    padding: 4px 8px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: bold;
    text-transform: uppercase;
    white-space: nowrap;
}

.type-badge {
    background-color: #f3f4f6;
    color: #4b5563;
}

.thread-badge {
    background-color: #e0f2f1;
    color: #00897b;
}

.thread {
    display: flex;
    flex-direction: column;
    width: 100%;
}

.thread-entry {
    display: flex;
    gap: 12px;
}

.rail {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding-top: 5px;
}

.dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background-color: #9ca3af;
    flex-shrink: 0;
}

.line {
    flex: 1;
    width: 2px;
    background-color: #e5e7eb;
}

.thread-entry.last .dot {
    background-color: #00897b;
}

.thread-entry.last .line {
    display: none;
}

.segment {
    display: flex;
    flex-direction: column;
    gap: 2px;
    flex: 1;
    min-width: 0;
    padding-bottom: 24px;
}

.thread-entry.last .segment {
    padding-bottom: 0;
}

.segment-date-time {
    font-size: 12px;
    font-weight: 500;
    color: #9ca3af;
}

.date-time {
    font-size: 14px;
    font-weight: 500;
    color: #9ca3af;
}

.title {
    font-size: 22px;
    font-weight: bold;
    line-height: 1.2;
    color: #1a1c1e;
}

.body-text {
    margin: 0;
    font-size: 14px;
    line-height: 1.6;
    color: #575859;
    white-space: pre-wrap;
}

.divider {
    height: 1px;
    width: 100%;
    background-color: #e5e7eb;
}

.mapping-content {
    display: flex;
    flex-direction: column;
    gap: 16px;
    width: 100%;
}

.mapping-heading {
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    text-transform: uppercase;
}

.mapping-rows {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
}

.mapping-row {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
}

.mapping-icon {
    width: 14px;
    height: 14px;
    flex-shrink: 0;
}

.mapping-label {
    font-size: 14px;
    font-weight: 500;
    color: #6b7280;
    white-space: nowrap;
}

.mapping-value {
    flex: 1;
    font-size: 14px;
    font-weight: 600;
    color: #1a1c1e;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.mapping-value.link {
    flex: 0 1 auto;
    user-select: none;
}

.mapping-value.link:hover {
    text-decoration: underline;
}
</style>
