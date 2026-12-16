<template>
    <!-- 2 · Review — question (4622-726), 3 · answer + rating (4622-820), 4 · Session done (4623-702) -->
    <div class="rev">
        <div class="fc-header">
            <div class="flex-grow-1">
                <div class="fc-crumb">Flashcards · Review</div>
                <h2>{{ deckTitle }}</h2>
            </div>
        </div>
        <div class="bar"><i :style="{ width: progress + '%' }"></i></div>

        <template v-if="!isDone">
            <div class="meta">
                <span class="flex-grow-1">{{ isStarting ? '' : `${queue.length} left` }}</span>
                <button class="fc-btn secondary" :disabled="!history.length || isBusy" @click="undo"><i class="fa-solid fa-rotate-left"></i>Undo</button>
                <button class="fc-btn secondary" @click="endSession"><i class="fa-solid fa-xmark"></i>End session</button>
            </div>

            <div v-if="card" class="flash">
                <div><span class="fc-tag"><span class="fc-dot" :style="{ background: color }"></span>{{ cardDeckTitle }}{{ cardIsNew ? ' · new' : '' }}</span></div>
                <div class="q">{{ card.front }}</div>
                <template v-if="isRevealed">
                    <hr />
                    <div class="a">{{ card.back }}</div>
                </template>
            </div>

            <button v-if="card && !isRevealed" class="show" @click="reveal">Show answer</button>
            <div v-else-if="card" class="acts">
                <button v-for="r in ratings" :key="r.value" class="rate" :class="r.cls" :disabled="isBusy" @click="rate(r.value)">
                    <span class="top"><span class="rate-label">{{ r.label }}</span><span class="key">{{ r.key }}</span></span>
                    <span class="interval">{{ r.interval }}</span>
                </button>
            </div>
            <div class="hint">Keys: Space shows the answer, 1 to 4 rate it, ⌘Z undoes.</div>
        </template>

        <template v-else>
            <div class="done">
                <div class="check"><i class="fa-solid fa-check"></i></div>
                <h1>Done for today</h1>
                <p>You reviewed {{ store.todayRecord.reviews }} cards today. See you tomorrow.</p>
                <button class="fc-btn primary large" @click="$emit('back')"><i class="fa-solid fa-arrow-left"></i>Back to Today</button>
            </div>
            <!-- Placeholder for the next step: a short "say it back" recall prompt -->
            <div class="say">
                <div class="d-flex align-items-center gap-2">
                    <span class="mic"><i class="fa-solid fa-microphone"></i></span>
                    <span class="flex-grow-1 say-title">Say it back</span>
                    <span class="fc-tag soon">COMING NEXT</span>
                </div>
                <p v-if="lastCard">Explain one card from today out loud, in your own words, as if to a friend: “{{ lastCard.front }}”</p>
            </div>
        </template>
    </div>
</template>

<script>
import { useFlashcardStore } from '@/store/flashcardStore'
import { RATINGS, schedule, formatInterval, deckColor, isNew } from '@/model/flashcards/flashcardSchedule'

export default {
    name: 'FlashcardsReview',
    props: {
        /* Deck id, or null for all decks */
        idDeck: { type: Number, default: null },
    },
    emits: ['back'],
    data: function () {
        return {
            store: useFlashcardStore(),
            idSession: null,
            queue: [],          // card ids still to review; the first is showing
            total: 0,
            done: 0,
            history: [],        // for Undo: { idCardReview, previous, queue, done, total }
            isRevealed: false,
            isBusy: false,
            isStarting: true,
            shownAt: Date.now(),
            lastCard: null,
        }
    },
    created: async function () {
        let q = this.store.buildQueue(this.idDeck);
        let ids = [...q.due, ...q.fresh].map(x => x.id);
        // Light shuffle so decks interleave
        for (let i = ids.length - 1; i > 0; i--) {
            let j = Math.floor(Math.random() * (i + 1));
            [ids[i], ids[j]] = [ids[j], ids[i]];
        }
        this.queue = ids;
        this.total = ids.length;
        this.isStarting = false;
        this.shownAt = Date.now();
        this.idSession = await this.store.startSession(this.idDeck);
    },
    mounted() {
        window.addEventListener('keydown', this.onKey);
    },
    beforeUnmount() {
        window.removeEventListener('keydown', this.onKey);
        this.store.endSession(this.idSession);
    },
    computed: {
        card() { return this.store.cards.find(x => x.id == this.queue[0]); },
        isDone() { return !this.isStarting && this.queue.length == 0; },
        progress() { return this.isDone ? 100 : this.total ? Math.round(this.done / this.total * 100) : 0; },
        deckTitle() { return this.idDeck == null ? 'All decks' : this.store.getDeck(this.idDeck)?.title; },
        cardDeck() { return this.card && this.store.cardDeck(this.card); },
        cardDeckTitle() { return this.cardDeck?.title ?? ''; },
        cardIsNew() { return this.card && isNew(this.card); },
        color() { return deckColor(this.cardDeck, this.store.decks); },
        ratings() {
            return RATINGS.map(r => {
                let next = schedule(this.card?.schedule, r.value);
                return { ...r, interval: formatInterval(next.intervalDays, next.isAgain) };
            });
        },
    },
    methods: {
        reveal() {
            if (this.card) this.isRevealed = true;
        },
        async rate(rating) {
            if (!this.card || !this.isRevealed || this.isBusy) return;
            this.isBusy = true;
            let previous = JSON.parse(JSON.stringify(this.card));
            let snapshot = { queue: [...this.queue], done: this.done, total: this.total };
            let result = await this.store.rateCard(previous.id, this.idSession, rating, Date.now() - this.shownAt);
            this.isBusy = false;
            if (!result) return;
            this.history.push({ idCardReview: result.idCardReview, previous, ...snapshot });
            this.lastCard = previous;
            this.queue.shift();
            if (result.isAgain) {
                // See it again a few cards later
                this.queue.splice(Math.min(this.queue.length, 3), 0, previous.id);
                this.total++;
            }
            this.done++;
            this.next();
        },
        async undo() {
            let h = this.history.pop();
            if (!h || this.isBusy) return;
            this.isBusy = true;
            let card = await this.store.undoReview(h.idCardReview, h.previous);
            this.isBusy = false;
            if (!card) { this.history.push(h); return; }
            this.queue = h.queue;
            this.done = h.done;
            this.total = h.total;
            this.next();
        },
        next() {
            this.isRevealed = false;
            this.shownAt = Date.now();
        },
        endSession() {
            this.$emit('back');
        },
        onKey(e) {
            if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
            if ((e.metaKey || e.ctrlKey) && e.key == 'z') { e.preventDefault(); this.undo(); return; }
            if (!this.card) return;
            if ((e.key == ' ' || e.key == 'Enter') && !this.isRevealed) { e.preventDefault(); this.reveal(); }
            else if (['1', '2', '3', '4'].includes(e.key) && this.isRevealed) { e.preventDefault(); this.rate(Number(e.key)); }
        },
    },
}
</script>

