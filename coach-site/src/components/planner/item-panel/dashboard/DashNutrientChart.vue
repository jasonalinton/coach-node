<template>
    <div class="dash-nutrient-chart d-flex flex-column">
        <div class="plot" @mouseleave="hovered = undefined">
            <!-- Goal: one dashed line for daily bars, a mark over each bar for week/month totals -->
            <div v-if="goalLine != null" class="goal-line" :style="{ bottom: pct(goalLine) }"></div>
            <!-- Above the plot, where no bar reaches, so it never runs into the bars -->
            <span v-if="goalLabel" class="goal-label">{{ goalLabel }}</span>
            <div class="bars d-flex flex-row">
                <div v-for="(bucket, index) in buckets" :key="bucket.key" class="cell"
                     @mouseenter="hovered = index">
                    <div class="bar" :class="{ current: index == buckets.length - 1, hovered: hovered == index }"
                         :style="{ height: pct(bucket.value), backgroundColor: color, maxWidth: barMaxWidth }"></div>
                    <div v-if="goalLine == null && bucket.goal" class="goal-mark"
                         :class="{ current: index == buckets.length - 1 }"
                         :style="{ bottom: pct(bucket.goal), maxWidth: barMaxWidth }"></div>
                </div>
            </div>
            <div v-if="hovered != null" class="tooltip-box" :style="tooltipStyle">
                <span class="tip-title">{{ buckets[hovered].title }}</span>
                <span class="tip-value">{{ tooltipText(buckets[hovered]) }}</span>
            </div>
        </div>
        <div class="x-labels">
            <span v-for="(bucket, index) in buckets" :key="bucket.key" v-show="bucket.tick" class="x-label"
                  :class="{ current: index == buckets.length - 1 }"
                  :style="tickStyle(index)">{{ bucket.tick }}</span>
        </div>
    </div>
</template>

<script>
/* A small bar chart for one nutrient (dashboard Nutrition section, Figma "Version 4").
 * buckets: [{ key, value, goal, tick, title }], oldest first; the last one is the current day/week/month.
 * goalLine: one goal for every bar (drawn as a dashed line); leave it out to draw each bucket's own goal */
export default {
    name: 'DashNutrientChart',
    props: {
        buckets: { type: Array, default: () => [] },
        color: { type: String, default: '#F4511E' },
        goalLine: { type: Number, default: undefined },
        goalLabel: { type: String, default: '' },
        unit: { type: String, default: '' },
        format: { type: Function, default: value => String(Math.round(value)) },
    },
    data: function () {
        return {
            hovered: undefined,
        }
    },
    computed: {
        // Headroom over the tallest bar or goal
        max() {
            let values = this.buckets.flatMap(b => [b.value || 0, b.goal || 0]);
            if (this.goalLine) values.push(this.goalLine);
            return Math.max(1, ...values) * 1.12;
        },
        barMaxWidth() {
            return this.buckets.length > 12 ? '100%' : '22px';
        },
        // Centered over the bar, or pinned to the plot's edge near either end so it stays inside
        tooltipStyle() {
            let fraction = (this.hovered + 0.5) / this.buckets.length;
            if (fraction < 0.25) return { left: '0' };
            if (fraction > 0.75) return { right: '0' };
            return { left: `${fraction * 100}%`, transform: 'translateX(-50%)' };
        },
    },
    methods: {
        pct(value) {
            return `${Math.min(100, (value || 0) / this.max * 100)}%`;
        },
        tickStyle(index) {
            let center = (index + 0.5) / this.buckets.length * 100;
            let isLast = index == this.buckets.length - 1;
            return isLast ? { right: '0' } : { left: `${center}%`, transform: 'translateX(-50%)' };
        },
        tooltipText(bucket) {
            let value = bucket.value ? `${this.format(bucket.value)} ${this.unit}` : 'Nothing logged';
            let goal = bucket.goal || this.goalLine;
            return goal ? `${value} · goal ${this.format(goal)}` : value;
        },
    },
}
</script>

<style scoped>
.plot {
    position: relative;
    height: 46px;
    margin-top: 14px;
    border-bottom: 1px solid #D0D4D8;
}

.bars {
    position: absolute;
    inset: 0;
}

.cell {
    position: relative;
    flex: 1 1 0;
    height: 100%;
    display: flex;
    justify-content: center;
    align-items: flex-end;
    padding: 0 1px;
}

.bar {
    width: 100%;
    border-radius: 3px 3px 0 0;
    opacity: 0.35;
}

.bar.current {
    opacity: 1;
}

.bar.hovered {
    opacity: 0.75;
}

.goal-line {
    position: absolute;
    left: 0;
    right: 0;
    border-top: 1px dashed rgba(95, 99, 104, 0.6);
    z-index: 1;
    pointer-events: none;
}

.goal-mark {
    position: absolute;
    left: 0;
    right: 0;
    margin: 0 auto;
    width: calc(100% - 2px);
    height: 1.5px;
    transform: translateY(0.75px);
    background-color: rgba(31, 35, 40, 0.55);
    pointer-events: none;
}

.goal-mark.current {
    background-color: rgba(31, 35, 40, 0.9);
}

.goal-label {
    position: absolute;
    top: -13px;
    right: 0;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 9px;
    line-height: 11px;
    font-weight: 500;
    color: var(--dash-muted);
    pointer-events: none;
}

.x-labels {
    position: relative;
    height: 12px;
    margin-top: 3px;
}

.x-label {
    position: absolute;
    top: 0;
    font-size: 9px;
    line-height: 12px;
    white-space: nowrap;
    color: var(--dash-faint);
}

.x-label.current {
    font-weight: 600;
    color: var(--dash-text);
}

.tooltip-box {
    position: absolute;
    bottom: calc(100% + 4px);
    width: max-content;
    display: flex;
    flex-direction: column;
    padding: 5px 8px;
    border-radius: 6px;
    background-color: #1F2328;
    z-index: 3;
    pointer-events: none;
}

.tip-title {
    font-size: 10px;
    font-weight: 600;
    color: white;
}

.tip-value {
    font-size: 10px;
    color: #D0D4D8;
    white-space: nowrap;
}
</style>
