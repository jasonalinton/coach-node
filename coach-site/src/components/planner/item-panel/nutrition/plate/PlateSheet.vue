<template>
    <Teleport to="body">
        <div class="plate-sheet-backdrop" @click.self="close">
            <div ref="sheet" class="plate-sheet" role="dialog" aria-modal="true" tabindex="-1"
                 :aria-label="`Log ${mealName}`">
                <span class="grabber"></span>

                <!-- R5. Logged -->
                <div v-if="logged" class="logged-view">
                    <div class="logged plate-card">
                        <div class="logged-head">
                            <span class="logged-title">{{ logged.mealName }}</span>
                            <span class="mono muted">{{ logged.timeText }}</span>
                        </div>
                        <div v-for="item in logged.items" :key="item.key" class="logged-row">
                            <PlateThumb :food="item.food" :size="22" />
                            <span class="logged-name">{{ item.food.name }}</span>
                            <span class="mono muted">{{ formatAmount(item.food, item.idUnit, item.quantity) }}</span>
                            <span class="mono strong">{{ Math.round(nutrientsOf(item.food, item.idUnit, item.quantity).calories) }}</span>
                        </div>
                        <div class="logged-total">
                            <span class="mono strong" :class="{ over: loggedPercent > 100 }">
                                {{ logged.mealName }} now {{ Math.round(logged.mealCalories) }} cal · {{ loggedPercent }}% of target
                            </span>
                            <button class="text-btn" type="button" :disabled="undoing" @click="undo">{{ undoing ? 'Undoing…' : 'Undo' }}</button>
                        </div>
                    </div>
                    <div v-if="showSaveUsual" class="save-usual">
                        <div class="save-text">
                            <span class="card-title">{{ saveState == 'saved' ? `Saved as a usual ${mealName.toLowerCase()}` : `Save as a usual ${mealName.toLowerCase()}?` }}</span>
                            <span class="mono muted">{{ saveState == 'saved' ? 'It shows up as one tap next time' : 'Shows up as one tap next time' }}</span>
                        </div>
                        <button v-if="saveState != 'saved'" class="save-btn" type="button" :disabled="saveState == 'saving'"
                                @click="saveUsual">{{ saveState == 'saving' ? 'Saving…' : 'Save' }}</button>
                    </div>
                    <span v-if="error" class="error">{{ error }}</span>
                    <button class="done-btn" type="button" @click="close">Done</button>
                </div>

                <template v-else>
                    <!-- Header: the meal (tap to switch), the time and what's logged to it so far -->
                    <div class="header">
                        <div class="titles">
                            <button class="meal-btn" type="button" aria-haspopup="listbox" :aria-expanded="showMealMenu"
                                    @click="showMealMenu = !showMealMenu">
                                <span class="meal-title">{{ mealName }}</span>
                                <svg class="caret" viewBox="0 0 12 12"><path d="M2.5 4.5L6 8l3.5-3.5" /></svg>
                            </button>
                            <span class="mono muted">{{ headerSubtitle }}</span>
                            <div v-if="showMealMenu" class="meal-menu" role="listbox">
                                <button v-for="meal in meals" :key="meal.name" type="button" role="option"
                                        :aria-selected="meal.name == mealName" :class="{ on: meal.name == mealName }"
                                        @click="switchMeal(meal.name)">{{ meal.name }}</button>
                            </div>
                        </div>
                        <button class="close-btn" type="button" aria-label="Close" @click="close">
                            <svg viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8" /></svg>
                        </button>
                    </div>

                    <div class="body" :class="{ searching: isSearching }">
                        <!-- Search: your foods, or a barcode (UPC). At the top while searching -->
                        <label class="search" :class="{ active: isSearching }">
                            <svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="5" /><path d="M11 11l3.5 3.5" /></svg>
                            <input ref="search" v-model="query" type="text" inputmode="search" enterkeyhint="search" placeholder="Search or type a barcode"
                                   aria-label="Search your foods or type a barcode" @input="queueSearch" @keydown.esc.stop="clearSearch" />
                            <button v-if="query" class="text-btn" type="button" @click="clearSearch">Clear</button>
                        </label>

                        <!-- R4. Search results -->
                        <template v-if="isSearching">
                            <span class="section-label">{{ isUPC ? 'BARCODE' : 'YOUR FOODS' }}</span>
                            <span v-if="searchState == 'busy'" class="mono muted pad">Searching…</span>
                            <span v-else-if="results.length == 0" class="mono muted pad">No foods match "{{ query.trim() }}"</span>
                            <button v-for="(food, index) in results" :key="food.id || `new:${index}`" type="button"
                                    class="result" :class="{ picked: !!itemFor(food) }" @click="addResult(food)">
                                <PlateThumb :food="food" :size="30" />
                                <span class="result-text">
                                    <span class="result-name">{{ food.name }}</span>
                                    <span class="mono muted">{{ resultMeta(food) }}</span>
                                </span>
                                <span class="result-add" :class="{ on: !!itemFor(food) }">{{ itemFor(food) ? servingsText(itemFor(food)) : '+' }}</span>
                                <span class="mono strong">{{ Math.round(nutrientsOf(food, food.idUnit || (defaultUnit(food) || {}).id, food.quantity > 0 ? food.quantity : 1).calories) }}</span>
                            </button>
                        </template>

                        <template v-else>
                            <span v-if="loading && !options" class="mono muted pad">Loading…</span>

                            <!-- R1. The usual (worked out from history) and saved usuals: one tap puts all of it on the plate -->
                            <div v-for="card in usualCards" :key="card.key" class="usual plate-card">
                                <span class="thumbs">
                                    <PlateThumb v-for="food in card.foods.slice(0, 3)" :key="food.id" :food="food" :size="24" />
                                </span>
                                <span class="usual-text">
                                    <span class="card-title">{{ card.title }}</span>
                                    <span class="mono muted">{{ card.meta }}</span>
                                </span>
                                <button class="add-all" type="button" :class="{ on: card.onPlate }" @click="addCard(card)">
                                    {{ card.onPlate ? 'On plate' : 'Add all' }}
                                </button>
                                <button v-if="card.saved" class="remove-usual" type="button" :aria-label="`Remove ${card.title}`"
                                        title="Remove this usual" @click="removeSaved(card)">
                                    <svg viewBox="0 0 12 12"><path d="M3 3l6 6M9 3l-6 6" /></svg>
                                </button>
                            </div>

                            <!-- R2/R3. Go-to foods at this meal, then anything else on the plate -->
                            <template v-if="gridFoods.length > 0">
                                <span class="section-label">GO-TO AT {{ mealName.toUpperCase() }}</span>
                                <div class="grid">
                                    <PlateTile v-for="food in gridFoods" :key="food.id" :food="food" :item="itemFor(food)"
                                               @add="toggleFood(food)" @hold="openAmount(food)" />
                                </div>
                                <span class="hint mono muted">Tap to pick or unpick · hold to set the amount</span>
                            </template>
                            <PlateAmountCard v-if="amountItem" :item="amountItem"
                                             @update="updateItem" @remove="removeItem(amountItem.key)" @close="amountKey = null" />

                            <!-- Recent meals: one tap repeats one -->
                            <template v-if="recentCards.length > 0">
                                <span class="section-label">REPEAT A MEAL</span>
                                <div class="recent-strip">
                                    <button v-for="card in recentCards" :key="card.key" class="recent plate-card" type="button" @click="addCard(card)">
                                        <span class="thumbs">
                                            <PlateThumb v-for="food in card.foods.slice(0, 3)" :key="food.id" :food="food" :size="20" />
                                        </span>
                                        <span class="recent-title">{{ card.title }}</span>
                                        <span class="mono muted">{{ card.calories }} cal · repeat</span>
                                    </button>
                                </div>
                            </template>

                            <span v-if="options && isEmpty" class="empty">
                                Nothing logged at {{ mealName.toLowerCase() }} in the last 90 days. Search for a food to start a plate.
                            </span>
                        </template>
                        <span v-if="error" class="error">{{ error }}</span>
                    </div>

                    <!-- The plate so far -->
                    <div v-if="plate.length > 0" class="footer">
                        <PlateBar :items="plate" :meal="mealName" :target="target" :busy="logging" @log="log" />
                    </div>
                </template>
            </div>
        </div>
    </Teleport>
