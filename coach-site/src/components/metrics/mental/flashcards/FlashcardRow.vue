<template>
    <!-- A card in a list: deck, schedule, front, back, Edit / Delete (Delete asks once: "Tap to confirm" for 3 s) -->
    <div class="fc-row" :class="{ editing: isEditing }">
        <div class="flex-grow-1" style="min-width: 0">
            <div class="fc-row-meta">
                <span v-if="showDeck && deck" class="fc-tag"><span class="fc-dot" :style="{ background: color }"></span>{{ deck.title }}</span>
                <span>{{ schedule }}</span>
            </div>
            <div class="fc-row-front">{{ card.front }}</div>
            <div class="fc-row-back">{{ card.back }}</div>
        </div>
        <div class="d-flex gap-2 flex-none">
            <button class="fc-btn secondary" @click="$emit('edit', card)"><i class="fa-solid fa-pen"></i>Edit</button>
            <button v-if="!isConfirming" class="fc-btn secondary" @click="askDelete"><i class="fa-regular fa-trash-can"></i>Delete</button>
            <button v-else class="fc-btn danger" @click="confirmDelete"><i class="fa-regular fa-trash-can"></i>Tap to confirm</button>
        </div>
    </div>
</template>

<script>
import { useFlashcardStore } from '@/store/flashcardStore'
import { deckColor, scheduleText } from '@/model/flashcards/flashcardSchedule'

export default {
    name: 'FlashcardRow',
    props: {
        card: { type: Object, required: true },
        showDeck: { type: Boolean, default: true },
        isEditing: { type: Boolean, default: false },
    },
    emits: ['edit', 'deleted'],
    data: function () {
        return { store: useFlashcardStore(), isConfirming: false, timer: null }
    },
    beforeUnmount() {
        clearTimeout(this.timer);
    },
    computed: {
        deck() { return this.store.cardDeck(this.card); },
        color() { return deckColor(this.deck, this.store.decks); },
        schedule() { return scheduleText(this.card, this.store.today); },
    },
    methods: {
        askDelete() {
            this.isConfirming = true;
            clearTimeout(this.timer);
            this.timer = setTimeout(() => this.isConfirming = false, 3000);
        },
        async confirmDelete() {
            clearTimeout(this.timer);
            if (await this.store.deleteCard(this.card.id)) this.$emit('deleted', this.card);
        },
    },
}
</script>
