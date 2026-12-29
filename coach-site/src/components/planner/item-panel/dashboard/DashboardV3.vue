<template>
    <div class="dashboard-v3 d-flex flex-column">
        <!-- The Sleep section's Import button opens this -->
        <input ref="sleepFile" type="file" accept=".csv,text/csv" class="d-none" @change="importSleep">
        <!-- Title row -->
        <div class="title-row d-flex flex-row justify-content-between align-items-end">
            <div class="titles d-flex flex-column">
                <span class="date">{{ dateLabel }}</span>
                <span class="title">Dashboard</span>
            </div>
            <div class="day-score d-flex flex-row align-items-center">
                <span class="status" :class="{ verified: verifiedCount > 0 }">
                    <svg v-if="verifiedCount > 0" viewBox="0 0 16 16"><path d="M4.5 8.2l2.3 2.3 4.7-4.8" /></svg>
                </span>
                <span class="score-text">{{ verifiedCount }} / {{ sections.length }} logged</span>
            </div>
        </div>

        <!-- Day of week toolbar -->
        <div class="week card-surface d-flex flex-row justify-content-between">
            <div v-for="day in week" :key="+day.date"
                 class="day d-flex flex-column align-items-center"
                 :class="{ selected: day.isSelected }"
                 @click="selectDate(day.date)">
                <span class="day-name">{{ day.name }}</span>
                <span class="day-number">{{ day.number }}</span>
                <!-- Logged days aren't known yet: the dot only marks the selected day -->
                <span class="day-dot" :class="{ hidden: !day.isSelected }"></span>
            </div>
        </div>

        <!-- Today's log -->
        <div class="daily-log card-surface d-flex flex-column">
            <div class="d-flex flex-row justify-content-between align-items-baseline">
                <span class="log-title">Today's log</span>
                <span class="log-count">{{ verifiedCount }} of {{ sections.length }} sections verified</span>
            </div>
            <div class="segments d-flex flex-row">
                <div v-for="section in sections" :key="section.key" class="segment d-flex flex-column">
                    <span class="bar" :class="{ verified: section.verified }"></span>
                    <span class="segment-label" :class="{ verified: section.verified }">{{ section.short }}</span>
                </div>
            </div>
        </div>

        <!-- Section cards -->
        <div v-for="section in sections" :key="section.key"
             class="section card-surface d-flex flex-column"
             :class="{ verified: section.verified, expanded: expanded[section.key] }">
            <div class="section-head d-flex flex-row align-items-center" @click="toggleExpanded(section)">
                <div class="names d-flex flex-column flex-grow-1">
                    <span class="section-title">{{ section.title }}</span>
                    <span class="section-subtitle">{{ subtitle(section) }}</span>
                </div>
                <button v-if="expanded[section.key] && section.action" class="log-btn" type="button"
                        :disabled="section.key == 'sleep' && sleepImport.state == 'busy'"
                        :title="section.key == 'sleep' ? sleepImport.message : undefined"
                        @click.stop="onAction(section)">{{ actionText(section) }}</button>
                <button class="verify-chip d-flex flex-row align-items-center" type="button"
                        :class="{ verified: section.verified }"
                        @click.stop="section.verified = !section.verified">
                    <span>{{ section.verified ? 'Verified' : 'Verify' }}</span>
                    <span class="status" :class="{ verified: section.verified }">
                        <svg v-if="section.verified" viewBox="0 0 16 16"><path d="M4.5 8.2l2.3 2.3 4.7-4.8" /></svg>
                    </span>
                </button>
                <svg v-if="!expanded[section.key]" class="chevron" viewBox="0 0 12 12"><path d="M2.5 4.5L6 8l3.5-3.5" /></svg>
            </div>
            <!-- Expanded body. Sections without content yet are blank -->
            <template v-if="expanded[section.key]">
                <DashRoutines v-if="section.key == 'routines'" :routines="dayRoutines" />
                <DashNutrition v-else-if="section.key == 'nutrition'" />
                <DashInventory v-else-if="section.key == 'inventory'" />
                <DashExercise v-else-if="section.key == 'exercise'" />
                <DashSleep v-else-if="section.key == 'sleep'" />
                <DashBriefing v-else-if="section.key == 'briefing'" />
                <div v-else class="section-body"></div>
            </template>
        </div>
    </div>
</template>

