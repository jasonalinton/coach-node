<template>
    <div class="dash-sleep-chart d-flex flex-row">
        <!-- Axis labels: clock times (Window) or hours (Hours) -->
        <div class="y-labels" :style="{ height: plotHeight + 'px' }">
            <span v-for="label in yLabels" :key="label.text" class="y-label" :style="{ top: label.top }">{{ label.text }}</span>
        </div>
        <div class="d-flex flex-column flex-grow-1" style="min-width: 0;">
            <div class="plot" :style="{ height: plotHeight + 'px' }" @mouseleave="hovered = undefined">
                <div v-for="line in targetLines" :key="line" class="target-line" :style="{ top: line }"></div>
                <div class="bars d-flex flex-row">
                    <div v-for="(bucket, index) in buckets" :key="bucket.key" class="cell" @mouseenter="hovered = index">
                        <div v-if="bucket.n" class="bar"
                             :class="{ current: index == buckets.length - 1, hovered: hovered == index, floating: mode == 'window' }"
                             :style="[barStyle(bucket), { maxWidth: barMaxWidth }]"></div>
                    </div>
                </div>
                <div v-if="hovered != null" class="tooltip-box" :style="tooltipStyle">
                    <span class="tip-title">{{ buckets[hovered].title }}</span>
                    <span v-for="line in tooltipLines(buckets[hovered])" :key="line" class="tip-value">{{ line }}</span>
                </div>
            </div>
            <div class="x-labels">
                <span v-for="(bucket, index) in buckets" :key="bucket.key" v-show="bucket.tick" class="x-label"
                      :class="{ current: index == buckets.length - 1 }"
                      :style="tickStyle(index)">{{ bucket.tick }}</span>
            </div>
        </div>
    </div>
</template>

<script>
import { AXIS_MINUTES, clockText, durationText } from './dashSleep';

/* The dashboard Sleep section's chart (Figma "Sleep — when you sleep, and how long").
 * buckets: [{ key, n, bed, wake, slept, tick, title }], oldest first; bed and wake are minutes after 9 PM the
 * evening before, slept is minutes. n = nights in the bucket (bed, wake and slept are their averages).
 * Window: a floating bar per bucket from bed to wake on a clock axis (9 PM at the top to noon at the bottom), with
 * the bedtime and wake targets dashed. Hours: a bar of the hours slept against the goal */
export default {
    name: 'DashSleepChart',
    props: {
        buckets: { type: Array, default: () => [] },
        mode: { type: String, default: 'window' },
        color: { type: String, default: '#5C6BC0' },
        // Targets: minutes after 9 PM, and minutes of sleep. Leave one out to draw no line for it
        bedTarget: { type: Number, default: undefined },
        wakeTarget: { type: Number, default: undefined },
        sleepGoal: { type: Number, default: undefined },
    },
    data: function () {
        return {
            hovered: undefined,
        }
    },
    computed: {
        plotHeight() {
            return this.mode == 'window' ? 84 : 56;
        },
        // Hours: headroom over the longest night or the goal
        maxMinutes() {
            return Math.max(this.sleepGoal || 0, 60, ...this.buckets.map(b => b.slept || 0)) * 1.12;
        },
        yLabels() {
            if (this.mode == 'window') {
                return [0, this.bedTarget, this.wakeTarget, AXIS_MINUTES]
                    .filter(m => m != undefined)
                    .map(m => ({ text: clockText(m, true), top: this.windowPct(m) }));
            }
            let labels = [{ text: '0h', top: '100%' }];
            if (this.sleepGoal) labels.unshift({ text: `goal ${Math.round(this.sleepGoal / 6) / 10}h`, top: this.hoursTop(this.sleepGoal) });
            return labels;
        },
        targetLines() {
            if (this.mode == 'window') {
                return [this.bedTarget, this.wakeTarget].filter(m => m != undefined).map(m => this.windowPct(m));
            }
            return this.sleepGoal ? [this.hoursTop(this.sleepGoal)] : [];
        },
        barMaxWidth() {
            return this.buckets.length > 12 ? '100%' : '16px';
        },
        tooltipStyle() {
            let fraction = (this.hovered + 0.5) / this.buckets.length;
            if (fraction < 0.25) return { left: '0' };
            if (fraction > 0.75) return { right: '0' };
            return { left: `${fraction * 100}%`, transform: 'translateX(-50%)' };
        },
    },
    methods: {
        windowPct(minutes) {
            return `${Math.min(100, Math.max(0, minutes / AXIS_MINUTES * 100))}%`;
        },
        hoursTop(minutes) {
            return `${100 - Math.min(100, minutes / this.maxMinutes * 100)}%`;
        },
        barStyle(bucket) {
            if (this.mode == 'window') {
                let top = Math.max(0, Math.min(AXIS_MINUTES, bucket.bed));
                let bottom = Math.max(top + 4, Math.min(AXIS_MINUTES, bucket.wake));
                return {
                    top: this.windowPct(top),
                    height: `${(bottom - top) / AXIS_MINUTES * 100}%`,
                    backgroundColor: this.color,
                };
            }
            return {
                top: this.hoursTop(bucket.slept || 0),
                bottom: '0',
                backgroundColor: this.color,
            };
        },
        tickStyle(index) {
            let center = (index + 0.5) / this.buckets.length * 100;
            let isLast = index == this.buckets.length - 1;
            return isLast ? { right: '0' } : { left: `${center}%`, transform: 'translateX(-50%)' };
        },
        tooltipLines(bucket) {
            if (!bucket.n) return ['Nothing logged'];
            let nights = bucket.n > 1 || bucket.isGroup ? ` · ${bucket.n} night${bucket.n == 1 ? '' : 's'}` : '';
            let prefix = bucket.isGroup ? 'Avg ' : '';
            let window = `${prefix}${clockText(bucket.bed)} → ${clockText(bucket.wake)}`;
            let slept = `${bucket.isGroup ? 'Avg slept' : 'Slept'} ${durationText(bucket.slept)}`;
            return this.mode == 'window' ? [window, slept + nights] : [slept + nights, window];
        },
    },
}
</script>

<style scoped>
.y-labels {
    position: relative;
    flex-shrink: 0;
    width: 34px;
    margin-top: 6px;
}

.y-label {
    position: absolute;
    left: 0;
    transform: translateY(-50%);
    font-size: 9px;
    line-height: 11px;
    white-space: nowrap;
    color: var(--dash-faint);
}

.plot {
    position: relative;
    margin-top: 6px;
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
    padding: 0 1px;
}

.bar {
    position: absolute;
    left: 1px;
    right: 1px;
    margin: 0 auto;
    border-radius: 3px 3px 0 0;
    opacity: 0.35;
}

.bar.floating {
    border-radius: 3px;
}

.bar.current {
    opacity: 1;
}

.bar.hovered {
    opacity: 0.75;
}

.target-line {
    position: absolute;
    left: 0;
    right: 0;
    border-top: 1px dashed rgba(95, 99, 104, 0.6);
    z-index: 1;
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
