/* Helpers for video player data (api/Video): marks, sections and clips. A detail is { video, marks, sections, clips }.
 * Section colors and the mark-color rule match the dance journal's player (coach-dance-journal src/lib/util.ts). */

/** Section colors by colorIndex (0-4): [ink, soft background] */
export const SECTION_COLORS = [
    ['#1E88E5', '#E3F2FD'],
    ['#7C3AED', '#F3E8FF'],
    ['#00897B', '#E0F2F1'],
    ['#D97706', '#FEF3C7'],
    ['#DB2777', '#FCE7F3'],
];

/** The shortest section, ms */
export const MIN_SECTION_MS = 300;

export function sectionColor(colorIndex) {
    let i = Number(colorIndex) || 0;
    return SECTION_COLORS[((i % 5) + 5) % 5];
}

/** A section's [start, end] in ms, from its two marks */
export function sectionRange(detail, section) {
    let marks = detail?.marks || [];
    let a = marks.find(m => m.id == section.idMarkIn)?.positionMs ?? 0;
    let b = marks.find(m => m.id == section.idMarkOut)?.positionMs ?? 0;
    return [Math.min(a, b), Math.max(a, b)];
}

/** The section the time falls in, if any */
export function sectionAt(detail, ms) {
    return (detail?.sections || []).find(s => {
        let [a, b] = sectionRange(detail, s);
        return ms >= a && ms <= b;
    });
}

/** A mark takes its section's color; a mark outside every section is muted */
export function markColor(detail, mark) {
    let section = sectionAt(detail, mark.positionMs);
    return section ? sectionColor(section.colorIndex)[0] : '#94A3B8';
}

/** A section's start or end mark ("<label> start" / "<label> end"), as opposed to a mark of its own */
export function isEdgeMark(detail, mark) {
    return (detail?.sections || []).some(s => s.idMarkIn == mark.id || s.idMarkOut == mark.id);
}

/** Marks inside a section, not counting its own edges */
export function marksInSection(detail, section) {
    let [a, b] = sectionRange(detail, section);
    return (detail?.marks || []).filter(m => m.positionMs >= a && m.positionMs <= b && !isEdgeMark(detail, m));
}

/** "1:41:20" / "4:05" */
export function formatMs(ms) {
    let seconds = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    let h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60;
    let pad = n => String(n).padStart(2, '0');
    return (h > 0) ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** Parses "1:41:20", "4:05" or "75" (seconds) into ms; undefined when it can't */
export function parseMs(text) {
    let parts = String(text ?? '').trim().split(':').map(Number);
    if (!parts.length || parts.some(x => isNaN(x) || x < 0)) return undefined;
    return Math.round(parts.reduce((total, part) => total * 60 + part, 0) * 1000);
}

/** Notes are stored as HTML; this is their plain text */
export function notesText(html) {
    if (!html) return '';
    let div = document.createElement('div');
    div.innerHTML = html;
    return (div.textContent || '').trim();
}

/** Plain text from a textarea, as notes HTML */
export function textToNotesHtml(text) {
    let value = String(text ?? '').trim();
    if (!value) return null;
    let escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return value.split(/\n{2,}/).map(p => `<p>${escape(p).replace(/\n/g, '<br>')}</p>`).join('');
}

/** "Loops forever" / "10 loops" / "10 loops · 2s pause" */
export function clipLoopText(clip) {
    let loops = (clip.loopCount == 0) ? 'Loops forever' : `${clip.loopCount} ${clip.loopCount == 1 ? 'loop' : 'loops'}`;
    let pause = clip.pauseBetweenLoopsMs ? ` · ${Math.round(clip.pauseBetweenLoopsMs / 100) / 10}s pause` : '';
    return loops + pause;
}

/** "0.75×" */
export function speedText(speed) {
    return `${Number(speed)}×`;
}
