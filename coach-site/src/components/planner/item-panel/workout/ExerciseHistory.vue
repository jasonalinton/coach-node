<template>
    <div class="exercise-history d-flex flex-column flex-grow-1 overflow-scroll">
        <!-- Header -->
        <div class="eh-header d-flex flex-row align-items-center">
            <button class="eh-back" type="button" @click.prevent="back">
                <svg width="16" height="16" viewBox="0 0 16 16"><path d="M10 3 5 8l5 5"/></svg>
            </button>
            <div class="d-flex flex-column text-start">
                <span class="eh-title">{{ exerciseName }}</span>
                <span class="eh-subtitle">{{ subtitle }}</span>
            </div>
        </div>

        <!-- Variation scope -->
        <div v-if="variations.length > 0" class="eh-chips d-flex flex-row flex-wrap">
            <span class="eh-chip" :class="{ selected: scopeIDs.length == 0 }"
                  @click="selectScope([])">All</span>
            <span v-for="variation in variations" :key="variation.id"
                  class="eh-chip" :class="{ selected: isScope(variation.id) }"
                  @click="selectScope([variation.id])">{{ variation.name }}</span>
        </div>

        <!-- Empty / first time -->
        <div v-if="sessions.length == 0" class="eh-card eh-empty d-flex flex-column text-start">
            <span class="eh-eyebrow">{{ isLoading ? 'LOADING…' : 'NO HISTORY YET' }}</span>
            <template v-if="!isLoading">
                <span class="eh-empty-title">Your first logged set starts the trend.</span>
                <div v-if="plannedText" class="eh-planned d-flex flex-row">
                    <span>Planned today</span>
                    <span class="mono">{{ plannedText }}</span>
                </div>
            </template>
        </div>

        <template v-else>
            <!-- Last time -->
            <div class="eh-card d-flex flex-column text-start">
                <span class="eh-eyebrow">LAST TIME · {{ dateText(last.date).toUpperCase() }}</span>
                <div class="eh-top-set d-flex flex-row align-items-baseline">
                    <span class="mono">{{ setText(last.topSet) }}</span>
                    <span class="eh-top-set-unit">{{ topSetUnit }}</span>
                </div>
                <div class="eh-stats d-flex flex-row">
                    <div v-for="stat in lastStats" :key="stat.label" class="eh-stat d-flex flex-column">
                        <span class="eh-stat-label">{{ stat.label }}</span>
                        <span class="eh-stat-value mono" :class="{ positive: stat.isPositive }">{{ stat.value }}</span>
                    </div>
                </div>
            </div>

            <!-- Trend -->
            <div class="eh-card d-flex flex-column">
                <div class="eh-metrics d-flex flex-row align-items-center">
                    <span v-for="metric in metrics" :key="metric.id"
                          class="eh-chip" :class="{ selected: metric.id == selectedMetric.id }"
                          @click="selectedMetricID = metric.id">{{ metric.label }}</span>
                </div>
                <div class="eh-chart">
                    <span v-if="!scrubPoint" class="eh-range mono" @click="cycleRange">{{ range.label }}</span>
                    <div v-if="scrubPoint" class="eh-tooltip d-flex flex-row">
                        <span class="eh-tooltip-date">{{ shortDateText(scrubPoint.session.date) }}</span>
                        <span class="mono">{{ scrubText }}</span>
                    </div>
                    <svg v-if="chart.points.length > 0" class="eh-chart-svg"
                         :viewBox="`0 0 ${CHART.width} ${CHART.height}`"
                         @pointermove="scrub" @pointerleave="scrubIndex = undefined">
                        <defs>
                            <linearGradient id="eh-area-fill" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0" stop-color="#0F766E" stop-opacity="0.18"/>
                                <stop offset="1" stop-color="#0F766E" stop-opacity="0"/>
                            </linearGradient>
                        </defs>
                        <g v-for="tick in chart.yTicks" :key="tick.value">
                            <line class="eh-grid" :x1="CHART.scale" :x2="CHART.width" :y1="tick.y" :y2="tick.y"/>
                            <text class="eh-scale-label" :x="CHART.scale - 6" :y="tick.y">{{ tick.label }}</text>
                        </g>
                        <path :d="chart.area" fill="url(#eh-area-fill)"/>
                        <line v-if="scrubPoint" class="eh-guide"
                              :x1="scrubPoint.x" :x2="scrubPoint.x" y1="0" :y2="CHART.height"/>
                        <polyline class="eh-line" :points="chart.line"/>
                        <circle v-for="(point, index) in chart.points" :key="point.session.key"
                                class="eh-dot" :class="{ pr: selectedMetric.showPR && point.session.isPR }"
                                :cx="point.x" :cy="point.y" :r="index == scrubIndex ? 5 : 3"/>
                    </svg>
                    <span v-else class="eh-chart-empty">No sessions in the last {{ range.label }}</span>
                </div>
                <div v-if="chart.points.length > 0" class="eh-axis d-flex flex-row justify-content-between mono"
                     :style="{ paddingLeft: `${CHART.scale / CHART.width * 100}%` }">
                    <span v-for="(tick, index) in chart.ticks" :key="index">{{ tick }}</span>
                </div>
            </div>

            <!-- Sessions -->
            <div class="eh-section-head d-flex flex-row align-items-center">
                <span>Sessions</span>
                <span class="ms-auto">bars = {{ isTimed ? 'time' : 'reps' }} per set</span>
            </div>
            <div class="eh-sessions d-flex flex-column">
                <div v-for="session in sessions" :key="session.key"
                     class="eh-card eh-session d-flex flex-column" @click="toggleSession(session)">
                    <div class="eh-session-row d-flex flex-row align-items-center">
                        <div class="d-flex flex-column flex-grow-1 text-start">
                            <div class="d-flex flex-row align-items-center">
                                <span class="eh-session-date">{{ shortDateText(session.date) }}</span>
                                <span v-if="session.isPR" class="eh-pr mono">PR</span>
                            </div>
                            <span class="eh-session-sub mono">{{ session.summary }}</span>
                        </div>
                        <div class="eh-bars d-flex flex-row align-items-end">
                            <div v-for="(bar, index) in session.bars" :key="index"
                                 class="eh-bar d-flex flex-column align-items-center">
                                <div class="eh-bar-fill" :style="{ height: `${bar.height}px` }"></div>
                                <span class="mono">{{ bar.label }}</span>
                            </div>
                        </div>
                        <div class="eh-session-top d-flex flex-column align-items-end">
                            <span class="mono">{{ session.topValue }}</span>
                            <span class="eh-delta mono" :class="{ positive: session.delta.isPositive }">{{ session.delta.text }}</span>
                        </div>
                    </div>
                    <div v-if="expandedKey == session.key" class="eh-set-detail d-flex flex-column" @click.stop>
                        <div v-for="(set, index) in session.sets" :key="set.id" class="eh-set-line d-flex flex-row mono">
                            <span class="eh-set-number">{{ index + 1 }}</span>
                            <span class="flex-grow-1 text-start">{{ setText(set) }}{{ set.weight ? ' lbs' : '' }}</span>
                            <span v-if="e1rm(set)" class="eh-set-e1rm">e1RM {{ e1rm(set) }}</span>
                        </div>
                        <button v-if="canRepeat" class="eh-repeat" type="button"
                                :disabled="isRepeating" @click="repeatSession(session)">
                            {{ isRepeating ? 'Adding sets…' : 'Repeat these sets' }}
                        </button>
                    </div>
                </div>
            </div>
        </template>
    </div>
