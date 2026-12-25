<template>
    <!-- Figma: Goal Form / Summary - the overview and pinned blurbs, with the goal's items beside them -->
    <div class="summary-tab d-flex">
    <div class="summary-main d-flex flex-column">
        <!-- Overview: the goal's idOverview blurb; Goal.description until the first edit -->
        <section class="gf-card overview">
            <div class="gf-card-head">
                <span class="gf-card-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8M16 17H8M10 9H8"/></svg>
                </span>
                <span class="gf-card-title">Overview</span>
                <span class="gf-tag">Blurb</span>
                <span class="flex-grow-1"></span>
                <button v-if="!isEditing" type="button" class="gf-ghost" title="Edit overview" @click="startEditing">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                </button>
            </div>
            <div v-if="isEditing" class="overview-editor d-flex flex-column" @keydown.capture="onEditorKeydown">
                <EditorJS ref="editor" class="editor" v-model="draft" placeholder="What is this goal, and what does done look like?"/>
                <div class="d-flex align-items-center justify-content-end gap-2">
                    <span v-if="error" class="error flex-grow-1">{{ error }}</span>
                    <button type="button" class="gf-btn" @click="isEditing = false">Cancel</button>
                    <button type="button" class="gf-btn primary" :disabled="isSaving" @click="saveOverview">Save</button>
                </div>
            </div>
            <template v-else>
                <BlurbContent v-if="overviewBlurb" class="overview-body" :blurb="overviewBlurb"/>
                <p v-else-if="goal.description" class="overview-body plain">{{ goal.description }}</p>
                <button v-else type="button" class="add-overview" @click="startEditing">Click to add an overview</button>
            </template>
        </section>

        <!-- Pinned blurbs -->
        <div class="pinned-head d-flex align-items-center">
            <span class="gf-section-head">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gf-accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" v-html="PIN_ICON"></svg>
                Pinned blurbs
                <span class="gf-count">{{ pinnedBlurbs.length || '' }}</span>
            </span>
            <span class="flex-grow-1"></span>
            <button type="button" class="gf-btn accent dashed" @click="$emit('showBlurbs')">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14M12 5v14"/></svg>
                Pin a blurb
            </button>
        </div>
        <div v-if="pinnedBlurbs.length" class="pinned-grid">
            <article v-for="blurb in pinnedBlurbs" :key="blurb.id" class="gf-card pinned">
                <div class="gf-card-head">
                    <span v-if="blurb.title" class="pinned-title">{{ blurb.title }}</span>
                    <span v-if="isReason(blurb)" class="gf-tag reason">Reason</span>
                    <span class="flex-grow-1"></span>
                    <button type="button" class="gf-ghost" title="Edit in Blurbs" @click="$emit('showBlurbs')">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                    </button>
                    <button type="button" class="gf-ghost unpin" title="Unpin from Summary" @click="unpin(blurb)">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="var(--gf-accent)" stroke="var(--gf-accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" v-html="PIN_ICON"></svg>
                    </button>
                </div>
                <BlurbContent class="pinned-body" :blurb="blurb"/>
            </article>
        </div>
        <span v-else class="gf-empty">Pin blurbs from the Blurbs tab to keep them here.</span>
    </div>

    <aside class="summary-items">
        <GoalItemsTab compact :goal="goal"/>
    </aside>
    </div>
</template>

<script>
import EditorJS from '../../../../controls/input/EditorJS.vue';
import BlurbContent from '../../../../controls/display/BlurbContent.vue';
import GoalItemsTab from './GoalItemsTab.vue';
import { extractPlainText, legacyTextToOutputData } from '../../../../../../utility/editorjsUtility';
import { BLURBTYPE } from '../../../../../model/constants';

export const PIN_ICON = '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>';

