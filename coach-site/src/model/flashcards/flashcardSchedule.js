/* Flashcard scheduling helpers for the Mental page. schedule() previews the next interval on the rating buttons; the
   server (Coach.Service FlashcardService.Schedule) applies the same rules when a card is rated, so keep them in step */

export const RATINGS = [
    { value: 1, label: 'Again', key: '1', cls: 'again' },
    { value: 2, label: 'Hard', key: '2', cls: 'hard' },
    { value: 3, label: 'Good', key: '3', cls: 'good' },
    { value: 4, label: 'Easy', key: '4', cls: 'easy' },
];

/* Cards by how long until they come back. Adaptive scheduling: intervals land anywhere, so tiles are ranges.
   7 days and up count as learned */
export const BUCKETS = [
    { label: 'New', isNew: true },
    { label: '1–2 days', min: 0, max: 2 },
    { label: '3–6 days', min: 3, max: 6 },
    { label: '7–15 days', min: 7, max: 15, learned: true },
    { label: '16–34 days', min: 16, max: 34, learned: true },
    { label: '35+ days', min: 35, max: Infinity, learned: true },
];
export const LEARNED_DAYS = 7;

const DECK_COLORS = ['#8b5cf6', '#e8572a', '#0ea5e9', '#16a34a', '#db2777', '#ca8a04'];

export function deckColor(deck, decks) {
    let index = decks.findIndex(x => x.id == deck?.id);
    return DECK_COLORS[(index < 0 ? 0 : index) % DECK_COLORS.length];
}

/* Local yyyy-mm-dd */
export function localDate(date = new Date()) {
    let pad = n => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(day, n) {
    let [y, m, d] = day.split('-').map(Number);
    let date = new Date(y, m - 1, d);
    date.setDate(date.getDate() + n);
    return localDate(date);
}

/* "Dec 18" */
export function shortDate(day) {
    let [y, m, d] = day.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/* What the server needs to count local days */
export function dayProps() {
    return { today: localDate(), utcOffsetMinutes: new Date().getTimezoneOffset() };
}

export function isNew(card) {
    return !card.schedule || !card.schedule.reps;
}

/* rating: 1 Again, 2 Hard, 3 Good, 4 Easy. Returns { intervalDays, ease, isAgain } */
export function schedule(current, rating) {
    let s = Object.assign({ intervalDays: 0, ease: 2.5, reps: 0, lapses: 0 }, current || {});
    let ivl = s.intervalDays, ease = Number(s.ease), isAgain = false;
    if (s.reps === 0 || ivl < 1) {
        if (rating === 1) { ivl = 0; isAgain = true; }
        else if (rating === 2) ivl = 1;
        else if (rating === 3) ivl = s.reps >= 1 ? 3 : 1;
        else ivl = 4;
    } else {
        if (rating === 1) { ivl = 1; ease = Math.max(1.3, ease - 0.2); isAgain = true; }
        else if (rating === 2) { ivl = Math.max(ivl + 1, Math.round(ivl * 1.2)); ease = Math.max(1.3, ease - 0.15); }
        else if (rating === 3) ivl = Math.max(ivl + 1, Math.round(ivl * ease));
        else { ivl = Math.max(ivl + 2, Math.round(ivl * ease * 1.3)); ease += 0.15; }
    }
    return { intervalDays: Math.min(ivl, 365), ease, isAgain };
}

export function formatInterval(days, isAgain) {
    if (days < 1) return isAgain ? 'Again today' : 'Today';
    if (days === 1) return '1 day';
    if (days < 30) return `${days} days`;
    if (days < 365) return `${Math.round(days / 30)} mo`;
    return '1 yr';
}

export function scheduleText(card, today) {
    if (isNew(card)) return 'New';
    let s = card.schedule;
    let every = s.intervalDays < 1 ? 'learning' : `every ${formatInterval(s.intervalDays).replace('1 day', 'day')}`;
    if (s.dueDate <= today) return `Due today · ${every}`;
    return `Next review ${shortDate(s.dueDate)} · ${every}`;
}

export function bucketCounts(cards) {
    return BUCKETS.map(b => ({
        ...b,
        count: cards.filter(c => b.isNew
            ? isNew(c)
            : !isNew(c) && c.schedule.intervalDays >= b.min && c.schedule.intervalDays <= b.max).length,
    }));
}

/* Consecutive days with reviews, ending today (or yesterday, if nothing yet today) */
export function streak(days, today) {
    let has = new Set(days.filter(x => x.reviews > 0).map(x => x.date));
    let day = has.has(today) ? today : addDays(today, -1);
    let n = 0;
    while (has.has(day)) { n++; day = addDays(day, -1); }
    return n;
}

/* 12 columns (weeks, oldest first) of 7 days (Sunday first). Future days are null */
export function activityWeeks(days, today) {
    let counts = Object.fromEntries(days.map(x => [x.date, x.reviews]));
    let [y, m, d] = today.split('-').map(Number);
    let dow = new Date(y, m - 1, d).getDay();
    let start = addDays(today, -(7 * 11 + dow));
    let weeks = [];
    for (let w = 0; w < 12; w++) {
        let week = [];
        for (let i = 0; i < 7; i++) {
            let date = addDays(start, w * 7 + i);
            if (date > today) { week.push(null); continue; }
            let count = counts[date] || 0;
            let level = count === 0 ? 0 : count < 10 ? 1 : count < 25 ? 2 : 3;
            week.push({ date, count, level, isToday: date === today });
        }
        weeks.push(week);
    }
    return weeks;
}
