<template>
    <!-- R2 · Recall first (4626-2239), R2b · Show and self-grade (4691-4726), R3 · Compare + grade (4626-2308),
         then Say it back and done -->
    <div class="rc-body center">
        <div class="bar">
            <span class="step-label">{{ stepLabel }}</span>
            <div class="segments">
                <i v-for="n in segments" :key="n" :class="segmentClass(n)"></i>
            </div>
            <button class="rc-quiet" @click="$emit('exit')">Exit</button>
        </div>

        <div v-if="!isPicked && card && card.reviewNextAt && phase != 'done' && phase != 'say'" class="picked">
            <span class="picked-tag"><i class="fa-solid fa-forward-step"></i> Review next · {{ nextIds.indexOf(card.id) + 1 }} of {{ nextIds.length }}</span>
            <span>You set this one. Grading it clears the flag.</span>
        </div>
        <div v-if="isPicked && card && phase != 'done'" class="picked">
            <span class="picked-tag">{{ practice ? 'Picked · practice only' : 'Picked · early review' }}</span>
            <span>{{ pickedNote }}</span>
        </div>

        <!-- Recall -->
        <template v-if="phase == 'recall' && card">
            <div class="rc-card rc-shadow panel">
                <div class="meta">
                    <span class="rc-topic"><span class="rc-dot" :style="{ background: color }"></span>{{ deck?.title }}</span>
                    <span class="seen">{{ seenText }}</span>
                </div>
                <h1 class="rc-serif q">{{ card.front }}</h1>
                <template v-if="mode == 'typing'">
                    <div class="answer" :class="{ listening }">
                        <div class="rc-caps blue">{{ listening ? 'Listening…' : 'Your answer' }}</div>
                        <textarea ref="answer" v-model="answer" rows="2" placeholder="Type what you remember, or hold Space to speak"
                                  @keydown.enter.exact.prevent="check"></textarea>
                    </div>
                    <div class="acts">
                        <button class="rc-btn small" :disabled="!canSpeak" :title="canSpeak ? '' : 'Speech isn’t available in this browser'"
                                @mousedown.prevent="startSpeaking" @mouseup="stopSpeaking" @mouseleave="stopSpeaking">
                            <i class="fa-solid fa-microphone"></i>{{ listening ? 'Listening…' : 'Hold to speak' }}<span class="rc-kbd">Space</span>
                        </button>
                        <span class="flex-grow-1"></span>
                        <button class="rc-quiet" @click="dontKnow">I don't know</button>
                        <button class="rc-btn small" @click="justShow">Just show the answer<span class="rc-kbd">S</span></button>
                        <button class="rc-btn dark" @click="check">Check my answer<span class="rc-kbd">Enter</span></button>
                    </div>
                </template>
                <template v-else>
                    <div class="acts">
                        <button class="rc-quiet" @click="setMode('typing')">Type or speak instead</button>
                        <span class="flex-grow-1"></span>
                        <button class="rc-btn dark" @click="justShow">Show the answer<span class="rc-kbd">Space</span></button>
                    </div>
                </template>
            </div>
        </template>

        <!-- Compare + grade (typed or spoken) and Show + self-grade (flipped) -->
        <template v-else-if="(phase == 'compare' || phase == 'reveal') && card">
            <div class="rc-card rc-shadow panel">
                <h2 class="rc-serif q small">{{ card.front }}</h2>
                <div class="two">
                    <div v-if="phase == 'compare'" class="col said">
                        <div class="rc-caps">{{ recallType == 'speaking' ? 'You said' : 'You wrote' }}</div>
                        <p class="rc-serif">
                            <template v-if="answer.trim()"><span v-for="(p, i) in saidParts" :key="i" :class="{ hit: p.hit }">{{ p.text }}</span></template>
                            <span v-else class="nothing">Nothing: you didn't know this one</span>
                        </p>
                    </div>
                    <div class="col card-col">
                        <div class="rc-caps">{{ phase == 'compare' ? 'The card' : 'The answer' }}</div>
                        <p class="rc-serif">
                            <span v-for="(p, i) in cardParts" :key="i" :class="{ hit: p.hit }">{{ p.text }}</span>
                        </p>
                    </div>
                </div>
                <div v-if="phase == 'compare' && answer.trim()" class="missed">
                    <span>You matched {{ comparison.matched.length }} of {{ comparison.ideas.length }} ideas.</span>
                    <template v-if="comparison.missed.length">
                        <span>Missed:</span>
                        <span v-for="(m, i) in comparison.missed.slice(0, 3)" :key="i" class="pill">{{ shorten(m.text) }}</span>
                    </template>
                </div>
                <div v-if="phase == 'reveal'" class="prompt">How well did you know it before you saw the answer?</div>
            </div>
            <div class="rc-grades wide">
                <button v-for="g in grades" :key="g.rating" class="rc-grade" :class="[g.cls, { suggested: phase == 'compare' && g.rating == comparison.suggested }]"
                        :disabled="isBusy" @click="grade(g.rating)">
                    <span class="flex-grow-1"><span class="g-label">{{ g.label }}</span><span class="g-int">{{ g.interval }}</span></span>
                    <span class="rc-kbd">{{ g.key }}</span>
                </button>
            </div>
            <div class="hint">
                <template v-if="phase == 'compare'">Suggested: {{ suggestedLabel }}. Matching is a simple word check, not AI. Grading is yours; the suggestion never submits.</template>
                <template v-else>Forgot = Again, Shaky = Hard, Got it = Good on the same scheduler. Press 1–3, or ⌘Z to undo.</template>
                <button v-if="history.length" class="rc-quiet undo" :disabled="isBusy" @click="undo">Undo last</button>
            </div>
        </template>

        <!-- Say it back -->
        <template v-else-if="phase == 'say' && sayCard">
            <div class="rc-card rc-shadow panel">
                <div class="rc-caps">Explain it out loud, in your own words, as if to a friend</div>
                <h1 class="rc-serif q">{{ sayCard.front }}</h1>
                <template v-if="!sayRevealed">
                    <div class="answer" :class="{ listening }">
                        <div class="rc-caps blue">{{ listening ? 'Listening…' : 'Your explanation' }}</div>
                        <textarea ref="answer" v-model="answer" rows="4" placeholder="Hold Space to speak, or type"></textarea>
                    </div>
                    <div class="acts">
                        <button class="rc-btn small" :disabled="!canSpeak" @mousedown.prevent="startSpeaking" @mouseup="stopSpeaking" @mouseleave="stopSpeaking">
                            <i class="fa-solid fa-microphone"></i>{{ listening ? 'Listening…' : 'Hold to speak' }}<span class="rc-kbd">Space</span>
                        </button>
                        <span class="flex-grow-1"></span>
                        <button class="rc-quiet" @click="phase = 'done'">Skip</button>
                        <button class="rc-btn dark" @click="sayRevealed = true">Show the card</button>
                    </div>
                </template>
                <template v-else>
                    <div class="two">
                        <div class="col said">
                            <div class="rc-caps">You explained</div>
                            <p class="rc-serif">
                                <template v-if="answer.trim()"><span v-for="(p, i) in sayParts.said" :key="i" :class="{ hit: p.hit }">{{ p.text }}</span></template>
                                <span v-else class="nothing">Nothing yet</span>
                            </p>
                        </div>
                        <div class="col card-col">
                            <div class="rc-caps">The card</div>
                            <p class="rc-serif"><span v-for="(p, i) in sayParts.card" :key="i" :class="{ hit: p.hit }">{{ p.text }}</span></p>
                        </div>
                    </div>
                    <div class="acts">
                        <span class="note">You covered {{ sayComparison.matched.length }} of {{ sayComparison.ideas.length }} ideas. Not saved yet: explanations need somewhere to live (see the report).</span>
                        <span class="flex-grow-1"></span>
                        <button class="rc-btn dark" @click="phase = 'done'">Finish</button>
                    </div>
                </template>
            </div>
        </template>

        <!-- Done -->
        <template v-else-if="phase == 'done' || isEmpty">
            <div class="done">
                <div class="check"><i class="fa-solid fa-check"></i></div>
                <h1 class="rc-serif">{{ isPicked ? 'Done' : isEmpty ? 'Nothing due right now' : 'Done for today' }}</h1>
                <p v-if="isPicked">You reviewed {{ done }} picked card{{ done == 1 ? '' : 's' }}{{ practice ? ' for practice: no due dates changed.' : '.' }}</p>
                <p v-else>{{ isEmpty ? 'Come back tomorrow, or capture new cards.' : `You recalled ${store.todayRecord.reviews} cards today. See you tomorrow.` }}</p>
                <button class="rc-btn dark" @click="$emit('exit')">{{ isPicked ? 'Back to Topics' : 'Back to Today' }}</button>
            </div>
        </template>
    </div>
