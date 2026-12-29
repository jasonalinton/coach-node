<template>
    <div class="dash-sleep d-flex flex-column">
        <!-- The night that ended on the selected day -->
        <div class="stats d-flex flex-row">
            <div v-for="stat in stats" :key="stat.text" class="stat d-flex flex-column">
                <span class="stat-label">{{ stat.text }}</span>
                <span class="stat-value">{{ stat.value }}</span>
            </div>
        </div>

        <!-- One row; the mode toggle wraps under the span when they don't fit -->
        <div class="toggles d-flex flex-row flex-wrap align-items-center">
            <DashSegmented :options="spans" :modelValue="span" @update:modelValue="selectSpan" />
            <DashSegmented class="ms-auto" :options="modes" :modelValue="mode" @update:modelValue="selectMode" />
        </div>

        <div class="chart d-flex flex-column">
            <DashSleepChart :buckets="buckets" :mode="mode" :bedTarget="targets.bed" :wakeTarget="targets.wake"
                            :sleepGoal="targets.slept" />
            <span class="note">{{ note }}</span>
        </div>

        <div class="checks d-flex flex-column">
            <div v-for="check in checks" :key="check.key" class="check d-flex flex-row align-items-center">
                <span class="check-icon" :class="check.met ? 'met' : 'missed'">
                    <svg v-if="check.met" viewBox="0 0 16 16"><path d="M4.5 8.2l2.3 2.3 4.7-4.8" /></svg>
                    <svg v-else viewBox="0 0 16 16"><path d="M5.5 5.5l5 5M10.5 5.5l-5 5" /></svg>
                </span>
                <span class="check-text flex-grow-1">{{ check.text }}</span>
                <span class="check-value">{{ check.value }}</span>
            </div>
        </div>
    </div>
</template>

<script>
import DashSleepChart from './DashSleepChart.vue';
import DashSegmented from './DashSegmented.vue';
import { SPANS, getSpan, spanRanges, spanTick, spanTitle } from './dashSpans';
import { sleepTargets, sleepNights, sleepChecks, clockText, durationText } from './dashSleep';
import { startOfDay, isToday } from '../../../../../utility/timeUtility';

const MODES = [
    { key: 'window', text: 'Window' },
    { key: 'hours', text: 'Hours' },
];

const SPAN_STORAGE_KEY = 'dashboard-sleep-span';
const MODE_STORAGE_KEY = 'dashboard-sleep-mode';

/* The dashboard's Sleep section (Figma "Sleep — when you sleep, and how long"): the night's times, a chart with the
 * same spans as Nutrition and Inventory, and the night's checks. Window draws when you were in bed; Hours how long
 * you slept. Weeks and months show the average night */
