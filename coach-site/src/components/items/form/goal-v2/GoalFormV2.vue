<template>
    <!-- Figma: Goal Form — redesign -->
    <div v-if="goal" :id="`goal-form-${id}`" class="goal-form-v2 d-flex flex-column">
        <!-- Header -->
        <header class="gf-header d-flex align-items-start">
            <button type="button" class="gf-icon-btn back" aria-label="Close" title="Close" @click="close">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                     stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
            </button>
            <div class="title-column d-flex flex-column">
                <div class="title-row d-flex align-items-center">
                    <input class="title-input" type="text" placeholder="Title" spellcheck="true"
                           v-model.trim="text" @keyup.enter="$event.target.blur()" @blur="saveText"/>
                    <span class="goal-id">Goal {{ goal.id }}</span>
                </div>
                <!-- Active planning: clicking a chip opens the Planning tab with it selected -->
                <div v-if="planningChips.length" class="active-planning d-flex flex-wrap align-items-center">
                    <span class="label">Active planning</span>
                    <button v-for="chip in planningChips" :key="chip.key" type="button" class="planning-chip"
                            :class="[chip.type, { selected: isChipSelected(chip) }]" :title="`Open ${chip.title} in Planning`"
                            @click="openPlanning(chip)">
                        <svg v-if="chip.type == 'repeat'" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                             stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="chip-icon">
                            <path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>
                        </svg>
                        <svg v-else width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                             stroke-width="2" stroke-linecap="round" class="chip-icon"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                        <span>{{ chip.text }}</span>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                             stroke-linecap="round" class="chevron"><path d="m9 18 6-6-6-6"/></svg>
                    </button>
                </div>
            </div>
        </header>

        <!-- Media Editor replaces the tabs while open -->
        <MediaEditor v-if="editorLink" :link="editorLink" :goal="goal" :focus="editorFocus" @close="closeEditor"/>

        <div v-else class="gf-main d-flex flex-column">
            <nav class="gf-tabs d-flex" role="tablist">
                <button v-for="option in tabs" :key="option.id" type="button" role="tab" class="gf-tab"
                        :class="{ active: tab == option.id }" :aria-selected="tab == option.id" @click="tab = option.id">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                         stroke-linecap="round" stroke-linejoin="round" v-html="option.icon"></svg>
                    {{ option.text }}
                </button>
            </nav>
            <GoalSummaryTab v-if="tab == 'summary'" :goal="goal" @showBlurbs="tab = 'blurbs'"/>
            <GoalPlanningTab v-if="tab == 'planning'" :goal="goal" v-model:selectedSource="planningSource"/>
            <GoalBlurbsTab v-if="tab == 'blurbs'" :goal="goal"/>
            <GoalItemsTab v-if="tab == 'items'" :goal="goal"/>
            <GoalMediaTab v-if="tab == 'media'" :goal="goal" @openEditor="openEditor"/>
        </div>
    </div>
</template>

<script>
import GoalSummaryTab from './tabs/GoalSummaryTab.vue';
import GoalPlanningTab from './tabs/GoalPlanningTab.vue';
import GoalBlurbsTab from './tabs/GoalBlurbsTab.vue';
import GoalItemsTab from './tabs/GoalItemsTab.vue';
import GoalMediaTab from './media/GoalMediaTab.vue';
import MediaEditor from './media/MediaEditor.vue';
import { activeRepeats, activeTimePairs, repeatChipText, timePairChipText } from './goalFormUtility';

