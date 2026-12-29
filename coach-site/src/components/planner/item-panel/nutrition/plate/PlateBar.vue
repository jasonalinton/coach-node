<template>
    <div class="plate-bar">
        <div class="bar-row">
            <span class="plate">
                <PlateThumb v-for="item in items.slice(0, 4)" :key="item.key" :food="item.food" :size="24" />
            </span>
            <span class="totals">
                <span class="count">{{ items.length }} {{ items.length == 1 ? 'food' : 'foods' }} · {{ Math.round(totals.calories) }} cal</span>
                <span class="macros">{{ Math.round(totals.protein) }} P · {{ Math.round(totals.carbohydrates) }} C · {{ Math.round(totals.fat) }} F</span>
            </span>
            <button class="log" type="button" :disabled="busy" @click="$emit('log')">{{ busy ? 'Logging…' : 'Log plate' }}</button>
        </div>
        <span class="track"><span class="fill" :class="{ over: percent > 100 }" :style="{ width: `${Math.min(percent, 100)}%` }"></span></span>
        <span class="target">{{ percent }}% of a {{ target }} cal {{ meal.toLowerCase() }}</span>
    </div>
</template>

<script>
import PlateThumb from './PlateThumb.vue';
import { plateTotals } from './plateUtility';

/* The plate so far (Figma "Rethink Log / Plate Bar"): its foods and totals against the meal's calorie target */
export default {
    name: 'PlateBar',
    components: { PlateThumb },
    props: {
        items: Array,
        meal: String,
        target: Number,
        busy: Boolean
    },
    emits: ['log'],
    computed: {
        totals() {
            return plateTotals(this.items);
        },
        percent() {
            return this.target > 0 ? Math.round((this.totals.calories / this.target) * 100) : 0;
        }
    }
}
</script>

<style scoped>
.plate-bar {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 14px;
    border-radius: 18px;
    background-color: #1C1F1A;
    color: #FFFFFF;
}

.bar-row {
    display: flex;
    align-items: center;
    gap: 10px;
}

.plate {
    display: flex;
}

.plate > * + * {
    margin-left: -6px;
}

.plate > * {
    box-shadow: 0 0 0 2px #1C1F1A;
}

.totals {
    display: flex;
    flex-direction: column;
    flex-grow: 1;
    min-width: 0;
}

.count {
    font-size: 14px;
    font-weight: 600;
}

.macros, .target {
    font-family: 'Space Mono', monospace;
    font-size: 10px;
    color: #B8BBB0;
}

.log {
    height: 38px;
    padding: 0 14px;
    border: none;
    border-radius: 12px;
    background-color: #E4572E;
    color: #FFFFFF;
    font-size: 14px;
    font-weight: 700;
    white-space: nowrap;
}

.log:disabled {
    opacity: .6;
}

.track {
    height: 6px;
    border-radius: 3px;
    background-color: rgba(255, 255, 255, .15);
    overflow: hidden;
}

.fill {
    display: block;
    height: 100%;
    border-radius: 3px;
    background-color: #F2C14E;
    transition: width .2s;
}

.fill.over {
    background-color: #E4572E;
}
</style>
