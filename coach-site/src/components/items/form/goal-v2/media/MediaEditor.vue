<template>
    <!-- Figma: Goal Form / Media Editor. Marks, sections and clips are the Video tables' (api/Video), as in the dance journal -->
    <div class="media-editor d-flex">
        <div class="editor-main d-flex flex-column">
            <div class="breadcrumb-row d-flex align-items-center">
                <button type="button" class="crumb-back d-flex align-items-center" @click="$emit('close')">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 18-6-6 6-6"/></svg>
                    Media
                </button>
                <span class="slash">/</span>
                <span class="crumb-title">{{ title }}</span>
            </div>

            <!-- Stage -->
            <div class="stage">
                <video v-if="canEdit" ref="video" class="stage-video" :src="media.url" :poster="media.posterUrl" preload="metadata"
                       @loadedmetadata="onLoaded" @timeupdate="onTimeUpdate" @play="isPlaying = true" @pause="isPlaying = false"
                       @click="togglePlay"></video>
                <div v-else class="stage-message d-flex flex-column align-items-center justify-content-center">
                    <span>Marks, sections and clips need an uploaded video that has finished processing.</span>
                </div>
                <span v-if="currentSection" class="stage-label">
                    <i :style="{ backgroundColor: sectionColor(currentSection.colorIndex)[0] }"></i>{{ currentSection.label }}
                </span>
                <span v-if="pending" class="stage-pending">
                    {{ pending.kind == KIND.CLIP ? 'Clip' : 'Section' }} from {{ formatMs(pending.start) }} —
                    press {{ pending.kind == KIND.CLIP ? 'C' : 'O' }} to end it, Esc to cancel
                </span>
            </div>

            <!-- Toolbar -->
            <div class="toolbar d-flex align-items-center flex-wrap">
                <button type="button" class="play" :disabled="!canEdit" :aria-label="isPlaying ? 'Pause' : 'Play'" @click="togglePlay">
                    <svg v-if="!isPlaying" width="16" height="16" viewBox="0 0 24 24" fill="white"><polygon points="6 3 20 12 6 21 6 3"/></svg>
                    <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="white"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>
                </button>
                <span class="clock"><b>{{ formatMs(nowMs) }}</b> / {{ formatMs(durationMs) }}</span>
                <button type="button" class="rate" @click="cycleRate">{{ rate }}x</button>
                <span class="flex-grow-1"></span>
                <div class="tools d-flex">
                    <button v-for="tool in tools" :key="tool.id" type="button" class="gf-btn tool"
                            :class="{ active: pending && pending.kind == tool.kind && tool.id != 'out' }" :disabled="!canEdit"
                            :title="tool.title" @click="useTool(tool.id)">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" v-html="tool.icon"></svg>
                        {{ tool.text }} <kbd>{{ tool.key }}</kbd>
                    </button>
                </div>
                <span class="flex-grow-1"></span>
                <label class="zoom d-flex align-items-center" title="Zoom the timeline">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3M8 11h6"/></svg>
                    <input type="range" min="1" max="8" step="0.5" v-model.number="zoom"/>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3M11 8v6M8 11h6"/></svg>
                </label>
            </div>

            <!-- Timeline -->
            <div class="timeline gf-card">
                <div class="timeline-grid d-flex">
                    <div class="track-names d-flex flex-column">
                        <span class="ruler-name"></span>
                        <span v-for="lane in LANES" :key="lane.kind" class="track-name d-flex align-items-center">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" v-html="lane.icon"></svg>
                            {{ lane.plural }}
                        </span>
                    </div>
                    <div ref="scroller" class="track-scroller">
                        <div ref="inner" class="track-inner" :style="{ width: `${zoom * 100}%` }"
                             @pointerdown="onTimelinePointerdown">
                            <div class="ruler">
                                <span v-for="tick in ticks" :key="tick" class="tick" :style="{ left: pct(tick) }">{{ formatMs(tick) }}</span>
                            </div>
                            <!-- Marks (a section's start and end marks show as its edges) -->
                            <div class="lane marks">
                                <button v-for="mark in shownMarks" :key="mark.id" type="button" class="mark"
                                        :class="{ selected: isSelected(KIND.MARK, mark.id) }" :style="{ left: pct(mark.positionMs) }"
                                        :title="`${mark.label} · ${formatMs(mark.positionMs)}`"
                                        @pointerdown.stop @click.stop="select(KIND.MARK, mark.id, true)">
                                    <svg width="14" height="16" viewBox="0 0 24 24" :fill="markColor(detail, mark)"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>
                                </button>
                            </div>
                            <!-- Sections + clips -->
                            <div v-for="kind in [KIND.SECTION, KIND.CLIP]" :key="kind" class="lane" :class="kind">
                                <div v-for="range in shownRanges(kind)" :key="range.id" class="range" :class="[kind, { selected: isSelected(kind, range.id) }]"
                                     :style="rangeStyle(range)" :title="range.label"
                                     @pointerdown.stop @click.stop="select(kind, range.id, true)">
                                    <span class="range-text">{{ range.label }}</span>
                                    <template v-if="isSelected(kind, range.id)">
                                        <span class="handle in" @pointerdown.stop.prevent="startDrag('startMs')"></span>
                                        <span class="handle out" @pointerdown.stop.prevent="startDrag('endMs')"></span>
                                    </template>
                                </div>
                                <div v-if="pending && pending.kind == kind" class="range pending" :class="kind"
                                     :style="rangeStyle({ startMs: Math.min(pending.start, nowMs), endMs: Math.max(pending.start, nowMs) })"></div>
                            </div>
                            <span class="playhead" :style="{ left: pct(nowMs) }"></span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Inspector -->
        <aside class="inspector gf-card">
            <div class="inspector-tabs d-flex">
                <button v-for="lane in LANES" :key="lane.kind" type="button" :class="{ active: inspectorKind == lane.kind }"
                        @click="inspectorKind = lane.kind">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" v-html="lane.icon"></svg>
                    {{ lane.plural }} <span class="n">{{ listOf(lane.kind).length }}</span>
                </button>
            </div>

            <!-- Selected mark / section / clip -->
            <div v-if="draft" class="form d-flex flex-column">
                <span class="form-title">{{ kindText(draft.kind) }}<template v-if="draft.isEdge"> · section edge</template></span>
                <label class="field">
                    <span>Name</span>
                    <input ref="nameInput" type="text" v-model="draft.label" :placeholder="kindText(draft.kind)" @keyup.enter="saveDraft"/>
                </label>
                <div class="field-row d-flex">
                    <label class="field">
                        <span>{{ draft.kind == KIND.MARK ? 'At' : 'In' }}</span>
                        <input type="text" :value="formatMs(draft.startMs)" @change="setTime('startMs', $event.target.value)"/>
                        <button type="button" class="link" @click="setTime('startMs', nowMs)">Use playhead</button>
                    </label>
                    <label v-if="draft.kind != KIND.MARK" class="field">
                        <span>Out</span>
                        <input type="text" :value="formatMs(draft.endMs)" @change="setTime('endMs', $event.target.value)"/>
                        <button type="button" class="link" @click="setTime('endMs', nowMs)">Use playhead</button>
                    </label>
                    <label v-if="draft.kind != KIND.MARK" class="field length">
                        <span>Length</span>
                        <input type="text" :value="formatMs(draft.endMs - draft.startMs)" disabled/>
                    </label>
                </div>
                <label v-if="draft.kind == KIND.MARK" class="check d-flex align-items-center">
                    <input type="checkbox" v-model="draft.isFlagged"/> Flagged
                </label>
                <div v-if="draft.kind == KIND.SECTION" class="field">
                    <span>Color</span>
                    <div class="swatches d-flex">
                        <button v-for="(color, index) in SECTION_COLORS" :key="index" type="button" class="swatch"
                                :class="{ active: draft.colorIndex == index }" :style="{ backgroundColor: color[0] }"
                                :aria-label="`Color ${index + 1}`" @click="draft.colorIndex = index"></button>
                    </div>
                </div>
                <div v-if="draft.kind == KIND.CLIP" class="field-row d-flex">
                    <label class="field">
                        <span>Speed</span>
                        <select v-model.number="draft.speed">
                            <option v-for="speed in SPEEDS" :key="speed" :value="speed">{{ speed }}×</option>
                        </select>
                    </label>
                    <label class="field">
                        <span>Loops (0 = forever)</span>
                        <input type="number" min="0" step="1" v-model.number="draft.loopCount"/>
                    </label>
                    <label class="field">
                        <span>Pause (s)</span>
                        <input type="number" min="0" step="0.5" v-model.number="draft.pauseSeconds"/>
                    </label>
                </div>
                <div v-if="draft.kind == KIND.CLIP && clipSections.length" class="field">
                    <span>Sections</span>
                    <div class="chips d-flex flex-wrap">
                        <span v-for="section in clipSections" :key="section.id" class="chip">
                            <i :style="{ backgroundColor: sectionColor(section.colorIndex)[0] }"></i>{{ section.label }}
                        </span>
                    </div>
                </div>
                <label v-if="draft.kind != KIND.CLIP" class="field">
                    <span>Notes</span>
                    <textarea rows="2" v-model="draft.notes" spellcheck="true"></textarea>
                </label>
                <span v-if="error" class="error">{{ error }}</span>
                <div class="actions d-flex align-items-center flex-wrap">
                    <button type="button" class="link danger" @click="deleteSelected(false)">Delete</button>
                    <button v-if="draft.kind == KIND.SECTION" type="button" class="link danger" @click="deleteSelected(true)">Delete with its marks</button>
                    <span class="flex-grow-1"></span>
                    <button v-if="draft.kind == KIND.SECTION" type="button" class="gf-btn" title="Make a practice clip of this section" @click="makeClip">Make clip</button>
                    <button v-if="draft.kind != KIND.MARK" type="button" class="gf-btn" @click="playRange(draft)">Play</button>
                    <button type="button" class="gf-btn" @click="clearSelection">Close</button>
                    <button type="button" class="gf-btn primary" :disabled="isSaving" @click="saveDraft">Save</button>
                </div>
            </div>

            <!-- List -->
            <span class="list-title">{{ LANES.find(x => x.kind == inspectorKind).plural }}</span>
            <div class="list d-flex flex-column">
                <button v-for="item in listOf(inspectorKind)" :key="item.id" type="button"
                        class="list-row d-flex align-items-center" :class="{ selected: isSelected(inspectorKind, item.id) }"
                        @click="select(inspectorKind, item.id, true)">
                    <span class="swatch-dot" :style="{ backgroundColor: dotColor(inspectorKind, item) }"></span>
                    <span class="d-flex flex-column list-text">
                        <span class="name">{{ item.label }}</span>
                        <span class="meta">{{ rangeText(inspectorKind, item) }}</span>
                    </span>
                </button>
                <span v-if="!listOf(inspectorKind).length" class="gf-empty">{{ LANES.find(x => x.kind == inspectorKind).empty }}</span>
            </div>
        </aside>
    </div>
</template>

<script>
import { useVideoStore } from '@/store/videoStore';
import { isEditableVideo, mediaTitle } from '../goalFormUtility';
import {
    SECTION_COLORS, MIN_SECTION_MS, sectionColor, sectionRange, sectionAt, markColor, isEdgeMark,
    formatMs, parseMs, notesText, textToNotesHtml,
} from '../../../../../../utility/videoUtility';

const KIND = { MARK: 'mark', SECTION: 'section', CLIP: 'clip' };
const ICONS = {
    mark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
    in: '<path d="M10 4H6v16h4"/>',
    out: '<path d="M14 4h4v16h-4"/>',
    section: '<path d="M8 5H5v14h3M16 5h3v14h-3"/><path d="M9 12h6"/>',
    clip: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
};
/* Keys as in the dance journal's player: M marks, I / O set a section's in and out; C starts and ends a clip */
const TOOLS = [
    { id: 'mark', kind: KIND.MARK, text: 'Mark', key: 'M', title: 'Mark this moment (M)', icon: ICONS.mark },
    { id: 'in', kind: KIND.SECTION, text: 'In', key: 'I', title: 'Start a section here (I)', icon: ICONS.in },
    { id: 'out', kind: KIND.SECTION, text: 'Out', key: 'O', title: 'End the section here (O)', icon: ICONS.out },
    { id: 'clip', kind: KIND.CLIP, text: 'Clip', key: 'C', title: 'Start / end a clip (C)', icon: ICONS.clip },
];
const LANES = [
    { kind: KIND.MARK, text: 'Mark', plural: 'Marks', icon: ICONS.mark, empty: 'None yet. Press M while the video plays.' },
    { kind: KIND.SECTION, text: 'Section', plural: 'Sections', icon: ICONS.section, empty: 'None yet. Press I, then O, while the video plays.' },
    { kind: KIND.CLIP, text: 'Clip', plural: 'Clips', icon: ICONS.clip, empty: 'None yet. Make one from a section, or press C twice.' },
];
const RATES = [1, 1.5, 2, 0.5];
const SPEEDS = [0.25, 0.5, 0.6, 0.75, 0.9, 1, 1.25, 1.5];
const TICK_STEPS = [1, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600].map(x => x * 1000);

export default {
    name: 'MediaEditor',
    emits: ['close'],
    props: {
        // The goal media link ({ media }) being edited
        link: Object,
        goal: Object,
        // Opens at this mark / section ({ kind, id, play }): selects it, seeks to it, and plays from there with play
        focus: Object
    },
    data: function() {
        return {
            KIND,
            LANES,
            SECTION_COLORS,
            SPEEDS,
            tools: TOOLS,
            videoStore: undefined,
            isPlaying: false,
            nowMs: 0,
            loadedMs: 0,
            rate: 1,
            zoom: 1,
            // { kind, start } between the two presses (I then O, or C then C)
            pending: undefined,
            // { kind, id }
            selected: undefined,
            // Editable copy of the selected mark / section / clip
            draft: undefined,
            inspectorKind: KIND.MARK,
            isSaving: false,
            error: undefined,
            // Stop playback here (Play on a section / clip)
            playUntil: undefined,
            drag: undefined,
            // The focus prop until it's applied, which needs both the video's metadata and the marks loaded
            pendingFocus: this.focus,
        }
    },
    created() {
        this.videoStore = useVideoStore();
        if (!this.videoStore.getDetail(this.media.id)) this.videoStore.loadForMedia([this.media.id]);
        window.addEventListener('keydown', this.onKeydown);
    },
    beforeUnmount() {
        window.removeEventListener('keydown', this.onKeydown);
        this.endDrag();
    },
    computed: {
        media() {
            return this.link.media;
        },
        title() {
            return mediaTitle(this.media);
        },
        canEdit() {
            return isEditableVideo(this.media);
        },
        detail() {
            return this.videoStore?.getDetail(this.media.id) || { video: undefined, marks: [], sections: [], clips: [] };
        },
        durationMs() {
            return this.loadedMs || this.detail.video?.durationMs || Math.round((Number(this.media.durationSeconds) || 0) * 1000);
        },
        ticks() {
            if (!this.durationMs) return [];
            let step = TICK_STEPS.find(x => this.durationMs / x <= 8 * this.zoom) || 3600000;
            let ticks = [];
            for (let t = 0; t <= this.durationMs; t += step) ticks.push(t);
            return ticks;
        },
        currentSection() {
            return sectionAt(this.detail, this.nowMs);
        },
        // A section's edges move with its range, so while a section draft is dragged its edge marks follow
        shownMarks() {
            return this.detail.marks.filter(m => !isEdgeMark(this.detail, m)).map(m => {
                if (this.draft?.kind == KIND.MARK && this.draft.id == m.id) return { ...m, positionMs: this.draft.startMs };
                return m;
            });
        },
        // Sections that overlap the selected clip
        clipSections() {
            if (!this.draft || this.draft.kind != KIND.CLIP) return [];
            return this.detail.sections.filter(s => {
                let [a, b] = sectionRange(this.detail, s);
                return a < this.draft.endMs && b > this.draft.startMs;
            });
        }
    },
    methods: {
        formatMs, sectionColor, markColor,
        kindText(kind) {
            return LANES.find(x => x.kind == kind)?.text;
        },
        /* What the inspector lists, by start time */
        listOf(kind) {
            if (kind == KIND.MARK) return this.detail.marks;
            if (kind == KIND.SECTION) return this.detail.sections.map(s => this.asRange(KIND.SECTION, s)).sort((a, b) => a.startMs - b.startMs);
            return this.detail.clips.map(c => this.asRange(KIND.CLIP, c)).sort((a, b) => a.startMs - b.startMs);
        },
        asRange(kind, item) {
            if (kind == KIND.SECTION) {
                let [startMs, endMs] = sectionRange(this.detail, item);
                return { ...item, startMs, endMs, kind };
            }
            return { ...item, kind };
        },
        // What the timeline draws: the draft stands in for the selected range while it's edited
        shownRanges(kind) {
            return this.listOf(kind).map(x => (this.draft?.kind == kind && this.draft.id == x.id) ? { ...x, ...this.draft } : x);
        },
        dotColor(kind, item) {
            if (kind == KIND.MARK) return markColor(this.detail, item);
            if (kind == KIND.SECTION) return sectionColor(item.colorIndex)[0];
            return 'var(--gf-accent)';
        },
        isSelected(kind, id) {
            return this.selected?.kind == kind && this.selected.id == id;
        },
        pct(ms) {
            return this.durationMs ? `${Number(ms) / this.durationMs * 100}%` : '0%';
        },
        rangeStyle(range) {
            let start = Number(range.startMs), end = Number(range.endMs ?? range.startMs);
            let style = { left: this.pct(start), width: this.pct(Math.max(0, end - start)) };
            if (range.kind == KIND.SECTION) style.backgroundColor = sectionColor(range.colorIndex)[0];
            return style;
        },
        rangeText(kind, item) {
            if (kind == KIND.MARK) return formatMs(item.positionMs) + (isEdgeMark(this.detail, item) ? ' · section edge' : '');
            let text = `${formatMs(item.startMs)} → ${formatMs(item.endMs)} · ${formatMs(item.endMs - item.startMs)}`;
            return (kind == KIND.CLIP) ? `${text} · ${Number(item.speed)}×` : text;
        },

        /* Playback */
        onLoaded(event) {
            this.loadedMs = Math.round((event.target.duration || 0) * 1000);
            event.target.playbackRate = this.rate;
            this.applyFocus();
        },
        applyFocus() {
            let video = this.$refs.video, focus = this.pendingFocus;
            if (!focus || !video || video.readyState < 1) return;
            if (!this.listOf(focus.kind).some(x => x.id == focus.id)) return;
            this.pendingFocus = undefined;
            this.select(focus.kind, focus.id, true);
            if (focus.play) video.play().catch(() => { /* the browser refused to autoplay: Play still works */ });
        },
        onTimeUpdate(event) {
            this.nowMs = Math.round(event.target.currentTime * 1000);
            if (this.playUntil != undefined && this.nowMs >= this.playUntil) {
                event.target.pause();
                event.target.playbackRate = this.rate;
                this.playUntil = undefined;
            }
        },
        togglePlay() {
            let video = this.$refs.video;
            if (!video) return;
            if (video.paused) video.play();
            else video.pause();
        },
        seek(ms) {
            let video = this.$refs.video;
            let time = Math.min(Math.max(0, Number(ms) || 0), this.durationMs || Infinity);
            if (video) video.currentTime = time / 1000;
            this.nowMs = Math.round(time);
        },
        cycleRate() {
            this.rate = RATES[(RATES.indexOf(this.rate) + 1) % RATES.length];
            if (this.$refs.video) this.$refs.video.playbackRate = this.rate;
        },
        /* A clip plays at its own speed */
        playRange(range) {
            this.seek(range.startMs);
            this.playUntil = Number(range.endMs);
            let video = this.$refs.video;
            if (!video) return;
            video.playbackRate = (range.kind == KIND.CLIP) ? (Number(range.speed) || 1) : this.rate;
            video.play();
        },

        /* Tools */
        async useTool(id) {
            if (!this.canEdit) return;
            let t = this.nowMs;
            this.error = undefined;
            if (id == 'mark') {
                let mark = await this.videoStore.addMark(this.media.id, t, `Mark at ${formatMs(t)}`);
                if (mark) this.afterCreate(KIND.MARK, mark.id);
                else this.error = "Couldn't save that. Try again.";
            } else if (id == 'in') {
                this.pending = { kind: KIND.SECTION, start: t };
            } else if (id == 'out') {
                if (this.pending?.kind != KIND.SECTION) return;
                let start = this.pending.start;
                this.pending = undefined;
                if (Math.abs(t - start) < MIN_SECTION_MS) return;
                let section = await this.videoStore.addSection(this.media.id, start, t);
                if (section) this.afterCreate(KIND.SECTION, section.id);
                else this.error = "Couldn't save that. Try again.";
            } else if (id == 'clip') {
                if (this.pending?.kind != KIND.CLIP) {
                    this.pending = { kind: KIND.CLIP, start: t };
                    return;
                }
                let start = this.pending.start;
                this.pending = undefined;
                if (Math.abs(t - start) < 500) return; // a double press, not a range
                let n = this.detail.clips.length + 1;
                let clip = await this.videoStore.addClip(this.media.id, { label: `Clip ${n}`, startMs: Math.min(start, t), endMs: Math.max(start, t) });
                if (clip) this.afterCreate(KIND.CLIP, clip.id);
                else this.error = "Couldn't save that. Try again.";
            }
        },
        afterCreate(kind, id) {
            this.select(kind, id, false);
            this.$nextTick(() => this.$refs.nameInput?.select());
        },
        async makeClip() {
            let section = this.detail.sections.find(s => s.id == this.draft?.id);
            if (!section) return;
            let clip = await this.videoStore.addClipFromSection(this.media.id, section);
            if (clip) this.afterCreate(KIND.CLIP, clip.id);
            else this.error = "Couldn't make the clip. Try again.";
        },
        onKeydown(event) {
            let target = event.target;
            if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
            if (event.metaKey || event.ctrlKey || event.altKey) return;
            let key = event.key.toLowerCase();
            if (key == ' ') {
                event.preventDefault();
                this.togglePlay();
            } else if (key == 'm') this.useTool('mark');
            else if (key == 'i') this.useTool('in');
            else if (key == 'o') this.useTool('out');
            else if (key == 'c') this.useTool('clip');
            else if (key == 'escape') {
                if (this.pending) this.pending = undefined;
                else if (this.draft) this.clearSelection();
            }
        },

        /* Selection + inspector */
        select(kind, id, shouldSeek) {
            let item = this.listOf(kind).find(x => x.id == id);
            if (!item) return;
            this.selected = { kind, id };
            this.inspectorKind = kind;
            this.error = undefined;
            this.draft = {
                kind, id,
                label: item.label,
                startMs: (kind == KIND.MARK) ? item.positionMs : item.startMs,
                endMs: (kind == KIND.MARK) ? null : item.endMs,
                isEdge: kind == KIND.MARK && isEdgeMark(this.detail, item),
                isFlagged: !!item.isFlagged,
                colorIndex: item.colorIndex ?? 0,
                notes: notesText(item.notesHtml),
                speed: Number(item.speed ?? 0.75),
                loopCount: item.loopCount ?? 10,
                pauseSeconds: (item.pauseBetweenLoopsMs ?? 0) / 1000,
            };
            if (shouldSeek) this.seek(this.draft.startMs);
        },
        clearSelection() {
            this.selected = undefined;
            this.draft = undefined;
            this.error = undefined;
        },
        setTime(prop, value) {
            let ms = (typeof value == 'number') ? value : parseMs(value);
            if (ms == undefined) return;
            this.draft[prop] = Math.round(Math.min(ms, this.durationMs || ms));
        },
        async saveDraft() {
            if (!this.draft || this.isSaving) return;
            let draft = this.draft;
            if (draft.endMs != null && draft.endMs - draft.startMs < (draft.kind == KIND.SECTION ? MIN_SECTION_MS : 1)) {
                this.error = 'Out has to come after In';
                return;
            }
            this.isSaving = true;
            let saved = await this.save(draft);
            this.isSaving = false;
            if (saved) this.select(draft.kind, draft.id, false);
            else this.error = "Couldn't save that. Try again.";
        },
        async save(draft) {
            let id = this.media.id, label = draft.label.trim() || this.kindText(draft.kind);
            if (draft.kind == KIND.MARK) {
                let mark = this.detail.marks.find(x => x.id == draft.id);
                return this.videoStore.saveMark(id, { ...mark, label, positionMs: Math.round(draft.startMs), isFlagged: draft.isFlagged,
                                                      notesHtml: textToNotesHtml(draft.notes) });
            }
            if (draft.kind == KIND.SECTION) {
                let section = this.detail.sections.find(x => x.id == draft.id);
                let [a, b] = sectionRange(this.detail, section);
                if (a != draft.startMs || b != draft.endMs) {
                    let moved = await this.videoStore.moveMarks(id, [{ id: section.idMarkIn, positionMs: draft.startMs }, { id: section.idMarkOut, positionMs: draft.endMs }]);
                    if (!moved) return undefined;
                }
                return this.videoStore.saveSection(id, { ...section, label, colorIndex: draft.colorIndex, notesHtml: textToNotesHtml(draft.notes) });
            }
            let clip = this.detail.clips.find(x => x.id == draft.id);
            return this.videoStore.saveClip(id, { ...clip, label, startMs: Math.round(draft.startMs), endMs: Math.round(draft.endMs),
                                                  speed: draft.speed, loopCount: Math.max(0, Math.round(draft.loopCount || 0)),
                                                  pauseBetweenLoopsMs: Math.max(0, Math.round((draft.pauseSeconds || 0) * 1000)) });
        },
        /* Deleting a mark deletes the sections built on it; a section can go with or without its two marks */
        async deleteSelected(withMarks) {
            if (!this.selected) return;
            let { kind, id } = this.selected, ok;
            if (kind == KIND.MARK) {
                if (this.draft.isEdge && !confirm('This mark is a section edge. Deleting it deletes the section too.')) return;
                ok = await this.videoStore.deleteMark(this.media.id, id);
            } else if (kind == KIND.SECTION) {
                ok = await this.videoStore.deleteSection(this.media.id, id, withMarks);
            } else {
                ok = await this.videoStore.deleteClip(this.media.id, id);
            }
            if (ok) this.clearSelection();
            else this.error = "Couldn't delete that. Try again.";
        },

        /* Timeline: click to seek; drag a selected range's handles to trim it */
        timeAt(clientX) {
            let rect = this.$refs.inner.getBoundingClientRect();
            let ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
            return Math.round(ratio * this.durationMs);
        },
        onTimelinePointerdown(event) {
            if (!this.durationMs) return;
            this.seek(this.timeAt(event.clientX));
        },
        startDrag(edge) {
            this.drag = { edge };
            window.addEventListener('pointermove', this.onDrag);
            window.addEventListener('pointerup', this.onDragEnd);
        },
        onDrag(event) {
            if (!this.drag || !this.draft) return;
            let t = this.timeAt(event.clientX);
            let gap = (this.draft.kind == KIND.SECTION) ? MIN_SECTION_MS : 500;
            if (this.drag.edge == 'startMs') this.draft.startMs = Math.min(t, this.draft.endMs - gap);
            else this.draft.endMs = Math.max(t, this.draft.startMs + gap);
            this.seek(t);
        },
        onDragEnd() {
            this.endDrag();
            this.saveDraft();
        },
        endDrag() {
            this.drag = undefined;
            window.removeEventListener('pointermove', this.onDrag);
            window.removeEventListener('pointerup', this.onDragEnd);
        }
    },
    watch: {
        // The marks can arrive after the video's metadata
        detail() {
            this.applyFocus();
        },
        // Keep the playhead in view while zoomed in
        nowMs(value) {
            let scroller = this.$refs.scroller, inner = this.$refs.inner;
            if (!scroller || !inner || this.zoom == 1 || !this.durationMs) return;
            let x = value / this.durationMs * inner.scrollWidth;
            if (x < scroller.scrollLeft || x > scroller.scrollLeft + scroller.clientWidth - 20) {
                scroller.scrollLeft = Math.max(0, x - scroller.clientWidth / 3);
            }
        }
    }
}
</script>

<style scoped>
.media-editor {
    gap: 24px;
    align-items: flex-start;
}

.editor-main {
    flex: 1 1 auto;
    min-width: 0;
    gap: 16px;
}

.breadcrumb-row {
    gap: 8px;
    font-size: 13px;
}

.crumb-back {
    gap: 6px;
    padding: 0;
    border: none;
    background: none;
    font-weight: 500;
    color: var(--gf-mute);
}

.crumb-back:hover {
    color: var(--gf-ink);
}

.slash {
    color: var(--gf-faint);
}

.crumb-title {
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.stage {
    position: relative;
    border-radius: 16px;
    overflow: hidden;
    background-color: #0F172A;
}

.stage-video {
    display: block;
    width: 100%;
    max-height: 60vh;
    aspect-ratio: 16 / 9;
    object-fit: contain;
    cursor: pointer;
}

.stage-message {
    aspect-ratio: 16 / 9;
    padding: 24px;
    font-size: 14px;
    color: #CBD5E1;
    text-align: center;
}

.stage-label, .stage-pending {
    position: absolute;
    top: 16px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 10px;
    border-radius: 8px;
    background-color: rgba(15, 23, 42, 0.6);
    font-size: 12px;
    font-weight: 500;
    color: white;
}

.stage-label {
    left: 16px;
}

.stage-label i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
}

.stage-pending {
    right: 16px;
    background-color: white;
    color: var(--gf-ink);
}

.toolbar {
    gap: 8px;
}

.play {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border: none;
    border-radius: 18px;
    background-color: var(--gf-accent);
}

.play:disabled {
    opacity: 0.5;
}

.clock {
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    color: var(--gf-mute);
}

.clock b {
    font-weight: 600;
    color: var(--gf-ink);
}

.rate {
    padding: 3px 8px;
    border: none;
    border-radius: 6px;
    background-color: #F1F5F9;
    font-size: 12px;
    font-weight: 500;
}

.tools {
    gap: 6px;
}

.tool {
    font-size: 13px;
}

.tool kbd {
    padding: 1px 5px;
    border: 1px solid var(--gf-line);
    border-radius: 4px;
    background-color: var(--gf-soft);
    font-family: inherit;
    font-size: 10px;
    font-weight: 600;
    color: var(--gf-mute);
}

.tool.active {
    border-color: var(--gf-accent);
    background-color: var(--gf-accent-soft);
    color: var(--gf-accent);
}

.zoom {
    gap: 6px;
    color: var(--gf-mute);
}

.zoom input {
    width: 90px;
    accent-color: var(--gf-accent);
}

.timeline {
    padding: 12px 20px 16px 20px;
}

.timeline-grid {
    gap: 8px;
}

.track-names {
    flex-shrink: 0;
    width: 76px;
}

.ruler-name {
    height: 22px;
}

.track-name {
    height: 40px;
    gap: 6px;
    font-size: 12px;
    font-weight: 500;
    color: var(--gf-slate);
}

.track-scroller {
    flex-grow: 1;
    min-width: 0;
    overflow-x: auto;
    overflow-y: hidden;
}

.track-inner {
    position: relative;
    min-width: 100%;
    cursor: pointer;
    user-select: none;
}

.ruler {
    position: relative;
    height: 22px;
    border-bottom: 1px solid var(--gf-line);
}

.tick {
    position: absolute;
    top: 0;
    padding-left: 3px;
    border-left: 1px solid var(--gf-line);
    font-size: 10px;
    font-weight: 500;
    color: var(--gf-faint);
    white-space: nowrap;
}

.lane {
    position: relative;
    height: 40px;
}

.mark {
    position: absolute;
    top: 11px;
    transform: translateX(-7px);
    padding: 0;
    border: none;
    background: none;
    line-height: 0;
}

.mark.selected {
    filter: drop-shadow(0 0 2px var(--gf-accent));
}

.range {
    position: absolute;
    top: 7px;
    height: 26px;
    min-width: 4px;
    border-radius: 6px;
    padding: 0 8px;
    font-size: 11px;
    font-weight: 600;
    line-height: 26px;
    color: white;
}

.range-text {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.range.clip {
    border: 1px solid var(--gf-line);
    background-color: var(--gf-soft);
    color: var(--gf-slate);
}

.range.selected {
    outline: 2px solid var(--gf-accent);
    outline-offset: 1px;
    z-index: 1;
}

.range.clip.selected {
    background-color: var(--gf-accent-soft);
    color: var(--gf-accent);
}

.range.pending {
    opacity: 0.5;
    background-color: var(--gf-accent-soft);
    border: 1px dashed var(--gf-accent);
}

.handle {
    position: absolute;
    top: -5px;
    width: 6px;
    height: 36px;
    border-radius: 3px;
    background-color: var(--gf-accent);
    cursor: ew-resize;
}

.handle.in {
    left: -4px;
}

.handle.out {
    right: -4px;
}

.playhead {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    margin-left: -1px;
    background-color: var(--gf-ink);
    pointer-events: none;
    z-index: 2;
}

.inspector {
    flex: 0 0 360px;
    gap: 14px;
    padding: 16px;
}

.inspector-tabs {
    gap: 4px;
    padding: 4px;
    border-radius: 10px;
    background-color: var(--gf-soft);
}

.inspector-tabs button {
    display: inline-flex;
    flex: 1 1 0;
    align-items: center;
    justify-content: center;
    gap: 5px;
    padding: 6px 4px;
    border: none;
    border-radius: 8px;
    background: transparent;
    font-size: 12px;
    font-weight: 500;
    color: var(--gf-mute);
}

.inspector-tabs button.active {
    background-color: white;
    color: var(--gf-accent);
}

.inspector-tabs .n {
    font-size: 11px;
    color: var(--gf-faint);
}

.form {
    gap: 12px;
    padding-bottom: 14px;
    border-bottom: 1px solid var(--gf-line);
}

.form-title {
    font-size: 15px;
    font-weight: 600;
}

.field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    flex: 1 1 0;
}

.field > span {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    color: var(--gf-mute);
}

.field input, .field textarea, .field select {
    width: 100%;
    padding: 7px 10px;
    border: 1px solid var(--gf-line);
    border-radius: 8px;
    font-size: 13px;
    color: var(--gf-ink);
}

.field input:disabled {
    background-color: var(--gf-soft);
}

.field-row {
    gap: 8px;
}

.link {
    align-self: flex-start;
    padding: 0;
    border: none;
    background: none;
    font-size: 11px;
    font-weight: 500;
    color: var(--gf-accent);
}

.link.danger {
    font-size: 12px;
    color: var(--gf-red);
}

.swatches {
    gap: 6px;
}

.swatch {
    width: 20px;
    height: 20px;
    padding: 0;
    border: 2px solid white;
    border-radius: 50%;
    box-shadow: 0 0 0 1px var(--gf-line);
}

.swatch.active {
    box-shadow: 0 0 0 2px var(--gf-ink);
}

.chips {
    gap: 6px;
}

.chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 8px;
    border: 1px solid var(--gf-line);
    border-radius: 12px;
    background-color: var(--gf-soft);
    font-size: 12px;
    font-weight: 500;
    color: var(--gf-slate);
}

.chip i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
}

.actions {
    gap: 8px;
}

.error {
    font-size: 12px;
    color: var(--gf-red);
}

.list-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--gf-slate);
}

.list {
    gap: 2px;
    max-height: 360px;
    overflow-y: auto;
}

.list-row {
    gap: 10px;
    padding: 8px;
    border: none;
    border-radius: 8px;
    background: none;
    text-align: start;
}

.list-row:hover {
    background-color: var(--gf-soft);
}

.list-row.selected {
    background-color: var(--gf-accent-soft);
}

.swatch-dot {
    flex-shrink: 0;
    width: 10px;
    height: 10px;
    border-radius: 3px;
}

.list-text {
    min-width: 0;
}

.list-text .name {
    font-size: 13px;
    font-weight: 600;
    color: var(--gf-ink);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.list-text .meta {
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    color: var(--gf-mute);
}

@media (max-width: 1100px) {
    .media-editor {
        flex-direction: column;
        align-items: stretch;
    }

    .inspector {
        flex-basis: auto;
    }
}
.check {
    gap: 8px;
    font-size: 13px;
    color: var(--gf-slate);
}
</style>
