<template>
    <!-- R6 · Topic map (4627-2308). Until cards have links and ideas, the "map" shows each card as a node coloured by
         memory strength, without the lines between them -->
    <div class="rc-body">
        <div class="d-flex gap-2 flex-wrap">
            <button class="rc-topic pick" :class="{ selected: deckID == -1 }" @click="select(-1)"><i class="fa-solid fa-layer-group"></i>All decks</button>
            <button v-for="d in store.decks" :key="d.id" class="rc-topic pick" :class="{ selected: d.id == deckID }" @click="select(d.id)">
                <span class="rc-dot" :style="{ background: color(d) }"></span>{{ d.title }}
            </button>
            <button class="rc-topic pick" :class="{ selected: deckID == 0 }" @click="newTopic"><i class="fa-solid fa-plus"></i>New topic</button>
        </div>

        <RecallDecks v-if="deckID == -1" @open="select" />

        <template v-else-if="deck || deckID == 0">
            <div class="head">
                <div class="flex-grow-1">
                    <div class="rc-caps">Topic{{ goal ? ` · Goal: ${goal.text}` : '' }}</div>
                    <h1 class="rc-serif">{{ deck ? deck.title : 'New topic' }}</h1>
                </div>
                <button v-if="deck" class="rc-btn" @click="editing = !editing">{{ editing ? 'Close' : 'Edit topic' }}</button>
                <button v-if="deck" class="rc-btn dark" :disabled="!dueCount" @click="$emit('review', deck.id)">Review {{ dueCount }} due</button>
            </div>

            <form v-if="editing || deckID == 0" class="rc-card form" @submit.prevent="saveDeck">
                <div class="grid2">
                    <label><span class="rc-caps">Title</span><input class="rc-input" v-model="form.title" required /></label>
                    <label><span class="rc-caps">Linked goal</span>
                        <select class="rc-input" v-model="form.idGoal">
                            <option :value="null">None</option>
                            <option v-for="g in goals" :key="g.id" :value="g.id">{{ g.text }}</option>
                        </select>
                    </label>
                </div>
                <label><span class="rc-caps">Description</span><textarea class="rc-input" v-model="form.description" rows="2"></textarea></label>
                <div class="grid2">
                    <label><span class="rc-caps">Recall by default</span>
                        <select class="rc-input" v-model="form.defaultRecallType">
                            <option value="typing">Typing</option>
                            <option value="speaking">Speaking</option>
                            <option value="flipping">Just show the answer</option>
                        </select>
                    </label>
                    <label><span class="rc-caps">New cards per day</span><input class="rc-input" type="number" min="0" max="100" v-model.number="form.newCardsPerDay" /></label>
                </div>
                <div class="d-flex gap-2">
                    <button class="rc-btn dark small">{{ deck ? 'Save topic' : 'Create topic' }}</button>
                    <span class="flex-grow-1"></span>
                    <button v-if="deck" type="button" class="rc-quiet" @click="archive">{{ confirmArchive ? 'Archive: hides the topic, keeps its cards' : 'Archive topic' }}</button>
                </div>
            </form>

            <div v-if="deck" class="toolbar">
                <div class="rc-seg">
                    <button :class="{ selected: mode == 'map' }" @click="mode = 'map'">Map</button>
                    <button :class="{ selected: mode == 'list' }" @click="mode = 'list'">List</button>
                </div>
                <template v-if="mode == 'list'">
                    <button v-for="f in filters" :key="f.key" class="filter" :class="{ selected: filter == f.key }" @click="filter = f.key">
                        {{ f.label }}<small>{{ f.count }}</small>
                    </button>
                    <span class="flex-grow-1"></span>
                    <input class="rc-input search" v-model="search" type="search" placeholder="Search cards" />
                </template>
            </div>

            <div v-if="deck && nextCount" class="next-strip">
                <i class="fa-solid fa-forward-step"></i>
                <b>{{ nextCount }} card{{ nextCount == 1 ? '' : 's' }} set to review next</b>
                <span class="flex-grow-1">They come first in your next session, before anything due.</span>
                <button class="rc-quiet" @click="store.setReviewNext(nextIDs, false)">Clear all</button>
            </div>

            <div v-if="deck && mode == 'list'" class="rc-card list">
                <div class="list-head">
                    <span class="flex-grow-1">{{ shown.length }} card{{ shown.length == 1 ? '' : 's' }}{{ filter != 'all' ? ` · ${filterLabel.toLowerCase()}` : '' }} · {{ shownNext }} set to review next</span>
                    <button v-if="shownNext < shown.length" class="set-all" @click="store.setReviewNext(shown.map(c => c.id), true)">
                        <i class="fa-solid fa-forward-step"></i>Set all {{ shown.length }} to review next
                    </button>
                </div>
                <div v-for="c in shown" :key="c.id" class="card-row" :class="{ flagged: c.reviewNextAt }">
                    <span class="text">
                        <span class="rc-serif q">{{ c.front }}</span>
                        <span class="a">{{ c.back }}</span>
                    </span>
                    <span class="col-s"><span class="badge" :class="strengthOf(c).toLowerCase()"><span class="rc-dot"></span>{{ strengthOf(c) }}</span></span>
                    <span class="col-d due">{{ dueText(c) }}</span>
                    <!-- One tap saves it; tapping "Reviewing next" again undoes it -->
                    <button class="next-btn" :class="{ on: c.reviewNextAt }" :title="c.reviewNextAt ? 'Tap to undo' : 'Show this card first in your next session'"
                            @click="store.setReviewNext([c.id], !c.reviewNextAt)">
                        <i :class="c.reviewNextAt ? 'fa-solid fa-check' : 'fa-solid fa-forward-step'"></i>{{ c.reviewNextAt ? 'Reviewing next' : 'Review next' }}
                    </button>
                    <span class="more-wrap">
                        <button class="more" title="More" @click.stop="menuFor = menuFor == c.id ? null : c.id"><i class="fa-solid fa-ellipsis"></i></button>
                        <span v-if="menuFor == c.id" class="menu" @click.stop>
                            <button @click="practiceNow(c)"><i class="fa-solid fa-play"></i><span><b>Practice now</b><small>One-card practice. The due date stays.</small></span></button>
                            <button @click="editFromList(c)"><i class="fa-solid fa-pen"></i><span><b>Edit card</b></span></button>
                        </span>
                    </span>
                </div>
                <div v-if="!shown.length" class="empty">No cards match.</div>
            </div>

            <div v-if="deck && mode == 'map'" class="cols">
                <div class="rc-card map">
                    <p v-if="deck.description" class="desc">{{ deck.description }}</p>
                    <div class="nodes">
                        <button v-for="c in cards" :key="c.id" class="node" :class="[strengthOf(c).toLowerCase(), { selected: c.id == selectedCardID }]"
                                @click="selectCard(c)">
                            <span class="rc-dot"></span><span class="rc-serif">{{ c.front }}</span>
                        </button>
                        <div v-if="!cards.length" class="desc">No cards in this topic yet. Add some from Capture.</div>
                    </div>
                    <div class="legend">
                        <span v-for="s in ['Strong', 'Learning', 'Fading', 'New']" :key="s" :class="s.toLowerCase()"><span class="rc-dot"></span>{{ s }}</span>
                        <span class="faint">Lines between ideas come with card links.</span>
                    </div>
                </div>
                <div class="rc-card side">
                    <div v-for="s in stats" :key="s.label">
                        <div class="rc-serif big">{{ s.value }}</div>
                        <div class="small">{{ s.label }}</div>
                    </div>
                    <template v-if="selectedCard">
                        <hr />
                        <div class="rc-caps">Selected card</div>
                        <textarea class="rc-input" v-model="cardForm.front" rows="2"></textarea>
                        <textarea class="rc-input" v-model="cardForm.back" rows="3"></textarea>
                        <div class="small">{{ cardInfo }}</div>
                        <div class="d-flex gap-2 align-items-center">
                            <button class="rc-btn small" @click="saveCard">Save</button>
                            <span class="flex-grow-1"></span>
                            <button class="rc-quiet" @click="deleteCard">{{ confirmDelete ? 'Tap to confirm' : 'Delete' }}</button>
                        </div>
                    </template>
                </div>
            </div>
        </template>
        <div v-else class="rc-card rc-msg">No topics yet. Create one, or add cards from Capture.</div>
    </div>