</template>

<script>
import { useAppStore } from '@/store/appStore'
import { useWorkoutStore } from '@/store/workoutStore';
import { clone } from '../../../../../utility';

/* scale is the y-axis label column on the left */
const CHART = { width: 344, height: 130, top: 34, bottom: 10, side: 8, scale: 26 };
const RANGES = [
    { label: '4W', days: 28 },
    { label: '3M', days: 91 },
    { label: '1Y', days: 365 },
    { label: 'All', days: undefined },
];
const BAR = { min: 6, max: 40 };

export default {
    name: 'ExerciseHistory',
    components: { },
    props: {
    },
    data: function () {
        return {
            appStore: undefined,
            workoutStore: undefined,
            CHART,
            scopeIDs: [],
            isLoading: false,
            selectedMetricID: undefined,
            rangeIndex: 1,
            scrubIndex: undefined,
            expandedKey: undefined,
            isRepeating: false
        }
    },
    created: function() {
        this.appStore = useAppStore();
        this.workoutStore = useWorkoutStore();
        this.scopeIDs = [...(this.appStore.itemPanel.workout.exerciseHistory.variationIDs ?? [])];
        this.load();
    },
    computed: {
        idExercise() {
            return this.appStore?.itemPanel.workout.exerciseHistory.idExercise;
        },
        exercise() {
            return this.workoutStore?.getExercise(this.idExercise);
        },
        exerciseName() {
            return this.exercise?.name ?? 'Exercise';
        },
        variations() {
            return this.exercise?.variations ?? [];
        },
        /* The workout exercise history was opened from, when it is this exercise */
        workoutExercise() {
            const workoutPanel = this.appStore?.itemPanel.workout;
            if (!workoutPanel?.selectedExerciseID) return undefined;
            const workoutExercise = this.workoutStore.getWorkoutExercise(workoutPanel.selectedExerciseID, workoutPanel.selectedWorkoutID);
            return (workoutExercise?.idExercise == this.idExercise) ? workoutExercise : undefined;
        },
        workoutSets() {
            return this.workoutExercise ? this.workoutStore.getSets(this.workoutExercise.idWorkoutExercise) : [];
        },
        canRepeat() {
            return !!this.workoutExercise;
        },
        plannedText() {
            const set = this.workoutSets[0];
            if (!set) return undefined;
            const count = this.workoutSets.length;
            if (set.reps && set.weight) return `${count} × ${set.reps} @ ${set.weight} lbs`;
            if (set.reps) return `${count} × ${set.reps} reps`;
            return `${count} ${count == 1 ? 'set' : 'sets'}`;
        },
        history() {
            if (!this.idExercise) return [];
            return this.workoutStore.findExerciseHistory(this.idExercise, this.scopeIDs) ?? [];
        },
        isWeighted() {
            return this.history.some(day => day.maxWeight);
        },
        isTimed() {
            return !this.isWeighted && !this.history.some(day => day.maxReps) && this.history.some(day => day.maxTime);
        },
        /* Newest first, each with its top set, e1RM, PR flag and change from the session before */
        sessions() {
            const days = [...this.history].sort((a, b) => new Date(b.date) - new Date(a.date));
            const barMax = Math.max(1, ...days.flatMap(day => day.sets.map(set => this.barValue(set))));

            const sessions = days.map(day => {
                const sets = [...day.sets].sort((a, b) => new Date(a.completedAt) - new Date(b.completedAt) || a.id - b.id);
                const topSet = this.topSet(sets);
                const e1rm = Math.max(0, ...sets.map(set => this.e1rm(set) ?? 0)) || undefined;
                return {
                    key: day.date,
                    date: new Date(day.date),
                    day,
                    sets,
                    topSet,
                    e1rm,
                    score: this.isWeighted ? e1rm : (day.maxReps || day.maxTime),
                    topValue: this.isWeighted ? this.formatNumber(topSet.weight)
                            : this.isTimed ? this.formatSeconds(topSet.time)
                            : topSet.reps,
                    summary: this.sessionSummary(day),
                    bars: sets.map(set => ({
                        height: BAR.min + (BAR.max - BAR.min) * this.barValue(set) / barMax,
                        label: this.isTimed ? this.formatSeconds(set.time) : (set.reps ?? '')
                    })),
                };
            });

            sessions.forEach((session, index) => {
                const earlier = sessions.slice(index + 1);
                const best = Math.max(0, ...earlier.map(x => x.score ?? 0));
                session.isPR = earlier.length > 0 && session.score > best;
                session.delta = this.delta(session, sessions[index + 1]);
            });
            return sessions;
        },
        last() {
            return this.sessions[0];
        },
        subtitle() {
            if (this.sessions.length == 0) return this.isLoading ? 'Loading…' : 'No sessions yet';
            const count = this.sessions.length;
            return `${count} ${count == 1 ? 'session' : 'sessions'} · since ${this.shortDateText(this.sessions.at(-1).date, false)}`;
        },
        topSetUnit() {
            if (this.isWeighted) return 'lbs top set';
            return this.isTimed ? 'top set' : 'reps top set';
        },
        lastStats() {
            const last = this.last;
            const previous = this.sessions[1];
            const stats = [];
            if (this.isWeighted) {
                stats.push({ label: 'Est. 1RM', value: last.e1rm ?? '–' });
                stats.push({ label: 'Volume', value: this.formatNumber(last.day.volumeWeight) });
            } else {
                stats.push({ label: this.isTimed ? 'Total time' : 'Total reps',
                             value: this.isTimed ? this.formatSeconds(last.day.volumeTime) : last.day.volumeReps });
                stats.push({ label: 'Sets', value: last.sets.length });
            }
            stats.push({
                label: previous ? `vs. ${this.shortDateText(previous.date, false)}` : 'vs. before',
                value: last.delta.text,
                isPositive: last.delta.isPositive
            });
            return stats;
        },
        metrics() {
            if (this.isWeighted) {
                return [
                    { id: 'e1rm', label: 'Est. 1RM', value: s => s.e1rm, format: v => v, showPR: true },
                    { id: 'weight', label: 'Top weight', value: s => s.day.maxWeight, format: v => `${this.formatNumber(v)} lbs`, showPR: true },
                    { id: 'volume', label: 'Volume', value: s => s.day.volumeWeight, format: v => `${this.formatNumber(v)} lbs` },
                    { id: 'reps', label: 'Total reps', value: s => s.day.volumeReps, format: v => `${v} reps` },
                ];
            }
            if (this.isTimed) {
                return [
                    { id: 'time', label: 'Top time', value: s => s.day.maxTime, format: v => this.formatSeconds(v) },
                    { id: 'volume', label: 'Total time', value: s => s.day.volumeTime, format: v => this.formatSeconds(v) },
                ];
            }
            return [
                { id: 'reps', label: 'Top reps', value: s => s.day.maxReps, format: v => `${v} reps` },
                { id: 'volume', label: 'Total reps', value: s => s.day.volumeReps, format: v => `${v} reps` },
            ];
        },
        selectedMetric() {
            return this.metrics.find(x => x.id == this.selectedMetricID) ?? this.metrics[0];
        },
        range() {
            return RANGES[this.rangeIndex];
        },
        /* Oldest first, x by date so gaps between sessions show */
        chartSessions() {
            let sessions = [...this.sessions].reverse();
            if (this.range.days) {
                const start = new Date();
                start.setHours(0, 0, 0, 0);
                start.setDate(start.getDate() - this.range.days);
                sessions = sessions.filter(x => x.date >= start);
            }
            return sessions.filter(x => this.selectedMetric.value(x) != undefined);
        },
        chart() {
            const sessions = this.chartSessions;
            const empty = { points: [], yTicks: [], line: '', area: '', ticks: [] };
            if (sessions.length == 0) return empty;

            const values = sessions.map(x => Number(this.selectedMetric.value(x)));
            const scale = this.niceScale(Math.min(...values), Math.max(...values));
            const low = scale[0], high = scale.at(-1);

            const start = sessions[0].date.getTime(), end = sessions.at(-1).date.getTime();
            const plotLeft = CHART.scale + CHART.side;
            const plotWidth = CHART.width - plotLeft - CHART.side;
            const plotHeight = CHART.height - CHART.top - CHART.bottom;
            const yOf = value => CHART.top + (high - value) / (high - low) * plotHeight;
            const points = sessions.map((session, index) => ({
                session,
                value: values[index],
                x: plotLeft + ((end == start) ? plotWidth / 2 : (session.date.getTime() - start) / (end - start) * plotWidth),
                y: yOf(values[index])
            }));

            const line = points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
            const area = `M${points[0].x},${CHART.height} L${points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L')} L${points.at(-1).x},${CHART.height} Z`;
            const yTicks = scale.map(value => ({ value, y: yOf(value), label: this.scaleLabel(value) }));
            const tickCount = Math.min(4, sessions.length);
            const ticks = (tickCount == 1)
                ? [this.shortDateText(sessions[0].date, false)]
                : [...Array(tickCount).keys()].map(i => this.shortDateText(new Date(start + (end - start) * i / (tickCount - 1)), false));
            return { points, yTicks, line, area, ticks };
        },
        scrubPoint() {
            return (this.scrubIndex != undefined) ? this.chart.points[this.scrubIndex] : undefined;
        },
        scrubText() {
            const point = this.scrubPoint;
            let text = `${this.selectedMetric.label} ${this.selectedMetric.format(point.value)} · ${this.setText(point.session.topSet)}`;
            if (this.selectedMetric.showPR && point.session.isPR) text += ' · PR';
            return text;
        }
    },
    watch: {
        idExercise() {
            this.scopeIDs = [];
            this.expandedKey = undefined;
            this.load();
        }
    },
    methods: {
        back() {
            this.appStore.onBackWorkoutPanel();
        },
        load() {
            if (!this.idExercise) return;
            this.isLoading = true;
            this.workoutStore.loadExerciseHistory(this.idExercise, this.scopeIDs)
                .finally(() => { this.isLoading = false; });
        },
        isScope(idVariation) {
            return this.scopeIDs.length == 1 && this.scopeIDs[0] == idVariation;
        },
        selectScope(variationIDs) {
            this.scopeIDs = variationIDs;
            this.expandedKey = undefined;
            this.scrubIndex = undefined;
            this.load();
        },
        cycleRange() {
            this.rangeIndex = (this.rangeIndex + 1) % RANGES.length;
            this.scrubIndex = undefined;
        },
        toggleSession(session) {
            this.expandedKey = (this.expandedKey == session.key) ? undefined : session.key;
        },
        scrub(event) {
            const points = this.chart.points;
            if (points.length == 0) return;
            const rect = event.currentTarget.getBoundingClientRect();
            const x = (event.clientX - rect.left) / rect.width * CHART.width;
            let nearest = 0;
            points.forEach((point, index) => {
                if (Math.abs(point.x - x) < Math.abs(points[nearest].x - x)) nearest = index;
            });
            this.scrubIndex = nearest;
        },
        /* Heaviest set, most reps breaking ties; reps or time when unweighted */
        topSet(sets) {
            return [...sets].sort((a, b) =>
                (b.weight ?? 0) - (a.weight ?? 0) ||
                (b.reps ?? 0) - (a.reps ?? 0) ||
                (b.time ?? 0) - (a.time ?? 0))[0];
        },
        /* Epley estimate */
        e1rm(set) {
            if (!set?.weight || !set.reps) return undefined;
            return Math.round(set.weight * (1 + set.reps / 30));
        },
        /* Round gridline values (steps of 1, 2 or 5 × 10ⁿ) covering min–max in about three steps */
        niceScale(min, max) {
            const span = (max - min) || Math.abs(max) * 0.2 || 1;
            const raw = span / 3;
            const magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
            const step = [1, 2, 5, 10].map(x => x * magnitude).find(x => x >= raw);
            let low = Math.floor(min / step) * step;
            let high = Math.ceil(max / step) * step;
            if (low == high) {
                low = Math.max(0, low - step);
                high += step;
            }
            const scale = [];
            for (let value = low; value <= high + step / 2; value += step) {
                scale.push(Number(value.toPrecision(12)));
            }
            return scale;
        },
        scaleLabel(value) {
            if (Math.abs(value) >= 1000) return `${Number((value / 1000).toFixed(1))}k`;
            return `${Number(value.toFixed(1))}`;
        },
        barValue(set) {
            return (this.isTimed ? set.time : set.reps) ?? 0;
        },
        delta(session, previous) {
            if (!previous) return { text: 'first', isPositive: false };
            const top = session.topSet, previousTop = previous.topSet;
            const weightChange = (top.weight ?? 0) - (previousTop.weight ?? 0);
            if (weightChange != 0) {
                return { text: `${this.signed(weightChange)} lbs`, isPositive: weightChange > 0 };
            }
            if (this.isTimed) {
                const timeChange = (top.time ?? 0) - (previousTop.time ?? 0);
                return { text: timeChange == 0 ? 'same' : `${this.signed(timeChange)}s`, isPositive: timeChange > 0 };
            }
            const repChange = (top.reps ?? 0) - (previousTop.reps ?? 0);
            if (repChange == 0) return { text: 'same', isPositive: false };
            return { text: `${this.signed(repChange)} ${Math.abs(repChange) == 1 ? 'rep' : 'reps'}`, isPositive: repChange > 0 };
        },
        sessionSummary(day) {
            if (this.isTimed) return `${day.sets.length} sets · ${this.formatSeconds(day.volumeTime)}`;
            if (this.isWeighted) return `${day.volumeReps} reps · ${this.formatNumber(day.volumeWeight)} lbs`;
            return `${day.sets.length} sets · ${day.volumeReps} reps`;
        },
        setText(set) {
            if (!set) return '–';
            if (set.weight && set.reps) return `${set.reps} × ${this.formatNumber(set.weight)}`;
            if (set.reps) return `${set.reps}`;
            if (set.time) return this.formatSeconds(set.time);
            return '–';
        },
        /* Puts the session's sets on the open workout exercise: unlogged sets first, then new ones */
        async repeatSession(session) {
            if (this.isRepeating || !this.workoutExercise) return;
            this.isRepeating = true;
            const idWorkoutExercise = this.workoutExercise.idWorkoutExercise;
            const openSets = this.workoutSets.filter(set => !set.iteration);
            try {
                for (let i = 0; i < session.sets.length; i++) {
                    const values = {
                        reps: session.sets[i].reps,
                        weight: session.sets[i].weight,
                        timeSeconds: session.sets[i].time
                    };
                    if (openSets[i]) {
                        await this.workoutStore.saveSet({ ...openSets[i], ...values });
                    } else {
                        await this.workoutStore.saveSet({ ...this.newSet(idWorkoutExercise), ...values });
                    }
                }
            } finally {
                this.isRepeating = false;
            }
            this.back();
        },
        /* Same shape as WorkoutExercise2.addSet: copy the last set, or start a bare one */
        newSet(idWorkoutExercise) {
            const sets = this.workoutStore.getSets(idWorkoutExercise);
            const setIDs = sets.map(s => s.id).sort((a, b) => a - b);
            const nextID = (setIDs.length === 0 || setIDs[0] - 1 > -1) ? -1 : setIDs[0] - 1;
            if (sets.length > 0) {
                const newSet = clone(sets.at(-1));
                newSet.iteration = null;
                newSet.id = nextID;
                return newSet;
            }
            return { id: nextID, idWorkoutSectionExercise: idWorkoutExercise };
        },
        dateText(date) {
            const options = { weekday: 'short', month: 'short', day: 'numeric' };
            if (date.getFullYear() != new Date().getFullYear()) options.year = 'numeric';
            return date.toLocaleDateString('en-US', options);
        },
        shortDateText(date, withWeekday = true) {
            const options = { month: 'short', day: 'numeric' };
            if (withWeekday) options.weekday = 'short';
            if (date.getFullYear() != new Date().getFullYear()) options.year = '2-digit';
            return date.toLocaleDateString('en-US', options);
        },
        formatNumber(value) {
            return (value == undefined) ? '–' : Number(value).toLocaleString('en-US');
        },
        formatSeconds(seconds) {
            if (!seconds) return '0s';
            if (seconds < 60) return `${seconds}s`;
            return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
        },
        signed(value) {
            return (value > 0) ? `+${this.formatNumber(value)}` : `−${this.formatNumber(Math.abs(value))}`;
        }
    },
}