<script>
import DashRoutines from './DashRoutines.vue';
import DashNutrition, { dayMeals } from './DashNutrition.vue';
import DashInventory, { inventorySummary } from './DashInventory.vue';
import DashSleep from './DashSleep.vue';
import DashBriefing, { briefingSummary } from './DashBriefing.vue';
import { sleepSummary } from './dashSleep';
import DashExercise, { dayWorkouts, focusWorkout, exerciseSummary, openWorkoutPanel } from './DashExercise.vue';
import { getDayBlocks, getDayRoutines, fetchDayBlocks } from '../dynamic-planner/dayBlocks';
import { isTaskComplete } from '../dynamic-planner/taskCompletion';
import { startOfDay, endOfDay, sunday, isSameDate } from '../../../../../utility/timeUtility';

/* Dashboard v3 (Figma: Design Elements board, "Dashboard v3 (collapsed)").
   The date, week and Routines section use real data (the planner's selected date); the rest is still mock data,
   and verification isn't saved anywhere yet */
export default {
    name: 'DashboardV3',
    components: { DashRoutines, DashNutrition, DashInventory, DashExercise, DashSleep, DashBriefing },
    data: function () {
        return {
            plannerStore: undefined,
            eventStore: undefined,
            routineStore: undefined,
            todoStore: undefined,
            iterationStore: undefined,
            physicalStore: undefined,
            sleepImport: { state: 'idle', message: '' },
            sleepImportTimer: undefined,
            metricStore: undefined,
            workoutStore: undefined,
            appStore: undefined,
            sections: [
                { key: 'sleep', title: 'Sleep', short: 'Sleep', subtitle: '', verified: true, action: 'Import' },
                { key: 'routines', title: 'Routines', short: 'Routine', verified: true },
                { key: 'briefing', title: 'Briefing', short: 'Brief', subtitle: '', verified: true },
                { key: 'inventory', title: 'Inventory Log', short: 'Inv.', verified: false, action: '+ Log' },
                { key: 'nutrition', title: 'Nutrition', short: 'Food', verified: false, action: '+ Log' },
                { key: 'exercise', title: 'Exercise', short: 'Gym', verified: false, action: 'Open' },
                { key: 'goals', title: 'Goals', short: 'Goals', subtitle: '2 of 3 on target', verified: false, action: '+ Log' },
            ],
            expanded: {}
        }
    },
    created: async function() {
        this.plannerStore = (await import('@/store/plannerStore')).usePlannerStore();
        this.eventStore = (await import('@/store/eventStore')).useEventStore();
        this.routineStore = (await import('@/store/routineStore')).useRoutineStore();
        this.todoStore = (await import('@/store/todoStore')).useTodoStore();
        this.iterationStore = (await import('@/store/iterationStore')).useIterationStore();
        this.physicalStore = (await import('@/store/physicalStore')).usePhysicalStore();
        this.metricStore = (await import('@/store/metricStore')).useMetricStore();
        // Log items (with their entries) only load when something asks for them: the Inventory Log section
        if (this.metricStore.logItems.length == 0) this.metricStore.initializeLogItems();
        this.workoutStore = (await import('@/store/workoutStore')).useWorkoutStore();
        this.appStore = (await import('@/store/appStore')).useAppStore();
        fetchDayBlocks(this.stores, this.selectedDate);
        this.fetchWorkouts();
        this.fetchSleep();
    },
    computed: {
        stores() {
            return { plannerStore: this.plannerStore, eventStore: this.eventStore, routineStore: this.routineStore,
                todoStore: this.todoStore, iterationStore: this.iterationStore };
        },
        selectedDate() {
            return this.plannerStore ? this.plannerStore.selectedDate : startOfDay(new Date());
        },
        dateLabel() {
            return this.selectedDate.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
        },
        // The selected date's week, Sunday to Saturday
        week() {
            let first = sunday(this.selectedDate);
            return [0, 1, 2, 3, 4, 5, 6].map(offset => {
                let date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + offset);
                return {
                    date,
                    name: date.toLocaleDateString(undefined, { weekday: 'short' }),
                    number: date.getDate(),
                    isSelected: isSameDate(date, this.selectedDate),
                };
            });
        },
        // The day's routines, as the dynamic planner has them, one per routine
        dayRoutines() {
            let { blocks } = getDayBlocks(this.stores, this.selectedDate);
            return getDayRoutines(blocks, task => isTaskComplete(this.iterationStore, task, this.selectedDate));
        },
        verifiedCount() {
            return this.sections.filter(section => section.verified).length;
        }
    },
    methods: {
        selectDate(date) {
            if (this.plannerStore) this.plannerStore.selectDate(date);
        },
        subtitle(section) {
            if (section.key == 'nutrition') return this.nutritionSubtitle();
            if (section.key == 'briefing') return briefingSummary({ iterationStore: this.iterationStore, todoStore: this.todoStore }, this.selectedDate);
            if (section.key == 'sleep') return this.physicalStore ? sleepSummary(this.physicalStore, this.selectedDate) : '';
            if (section.key == 'exercise') return this.workoutStore ? exerciseSummary(dayWorkouts(this.workoutStore, this.selectedDate)) : '';
            if (section.key == 'inventory') return this.metricStore ? (inventorySummary(this.metricStore, this.selectedDate) || 'Nothing logged yet') : '';
            if (section.key != 'routines') return section.subtitle;
            let routines = this.dayRoutines;
            if (routines.length == 0) return 'No routines today';
            let done = routines.reduce((sum, r) => sum + r.done, 0);
            let total = routines.reduce((sum, r) => sum + r.total, 0);
            return `${routines.length} ${routines.length == 1 ? 'routine' : 'routines'} · ${done}/${total} done`;
        },
        // "1,420 kcal · 2 of 3 meals": the day's calories and its meals eaten
        nutritionSubtitle() {
            if (!this.physicalStore) return '';
            let day = +startOfDay(this.selectedDate);
            let totals = this.physicalStore.nutrientHistory.find(d => +startOfDay(new Date(d.date)) == day);
            let meals = dayMeals(this.physicalStore, this.selectedDate);
            let calories = `${Math.round(totals ? totals.calories : 0).toLocaleString()} kcal`;
            return meals.length ? `${calories} · ${meals.filter(m => m.wasConsumed).length} of ${meals.length} meals` : calories;
        },
        // The night that ended on the selected day, for the Sleep subtitle (DashSleep loads its span)
        fetchSleep() {
            if (!this.physicalStore) return;
            this.physicalStore.loadSleepRequirement();
            this.physicalStore.ensureSleepSessionsFrom(this.selectedDate);
        },
        fetchWorkouts() {
            if (this.workoutStore) this.workoutStore.ensureWorkoutsInRange(startOfDay(this.selectedDate), endOfDay(this.selectedDate));
        },
        // The header button of an expanded section: Exercise's opens the workout, Sleep's imports a sleep export
        onAction(section) {
            if (section.key == 'sleep') {
                this.$refs.sleepFile.click();
                return;
            }
            if (section.key == 'exercise' && this.appStore) {
                openWorkoutPanel(this.appStore, focusWorkout(dayWorkouts(this.workoutStore, this.selectedDate)));
            }
        },
        actionText(section) {
            if (section.key != 'sleep') return section.action;
            let { state } = this.sleepImport;
            if (state == 'busy') return 'Importing…';
            if (state == 'done') return 'Imported';
            if (state == 'error') return 'Import failed';
            return section.action;
        },
        // Uploads the chosen sleep export; the button shows how it went for a few seconds
        async importSleep(event) {
            let file = event.target.files && event.target.files[0];
            event.target.value = '';
            if (!file || !this.physicalStore) return;
            this.sleepImport = { state: 'busy', message: '' };
            try {
                let sessions = await this.physicalStore.uploadSleepSessions(file);
                this.sleepImport = { state: 'done', message: `Imported ${sessions.length} sleep session${sessions.length == 1 ? '' : 's'}` };
            } catch (error) {
                this.sleepImport = { state: 'error', message: error.message };
            }
            clearTimeout(this.sleepImportTimer);
            this.sleepImportTimer = setTimeout(() => { this.sleepImport = { state: 'idle', message: '' }; }, 4000);
        },
        toggleExpanded(section) {
            this.expanded[section.key] = !this.expanded[section.key];
        }
    },
    watch: {
        selectedDate() {
            fetchDayBlocks(this.stores, this.selectedDate);
            this.fetchWorkouts();
            this.fetchSleep();
        }
    },
}
</script>

