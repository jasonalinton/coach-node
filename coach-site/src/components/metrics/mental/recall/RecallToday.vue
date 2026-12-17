<template>
    <!-- R1 · Today: one session (Figma 4626-2147) -->
    <div class="rc-body">
        <div class="cols">
            <div class="session">
                <div class="rc-caps">{{ dateLabel }}</div>
                <h1 class="rc-serif headline">{{ headline }}</h1>
                <div class="steps">
                    <div class="step" :class="recallStatus">
                        <span class="num">
                            <i v-if="recallStatus == 'done'" class="fa-solid fa-check"></i><template v-else>1</template>
                        </span>
                        <div class="text">
                            <div class="title rc-serif">{{ recallStatus == 'done' ? 'Recalled today’s cards' : `Recall ${dueCount} cards` }}</div>
                            <div class="meta">{{ recallMeta }}</div>
                        </div>
                        <span class="status">{{ recallStatus == 'done' ? 'Done' : 'Up next' }}</span>
                    </div>
                    <div v-if="queue.next.length" class="up-first">
                        <div class="rc-caps"><i class="fa-solid fa-forward-step"></i> Up first · you set these to review next</div>
                        <div v-for="c in queue.next" :key="c.id" class="up-item">
                            <span class="rc-serif">{{ c.front }}</span>
                            <button class="unflag" title="Don’t review next" @click="store.setReviewNext([c.id], false)"><i class="fa-solid fa-xmark"></i></button>
                        </div>
                    </div>
                    <div class="step upcoming soon">
                        <span class="num">2</span>
                        <div class="text">
                            <div class="title rc-serif">Connect two ideas</div>
                            <div class="meta">Needs links between cards: not built yet</div>
                        </div>
                        <span class="status">Coming</span>
                    </div>
                    <div class="step upcoming">
                        <span class="num">2</span>
                        <div class="text">
                            <div class="title rc-serif">Say it back</div>
                            <div class="meta">Explain one card from today in your own words · about 2 min</div>
                        </div>
                        <span class="status">Then</span>
                    </div>
                </div>
                <div class="cta">
                    <button class="rc-btn dark" :disabled="dueCount == 0" @click="$emit('begin')">Begin session</button>
                    <span class="or">or press</span><span class="rc-kbd">Enter</span>
                    <button v-if="!store.cards.length" class="rc-quiet" @click="$emit('capture')">Make your first cards →</button>
                </div>
                <div class="pref">
                    <span>Recall by</span>
                    <div class="rc-seg">
                        <button :class="{ selected: recallMode != 'flipping' }" @click="setRecallMode('typing')">Typing or speaking</button>
                        <button :class="{ selected: recallMode == 'flipping' }" @click="setRecallMode('flipping')">Just show the answer</button>
                    </div>
                    <span class="faint">You can switch on any card</span>
                </div>
            </div>

            <div class="rc-card memory">
                <div class="memory-head">
                    <h3 class="rc-serif">How well you’re remembering</h3>
                    <button class="info" :class="{ open: showInfo }" aria-label="What the % means" @click="showInfo = !showInfo">
                        <i class="fa-solid fa-circle-info"></i>
                    </button>
                </div>
                <!-- Until there's a memory model (FSRS, drafted in the data diagram), the % is a score of past grades -->
                <p v-if="showInfo" class="info-note">
                    The share of your grades on that deck in the last 30 days that weren’t Forgot. Shaky counts as
                    remembered; practice-only grades are left out. It’s a score of past grades, not a prediction of what
                    you’d recall today.
                </p>
                <div v-for="t in topics" :key="t.deck.id" class="topic">
                    <div class="d-flex align-items-center">
                        <span class="rc-topic"><span class="rc-dot" :style="{ background: t.color }"></span>{{ t.deck.title }}</span>
                        <span class="flex-grow-1"></span>
                        <span class="pct">{{ t.retention == null ? 'no reviews yet' : `${t.retention}% remembered` }}</span>
                    </div>
                    <div class="track"><i :style="{ width: (t.retention ?? 0) + '%', background: t.color }"></i></div>
                    <div class="note">{{ t.cards }} cards · {{ t.fading }} due this week</div>
                </div>
                <div v-if="!topics.length" class="note">No decks yet.</div>
                <hr />
                <div class="rc-caps">Due soonest</div>
                <div v-for="card in soonest" :key="card.id" class="fade">
                    <span class="rc-serif q">{{ card.front }}</span>
                    <span class="when">{{ dueLabel(card) }}</span>
                </div>
                <div v-if="!soonest.length" class="note">Nothing started yet.</div>
            </div>
        </div>

        <div class="d-flex flex-column gap-2">
            <div class="d-flex align-items-center">
                <span class="rc-caps flex-grow-1">When each card comes back</span>
                <span class="learned">7 days and up count as learned · {{ learnedCount }} of {{ store.cards.length }}</span>
            </div>
            <div class="rc-buckets">
                <div v-for="b in buckets" :key="b.label" class="rc-bucket" :class="{ learned: b.learned }">
                    <div class="n">{{ b.count }}</div><div class="l">{{ b.label }}</div>
                </div>
            </div>
        </div>
    </div>
