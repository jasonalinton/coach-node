<template>
    <div class="dash-nutrition d-flex flex-column">
        <!-- The required meals (Verification settings), then any other meal logged on the day. Tapping a tile
             verifies it: what's logged for that meal is right, even when nothing is -->
        <div v-if="tiles.length > 0" class="meals d-flex flex-row flex-wrap">
            <button v-for="tile in tiles" :key="tile.key" class="meal d-flex flex-column" type="button"
                    :class="{ verified: tile.verified }" :aria-pressed="tile.verified"
                    :aria-label="`${tile.name}, ${tile.time}: ${tile.verified ? 'verified' : 'not verified'}`"
                    @click="toggleTile(tile)">
                <span class="status" :class="{ verified: tile.verified }">
                    <svg v-if="tile.verified" viewBox="0 0 16 16"><path d="M4.5 8.2l2.3 2.3 4.7-4.8" /></svg>
                </span>
                <span class="meal-name">{{ tile.name }}</span>
                <span class="meal-time">{{ tile.time }}</span>
            </button>
        </div>
        <span v-else class="empty">No meals logged</span>

        <!-- Span: the span sets the bar size, so a chart never has more than 30 bars -->
        <div class="span-row d-flex flex-row flex-wrap align-items-center">
            <DashSegmented :options="spans" :modelValue="span" @update:modelValue="selectSpan" />
            <span class="bar-unit ms-auto">by {{ spanConfig.unit }}</span>
        </div>

        <div v-for="metric in metricRows" :key="metric.key" class="metric d-flex flex-column">
            <div class="metric-top d-flex flex-row align-items-baseline">
                <span class="metric-name flex-grow-1">{{ metric.text }}</span>
                <span class="metric-value">{{ metric.headline }}</span>
            </div>
            <DashNutrientChart :buckets="metric.buckets" :color="metric.color" :unit="metric.unit"
                               :goalLine="metric.goalLine" :goalLabel="metric.goalLabel" :format="formatNumber" />
            <span class="metric-note">{{ metric.note }}</span>
        </div>
    </div>
</template>

<script>
import DashNutrientChart from './DashNutrientChart.vue';
import DashSegmented from './DashSegmented.vue';
import { SPANS, getSpan, spanRanges, spanTick, spanTitle } from './dashSpans';
import { NUTRITION_GOAL, VERIFICATION_CATEGORY } from '../../../../model/constants';
import { MEAL_SLOTS, slotKey, CARD_KEY, cardOptions } from './dashVerification';
import { startOfDay, endOfDay, addDay, toShortTimeString } from '../../../../../utility/timeUtility';

const METRICS = [
    { key: 'calories', text: 'Calories', unit: 'kcal', color: '#F4511E' },
    { key: 'protein', text: 'Protein', unit: 'g', color: '#E25555' },
    { key: 'water', text: 'Water', unit: 'oz', color: '#3B99FC' },
];

/* The day's meals already loaded in physicalStore, in time order */
/* The Nutrition section's meal tiles for a day: one per required meal slot (in force that day), with the meal logged
 * for it, matched by name, then a tile per other meal logged. A slot tile is verified by its Verification row; another
 * meal by its iteration's isVerified. required: whether the tile has to be verified before the section can be */
export function mealTiles({ physicalStore, plannerStore }, date) {
    let meals = dayMeals(physicalStore, date);
    let requirements = plannerStore ? plannerStore.verificationRequirementsOn(date) : [];
    let slots = MEAL_SLOTS
        .map(slot => ({ ...slot, requirement: requirements.find(r => r.idCategory == VERIFICATION_CATEGORY.NUTRITION && r.itemKey == slotKey(slot.id)) }))
        .filter(slot => slot.requirement)
        .sort((a, b) => (a.requirement.position ?? 0) - (b.requirement.position ?? 0));
    let used = new Set();
    let tiles = slots.map(slot => {
        let meal = meals.find(m => !used.has(m.id) && (m.name || '').trim().toLowerCase() == slot.text.toLowerCase());
        if (meal) used.add(meal.id);
        return {
            key: slotKey(slot.id), idSlot: slot.id, name: slot.text, meal, required: true,
            time: meal ? mealTimeText(meal) : 'Not logged',
            verified: plannerStore ? plannerStore.isVerified(date, VERIFICATION_CATEGORY.NUTRITION, slotKey(slot.id)) : false,
        };
    });
    let extraMeals = cardOptions(requirements, VERIFICATION_CATEGORY.NUTRITION).extraMeals;
    meals.filter(m => !used.has(m.id)).forEach(meal => tiles.push({
        key: `meal:${meal.id}`, name: meal.name || 'Meal', meal, required: !!extraMeals && !!meal.iteration,
        time: mealTimeText(meal), verified: !!(meal.iteration && meal.iteration.isVerified),
    }));
    return tiles;
}

