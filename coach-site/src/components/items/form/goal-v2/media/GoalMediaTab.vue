<template>
    <!-- Figma: Goal Form / Media (initial load — goal + descendants) -->
    <div class="media-tab d-flex">
        <div class="library d-flex flex-column">
            <div class="media-head d-flex align-items-center">
                <span class="panel-title">Photos &amp; Videos</span>
                <span class="gf-tag">{{ links.length }}</span>
                <span v-if="scopeText" class="scope">{{ scopeText }}</span>
                <span class="flex-grow-1"></span>
                <button type="button" class="gf-btn" @click="showPicker = true">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/></svg>
                    Upload
                </button>
                <button type="button" class="gf-btn" :disabled="!canEdit" :title="canEdit ? 'Mark, section and clip this video' : 'Pick an uploaded video to edit'"
                        @click="$emit('openEditor', selected)">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>
                    Open editor
                </button>
            </div>

            <!-- Grid: the goal's media and its descendants'. The selected video plays in its tile -->
            <span v-if="isLoading && !links.length" class="gf-empty empty-grid">Loading photos and videos…</span>
            <div v-else-if="links.length" class="media-grid">
                <div v-for="link in links" :key="link.media.id" class="tile" role="button" tabindex="0"
                     :class="{ selected: isSelected(link), playing: isSelected(link) && isPlaying }" :title="mediaTitle(link.media)"
                     @click="onTileClick(link)" @keydown.enter="onTileClick(link)">
                    <video v-if="isSelected(link) && isInlineVideo" ref="video" class="tile-video" preload="metadata" playsinline
                           :poster="link.media.posterUrl" :src="link.media.url"
                           @loadedmetadata="onLoaded" @timeupdate="onTimeUpdate" @play="isPlaying = true" @pause="isPlaying = false"
                           @ended="isPlaying = false"></video>
                    <img v-else-if="posterOf(link.media)" :src="posterOf(link.media)" alt="" class="tile-img"/>
                    <span class="source">{{ link.sourceText }}</span>
                    <span class="badge">
                        <svg v-if="link.media.kind == 'video'" width="10" height="10" viewBox="0 0 24 24" fill="white"><polygon points="6 3 20 12 6 21 6 3"/></svg>
                        <svg v-else width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                    </span>
                    <span class="caption d-flex flex-column">
                        <span class="caption-title">{{ mediaTitle(link.media) }}</span>
                        <span class="caption-sub">{{ subtitleOf(link.media) }}</span>
                    </span>
                    <span v-if="isOwnLink(link)" class="remove" role="button" title="Remove from this goal" @click.stop="detach(link)">✕</span>
                </div>
            </div>
            <span v-else class="gf-empty empty-grid">No photos or videos on this goal or anything under it yet.</span>

            <!-- Player for the selected video -->
            <div v-if="isVideo" class="player gf-card">
                <div v-if="!isInlineVideo" class="player-note d-flex align-items-center">
                    <span class="flex-grow-1">{{ selected.media.status == 'ready' ? "This video plays in its own viewer." : "This video is still processing." }}</span>
                    <button v-if="selected.media.status == 'ready'" type="button" class="gf-btn" @click="isViewing = true">Open video</button>
                </div>
                <template v-else>
                    <!-- Sections lane, mark pins and playhead. Click or drag to seek -->
                    <div ref="track" class="track" @pointerdown="onTrackDown">
                        <span class="lane"></span>
                        <span v-for="section in detail?.sections || []" :key="section.id" class="lane-section"
                              :class="{ dim: loop && loop.id != section.id }" :style="sectionStyle(section)" :title="section.label"></span>
                        <span v-if="pendingIn != null" class="in-marker" :style="{ left: pct(pendingIn) }" title="In"></span>
                        <button v-for="mark in pinMarks" :key="mark.id" type="button" class="pin" :style="{ left: pct(mark.positionMs), '--pin': markColor(detail, mark) }"
                                :title="`${mark.label} · ${formatMs(mark.positionMs)}`" @pointerdown.stop @click.stop="seekTo(mark.positionMs)"></button>
                        <span class="playhead" :style="{ left: pct(nowMs) }"></span>
                    </div>
                    <div class="times d-flex">
                        <span>{{ formatMs(nowMs) }}</span>
                        <span class="flex-grow-1"></span>
                        <span>{{ formatMs(durationMs) }}</span>
                    </div>
                    <div class="controls d-flex align-items-center">
                        <div class="control-group d-flex align-items-center">
                            <button type="button" class="gf-ghost" :title="isMuted ? 'Unmute' : 'Mute'" @click="toggleMute">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path v-if="!isMuted" d="M16 9a5 5 0 0 1 0 6"/><path v-else d="m22 9-6 6M16 9l6 6"/></svg>
                            </button>
                            <button type="button" class="rate" title="Playback speed" @click="cycleRate">{{ rate }}×</button>
                            <span v-if="currentSection" class="current-section" :style="{ '--ink': sectionColor(currentSection.colorIndex)[0], '--soft': sectionColor(currentSection.colorIndex)[1] }">
                                <i></i>{{ loop && loop.id == currentSection.id ? 'Looping ' : '' }}{{ currentSection.label }}
                            </span>
                        </div>
                        <div class="control-group transport d-flex align-items-center">
                            <button type="button" class="gf-ghost" title="Back 10 seconds" @click="skip(-10000)">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
                            </button>
                            <button type="button" class="play" :aria-label="isPlaying ? 'Pause' : 'Play'" @click="togglePlay">
                                <svg v-if="!isPlaying" width="20" height="20" viewBox="0 0 24 24" fill="white"><polygon points="7 4 20 12 7 20 7 4"/></svg>
                                <svg v-else width="20" height="20" viewBox="0 0 24 24" fill="white"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>
                            </button>
                            <button type="button" class="gf-ghost" title="Forward 10 seconds" @click="skip(10000)">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>
                            </button>
                        </div>
                        <div class="control-group actions d-flex align-items-center">
                            <button type="button" class="gf-btn" title="Mark the playhead (M)" @click="addMark">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>
                                Mark <kbd>M</kbd>
                            </button>
                            <button type="button" class="gf-btn" :class="{ active: pendingIn != null }" title="Set the start of a section (I)" @click="setIn">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4H6v16h4"/></svg>
                                In <kbd>I</kbd>
                            </button>
                            <button type="button" class="gf-btn" title="Set the end and make the section (O)" @click="setOut">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h4v16h-4"/></svg>
                                Out <kbd>O</kbd>
                            </button>
                            <button type="button" class="gf-btn icon" :class="{ active: !!loop }" :title="loop ? 'Stop looping (L)' : 'Loop this section (L)'" @click="toggleLoop()">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>
                            </button>
                        </div>
                    </div>
                    <span v-if="status" class="status">{{ status }}</span>
                </template>
            </div>
        </div>

        <!-- Marks | Sections | Clips for the goal's videos and its descendants', grouped by video -->
        <aside class="annotations d-flex flex-column">
            <div class="kind-tabs d-flex">
                <button v-for="option in KIND_TABS" :key="option.id" type="button" :class="{ active: kind == option.id }" @click="kind = option.id">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" v-html="option.icon"></svg>
                    {{ option.text }} <span class="n">{{ counts[option.id] }}</span>
                </button>
            </div>

            <div class="list-card d-flex flex-column">
                <!-- The same height on every tab, so the list never moves when the tab changes -->
                <div class="list-head d-flex align-items-center">
                    <span class="first-col d-flex align-items-center">
                        <span>{{ KIND_TABS.find(x => x.id == kind).column }}</span>
                        <select v-if="sources.length > 1" v-model="sourceKey" class="item-filter" aria-label="Show items from">
                            <option value="">All items</option>
                            <option v-for="source in sources" :key="source.key" :value="source.key">{{ source.text }}</option>
                        </select>
                    </span>
                    <span class="col time">{{ kind == 'mark' ? 'Time' : kind == 'section' ? 'Range' : 'Playback' }}</span>
                    <span v-if="kind == 'mark'" class="col tags">Tags</span>
                    <span class="col end" :class="`for-${kind}`">
                        <button v-if="kind == 'mark'" type="button" class="edges-toggle" :class="{ on: showEdges }"
                                :title="showEdges ? 'Hide section edges' : 'Show section edges'" :aria-pressed="showEdges" @click="showEdges = !showEdges">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5H5v14h3M16 5h3v14h-3"/><path d="M10 12h4" stroke-dasharray="1 3"/></svg>
                        </button>
                    </span>
                </div>

                <template v-for="group in groups" :key="group.link.media.id">
                    <button type="button" class="group-head d-flex align-items-center" :class="{ playing: isSelected(group.link) }"
                            @click="toggleGroup(group.link)">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
                             class="chevron" :class="{ collapsed: collapsed[group.link.media.id] }"><path d="m6 9 6 6 6-6"/></svg>
                        <span class="thumb">
                            <img v-if="posterOf(group.link.media)" :src="posterOf(group.link.media)" alt=""/>
                        </span>
                        <span class="d-flex flex-column group-text">
                            <span class="group-title">{{ mediaTitle(group.link.media) }}</span>
                            <span class="group-source">{{ group.link.sourceText }}</span>
                        </span>
                        <span class="flex-grow-1"></span>
                        <span class="count">{{ group.rows.length }}</span>
                    </button>
                    <template v-if="!collapsed[group.link.media.id]">
                        <!-- Marks -->
                        <template v-if="kind == 'mark'">
                            <div v-for="mark in group.rows" :key="mark.id" class="ann-row d-flex align-items-center" role="button" tabindex="0"
                                 :class="{ selected: isRowSelected('mark', mark.id), edge: isEdgeMark(group.detail, mark) }"
                                 @click="openMark(group.link, mark)" @keydown.enter="openMark(group.link, mark)">
                                <span class="row-main d-flex align-items-center">
                                    <svg v-if="!isEdgeMark(group.detail, mark)" width="14" height="14" viewBox="0 0 24 24" :fill="markColor(group.detail, mark)"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>
                                    <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" :stroke="markColor(group.detail, mark)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path :d="isSectionEnd(group.detail, mark) ? 'M14 4h4v16h-4' : 'M10 4H6v16h4'"/></svg>
                                    <span class="d-flex flex-column row-text">
                                        <span class="row-title d-flex align-items-center">
                                            {{ mark.label }}
                                            <svg v-if="mark.isFlagged" width="12" height="12" viewBox="0 0 24 24" fill="var(--gf-red)" stroke="var(--gf-red)" stroke-width="2" stroke-linejoin="round" aria-label="Flagged"><path d="M4 22V4a1 1 0 0 1 1-1h12l-2 5 2 5H6"/></svg>
                                        </span>
                                        <span v-if="notesText(mark.notesHtml) || isEdgeMark(group.detail, mark)" class="row-sub">
                                            {{ notesText(mark.notesHtml) || (isSectionEnd(group.detail, mark) ? 'End of a section' : 'Start of a section') }}
                                        </span>
                                    </span>
                                </span>
                                <span class="col time">{{ formatMs(mark.positionMs) }}</span>
                                <span class="col tags d-flex">
                                    <span v-for="tag in mark.tags.slice(0, 2)" :key="tag.id" class="tag">{{ tag.text }}</span>
                                </span>
                                <span class="col end actions for-mark d-flex">
                                    <button type="button" class="mini" title="Play from this mark" @click.stop="openMark(group.link, mark, true)">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="var(--gf-accent)"><polygon points="6 3 20 12 6 21 6 3"/></svg>
                                    </button>
                                </span>
                            </div>
                        </template>
                        <!-- Sections -->
                        <template v-else-if="kind == 'section'">
                            <div v-for="section in group.rows" :key="section.id" class="ann-row d-flex align-items-center" role="button" tabindex="0"
                                 :class="{ selected: isRowSelected('section', section.id) }"
                                 @click="openSection(group.link, section)" @keydown.enter="openSection(group.link, section)">
                                <span class="row-main d-flex align-items-center">
                                    <span class="swatch" :style="{ backgroundColor: sectionColor(section.colorIndex)[0] }"></span>
                                    <span class="d-flex flex-column row-text">
                                        <span class="row-title">{{ section.label }}</span>
                                        <span class="row-sub d-flex align-items-center">
                                            {{ marksText(group.detail, section) }}
                                            <span v-for="tag in section.tags.slice(0, 2)" :key="tag.id" class="tag">{{ tag.text }}</span>
                                        </span>
                                    </span>
                                </span>
                                <span class="col time d-flex flex-column">
                                    <span>{{ rangeText(group.detail, section) }}</span>
                                    <span class="row-sub">{{ formatMs(sectionLength(group.detail, section)) }}</span>
                                </span>
                                <span class="col end actions for-section d-flex">
                                    <button type="button" class="mini" title="Play from the start of this section" @click.stop="openSection(group.link, section, true)">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="var(--gf-accent)"><polygon points="6 3 20 12 6 21 6 3"/></svg>
                                    </button>
                                    <button type="button" class="mini" :class="{ on: isLooping(group.link, section) }"
                                            :title="isLooping(group.link, section) ? 'Stop looping' : 'Loop this section'" @click.stop="toggleLoop(group.link, section)">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>
                                    </button>
                                    <button type="button" class="mini" title="Make a practice clip" @click.stop="makeClip(group.link, section)">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/></svg>
                                    </button>
                                </span>
                            </div>
                        </template>
                        <!-- Clips -->
                        <template v-else>
                            <button v-for="clip in group.rows" :key="clip.id" type="button" class="ann-row d-flex align-items-center"
                                    :class="{ selected: isRowSelected('clip', clip.id) }" @click="playClip(group.link, clip)">
                                <span class="row-main d-flex align-items-center">
                                    <span class="clip-icon">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1E88E5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/></svg>
                                    </span>
                                    <span class="d-flex flex-column row-text">
                                        <span class="row-title">{{ clip.label }}</span>
                                        <span class="row-sub">{{ formatMs(clip.startMs) }} – {{ formatMs(clip.endMs) }} · {{ formatMs(clip.endMs - clip.startMs) }}</span>
                                        <span v-if="clipChips(clip).length" class="d-flex chips">
                                            <span v-for="chip in clipChips(clip)" :key="chip.text" class="chip" :class="chip.tone">{{ chip.text }}</span>
                                        </span>
                                    </span>
                                </span>
                                <span class="col time d-flex flex-column">
                                    <span>{{ speedText(clip.speed) }}</span>
                                    <span class="row-sub">{{ clipLoopText(clip) }}</span>
                                </span>
                                <span class="col end play-icon">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="var(--gf-accent)"><polygon points="6 3 20 12 6 21 6 3"/></svg>
                                </span>
                            </button>
                        </template>
                    </template>
                </template>

                <span v-if="!groups.length" class="gf-empty list-empty">{{ emptyText }}</span>
            </div>
        </aside>

        <MediaPicker v-if="showPicker" header="Add photo or video" @picked="onPicked" @cancel="showPicker = false"/>
        <MediaViewer v-if="isViewing && selected" :media="selected.media" :showRemove="isOwnLink(selected)" @close="isViewing = false"
                     @remove="detach(selected); isViewing = false" @saveCopy="onSaveCopy(selected)"/>
    </div>