</template>

<script>
import { useFlashcardStore } from '@/store/flashcardStore'
import { bucketCounts, deckColor, isNew, LEARNED_DAYS } from '@/model/flashcards/flashcardSchedule'
import { retention, fading, dueLabel } from '@/model/flashcards/recall'

export default {
    name: 'RecallToday',
    emits: ['begin', 'capture'],
    data: function () {
        return { store: useFlashcardStore(), showInfo: false }
    },
    mounted() { window.addEventListener('keydown', this.onKey); },
    beforeUnmount() { window.removeEventListener('keydown', this.onKey); },
    computed: {
        queue() { return this.store.buildQueue(null); },
        dueCount() { return this.queue.next.length + this.queue.due.length + this.queue.fresh.length; },
        minutes() { return Math.max(2, Math.round(this.dueCount * 0.5)) + 2; },
        recallStatus() { return this.dueCount == 0 && this.store.todayRecord.reviews > 0 ? 'done' : 'current'; },
        recallMeta() {
            if (this.recallStatus == 'done') return `${this.store.todayRecord.reviews} cards today`;
            if (this.dueCount == 0) return 'Nothing due right now';
            let decks = [...new Set([...this.queue.next, ...this.queue.due, ...this.queue.fresh].map(x => this.store.cardDeck(x)?.title).filter(Boolean))];
            let names = decks.length > 2 ? `${decks.slice(0, 2).join(', ')} and ${decks.length - 2} more` : decks.join(', ');
            let first = this.queue.next.length ? `${this.queue.next.length} review next first · ` : '';
            return `${first}${this.queue.due.length} reviews, ${this.queue.fresh.length} new · ${names} · about ${Math.max(2, Math.round(this.dueCount * 0.5))} min`;
        },
        dateLabel() { return new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }); },
        headline() {
            if (!this.store.cards.length) return 'Start with something you learned.';
            if (this.dueCount == 0) return 'All caught up. Come back tomorrow.';
            return `${this.numberWord(this.minutes)} minutes to keep what you learned.`;
        },
        /* typing (or speaking) vs flipping, from the decks' defaultRecallType */
        recallMode() {
            let decks = this.store.decks;
            return decks.length && decks.every(x => x.defaultRecallType == 'flipping') ? 'flipping' : 'typing';
        },
        topics() {
            let today = this.store.today;
            return this.store.decks.map(deck => {
                let cards = this.store.cardsInDeck(deck.id);
                let ids = new Set(cards.map(x => x.id));
                return {
                    deck,
                    color: deckColor(deck, this.store.decks),
                    cards: cards.length,
                    retention: retention(this.store.recentReviews.filter(x => ids.has(x.idCard))),
                    fading: fading(cards, today).length,
                };
            });
        },
        soonest() { return fading(this.store.cards, this.store.today, 3650).slice(0, 3); },
        buckets() { return bucketCounts(this.store.cards); },
        learnedCount() { return this.store.cards.filter(x => !isNew(x) && x.schedule.intervalDays >= LEARNED_DAYS).length; },
    },
    methods: {
        dueLabel(card) { return dueLabel(card, this.store.today); },
        /* Sets every deck's default (a deck's own default can differ; Topics sets one deck) */
        setRecallMode(mode) {
            for (let deck of this.store.decks) {
                let isSame = mode == 'flipping' ? deck.defaultRecallType == 'flipping' : deck.defaultRecallType != 'flipping';
                if (!isSame) this.store.saveDeck({ ...deck, defaultRecallType: mode });
            }
        },
        numberWord(n) {
            let w = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
            return w[n] ?? String(n);
        },
        onKey(e) {
            if (e.key == 'Enter' && !/INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName) && this.dueCount > 0) this.$emit('begin');
        },
    },
}
</script>

