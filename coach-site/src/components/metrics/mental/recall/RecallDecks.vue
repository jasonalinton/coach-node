<template>
    <!-- R6e · Deck order + categories (Figma 4742-6890). One deck order, dragged into place: sessions go deck by deck in
         it. Categories only group and filter, and a deck can be in several -->
    <div class="decks">
        <div class="head">
            <div class="flex-grow-1">
                <div class="rc-caps">Topics</div>
                <h1 class="rc-serif">Decks</h1>
            </div>
            <form v-if="addingCategory" class="new-cat" @submit.prevent="createCategory">
                <input class="rc-input" ref="newCat" v-model="newCategory" placeholder="Category name" />
                <button class="rc-btn small dark">Add</button>
                <button type="button" class="rc-quiet" @click="addingCategory = false">Cancel</button>
            </form>
            <button v-else class="rc-btn" @click="startNewCategory"><i class="fa-solid fa-plus"></i>New category</button>
        </div>

        <div class="filters">
            <span class="rc-caps">Category</span>
            <button class="filter" :class="{ selected: filter == null }" @click="filter = null">All<small>{{ store.decks.length }}</small></button>
            <span v-for="c in store.categories" :key="c.id" class="filter-wrap">
                <button class="filter" :class="{ selected: filter == c.id }" @click="filter = c.id">
                    <span class="rc-dot" :style="{ background: catColor(c) }"></span>{{ c.title }}<small>{{ decksIn(c.id).length }}</small>
                </button>
                <button v-if="filter == c.id" class="rc-quiet del-cat" :title="`Delete ${c.title} (its decks stay)`" @click="removeCategory(c)">
                    {{ confirmDelete == c.id ? 'Tap to delete' : 'Delete' }}
                </button>
            </span>
            <button class="filter" :class="{ selected: filter == 'none' }" @click="filter = 'none'">Uncategorised<small>{{ uncategorised.length }}</small></button>
        </div>

        <div class="order-note">
            <i class="fa-solid fa-bars-staggered"></i>
            <span class="flex-grow-1">Session order: Review next cards, then deck 1, deck 2, … (due cards first, then new). Drag <i class="fa-solid fa-grip-vertical"></i> to reorder.</span>
            <label class="mix"><input type="checkbox" class="switch" :checked="store.mixDecks" @change="store.setMixDecks($event.target.checked)" />Mix decks</label>
        </div>

        <div class="rc-card list" @dragover.prevent>
            <div v-for="(d, i) in shown" :key="d.id" class="deck-row" :class="{ dragging: dragID == d.id, over: overID == d.id && dragID != d.id }"
                 draggable="true" @dragstart="dragStart(d, $event)" @dragend="dragEnd" @dragover.prevent="overID = d.id" @drop.prevent="drop(d)">
                <span class="grip" title="Drag to reorder"><i class="fa-solid fa-grip-vertical"></i></span>
                <span class="num">{{ orderOf(d) }}</span>
                <div class="text">
                    <button class="title rc-serif" @click="$emit('open', d.id)">{{ d.title }}</button>
                    <div class="cats">
                        <span v-for="c in catsOf(d)" :key="c.id" class="cat"><span class="rc-dot" :style="{ background: catColor(c) }"></span>{{ c.title }}</span>
                        <span class="pick-wrap">
                            <button class="cat add" @click.stop="pickerFor = pickerFor == d.id ? null : d.id"><i class="fa-solid fa-plus"></i>Category</button>
                            <span v-if="pickerFor == d.id" class="picker" @click.stop>
                                <span class="rc-caps">Categories for {{ d.title }}</span>
                                <label v-for="c in store.categories" :key="c.id" class="opt">
                                    <input type="checkbox" :checked="(d.idCategories || []).includes(c.id)" @change="toggleCategory(d, c.id, $event.target.checked)" />
                                    <span class="rc-dot" :style="{ background: catColor(c) }"></span>{{ c.title }}
                                </label>
                                <span v-if="!store.categories.length" class="empty-cats">No categories yet.</span>
                                <button class="new-opt" @click="startNewCategory(d)"><i class="fa-solid fa-plus"></i>New category…</button>
                            </span>
                        </span>
                    </div>
                </div>
                <span class="cards">{{ store.cardsInDeck(d.id).length }} cards</span>
                <span class="due" :class="{ none: !dueOf(d) }">{{ dueOf(d) ? `${dueOf(d)} due` : 'nothing due' }}</span>
                <button class="open" title="Open" @click="$emit('open', d.id)"><i class="fa-solid fa-chevron-right"></i></button>
            </div>
            <div v-if="!shown.length" class="empty">No decks here.</div>
        </div>
    </div>
