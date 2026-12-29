<template>
    <div class="dash-inventory d-flex flex-column">
        <div class="toggles d-flex flex-column">
            <DashSegmented class="align-self-start" :options="spans" :modelValue="span" @update:modelValue="selectSpan" />
            <div class="d-flex flex-row align-items-center">
                <!-- Key for the candles -->
                <div v-if="mode == 'hl'" class="legend d-flex flex-row align-items-center">
                    <span class="key filled"></span><span>ended up</span>
                    <span class="key hollow"></span><span>ended down</span>
                    <span class="key wick"></span><span>low–high</span>
                </div>
                <DashSegmented class="ms-auto" :options="modes" :modelValue="mode" @update:modelValue="selectMode" />
            </div>
        </div>

        <div v-for="row in rows" :key="row.id" class="item d-flex flex-column">
            <div class="item-top d-flex flex-row align-items-baseline">
                <span class="item-name flex-grow-1">{{ row.text }}</span>
                <span class="item-value">{{ row.latest != null ? round(row.latest) : '–' }}</span>
                <span v-if="row.change" class="item-change" :class="row.change > 0 ? 'up' : 'down'">
                    {{ row.change > 0 ? '↑' : '↓' }}{{ round(Math.abs(row.change)) }}
                </span>
            </div>
            <DashCandleChart :buckets="row.buckets" :color="row.color" :mode="mode" />
            <span class="item-note">{{ row.note }}</span>
        </div>
    </div>
</template>

<script>
import DashCandleChart from './DashCandleChart.vue';
import DashSegmented from './DashSegmented.vue';
import { SPANS, getSpan, spanRanges, spanTick, spanTitle } from './dashSpans';
import { LOG_ITEMS } from '../../../../model/constants';
import { startOfDay, endOfDay } from '../../../../../utility/timeUtility';

/* The log items charted, in order (their 1–10 "level" check-ins) */
const ITEMS = [
    { id: LOG_ITEMS.EMOTIONAL_MOOD, text: 'Mood', short: 'Mood', color: '#F4B400' },
    { id: LOG_ITEMS.MENTAL_ENERGY, text: 'Mental energy', short: 'Mental', color: '#7E57C2' },
    { id: LOG_ITEMS.PHYSICAL_ENERGY, text: 'Physical energy', short: 'Physical', color: '#4285F4' },
];

const MODES = [
    { key: 'hl', text: 'H–L' },
    { key: 'avg', text: 'Avg' },
];

const SPAN_STORAGE_KEY = 'dashboard-inventory-span';
const MODE_STORAGE_KEY = 'dashboard-inventory-mode';

/* A log item's check-ins as [{ at, value }] in time order. A check-in's value is its first field's value
 * (these log items have one field, the 1–10 level) */
export function logCheckIns(metricStore, idLogItem) {
    let logItem = metricStore ? metricStore.logItems.find(x => x.id == idLogItem) : undefined;
    if (!logItem || !logItem.entries) return [];
    return logItem.entries
        .map(entry => {
            let field = (entry.fieldValues || []).find(v => v.value != null && v.value !== '');
            return field ? { at: +new Date(entry.dateTime), value: Number(field.value) } : undefined;
        })
        .filter(x => x && !isNaN(x.value))
        .sort((a, b) => a.at - b.at);
}

/* "Mood 7 · Mental 5 · Physical 8": each item's latest check-in up to the end of the day */
export function inventorySummary(metricStore, date) {
    let end = +endOfDay(date);
    return ITEMS.map(item => {
        let checkIns = logCheckIns(metricStore, item.id).filter(c => c.at <= end);
        let latest = checkIns[checkIns.length - 1];
        return latest ? `${item.short} ${Math.round(latest.value * 10) / 10}` : undefined;
    }).filter(Boolean).join(' · ');
}

/* The dashboard's Inventory Log section: a chart per log item (Figma "Inventory Log — candlesticks").
 * The span sets the size of a candle (see dashSpans). H–L draws a candle per period: the wick runs from the lowest
 * check-in to the highest, the body from the first to the last. Avg draws a bar at the period's average */