<style scoped>
.dashboard-v3 {
    --dash-bg: #F2F3F5;
    --dash-border: #E4E6EA;
    --dash-text: #1A1A1A;
    --dash-muted: #6B6F76;
    --dash-faint: #9A9EA5;
    --dash-green: #34C924;
    --dash-green-dark: #27A01A;
    --dash-green-text: #2E9B22;
    --dash-green-soft: #E7F8E3;
    --dash-green-border: #9BDE8F;
    --dash-blue: #3D85F0;
    --dash-blue-soft: #EAF3FE;
    --dash-blue-border: #A9CDF5;

    gap: 12px;
    padding: 20px 16px 24px;
    min-height: 100%;
    background-color: var(--dash-bg);
    font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    color: var(--dash-text);
    text-align: start;
}

.card-surface {
    background-color: white;
    border: 1px solid var(--dash-border);
    border-radius: 12px;
}

/* Title row */
.title-row {
    margin-bottom: 0;
}

.date {
    font-size: 13px;
    font-weight: 600;
    letter-spacing: .2px;
    text-transform: uppercase;
    color: var(--dash-muted);
}

.title {
    font-size: 28px;
    line-height: 34px;
    font-weight: 700;
    letter-spacing: -.4px;
}

.day-score {
    gap: 6px;
    height: 32px;
    padding: 0 12px 0 10px;
    margin-bottom: 2px;
    background-color: white;
    border: 1px solid var(--dash-border);
    border-radius: 16px;
}