</script>

<style scoped>
.exercise-history {
    --eh-paper: #F7F5F0;
    --eh-card: #FFFFFF;
    --eh-ink: #16181D;
    --eh-sub: #6B6F76;
    --eh-line: #E7E3DA;
    --eh-teal: #0F766E;
    --eh-pr: #C2410C;

    gap: 14px;
    padding: 14px 16px 24px;
    background-color: var(--eh-paper);
    color: var(--eh-ink);
    font-family: 'DM Sans', system-ui, sans-serif;
    font-size: 14px;
}

.mono {
    font-family: 'IBM Plex Mono', ui-monospace, monospace;
    font-weight: 500;
}

/* Header */
.eh-header {
    gap: 10px;
}

.eh-back {
    width: 32px;
    height: 32px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 16px;
    border: 1px solid var(--eh-line);
    background-color: var(--eh-card);
    padding: 0;
}

.eh-back path {
    fill: none;
    stroke: var(--eh-ink);
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
}

.eh-title {
    font-size: 18px;
    font-weight: 700;
    line-height: 1.2;
}

.eh-subtitle {
    font-size: 12px;
    color: var(--eh-sub);
}

/* Chips */
.eh-chips {
    gap: 6px;
}

.eh-chip {
    padding: 5px 12px;
    border-radius: 999px;
    border: 1px solid var(--eh-line);
    background-color: var(--eh-card);
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
    cursor: pointer;
}

