<template>
    <!-- 1 · Today (Figma node 4622-501) -->
    <div class="fc-header">
        <div class="flex-grow-1">
            <div class="fc-crumb">Flashcards</div>
            <h2>Today</h2>
        </div>
        <button class="fc-btn secondary" @click="$emit('addCard')"><i class="fa-solid fa-plus"></i>Add card</button>
    </div>

    <div class="today-hero">
        <div class="stack">
            <div class="behind b1"></div>
            <div class="behind b2"></div>
            <div class="due-card">
                <div class="due-label">Due today</div>
                <div class="due-n">{{ dueCount }}</div>
                <div class="mix">
                    <div><div class="fc-stat-value">{{ queue.due.length }}</div><div class="fc-stat-label">reviews</div></div>
                    <div><div class="fc-stat-value">{{ queue.fresh.length }}</div><div class="fc-stat-label">new</div></div>
                    <div><div class="fc-stat-value">{{ store.todayRecord.reviews }}</div><div class="fc-stat-label">done today</div></div>
                </div>
            </div>
        </div>
        <div class="side">
            <h1 class="headline">{{ headline }}</h1>
            <p class="sub">{{ sub }}</p>
            <div class="fc-chips">
                <button class="fc-chip" :class="{ selected: deckFilter == null }" @click="$emit('update:deckFilter', null)">
                    All<small>{{ store.cards.length }}</small>
                </button>
                <button v-for="deck in store.decks" :key="deck.id" class="fc-chip" :class="{ selected: deckFilter == deck.id }"
                        @click="$emit('update:deckFilter', deck.id)">
                    {{ deck.title }}<small>{{ store.cardsInDeck(deck.id).length }}</small>
                </button>
            </div>
            <div>
                <button class="fc-btn primary large" :disabled="dueCount == 0" @click="$emit('start', deckFilter)">
                    <i class="fa-solid fa-play"></i>Start review
                </button>
            </div>
            <label v-if="store.decks.length" class="npd">
                New cards per day
                <input class="fc-input" type="number" min="0" max="100" :value="newPerDay" @change="setNewPerDay($event.target.value)" />
                <span v-if="deckFilter == null && store.decks.length > 1" class="npd-note">each deck</span>
            </label>
        </div>
    </div>

    <div class="fc-panel buckets-panel">
        <div class="d-flex align-items-center gap-2">
            <span class="fc-label flex-grow-1">Cards by how long until they come back</span>
            <span class="learned">7 days and up count as learned · {{ learnedCount }} of {{ filteredCards.length }}</span>
        </div>
        <div class="buckets">
            <div v-for="b in buckets" :key="b.label" class="bucket" :class="{ learned: b.learned }">
                <div class="bucket-n">{{ b.count }}</div>
                <div class="bucket-label">{{ b.label }}</div>
            </div>
        </div>
    </div>

    <div class="fc-panel band">
        <div class="streak">
            <div class="d-flex align-items-center gap-2">
                <i class="fa-solid fa-fire-flame-curved flame"></i>
                <span class="streak-n">{{ streakCount }}</span>
            </div>
            <div class="streak-label">day streak</div>
            <div class="fc-stat-label">{{ startedCount }} of {{ store.cards.length }} started · {{ learnedAll }} learned</div>
        </div>
        <div class="activity">
            <div class="activity-title">Last 12 weeks</div>
            <div class="grid">
                <div v-for="(week, w) in weeks" :key="w" class="wk">
                    <div v-for="(day, d) in week" :key="d" class="day"
                         :class="day ? [`l${day.level}`, { today: day.isToday }] : 'future'"
                         :title="day ? `${day.date}: ${day.count} cards` : ''"></div>
                </div>
            </div>
            <div class="legend"><span>12 weeks ago</span><span>Today</span></div>
        </div>
    </div>
</template>

<script>
import { useFlashcardStore } from '@/store/flashcardStore'
import { bucketCounts, streak, activityWeeks, isNew, LEARNED_DAYS } from '@/model/flashcards/flashcardSchedule'

