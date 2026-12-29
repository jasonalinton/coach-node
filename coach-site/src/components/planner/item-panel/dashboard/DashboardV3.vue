<template>
    <div class="dashboard-v3 d-flex flex-column">
        <!-- The Sleep section's Import button opens this -->
        <input ref="sleepFile" type="file" accept=".csv,text/csv" class="d-none" @change="importSleep">
        <!-- The gear opens the Verification settings in place of the dashboard -->
        <DashVerificationSettings v-if="showSettings" @close="showSettings = false" />
        <template v-else>
        <!-- Title row -->
        <div class="title-row d-flex flex-row justify-content-between align-items-end">
            <div class="titles d-flex flex-column">
                <span class="date">{{ dateLabel }}</span>
                <span class="title">Dashboard</span>
            </div>
            <div class="d-flex flex-row align-items-center" style="gap: 8px;">
                <!-- The day: sections verified, then Close day once they all are -->
                <button class="day-score d-flex flex-row align-items-center" type="button"
                        :class="{ closable: canCloseDay, closed: isDayClosed }" @click="onDayScore">
                    <span class="status" :class="{ verified: isDayClosed || (requiredSections.length > 0 && verifiedCount > 0) }">
                        <svg v-if="isDayClosed || (requiredSections.length > 0 && verifiedCount > 0)" viewBox="0 0 16 16"><path d="M4.5 8.2l2.3 2.3 4.7-4.8" /></svg>
                    </span>
                    <span class="score-text">{{ dayScoreText }}</span>
                </button>
                <button class="settings-btn" type="button" aria-label="Verification settings" @click="showSettings = true">
                    <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" /></svg>
                </button>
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
                <!-- Marks a closed day -->
                <span class="day-dot" :class="{ hidden: !day.isClosed }"></span>
            </div>
        </div>

        <!-- Today's log -->
        <div class="daily-log card-surface d-flex flex-column">
            <div class="d-flex flex-row justify-content-between align-items-baseline">
                <span class="log-title">Today's log</span>
                <span class="log-count">{{ requiredSections.length ? `${verifiedCount} of ${requiredSections.length} sections verified` : 'No sections required' }}</span>
            </div>
            <div class="segments d-flex flex-row">
                <div v-for="section in visibleSections" :key="section.key" class="segment d-flex flex-column"
                     :class="{ optional: !isRequired(section) }" :title="isRequired(section) ? '' : 'Not required today'">
                    <span class="bar" :class="{ verified: isSectionVerified(section) }"></span>
                    <span class="segment-label" :class="{ verified: isSectionVerified(section) }">{{ section.short }}</span>
                </div>
            </div>
        </div>

        <!-- Section cards -->
        <div v-for="section in visibleSections" :key="section.key"
             class="section card-surface d-flex flex-column"
             :class="{ verified: isSectionVerified(section), expanded: expanded[section.key] }">
            <div class="section-head d-flex flex-row align-items-center" @click="toggleExpanded(section)">
                <div class="names d-flex flex-column flex-grow-1">
                    <span class="section-title">{{ section.title }}</span>
                    <span class="section-subtitle">{{ subtitle(section) }}</span>
                </div>
                <button v-if="expanded[section.key] && section.key == 'sleep'" class="log-btn" type="button"
                        :disabled="sleepImport.state == 'busy'" :title="sleepImport.message"
                        @click.stop="$refs.sleepFile.click()">{{ importText }}</button>
                <button v-if="expanded[section.key] && section.action" class="log-btn" type="button"
                        @click.stop="onAction(section)">{{ section.action }}</button>
                <button v-if="section.idCategory" class="verify-chip d-flex flex-row align-items-center" type="button"
                        :class="{ verified: isSectionVerified(section) }"
                        :disabled="!isSectionVerified(section) && !canVerify(section)"
                        :title="!isSectionVerified(section) && !canVerify(section) ? 'Verify each meal first' : undefined"
                        @click.stop="toggleVerified(section)">
                    <span>{{ isSectionVerified(section) ? 'Verified' : 'Verify' }}</span>
                    <span class="status" :class="{ verified: isSectionVerified(section) }">
                        <svg v-if="isSectionVerified(section)" viewBox="0 0 16 16"><path d="M4.5 8.2l2.3 2.3 4.7-4.8" /></svg>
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
        </template>
        <!-- Log forms, as sheets over the dashboard -->
        <DashSleepForm v-if="form == 'sleep'" :date="selectedDate" @close="form = undefined" />
        <DashInventoryForm v-if="form == 'inventory'" :date="selectedDate" @close="form = undefined" />
        <!-- Nutrition's + Log: the plate sheet, on the meal that fits the time -->
        <PlateSheet v-if="form == 'nutrition'" :date="selectedDate" @close="form = undefined" />
    </div>
