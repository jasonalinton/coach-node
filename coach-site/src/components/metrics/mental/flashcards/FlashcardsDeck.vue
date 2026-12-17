<template>
    <!-- 7 · Deck detail (4623-1289). id 0 (or editing) shows the deck form -->
    <template v-if="isEditing">
        <div class="fc-header">
            <div class="flex-grow-1">
                <div class="fc-crumb">Flashcards · Decks</div>
                <h2>{{ id ? 'Edit deck' : 'New deck' }}</h2>
            </div>
        </div>
        <form class="fc-panel form" @submit.prevent="save">
            <label class="fc-field">
                <span class="fc-label">Title</span>
                <input class="fc-input" v-model="form.title" placeholder="Dance anatomy" required />
            </label>
            <label class="fc-field">
                <span class="fc-label">Description</span>
                <textarea class="fc-input" v-model="form.description"></textarea>
            </label>
            <div class="two">
                <label class="fc-field">
                    <span class="fc-label">Linked goal</span>
                    <select class="fc-input" v-model="form.idGoal">
                        <option :value="null">None</option>
                        <option v-for="goal in goals" :key="goal.id" :value="goal.id">{{ goal.text }}</option>
                    </select>
                </label>
                <label class="fc-field">
                    <span class="fc-label">New cards per day</span>
                    <input class="fc-input" type="number" min="0" max="100" v-model.number="form.newCardsPerDay" />
                </label>
            </div>
            <div class="d-flex gap-2">
                <button type="submit" class="fc-btn primary" :disabled="isSaving"><i class="fa-solid fa-check"></i>{{ id ? 'Save deck' : 'Create deck' }}</button>
                <button v-if="id" type="button" class="fc-btn secondary" @click="isEditingDeck = false">Cancel</button>
                <span class="flex-grow-1"></span>
                <button v-if="id && !confirmArchive" type="button" class="fc-btn ghost" @click="confirmArchive = true">Archive deck</button>
                <button v-if="id && confirmArchive" type="button" class="fc-btn danger" @click="archive">Archive: hides the deck, keeps its cards</button>
            </div>
        </form>
    </template>

    <template v-else-if="deck">
        <div class="fc-header">
            <div class="flex-grow-1">
                <div class="fc-crumb">Flashcards · Decks</div>
                <h2>{{ deck.title }}</h2>
            </div>
            <button class="fc-btn secondary" @click="startEdit"><i class="fa-solid fa-pen"></i>Edit deck</button>
            <button class="fc-btn primary" :disabled="dueCount == 0" @click="$emit('review', deck.id)">
                <i class="fa-solid fa-play"></i>Review {{ dueCount }} due
            </button>
        </div>
        <p v-if="deck.description" class="description">{{ deck.description }}</p>

        <div class="tiles">
            <div class="tile"><div class="fc-stat-value">{{ cards.length }}</div><div class="fc-stat-label">cards</div></div>
            <div class="tile"><div class="fc-stat-value">{{ dueCount }}</div><div class="fc-stat-label">due today · {{ queue.due.length }} reviews, {{ queue.fresh.length }} new</div></div>
            <div class="tile"><div class="fc-stat-value">{{ learningCount }}</div><div class="fc-stat-label">learning</div></div>
            <div class="tile"><div class="fc-stat-value">{{ newCount }}</div><div class="fc-stat-label">new, not started</div></div>
        </div>

        <div class="row2">
            <div class="fc-panel box">
                <div class="fc-label">Linked goal</div>
                <div v-if="goal" class="d-flex align-items-center gap-2">
                    <span class="goal-icon"><i class="fa-solid fa-bullseye"></i></span>
                    <div>
                        <div class="goal-text">{{ goal.text }}</div>
                        <div class="fc-stat-label">Goal</div>
                    </div>
                </div>
                <div v-else class="fc-stat-label">No goal yet. Link one with Edit deck.</div>
                <div class="d-flex gap-2">
                    <span class="fc-tag"><i class="fa-solid fa-link"></i>{{ blurbCount }} blurbs</span>
                    <span class="fc-tag"><i class="fa-solid fa-link"></i>{{ mediaCount }} videos</span>
                </div>
            </div>
            <div class="fc-panel box">
                <div class="fc-label">Due next 7 days</div>
                <div class="bars">
                    <div v-for="day in forecast" :key="day.date" class="bar-day">
                        <span class="n">{{ day.count }}</span>
                        <span class="bar" :class="{ first: day.isToday }" :style="{ height: Math.max(6, day.count / maxForecast * 60) + 'px' }"></span>
                        <span class="d">{{ day.label }}</span>
                    </div>
                </div>
            </div>
        </div>

        <div class="d-flex align-items-center">
            <h3 class="flex-grow-1 list-title">Cards in this deck</h3>
            <button class="fc-btn secondary" @click="$emit('addCard', deck.title)"><i class="fa-solid fa-plus"></i>Add card</button>
        </div>
        <div class="list">
            <FlashcardRow v-for="card in cards" :key="card.id" :card="card" @edit="$emit('editCard', $event)" />
            <div v-if="!cards.length" class="fc-msg">No cards in this deck yet.</div>
        </div>
    </template>

    <div v-else class="fc-msg">That deck isn't here anymore.</div>