const TABS = [
    { id: 'summary', text: 'Summary', icon: '<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/>' },
    { id: 'planning', text: 'Planning', icon: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>' },
    { id: 'blurbs', text: 'Blurbs', icon: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8M16 17H8M10 9H8"/>' },
    { id: 'items', text: 'Items', icon: '<path d="M21 12h-8M21 6H8M21 18h-8M3 6v4c0 1.1.9 2 2 2h3M3 10v6c0 1.1.9 2 2 2h3"/>' },
    { id: 'media', text: 'Media', icon: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>' },
];

export default {
    name: "GoalFormV2",
    components: { GoalSummaryTab, GoalPlanningTab, GoalBlurbsTab, GoalItemsTab, GoalMediaTab, MediaEditor },
    props: {
        id: Number
    },
    data: function() {
        return {
            store: undefined,
            appStore: undefined,
            tabs: TABS,
            tab: 'summary',
            text: '',
            // The repeat / time pair selected in the Planning tab ({ type, id })
            planningSource: undefined,
            // The media link open in the Media Editor (opened from the Media tab)
            editorLink: undefined,
            // The mark / section the editor opens at ({ kind, id, play }), from a row in the Media tab
            editorFocus: undefined,
        }
    },
    created: async function() {
        let goalStore = await import(`@/store/goalStore`);
        this.store = goalStore.useGoalStore();
        let appStore = await import(`@/store/appStore`);
        this.appStore = appStore.useAppStore();
    },
    computed: {
        goal() {
            return this.store?.getItem(this.id);
        },
        planningChips() {
            let repeats = activeRepeats(this.goal).map(repeat => ({
                key: `repeat-${repeat.id}`, type: 'repeat', id: repeat.id, text: repeatChipText(repeat), title: 'repeat'
            }));
            let timePairs = activeTimePairs(this.goal).map(timePair => ({
                key: `timePair-${timePair.id}`, type: 'timePair', id: timePair.id, text: timePairChipText(timePair), title: 'time pair'
            }));
            return [...repeats, ...timePairs];
        }
    },
    methods: {
        saveText() {
            if (!this.text || this.text == this.goal.text) {
                this.text = this.goal.text;
                return;
            }
            this.store.saveGoal({ id: this.id, text: { value: this.text } });
        },
        openPlanning(chip) {
            this.planningSource = { type: chip.type, id: chip.id };
            this.editorLink = undefined;
            this.tab = 'planning';
        },
        openEditor(link, focus) {
            this.editorLink = link;
            this.editorFocus = focus;
        },
        closeEditor() {
            this.editorLink = undefined;
            this.editorFocus = undefined;
        },
        isChipSelected(chip) {
            return this.tab == 'planning' && this.planningSource?.type == chip.type && this.planningSource?.id == chip.id;
        },
        close() {
            this.appStore.selectPage('items');
        }
    },
    watch: {
        'goal.text': {
            immediate: true,
            handler(value) {
                if (value != undefined) this.text = value;
            }
        }
    }
}
</script>

<style scoped>
/* Tokens, inherited by the tabs and panels */
.goal-form-v2 {
    --gf-ink: #1E293B;
    --gf-slate: #475569;
    --gf-mute: #64748B;
    --gf-faint: #94A3B8;
    --gf-line: #E2E8F0;
    --gf-soft: #F8FAFC;
    --gf-bg: #F8FAFC;
    --gf-accent: #7C3AED;
    --gf-accent-soft: #F5F3FF;
    --gf-blue: #3B82F6;
    --gf-blue-soft: #EFF6FF;
    --gf-green: #10B981;
    --gf-amber: #F59E0B;
    --gf-red: #EF4444;
    --gf-pink: #EC4899;

    height: 100%;
    overflow: auto;
    padding: 24px 40px 40px 40px;
    gap: 20px;
    background-color: var(--gf-bg);
    color: var(--gf-ink);
    text-align: start;
}

.gf-header {
    gap: 24px;
}

.gf-icon-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 40px;
    height: 40px;
    border: 1px solid var(--gf-line);
    border-radius: 10px;
    background-color: white;
    color: var(--gf-ink);
}

.gf-icon-btn:hover {
    background-color: var(--gf-soft);
}

.title-column {
    gap: 8px;
    min-width: 0;
    flex-grow: 1;
}

.title-row {
    gap: 12px;
}

.title-input {
    min-width: 0;
    flex-grow: 1;
    max-width: 720px;
    padding: 0;
    border: none;
    outline: none;
    background: transparent;
    font-size: 24px;
    font-weight: 700;
    line-height: 32px;
    color: var(--gf-ink);
}

.title-input:focus {
    box-shadow: 0 2px 0 var(--gf-accent);
}

.goal-id {
    flex-shrink: 0;
    padding: 4px 8px;
    border: 1px solid var(--gf-line);
    border-radius: 6px;
    background-color: var(--gf-soft);
    font-size: 12px;
    font-weight: 500;
    color: var(--gf-mute);
}

.active-planning {
    gap: 6px;
}

.active-planning .label {
    margin-right: 2px;
    font-size: 12px;
    font-weight: 500;
    color: var(--gf-mute);
}

.planning-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    border: 1px solid var(--gf-line);
    border-radius: 6px;
    background-color: white;
    font-size: 12px;
    font-weight: 500;
    color: var(--gf-ink);
}

.planning-chip .chevron {
    color: var(--gf-mute);
}

.planning-chip.repeat .chip-icon {
    color: var(--gf-accent);
}

.planning-chip.timePair .chip-icon {
    color: var(--gf-blue);
}

.planning-chip:hover {
    border-color: var(--gf-faint);
}

.planning-chip.repeat.selected {
    border-color: var(--gf-accent);
    background-color: var(--gf-accent-soft);
}

.planning-chip.timePair.selected {
    border-color: var(--gf-blue);
    background-color: var(--gf-blue-soft);
}

.gf-main {
    gap: 20px;
    min-width: 0;
}

.gf-tabs {
    gap: 8px;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--gf-line);
    overflow-x: auto;
}