</template>

<script>
import DashRoutines from './DashRoutines.vue';
import DashNutrition, { dayMeals, mealsVerified } from './DashNutrition.vue';
import DashInventory, { inventorySummary } from './DashInventory.vue';
import DashSleep from './DashSleep.vue';
import DashVerificationSettings from './DashVerificationSettings.vue';
import DashSleepForm from './DashSleepForm.vue';
import DashInventoryForm from './DashInventoryForm.vue';
import PlateSheet from '../nutrition/plate/PlateSheet.vue';
import { SECTION_CATEGORY, CARD_KEY } from './dashVerification';
import { VERIFICATION_CATEGORY } from '../../../../model/constants';
import DashBriefing, { briefingSummary } from './DashBriefing.vue';
import { sleepSummary } from './dashSleep';
import DashExercise, { dayWorkouts, focusWorkout, exerciseSummary, openWorkoutPanel } from './DashExercise.vue';
import { getDayBlocks, getDayRoutines, fetchDayBlocks } from '../dynamic-planner/dayBlocks';
import { isTaskComplete } from '../dynamic-planner/taskCompletion';
import { startOfDay, endOfDay, sunday, isSameDate } from '../../../../../utility/timeUtility';

/* Dashboard v3 (Figma: Design Elements board, "Dashboard v3 (collapsed)").
   The date, week and sections use real data (the planner's selected date). Verification is saved per day
   (plannerStore): a section's Verify chip, and Close day once every section the settings require is verified */