</template>

<script>
import { usePhysicalStore } from '@/store/physicalStore';
import PlateTile from './PlateTile.vue';
import PlateBar from './PlateBar.vue';
import PlateAmountCard from './PlateAmountCard.vue';
import PlateThumb from './PlateThumb.vue';
import { MEALS } from '../../../../../model/constants';
import {
    mealConfig, mealForTime, mealTarget, nutrientsOf, plateTotals, formatAmount, servingsText, defaultUnit,
    foodKey, plateItem, addToPlate, addPlateFoods, plateName, sameFoods
} from './plateUtility';
import { isSameDate, setTimeFromDate, toShortTimeString } from '../../../../../../utility/timeUtility';

// A barcode: only digits, the length of a UPC/EAN
const UPC_PATTERN = /^\d{8,14}$/;

/* The plate sheet (Figma "Log food — plate builder (rethink)", Nutriton page). Build a plate for a meal from its
 * go-to foods, its usual (worked out from history or saved), recent meals and search, then log it in one request.
 * meal: the meal it opens on (default: the one that fits the time); date: the day to log on (at the current time);
 * mealID: the meal to add to, when it's opened from one that exists */
export default {
    name: 'PlateSheet',
    components: { PlateTile, PlateBar, PlateAmountCard, PlateThumb },
    props: {
        meal: String,
        date: { type: [Date, String], default: () => new Date() },
        mealID: Number
    },
    emits: ['close'],
    data: function () {
        return {
            physicalStore: undefined,
            meals: MEALS,
            mealName: mealConfig(this.meal || mealForTime()).name,
            showMealMenu: false,
            options: undefined,
            loading: false,
            loadToken: 0,
            plate: [],
            amountKey: null,
            query: '',
            results: [],
            searchState: 'idle',
            searchTimer: undefined,
            searchToken: 0,
            logging: false,
            logged: null,
            undoing: false,
            saveState: 'idle',
            error: '',
            now: new Date(),
            previousFocus: undefined
        }
    },
    created: function() {
        this.physicalStore = usePhysicalStore();
        this.load();
    },
    mounted: function() {
        this.previousFocus = document.activeElement;
        this.$nextTick(() => this.$refs.sheet && this.$refs.sheet.focus());
        // Escape closes the meal menu, else the sheet (the search box's Escape clears it and stops here)
        this.onKey = event => {
            if (event.key != 'Escape') return;
            if (this.showMealMenu) this.showMealMenu = false;
            else this.close();
        };
        window.addEventListener('keydown', this.onKey);
    },
    beforeUnmount: function() {
        window.removeEventListener('keydown', this.onKey);
        clearTimeout(this.searchTimer);
        if (this.previousFocus && this.previousFocus.focus) this.previousFocus.focus();
    },
    computed: {
        day() {
            return new Date(this.date);
        },
        target() {
            return mealTarget(this.mealName);
        },
        // What's already logged to this meal on the day
        consumedCalories() {
            let name = this.mealName.toLowerCase();
            return (this.physicalStore ? this.physicalStore.meals : [])
                .filter(m => m.dateTime && isSameDate(m.dateTime, this.day) && (m.name || '').toLowerCase() == name)
                .reduce((sum, m) => sum + (m.calories || 0), 0);
        },
        timeText() {
            if (isSameDate(this.day, this.now)) return toShortTimeString(this.now);
            return this.day.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
        },
        headerSubtitle() {
            return `${this.timeText} · ${Math.round(this.consumedCalories)} of ${this.target} cal`;
        },
        goTos() {
            return this.options ? this.options.goTos || [] : [];
        },
        timesLogged() {
            let times = {};
            this.goTos.forEach(g => { times[g.foodItem.id] = g.timesLogged; });
            return times;
        },
        // Go-to foods, then foods on the plate that aren't go-tos (added from search or a meal), so they can be changed too
        gridFoods() {
            let foods = this.goTos.map(g => g.foodItem);
            let ids = new Set(foods.map(f => f.id));
            this.plate.forEach(item => {
                if (!ids.has(item.food.id)) {
                    foods.push(item.food);
                    ids.add(item.food.id);
                }
            });
            return foods;
        },
        amountItem() {
            return this.plate.find(item => item.key == this.amountKey);
        },
        savedUsuals() {
            return this.options ? this.options.savedUsuals || [] : [];
        },
        usualCards() {
            if (!this.options) return [];
            let cards = [];
            let usual = this.options.usual;
            if (usual && usual.foodItems.length > 0 && !this.savedUsuals.some(u => sameFoods(u.foodItems, usual.foodItems.map(plateItem)))) {
                cards.push({
                    key: 'usual', saved: false, foods: usual.foodItems,
                    title: `Your usual ${this.mealName.toLowerCase()}`,
                    meta: `${usual.timesLogged}× in 90 days · ${this.platesCalories(usual.foodItems)} cal`,
                });
            }
            this.savedUsuals.filter(u => u.foodItems.length > 0).forEach(u => cards.push({
                key: `saved:${u.mealID}`, id: u.mealID, saved: true, foods: u.foodItems,
                title: u.name, meta: `Saved usual · ${this.platesCalories(u.foodItems)} cal`,
            }));
            // Usual cards toggle: "On plate" takes their foods back off
            return cards.map(card => ({ ...card, toggles: true, onPlate: card.foods.every(food => !!this.itemFor(food)) }));
        },
        recentCards() {
            if (!this.options) return [];
            return (this.options.recentMeals || []).filter(m => m.foodItems.length > 0).map(m => ({
                key: `recent:${m.mealID}`, foods: m.foodItems, calories: this.platesCalories(m.foodItems),
                title: `${m.dateTime ? new Date(m.dateTime).toLocaleDateString(undefined, { weekday: 'short' }) : ''} ${(m.name || '').toLowerCase()}`.trim(),
            }));
        },
        isEmpty() {
            return this.goTos.length == 0 && this.usualCards.length == 0 && this.recentCards.length == 0 && this.plate.length == 0;
        },
        isSearching() {
            return this.query.trim().length > 0;
        },
        isUPC() {
            return UPC_PATTERN.test(this.query.trim());
        },
        loggedPercent() {
            return this.logged && this.target > 0 ? Math.round((this.logged.mealCalories / this.target) * 100) : 0;
        },
        // Offer to save the plate as a usual unless a saved usual has the same foods
        showSaveUsual() {
            if (!this.logged || this.logged.items.length == 0) return false;
            if (this.saveState == 'saved') return true;
            return !this.savedUsuals.some(u => sameFoods(u.foodItems, this.logged.items));
        }
    },
    methods: {
        nutrientsOf,
        formatAmount,
        servingsText,
        defaultUnit,
        async load() {
            let token = ++this.loadToken;
            this.loading = true;
            this.error = '';
            try {
                let options = await this.physicalStore.getMealLogOptions(this.mealName);
                if (token != this.loadToken) return;
                this.options = options || { goTos: [], savedUsuals: [], recentMeals: [] };
            } catch (error) {
                if (token == this.loadToken) this.error = "Couldn't load this meal's foods";
            } finally {
                if (token == this.loadToken) this.loading = false;
            }
        },
        platesCalories(foods) {
            return Math.round(plateTotals(foods.map(plateItem)).calories);
        },
        itemFor(food) {
            return food && food.id ? this.plate.find(item => item.key == foodKey(food)) : undefined;
        },
        // A go-to's food has the usual amount; prefer it over the same food from search
        withUsualAmount(food) {
            let goTo = this.goTos.find(g => g.foodItem.id == food.id);
            return goTo ? goTo.foodItem : food;
        },
        addFood(food) {
            this.plate = addToPlate(this.plate, this.withUsualAmount(food));
        },
        // A tap picks a food, at its usual amount, or takes it back off the plate. The amount card changes how much
        toggleFood(food) {
            let item = this.itemFor(food);
            if (item) this.removeItem(item.key);
            else this.addFood(food);
        },
        openAmount(food) {
            if (!this.itemFor(food)) this.addFood(food);
            this.amountKey = foodKey(food);
        },
        updateItem(item) {
            this.plate = this.plate.map(i => i.key == item.key ? item : i);
        },
        removeItem(key) {
            this.plate = this.plate.filter(i => i.key != key);
            if (this.amountKey == key) this.amountKey = null;
        },
        /* A usual or past meal: puts its foods that aren't on the plate on it (foods already picked keep their amount).
         * A usual that's all on the plate comes back off it */
        addCard(card) {
            if (card.onPlate && card.toggles) {
                let keys = new Set(card.foods.map(foodKey));
                this.plate = this.plate.filter(item => !keys.has(item.key));
                if (keys.has(this.amountKey)) this.amountKey = null;
                return;
            }
            this.plate = addPlateFoods(this.plate, card.foods.filter(food => !this.itemFor(food)));
        },
        switchMeal(name) {
            this.showMealMenu = false;
            if (name == this.mealName) return;
            this.mealName = name;
            this.options = undefined;
            this.load();
        },
        queueSearch() {
            clearTimeout(this.searchTimer);
            if (!this.isSearching) {
                this.results = [];
                this.searchState = 'idle';
                return;
            }
            this.searchState = 'busy';
            this.searchTimer = setTimeout(this.search, 300);
        },
        async search() {
            let query = this.query.trim();
            if (!query) return;
            let token = ++this.searchToken;
            try {
                let results = UPC_PATTERN.test(query)
                    ? await this.physicalStore.searchFoodUPC(query)
                    : await this.physicalStore.searchLocalFoodItems(query);
                if (token != this.searchToken) return;
                // Foods eaten at this meal first, most often first
                this.results = (results || [])
                    .map(food => food.id ? this.withUsualAmount(food) : food)
                    .map((food, index) => ({ food, index, times: this.timesLogged[food.id] || 0 }))
                    .sort((a, b) => b.times - a.times || a.index - b.index)
                    .map(r => r.food);
                this.searchState = 'idle';
            } catch (error) {
                if (token != this.searchToken) return;
                this.results = [];
                this.searchState = 'idle';
                this.error = "Search didn't work";
            }
        },
        clearSearch() {
            this.query = '';
            this.queueSearch();
        },
        resultMeta(food) {
            let parts = [];
            if (food.brandName) parts.push(food.brandName);
            let unit = food.idUnit ? food.idUnit : (defaultUnit(food) || {}).id;
            parts.push(formatAmount(food, unit, food.quantity > 0 ? food.quantity : 1));
            let times = this.timesLogged[food.id];
            if (times) parts.push(`${times}× ${this.mealName.toLowerCase()}`);
            if (!food.id) parts.push('new');
            return parts.join(' · ');
        },
        // A barcode result that isn't saved yet is saved first, so it can be logged by ID
        async addResult(food) {
            this.error = '';
            if (!food.id) {
                try {
                    let saved = await this.physicalStore.saveFoodItem(food);
                    if (!saved || !saved.id) throw new Error();
                    this.results = this.results.map(r => r == food ? saved : r);
                    food = saved;
                } catch (error) {
                    this.error = `Couldn't save ${food.name}`;
                    return;
                }
            }
            this.toggleFood(food);
        },
        async log() {
            if (this.logging || this.plate.length == 0) return;
            this.logging = true;
            this.error = '';
            let dateTime = new Date(this.day);
            setTimeFromDate(dateTime, new Date());
            let sameMeal = this.meal && this.meal.toLowerCase() == this.mealName.toLowerCase();
            try {
                let result = await this.physicalStore.logPlate({
                    mealID: sameMeal && this.mealID > 0 ? this.mealID : undefined,
                    meal: this.mealName,
                    dateTime,
                    items: this.plate.map(item => ({ foodItemID: item.food.id, idUnit: item.idUnit, quantity: item.quantity }))
                });
                this.logged = {
                    meal: result.meal, mealFoodItemIDs: result.mealFoodItemIDs || [],
                    mealName: this.mealName, items: this.plate,
                    mealCalories: result.meal ? result.meal.calories || 0 : plateTotals(this.plate).calories,
                    timeText: toShortTimeString(dateTime),
                };
                this.saveState = 'idle';
                this.plate = [];
                this.amountKey = null;
                this.clearSearch();
            } catch (error) {
                this.error = error.message || "Couldn't log the plate";
            } finally {
                this.logging = false;
            }
        },
        // Takes the logged foods back off the meal and puts them back on the plate
        async undo() {
            if (!this.logged || this.undoing) return;
            this.undoing = true;
            this.error = '';
            try {
                await this.physicalStore.undoLogPlate(this.logged.meal.id, this.logged.mealFoodItemIDs);
                this.plate = this.logged.items;
                this.logged = null;
            } catch (error) {
                this.error = error.message || "Couldn't undo";
            } finally {
                this.undoing = false;
            }
        },
        async saveUsual() {
            if (!this.logged || this.saveState != 'idle') return;
            this.saveState = 'saving';
            this.error = '';
            let items = this.logged.items;
            try {
                await this.physicalStore.saveUsualMeal(this.logged.mealName, plateName(items),
                    items.map(item => ({ foodItemID: item.food.id, idUnit: item.idUnit, quantity: item.quantity })));
                this.saveState = 'saved';
                this.load();
            } catch (error) {
                this.saveState = 'idle';
                this.error = error.message || "Couldn't save the usual";
            }
        },
        async removeSaved(card) {
            this.error = '';
            try {
                await this.physicalStore.removeUsualMeal(card.id);
                this.load();
            } catch (error) {
                this.error = error.message || "Couldn't remove the usual";
            }
        },
        close() {
            this.$emit('close');
        }
    }
}
</script>