<style scoped>
.cols { display: grid; grid-template-columns: minmax(0, 1fr) 440px; gap: 64px; align-items: start; }
@container (max-width: 1150px) { .cols { grid-template-columns: minmax(0, 1fr); gap: 32px; } }
.session { display: flex; flex-direction: column; gap: 16px; }
.headline { font-size: 44px; line-height: 50px; font-weight: 500; margin: 0; max-width: 640px; }
.steps { display: flex; flex-direction: column; gap: 10px; padding: 12px 0 8px; }
.step { display: flex; align-items: center; gap: 16px; padding: 18px 20px; border-radius: 8px; background: var(--rc-card); border: 1px solid var(--rc-line); }
.step .num { width: 32px; height: 32px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 700; background: var(--rc-paper); border: 1px solid var(--rc-line); color: var(--rc-soft); flex: none; }
.step .text { flex: 1; min-width: 0; }
.step .title { font-size: 19px; font-weight: 500; }
.step .meta { font-size: 13px; color: var(--rc-soft); }
.step .status { font-size: 12px; font-weight: 600; letter-spacing: .04em; color: var(--rc-faint); }
.step.current { background: var(--rc-blue-soft); border: 2px solid var(--rc-blue); }
.step.current .num { background: var(--rc-blue); color: #fff; border: 0; }
.step.current .status { color: var(--rc-blue); }
.step.done .num { background: var(--rc-green); color: #fff; border: 0; }
.step.done .title { color: var(--rc-soft); }
.step.done .status { color: var(--rc-green); }
.step.soon { opacity: .6; }
.up-first { display: flex; flex-direction: column; gap: 6px; padding: 12px 16px; border-radius: 8px; background: var(--rc-yellow-soft); }
.up-first .rc-caps { color: var(--rc-ink); }
.up-item { display: flex; align-items: center; gap: 8px; font-size: 15px; }
.up-item span { flex: 1; min-width: 0; }
.unflag { border: 0; background: transparent; color: var(--rc-faint); padding: 2px 4px; }
.unflag:hover { color: var(--rc-ink); }
.cta { display: flex; align-items: center; gap: 12px; }
.or { font-size: 13px; color: var(--rc-soft); }
.pref { display: flex; align-items: center; gap: 12px; font-size: 13px; font-weight: 500; color: var(--rc-soft); padding-top: 4px; }
.faint { font-size: 12px; font-weight: 400; color: var(--rc-faint); }
.memory { padding: 24px; display: flex; flex-direction: column; gap: 14px; }
.memory h3 { font-size: 22px; font-weight: 500; margin: 0; }
.memory-head { display: flex; align-items: center; gap: 8px; }
.info { border: 0; background: transparent; color: var(--rc-faint); font-size: 14px; padding: 2px; line-height: 1; }
.info:hover, .info.open { color: var(--rc-blue); }
.info-note { margin: -4px 0 0; font-size: 13px; line-height: 19px; color: var(--rc-soft); background: var(--rc-paper); border-radius: 6px; padding: 10px 12px; }
.topic { display: flex; flex-direction: column; gap: 8px; }
.pct { font-size: 14px; font-weight: 600; }
.track { height: 8px; border-radius: 99px; background: var(--rc-paper); overflow: hidden; }
.track i { display: block; height: 100%; border-radius: 99px; }
.note { font-size: 13px; color: var(--rc-soft); }
.memory hr { border: 0; border-top: 1px solid var(--rc-line); opacity: 1; margin: 2px 0; }
.fade { display: flex; align-items: center; gap: 10px; }
.fade .q { flex: 1; font-size: 15px; min-width: 0; }
.fade .when { font-size: 12px; font-weight: 500; color: var(--rc-amber); white-space: nowrap; }
.learned { font-size: 12px; font-weight: 500; color: var(--rc-green); }
</style>
