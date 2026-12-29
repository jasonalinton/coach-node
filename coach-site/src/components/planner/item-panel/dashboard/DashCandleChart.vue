<template>
    <div class="dash-candle-chart d-flex flex-column">
        <div class="plot" @mouseleave="hovered = undefined">
            <div v-for="level in GRID" :key="level" class="grid" :style="{ bottom: pct(level) }">
                <span class="grid-label">{{ level }}</span>
            </div>
            <div class="marks d-flex flex-row">
                <div v-for="(bucket, index) in buckets" :key="bucket.key" class="cell"
                     :class="{ hovered: hovered == index }" @mouseenter="hovered = index">
                    <template v-if="bucket.n">
                        <!-- Avg: a bar at the period's average -->
                        <div v-if="mode == 'avg'" class="avg-bar" :class="{ current: isCurrent(index) }"
                             :style="{ height: pct(bucket.avg), backgroundColor: color, maxWidth: barMaxWidth }"></div>
                        <!-- High–Low: wick from the lowest to the highest check-in, body from the first to the last.
                             Filled = ended higher than it started, hollow = ended lower -->
                        <div v-else class="candle" :class="{ current: isCurrent(index) }" :style="{ maxWidth: candleMaxWidth }">
                            <div class="wick" :style="{ bottom: pct(bucket.low), height: span(bucket.low, bucket.high), backgroundColor: color }"></div>
                            <div class="body" :class="{ down: bucket.close < bucket.open }"
                                 :style="{ bottom: pct(Math.min(bucket.open, bucket.close)), height: span(bucket.open, bucket.close, 2),
                                           backgroundColor: bucket.close < bucket.open ? 'white' : color, borderColor: color }"></div>
                        </div>
                    </template>
                </div>
            </div>
            <div v-if="hovered != null" class="tooltip-box" :style="tooltipStyle">
                <span class="tip-title">{{ buckets[hovered].title }}</span>
                <template v-if="!buckets[hovered].n"><span class="tip-value">Nothing logged</span></template>
                <template v-else-if="mode == 'avg'">
                    <span class="tip-value">Avg {{ round(buckets[hovered].avg) }} · {{ checkIns(buckets[hovered].n) }}</span>
                </template>
                <template v-else>
                    <span class="tip-value">Started {{ round(buckets[hovered].open) }} · ended {{ round(buckets[hovered].close) }}</span>
                    <span class="tip-value">Low {{ round(buckets[hovered].low) }} · high {{ round(buckets[hovered].high) }} · avg {{ round(buckets[hovered].avg) }}</span>
                </template>
            </div>
        </div>
        <div class="x-labels">
            <span v-for="(bucket, index) in buckets" :key="bucket.key" v-show="bucket.tick" class="x-label"
                  :class="{ current: isCurrent(index) }" :style="tickStyle(index)">{{ bucket.tick }}</span>
        </div>
    </div>
</template>

<script>
const MIN = 1;
const MAX = 10;

/* A 1–10 chart for one inventory log item (dashboard Inventory Log section, Figma "Inventory Log — candlesticks").
 * buckets: [{ key, n, open, close, high, low, avg, tick, title }], oldest first; the last is the current period,
 * and n is how many check-ins it has (0 = nothing drawn). mode: 'hl' draws candles, 'avg' draws bars */
export default {
    name: 'DashCandleChart',
    props: {
        buckets: { type: Array, default: () => [] },
        color: { type: String, default: '#F4B400' },
        mode: { type: String, default: 'hl' },
    },
    data: function () {
        return {
            hovered: undefined,
            GRID: [1, 5, 10],
        }
    },
    computed: {
        barMaxWidth() {
            return this.buckets.length > 12 ? '100%' : '22px';
        },
        candleMaxWidth() {
            return this.buckets.length > 12 ? '100%' : '14px';
        },
        // Centered over the mark, or pinned to the plot's edge near either end so it stays inside
        tooltipStyle() {
            let fraction = (this.hovered + 0.5) / this.buckets.length;
            if (fraction < 0.25) return { left: '0' };
            if (fraction > 0.75) return { right: '0' };
            return { left: `${fraction * 100}%`, transform: 'translateX(-50%)' };
        },
    },
    methods: {
        // Position on the 1–10 scale, with half a step of room at either end
        pct(value) {
            let clamped = Math.min(MAX, Math.max(MIN, value));
            return `${(clamped - MIN + 0.5) / (MAX - MIN + 1) * 100}%`;
        },
        // Height between two values, at least minPx so a flat candle still shows
        span(a, b, minPx = 1) {
            let height = Math.abs(b - a) / (MAX - MIN + 1) * 100;
            return `max(${minPx}px, ${height}%)`;
        },
        isCurrent(index) {
            return index == this.buckets.length - 1;
        },
        tickStyle(index) {
            if (this.isCurrent(index)) return { right: '0' };
            let center = (index + 0.5) / this.buckets.length * 100;
            return { left: `${center}%`, transform: 'translateX(-50%)' };
        },
        round(value) {
            return Math.round(value * 10) / 10;
        },
        checkIns(n) {
            return n == 1 ? '1 check-in' : `${n} check-ins`;
        },
    },
}
</script>

<style scoped>
.plot {
    position: relative;
    height: 72px;
    margin-left: 14px;
}

.grid {
    position: absolute;
    left: 0;
    right: 0;
    height: 1px;
    background-color: #E6E8EB;
}

.grid-label {
    position: absolute;
    left: -14px;
    top: -6px;
    font-size: 8px;
    line-height: 12px;
    color: var(--dash-faint);
}

.marks {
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
    border-radius: 3px;
}

.cell.hovered {
    background-color: rgba(31, 35, 40, 0.05);
}

.avg-bar {
    width: 100%;
    border-radius: 3px 3px 0 0;
    opacity: 0.4;
}

.candle {
    position: relative;
    width: 100%;
    height: 100%;
    opacity: 0.55;
}

.avg-bar.current,
.candle.current {
    opacity: 1;
}

.wick {
    position: absolute;
    left: calc(50% - 0.75px);
    width: 1.5px;
}

.body {
    position: absolute;
    left: 0;
    right: 0;
    border: 1.5px solid;
    border-radius: 2px;
}

.x-labels {
    position: relative;
    height: 12px;
    margin-top: 3px;
    margin-left: 14px;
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