</template>

<script>
import { useFlashcardStore } from '@/store/flashcardStore'
import { useGoalStore } from '@/store/goalStore'
import { deckColor, isNew, formatInterval, shortDate } from '@/model/flashcards/flashcardSchedule'
import { retention, strength } from '@/model/flashcards/recall'
import RecallDecks from './RecallDecks.vue'

export default {
    name: 'RecallTopics',
    components: { RecallDecks },
    emits: ['review', 'reviewPicked'],
    data: function () {
        let store = useFlashcardStore();
        return {
            store, goalStore: useGoalStore(),
            deckID: -1,   // -1: the Decks view (deck order + categories), 0: a new topic
            editing: false, confirmArchive: false, confirmDelete: false,
            form: {}, selectedCardID: null, cardForm: { front: '', back: '' },
            mode: 'list', filter: 'all', search: '', menuFor: null,
        }
    },
    created() { this.resetForm(); },
    computed: {
        deck() { return this.store.getDeck(this.deckID); },
        cards() { return this.deck ? this.store.cardsInDeck(this.deck.id) : []; },
        goals() { return [...this.goalStore.goals].sort((a, b) => (a.text ?? '').localeCompare(b.text ?? '')); },
        goal() { return this.deck?.idGoals?.length ? this.goalStore.goals.find(x => x.id == this.deck.idGoals[0]) : null; },
        dueCount() { let q = this.store.buildQueue(this.deckID); return q.next.length + q.due.length + q.fresh.length; },
        stats() {
            let ids = new Set(this.cards.map(x => x.id));
            let r = retention(this.store.recentReviews.filter(x => ids.has(x.idCard)));
            return [
                { value: this.cards.length, label: 'cards' },
                { value: this.dueCount, label: 'due today' },
                { value: r == null ? '—' : `${r}%`, label: 'remembered (last 30 days, not Forgot)' },
            ];
        },
        /* Filters for the list. Forgot lately: a Forgot in the last 30 days (practice included) */
        filters() {
            let today = this.store.today;
            let forgot = new Set(this.store.recentReviews.filter(x => x.rating == 1).map(x => x.idCard));
            let defs = [
                { key: 'all', label: 'All', test: () => true },
                { key: 'next', label: 'Review next', test: c => !!c.reviewNextAt },
                { key: 'due', label: 'Due', test: c => !isNew(c) && c.schedule.dueDate <= today },
                { key: 'fading', label: 'Fading', test: c => strength(c, today) == 'Fading' },
                { key: 'new', label: 'New', test: c => isNew(c) },
                { key: 'forgot', label: 'Forgot lately', test: c => forgot.has(c.id) },
            ];
            return defs.map(d => ({ ...d, count: this.cards.filter(d.test).length }));
        },
        filterLabel() { return this.filters.find(x => x.key == this.filter).label; },
        shown() {
            let test = this.filters.find(x => x.key == this.filter).test;
            let f = this.search.trim().toLowerCase();
            return this.cards.filter(test).filter(c => !f || `${c.front} ${c.back}`.toLowerCase().includes(f));
        },
        nextIDs() { return this.cards.filter(c => c.reviewNextAt).map(c => c.id); },
        nextCount() { return this.nextIDs.length; },
        shownNext() { return this.shown.filter(c => c.reviewNextAt).length; },
        selectedCard() { return this.cards.find(x => x.id == this.selectedCardID); },
        cardInfo() {
            let c = this.selectedCard;
            if (isNew(c)) return 'New: not reviewed yet.';
            return `${strength(c, this.store.today)} · every ${formatInterval(c.schedule.intervalDays)} · next ${shortDate(c.schedule.dueDate)} · seen ${c.schedule.reps}×`;
        },
    },
    methods: {
        color(d) { return deckColor(d, this.store.decks); },
        strengthOf(c) { return strength(c, this.store.today); },
        select(id) { this.deckID = id; this.editing = false; this.selectedCardID = null; this.menuFor = null; this.filter = 'all'; this.search = ''; this.resetForm(); },
        /* A one-card practice session: grades are logged but the due date stays */
        practiceNow(c) {
            this.menuFor = null;
            this.$emit('reviewPicked', [c.id], true);
        },
        /* Opens the card in the map view's side panel, where it can be edited or deleted */
        editFromList(c) {
            this.menuFor = null;
            this.mode = 'map';
            this.selectCard(c);
        },
        dueText(c) {
            if (isNew(c)) return 'new';
            let d = c.schedule.dueDate, today = this.store.today;
            if (d <= today) return 'due today';
            return shortDate(d);
        },
        newTopic() { this.deckID = 0; this.selectedCardID = null; this.resetForm(); },
        resetForm() {
            let d = this.deck;
            this.confirmArchive = false;
            this.form = {
                title: d?.title ?? '', description: d?.description ?? '', idGoal: d?.idGoals?.[0] ?? null,
                defaultRecallType: d?.defaultRecallType ?? 'typing', newCardsPerDay: d?.newCardsPerDay ?? 10,
            };
        },
        async saveDeck() {
            let saved = await this.store.saveDeck({
                ...(this.deck || {}), id: this.deck?.id || 0, title: this.form.title, description: this.form.description || null,
                idGoals: this.form.idGoal ? [this.form.idGoal] : [], defaultRecallType: this.form.defaultRecallType,
                newCardsPerDay: Number(this.form.newCardsPerDay) || 0,
            });
            if (!saved) return;
            this.editing = false;
            this.select(saved.id);
        },
        async archive() {
            if (!this.confirmArchive) { this.confirmArchive = true; return; }
            if (await this.store.archiveDeck(this.deck.id)) this.select(this.store.decks[0]?.id ?? 0);
        },
        selectCard(c) {
            this.selectedCardID = c.id;
            this.confirmDelete = false;
            this.cardForm = { front: c.front, back: c.back };
        },
        async saveCard() {
            let c = this.selectedCard;
            await this.store.saveCard({ ...c, front: this.cardForm.front, back: this.cardForm.back }, this.deck.title);
        },
        async deleteCard() {
            if (!this.confirmDelete) { this.confirmDelete = true; setTimeout(() => this.confirmDelete = false, 3000); return; }
            if (await this.store.deleteCard(this.selectedCardID)) this.selectedCardID = null;
        },
    },
}
</script>

