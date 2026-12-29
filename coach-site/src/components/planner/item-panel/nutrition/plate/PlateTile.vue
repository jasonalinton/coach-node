<template>
    <button class="plate-tile" type="button" :class="{ picked: !!item }"
            :aria-pressed="!!item"
            :aria-label="`${food.name}, ${amountText}${item ? `, on plate ${badge}` : ''}. Hold to set the amount`"
            @pointerdown="onPointerDown" @pointerup="onPointerUp" @pointerleave="cancelHold" @pointercancel="cancelHold"
            @keydown.enter.prevent="$emit('add')" @keydown.space.prevent="$emit('add')"
            @contextmenu.prevent="$emit('hold')">
        <span class="top">
            <PlateThumb :food="food" :size="30" />
            <span v-if="item" class="count-badge">{{ badge }}</span>
        </span>
        <span class="name">{{ food.name }}</span>
        <span class="amount">{{ amountText }} · {{ caloriesText }}</span>
    </button>
</template>

<script>
import PlateThumb from './PlateThumb.vue';
import { formatAmount, nutrientsOf, servingsText } from './plateUtility';

// How long a press has to last to open the amount card instead of adding a serving
const HOLD_MS = 450;

/* A go-to food in the plate sheet (Figma "Rethink Log / Tile"). Tap: picks it at its usual amount, or unpicks it.
 * Hold (or right-click): the amount card. item is the food's plate item when it's on the plate */
export default {
    name: 'PlateTile',
    components: { PlateThumb },
    props: {
        food: Object,
        item: Object
    },
    emits: ['add', 'hold'],
    data: function () {
        return { holdTimer: undefined, held: false }
    },
    computed: {
        // On the plate: the plate's amount; else the usual amount
        amountText() {
            if (this.item) return formatAmount(this.item.food, this.item.idUnit, this.item.quantity);
            return formatAmount(this.food, this.food.idUnit, this.food.quantity);
        },
        caloriesText() {
            let n = this.item
                ? nutrientsOf(this.item.food, this.item.idUnit, this.item.quantity)
                : nutrientsOf(this.food, this.food.idUnit, this.food.quantity);
            return Math.round(n.calories);
        },
        badge() {
            return servingsText(this.item);
        }
    },
    beforeUnmount() {
        clearTimeout(this.holdTimer);
    },
    methods: {
        onPointerDown(event) {
            if (event.button != 0) return;
            this.held = false;
            clearTimeout(this.holdTimer);
            this.holdTimer = setTimeout(() => {
                this.held = true;
                this.$emit('hold');
            }, HOLD_MS);
        },
        onPointerUp(event) {
            if (event.button != 0) return;
            clearTimeout(this.holdTimer);
            if (!this.held) this.$emit('add');
            this.held = false;
        },
        cancelHold() {
            clearTimeout(this.holdTimer);
        }
    }
}
</script>

<style scoped>
.plate-tile {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 2px;
    min-width: 0;
    height: 104px;
    padding: 10px;
    border-radius: 14px;
    border: 1px solid #E4E2DA;
    background-color: #FFFFFF;
    color: #1C1F1A;
    text-align: left;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    touch-action: manipulation;
    transition: background-color .12s, border-color .12s, transform .08s;
}

.plate-tile:hover {
    border-color: #CFCCC2;
}

.plate-tile:active {
    transform: scale(.97);
}

.plate-tile:focus-visible {
    outline: 2px solid #1C1F1A;
    outline-offset: 2px;
}

.plate-tile.picked {
    background-color: #E3EBD9;
    border: 1.5px solid #3F5A2E;
}

.top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    flex-grow: 1;
}

.count-badge {
    padding: 2px 7px;
    border-radius: 11px;
    background-color: #3F5A2E;
    color: #FFFFFF;
    font-family: 'Space Mono', monospace;
    font-size: 11px;
    font-weight: 700;
    line-height: 18px;
}

.name {
    font-size: 13px;
    font-weight: 600;
    line-height: 17px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    text-transform: capitalize;
}

.amount {
    font-family: 'Space Mono', monospace;
    font-size: 10px;
    line-height: 14px;
    color: #7B7E74;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.picked .amount {
    color: #3F5A2E;
}
</style>