<style scoped>
.plate-sheet-backdrop {
    position: fixed;
    inset: 0;
    z-index: 2000;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    background-color: rgba(28, 31, 26, .35);
}

.plate-sheet {
    display: flex;
    flex-direction: column;
    width: min(420px, 100vw);
    max-height: 92vh;
    padding: 10px 8px 12px;
    border-radius: 24px 24px 0 0;
    background-color: #F6F5F0;
    color: #1C1F1A;
    font-family: 'Hanken Grotesk', system-ui, sans-serif;
    text-align: left;
    outline: none;
    box-shadow: 0 -8px 32px rgba(0, 0, 0, .12);
}

@media (min-width: 700px) {
    .plate-sheet-backdrop {
        align-items: center;
    }

    .plate-sheet {
        border-radius: 24px;
        max-height: 88vh;
    }
}

.grabber {
    flex-shrink: 0;
    align-self: center;
    width: 36px;
    height: 4px;
    margin-bottom: 10px;
    border-radius: 2px;
    background-color: #CFCCC2;
}

.mono {
    font-family: 'Space Mono', monospace;
    font-size: 11px;
}

.muted {
    color: #7B7E74;
}

.strong {
    font-weight: 700;
    color: #1C1F1A;
    white-space: nowrap;
}

.pad {
    padding: 4px 8px;
}

