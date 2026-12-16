/* Recall (the rethink of the Mental page's flashcards): three grades on the same scheduler, answer comparison, and
   the retention / fading numbers the Today and Topics screens show */
import { schedule, isNew, addDays, shortDate } from './flashcardSchedule'

/* Forgot / Shaky / Got it are the scheduler's Again / Hard / Good */
export const GRADES = [
    { rating: 1, label: 'Forgot', key: '1', cls: 'forgot' },
    { rating: 2, label: 'Shaky', key: '2', cls: 'shaky' },
    { rating: 3, label: 'Got it', key: '3', cls: 'gotit' },
];

export function gradeInterval(card, rating) {
    let next = schedule(card?.schedule, rating);
    if (next.isAgain) return 'again this session';
    return next.intervalDays === 1 ? 'in 1 day' : `in ${next.intervalDays} days`;
}

const STOP = new Set(('a an and are as at be been but by can do does for from has have he her his how i if in into is it its ' +
    'just more most not of on or our she so than that the their them then there these they this those to too up us was we ' +
    'were what when where which while who why will with you your should would could also each other some such only own same ' +
    'very about over under out off again further once').split(' '));

/* Content words, folded to a 5-letter stem so "rotating" matches "rotation" */
function words(text) {
    return (text.toLowerCase().match(/[a-z0-9]+/g) || []).filter(w => w.length > 2 && !STOP.has(w));
}
const stem = w => w.slice(0, 5);

/* The card's answer split into ideas: sentences and clauses (commas, semicolons, parentheses), keeping ones with
   at least one content word */
function ideas(text) {
    return text.split(/[.;:()\n]|,\s|\s[-–—]\s/)
        .map(x => x.trim())
        .filter(x => words(x).length > 0);
}

/* A simple local comparison (no AI): an idea counts as matched when at least half of its content words (by stem)
   appear in your answer. Returns the matched stems (for highlighting both texts), the ideas you matched and missed,
   and a suggested grade */
export function compareAnswer(answer, cardBack) {
    let said = new Set(words(answer || '').map(stem));
    let list = ideas(cardBack).map(idea => {
        let w = words(idea);
        let hits = w.filter(x => said.has(stem(x))).length;
        return { text: idea, matched: hits / w.length >= 0.5 };
    });
    let matched = list.filter(x => x.matched);
    let missed = list.filter(x => !x.matched);
    let shared = new Set(words(cardBack).map(stem).filter(x => said.has(x)));
    let suggested = !answer?.trim() || matched.length === 0 ? 1 : missed.length === 0 ? 3 : 2;
    return { ideas: list, matched, missed, shared, suggested };
}

/* Splits text into [{ text, hit }] runs, marking content words whose stem is in `stems` */
export function highlight(text, stems) {
    let parts = [];
    let re = /[A-Za-z0-9]+|[^A-Za-z0-9]+/g, m;
    while ((m = re.exec(text || ''))) {
        let t = m[0];
        let hit = /[A-Za-z0-9]/.test(t) && t.length > 2 && !STOP.has(t.toLowerCase()) && stems.has(stem(t.toLowerCase()));
        let last = parts[parts.length - 1];
        if (last && last.hit === hit) last.text += t;
        else parts.push({ text: t, hit });
    }
    return parts;
}

/* Share of ratings in the last 30 days that weren't Forgot (null when there are none). Practice-only grades are left
   out: they count toward the streak and activity, not toward how well you remember */
export function retention(reviews) {
    reviews = reviews.filter(x => !x.isPractice);
    if (!reviews.length) return null;
    return Math.round(reviews.filter(x => x.rating > 1).length / reviews.length * 100);
}

/* Started cards falling due within the next week, soonest first. Until there's a memory model, "fading" means due */
export function fading(cards, today, withinDays = 7) {
    let limit = addDays(today, withinDays);
    return cards.filter(x => !isNew(x) && x.schedule.dueDate <= limit)
        .sort((a, b) => a.schedule.dueDate < b.schedule.dueDate ? -1 : 1);
}

export function dueLabel(card, today) {
    let due = card.schedule.dueDate;
    if (due <= today) return 'due today';
    if (due == addDays(today, 1)) return 'tomorrow';
    return shortDate(due);
}

/* Strong (7+ day interval), Fading (due within 2 days), New, or Learning */
export function strength(card, today) {
    if (isNew(card)) return 'New';
    if (card.schedule.dueDate <= addDays(today, 2)) return 'Fading';
    if (card.schedule.intervalDays >= 7) return 'Strong';
    return 'Learning';
}