</template>

<script>
import { useFlashcardStore } from '@/store/flashcardStore'
import { deckColor, isNew, shortDate } from '@/model/flashcards/flashcardSchedule'
import { GRADES, gradeInterval, compareAnswer, highlight } from '@/model/flashcards/recall'

const SpeechRecognition = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;

export default {
    name: 'RecallSession',
    props: {
        /* Deck id, or null for all decks */
        idDeck: { type: Number, default: null },
        /* Picked cards (Topics › List): review just these, in this order, due or not */
        cardIds: { type: Array, default: null },
        /* Practice only: grades are logged but don't change the cards' schedules */
        practice: { type: Boolean, default: false },
    },
    emits: ['exit'],
    data: function () {
        return {
            store: useFlashcardStore(),
            idSession: null,
            queue: [],
            total: 0,
            done: 0,
            history: [],
            phase: 'recall',     // recall | compare | reveal | say | done
            mode: 'typing',      // typing | flipping: how this card is being recalled
            answer: '',
            usedSpeech: false,
            listening: false,
            recognition: null,
            isBusy: false,
            shownAt: Date.now(),
            ratedThisSession: [], // { id, rating }
            sayCard: null,
            sayRevealed: false,
            nextIds: [],          // cards that started the session flagged to review next
            canSpeak: !!SpeechRecognition,
        }
    },
    created: async function () {
        let ids;
        if (this.isPicked) {
            ids = this.cardIds.filter(id => this.store.cards.some(x => x.id == id));
        } else {
            // Review next cards first, then deck by deck in deck order (or mixed, with Mix decks on)
            this.nextIds = this.store.buildQueue(this.idDeck).next.map(x => x.id);
            ids = this.store.sessionQueue(this.idDeck);
        }
        this.queue = ids;
        this.total = ids.length;
        this.startCard();
        if (ids.length) this.idSession = await this.store.startSession(this.idDeck, this.isPicked ? 'picked' : 'due');
    },
    mounted() {
        window.addEventListener('keydown', this.onKeyDown);
        window.addEventListener('keyup', this.onKeyUp);
    },
    beforeUnmount() {
        window.removeEventListener('keydown', this.onKeyDown);
        window.removeEventListener('keyup', this.onKeyUp);
        this.stopSpeaking();
        this.store.endSession(this.idSession);
    },
    computed: {
        card() { return this.store.cards.find(x => x.id == this.queue[0]); },
        isPicked() { return Array.isArray(this.cardIds); },
        pickedNote() {
            if (this.practice) return 'Grades are saved but won\u2019t change when cards are due.';
            let s = this.card?.schedule;
            if (!s || !s.reps) return 'A new card: grading it starts its schedule.';
            if (s.dueDate <= this.store.today) return 'Due today anyway. Grades reschedule it as usual.';
            return `Not due until ${shortDate(s.dueDate)}. Grades reschedule it as usual.`;
        },
        deck() { return this.card && this.store.cardDeck(this.card); },
        color() { return deckColor(this.deck, this.store.decks); },
        isEmpty() { return this.total == 0; },
        stepLabel() {
            if (this.isPicked) return this.phase == 'done' ? 'Picked cards · done' : `Picked cards · ${Math.min(this.done + 1, this.total)} of ${this.total}`;
            return this.phase == 'say' ? 'Step 2 of 2 · Say it back' : this.phase == 'done' ? 'Session done' : 'Step 1 of 2 · Recall';
        },
        segments() { return Math.max(this.total, 1); },
        seenText() {
            if (!this.card || isNew(this.card)) return 'new card';
            let s = this.card.schedule;
            let last = s.lastReviewedAt ? ` · last ${shortDate(s.lastReviewedAt.slice(0, 10))}` : '';
            return `seen ${s.reps} time${s.reps == 1 ? '' : 's'}${last}`;
        },
        recallType() {
            if (this.phase == 'reveal' || this.mode == 'flipping') return 'flipping';
            return this.usedSpeech ? 'speaking' : 'typing';
        },
        comparison() { return compareAnswer(this.answer, this.card?.back || ''); },
        saidParts() { return highlight(this.answer, this.comparison.shared); },
        cardParts() { return this.phase == 'compare' ? highlight(this.card.back, this.comparison.shared) : [{ text: this.card.back, hit: false }]; },
        suggestedLabel() {
            let g = GRADES.find(x => x.rating == this.comparison.suggested).label;
            if (!this.answer.trim()) return `${g} (nothing to compare)`;
            return `${g} (${this.comparison.missed.length ? `you missed ${this.comparison.missed.length} idea${this.comparison.missed.length == 1 ? '' : 's'}` : 'you matched every idea'})`;
        },
        grades() {
            return GRADES.map(g => {
                let interval = gradeInterval(this.card, g.rating);
                if (this.practice) interval = interval == 'again this session' ? 'again this session · practice' : 'practice: due date stays';
                return { ...g, interval };
            });
        },
        sayComparison() { return compareAnswer(this.answer, this.sayCard?.back || ''); },
        sayParts() {
            return {
                said: highlight(this.answer, this.sayComparison.shared),
                card: highlight(this.sayCard?.back || '', this.sayComparison.shared),
            };
        },
    },
    methods: {
        segmentClass(n) {
            if (this.phase == 'say' || this.phase == 'done') return 'seg-done';
            return n <= this.done ? 'seg-done' : n == this.done + 1 ? 'seg-current' : '';
        },
        startCard() {
            this.answer = '';
            this.usedSpeech = false;
            this.phase = 'recall';
            this.mode = this.deck?.defaultRecallType == 'flipping' ? 'flipping' : 'typing';
            this.shownAt = Date.now();
            if (!this.card && this.total) this.finishRecall();
            else this.$nextTick(() => this.$refs.answer?.focus());
        },
        setMode(mode) {
            this.mode = mode;
            this.$nextTick(() => this.$refs.answer?.focus());
        },
        check() {
            this.stopSpeaking();
            if (!this.answer.trim()) { this.dontKnow(); return; }
            this.phase = 'compare';
        },
        dontKnow() {
            this.stopSpeaking();
            this.answer = '';
            this.phase = 'compare';
        },
        justShow() {
            this.stopSpeaking();
            this.phase = 'reveal';
        },
        async grade(rating) {
            if (!this.card || this.isBusy) return;
            this.isBusy = true;
            let previous = JSON.parse(JSON.stringify(this.card));
            let snapshot = { queue: [...this.queue], done: this.done, total: this.total, rated: [...this.ratedThisSession] };
            let answerText = this.recallType == 'flipping' ? null : (this.answer.trim() || null);
            let result = await this.store.rateCard(previous.id, this.idSession, rating, Date.now() - this.shownAt, this.recallType, answerText, this.practice);
            this.isBusy = false;
            if (!result) return;
            this.history.push({ idCardReview: result.idCardReview, previous, ...snapshot });
            this.ratedThisSession.push({ id: previous.id, rating });
            this.queue.shift();
            if (result.isAgain) {
                this.queue.splice(Math.min(this.queue.length, 3), 0, previous.id);
                this.total++;
            }
            this.done++;
            this.startCard();
        },
        async undo() {
            let h = this.history.pop();
            if (!h || this.isBusy) return;
            this.isBusy = true;
            let card = await this.store.undoReview(h.idCardReview, h.previous, this.practice);
            this.isBusy = false;
            if (!card) { this.history.push(h); return; }
            this.queue = h.queue;
            this.done = h.done;
            this.total = h.total;
            this.ratedThisSession = h.rated;
            this.sayCard = null;
            this.startCard();
        },
        /* Say it back: a card you were shaky on this session, else the last one you rated */
        finishRecall() {
            if (this.isPicked) { this.phase = 'done'; return; }
            let pick = [...this.ratedThisSession].reverse().find(x => x.rating == 2) || this.ratedThisSession[this.ratedThisSession.length - 1];
            this.sayCard = pick ? this.store.cards.find(x => x.id == pick.id) : null;
            this.answer = '';
            this.sayRevealed = false;
            this.phase = this.sayCard ? 'say' : 'done';
        },
        shorten(text) { return text.length > 48 ? text.slice(0, 46).trim() + '…' : text; },

        startSpeaking() {
            if (!SpeechRecognition || this.listening) return;
            let recognition = new SpeechRecognition();
            recognition.continuous = true;
            recognition.interimResults = false;
            recognition.lang = navigator.language || 'en-US';
            recognition.onresult = (e) => {
                for (let i = e.resultIndex; i < e.results.length; i++) {
                    if (!e.results[i].isFinal) continue;
                    let text = e.results[i][0].transcript.trim();
                    if (text) this.answer = (this.answer.trim() ? this.answer.trim() + ' ' : '') + text;
                    this.usedSpeech = true;
                }
            };
            recognition.onend = () => { this.listening = false; };
            recognition.onerror = () => { this.listening = false; };
            this.recognition = recognition;
            this.listening = true;
            try { recognition.start(); } catch { this.listening = false; }
        },
        stopSpeaking() {
            if (this.recognition && this.listening) this.recognition.stop();
        },
        onKeyDown(e) {
            let inField = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
            if ((e.metaKey || e.ctrlKey) && e.key == 'z' && !inField) { e.preventDefault(); this.undo(); return; }
            if (this.phase == 'recall') {
                if (this.mode == 'flipping' && (e.key == ' ' || e.key == 'Enter')) { e.preventDefault(); this.justShow(); return; }
                if (inField) return;
                if (e.key == ' ' && !e.repeat) { e.preventDefault(); this.startSpeaking(); }
                else if (e.key == 's' || e.key == 'S') { e.preventDefault(); this.justShow(); }
                else if (e.key == 'Enter') { e.preventDefault(); this.check(); }
            } else if (this.phase == 'compare' || this.phase == 'reveal') {
                if (['1', '2', '3'].includes(e.key)) { e.preventDefault(); this.grade(Number(e.key)); }
            } else if (this.phase == 'say' && !this.sayRevealed && !inField && e.key == ' ' && !e.repeat) {
                e.preventDefault(); this.startSpeaking();
            }
        },
        onKeyUp(e) {
            if (e.key == ' ') this.stopSpeaking();
        },
    },
}
</script>

