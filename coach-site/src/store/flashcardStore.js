import { defineStore, acceptHMRUpdate } from 'pinia'
import { postEndpoint } from '../api/api'
import { replaceOrAddItem, removeItemByID } from '../../utility'
import { dayProps, localDate, isNew } from '../model/flashcards/flashcardSchedule'

/* Flashcards / spaced repetition on the Mental page (api/Flashcard). Cards carry their schedule (null while new);
   days are review counts per local day for the last 13 weeks. The queue is built here; ratings are scheduled on the
   server */
export const useFlashcardStore = defineStore('flashcard', {
    state: () => ({
        decks: [],
        cards: [],
        days: [],
        /* Every rating in the last 30 days: { idCard, rating, recallType, date } */
        recentReviews: [],
        isLoaded: false,
    }),
    getters: {
        today: () => localDate(),
        todayRecord(state) {
            return state.days.find(x => x.date == this.today) || { date: this.today, reviews: 0, new: 0 };
        },
    },
    actions: {
        fill() {
            return postEndpoint("Flashcard", "GetFlashcards", dayProps())
                .then(response => {
                    if (response?.status?.success) {
                        this.decks = response.result.decks;
                        this.cards = response.result.cards;
                        this.days = response.result.days;
                        this.recentReviews = response.result.recentReviews || [];
                        this.isLoaded = true;
                    }
                    return this.isLoaded;
                });
        },
        getDeck(id) {
            return this.decks.find(x => x.id == id);
        },
        /* The deck a card is shown under */
        cardDeck(card) {
            return this.getDeck(card.idDecks[0]);
        },
        cardsInDeck(idDeck) {
            return (idDeck == null) ? this.cards : this.cards.filter(x => x.idDecks.includes(idDeck));
        },
        /* Today's queue for a deck (null: all): due reviews, oldest due first, then new cards up to each deck's
           new-cards-per-day, less the new cards already started today */
        buildQueue(idDeck) {
            let today = this.today;
            let cards = this.cardsInDeck(idDeck);
            let due = cards.filter(x => !isNew(x) && x.schedule.dueDate <= today)
                .sort((a, b) => a.schedule.dueDate < b.schedule.dueDate ? -1 : 1);
            let fresh = [];
            for (let deck of this.decks) {
                if (idDeck != null && deck.id != idDeck) continue;
                let startedToday = this.cards.filter(x => x.idDecks[0] == deck.id && x.firstReviewedOn == today).length;
                let room = Math.max(0, deck.newCardsPerDay - startedToday);
                fresh.push(...cards.filter(x => isNew(x) && x.idDecks[0] == deck.id).slice(0, room));
            }
            return { due, fresh };
        },
        /* Creates the card when its id is 0. deckTitle finds the deck, or creates it */
        saveCard(card, deckTitle) {
            return postEndpoint("Flashcard", "SaveCard", { card, deckTitle, ...dayProps() })
                .then(response => {
                    if (!response?.status?.success) return undefined;
                    if (!this.getDeck(response.result.idDecks[0])) this.fill();
                    replaceOrAddItem(response.result, this.cards);
                    return response.result;
                });
        },
        deleteCard(id) {
            return postEndpoint("Flashcard", "DeleteCard", { id })
                .then(response => {
                    if (response?.status?.success) removeItemByID(id, this.cards);
                    return response?.status?.success;
                });
        },
        saveDeck(deck) {
            return postEndpoint("Flashcard", "SaveDeck", { deck })
                .then(response => {
                    if (!response?.status?.success) return undefined;
                    replaceOrAddItem(response.result, this.decks);
                    return response.result;
                });
        },
        archiveDeck(id) {
            return postEndpoint("Flashcard", "ArchiveDeck", { id })
                .then(response => {
                    if (response?.status?.success) removeItemByID(id, this.decks);
                    return response?.status?.success;
                });
        },
        /* kind: due (today's session) / picked (cards chosen to review now) */
        startSession(idDeck, kind = 'due') {
            return postEndpoint("Flashcard", "StartReviewSession", { idDeck, kind })
                .then(response => response?.status?.success ? response.result : null);
        },
        endSession(id) {
            if (!id) return Promise.resolve();
            return postEndpoint("Flashcard", "EndReviewSession", { id });
        },
        /* Returns { card, idCardReview, isAgain }. recallType: typing / speaking / flipping; answerText: what was typed
           or said (dropped when flipping) */
        /* isPractice: picked sessions with "practice only" on. The grade is logged; the card's schedule doesn't change */
        rateCard(idCard, idReviewSession, rating, durationMs, recallType = 'flipping', answerText = null, isPractice = false) {
            let wasNew = !isPractice && isNew(this.cards.find(x => x.id == idCard) || {});
            return postEndpoint("Flashcard", "RateCard", { idCard, idReviewSession, rating, durationMs, recallType, answerText, isPractice, ...dayProps() })
                .then(response => {
                    if (!response?.status?.success) return undefined;
                    replaceOrAddItem(response.result.card, this.cards);
                    this.countReview(wasNew, 1);
                    this.recentReviews.push({ idCard, rating, recallType, isPractice, date: this.today, idCardReview: response.result.idCardReview });
                    return response.result;
                });
        },
        /* previous: the card as it was before the rating */
        undoReview(idCardReview, previous, isPractice = false) {
            return postEndpoint("Flashcard", "UndoReview", { idCardReview, schedule: previous.schedule, ...dayProps() })
                .then(response => {
                    if (!response?.status?.success) return undefined;
                    replaceOrAddItem(response.result, this.cards);
                    this.countReview(!isPractice && isNew(previous), -1);
                    this.recentReviews = this.recentReviews.filter(x => x.idCardReview != idCardReview);
                    return response.result;
                });
        },
        countReview(wasNew, n) {
            let record = this.days.find(x => x.date == this.today);
            if (!record) {
                record = { date: this.today, reviews: 0, new: 0 };
                this.days.push(record);
            }
            record.reviews = Math.max(0, record.reviews + n);
            if (wasNew) record.new = Math.max(0, record.new + n);
        },
    }
});

if (import.meta.hot) {
    import.meta.hot.accept(acceptHMRUpdate(useFlashcardStore, import.meta.hot))
}
