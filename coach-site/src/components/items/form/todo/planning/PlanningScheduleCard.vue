<template>
    <div class="schedule-card d-flex flex-column" :class="{ selected: isSelected, marked: isMarked }"
         role="button" :aria-pressed="isSelected"
         @pointerenter="onPointer($event, true)" @pointerleave="onPointer($event, false)"
         @click="$emit('toggle')">
        <div class="top d-flex flex-row align-items-center">
            <span class="kind flex-grow-1">{{ kind }}</span>
            <button type="button" class="add" aria-label="Add iteration" @click.stop="$emit('add', $event.currentTarget.getBoundingClientRect())">
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M5 1v8M1 5h8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
                Iteration
            </button>
            <span class="count">{{ countText }}</span>
        </div>
        <div class="display d-flex flex-row">
            <img src="/icon/calendar-day.png" width="14" height="14"/>
            <div class="d-flex flex-column">
                <span v-for="(line, index) in lines" :key="index" :class="{ blue: index == 0 }">{{ line }}</span>
            </div>
        </div>
        <span class="breakdown">
            {{ breakdown }}<span v-if="outsideCount" class="outside"> · {{ outsideCount }} outside range</span>
        </span>
    </div>
</template>

<script>
import { STATUS } from './planningUtility'

export default {
    name: 'PlanningScheduleCard',
    props: {
        kind: String,      // "Repeat" or "Time pair"
        lines: Array,
        statuses: Array,   // status of each of this schedule's iterations
        outsideCount: Number, // this schedule's iterations planned outside its range
        isSelected: Boolean,
        isMarked: Boolean   // one of its iterations is hovered or open in the table
    },
    emits: ['hover', 'toggle', 'add'],
    methods: {
        // Touch has no hover; a tap selects instead
        onPointer(event, isHovered) {
            if (event.pointerType == 'mouse') this.$emit('hover', isHovered);
        }
    },
    computed: {
        countText() {
            let count = this.statuses.length;
            return `${count} ${count == 1 ? 'iteration' : 'iterations'}`;
        },
        breakdown() {
            let parts = [
                [STATUS.DONE, 'done'], [STATUS.ATTEMPTED, 'attempted'],
                [STATUS.MISSED, 'missed'], [STATUS.UPCOMING, 'upcoming']
            ].map(([status, text]) => {
                let count = this.statuses.filter(x => x == status).length;
                return count ? `${count} ${text}` : null;
            }).filter(x => x);
            return parts.length ? parts.join(' · ') : 'Nothing planned';
        }
    }
}
</script>

<style scoped>
.schedule-card {
    gap: 6px;
    padding: 10px 12px;
    border: 1px solid #DEE2E6;
    border-radius: 8px;
    background-color: white;
    cursor: pointer;
    text-align: start;
    transition: border-color .15s, background-color .15s, box-shadow .15s;
}

.schedule-card:hover {
    border-color: #8AB4F8;
    background-color: #F8FBFF;
    box-shadow: 0 2px 6px rgba(26, 77, 179, .12);
}

.schedule-card.selected {
    border-color: #1A73E8;
    background-color: #E8F0FE;
    box-shadow: inset 0 0 0 1px #1A73E8;
}

/* An iteration of this card is hovered or open in the table: same look as hovering the card */
.schedule-card.marked:not(.selected) {
    border-color: #8AB4F8;
    background-color: #F8FBFF;
    box-shadow: 0 2px 6px rgba(26, 77, 179, .12);
}

.kind {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: .06em;
    color: #6C757D;
}

.count {
    font-size: 12px;
    font-weight: 500;
    color: #495057;
}

.selected .count {
    color: #1A73E8;
}

.display {
    gap: 8px;
    font-size: 12px;
    line-height: 18px;
}

.display img {
    margin-top: 2px;
}

.blue {
    color: #3B99FC;
}

.breakdown {
    font-size: 12px;
    color: #6C757D;
}

.breakdown .outside {
    color: #E8590C;
}

/* Shown on hover, always on touch screens */
.add {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    margin-right: 8px;
    padding: 1px 6px;
    border: none;
    border-radius: 4px;
    background-color: #E8F0FE;
    font-size: 12px;
    font-weight: 500;
    color: #0D6EFD;
    visibility: hidden;
}

.add:hover {
    background-color: #D2E3FC;
}

.schedule-card:hover .add,
.schedule-card.selected .add,
.add:focus-visible {
    visibility: visible;
}

@media (hover: none) {
    .add {
        visibility: visible;
    }
}
</style>