<style scoped>
.center { align-items: center; }
.bar, .panel, .wide { width: 100%; max-width: 900px; }
.bar { display: flex; align-items: center; gap: 16px; }
.step-label { font-size: 13px; font-weight: 600; color: var(--rc-soft); white-space: nowrap; }
.segments { flex: 1; display: flex; gap: 4px; }
.segments i { flex: 1; height: 4px; border-radius: 2px; background: var(--rc-line); }
.segments i.seg-done { background: var(--rc-ink); }
.segments i.seg-current { background: var(--rc-blue); }
.panel { padding: 40px 48px; display: flex; flex-direction: column; gap: 20px; }
.meta { display: flex; align-items: center; gap: 10px; }
.seen { font-size: 12px; color: var(--rc-faint); }
.q { font-size: 40px; line-height: 48px; font-weight: 500; margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.q.small { font-size: 28px; line-height: 34px; }
.answer { display: flex; flex-direction: column; gap: 8px; padding: 16px 18px; border-radius: 8px; background: var(--rc-paper); border: 2px solid var(--rc-blue); }
.answer.listening { border-color: var(--rc-red); }
.answer textarea { border: 0; background: transparent; outline: none; resize: vertical; font-family: var(--rc-serif); font-size: 18px; line-height: 26px; color: var(--rc-ink); }
.blue { color: var(--rc-blue); }
.acts { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 24px; }
@container (max-width: 800px) { .two, .rc-grades { grid-template-columns: minmax(0, 1fr); } .panel { padding: 28px 24px; } .q { font-size: 30px; line-height: 36px; } }
.col { padding: 20px; border-radius: 8px; display: flex; flex-direction: column; gap: 10px; }
.col.said { background: var(--rc-paper); }
.col.card-col { background: var(--rc-blue-soft); }
.two > .col:only-child { grid-column: 1 / -1; }
.col p { margin: 0; font-size: 18px; line-height: 28px; white-space: pre-wrap; overflow-wrap: anywhere; }
.hit { color: var(--rc-blue); font-weight: 600; text-decoration: underline; }
.nothing { color: var(--rc-faint); font-style: italic; }
.missed { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 14px; font-weight: 500; color: var(--rc-soft); }
.pill { background: var(--rc-yellow); color: var(--rc-ink); border-radius: 99px; padding: 4px 10px; font-size: 13px; font-weight: 600; }
.prompt { font-size: 15px; font-weight: 500; color: var(--rc-soft); }
.hint { font-size: 13px; color: var(--rc-soft); display: flex; gap: 12px; align-items: center; }
.undo { font-size: 13px; text-decoration: underline; }
.note { font-size: 13px; color: var(--rc-soft); max-width: 520px; }
.picked { width: 100%; max-width: 900px; display: flex; align-items: center; gap: 10px; font-size: 13px; color: var(--rc-soft); }
.picked-tag { background: var(--rc-yellow-soft); color: var(--rc-ink); border-radius: 99px; padding: 4px 10px; font-size: 11px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; }
.done { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 48px 24px; text-align: center; }
.check { width: 64px; height: 64px; border-radius: 50%; background: var(--rc-green-soft); color: var(--rc-green); display: flex; align-items: center; justify-content: center; font-size: 26px; }
.done h1 { font-size: 48px; font-weight: 500; margin: 0; }
.done p { font-size: 17px; color: var(--rc-soft); margin: 0 0 8px; }
</style>