export default {
    name: 'DashSleep',
    components: { DashSleepChart, DashSegmented },
    data: function () {
        return {
            plannerStore: undefined,
            physicalStore: undefined,
            span: localStorage.getItem(SPAN_STORAGE_KEY) || 'week',
            mode: localStorage.getItem(MODE_STORAGE_KEY) || 'window',
            spans: SPANS,
            modes: MODES,
        }
    },
    created: async function() {
        this.plannerStore = (await import('@/store/plannerStore')).usePlannerStore();
        this.physicalStore = (await import('@/store/physicalStore')).usePhysicalStore();
        this.physicalStore.loadSleepRequirement();
        this.load();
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
        // From the SleepRequirement table; a target that isn't set has no check or line
        targets() {
            return sleepTargets(this.physicalStore);
        },
        nights() {
            return sleepNights(this.physicalStore);
        },
        night() {
            let day = +this.selectedDate;
            return this.nights.find(n => +n.date == day);
        },
        stats() {
            let night = this.night;
            return [
                { text: 'In bed', value: night ? clockText(night.bed) : '–' },
                { text: 'Out of bed', value: night ? clockText(night.wake) : '–' },
                { text: 'Slept', value: night ? durationText(night.slept) : '–' },
            ];
        },
        checks() {
            return sleepChecks(this.night, this.targets);
        },
        buckets() {
            let isGroup = this.spanConfig.unit != 'day';
            return this.ranges.map((range, index) => {
                let nights = this.inRange(range);
                let tick = spanTick(this.spanConfig, range, index);
                if (tick == 'Today') tick = 'Last night';
                return {
                    key: +range.start,
                    n: nights.length,
                    isGroup,
                    bed: average(nights.map(n => n.bed)),
                    wake: average(nights.map(n => n.wake)),
                    slept: average(nights.map(n => n.slept)),
                    tick,
                    title: (!isGroup && isToday(range.start)) ? 'Last night' : spanTitle(this.spanConfig, range),
                };
            });
        },
        // Window: "Avg 11:27 PM → 8:02 AM · in bed by 12 on 7 of 7 · up by 8 on 3 of 7"
        // Hours: "Avg 7h 52m / night · ↑ 33m vs previous 7 days". Both over every night in the span
        note() {
            let nights = this.ranges.flatMap(range => this.inRange(range));
            if (nights.length == 0) return 'No sleep logged';
            if (this.mode == 'window') {
                let { bed, wake } = this.targets;
                let note = `Avg ${clockText(average(nights.map(n => n.bed)))} → ${clockText(average(nights.map(n => n.wake)))}`;
                if (bed != undefined) note += ` · in bed by ${hourText(bed)} on ${nights.filter(n => n.bed <= bed).length} of ${nights.length}`;
                if (wake != undefined) note += ` · up by ${hourText(wake)} on ${nights.filter(n => n.wake <= wake).length} of ${nights.length}`;
                return note;
            }
            let slept = average(nights.map(n => n.slept));
            let previous = this.previousRanges.flatMap(range => this.inRange(range));
            let comparison = '';
            if (previous.length) {
                let diff = Math.round(slept - average(previous.map(n => n.slept)));
                comparison = diff == 0 ? ` · same as ${this.spanConfig.previous}`
                    : ` · ${diff > 0 ? '↑' : '↓'} ${durationText(Math.abs(diff))} vs ${this.spanConfig.previous}`;
            }
            return `Avg ${durationText(slept)} / night${comparison}`;
        },
    },
    watch: {
        selectedDate() {
            this.load();
        },
    },
    methods: {
        // Loads the nights for this span and the one before it (for the comparison)
        load() {
            if (!this.physicalStore) return;
            let first = this.previousRanges[0];
            if (first) this.physicalStore.ensureSleepSessionsFrom(first.start);
        },
        selectSpan(key) {
            this.span = key;
            localStorage.setItem(SPAN_STORAGE_KEY, key);
            this.load();
        },
        selectMode(key) {
            this.mode = key;
            localStorage.setItem(MODE_STORAGE_KEY, key);
        },
        inRange(range) {
            let start = +startOfDay(range.start);
            let end = +startOfDay(range.end);
            return this.nights.filter(n => +n.date >= start && +n.date <= end);
        },
    },
}

/* "12" or "11:30" for the note */
function hourText(minutes) {
    return clockText(minutes, true).replace(/ [AP]M$/, '');
}

function average(values) {
    return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : undefined;
}
</script>

<style scoped>
.dash-sleep {
    gap: 12px;
    padding-top: 12px;
}

.stats {
    gap: 8px;
}

.stat {
    flex: 1 1 0;
    min-width: 0;
    gap: 2px;
    padding: 8px 10px;
    border-radius: 10px;
    background-color: #F5F6F8;
}

.stat-label {
    font-size: 11px;
    color: var(--dash-muted);
}

.stat-value {
    font-size: 17px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.toggles {
    gap: 6px 8px;
}

.chart {
    gap: 2px;
}

.note {
    margin-top: 2px;
    font-size: 11px;
    line-height: 14px;
    color: var(--dash-muted);
    overflow-wrap: anywhere;
}

.checks {
    gap: 10px;
    padding-top: 12px;
    border-top: 1px solid #EEF0F2;
}

.check {
    gap: 10px;
}

.check-text {
    font-size: 13px;
}

.check-value {
    font-size: 12px;
    color: var(--dash-muted);
    white-space: nowrap;
}

.check-icon {
    display: inline-flex;
    flex-shrink: 0;
    width: 18px;
    height: 18px;
    border-radius: 50%;
}

.check-icon.met {
    background-color: var(--dash-green);
    border: 1px solid var(--dash-green-dark);
}

.check-icon.missed {
    border: 1px solid #E8A6A1;
    background-color: #FDF1F0;
}

.check-icon svg {
    width: 100%;
    height: 100%;
    fill: none;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
}

.check-icon.met svg {
    stroke: var(--dash-text);
}

.check-icon.missed svg {
    stroke: #D93025;
}
</style>