.plate-card {
    border-radius: 16px;
    border: 1px solid #E4E2DA;
    background-color: #FFFFFF;
}

.card-title {
    font-size: 14px;
    font-weight: 600;
}

.text-btn {
    padding: 0;
    border: none;
    background: none;
    color: #1C1F1A;
    font-size: 12px;
    font-weight: 700;
}

/* Header */
.header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 8px 12px;
}

.titles {
    position: relative;
    display: flex;
    flex-direction: column;
}

.meal-btn {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0;
    border: none;
    background: none;
    color: #1C1F1A;
}

.meal-title {
    font-size: 26px;
    font-weight: 700;
    line-height: 32px;
}

.caret {
    width: 14px;
    height: 14px;
    fill: none;
    stroke: #7B7E74;
    stroke-width: 1.6;
}

.meal-menu {
    position: absolute;
    top: 36px;
    left: 0;
    z-index: 2;
    display: flex;
    flex-direction: column;
    min-width: 150px;
    padding: 6px;
    border-radius: 14px;
    border: 1px solid #E4E2DA;
    background-color: #FFFFFF;
    box-shadow: 0 8px 24px rgba(0, 0, 0, .12);
}

.meal-menu button {
    padding: 8px 10px;
    border: none;
    border-radius: 10px;
    background: none;
    color: #1C1F1A;
    font-size: 14px;
    font-weight: 500;
    text-align: left;
}