</template>

<script>
import { useFlashcardStore } from '@/store/flashcardStore'

const CATEGORY_COLORS = ['#7a5af8', '#e8572a', '#0e8a7d', '#d1495b', '#2b4bd8', '#a86a12', '#2f7d4f'];

export default {
    name: 'RecallDecks',
    emits: ['open'],
    data: function () {
        return {
            store: useFlashcardStore(),
            filter: null,          // null: all, a category id, or 'none'
            pickerFor: null,
            addingCategory: false,
            newCategory: '',
            newCategoryFor: null,  // a deck to put the new category on
            confirmDelete: null,
            dragID: null,
            overID: null,
        }
    },
    mounted() { document.addEventListener('click', this.closePicker); },
    beforeUnmount() { document.removeEventListener('click', this.closePicker); },
    computed: {
        uncategorised() { return this.store.decks.filter(d => !(d.idCategories || []).length); },
        /* Filtering keeps the deck order; it just hides the others */
        shown() {
            if (this.filter == null) return this.store.decks;
            if (this.filter == 'none') return this.uncategorised;
            return this.decksIn(this.filter);
        },
    },
    methods: {
        decksIn(idCategory) { return this.store.decks.filter(d => (d.idCategories || []).includes(idCategory)); },
        catsOf(d) { return this.store.categories.filter(c => (d.idCategories || []).includes(c.id)); },
        catColor(c) { return CATEGORY_COLORS[this.store.categories.indexOf(c) % CATEGORY_COLORS.length]; },
        orderOf(d) { return this.store.decks.indexOf(d) + 1; },
        dueOf(d) { let q = this.store.buildQueue(d.id); return q.next.length + q.due.length + q.fresh.length; },
        closePicker() { this.pickerFor = null; },
        toggleCategory(d, idCategory, on) {
            let ids = (d.idCategories || []).filter(x => x != idCategory);
            if (on) ids.push(idCategory);
            this.store.setDeckCategories(d.id, ids);
        },
        startNewCategory(deck) {
            this.newCategoryFor = deck && deck.id ? deck.id : null;
            this.pickerFor = null;
            this.addingCategory = true;
            this.$nextTick(() => this.$refs.newCat?.focus());
        },
        async createCategory() {
            let title = this.newCategory.trim();
            if (!title) return;
            let c = await this.store.saveCategory({ id: 0, title });
            if (!c) return;
            if (this.newCategoryFor) {
                let d = this.store.getDeck(this.newCategoryFor);
                await this.store.setDeckCategories(d.id, [...(d.idCategories || []), c.id]);
            }
            this.newCategory = '';
            this.newCategoryFor = null;
            this.addingCategory = false;
        },
        async removeCategory(c) {
            if (this.confirmDelete != c.id) { this.confirmDelete = c.id; setTimeout(() => this.confirmDelete = null, 3000); return; }
            if (await this.store.deleteCategory(c.id)) this.filter = null;
        },
        dragStart(d, e) {
            this.dragID = d.id;
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', String(d.id));
        },
        dragEnd() { this.dragID = null; this.overID = null; },
        /* Drops the dragged deck into this deck's place in the whole deck order (also when a category is filtered) */
        drop(target) {
            let from = this.dragID;
            this.dragEnd();
            if (from == null || from == target.id) return;
            let ids = this.store.decks.map(d => d.id);
            let fromIndex = ids.indexOf(from), toIndex = ids.indexOf(target.id);
            ids.splice(fromIndex, 1);
            ids.splice(toIndex, 0, from);
            this.store.reorderDecks(ids);
        },
    },
}
</script>