<style scoped>
.toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.toolbar .rc-seg { margin-right: 8px; }
.filter { display: inline-flex; gap: 6px; align-items: center; border: 1px solid var(--rc-line); background: var(--rc-card); border-radius: 99px; padding: 5px 11px; font-size: 13px; font-weight: 600; color: var(--rc-ink); }
.filter small { font-size: 12px; font-weight: 500; color: var(--rc-faint); }
.filter.selected { background: var(--rc-ink); border-color: var(--rc-ink); color: #fff; }
.filter.selected small { color: #d9d4ca; }
.search { width: 220px; padding: 7px 12px; font-size: 13px; }
.list { overflow: hidden; margin-bottom: 72px; }
.list-head, .card-row { display: flex; align-items: center; gap: 14px; padding: 12px 18px; border-bottom: 1px solid var(--rc-line); }
.list-head { background: #f8f5ee; font-size: 13px; font-weight: 600; }
.card-row { margin: 0; }
.card-row:last-child { border-bottom: 0; }
.card-row.flagged { background: #fdf8e4; }
.card-row .text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.card-row .q { font-size: 16px; font-weight: 500; }
.card-row .a { font-size: 13px; color: var(--rc-soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.col-s { width: 100px; display: flex; justify-content: flex-end; }
.col-d { width: 90px; text-align: right; }
.due { font-size: 12px; font-weight: 500; color: var(--rc-soft); }
.badge { display: inline-flex; align-items: center; gap: 6px; border-radius: 99px; padding: 3px 9px; font-size: 12px; font-weight: 600; color: var(--c); background: var(--bg); }
.badge .rc-dot { background: var(--c); }
.empty { padding: 16px 18px; font-size: 14px; color: var(--rc-soft); }
.next-strip { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 8px; background: var(--rc-yellow-soft); font-size: 13px; color: var(--rc-soft); }
.next-strip b { color: var(--rc-ink); font-size: 14px; }
.next-strip i { color: var(--rc-ink); }
.set-all { display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--rc-line); background: var(--rc-card); border-radius: 99px; padding: 4px 10px; font-size: 12px; font-weight: 600; color: var(--rc-ink); }
.next-btn { display: inline-flex; align-items: center; gap: 6px; border-radius: 99px; padding: 6px 12px; font-size: 13px; font-weight: 600; border: 1px solid var(--rc-line); background: var(--rc-card); color: var(--rc-ink); white-space: nowrap; width: 148px; justify-content: center; }
.next-btn.on { background: var(--rc-yellow); border-color: var(--rc-yellow); }
.next-btn:hover { filter: brightness(.97); }
.more-wrap { position: relative; }
.more { border: 0; background: transparent; color: var(--rc-soft); width: 28px; height: 28px; border-radius: 50%; }
.more:hover { background: var(--rc-paper); }
.menu { position: absolute; right: 0; top: 32px; z-index: 3; display: flex; flex-direction: column; gap: 2px; padding: 6px; border-radius: 10px; background: var(--rc-card); border: 1px solid var(--rc-line); box-shadow: 0 8px 24px rgba(0, 0, 0, .12); width: 260px; }
.menu button { display: flex; gap: 10px; align-items: flex-start; border: 0; background: transparent; padding: 8px 10px; border-radius: 6px; text-align: left; color: var(--rc-ink); }
.menu button:hover { background: var(--rc-paper); }
.menu button i { margin-top: 3px; width: 14px; }
.menu b { display: block; font-size: 14px; }
.menu small { display: block; font-size: 12px; color: var(--rc-soft); }
.pick { cursor: pointer; padding: 6px 12px; font-size: 13px; }
.pick.selected { border-color: var(--rc-ink); background: #fff; }
.head { display: flex; align-items: flex-end; gap: 16px; }
.head h1 { font-size: 40px; font-weight: 500; margin: 6px 0 0; }
.form { padding: 20px; display: flex; flex-direction: column; gap: 12px; }
.form label { display: flex; flex-direction: column; gap: 6px; }
.grid2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; }
.cols { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 24px; align-items: start; }
@container (max-width: 1000px) { .cols { grid-template-columns: minmax(0, 1fr); } }
.map { padding: 24px; display: flex; flex-direction: column; gap: 16px; min-height: 420px; }
.desc { font-size: 14px; color: var(--rc-soft); margin: 0; }
.nodes { display: flex; flex-wrap: wrap; gap: 12px; align-content: flex-start; flex: 1; }
.node { display: inline-flex; align-items: center; gap: 8px; border-radius: 99px; padding: 10px 14px; font-size: 15px; border: 1.5px solid; text-align: left; max-width: 100%; }
.node.selected { box-shadow: 0 0 0 3px var(--rc-blue-soft); border-color: var(--rc-blue) !important; }
.strong { --c: var(--rc-green); --bg: var(--rc-green-soft); }
.learning { --c: var(--rc-blue); --bg: var(--rc-blue-soft); }
.fading { --c: var(--rc-amber); --bg: var(--rc-amber-soft); }
.new { --c: var(--rc-faint); --bg: var(--rc-card); }
.node { border-color: var(--c); background: var(--bg); }
.node .rc-dot, .legend .rc-dot { background: var(--c); }
.legend { display: flex; gap: 16px; font-size: 12px; color: var(--rc-soft); align-items: center; }
.legend span { display: inline-flex; gap: 6px; align-items: center; }
.faint { color: var(--rc-faint); }
.side { padding: 24px; display: flex; flex-direction: column; gap: 14px; }
.big { font-size: 32px; font-weight: 500; line-height: 1.1; }
.small { font-size: 13px; color: var(--rc-soft); }
.side hr { border: 0; border-top: 1px solid var(--rc-line); opacity: 1; margin: 0; }
.side textarea.rc-input { min-height: 0; font-size: 15px; line-height: 22px; }
</style>
