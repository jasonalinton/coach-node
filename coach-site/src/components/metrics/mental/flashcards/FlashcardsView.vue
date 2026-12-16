<template>
    <!-- Flashcards / spaced repetition (Figma: Planner › Mental › "Flashcards — mockup v1") -->
    <div class="fc">
        <aside class="fc-sidebar">
            <div class="fc-brand">
                <div class="fc-logo"><i class="fa-solid fa-brain"></i></div>
                <div>
                    <div class="fc-brand-title">Flashcards</div>
                    <div class="fc-brand-sub">Coach · Mental</div>
                </div>
            </div>
            <button v-for="item in nav" :key="item.view" class="fc-nav" :class="{ selected: isNavSelected(item.view) }"
                    @click="go(item.view)">
                <i :class="item.icon"></i>{{ item.label }}
            </button>
            <div class="fc-decks-label">
                <span>DECKS</span>
                <button class="fc-icon-btn" title="New deck" @click="openDeck(0)"><i class="fa-solid fa-plus"></i></button>
            </div>
            <button v-for="deck in store.decks" :key="deck.id" class="fc-nav fc-deck"
                    :class="{ selected: view == 'deck' && selectedDeckID == deck.id }" @click="openDeck(deck.id)">
                <span class="fc-dot" :style="{ background: color(deck) }"></span>
                <span class="flex-grow-1 text-truncate">{{ deck.title }}</span>
                <span class="fc-count">{{ store.cardsInDeck(deck.id).length }}</span>
            </button>
        </aside>

        <main class="fc-main">
            <div v-if="!store.isLoaded" class="fc-msg">Loading your cards…</div>
            <template v-else>
                <FlashcardsToday v-if="view == 'today'" v-model:deckFilter="deckFilter"
                                 @start="startReview" @addCard="addCard" />
                <FlashcardsReview v-else-if="view == 'review'" :idDeck="reviewDeck" :key="reviewKey"
                                  @back="go('today')" />
                <FlashcardsCards v-else-if="view == 'cards'" :newCardDeck="newCardDeck" :editCard="editCard" :key="cardsKey" />
                <FlashcardsDeck v-else-if="view == 'deck'" :id="selectedDeckID" :key="`deck-${selectedDeckID}`"
                                @review="startReview" @addCard="addCard" @editCard="openCard" @saved="openDeck" @archived="go('today')" />
            </template>
        </main>
    </div>
</template>

<script>
import { useFlashcardStore } from '@/store/flashcardStore'
import { deckColor } from '@/model/flashcards/flashcardSchedule'
import FlashcardsToday from './FlashcardsToday.vue'
import FlashcardsReview from './FlashcardsReview.vue'
import FlashcardsCards from './FlashcardsCards.vue'
import FlashcardsDeck from './FlashcardsDeck.vue'

export default {
    name: 'FlashcardsView',
    components: { FlashcardsToday, FlashcardsReview, FlashcardsCards, FlashcardsDeck },
    data: function () {
        return {
            store: useFlashcardStore(),
            view: 'today',
            deckFilter: null,
            reviewDeck: null,
            reviewKey: 0,
            selectedDeckID: null,
            newCardDeck: null,
            editCard: null,
            cardsKey: 0,
            nav: [
                { view: 'today', label: 'Today', icon: 'fa-regular fa-calendar' },
                { view: 'cards', label: 'Cards', icon: 'fa-regular fa-clone' },
                { view: 'decks', label: 'Decks', icon: 'fa-solid fa-book-open' },
            ],
        }
    },
    created: function () {
        this.store.fill();
    },
    methods: {
        color(deck) {
            return deckColor(deck, this.store.decks);
        },
        isNavSelected(view) {
            if (view == 'decks') return this.view == 'deck';
            if (view == 'today') return this.view == 'today' || this.view == 'review';
            return this.view == view;
        },
        go(view) {
            if (view == 'decks') {
                this.openDeck(this.store.decks[0]?.id ?? 0);
                return;
            }
            if (view == 'today') this.store.fill();
            this.view = view;
        },
        openDeck(id) {
            this.selectedDeckID = id;
            this.view = 'deck';
        },
        startReview(idDeck) {
            this.reviewDeck = idDeck ?? null;
            this.reviewKey++;
            this.view = 'review';
        },
        addCard(deckTitle) {
            this.newCardDeck = deckTitle || null;
            this.editCard = null;
            this.cardsKey++;
            this.view = 'cards';
        },
        openCard(card) {
            this.newCardDeck = null;
            this.editCard = card;
            this.cardsKey++;
            this.view = 'cards';
        },
    },
}
</script>

<!-- Not scoped: the .fc- classes are shared by the flashcard screens (FlashcardsToday, -Review, -Cards, -Deck) -->
<style>
.fc {
    --fc-teal: #00897b;
    --fc-teal-soft: #e0f2f1;
    --fc-bg: #f5f5f5;
    --fc-line: #e5e7eb;
    --fc-ink: #1a1c1e;
    --fc-mute: #6b7280;
    --fc-mute2: #9ca3af;
    --fc-nav: #575859;
    --fc-seg: #f3f4f6;
    --fc-again: #c62f1c;
    --fc-hard: #9a6a00;
    --fc-good: #1f7a3d;
    --fc-easy: #1f56b8;
    --fc-red: #dc2626;
    display: grid;
    grid-template-columns: 200px minmax(0, 1fr);
    background: var(--fc-bg);
    color: var(--fc-ink);
    min-height: 720px;
    text-align: left;
}