.gf-tab {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 10px 16px;
    border: none;
    border-radius: 10px;
    background: transparent;
    font-size: 14px;
    font-weight: 500;
    color: var(--gf-mute);
    white-space: nowrap;
}

.gf-tab:hover {
    color: var(--gf-ink);
}

.gf-tab.active {
    background-color: var(--gf-accent-soft);
    color: var(--gf-accent);
}

@media (max-width: 575.98px) {
    .goal-form-v2 {
        padding: 16px;
    }

    .gf-header {
        gap: 12px;
    }

    .title-input {
        font-size: 20px;
    }
}
</style>

<!-- Shared card look for the tabs and panels (scoped styles can't reach child components) -->
<style>
.goal-form-v2 .gf-card {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 20px 24px;
    border: 1px solid var(--gf-line);
    border-radius: 16px;
    background-color: white;
}

.goal-form-v2 .gf-card-head {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
}

.goal-form-v2 .gf-card-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    border-radius: 8px;
    background-color: var(--gf-soft);
    color: var(--gf-slate);
}

.goal-form-v2 .gf-card-title {
    font-size: 18px;
    font-weight: 600;
    color: var(--gf-ink);
}

.goal-form-v2 .gf-tag {
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
    padding: 2px 6px;
    border-radius: 4px;
    background-color: var(--gf-soft);
    font-size: 11px;
    font-weight: 500;
    color: var(--gf-mute);
}

.goal-form-v2 .gf-tag.reason {
    background-color: #FDF2F8;
    color: var(--gf-pink);
}

.goal-form-v2 .gf-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 10px;
    border: 1px solid var(--gf-line);
    border-radius: 8px;
    background-color: white;
    font-size: 12px;
    font-weight: 500;
    color: var(--gf-ink);
    white-space: nowrap;
}

.goal-form-v2 .gf-btn:hover:not(:disabled) {
    background-color: var(--gf-soft);
}

.goal-form-v2 .gf-btn:disabled {
    opacity: 0.5;
}

.goal-form-v2 .gf-btn.primary {
    border-color: var(--gf-accent);
    background-color: var(--gf-accent);
    color: white;
}

.goal-form-v2 .gf-btn.primary:hover:not(:disabled) {
    background-color: #6D28D9;
}

.goal-form-v2 .gf-btn.accent {
    color: var(--gf-accent);
}

.goal-form-v2 .gf-btn.dashed {
    border-style: dashed;
}

.goal-form-v2 .gf-ghost {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 4px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--gf-mute);
}

.goal-form-v2 .gf-ghost:hover {
    background-color: var(--gf-soft);
    color: var(--gf-ink);
}

.goal-form-v2 .gf-empty {
    font-size: 13px;
    color: var(--gf-faint);
}

.goal-form-v2 .gf-section-head {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    font-weight: 600;
    color: var(--gf-slate);
}

.goal-form-v2 .gf-count {
    font-size: 12px;
    font-weight: 500;
    color: var(--gf-faint);
}
</style>