.eh-chip.selected {
    border-color: var(--eh-ink);
    background-color: var(--eh-ink);
    color: var(--eh-card);
}

/* Cards */
.eh-card {
    gap: 8px;
    padding: 14px;
    border-radius: 14px;
    border: 1px solid var(--eh-line);
    background-color: var(--eh-card);
}

.eh-eyebrow {
    font-family: 'IBM Plex Mono', ui-monospace, monospace;
    font-size: 11px;
    letter-spacing: 0.06em;
    color: var(--eh-sub);
}

/* Last time */
.eh-top-set {
    gap: 6px;
}

.eh-top-set .mono {
    font-size: 34px;
    font-weight: 600;
    line-height: 1.1;
}

.eh-top-set-unit {
    font-size: 13px;
    color: var(--eh-sub);
}

.eh-stat {
    flex: 1 1 0;
    gap: 2px;
}

.eh-stat-label {
    font-size: 11px;
    color: var(--eh-sub);
}

.eh-stat-value {
    font-size: 15px;
    font-weight: 600;
}

.positive {
    color: var(--eh-teal);
}

/* Trend */
.eh-metrics {
    gap: 5px;
    flex-wrap: wrap;
}

/* Sits in the chart's top padding, opposite the scrub tooltip */
.eh-range {
    position: absolute;
    top: 0;
    right: 0;
    z-index: 1;
    font-size: 11px;
    color: var(--eh-sub);
    cursor: pointer;
    padding: 4px 0 4px 8px;
}