/* Whether every tile that has to be is verified, so the Nutrition section can be */
export function mealsVerified(stores, date) {
    return mealTiles(stores, date).every(tile => !tile.required || tile.verified);
}

function mealTimeText(meal) {
    return meal.dateTime ? toShortTimeString(meal.dateTime) : '';
}

export function dayMeals(physicalStore, date) {
    if (!physicalStore) return [];
    return physicalStore.getMealsInRange(startOfDay(date), endOfDay(date), false)
        .sort((a, b) => +new Date(a.dateTime) - +new Date(b.dateTime));
}

const SPAN_STORAGE_KEY = 'dashboard-nutrition-span';

/* The dashboard's Nutrition section: the day's meals, then a bar chart per nutrient (Figma "Version 4").
 * Week and Month show one bar per day against the daily goal. 6 mo shows weekly totals and Year monthly totals,
 * each against its own goal: the daily goal × the days in that week or month (so far, for the current one).
 * Daily totals come from physicalStore.nutrientHistory */
export default {
    name: 'DashNutrition',
    components: { DashNutrientChart, DashSegmented },
    data: function () {
        return {
            plannerStore: undefined,
            physicalStore: undefined,
            iterationStore: undefined,
            span: localStorage.getItem(SPAN_STORAGE_KEY) || 'week',
            spans: SPANS,
        }
    },
    created: async function() {
        this.plannerStore = (await import('@/store/plannerStore')).usePlannerStore();
        this.physicalStore = (await import('@/store/physicalStore')).usePhysicalStore();
        this.iterationStore = (await import('@/store/iterationStore')).useIterationStore();
        this.plannerStore.loadVerificationRequirements();
        this.fetchMeals();
    },
    computed: {
        selectedDate() {
            return this.plannerStore ? startOfDay(this.plannerStore.selectedDate) : startOfDay(new Date());
        },
        spanConfig() {
            return getSpan(this.span);
        },
        // Daily totals by the day's start time
        dayTotals() {
            let totals = {};
            (this.physicalStore ? this.physicalStore.nutrientHistory : []).forEach(day => {
                totals[+startOfDay(new Date(day.date))] = day;
            });
            return totals;
        },
        // The latest weigh-in (lb): the protein (g) and water (oz) goal
        bodyWeight() {
            let measurements = (this.physicalStore ? this.physicalStore.bodyMeasurements : []) || [];
            let latest = measurements
                .filter(m => m.weight)
                .sort((a, b) => +new Date(a.dateTime) - +new Date(b.dateTime))
                .pop();
            return latest ? latest.weight : undefined;
        },
        dailyGoals() {
            return {
                calories: NUTRITION_GOAL.CALORIES_PER_DAY,
                protein: this.bodyWeight,
                water: this.bodyWeight,
            };
        },
        meals() {
            return dayMeals(this.physicalStore, this.selectedDate);
        },
        tiles() {
            return mealTiles({ physicalStore: this.physicalStore, plannerStore: this.plannerStore }, this.selectedDate);
        },
        // [{ start, end, days }] oldest first, for the span ending on the selected day; offset goes back whole spans
        ranges() {
            return spanRanges(this.spanConfig, this.selectedDate, 0);
        },
        previousRanges() {
            return spanRanges(this.spanConfig, this.selectedDate, 1);
        },
        metricRows() {
            let config = this.spanConfig;
            let isDaily = config.unit == 'day';
            return METRICS.map(metric => {
                let dailyGoal = this.dailyGoals[metric.key];
                let buckets = this.ranges.map((range, index) => ({
                    key: +range.start,
                    value: this.total(range, metric.key),
                    goal: (!isDaily && dailyGoal) ? dailyGoal * range.days : undefined,
                    tick: spanTick(config, range, index),
                    title: spanTitle(config, range),
                }));
                let today = this.total({ start: this.selectedDate, end: this.selectedDate }, metric.key);
                let goalLabel = '';
                if (dailyGoal) {
                    goalLabel = config.unit == 'day' ? `goal ${this.formatNumber(dailyGoal)} / day`
                        : config.unit == 'week' ? `goal ${this.formatNumber(dailyGoal * 7)} / wk`
                        : `goal ${this.formatNumber(dailyGoal)} × days / mo`;
                }
                return {
                    ...metric,
                    buckets,
                    goalLine: isDaily ? dailyGoal : undefined,
                    goalLabel,
                    headline: dailyGoal
                        ? `${this.formatNumber(today)} / ${this.formatNumber(dailyGoal)} ${metric.unit}`
                        : `${this.formatNumber(today)} ${metric.unit}`,
                    note: this.note(metric.key),
                };
            });
        },
    },
    methods: {
        selectSpan(key) {
            this.span = key;
            localStorage.setItem(SPAN_STORAGE_KEY, key);
        },
        fetchMeals() {
            if (this.physicalStore) this.physicalStore.getMealsInRange(this.selectedDate, endOfDay(this.selectedDate), true);
        },
        // Sum of the daily totals from start to end (inclusive)
        total(range, key) {
            let sum = 0;
            for (let day = startOfDay(range.start); +day <= +range.end; day = startOfDay(addDay(day, 1))) {
                let record = this.dayTotals[+day];
                if (record) sum += record[key] || 0;
            }
            return sum;
        },
        hasData(range) {
            for (let day = startOfDay(range.start); +day <= +range.end; day = startOfDay(addDay(day, 1))) {
                if (this.dayTotals[+day]) return true;
            }
            return false;
        },
        // "Avg 1,884 / day · ↑ 6% vs previous 7 days". The current day/week/month is still going, so it's left
        // out of the average; so are bars with nothing logged
        note(key) {
            let { unit, previous } = this.spanConfig;
            let average = ranges => {
                let logged = ranges.filter(r => this.hasData(r));
                return logged.length ? logged.reduce((sum, r) => sum + this.total(r, key), 0) / logged.length : undefined;
            };
            let current = average(this.ranges.slice(0, -1));
            if (current == null) return 'Nothing logged yet';
            let text = `Avg ${this.formatNumber(current)} / ${unit}`;
            let before = average(this.previousRanges);
            if (before) {
                let change = Math.round((current - before) / before * 100);
                text += change == 0 ? ` · same as ${previous}` : ` · ${change > 0 ? '↑' : '↓'} ${Math.abs(change)}% vs ${previous}`;
            }
            return text;
        },
        // Verifies or un-verifies a meal tile. Un-verifying one also un-verifies the section, and reopens the day
        async toggleTile(tile) {
            let date = this.selectedDate;
            let isVerified = !tile.verified;
            if (!isVerified) {
                let { NUTRITION, DAY } = VERIFICATION_CATEGORY;
                if (this.plannerStore.isVerified(date, DAY)) this.plannerStore.setVerified(date, DAY, CARD_KEY, false);
                if (this.plannerStore.isVerified(date, NUTRITION)) this.plannerStore.setVerified(date, NUTRITION, CARD_KEY, false);
            }
            if (tile.idSlot) {
                this.plannerStore.setVerified(date, VERIFICATION_CATEGORY.NUTRITION, tile.key, isVerified, { idSlot: tile.idSlot });
                return;
            }
            // Another meal: its iteration
            let iteration = tile.meal && tile.meal.iteration;
            if (!iteration || !this.iterationStore) return;
            iteration.isVerified = isVerified;
            let saved = await this.iterationStore.toggleVerification(iteration.id, isVerified);
            if (!saved) iteration.isVerified = !isVerified;
        },
        formatNumber(value) {
            return Math.round(value || 0).toLocaleString();
        },
    },
    watch: {
        selectedDate() {
            this.fetchMeals();
        },
    },
}
</script>

