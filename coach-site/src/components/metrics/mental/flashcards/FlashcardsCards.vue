<template>
    <!-- 5 · Cards — add (4623-810), 6 · edit + delete confirm (4623-1046) -->
    <div class="fc-header">
        <div class="flex-grow-1">
            <div class="fc-crumb">Flashcards</div>
            <h2>Cards</h2>
        </div>
        <div class="search">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input v-model="search" type="search" placeholder="Search cards" />
        </div>
    </div>

    <form class="fc-panel form" ref="form" @submit.prevent="save">
        <div class="d-flex align-items-center gap-2">
            <h3 class="flex-grow-1">{{ editing ? 'Edit card' : 'Add a card' }}</h3>
            <span v-if="editing" class="editing-pill">Editing · {{ editingDeckTitle }}</span>
        </div>
        <div class="two">
            <label class="fc-field">
                <span class="fc-label">Deck</span>
                <input class="fc-input" v-model="deckTitle" list="fc-deck-list" placeholder="Dance anatomy" required />
                <datalist id="fc-deck-list">
                    <option v-for="deck in store.decks" :key="deck.id" :value="deck.title"></option>
                </datalist>
            </label>
            <label class="fc-field">
                <span class="fc-label">Source (optional)</span>
                <input class="fc-input" v-model="source" placeholder="Video: Turnout explained (YouTube)" />
            </label>
        </div>
        <label class="fc-field">
            <span class="fc-label">Front (question)</span>
            <textarea class="fc-input" ref="front" v-model="front" required></textarea>
        </label>
        <label class="fc-field">
            <span class="fc-label">Back (answer)</span>
            <textarea class="fc-input" v-model="back" required></textarea>
        </label>
        <div class="d-flex gap-2">
            <button type="submit" class="fc-btn primary" :disabled="isSaving">
                <i :class="editing ? 'fa-solid fa-check' : 'fa-solid fa-plus'"></i>{{ editing ? 'Save changes' : 'Add card' }}
            </button>
            <button v-if="editing" type="button" class="fc-btn secondary" @click="endEdit">Cancel edit</button>
            <span v-if="!editing && deckTitle && !deckExists" class="new-deck">Creates a new deck, “{{ deckTitle.trim() }}”</span>
        </div>
    </form>

    <div class="d-flex align-items-center gap-2">
        <span class="count flex-grow-1">{{ shown.length }} cards</span>
        <div class="fc-chips">
            <button class="fc-chip" :class="{ selected: deckFilter == null }" @click="deckFilter = null">
                All<small>{{ store.cards.length }}</small>
            </button>
            <button v-for="deck in store.decks" :key="deck.id" class="fc-chip" :class="{ selected: deckFilter == deck.id }"
                    @click="deckFilter = deck.id">
                {{ deck.title }}<small>{{ store.cardsInDeck(deck.id).length }}</small>
            </button>
        </div>
    </div>
    <div class="list">
        <FlashcardRow v-for="card in shown" :key="card.id" :card="card" :isEditing="editing == card.id"
                      @edit="edit" @deleted="onDeleted" />
        <div v-if="!shown.length" class="fc-msg">{{ store.cards.length ? 'No cards match.' : 'No cards yet. Add one above.' }}</div>
    </div>
</template>

<script>
import { useFlashcardStore } from '@/store/flashcardStore'
import FlashcardRow from './FlashcardRow.vue'

export default {
    name: 'FlashcardsCards',
    components: { FlashcardRow },
    props: {
        /* Deck title to start a new card in */
        newCardDeck: { type: String, default: null },
        /* A card to open in the form */
        editCard: { type: Object, default: null },
    },
    mounted() {
        if (this.editCard) this.edit(this.editCard);
    },
    data: function () {
        let store = useFlashcardStore();
        return {
            store,
            search: '',
            deckFilter: null,
            editing: null,
            deckTitle: this.newCardDeck || store.decks[0]?.title || '',
            source: '',
            front: '',
            back: '',
            isSaving: false,
        }
    },
    computed: {
        shown() {
            let f = this.search.trim().toLowerCase();
            return this.store.cardsInDeck(this.deckFilter)
                .filter(c => !f || `${c.front} ${c.back} ${this.store.cardDeck(c)?.title ?? ''}`.toLowerCase().includes(f))
                .slice()
                .sort((a, b) => (this.store.cardDeck(a)?.title ?? '').localeCompare(this.store.cardDeck(b)?.title ?? '') || a.id - b.id);
        },
        deckExists() {
            return this.store.decks.some(x => x.title.toLowerCase() == this.deckTitle.trim().toLowerCase());
        },
        editingDeckTitle() {
            let card = this.store.cards.find(x => x.id == this.editing);
            return card ? this.store.cardDeck(card)?.title : '';
        },
    },
    methods: {
        async save() {
            if (!this.deckTitle.trim() || !this.front.trim() || !this.back.trim()) return;
            this.isSaving = true;
            let existing = this.store.decks.find(x => x.title.toLowerCase() == this.deckTitle.trim().toLowerCase());
            let card = await this.store.saveCard(
                { id: this.editing || 0, front: this.front, back: this.back, source: this.source || null },
                existing ? existing.title : this.deckTitle.trim());
            this.isSaving = false;
            if (!card) return;
            this.front = '';
            this.back = '';
            this.source = '';
            this.endEdit();
            this.$refs.front?.focus();
        },
        edit(card) {
            this.editing = card.id;
            this.deckTitle = this.store.cardDeck(card)?.title ?? '';
            this.source = card.source ?? '';
            this.front = card.front;
            this.back = card.back;
            this.$refs.form?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            this.$nextTick(() => this.$refs.front?.focus({ preventScroll: true }));
        },
        endEdit() {
            if (this.editing) {
                this.front = '';
                this.back = '';
                this.source = '';
            }
            this.editing = null;
        },
        onDeleted(card) {
            if (this.editing == card.id) this.endEdit();
        },
    },
}
</script>

<style scoped>
.search {
    display: flex; align-items: center; gap: 8px; width: 260px; background: #fff; border: 1px solid var(--fc-line);
    border-radius: 8px; padding: 6px 10px; color: var(--fc-mute2); font-size: 13px;
}
.search input { border: 0; outline: none; flex: 1; min-width: 0; font-size: 13px; color: var(--fc-ink); }
.form { display: flex; flex-direction: column; gap: 16px; padding: 24px; }
.form h3 { font-size: 17px; font-weight: 700; margin: 0; }
.editing-pill { background: var(--fc-teal-soft); color: var(--fc-teal); border-radius: 6px; padding: 3px 8px; font-size: 11px; font-weight: 600; }
.two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; }
.new-deck { align-self: center; font-size: 12px; color: var(--fc-mute); }
.count { font-size: 14px; font-weight: 600; color: var(--fc-mute); }
.list { display: flex; flex-direction: column; gap: 8px; }
</style>