.fc button { font: inherit; }

.fc-sidebar {
    background: #fff;
    border-right: 1px solid var(--fc-line);
    padding: 20px 10px;
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.fc-brand { display: flex; align-items: center; gap: 10px; padding: 0 8px 16px; }
.fc-logo {
    width: 28px; height: 28px; border-radius: 8px; background: var(--fc-teal); color: #fff;
    display: flex; align-items: center; justify-content: center; font-size: 14px;
}
.fc-brand-title { font-weight: 700; font-size: 15px; line-height: 18px; }
.fc-brand-sub { font-size: 11px; color: var(--fc-mute2); }

.fc-nav {
    display: flex; align-items: center; gap: 10px; width: 100%;
    border: 0; background: transparent; border-radius: 8px; padding: 8px 10px;
    font-size: 14px; font-weight: 500; color: var(--fc-nav); text-align: left;
}
.fc-nav i { width: 16px; color: var(--fc-mute); font-size: 13px; }
.fc-nav:hover { background: var(--fc-seg); }
.fc-nav.selected { background: var(--fc-teal-soft); color: var(--fc-teal); font-weight: 600; }
.fc-nav.selected i { color: var(--fc-teal); }
.fc-deck { font-size: 13px; }
.fc-count { font-size: 12px; color: var(--fc-mute2); font-weight: 400; }
.fc-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; display: inline-block; }

.fc-decks-label {
    display: flex; align-items: center; justify-content: space-between;
    margin-top: 16px; padding: 0 4px 0 10px;
    font-size: 11px; font-weight: 600; letter-spacing: .06em; color: var(--fc-mute2);
}
.fc-icon-btn { border: 0; background: transparent; color: var(--fc-mute2); border-radius: 6px; padding: 2px 6px; }
.fc-icon-btn:hover { background: var(--fc-seg); color: var(--fc-ink); }

.fc-main { padding: 24px 32px 32px; min-width: 0; display: flex; flex-direction: column; gap: 20px; }
.fc-msg { background: #fff; border: 1px solid var(--fc-line); border-radius: 12px; padding: 16px; color: var(--fc-mute); }

/* Header */
.fc-header { display: flex; align-items: center; gap: 16px; }
.fc-header .fc-crumb { font-size: 12px; font-weight: 500; color: var(--fc-mute2); }
.fc-header h2 { font-size: 22px; font-weight: 700; margin: 6px 0 0; }

/* Buttons */
.fc-btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    border-radius: 8px; padding: 7px 12px; font-size: 13px; font-weight: 600;
    border: 1px solid transparent; white-space: nowrap;
}
.fc-btn:disabled { opacity: .5; cursor: default; }
.fc-btn.primary { background: var(--fc-teal); color: #fff; }
.fc-btn.primary:hover:not(:disabled) { background: #00796b; }
.fc-btn.large { padding: 12px 22px; font-size: 15px; border-radius: 10px; }
.fc-btn.secondary { background: #fff; color: var(--fc-ink); border-color: var(--fc-line); }
.fc-btn.secondary:hover:not(:disabled) { background: var(--fc-seg); }
.fc-btn.ghost { background: transparent; color: var(--fc-mute); }
.fc-btn.danger { background: #fef2f2; color: var(--fc-red); border-color: #fecaca; }

/* Chips */
.fc-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.fc-chip {
    display: inline-flex; align-items: center; gap: 6px; border-radius: 999px; padding: 5px 12px;
    background: #fff; border: 1px solid var(--fc-line); font-size: 13px; font-weight: 500; color: var(--fc-ink);
}
.fc-chip small { font-size: 12px; color: var(--fc-mute2); }
.fc-chip.selected { background: var(--fc-teal-soft); border-color: var(--fc-teal); color: var(--fc-teal); font-weight: 600; }
.fc-chip.selected small { color: var(--fc-teal); }

/* Panels, tags, fields */
.fc-panel { background: #fff; border: 1px solid var(--fc-line); border-radius: 16px; padding: 20px 24px; }
.fc-label { font-size: 11px; font-weight: 600; letter-spacing: .06em; color: var(--fc-mute); text-transform: uppercase; }
.fc-tag {
    display: inline-flex; align-items: center; gap: 6px; border-radius: 6px; padding: 3px 8px;
    background: var(--fc-seg); font-size: 12px; font-weight: 600; color: var(--fc-nav);
}
.fc-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.fc-input {
    background: #fff; border: 1px solid var(--fc-line); border-radius: 8px; padding: 8px 12px;
    font-size: 14px; color: var(--fc-ink); width: 100%; outline: none;
}
.fc-input:focus { border-color: var(--fc-teal); box-shadow: 0 0 0 3px var(--fc-teal-soft); }
textarea.fc-input { min-height: 84px; resize: vertical; }

/* Stat */
.fc-stat-value { font-size: 28px; font-weight: 700; line-height: 1.1; }
.fc-stat-label { font-size: 13px; color: var(--fc-mute); }

/* Card row */
.fc-row {
    display: flex; gap: 16px; align-items: flex-start; background: #fff; border: 1px solid var(--fc-line);
    border-radius: 12px; padding: 14px 16px;
}
.fc-row.editing { border: 2px solid var(--fc-teal); background: #f7fbfa; }
.fc-row-meta { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--fc-mute2); }
.fc-row-front { font-size: 15px; font-weight: 600; margin-top: 4px; white-space: pre-wrap; overflow-wrap: anywhere; }
.fc-row-back { font-size: 14px; color: var(--fc-mute); line-height: 20px; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
