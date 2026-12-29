<template>
    <div class="plate-amount-card" role="dialog" :aria-label="`Amount of ${item.food.name}`">
        <div class="head">
            <PlateThumb :food="item.food" :size="32" />
            <div class="titles">
                <span class="name">{{ item.food.name }}</span>
                <span class="meta">{{ metaText }}</span>
            </div>
            <button class="done" type="button" @click="$emit('close')">Done</button>
        </div>
        <!-- Servings of the usual amount -->
        <div class="servings">
            <button v-for="serving in servings" :key="serving" class="chip" type="button"
                    :class="{ on: isServing(serving) }" @click="setServing(serving)">{{ formatQuantity(serving) }}</button>
        </div>
        <!-- An exact amount in any of the food's units -->
        <div class="exact">
            <input class="quantity" type="number" min="0" step="any" inputmode="decimal"
                   :value="roundedQuantity" aria-label="Quantity"
                   @change="setQuantity($event)" @keyup.enter="$event.target.blur()" />
            <select class="unit" :value="item.idUnit" aria-label="Unit" @change="setUnit($event)">
                <option v-for="unit in item.food.units" :key="unit.id" :value="unit.id">{{ unitText(unit) }}</option>
            </select>
            <span class="calories">{{ caloriesText }}</span>
        </div>
        <button class="remove" type="button" @click="$emit('remove')">Remove from plate</button>
    </div>
</template>

<script>
import PlateThumb from './PlateThumb.vue';
import { formatAmount, formatQuantity, nutrientsOf } from './plateUtility';

const SERVINGS = [0.5, 1, 1.5, 2, 3];

/* The amount of a food on the plate (Figma rethink R3): servings of its usual amount, or a quantity of any unit.
 * Emits update with the changed plate item */
export default {
    name: 'PlateAmountCard',
    components: { PlateThumb },
    props: {
        item: Object
    },
    emits: ['update', 'remove', 'close'],
    data: function () {
        return { servings: SERVINGS }
    },
    computed: {
        metaText() {
            let brand = this.item.food.brandName ? `${this.item.food.brandName} · ` : '';
            return `${brand}usually ${formatAmount(this.item.food, this.item.usualIdUnit, this.item.usualQuantity)}`;
        },
        roundedQuantity() {
            return Math.round(this.item.quantity * 100) / 100;
        },
        caloriesText() {
            return `${Math.round(nutrientsOf(this.item.food, this.item.idUnit, this.item.quantity).calories)} cal`;
        }
    },
    methods: {
        formatQuantity,
        unitText(unit) {
            return `${unit.unit} (${Math.round(unit.grams)} g)`;
        },
        isServing(serving) {
            return this.item.idUnit == this.item.usualIdUnit &&
                Math.abs(this.item.quantity - serving * this.item.usualQuantity) < 0.001;
        },
        setServing(serving) {
            this.$emit('update', { ...this.item, idUnit: this.item.usualIdUnit, quantity: serving * this.item.usualQuantity });
        },
        setQuantity(event) {
            let quantity = parseFloat(event.target.value);
            if (!(quantity > 0)) {
                event.target.value = this.roundedQuantity;
                return;
            }
            this.$emit('update', { ...this.item, quantity });
        },
        setUnit(event) {
            let idUnit = parseInt(event.target.value);
            this.$emit('update', { ...this.item, idUnit });
        }
    }
}
</script>

<style scoped>
.plate-amount-card {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 14px;
    border-radius: 18px;
    border: 1.5px solid #1C1F1A;
    background-color: #FFFFFF;
    box-shadow: 0 8px 24px rgba(0, 0, 0, .12);
}

.head {
    display: flex;
    align-items: center;
    gap: 10px;
}

.titles {
    display: flex;
    flex-direction: column;
    flex-grow: 1;
    min-width: 0;
}

.name {
    font-size: 15px;
    font-weight: 700;
    text-transform: capitalize;
}

.meta {
    font-family: 'Space Mono', monospace;
    font-size: 10px;
    color: #7B7E74;
}

.done {
    padding: 6px 12px;
    border: none;
    border-radius: 10px;
    background-color: #1C1F1A;
    color: #FFFFFF;
    font-size: 12px;
    font-weight: 700;
}

.servings {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.chip {
    min-width: 40px;
    height: 30px;
    padding: 0 12px;
    border-radius: 15px;
    border: 1px solid #E4E2DA;
    background-color: #FFFFFF;
    color: #1C1F1A;
    font-size: 13px;
    font-weight: 500;
}

.chip.on {
    background-color: #1C1F1A;
    border-color: #1C1F1A;
    color: #FFFFFF;
}

.exact {
    display: flex;
    align-items: center;
    gap: 6px;
}

.quantity, .unit {
    height: 36px;
    border: 1px solid transparent;
    border-radius: 10px;
    background-color: #F6F5F0;
    color: #1C1F1A;
    outline: none;
}

.quantity:focus, .unit:focus {
    border-color: #1C1F1A;
}

.quantity {
    width: 70px;
    padding: 0 10px;
    font-family: 'Space Mono', monospace;
    font-size: 14px;
    font-weight: 700;
}

.unit {
    flex-grow: 1;
    min-width: 0;
    padding: 0 8px;
    font-size: 14px;
    font-weight: 500;
}

.calories {
    font-family: 'Space Mono', monospace;
    font-size: 12px;
    font-weight: 700;
    white-space: nowrap;
}

.remove {
    align-self: flex-start;
    padding: 0;
    border: none;
    background: none;
    color: #E4572E;
    font-size: 12px;
    font-weight: 600;
}
</style>
