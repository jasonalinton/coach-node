<template>
    <div class="pain-scale d-flex flex-column">
        <div class="d-flex justify-content-between">
            <span class="label">{{ label }}</span>
            <span class="label value">{{ modelValue == undefined ? 'tap a number' : modelValue }}</span>
        </div>
        <div class="cells d-flex">
            <div v-for="n in 11" :key="n" class="cell"
                 :class="{ selected: modelValue == n - 1 }"
                 :style="cellStyle(n - 1)"
                 @click="$emit('update:modelValue', modelValue == n - 1 ? undefined : n - 1)">{{ n - 1 }}</div>
        </div>
    </div>
</template>

<script>
import { painColor } from './ailmentUtility';

/* 0-10 tap scale; tapping the selected number clears it */
export default {
    name: 'PainScale',
    props: {
        modelValue: Number,
        label: {
            type: String,
            default: "Pain now (0–10)"
        }
    },
    emits: ['update:modelValue'],
    methods: {
        cellStyle(n) {
            let color = painColor(n);
            return this.modelValue == n
                ? { 'background-color': color, color: 'white' }
                : { 'background-color': `${color}24` };
        }
    },
}
</script>

<style scoped>
.label {
    font-size: 11px;
    font-weight: 500;
    color: #6C757D;
}
.label.value {
    color: #212529;
}
.cells {
    gap: 2px;
    margin-top: 4px;
}
.cell {
    flex: 1;
    min-width: 0;
    height: 24px;
    line-height: 24px;
    border-radius: 4px;
    text-align: center;
    font-size: 11px;
    cursor: pointer;
    user-select: none;
}
.cell:hover {
    outline: 1px solid #3B99FC;
}
.cell.selected {
    font-weight: 700;
}
</style>