<style scoped>
.dash-nutrition {
    gap: 12px;
    padding-top: 12px;
}

.empty {
    font-size: 13px;
    color: var(--dash-muted);
}

.meals {
    gap: 8px;
}

.meal {
    flex: 1 1 70px;
    min-width: 0;
    gap: 4px;
    padding: 10px;
    border: none;
    border-radius: 10px;
    background-color: #F5F6F8;
    text-align: start;
    font: inherit;
    color: inherit;
}

.meal-name {
    margin-top: 2px;
    font-size: 13px;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.meal-time {
    font-size: 11px;
    color: var(--dash-muted);
}

.bar-unit {
    font-size: 11px;
    font-weight: 500;
    color: var(--dash-muted);
}

.metric {
    gap: 2px;
}

.metric-name {
    font-size: 14px;
    font-weight: 500;
}

.metric-value {
    font-size: 13px;
    font-weight: 600;
}

.metric-note {
    margin-top: 2px;
    line-height: 14px;
    overflow-wrap: anywhere;
    font-size: 11px;
    color: var(--dash-muted);
}

/* Status circle (same as DashboardV3's) */
.status {
    display: inline-flex;
    flex-shrink: 0;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: 1px solid #CDD0D5;
    background-color: white;
}

.status.verified {
    background-color: var(--dash-green);
    border-color: var(--dash-green-dark);
}

.status svg {
    width: 100%;
    height: 100%;
    fill: none;
    stroke: var(--dash-text);
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
}
</style>
