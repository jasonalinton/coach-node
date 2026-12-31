<template>
    <div class="overflow-popover d-flex flex-column" role="dialog" :aria-label="title" @mousedown.stop>
        <div class="d-flex flex-row align-items-center">
            <span class="bar" :style="{ 'background-color': color.main }"></span>
            <span class="title">{{ title }}</span>
            <button type="button" class="close ms-auto" aria-label="Close" @click="$emit('close')">×</button>
        </div>
        <span class="muted">The plan is {{ formatMinutes(planMinutes) }}; the block is now {{ formatMinutes(blockMinutes) }}.</span>

        <div class="rows d-flex flex-column">
            <div v-for="row in rows" :key="row.key" class="row-item d-flex flex-row align-items-center" :class="{ over: !row.fits }">
                <span class="mark">{{ row.fits ? '✓' : '!' }}</span>
                <span class="text flex-grow-1">{{ row.text }}</span>
                <span class="minutes">{{ formatMinutes(row.minutes) }}{{ row.fits ? '' : ' · won’t fit' }}</span>
            </div>
        </div>

        <div class="choices d-flex flex-column">
            <button v-if="nextBlock && leftovers.length > 0" type="button" class="choice primary" :disabled="isBusy" @click="$emit('moveLeftovers')">
                Move {{ leftoverText }} to {{ nextBlock.label }}
            </button>
            <button type="button" class="choice" :disabled="isBusy" @click="$emit('backToPlan')">Back to the plan · resize to {{ planRangeText }}</button>
            <button type="button" class="choice" :disabled="isBusy" @click="$emit('replan')">Replan this block</button>
            <button type="button" class="choice" :disabled="isBusy" @click="$emit('close')">Keep it over</button>
        </div>
    </div>
</template>

<script>
import { formatMinutes } from './sprintBlocks';

/* After a planned block is dropped shorter than its plan (it's already saved at the new length): the tasks that fit,
 * the ones that don't, and ways out. Only tasks planned from types can be moved to another block */
export default {
    name: 'SprintOverflowPopover',
    props: {
        title: String,
        color: Object,
        planMinutes: Number,
        blockMinutes: Number,
        // [{ key, text, minutes, fits, idIteration }] in plan order
        rows: { type: Array, default: () => [] },
        // The routine's next scheduled block: { label, idEvent }, or undefined
        nextBlock: Object,
        planRangeText: String,
        isBusy: Boolean,
    },
    emits: ['close', 'moveLeftovers', 'backToPlan', 'replan'],
    computed: {
        leftovers() {
            return this.rows.filter(row => !row.fits && row.idIteration);
        },
        leftoverText() {
            if (this.leftovers.length == 1) return this.leftovers[0].text.split(' — ')[0];
            return `${this.leftovers.length} tasks`;
        },
    },
    methods: { formatMinutes },
}
</script>

<style scoped>
.overflow-popover {
    position: absolute;
    z-index: 40;
    width: 340px;
    gap: 10px;
    padding: 14px;
    border-radius: 12px;
    background-color: white;
    box-shadow: 0 8px 28px rgba(15, 23, 42, .18), 0 0 0 1px rgba(15, 23, 42, .06);
    font-size: 13px;
    text-align: left;
}

.bar {
    width: 4px;
    height: 18px;
    border-radius: 2px;
    margin-right: 8px;
}

.title {
    font-weight: 600;
    color: #1F2328;
}

.close {
    border: none;
    background: transparent;
    font-size: 18px;
    line-height: 1;
    color: #6B7280;
}

.muted {
    color: #6B7280;
    font-size: 12px;
}

.rows {
    gap: 4px;
}

.row-item {
    gap: 8px;
    padding: 6px 8px;
    border-radius: 8px;
    background-color: #F7F8FA;
}

.row-item.over {
    background-color: #FEF3C7;
}

.mark {
    width: 14px;
    font-weight: 700;
    color: #10B981;
}

.row-item.over .mark {
    color: #B45309;
}

.text {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: #1F2328;
}

.minutes {
    font-size: 12px;
    color: #6B7280;
    white-space: nowrap;
}

.row-item.over .minutes {
    color: #B45309;
}

.choices {
    gap: 6px;
}

.choice {
    border: 1px solid #D0D5DB;
    background-color: white;
    border-radius: 16px;
    padding: 6px 12px;
    font-size: 13px;
    color: #1F2328;
    text-align: left;
}

.choice.primary {
    border-color: #2F5BEA;
    background-color: #2F5BEA;
    color: white;
}

.choice:disabled {
    opacity: .5;
}
</style>