.eh-chart {
    position: relative;
}

.eh-chart-svg {
    display: block;
    width: 100%;
    height: auto;
    touch-action: pan-y;
}

.eh-grid {
    stroke: #EFEBE3;
    stroke-dasharray: 3 3;
}

.eh-scale-label {
    font-family: 'IBM Plex Mono', ui-monospace, monospace;
    font-size: 10px;
    fill: var(--eh-sub);
    text-anchor: end;
    dominant-baseline: middle;
}

.eh-line {
    fill: none;
    stroke: var(--eh-teal);
    stroke-width: 2.2;
    stroke-linejoin: round;
}

.eh-guide {
    stroke: var(--eh-ink);
    stroke-width: 1;
}

.eh-dot {
    fill: var(--eh-teal);
    stroke: #FFFFFF;
    stroke-width: 1.5;
}

.eh-dot.pr {
    fill: var(--eh-pr);
}

.eh-tooltip {
    position: absolute;
    top: 0;
    left: 0;
    gap: 8px;
    padding: 5px 10px;
    border-radius: 8px;
    background-color: var(--eh-ink);
    color: var(--eh-card);
    font-size: 12px;
    white-space: nowrap;
    pointer-events: none;
}

.eh-tooltip-date {
    font-weight: 600;
}

.eh-tooltip .mono {
    font-weight: 400;
    color: #C9CDD2;
    font-size: 11px;
}