<style scoped>
.decks { display: flex; flex-direction: column; gap: 18px; }
.head { display: flex; align-items: flex-end; gap: 16px; }
.head h1 { font-size: 40px; font-weight: 500; margin: 6px 0 0; }
.new-cat { display: flex; gap: 8px; align-items: center; }
.new-cat .rc-input { width: 220px; padding: 8px 12px; font-size: 14px; }
.filters { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.filter-wrap { display: inline-flex; align-items: center; gap: 4px; }
.filter { display: inline-flex; gap: 6px; align-items: center; border: 1px solid var(--rc-line); background: var(--rc-card); border-radius: 99px; padding: 5px 11px; font-size: 13px; font-weight: 600; color: var(--rc-ink); }
.filter small { font-size: 12px; font-weight: 500; color: var(--rc-faint); }
.filter.selected { background: var(--rc-ink); border-color: var(--rc-ink); color: #fff; }
.filter.selected small { color: #d9d4ca; }
.del-cat { font-size: 12px; text-decoration: underline; }
.order-note { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-radius: 8px; background: var(--rc-blue-soft); font-size: 13px; font-weight: 500; }
.order-note > i { color: var(--rc-blue); }
.mix { display: inline-flex; align-items: center; gap: 8px; font-weight: 600; margin: 0; cursor: pointer; white-space: nowrap; }
.switch { appearance: none; width: 34px; height: 20px; border-radius: 99px; background: #d9d4ca; position: relative; cursor: pointer; flex: none; margin: 0; }
.switch::after { content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: left .15s; }
.switch:checked { background: var(--rc-green); }
.switch:checked::after { left: 16px; }
.list { overflow: visible; }
.deck-row { display: flex; align-items: center; gap: 14px; padding: 12px 18px 12px 12px; border-bottom: 1px solid var(--rc-line); background: var(--rc-card); }
.deck-row:first-child { border-radius: 8px 8px 0 0; }
.deck-row:last-child { border-bottom: 0; border-radius: 0 0 8px 8px; }
.deck-row.dragging { opacity: .5; }
.deck-row.over { box-shadow: inset 0 3px 0 var(--rc-blue); }
.grip { color: var(--rc-faint); cursor: grab; padding: 4px; }
.num { font-family: var(--rc-mono); font-size: 14px; color: var(--rc-soft); width: 18px; text-align: right; }
.text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.title { border: 0; background: transparent; padding: 0; text-align: left; font-size: 16px; font-weight: 500; color: var(--rc-ink); }
.title:hover { text-decoration: underline; }
.cats { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.cat { display: inline-flex; align-items: center; gap: 5px; border: 1px solid var(--rc-line); background: var(--rc-card); border-radius: 99px; padding: 1px 8px; font-size: 11px; font-weight: 600; color: var(--rc-soft); }
.cat .rc-dot { width: 6px; height: 6px; }
.cat.add { font-weight: 500; }
.pick-wrap { position: relative; }
.picker { position: absolute; left: 0; top: 24px; z-index: 4; width: 240px; display: flex; flex-direction: column; gap: 2px; padding: 8px; border-radius: 10px; background: var(--rc-card); border: 1px solid var(--rc-line); box-shadow: 0 8px 24px rgba(0, 0, 0, .12); }
.picker .rc-caps { font-size: 10px; padding: 2px 4px 6px; }
.opt { display: flex; align-items: center; gap: 10px; padding: 6px; border-radius: 6px; font-size: 14px; margin: 0; cursor: pointer; }
.opt:hover { background: var(--rc-paper); }
.opt input { accent-color: var(--rc-ink); width: 16px; height: 16px; }
.new-opt { border: 0; background: transparent; text-align: left; color: var(--rc-blue); font-size: 13px; font-weight: 600; padding: 6px; display: flex; gap: 8px; align-items: center; }
.empty-cats { font-size: 13px; color: var(--rc-soft); padding: 4px 6px; }
.cards { font-size: 13px; color: var(--rc-soft); white-space: nowrap; }
.due { width: 90px; text-align: right; font-size: 13px; font-weight: 600; white-space: nowrap; }
.due.none { color: var(--rc-faint); font-weight: 500; }
.open { border: 0; background: transparent; color: var(--rc-faint); }
.empty { padding: 16px 18px; color: var(--rc-soft); font-size: 14px; }
</style>