export default {
    name: 'DashboardV3',
    components: { DashRoutines, DashNutrition, DashInventory, DashExercise, DashSleep, DashBriefing, DashVerificationSettings, DashSleepForm, DashInventoryForm, PlateSheet },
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
            showSettings: false,
            // The open log form: sleep, inventory or nutrition (the plate sheet)
            form: undefined,
            // idCategory: the section's verification category. Goals isn't verified; Dopamine only shows when required
            sections: [
                { key: 'sleep', title: 'Sleep', short: 'Sleep', subtitle: '', action: '+ Log' },
                { key: 'routines', title: 'Routines', short: 'Routine' },
                { key: 'briefing', title: 'Briefing', short: 'Brief', subtitle: '' },
                { key: 'inventory', title: 'Inventory Log', short: 'Inv.', action: '+ Log' },
                { key: 'nutrition', title: 'Nutrition', short: 'Food', action: '+ Log' },
                { key: 'exercise', title: 'Exercise', short: 'Gym', action: 'Open' },
                { key: 'dopamine', title: 'Dopamine', short: 'Dopa.', subtitle: '', onlyWhenRequired: true },
                { key: 'goals', title: 'Goals', short: 'Goals', subtitle: '2 of 3 on target', action: '+ Log' },
            ].map(section => ({ ...section, idCategory: SECTION_CATEGORY[section.key] })),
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
        this.plannerStore.loadVerificationRequirements();
        this.fetchVerifications();
        fetchDayBlocks(this.stores, this.selectedDate);
        this.fetchWorkouts();
        this.fetchSleep();
    },
    computed: {
        // The Sleep section's Import button: how the last upload went, for a few seconds
        importText() {
            let { state } = this.sleepImport;
            if (state == 'busy') return 'Importing…';
            if (state == 'done') return 'Imported';
            if (state == 'error') return 'Import failed';
            return 'Import';
        },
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
                    isClosed: this.plannerStore ? this.plannerStore.isVerified(date, VERIFICATION_CATEGORY.DAY) : false,
                };
            });
        },
        // The day's routines, as the dynamic planner has them, one per routine
        dayRoutines() {
            let { blocks } = getDayBlocks(this.stores, this.selectedDate);
            return getDayRoutines(blocks, task => isTaskComplete(this.iterationStore, task, this.selectedDate));
        },
        // The requirement rows in force on the selected day
        dayRequirements() {
            return this.plannerStore ? this.plannerStore.verificationRequirementsOn(this.selectedDate) : [];
        },
        // Sections the settings require to close the day, and that are due: Routines needs a scheduled routine
        // (one a replan took off the day isn't), Exercise a workout on the day
        requiredSections() {
            return this.sections.filter(section => this.isRequired(section));
        },
        visibleSections() {
            return this.sections.filter(section => !section.onlyWhenRequired || this.isRequired(section));
        },
        verifiedCount() {
            return this.requiredSections.filter(section => this.isSectionVerified(section)).length;
        },
        isDayClosed() {
            return this.plannerStore ? this.plannerStore.isVerified(this.selectedDate, VERIFICATION_CATEGORY.DAY) : false;
        },
        canCloseDay() {
            return !this.isDayClosed && this.requiredSections.length > 0 && this.verifiedCount == this.requiredSections.length;
        },
        dayScoreText() {
            if (this.isDayClosed) return 'Day closed';
            if (this.requiredSections.length == 0) return 'Set up verification';
            if (this.canCloseDay) return 'Close day';
            return `${this.verifiedCount} / ${this.requiredSections.length} verified`;
        },
    },
    methods: {
        isRequired(section) {
            if (!section.idCategory) return false;
            let required = this.dayRequirements.some(r => r.idCategory == section.idCategory && (r.itemKey || '') == CARD_KEY);
            if (!required) return false;
            if (section.key == 'routines') return this.dayRoutines.length > 0;
            if (section.key == 'exercise') return this.workoutStore ? dayWorkouts(this.workoutStore, this.selectedDate).length > 0 : false;
            return true;
        },
        // A section's items have to be verified before it can be. So far only Nutrition has items: its meal tiles
        canVerify(section) {
            if (section.key == 'nutrition') {
                return mealsVerified({ physicalStore: this.physicalStore, plannerStore: this.plannerStore }, this.selectedDate);
            }
            return true;
        },
        isSectionVerified(section) {
            if (!section.idCategory || !this.plannerStore) return false;
            return this.plannerStore.isVerified(this.selectedDate, section.idCategory, CARD_KEY);
        },
        // Un-verifying a section of a closed day reopens the day
        async toggleVerified(section) {
            let isVerified = !this.isSectionVerified(section);
            if (!isVerified && this.isDayClosed) this.plannerStore.setVerified(this.selectedDate, VERIFICATION_CATEGORY.DAY, CARD_KEY, false);
            this.plannerStore.setVerified(this.selectedDate, section.idCategory, CARD_KEY, isVerified);
        },
        // The day pill: opens the settings when nothing is required, closes the day once everything is verified,
        // and reopens a closed day
        onDayScore() {
            if (!this.plannerStore) return;
            if (this.isDayClosed) this.plannerStore.setVerified(this.selectedDate, VERIFICATION_CATEGORY.DAY, CARD_KEY, false);
            else if (this.requiredSections.length == 0) this.showSettings = true;
            else if (this.canCloseDay) this.plannerStore.setVerified(this.selectedDate, VERIFICATION_CATEGORY.DAY, CARD_KEY, true);
        },
        // The selected date's week, for the sections' chips and the week strip's closed-day dots
        fetchVerifications() {
            if (!this.plannerStore) return;
            let first = sunday(this.selectedDate);
            let last = new Date(first.getFullYear(), first.getMonth(), first.getDate() + 6);
            this.plannerStore.ensureVerifications(first, last);
        },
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
        // The header button of an expanded section: Sleep, Inventory Log and Nutrition open their log form, Exercise the workout
        onAction(section) {
            if (section.key == 'sleep' || section.key == 'inventory' || section.key == 'nutrition') {
                this.form = section.key;
                return;
            }
            if (section.key == 'exercise' && this.appStore) {
                openWorkoutPanel(this.appStore, focusWorkout(dayWorkouts(this.workoutStore, this.selectedDate)));
            }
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
            this.fetchVerifications();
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

.day-score {
    font: inherit;
    color: inherit;
}

/* Every required section is verified: the pill is the Close day button */
.day-score.closable {
    border-color: var(--dash-green-dark);
    background-color: var(--dash-green);
    font-weight: 600;
}

.day-score.closed {
    border-color: var(--dash-green-dark);
}

.settings-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    margin-bottom: 2px;
    padding: 0;
    border: none;
    border-radius: 16px;
    background-color: #EEF0F2;
}

.settings-btn svg {
    width: 18px;
    height: 18px;
    fill: none;
    stroke: var(--dash-muted);
    stroke-width: 1.8;
    stroke-linecap: round;
}

/* A section the settings don't require today */
.segment.optional {
    opacity: 0.45;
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

.verify-chip:disabled {
    opacity: 0.5;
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