.score-text {
    font-size: 14px;
    font-weight: 600;
}

/* Status circle (check) */
.status {
    display: inline-flex;
    flex-shrink: 0;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: 1px solid #CDD0D5;
    background-color: white;
}

.status.verified {
    background-color: var(--dash-green);
    border-color: var(--dash-green-dark);
}

.status svg {
    width: 100%;
    height: 100%;
    fill: none;
    stroke: var(--dash-text);
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
}

/* Week */
.week {
    padding: 5px;
}

.day {
    width: 44px;
    padding: 6px 0 5px;
    border-radius: 8px;
    cursor: pointer;
}

.day-name {
    font-size: 12px;
    line-height: 16px;
    color: var(--dash-muted);
}

.day-number {
    font-size: 18px;
    line-height: 24px;
    font-weight: 600;
}

.day-dot {
    width: 4px;
    height: 4px;
    margin-top: 2px;
    border-radius: 50%;
    background-color: var(--dash-green);
}

.day-dot.hidden {
    visibility: hidden;
}

.day.selected {
    background-color: var(--dash-blue);
}

.day.selected .day-name,
.day.selected .day-number {
    color: white;
}

.day.selected .day-dot {
    background-color: white;
}

/* Today's log */
.daily-log {
    gap: 8px;
    padding: 13px 15px 12px;
}

.log-title {
    font-size: 15px;
    font-weight: 600;
}

.log-count {
    font-size: 13px;
    color: var(--dash-muted);
}

.segments {
    gap: 4px;
}

.segment {
    flex: 1 1 0;
    gap: 6px;
    min-width: 0;
}

.segment .bar {
    height: 6px;
    border-radius: 3px;
    background-color: #ECEEF1;
}

.segment .bar.verified {
    background-color: var(--dash-green);
}

.segment-label {
    font-size: 11px;
    line-height: 13px;
    text-align: center;
    color: var(--dash-faint);
}

.segment-label.verified {
    font-weight: 600;
    color: var(--dash-green-text);
}

/* Section cards */
.section {
    padding: 15px 16px 15px 17px;
}

.section.verified {
    border: 1.5px solid var(--dash-green-border);
}

.section-head {
    gap: 8px;
    min-height: 35px;
    cursor: pointer;
}

.names {
    min-width: 0;
}

.section-title {
    font-size: 17px;
    line-height: 22px;
    font-weight: 600;
}

.section-subtitle {
    font-size: 13px;
    line-height: 18px;
    color: var(--dash-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.verify-chip,
.log-btn {
    flex-shrink: 0;
    height: 28px;
    border-radius: 14px;
    font-size: 14px;
    font-weight: 500;
    background-color: white;
}

.verify-chip {
    gap: 8px;
    padding: 0 4px 0 12px;
    border: 1px solid #CDD0D5;
    color: var(--dash-muted);
}

.verify-chip.verified {
    background-color: var(--dash-green-soft);
    border-color: var(--dash-green-border);
    color: var(--dash-green-text);
}

.log-btn {
    padding: 0 12px;
    background-color: var(--dash-blue-soft);
    border: 1px solid var(--dash-blue-border);
    color: var(--dash-blue);
}

.chevron {
    flex-shrink: 0;
    width: 12px;
    height: 12px;
    margin-left: 2px;
    fill: none;
    stroke: var(--dash-faint);
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
}

.section-body {
    min-height: 120px;
}
</style>