export default {
    name: 'FlashcardsToday',
    props: {
        /* Deck id, or null for all decks */
        deckFilter: { type: Number, default: null },
    },
    emits: ['update:deckFilter', 'start', 'addCard'],
    data: function () {
        return { store: useFlashcardStore() }
    },
    computed: {
        queue() { return this.store.buildQueue(this.deckFilter); },
        dueCount() { return this.queue.next.length + this.queue.due.length + this.queue.fresh.length; },
        filteredCards() { return this.store.cardsInDeck(this.deckFilter); },
        headline() {
            let n = this.dueCount;
            if (this.store.cards.length == 0) return 'No cards yet';
            if (n == 0) return 'All caught up';
            return `About ${Math.max(2, Math.round(n * 0.5))} minutes today`;
        },
        sub() {
            if (this.store.cards.length == 0) return 'Add your first cards on the Cards tab.';
            if (this.dueCount == 0) return 'Nothing is due right now. Come back tomorrow, or raise new cards per day to learn more.';
            return 'Reveal each answer and rate how well you knew it. The app spaces out the next review for you.';
        },
        buckets() { return bucketCounts(this.filteredCards); },
        learnedCount() { return this.filteredCards.filter(x => !isNew(x) && x.schedule.intervalDays >= LEARNED_DAYS).length; },
        learnedAll() { return this.store.cards.filter(x => !isNew(x) && x.schedule.intervalDays >= LEARNED_DAYS).length; },
        startedCount() { return this.store.cards.filter(x => !isNew(x)).length; },
        streakCount() { return streak(this.store.days, this.store.today); },
        weeks() { return activityWeeks(this.store.days, this.store.today); },
        newPerDay() {
            if (this.deckFilter != null) return this.store.getDeck(this.deckFilter)?.newCardsPerDay ?? 10;
            return this.store.decks[0]?.newCardsPerDay ?? 10;
        },
    },
    methods: {
        /* For one deck it's that deck's limit; with All selected it sets every deck's */
        setNewPerDay(value) {
            let n = Math.max(0, Math.min(100, parseInt(value) || 0));
            let decks = this.deckFilter == null ? this.store.decks : [this.store.getDeck(this.deckFilter)];
            for (let deck of decks.filter(Boolean))
                if (deck.newCardsPerDay != n) this.store.saveDeck({ ...deck, newCardsPerDay: n });
        },
    },
}
</script>

<style scoped>
.today-hero { display: grid; grid-template-columns: minmax(0, 460px) minmax(0, 1fr); gap: 48px; align-items: center; padding: 16px 0 8px; }
@media (max-width: 900px) { .today-hero { grid-template-columns: minmax(0, 1fr); } }
.stack { position: relative; height: 300px; }
.behind, .due-card { position: absolute; left: 10px; top: 10px; width: calc(100% - 20px); height: 280px; border-radius: 18px; background: #fff; border: 1px solid var(--fc-line); }
.behind.b1 { transform: rotate(-6deg) translate(-14px, 10px); opacity: .55; }
.behind.b2 { transform: rotate(3deg) translate(10px, 4px); opacity: .8; }
.due-card { padding: 28px; display: flex; flex-direction: column; justify-content: space-between; box-shadow: 0 12px 32px rgba(0, 0, 0, .08); }
.due-label { font-size: 14px; font-weight: 500; color: var(--fc-mute); }
.due-n { font-size: 96px; font-weight: 700; line-height: 1; }
.mix { display: flex; gap: 28px; }
.mix .fc-stat-value { font-size: 22px; }
.side { display: flex; flex-direction: column; gap: 16px; }
.headline { font-size: 40px; font-weight: 700; margin: 0; }
.sub { font-size: 16px; line-height: 24px; color: var(--fc-mute); margin: 0; max-width: 460px; }
.npd { display: flex; align-items: center; gap: 10px; font-size: 14px; color: var(--fc-mute); }
.npd .fc-input { width: 72px; padding: 6px 12px; font-weight: 600; }
.npd-note { font-size: 12px; color: var(--fc-mute2); }

.buckets-panel { display: flex; flex-direction: column; gap: 12px; }
.learned { font-size: 12px; font-weight: 500; color: var(--fc-teal); }
.buckets { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px; }
.bucket { background: var(--fc-seg); border-radius: 10px; padding: 14px 8px 12px; text-align: center; }
.bucket-n { font-size: 22px; font-weight: 700; }
.bucket-label { font-size: 12px; font-weight: 500; color: var(--fc-mute); }
.bucket.learned { background: var(--fc-teal-soft); color: var(--fc-teal); }
.bucket.learned .bucket-label { color: var(--fc-teal); }

.band { display: flex; gap: 48px; padding: 28px; flex-wrap: wrap; }
.streak { width: 300px; display: flex; flex-direction: column; gap: 4px; }
.flame { color: #e8572a; font-size: 26px; }
.streak-n { font-size: 64px; font-weight: 700; line-height: 1; }
.streak-label { font-size: 16px; font-weight: 500; }
.activity { display: flex; flex-direction: column; gap: 8px; }
.activity-title { font-size: 13px; font-weight: 600; color: var(--fc-mute); }
.grid { display: flex; gap: 6px; }
.wk { display: flex; flex-direction: column; gap: 6px; }
.day { width: 22px; height: 22px; border-radius: 4px; background: #eceef1; }
.day.future { background: transparent; }
.day.l1 { background: #b2dfdb; }
.day.l2 { background: #4db6ac; }
.day.l3 { background: #00897b; }
.day.today { outline: 2px solid var(--fc-ink); outline-offset: 1px; }
.legend { display: flex; justify-content: space-between; font-size: 13px; color: var(--fc-mute); }
</style>
