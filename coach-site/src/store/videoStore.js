import { defineStore } from 'pinia'
import {
    getVideosForMedia, ensureVideoForMedia,
    saveMark, saveMarkPositions, deleteMark,
    saveSection, deleteSection,
    saveClip, deleteClip,
} from '../api/videoAPI';
import { sectionRange, MIN_SECTION_MS } from '../../utility/videoUtility';

/* Video player data (api/Video) for videos kept as media assets: marks, sections and clips, by media asset id.
 * A video asset has no Video row until something is marked on it; ensureVideo makes it then. */
export const useVideoStore = defineStore('video', {
    state: () => ({
        /* { [idMediaAsset]: { video, marks, sections, clips } } - only assets that have a Video row */
        details: {},
    }),
    getters: {
        getDetail: (state) => (idMediaAsset) => state.details[idMediaAsset],
    },
    actions: {
        /** Loads the marks, sections and clips of these video assets in one round trip */
        async loadForMedia(idMediaAssets) {
            let ids = [...new Set(idMediaAssets || [])];
            if (!ids.length) return;
            let response = await getVideosForMedia(ids);
            if (!response?.status?.success) return;
            // Oldest video first: when one asset has more than one Video row, the first one is used
            let seen = new Set();
            response.result.forEach(detail => {
                let id = detail.video.idMediaAsset;
                if (seen.has(id)) return;
                seen.add(id);
                this.details[id] = normalize(detail);
            });
        },
        async reload(idMediaAsset) {
            await this.loadForMedia([idMediaAsset]);
            return this.details[idMediaAsset];
        },
        /** The asset's Video row, made first when there isn't one */
        async ensureVideo(idMediaAsset) {
            if (this.details[idMediaAsset]) return this.details[idMediaAsset].video;
            let response = await ensureVideoForMedia(idMediaAsset);
            if (!response?.status?.success) return undefined;
            this.details[idMediaAsset] = { video: response.result, marks: [], sections: [], clips: [] };
            return response.result;
        },

        /* Marks */
        async addMark(idMediaAsset, positionMs, label) {
            let video = await this.ensureVideo(idMediaAsset);
            if (!video) return undefined;
            let response = await saveMark({ id: 0, idVideo: video.id, positionMs: Math.round(positionMs), label,
                                            notesHtml: null, isFlagged: false, tags: [], blurbs: [] });
            if (!response?.status?.success) return undefined;
            let mark = normalizeMark(response.result);
            let detail = this.details[idMediaAsset];
            detail.marks = sortMarks([...detail.marks, mark]);
            return mark;
        },
        async saveMark(idMediaAsset, mark) {
            let response = await saveMark(mark);
            if (!response?.status?.success) return undefined;
            let saved = normalizeMark({ ...response.result, tags: mark.tags, blurbs: mark.blurbs });
            let detail = this.details[idMediaAsset];
            detail.marks = sortMarks(detail.marks.map(x => x.id == saved.id ? saved : x));
            return saved;
        },
        /** Moves marks ([{ id, positionMs }]); a section moves with its marks */
        async moveMarks(idMediaAsset, positions) {
            let detail = this.details[idMediaAsset];
            let before = positions.map(p => ({ id: p.id, positionMs: detail.marks.find(m => m.id == p.id)?.positionMs }));
            this.setMarkPositions(idMediaAsset, positions);
            let response = await saveMarkPositions(positions.map(p => ({ id: p.id, positionMs: Math.round(p.positionMs) })));
            if (!response?.status?.success) {
                this.setMarkPositions(idMediaAsset, before);
                return false;
            }
            return true;
        },
        /** Local only: shows a mark being dragged before it's saved */
        setMarkPositions(idMediaAsset, positions) {
            let detail = this.details[idMediaAsset];
            if (!detail) return;
            detail.marks = sortMarks(detail.marks.map(m => {
                let p = positions.find(x => x.id == m.id);
                return p ? { ...m, positionMs: Math.round(p.positionMs) } : m;
            }));
        },
        /** Deletes the mark, and the sections that use it */
        async deleteMark(idMediaAsset, id) {
            let response = await deleteMark(id);
            if (!response?.status?.success) return false;
            let detail = this.details[idMediaAsset];
            detail.marks = detail.marks.filter(m => m.id != id);
            detail.sections = detail.sections.filter(s => s.idMarkIn != id && s.idMarkOut != id);
            return true;
        },

        /* Sections */
        /** Makes the section and its two marks ("<label> start" / "<label> end") */
        async addSection(idMediaAsset, startMs, endMs, label) {
            let a = Math.round(Math.min(startMs, endMs)), b = Math.round(Math.max(startMs, endMs));
            if (b - a < MIN_SECTION_MS) return undefined;
            let video = await this.ensureVideo(idMediaAsset);
            if (!video) return undefined;
            let detail = this.details[idMediaAsset];
            let n = detail.sections.length;
            let text = (label || '').trim() || `Section ${n + 1}`;
            let blank = (positionMs, markLabel) => ({ id: 0, idVideo: video.id, positionMs, label: markLabel,
                                                      notesHtml: null, isFlagged: false, tags: [], blurbs: [] });
            let response = await saveSection(
                { id: 0, idVideo: video.id, idMarkIn: 0, idMarkOut: 0, label: text, colorIndex: n % 5, notesHtml: null, tags: [], blurbs: [] },
                blank(a, `${text} start`), blank(b, `${text} end`));
            if (!response?.status?.success) return undefined;
            // The new marks aren't returned, so read the video again
            await this.reload(idMediaAsset);
            return this.details[idMediaAsset].sections.find(s => s.id == response.result.id);
        },
        /** Saves a section's label, color and notes */
        async saveSection(idMediaAsset, section) {
            let response = await saveSection(section, null, null);
            if (!response?.status?.success) return undefined;
            let saved = normalizeSection({ ...response.result, tags: section.tags, blurbs: section.blurbs });
            let detail = this.details[idMediaAsset];
            detail.sections = detail.sections.map(x => x.id == saved.id ? saved : x);
            return saved;
        },
        async deleteSection(idMediaAsset, id, deleteMarks) {
            let detail = this.details[idMediaAsset];
            let section = detail.sections.find(s => s.id == id);
            let response = await deleteSection(id, deleteMarks);
            if (!response?.status?.success) return false;
            if (deleteMarks && section) {
                await this.reload(idMediaAsset); // other sections on those marks go too
            } else {
                detail.sections = detail.sections.filter(s => s.id != id);
            }
            return true;
        },

        /* Clips */
        /** A practice clip of a section: its range, at 0.75× for 10 loops (the player's defaults) */
        async addClipFromSection(idMediaAsset, section) {
            let detail = this.details[idMediaAsset];
            let [startMs, endMs] = sectionRange(detail, section);
            return this.addClip(idMediaAsset, { idVideoSection: section.id, label: `${section.label} drill`, startMs, endMs });
        },
        async addClip(idMediaAsset, { idVideoSection = null, label, startMs, endMs }) {
            let video = await this.ensureVideo(idMediaAsset);
            if (!video) return undefined;
            let response = await saveClip({ id: 0, idVideo: video.id, idVideoSection, label, startMs: Math.round(startMs), endMs: Math.round(endMs),
                                            speed: 0.75, loopCount: 10, pauseBetweenLoopsMs: 0, todos: [] });
            if (!response?.status?.success) return undefined;
            let detail = this.details[idMediaAsset];
            detail.clips = [...detail.clips, response.result];
            return response.result;
        },
        async saveClip(idMediaAsset, clip) {
            let response = await saveClip(clip);
            if (!response?.status?.success) return undefined;
            let detail = this.details[idMediaAsset];
            detail.clips = detail.clips.map(x => x.id == clip.id ? response.result : x);
            return response.result;
        },
        async deleteClip(idMediaAsset, id) {
            let response = await deleteClip(id);
            if (!response?.status?.success) return false;
            let detail = this.details[idMediaAsset];
            detail.clips = detail.clips.filter(x => x.id != id);
            return true;
        },
    }
});

function normalizeMark(mark) {
    return { ...mark, tags: mark.tags || [], blurbs: mark.blurbs || [] };
}

function normalizeSection(section) {
    return { ...section, tags: section.tags || [], blurbs: section.blurbs || [] };
}

function sortMarks(marks) {
    return [...marks].sort((a, b) => a.positionMs - b.positionMs || a.id - b.id);
}

function normalize(detail) {
    return {
        video: detail.video,
        marks: sortMarks((detail.marks || []).map(normalizeMark)),
        sections: (detail.sections || []).map(normalizeSection),
        clips: detail.clips || [],
    };
}
