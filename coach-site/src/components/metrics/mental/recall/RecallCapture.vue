<template>
    <!-- R5 · Capture from a source (4627-2212). Suggested cards need an AI service Coach doesn't have yet, so for now
         you write the cards yourself, next to the source -->
    <div class="rc-body">
        <h1 class="rc-serif title">Make cards from something you learned</h1>
        <div class="cols">
            <div class="rc-card source">
                <label class="d-flex flex-column gap-2">
                    <span class="rc-caps">Source</span>
                    <input class="rc-input" v-model="source" placeholder="A link, a video, a book chapter…" />
                </label>
                <label class="d-flex flex-column gap-2">
                    <span class="rc-caps">Your notes (optional, stay on this screen)</span>
                    <textarea class="rc-input notes" v-model="notes" placeholder="Paste a transcript or jot what stood out"></textarea>
                </label>
                <div class="soon">
                    <i class="fa-solid fa-wand-magic-sparkles"></i>
                    Suggested cards from the source are next: they need an AI service and a place to keep suggestions (see the report).
                </div>
            </div>

            <div class="cards">
                <form class="rc-card add" @submit.prevent="add">
                    <div class="rc-caps">New card</div>
                    <textarea class="rc-input" ref="front" v-model="front" rows="2" placeholder="Question" required></textarea>
                    <textarea class="rc-input" v-model="back" rows="3" placeholder="Answer" required></textarea>
                    <div class="d-flex align-items-center gap-2">
                        <span class="small-label">Add to</span>
                        <input class="rc-input deck" v-model="deckTitle" list="rc-deck-list" placeholder="Deck" required />
                        <datalist id="rc-deck-list"><option v-for="d in store.decks" :key="d.id" :value="d.title"></option></datalist>
                        <span class="flex-grow-1"></span>
                        <button class="rc-btn dark small" :disabled="isSaving">Add card</button>
                    </div>
                    <div v-if="deckTitle && !deckExists" class="small-label">Creates a new topic, “{{ deckTitle.trim() }}”</div>
                </form>
                <div v-if="added.length" class="rc-caps">Added just now</div>
                <div v-for="card in added" :key="card.id" class="rc-card added">
                    <div class="rc-serif q">{{ card.front }}</div>
                    <div class="a">{{ card.back }}</div>
                    <div v-if="card.source" class="src">{{ card.source }}</div>
                </div>
            </div>
        </div>
    </div>
</template>

<script>
import { useFlashcardStore } from '@/store/flashcardStore'

export default {
    name: 'RecallCapture',
    data: function () {
        let store = useFlashcardStore();
        return { store, source: '', notes: '', front: '', back: '', deckTitle: store.decks[0]?.title || '', added: [], isSaving: false }
    },
    computed: {
        deckExists() { return this.store.decks.some(x => x.title.toLowerCase() == this.deckTitle.trim().toLowerCase()); },
    },
    methods: {
        async add() {
            if (!this.front.trim() || !this.back.trim() || !this.deckTitle.trim()) return;
            this.isSaving = true;
            let existing = this.store.decks.find(x => x.title.toLowerCase() == this.deckTitle.trim().toLowerCase());
            let card = await this.store.saveCard({ id: 0, front: this.front, back: this.back, source: this.source.trim() || null },
                existing ? existing.title : this.deckTitle.trim());
            this.isSaving = false;
            if (!card) return;
            this.added.unshift(card);
            this.front = '';
            this.back = '';
            this.$refs.front?.focus();
        },
    },
}
</script>

<style scoped>
.title { font-size: 36px; font-weight: 500; margin: 0; }
.cols { display: grid; grid-template-columns: minmax(0, 1fr) 560px; gap: 32px; align-items: start; }
@container (max-width: 1150px) { .cols { grid-template-columns: minmax(0, 1fr); } }
.source { padding: 24px; display: flex; flex-direction: column; gap: 16px; }
.notes { min-height: 240px; }
.soon { font-size: 13px; color: var(--rc-soft); background: var(--rc-yellow-soft); border-radius: 6px; padding: 10px 12px; display: flex; gap: 8px; align-items: baseline; }
.cards { display: flex; flex-direction: column; gap: 12px; }
.add { padding: 20px; display: flex; flex-direction: column; gap: 12px; }
.deck { width: 200px; padding: 8px 10px; font-size: 14px; }
.small-label { font-size: 13px; color: var(--rc-soft); }
.added { padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
.added .q { font-size: 17px; font-weight: 500; }
.added .a { font-size: 14px; color: var(--rc-soft); }
.added .src { font-size: 12px; font-weight: 500; color: var(--rc-blue); }
</style>