export default {
    name: 'GoalSummaryTab',
    components: { EditorJS, BlurbContent, GoalItemsTab },
    emits: ['showBlurbs'],
    props: {
        goal: Object
    },
    data: function() {
        return {
            PIN_ICON,
            goalStore: undefined,
            universalStore: undefined,
            isEditing: false,
            isSaving: false,
            draft: null,
            error: undefined,
        }
    },
    created: async function() {
        let [goalStore, universalStore] = await Promise.all([import(`@/store/goalStore`), import(`@/store/universalStore`)]);
        this.goalStore = goalStore.useGoalStore();
        this.universalStore = universalStore.useUniversalStore();
    },
    computed: {
        overviewBlurb() {
            if (!this.universalStore || !this.goal.idOverview) return undefined;
            return this.universalStore.getBlurbsWithID([this.goal.idOverview])[0];
        },
        pinnedBlurbs() {
            let ids = this.goal.pinnedBlurbIDs || [];
            if (!this.universalStore || !ids.length) return [];
            let loaded = this.universalStore.getBlurbsWithID(ids);
            return ids.map(id => loaded.find(x => x.id == id) || (this.goal.blurbs || []).find(x => x.id == id))
                .filter(Boolean);
        }
    },
    methods: {
        isReason(blurb) {
            return blurb.idType == BLURBTYPE.REASON;
        },
        startEditing() {
            let json = null;
            try { json = this.overviewBlurb?.json ? JSON.parse(this.overviewBlurb.json) : null; } catch (e) { /* fall back to text */ }
            this.draft = json ?? legacyTextToOutputData(this.overviewBlurb?.text ?? this.goal.description ?? '');
            this.error = undefined;
            this.isEditing = true;
            this.$nextTick(() => this.$refs.editor?.focus?.());
        },
        // ⌘↵ saves before Editor.js turns the Enter into a new block
        onEditorKeydown(event) {
            if (event.key == 'Enter' && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                event.stopPropagation();
                this.saveOverview();
            }
        },
        async saveOverview() {
            if (this.isSaving) return;
            this.isSaving = true;
            this.error = undefined;
            try {
                await this.$refs.editor?.editor?.isReady;
                let saved = await this.$refs.editor?.editor?.save();
                if (saved) this.draft = saved;
                let text = extractPlainText(this.draft).trim();
                if (!text) {
                    this.error = 'Write something before saving';
                    return;
                }
                let blurb = await this.goalStore.saveOverview(this.goal.id, { title: null, text, json: JSON.stringify(this.draft) });
                if (!blurb) throw new Error('No blurb returned');
                // The socket also sends it; adding it here shows the change right away
                this.universalStore.runUpdates({ blurbs: [blurb] });
                this.isEditing = false;
            } catch (e) {
                this.error = "Couldn't save the overview. Try again.";
                console.error(e);
            } finally {
                this.isSaving = false;
            }
        },
        unpin(blurb) {
            this.goalStore.setBlurbPinned(this.goal.id, blurb.id, false);
        }
    }
}
</script>

<style scoped>
.summary-tab {
    gap: 24px;
    align-items: flex-start;
}

.summary-main {
    flex: 1 1 auto;
    min-width: 0;
    gap: 20px;
}

.summary-items {
    flex: 0 0 400px;
    min-width: 0;
}

@media (max-width: 1100px) {
    .summary-tab {
        flex-direction: column;
        align-items: stretch;
    }

    .summary-items {
        flex-basis: auto;
    }
}

.overview-body {
    margin: 0;
    font-size: 14px;
    line-height: 1.6;
    color: var(--gf-mute);
}

.overview-body.plain {
    white-space: pre-wrap;
}

.add-overview {
    align-self: flex-start;
    padding: 0;
    border: none;
    background: none;
    font-size: 14px;
    color: var(--gf-faint);
}

.add-overview:hover {
    color: var(--gf-accent);
}

.overview-editor {
    gap: 12px;
}

.overview-editor .editor {
    min-height: 80px;
    padding: 8px 12px;
    border: 1px solid var(--gf-line);
    border-radius: 10px;
}

.error {
    font-size: 12px;
    color: var(--gf-red);
}

.pinned-head {
    margin-bottom: -6px;
}

.pinned-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 16px;
    align-items: start;
}

.gf-card.pinned {
    gap: 10px;
    border-color: #DDD6FE;
}

.pinned-title {
    font-size: 16px;
    font-weight: 600;
    color: var(--gf-ink);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.pinned-body {
    font-size: 14px;
    line-height: 1.5;
    color: var(--gf-mute);
}
</style>