.meal-menu button:hover {
    background-color: #F6F5F0;
}

.meal-menu button.on {
    background-color: #1C1F1A;
    color: #FFFFFF;
}

.close-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    border: none;
    border-radius: 16px;
    background-color: #ECEAE3;
}

.close-btn svg {
    width: 12px;
    height: 12px;
    stroke: #1C1F1A;
    stroke-width: 1.8;
    stroke-linecap: round;
}

/* Body */
.body {
    display: flex;
    flex-direction: column;
    gap: 12px;
    flex-grow: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0 8px 4px;
}

/* The body scrolls; its sections keep their height instead of shrinking to fit */
.body > * {
    flex-shrink: 0;
}

.section-label {
    font-family: 'Space Mono', monospace;
    font-size: 10px;
    font-weight: 700;
    color: #7B7E74;
    letter-spacing: .04em;
}

.thumbs {
    display: flex;
    flex-shrink: 0;
}

.thumbs > * + * {
    margin-left: -6px;
}

.thumbs > * {
    box-shadow: 0 0 0 2px #FFFFFF;
}

.usual {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 10px 12px 14px;
}

.usual-text {
    display: flex;
    flex-direction: column;
    flex-grow: 1;
    min-width: 0;
}

.usual-text .card-title {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.add-all {
    flex-shrink: 0;
    padding: 8px 12px;
    border: none;
    border-radius: 10px;
    background-color: #1C1F1A;
    color: #FFFFFF;
    font-size: 12px;
    font-weight: 700;
}

.add-all.on {
    background-color: #E3EBD9;
    color: #3F5A2E;
}

.remove-usual {
    display: flex;
    flex-shrink: 0;
    padding: 4px;
    border: none;
    background: none;
}

.remove-usual svg {
    width: 12px;
    height: 12px;
    stroke: #7B7E74;
    stroke-width: 1.6;
    stroke-linecap: round;
}

.grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
}