</template>

<script>
import { useMediaStore } from '@/store/mediaStore';
import { useVideoStore } from '@/store/videoStore';
import MediaPicker from '../../component/media/MediaPicker.vue';
import MediaViewer from '../../component/media/MediaViewer.vue';
import { isDirectFile, isEditableVideo, mediaTitle } from '../goalFormUtility';
import {
    sectionColor, sectionRange, sectionAt, markColor, isEdgeMark, marksInSection,
    formatMs, notesText, clipLoopText, speedText, MIN_SECTION_MS,
} from '../../../../../../utility/videoUtility';

export const KIND_TABS = [
    { id: 'mark', text: 'Marks', column: 'Mark', icon: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>' },
    { id: 'section', text: 'Sections', column: 'Section', icon: '<path d="M8 5H5v14h3M16 5h3v14h-3"/><path d="M9 12h6"/>' },
    { id: 'clip', text: 'Clips', column: 'Clip', icon: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>' },
];
const RATES = [1, 1.25, 1.5, 2, 0.5, 0.75];

export default {
    name: 'GoalMediaTab',
    components: { MediaPicker, MediaViewer },
    emits: ['openEditor'],
    props: {
        goal: Object
    },
    data: function() {
        return {
            KIND_TABS,
            mediaStore: undefined,
            videoStore: undefined,
            goalStore: undefined,
            todoStore: undefined,
            iterationStore: undefined,
            // Goal media links ({ id, itemType, itemId, media, sourceText }), one per media asset
            links: [],
            descendantCount: { goals: 0, todos: 0 },
            isLoading: false,
            selectedID: undefined,
            showPicker: false,
            isViewing: false,
            kind: 'mark',
            sourceKey: '',
            showEdges: false,
            collapsed: {},
            selectedRow: undefined,
            // Player
            isPlaying: false,
            isMuted: false,
            rate: 1,
            nowMs: 0,
            loadedMs: 0,
            pendingIn: undefined,
            // { idMediaAsset, id } of the section being looped
            loop: undefined,
            // { clip, idMediaAsset, loopsDone } while a clip plays
            clipPlayback: undefined,
            clipTimer: undefined,
            status: '',
            statusTimer: undefined,
            scrubbing: false,
        }
    },
    created: async function() {
        this.mediaStore = useMediaStore();
        this.videoStore = useVideoStore();
        let [goalStore, todoStore, iterationStore] = await Promise.all([
            import(`@/store/goalStore`), import(`@/store/todoStore`), import(`@/store/iterationStore`)
        ]);
        this.goalStore = goalStore.useGoalStore();
        this.todoStore = todoStore.useTodoStore();
        this.iterationStore = iterationStore.useIterationStore();
        this.load();
        window.addEventListener('keydown', this.onKeydown);
    },
    beforeUnmount() {
        window.removeEventListener('keydown', this.onKeydown);
        this.endScrub();
        clearTimeout(this.clipTimer);
        clearTimeout(this.statusTimer);
    },
    computed: {
        // Kept fresh from the store, so a video that finishes processing becomes playable
        selected() {
            let link = this.links.find(x => x.media.id == this.selectedID);
            if (!link) return undefined;
            return { ...link, media: this.mediaStore.getMedia(link.media.id) || link.media };
        },
        isVideo() {
            return this.selected?.media.kind == 'video';
        },
        isInlineVideo() {
            let media = this.selected?.media;
            return media?.kind == 'video' && media.status == 'ready' && !media.embedUrl && isDirectFile(media) && !!media.url;
        },
        canEdit() {
            return isEditableVideo(this.selected?.media);
        },
        detail() {
            return this.selected ? this.videoStore?.getDetail(this.selected.media.id) : undefined;
        },
        durationMs() {
            return this.loadedMs || this.detail?.video.durationMs || Math.round((Number(this.selected?.media.durationSeconds) || 0) * 1000);
        },
        pinMarks() {
            return (this.detail?.marks || []).filter(m => !isEdgeMark(this.detail, m));
        },
        currentSection() {
            return this.detail ? sectionAt(this.detail, this.nowMs) : undefined;
        },
        loopRange() {
            if (!this.loop || !this.selected || this.loop.idMediaAsset != this.selected.media.id || !this.detail) return undefined;
            let section = this.detail.sections.find(s => s.id == this.loop.id);
            return section ? sectionRange(this.detail, section) : undefined;
        },
        scopeText() {
            let parts = ['This goal'];
            let { goals, todos } = this.descendantCount;
            if (goals) parts.push(`${goals} ${goals == 1 ? 'goal' : 'goals'}`);
            if (todos) parts.push(`${todos} ${todos == 1 ? 'todo' : 'todos'}`);
            return parts.length > 1 ? parts.join(' · ') : '';
        },
        videoLinks() {
            return this.links.filter(link => link.media.kind == 'video');
        },
        // The items the goal's videos come from, for the filter
        sources() {
            let seen = new Map();
            this.videoLinks.forEach(link => {
                let key = `${link.itemType}-${link.itemId}`;
                if (!seen.has(key)) seen.set(key, { key, text: link.sourceText });
            });
            return [...seen.values()];
        },
        filteredVideoLinks() {
            if (!this.sourceKey) return this.videoLinks;
            return this.videoLinks.filter(link => `${link.itemType}-${link.itemId}` == this.sourceKey);
        },
        groups() {
            if (!this.videoStore) return [];
            return this.filteredVideoLinks.map(link => {
                let detail = this.videoStore.getDetail(link.media.id);
                return { link, detail, rows: detail ? this.rowsOf(detail, this.kind) : [] };
            }).filter(group => group.rows.length);
        },
        counts() {
            let counts = { mark: 0, section: 0, clip: 0 };
            if (!this.videoStore) return counts;
            this.filteredVideoLinks.forEach(link => {
                let detail = this.videoStore.getDetail(link.media.id);
                if (!detail) return;
                KIND_TABS.forEach(tab => counts[tab.id] += this.rowsOf(detail, tab.id).length);
            });
            return counts;
        },
        emptyText() {
            if (!this.videoLinks.length) return 'No videos yet.';
            if (this.kind == 'mark') return 'No marks yet. Press M while a video plays.';
            if (this.kind == 'section') return 'No sections yet. Set In (I) and Out (O) while a video plays.';
            return 'No clips yet. Make one from a section.';
        }
    },
    methods: {
        mediaTitle, formatMs, notesText, clipLoopText, speedText, sectionColor, markColor, isEdgeMark,

        /* Loading: the goal's media, its descendant goals', todos' and iterations', then their videos' marks */
        async load() {
            if (!this.goal) return;
            this.isLoading = true;
            let { goalIDs, todoIDs, iterationIDs } = this.goalStore.getDescendantIDs(this.goal.id);
            this.descendantCount = { goals: goalIDs.length, todos: todoIDs.length };
            let found = await this.mediaStore.getForItems({ goalIds: [this.goal.id, ...goalIDs], todoIds: todoIDs, iterationIds: iterationIDs });
            // One tile per asset: the goal's own link wins, then the order they came in
            let order = { goal: 0, todo: 1, iteration: 2 };
            found.sort((a, b) => (this.isOwnLink(b) - this.isOwnLink(a)) || (order[a.itemType] - order[b.itemType]));
            let byMedia = new Map();
            found.forEach(link => { if (!byMedia.has(link.media.id)) byMedia.set(link.media.id, { ...link, sourceText: this.sourceTextOf(link) }); });
            this.links = [...byMedia.values()];
            this.isLoading = false;
            if (!this.links.some(x => x.media.id == this.selectedID)) {
                let first = this.links.find(x => x.media.kind == 'video') || this.links[0];
                this.selectedID = first?.media.id;
            }
            await this.videoStore.loadForMedia(this.videoLinks.map(x => x.media.id));
        },
        sourceTextOf(link) {
            if (link.itemType == 'goal') {
                if (link.itemId == this.goal.id) return 'This goal';
                let goal = this.goalStore.getItem(link.itemId);
                let isChild = (this.goal.childIDs || []).includes(link.itemId);
                return `${isChild ? 'Child goal' : 'Goal'}${goal ? ` · ${goal.text}` : ''}`;
            }
            if (link.itemType == 'todo') {
                let todo = this.todoStore.getItem(link.itemId);
                return `Todo${todo ? ` · ${todo.text}` : ''}`;
            }
            let iteration = this.iterationStore.getIteration(link.itemId);
            let todo = iteration ? this.todoStore.getItem(iteration.todoID ?? iteration.idTodo) : undefined;
            return `Iteration${todo ? ` · ${todo.text}` : ''}`;
        },
        isOwnLink(link) {
            return link?.itemType == 'goal' && link.itemId == this.goal.id;
        },
        isSelected(link) {
            return link.media.id == this.selectedID;
        },
        posterOf(media) {
            if (media.posterUrl) return media.posterUrl;
            if (media.kind == 'image') return media.url || null;
            return null;
        },
        subtitleOf(media) {
            let kind = (media.kind == 'video') ? 'Video' : 'Photo';
            if (media.status == 'processing' || media.status == 'pending') return `${kind} · processing…`;
            if (media.durationSeconds) return `${kind} · ${formatMs(media.durationSeconds * 1000)}`;
            return kind;
        },

        /* Grid */
        onTileClick(link) {
            if (this.isSelected(link)) {
                if (this.isInlineVideo) this.togglePlay();
                else this.isViewing = true;
                return;
            }
            this.select(link);
            // Media this tab can't show itself (embeds, iCloud, bookmarked pages, photos) opens in MediaViewer
            if (link.media.kind != 'video' || !this.isInlineVideo) this.isViewing = true;
        },
        select(link) {
            if (this.isSelected(link)) return;
            this.stopClip();
            this.selectedID = link.media.id;
            this.isPlaying = false;
            this.nowMs = 0;
            this.loadedMs = 0;
            this.pendingIn = undefined;
            if (this.loop && this.loop.idMediaAsset != link.media.id) this.loop = undefined;
        },
        async onPicked(media) {
            this.showPicker = false;
            let link = await this.mediaStore.attachToItem('goal', this.goal.id, media.id);
            if (!link) return;
            link = { ...link, itemType: 'goal', itemId: this.goal.id };
            link.sourceText = this.sourceTextOf(link);
            this.links = [link, ...this.links.filter(x => x.media.id != media.id)];
            this.select(link);
        },
        // Only takes it off this goal; the photo / video stays in the library
        async detach(link) {
            this.links = this.links.filter(x => x.media.id != link.media.id);
            if (this.selectedID == link.media.id) this.selectedID = this.links[0]?.media.id;
            await this.mediaStore.detachFromItem('goal', this.goal.id, link.media.id);
        },
        async onSaveCopy(link) {
            let copy = await this.mediaStore.saveCopy(link.media.id);
            if (copy) {
                let newLink = await this.mediaStore.attachToItem('goal', this.goal.id, copy.id);
                if (newLink) this.links.push({ ...newLink, itemType: 'goal', itemId: this.goal.id, sourceText: 'This goal' });
            }
            this.isViewing = false;
        },

        /* Player */
        video() {
            let ref = this.$refs.video;
            return Array.isArray(ref) ? ref[0] : ref;
        },
        /** The selected video's element once it can seek */
        async readyVideo() {
            await this.$nextTick();
            let video = this.video();
            if (!video) return undefined;
            if (video.readyState >= 1) return video;
            await new Promise(resolve => video.addEventListener('loadedmetadata', resolve, { once: true }));
            return video;
        },
        onLoaded(event) {
            this.loadedMs = Math.round((event.target.duration || 0) * 1000);
            event.target.playbackRate = this.rate;
            event.target.muted = this.isMuted;
        },
        onTimeUpdate(event) {
            let video = event.target;
            this.nowMs = Math.round(video.currentTime * 1000);
            if (this.clipPlayback) {
                this.onClipTime(video);
            } else if (this.loopRange && this.nowMs >= this.loopRange[1]) {
                video.currentTime = this.loopRange[0] / 1000;
            }
        },
        togglePlay() {
            let video = this.video();
            if (!video) return;
            if (video.paused) {
                if (this.loopRange && (this.nowMs < this.loopRange[0] || this.nowMs >= this.loopRange[1])) video.currentTime = this.loopRange[0] / 1000;
                video.play();
            } else {
                video.pause();
                this.stopClip();
            }
        },
        seekTo(ms) {
            let video = this.video();
            let time = Math.min(Math.max(0, Number(ms) || 0), this.durationMs || Infinity);
            if (video) video.currentTime = time / 1000;
            this.nowMs = Math.round(time);
        },
        skip(ms) {
            this.seekTo(this.nowMs + ms);
        },
        cycleRate() {
            this.rate = RATES[(RATES.indexOf(this.rate) + 1) % RATES.length];
            let video = this.video();
            if (video) video.playbackRate = this.rate;
        },
        toggleMute() {
            this.isMuted = !this.isMuted;
            let video = this.video();
            if (video) video.muted = this.isMuted;
        },
        pct(ms) {
            return this.durationMs ? `${Math.min(100, Math.max(0, Number(ms) / this.durationMs * 100))}%` : '0%';
        },
        sectionStyle(section) {
            let [a, b] = sectionRange(this.detail, section);
            return { left: this.pct(a), width: this.pct(b - a), backgroundColor: sectionColor(section.colorIndex)[0] };
        },
        timeAt(clientX) {
            let rect = this.$refs.track.getBoundingClientRect();
            let ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
            return Math.round(ratio * this.durationMs);
        },
        onTrackDown(event) {
            if (!this.durationMs) return;
            this.seekTo(this.timeAt(event.clientX));
            this.scrubbing = true;
            window.addEventListener('pointermove', this.onScrub);
            window.addEventListener('pointerup', this.endScrub);
        },
        onScrub(event) {
            if (this.scrubbing) this.seekTo(this.timeAt(event.clientX));
        },
        endScrub() {
            this.scrubbing = false;
            window.removeEventListener('pointermove', this.onScrub);
            window.removeEventListener('pointerup', this.endScrub);
        },
        say(text) {
            this.status = text;
            clearTimeout(this.statusTimer);
            this.statusTimer = setTimeout(() => this.status = '', 4000);
        },

        /* Mark / In / Out / Loop, as in the dance journal's player (M, I, O, L) */
        async addMark() {
            if (!this.isInlineVideo) return;
            let t = this.nowMs, section = this.currentSection;
            let mark = await this.videoStore.addMark(this.selected.media.id, t, `Mark at ${formatMs(t)}`);
            if (!mark) return this.say("Couldn't save the mark. Try again.");
            this.kind = 'mark';
            this.selectedRow = { kind: 'mark', id: mark.id };
            this.say(`Marked ${formatMs(t)}${section ? ` in ${section.label}` : ''}`);
        },
        setIn() {
            if (!this.isInlineVideo) return;
            this.pendingIn = this.nowMs;
            this.say(`In at ${formatMs(this.nowMs)} · set Out (O) to make a section`);
        },
        async setOut() {
            if (!this.isInlineVideo) return;
            if (this.pendingIn == null) return this.say('Set In (I) first');
            let a = Math.min(this.pendingIn, this.nowMs), b = Math.max(this.pendingIn, this.nowMs);
            if (b - a < MIN_SECTION_MS) return this.say('A section needs at least 0.3s');
            this.pendingIn = undefined;
            let section = await this.videoStore.addSection(this.selected.media.id, a, b);
            if (!section) return this.say("Couldn't save the section. Try again.");
            this.kind = 'section';
            this.selectedRow = { kind: 'section', id: section.id };
            this.say(`Section from ${formatMs(a)} to ${formatMs(b)}`);
        },
        /* Loops the given section, or the one at the playhead; again stops */
        async toggleLoop(link, section) {
            if (link && section) {
                if (this.isLooping(link, section)) {
                    this.loop = undefined;
                    return;
                }
                this.select(link);
                this.loop = { idMediaAsset: link.media.id, id: section.id };
                let video = await this.readyVideo();
                if (video) {
                    this.seekTo(sectionRange(this.videoStore.getDetail(link.media.id), section)[0]);
                    video.play();
                }
                return;
            }
            if (this.loop) {
                this.loop = undefined;
                return;
            }
            let current = this.currentSection;
            if (!current) return this.say('Move the playhead into a section to loop it');
            this.loop = { idMediaAsset: this.selected.media.id, id: current.id };
        },
        isLooping(link, section) {
            return !!this.loop && this.loop.idMediaAsset == link.media.id && this.loop.id == section.id;
        },

        /* Clips play at their speed, for their loop count (0 = endless), with their pause between loops */
        async playClip(link, clip) {
            this.select(link);
            this.selectedRow = { kind: 'clip', id: clip.id };
            this.loop = undefined;
            let video = await this.readyVideo();
            if (!video) {
                this.isViewing = true;
                return;
            }
            clearTimeout(this.clipTimer);
            this.clipPlayback = { clip, idMediaAsset: link.media.id, loopsDone: 0, rateBefore: this.rate };
            video.playbackRate = Number(clip.speed) || 1;
            this.seekTo(clip.startMs);
            video.play();
        },
        onClipTime(video) {
            let playback = this.clipPlayback, clip = playback.clip;
            if (this.nowMs < clip.endMs || this.clipTimer) return;
            playback.loopsDone++;
            if (clip.loopCount != 0 && playback.loopsDone >= clip.loopCount) {
                video.pause();
                this.stopClip();
                return;
            }
            video.pause();
            this.clipTimer = setTimeout(() => {
                this.clipTimer = undefined;
                if (this.clipPlayback !== playback) return;
                this.seekTo(clip.startMs);
                video.play();
            }, clip.pauseBetweenLoopsMs || 0);
        },
        stopClip() {
            clearTimeout(this.clipTimer);
            this.clipTimer = undefined;
            if (!this.clipPlayback) return;
            let video = this.video();
            if (video) video.playbackRate = this.rate;
            this.clipPlayback = undefined;
        },

        /* List */
        rowsOf(detail, kind) {
            if (kind == 'mark') return detail.marks.filter(m => this.showEdges || !isEdgeMark(detail, m));
            if (kind == 'section') return [...detail.sections].sort((a, b) => sectionRange(detail, a)[0] - sectionRange(detail, b)[0]);
            return [...detail.clips].sort((a, b) => a.startMs - b.startMs);
        },
        isSectionEnd(detail, mark) {
            return detail.sections.some(s => s.idMarkOut == mark.id);
        },
        isRowSelected(kind, id) {
            return this.selectedRow?.kind == kind && this.selectedRow.id == id;
        },
        toggleGroup(link) {
            this.collapsed = { ...this.collapsed, [link.media.id]: !this.collapsed[link.media.id] };
        },
        marksText(detail, section) {
            let n = marksInSection(detail, section).length;
            return n ? `${n} ${n == 1 ? 'mark' : 'marks'}` : 'No marks';
        },
        rangeText(detail, section) {
            let [a, b] = sectionRange(detail, section);
            return `${formatMs(a)} – ${formatMs(b)}`;
        },
        sectionLength(detail, section) {
            let [a, b] = sectionRange(detail, section);
            return b - a;
        },
        clipChips(clip) {
            let chips = [];
            let open = (clip.todos || []).filter(x => !x.isDone);
            if (open.length) chips.push({ text: open.length == 1 ? `Practice · ${open[0].text}` : `${open.length} practice todos`, tone: 'accent' });
            if (clip.export) {
                if (clip.exportIsStale) chips.push({ text: 'Export out of date', tone: 'amber' });
                else if (clip.export.status == 'ready') chips.push({ text: 'Exported', tone: 'green' });
                else if (clip.export.status == 'failed') chips.push({ text: 'Export failed', tone: 'red' });
                else chips.push({ text: 'Exporting…', tone: 'amber' });
            }
            return chips;
        },
        /* A mark or section row opens the Media Editor at it (playing from there with play). A video the editor
         * can't open (not uploaded, or still processing) is shown here instead */
        async openMark(link, mark, play = false) {
            if (isEditableVideo(link.media)) return this.$emit('openEditor', link, { kind: 'mark', id: mark.id, play });
            this.select(link);
            this.selectedRow = { kind: 'mark', id: mark.id };
            if (await this.readyVideo()) {
                this.seekTo(mark.positionMs);
                if (play) this.video().play();
            }
            else this.isViewing = true;
        },
        async openSection(link, section, play = false) {
            if (isEditableVideo(link.media)) return this.$emit('openEditor', link, { kind: 'section', id: section.id, play });
            this.select(link);
            this.selectedRow = { kind: 'section', id: section.id };
            if (await this.readyVideo()) {
                this.seekTo(sectionRange(this.videoStore.getDetail(link.media.id), section)[0]);
                if (play) this.video().play();
            }
            else this.isViewing = true;
        },
        async makeClip(link, section) {
            let clip = await this.videoStore.addClipFromSection(link.media.id, section);
            if (!clip) return this.say("Couldn't make the clip. Try again.");
            this.selectedRow = { kind: 'clip', id: clip.id };
            this.say(`Made ${clip.label} · see Clips`);
        },

        onKeydown(event) {
            let target = event.target;
            if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
            if (event.metaKey || event.ctrlKey || event.altKey) return;
            if (this.showPicker || this.isViewing || !this.isInlineVideo) return;
            let key = event.key.toLowerCase();
            if (key == ' ') {
                event.preventDefault();
                this.togglePlay();
            } else if (key == 'm') this.addMark();
            else if (key == 'i') this.setIn();
            else if (key == 'o') this.setOut();
            else if (key == 'l') this.toggleLoop();
            else if (key == 'arrowleft') this.skip(-5000);
            else if (key == 'arrowright') this.skip(5000);
            else if (key == 'escape' && this.pendingIn != null) this.pendingIn = undefined;
        }
    },
    watch: {
        'goal.id'() {
            this.selectedID = undefined;
            this.load();
        }
    }
}
</script>

<style scoped>
.media-tab {
    gap: 24px;
    align-items: flex-start;
}

.library {
    flex: 1 1 auto;
    min-width: 0;
    gap: 16px;
}

.annotations {
    flex: 0 0 480px;
    min-width: 0;
    gap: 12px;
}

.media-head {
    gap: 8px;
    min-height: 37px;
}

.panel-title {
    font-size: 16px;
    font-weight: 600;
}

.scope {
    font-size: 12px;
    color: var(--gf-faint);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

/* Grid: two large tiles, then rows of three */
.media-grid {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 12px;
    padding: 12px;
    border-radius: 16px;
    background-color: #0F172A;
}

.tile {
    position: relative;
    grid-column: span 2;
    aspect-ratio: 4 / 3;
    border: 3px solid transparent;
    border-radius: 12px;
    overflow: hidden;
    background: linear-gradient(135deg, #334155, #1E293B);
    cursor: pointer;
}

.tile:nth-child(-n+2) {
    grid-column: span 3;
    aspect-ratio: 16 / 10;
}

.tile.selected {
    border-color: white;
}

.tile-img, .tile-video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
}

.tile-video {
    object-fit: contain;
    background-color: black;
}

.tile::after {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: linear-gradient(to top, rgba(15, 23, 42, 0.75), transparent 55%);
}

.tile.playing::after, .tile.playing .caption, .tile.playing .source, .tile.playing .badge {
    display: none;
}

.source {
    position: absolute;
    top: 10px;
    left: 10px;
    z-index: 1;
    max-width: calc(100% - 52px);
    padding: 3px 8px;
    border-radius: 999px;
    background-color: rgba(0, 0, 0, 0.4);
    font-size: 11px;
    font-weight: 500;
    color: white;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.badge {
    position: absolute;
    top: 10px;
    right: 10px;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    border-radius: 12px;
    background-color: rgba(0, 0, 0, 0.45);
}

.caption {
    position: absolute;
    left: 12px;
    right: 12px;
    bottom: 10px;
    z-index: 1;
    gap: 2px;
    color: white;
    pointer-events: none;
}

.caption-title {
    font-size: 13px;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.caption-sub {
    font-size: 11px;
    opacity: 0.8;
}

.remove {
    position: absolute;
    top: 40px;
    right: 10px;
    z-index: 1;
    display: none;
    width: 24px;
    height: 24px;
    border-radius: 12px;
    background-color: rgba(0, 0, 0, 0.45);
    font-size: 11px;
    line-height: 24px;
    text-align: center;
    color: white;
}

.tile:hover .remove {
    display: block;
}

.empty-grid {
    padding: 24px;
    border: 1px dashed var(--gf-line);
    border-radius: 16px;
    text-align: center;
}

/* Player */
.player {
    gap: 12px;
    padding: 20px;
}

.player-note {
    gap: 12px;
    font-size: 13px;
    color: var(--gf-mute);
}

.track {
    position: relative;
    height: 30px;
    cursor: pointer;
    touch-action: none;
}

.lane {
    position: absolute;
    left: 0;
    right: 0;
    top: 16px;
    height: 8px;
    border-radius: 4px;
    background-color: var(--gf-line);
}

.lane-section {
    position: absolute;
    top: 16px;
    height: 8px;
    border-radius: 3px;
    box-shadow: 1px 0 0 white, -1px 0 0 white;
}

.lane-section.dim {
    opacity: 0.3;
}

.in-marker {
    position: absolute;
    top: 10px;
    width: 3px;
    height: 20px;
    margin-left: -1px;
    border-radius: 2px;
    background-color: var(--gf-accent);
}

.pin {
    position: absolute;
    top: 0;
    width: 10px;
    height: 16px;
    margin-left: -5px;
    padding: 0;
    border: none;
    background: none;
}

.pin::before {
    content: "";
    position: absolute;
    top: 0;
    left: 1px;
    width: 8px;
    height: 8px;
    border: 1.5px solid white;
    border-radius: 50%;
    background-color: var(--pin);
}

.pin::after {
    content: "";
    position: absolute;
    top: 7px;
    left: 4px;
    width: 2px;
    height: 9px;
    background-color: var(--pin);
}

.playhead {
    position: absolute;
    top: 6px;
    width: 2px;
    height: 24px;
    margin-left: -1px;
    background-color: var(--gf-ink);
    pointer-events: none;
}

.playhead::after {
    content: "";
    position: absolute;
    top: 10px;
    left: -5px;
    width: 12px;
    height: 12px;
    border: 2px solid var(--gf-ink);
    border-radius: 50%;
    background-color: white;
}

.times {
    margin-top: -4px;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    color: var(--gf-mute);
}

.controls {
    gap: 12px;
    justify-content: space-between;
    flex-wrap: wrap;
}

.control-group {
    gap: 8px;
}

.transport {
    gap: 16px;
}

.rate {
    padding: 3px 8px;
    border: none;
    border-radius: 6px;
    background-color: var(--gf-soft);
    font-size: 12px;
    font-weight: 600;
    color: var(--gf-ink);
}

.current-section {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: 200px;
    padding: 4px 10px 4px 8px;
    border-radius: 999px;
    background-color: var(--soft);
    font-size: 12px;
    font-weight: 500;
    color: var(--ink);
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
}

.current-section i {
    flex-shrink: 0;
    width: 8px;
    height: 8px;
    border-radius: 4px;
    background-color: var(--ink);
}

.play {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 48px;
    height: 48px;
    border: none;
    border-radius: 24px;
    background-color: var(--gf-accent);
}

.actions .gf-btn {
    font-size: 13px;
}

.actions .gf-btn.icon {
    padding: 6px 7px;
}

.actions .gf-btn.active {
    border-color: #DDD6FE;
    background-color: #EDE9FE;
    color: var(--gf-accent);
}

kbd {
    padding: 1px 5px;
    border-radius: 4px;
    background-color: #F1F5F9;
    font-family: inherit;
    font-size: 11px;
    font-weight: 500;
    color: var(--gf-faint);
}

.status {
    font-size: 12px;
    color: var(--gf-mute);
}

/* Marks | Sections | Clips */
.kind-tabs {
    gap: 6px;
    padding: 4px;
    border-radius: 12px;
    background-color: #F1F5F9;
}

.kind-tabs button {
    display: inline-flex;
    flex: 1 1 0;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 7px 10px;
    border: none;
    border-radius: 9px;
    background: transparent;
    font-size: 14px;
    font-weight: 500;
    color: var(--gf-mute);
}

.kind-tabs button.active {
    background-color: white;
    color: var(--gf-accent);
}

.kind-tabs .n {
    padding: 1px 6px;
    border-radius: 999px;
    background-color: #E2E8F0;
    font-size: 11px;
    font-weight: 600;
    color: var(--gf-mute);
}

.kind-tabs button.active .n {
    background-color: #EDE9FE;
    color: var(--gf-accent);
}

.list-card {
    border: 1px solid var(--gf-line);
    border-radius: 16px;
    background-color: white;
    overflow: hidden;
}

.list-head {
    gap: 12px;
    height: 38px;
    padding: 0 14px 0 20px;
    border-bottom: 1px solid var(--gf-line);
    background-color: var(--gf-soft);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--gf-mute);
}

.first-col {
    flex: 1 1 auto;
    min-width: 0;
    gap: 8px;
}

.item-filter {
    max-width: 180px;
    padding: 2px 6px;
    border: 1px solid var(--gf-line);
    border-radius: 8px;
    background-color: white;
    font-size: 12px;
    font-weight: 500;
    letter-spacing: 0;
    text-transform: none;
    color: var(--gf-ink);
}

.col {
    flex-shrink: 0;
}

.col.time {
    width: 110px;
}

.col.tags {
    width: 84px;
    gap: 4px;
}

.col.end {
    display: flex;
    justify-content: flex-end;
    width: 24px;
}

.col.end.actions {
    gap: 6px;
}

/* Header and rows share these, so the columns line up: one play button on a mark, play / loop / clip on a section */
.col.end.for-mark {
    width: 28px;
}

.col.end.for-section {
    width: 96px;
}

.edges-toggle {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    padding: 0;
    border: 1px solid var(--gf-line);
    border-radius: 6px;
    background-color: white;
    color: var(--gf-faint);
}

.edges-toggle.on {
    border-color: #DDD6FE;
    background-color: #EDE9FE;
    color: var(--gf-accent);
}

.group-head {
    gap: 10px;
    padding: 10px 16px;
    border: none;
    border-bottom: 1px solid var(--gf-line);
    background-color: var(--gf-soft);
    text-align: start;
}

.chevron {
    flex-shrink: 0;
    color: var(--gf-mute);
    transition: transform 0.15s;
}

.chevron.collapsed {
    transform: rotate(-90deg);
}

.thumb {
    flex-shrink: 0;
    width: 40px;
    height: 24px;
    border-radius: 5px;
    overflow: hidden;
    background: linear-gradient(135deg, #475569, #1E293B);
}

.group-head.playing .thumb {
    box-shadow: 0 0 0 2px var(--gf-accent);
}

.thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
}

.group-text {
    min-width: 0;
}

.group-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--gf-ink);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.group-source {
    font-size: 11px;
    color: var(--gf-mute);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.count {
    padding: 1px 6px;
    border-radius: 999px;
    background-color: var(--gf-line);
    font-size: 11px;
    font-weight: 600;
    color: var(--gf-slate);
}

.ann-row {
    gap: 12px;
    padding: 9px 14px 9px 40px;
    border: none;
    border-bottom: 1px solid #F1F5F9;
    background-color: white;
    text-align: start;
    cursor: pointer;
}

.ann-row:hover {
    background-color: var(--gf-soft);
}

.ann-row.selected {
    background-color: var(--gf-accent-soft);
}

.row-main {
    flex: 1 1 auto;
    min-width: 0;
    gap: 10px;
}

.row-text {
    min-width: 0;
    gap: 2px;
}

.row-title {
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
    color: var(--gf-ink);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ann-row.edge .row-title {
    font-weight: 500;
    color: var(--gf-mute);
}

.row-sub {
    gap: 6px;
    font-size: 11px;
    color: var(--gf-faint);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.col.time {
    font-size: 13px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    color: var(--gf-slate);
}

.list-head .col.time {
    font-size: 11px;
    font-weight: 600;
    color: var(--gf-mute);
}

.tag {
    padding: 2px 8px;
    border-radius: 999px;
    background-color: #F1F5F9;
    font-size: 11px;
    font-weight: 500;
    color: var(--gf-slate);
    white-space: nowrap;
}

.swatch {
    flex-shrink: 0;
    width: 4px;
    height: 32px;
    border-radius: 2px;
}

.mini {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 1px solid var(--gf-line);
    border-radius: 8px;
    background-color: white;
    color: var(--gf-slate);
}

.mini:hover {
    background-color: var(--gf-soft);
}

.mini.on {
    border-color: #DDD6FE;
    background-color: #EDE9FE;
    color: var(--gf-accent);
}

.clip-icon {
    display: flex;
    flex-shrink: 0;
    padding: 7px;
    border-radius: 8px;
    background-color: #F1F5F9;
}

.chips {
    gap: 4px;
    margin-top: 2px;
}

.chip {
    padding: 2px 7px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 500;
    white-space: nowrap;
}

.chip.accent { background-color: var(--gf-accent-soft); color: var(--gf-accent); }
.chip.green { background-color: #ECFDF5; color: #047857; }
.chip.amber { background-color: #FFFBEB; color: #B45309; }
.chip.red { background-color: #FEF2F2; color: #B91C1C; }

.list-empty {
    padding: 16px 20px;
}

@media (max-width: 1100px) {
    .media-tab {
        flex-direction: column;
        align-items: stretch;
    }

    .annotations {
        flex-basis: auto;
    }
}

@media (max-width: 575.98px) {
    .media-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .tile, .tile:nth-child(-n+2) {
        grid-column: span 1;
        aspect-ratio: 4 / 3;
    }

    .tile:first-child {
        grid-column: span 2;
    }

    .col.tags {
        display: none;
    }
}
</style>