export default {
    name: 'DashInventory',
    components: { DashCandleChart, DashSegmented },
    data: function () {
        return {
            plannerStore: undefined,
            metricStore: undefined,
            span: localStorage.getItem(SPAN_STORAGE_KEY) || 'week',
            mode: localStorage.getItem(MODE_STORAGE_KEY) || 'hl',
            spans: SPANS,
            modes: MODES,
        }
    },
    created: async function() {
        this.plannerStore = (await import('@/store/plannerStore')).usePlannerStore();
        // Its log items (with their entries) are loaded by DashboardV3
        this.metricStore = (await import('@/store/metricStore')).useMetricStore();
    },
    computed: {
        selectedDate() {
            return this.plannerStore ? startOfDay(this.plannerStore.selectedDate) : startOfDay(new Date());
        },
        spanConfig() {
            return getSpan(this.span);
        },
        ranges() {
            return spanRanges(this.spanConfig, this.selectedDate, 0);
        },
        previousRanges() {
            return spanRanges(this.spanConfig, this.selectedDate, 1);
        },
        rows() {
            let end = +endOfDay(this.selectedDate);
            return ITEMS.map(item => {
                let checkIns = logCheckIns(this.metricStore, item.id);
                let upToDay = checkIns.filter(c => c.at <= end);
                let latest = upToDay[upToDay.length - 1];
                let before = upToDay[upToDay.length - 2];
                let buckets = this.ranges.map((range, index) => ({
                    key: +range.start,
                    ...summarize(inRange(checkIns, range)),
                    tick: spanTick(this.spanConfig, range, index),
                    title: spanTitle(this.spanConfig, range),
                }));
                return {
                    ...item,
                    latest: latest ? latest.value : undefined,
                    // Change since the check-in before the latest
                    change: (latest && before) ? Math.round((latest.value - before.value) * 10) / 10 : 0,
                    buckets,
                    note: this.note(checkIns, buckets),
                };
            });
        },
    },
    methods: {
        selectSpan(key) {
            this.span = key;
            localStorage.setItem(SPAN_STORAGE_KEY, key);
        },
        selectMode(key) {
            this.mode = key;
            localStorage.setItem(MODE_STORAGE_KEY, key);
        },
        // "Range 5–8 · avg 7.0 · ↓ 0.2 vs previous 7 days" (H–L) or "Avg 7.0 · ↓ 0.2 vs previous 7 days" (Avg).
        // The average is of every check-in in the span, compared with the span before it
        note(checkIns, buckets) {
            let current = this.ranges.flatMap(range => inRange(checkIns, range));
            if (current.length == 0) return 'Nothing logged yet';
            let average = mean(current.map(c => c.value));
            let previous = this.previousRanges.flatMap(range => inRange(checkIns, range));
            let comparison = '';
            if (previous.length) {
                let diff = Math.round((average - mean(previous.map(c => c.value))) * 10) / 10;
                comparison = diff == 0 ? ` · same as ${this.spanConfig.previous}`
                    : ` · ${diff > 0 ? '↑' : '↓'} ${Math.abs(diff)} vs ${this.spanConfig.previous}`;
            }
            if (this.mode == 'avg') return `Avg ${this.round(average)}${comparison}`;
            let logged = buckets.filter(b => b.n);
            let low = Math.min(...logged.map(b => b.low));
            let high = Math.max(...logged.map(b => b.high));
            return `Range ${this.round(low)}–${this.round(high)} · avg ${this.round(average)}${comparison}`;
        },
        round(value) {
            return (Math.round(value * 10) / 10).toFixed(Number.isInteger(Math.round(value * 10) / 10) ? 0 : 1);
        },
    },
}

/* Check-ins from the range's first day through the end of its last day */
function inRange(checkIns, range) {
    let start = +startOfDay(range.start);
    let end = +endOfDay(range.end);
    return checkIns.filter(c => c.at >= start && c.at <= end);
}

/* { n, open, close, high, low, avg } of the check-ins (n = 0 when there are none) */
function summarize(checkIns) {
    if (checkIns.length == 0) return { n: 0 };
    let values = checkIns.map(c => c.value);
    return {
        n: values.length,
        open: values[0],
        close: values[values.length - 1],
        high: Math.max(...values),
        low: Math.min(...values),
        avg: mean(values),
    };
}

function mean(values) {
    return values.reduce((sum, v) => sum + v, 0) / values.length;
}
</script>

<style scoped>
.dash-inventory {
    gap: 14px;
    padding-top: 12px;
}

.toggles {
    gap: 8px;
}

.legend {
    gap: 4px;
    font-size: 10px;
    color: var(--dash-muted);
}

.key {
    display: inline-block;
    width: 6px;
    height: 10px;
    border-radius: 1.5px;
}

.key:not(:first-child) {
    margin-left: 6px;
}

.key.filled {
    background-color: var(--dash-muted);
}

.key.hollow {
    border: 1.2px solid var(--dash-muted);
}

.key.wick {
    width: 1.5px;
    border-radius: 0;
    background-color: var(--dash-muted);
}

.item {
    gap: 4px;
}

.item-top {
    gap: 4px;
}

.item-name {
    font-size: 14px;
    font-weight: 500;
}

.item-value {
    font-size: 15px;
    font-weight: 600;
}

.item-change {
    font-size: 11px;
    font-weight: 500;
}

.item-change.up {
    color: #2E9B22;
}

.item-change.down {
    color: #D93025;
}

.item-note {
    font-size: 11px;
    line-height: 14px;
    color: var(--dash-muted);
    overflow-wrap: anywhere;
}
</style>