.hint {
    margin-top: -4px;
    font-size: 10px;
}

.recent-strip {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    padding-bottom: 2px;
}

.recent {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    flex-shrink: 0;
    padding: 10px 12px;
    color: #1C1F1A;
    text-align: left;
}

.recent-title {
    font-size: 12px;
    font-weight: 600;
    text-transform: capitalize;
}

.recent .mono {
    font-size: 10px;
}

.search {
    display: flex;
    align-items: center;
    gap: 8px;
    order: 10;
    flex-shrink: 0;
    height: 44px;
    margin: 0;
    padding: 0 14px;
    border-radius: 14px;
    border: 1.5px solid transparent;
    background-color: #ECEAE3;
}

.search.active {
    order: -1;
    border-color: #1C1F1A;
    background-color: #FFFFFF;
}

.search svg {
    flex-shrink: 0;
    width: 16px;
    height: 16px;
    fill: none;
    stroke: #7B7E74;
    stroke-width: 1.8;
    stroke-linecap: round;
}

.search input {
    flex-grow: 1;
    min-width: 0;
    border: none;
    background: none;
    color: #1C1F1A;
    font-size: 16px;
    outline: none;
}

.result {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 14px;
    border: 1px solid #E4E2DA;
    background-color: #FFFFFF;
    color: #1C1F1A;
    text-align: left;
}