</template>

<script>
import { useFlashcardStore } from '@/store/flashcardStore'
import { useGoalStore } from '@/store/goalStore'
import { isNew, addDays, LEARNED_DAYS } from '@/model/flashcards/flashcardSchedule'
import FlashcardRow from './FlashcardRow.vue'

export default {
    name: 'FlashcardsDeck',
    components: { FlashcardRow },
    props: {
        /* 0: a new deck */
        id: { type: Number, default: 0 },
    },
    emits: ['review', 'addCard', 'editCard', 'saved', 'archived'],
    data: function () {
        return {
            store: useFlashcardStore(),
            goalStore: useGoalStore(),
            isEditingDeck: false,
            isSaving: false,
            confirmArchive: false,
            form: { title: '', description: '', idGoal: null, newCardsPerDay: 10 },
        }
    },
    computed: {
        isEditing() { return !this.id || this.isEditingDeck; },
        deck() { return this.store.getDeck(this.id); },
        cards() { return this.store.cardsInDeck(this.id); },
        queue() { return this.store.buildQueue(this.id); },
        dueCount() { return this.queue.next.length + this.queue.due.length + this.queue.fresh.length; },
        learningCount() { return this.cards.filter(x => !isNew(x) && x.schedule.intervalDays < LEARNED_DAYS).length; },
        newCount() { return this.cards.filter(isNew).length; },
        blurbCount() { return this.cards.reduce((n, x) => n + x.blurbCount, 0); },
        mediaCount() { return this.cards.reduce((n, x) => n + x.mediaCount, 0); },
        goals() { return [...this.goalStore.goals].sort((a, b) => (a.text ?? '').localeCompare(b.text ?? '')); },
        goal() { return this.deck?.idGoals?.length ? this.goalStore.goals.find(x => x.id == this.deck.idGoals[0]) : null; },
        /* Today counts what's in today's queue (overdue and new included); later days, reviews falling due then */
        forecast() {
            let today = this.store.today;
            return [...Array(7).keys()].map(i => {
                let date = addDays(today, i);
                let [y, m, d] = date.split('-').map(Number);
                let count = i == 0 ? this.dueCount : this.cards.filter(x => !isNew(x) && x.schedule.dueDate == date).length;
                return { date, count, isToday: i == 0, label: new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short' }) };
            });
        },
        maxForecast() { return Math.max(1, ...this.forecast.map(x => x.count)); },
    },
    methods: {
        startEdit() {
            this.form = {
                title: this.deck.title,
                description: this.deck.description ?? '',
                idGoal: this.deck.idGoals[0] ?? null,
                newCardsPerDay: this.deck.newCardsPerDay,
            };
            this.confirmArchive = false;
            this.isEditingDeck = true;
        },
        async save() {
            this.isSaving = true;
            let saved = await this.store.saveDeck({
                ...(this.deck || {}),
                id: this.id || 0,
                title: this.form.title,
                description: this.form.description || null,
                newCardsPerDay: Number(this.form.newCardsPerDay) || 0,
                idGoals: this.form.idGoal ? [this.form.idGoal] : [],
            });
            this.isSaving = false;
            if (!saved) return;
            this.isEditingDeck = false;
            this.$emit('saved', saved.id);
        },
        async archive() {
            if (await this.store.archiveDeck(this.id)) this.$emit('archived');
        },
    },
}
</script>

<style scoped>
.form { display: flex; flex-direction: column; gap: 16px; padding: 24px; }
.two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; }
.description { font-size: 15px; line-height: 22px; color: var(--fc-mute); max-width: 800px; margin: 0; }
.tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.tile { background: #fff; border: 1px solid var(--fc-line); border-radius: 12px; padding: 16px 18px; }
.row2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; }
.box { display: flex; flex-direction: column; gap: 10px; padding: 18px; border-radius: 12px; }
.goal-icon { width: 32px; height: 32px; border-radius: 8px; background: var(--fc-teal-soft); color: var(--fc-teal); display: inline-flex; align-items: center; justify-content: center; }
.goal-text { font-size: 15px; font-weight: 600; }
.bars { display: flex; gap: 10px; align-items: flex-end; height: 100px; }
.bar-day { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.bar-day .n { font-size: 11px; font-weight: 600; color: var(--fc-mute); }
.bar-day .bar { width: 100%; border-radius: 4px; background: #b2dfdb; }
.bar-day .bar.first { background: var(--fc-teal); }
.bar-day .d { font-size: 11px; color: var(--fc-mute2); }
.list-title { font-size: 15px; font-weight: 700; margin: 0; }
.list { display: flex; flex-direction: column; gap: 8px; }
</style>