.eh-chart-empty {
    display: block;
    padding: 32px 0;
    font-size: 13px;
    color: var(--eh-sub);
}

.eh-axis {
    font-size: 10px;
    font-weight: 400;
    color: var(--eh-sub);
}

/* Sessions */
.eh-section-head span:first-child {
    font-size: 15px;
    font-weight: 600;
}

.eh-section-head span:last-child {
    font-size: 11px;
    color: var(--eh-sub);
}

.eh-sessions {
    gap: 8px;
}

.eh-session {
    padding: 12px 14px;
    gap: 10px;
    cursor: pointer;
}

.eh-session-row {
    gap: 12px;
}

.eh-session-date {
    font-size: 14px;
    font-weight: 600;
}

.eh-pr {
    margin-left: 6px;
    padding: 1px 5px;
    border-radius: 4px;
    background-color: rgba(194, 65, 12, .12);
    color: var(--eh-pr);
    font-size: 10px;
    font-weight: 600;
}

.eh-session-sub {
    font-size: 11px;
    font-weight: 400;
    color: var(--eh-sub);
}

.eh-bars {
    gap: 4px;
}

.eh-bar {
    width: 18px;
    gap: 3px;
}

.eh-bar-fill {
    width: 100%;
    border-radius: 3px;
    background-color: var(--eh-teal);
}