.result.picked {
    background-color: #E3EBD9;
    border-color: #3F5A2E;
}

.result-text {
    display: flex;
    flex-direction: column;
    flex-grow: 1;
    min-width: 0;
}

.result-name {
    font-size: 14px;
    font-weight: 600;
    text-transform: capitalize;
}

.result-text .mono {
    font-size: 10px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.result-add {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    min-width: 28px;
    height: 28px;
    padding: 0 6px;
    border-radius: 14px;
    background-color: #F6F5F0;
    font-size: 16px;
    font-weight: 700;
}

.result-add.on {
    background-color: #3F5A2E;
    color: #FFFFFF;
    font-family: 'Space Mono', monospace;
    font-size: 11px;
}

.empty {
    padding: 8px;
    font-size: 13px;
    color: #55584F;
}

.error {
    padding: 0 8px;
    font-size: 12px;
    color: #C23B1A;
}

.footer {
    flex-shrink: 0;
    padding: 10px 0 0;
}

/* Logged */
.logged-view {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 0 8px;
}

.logged {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 16px;
    border-radius: 18px;
}

.logged-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.logged-title {
    font-size: 22px;
    font-weight: 700;
}

.logged-row {
    display: flex;
    align-items: center;
    gap: 10px;
}

.logged-name {
    flex-grow: 1;
    min-width: 0;
    font-size: 14px;
    font-weight: 500;
    text-transform: capitalize;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.logged-total {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
}

.logged-total .over {
    color: #E4572E;
}

.save-usual {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 14px;
    border-radius: 16px;
    background-color: #FBEEE4;
}

.save-text {
    display: flex;
    flex-direction: column;
    flex-grow: 1;
}

.save-btn {
    padding: 8px 12px;
    border: none;
    border-radius: 10px;
    background-color: #E4572E;
    color: #FFFFFF;
    font-size: 12px;
    font-weight: 700;
}

.save-btn:disabled {
    opacity: .6;
}

.done-btn {
    height: 44px;
    border: none;
    border-radius: 14px;
    background-color: #1C1F1A;
    color: #FFFFFF;
    font-size: 15px;
    font-weight: 700;
}
</style>