<style scoped>
.rev { width: 100%; max-width: 760px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; }
.bar { height: 8px; border-radius: 99px; background: var(--fc-line); overflow: hidden; }
.bar i { display: block; height: 100%; background: var(--fc-teal); transition: width .2s; }
.meta { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 500; color: var(--fc-mute); }
.flash {
    background: #fff; border: 1px solid var(--fc-line); border-radius: 20px; padding: 40px; min-height: 340px;
    display: flex; flex-direction: column; gap: 16px; box-shadow: 0 12px 32px rgba(0, 0, 0, .08);
}
.q { font-size: 30px; font-weight: 600; line-height: 36px; white-space: pre-wrap; overflow-wrap: anywhere; }
.flash hr { border: 0; border-top: 2px dashed var(--fc-line); opacity: 1; margin: 6px 0; }
.a { font-size: 18px; line-height: 27px; white-space: pre-wrap; overflow-wrap: anywhere; }
.show {
    height: 62px; border-radius: 12px; border: 1px solid var(--fc-line); background: #fff; font-size: 18px; font-weight: 600;
    box-shadow: 0 4px 16px rgba(0, 0, 0, .06);
}
.show:hover { background: var(--fc-seg); }
.acts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.rate {
    display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 12px 8px 11px; border-radius: 10px;
    background: #fff; border: 0; border-bottom: 4px solid; box-shadow: 0 4px 16px rgba(0, 0, 0, .06);
}
.rate:hover:not(:disabled) { background: var(--fc-seg); }
.rate .top { display: flex; align-items: center; gap: 6px; }
.rate-label { font-size: 15px; font-weight: 600; }
.key { background: var(--fc-seg); border-radius: 4px; padding: 1px 5px; font-size: 10px; font-weight: 600; color: var(--fc-mute); }
.interval { font-size: 13px; color: var(--fc-mute); }
.rate.again { border-color: var(--fc-again); } .rate.again .rate-label { color: var(--fc-again); }
.rate.hard { border-color: var(--fc-hard); } .rate.hard .rate-label { color: var(--fc-hard); }
.rate.good { border-color: var(--fc-good); } .rate.good .rate-label { color: var(--fc-good); }
.rate.easy { border-color: var(--fc-easy); } .rate.easy .rate-label { color: var(--fc-easy); }
.hint { font-size: 13px; color: var(--fc-mute); }

.done { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 48px 24px 40px; text-align: center; }
.check { width: 64px; height: 64px; border-radius: 50%; background: var(--fc-teal-soft); color: var(--fc-teal); display: flex; align-items: center; justify-content: center; font-size: 26px; }
.done h1 { font-size: 48px; font-weight: 700; margin: 0; }
.done p { font-size: 17px; color: var(--fc-mute); margin: 0 0 8px; }
.say { background: #fff; border: 1px dashed var(--fc-mute2); border-radius: 16px; padding: 24px; display: flex; flex-direction: column; gap: 12px; }
.say p { margin: 0; font-size: 15px; line-height: 22px; color: var(--fc-mute); }
.say-title { font-size: 16px; font-weight: 600; }
.mic { width: 32px; height: 32px; border-radius: 8px; background: var(--fc-seg); display: inline-flex; align-items: center; justify-content: center; color: var(--fc-mute); }
.soon { font-size: 10px; letter-spacing: .06em; color: var(--fc-mute); }
</style>