.eh-bar .mono {
    font-size: 9px;
    font-weight: 400;
    color: var(--eh-sub);
}

.eh-session-top {
    min-width: 40px;
    gap: 2px;
}

.eh-session-top .mono:first-child {
    font-size: 16px;
    font-weight: 600;
}

.eh-delta {
    font-size: 10px;
    font-weight: 400;
    color: var(--eh-sub);
}

.eh-delta.positive {
    color: var(--eh-teal);
}

.eh-set-detail {
    gap: 6px;
    padding-top: 10px;
    border-top: 1px solid var(--eh-line);
    cursor: default;
}

.eh-set-line {
    gap: 12px;
    font-size: 13px;
}

.eh-set-number {
    width: 14px;
    color: var(--eh-sub);
}

.eh-set-e1rm {
    font-size: 11px;
    font-weight: 400;
    color: var(--eh-sub);
}

.eh-repeat {
    margin-top: 4px;
    padding: 10px;
    border: none;
    border-radius: 10px;
    background-color: var(--eh-ink);
    color: var(--eh-card);
    font-size: 13px;
    font-weight: 600;
}

.eh-repeat:disabled {
    opacity: .6;
}

/* Empty */
.eh-empty {
    padding: 20px 14px;
}

.eh-empty-title {
    font-size: 18px;
    font-weight: 600;
}

.eh-planned {
    align-self: flex-start;
    gap: 8px;
    padding: 8px 10px;
    border-radius: 8px;
    background-color: rgba(15, 118, 110, .08);
    color: var(--eh-teal);
    font-size: 12px;
    font-weight: 500;
}
</style>
