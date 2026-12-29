<template>
    <div class="dash-exercise d-flex flex-column">
        <span v-if="workouts.length == 0" class="empty">No workout today</span>

        <!-- A workout that's started but not finished -->
        <div v-if="active" class="banner d-flex flex-row align-items-center">
            <div class="banner-text d-flex flex-column flex-grow-1">
                <span class="banner-title">Workout in progress</span>
                <span class="banner-sub">{{ isViewingToday ? 'Started today' : 'Started this day' }} — finish it to check this off</span>
            </div>
            <button class="finish-btn" type="button" :disabled="isFinishing" @click="finish">Finish</button>
        </div>

        <!-- The workout in progress, or the day's latest -->
        <div v-if="focus" class="stats d-flex flex-row">
            <div class="stat d-flex flex-column">
                <span class="stat-label">Exercises</span>
                <span class="stat-value">{{ focusProgress.exercisesDone }} / {{ focusProgress.exercises }}</span>
            </div>
            <div class="stat d-flex flex-column">
                <span class="stat-label">Sets</span>
                <span class="stat-value">{{ focusProgress.setsDone }} / {{ focusProgress.sets }}</span>
            </div>
            <div class="stat d-flex flex-column">
                <span class="stat-label">Time</span>
                <span class="stat-value">{{ focusTime }}</span>
            </div>
        </div>

        <!-- The day's workouts: each opens in the workout panel -->
        <div v-for="workout in workouts" :key="workout.id" class="workout d-flex flex-row align-items-center"
             title="Open workout" @click="openWorkout(workout)">
            <span class="status" :class="{ verified: isDone(workout) }">
                <svg v-if="isDone(workout)" viewBox="0 0 16 16"><path d="M4.5 8.2l2.3 2.3 4.7-4.8" /></svg>
            </span>
            <span class="workout-name flex-grow-1">{{ workout.name }}</span>
            <span class="workout-status">{{ statusText(workout) }}</span>
        </div>
    </div>
</template>

<script>
import { startOfDay, endOfDay, isToday, toShortTimeString } from '../../../../../utility/timeUtility';

/* The day's workouts: those whose iteration started on the day, by start time */
export function dayWorkouts(workoutStore, date) {
    if (!workoutStore) return [];
    return workoutStore.getWorkoutsInRange(startOfDay(date), endOfDay(date))
        .slice()
        .sort((a, b) => +new Date(a.iteration.startAt) - +new Date(b.iteration.startAt));
}

/* The workout the card is about: the one in progress, else the day's latest */
export function focusWorkout(workouts) {
    return workouts.find(w => !w.iteration.completedAt) || workouts[workouts.length - 1];
}

/* "Push Day · started 6:10 PM" / "· done 7:02 PM", for the collapsed card */
export function exerciseSummary(workouts) {
    let workout = focusWorkout(workouts);
    if (!workout) return 'No workout today';
    let iteration = workout.iteration;
    return iteration.completedAt
        ? `${workout.name} · done ${toShortTimeString(iteration.completedAt)}`
        : `${workout.name} · started ${toShortTimeString(iteration.startAt)}`;
}

/* Opens the workout in the workout panel (or the workout dashboard without one) */
export function openWorkoutPanel(appStore, workout) {
    appStore.setSelectedItemPanel('workout');
    if (workout) appStore.selectWorkout(workout.id);
    else appStore.selectWorkoutView('dashboard');
    appStore.navbar.active = 'itemPanel';
}

const isLogged = set => !!(set.iteration && set.iteration.completedAt);

/* The dashboard's Exercise section (Figma Design Elements "{Event} Exercise"): a banner to finish the workout
 * in progress, its exercises / sets / time, and the day's workouts, each opening in the workout panel */
export default {
    name: 'DashExercise',
    data: function () {
        return {
            appStore: undefined,
            plannerStore: undefined,
            workoutStore: undefined,
            isFinishing: false,
        }
    },
    created: async function() {
        this.appStore = (await import('@/store/appStore')).useAppStore();
        this.plannerStore = (await import('@/store/plannerStore')).usePlannerStore();
        this.workoutStore = (await import('@/store/workoutStore')).useWorkoutStore();
    },
    computed: {
        selectedDate() {
            return this.plannerStore ? startOfDay(this.plannerStore.selectedDate) : startOfDay(new Date());
        },
        isViewingToday() {
            return isToday(this.selectedDate);
        },
        // The planner's clock, which ticks every minute
        now() {
            return (this.plannerStore && this.plannerStore.currentTime) || new Date();
        },
        workouts() {
            return dayWorkouts(this.workoutStore, this.selectedDate);
        },
        active() {
            return this.workouts.find(w => !w.iteration.completedAt);
        },
        focus() {
            return focusWorkout(this.workouts);
        },
        focusProgress() {
            return progress(this.focus);
        },
        // How long it's been going, or how long it took
        focusTime() {
            let iteration = this.focus.iteration;
            let end = iteration.completedAt ? (iteration.endAt || iteration.completedAt) : this.now;
            let minutes = Math.max(0, Math.round((+new Date(end) - +new Date(iteration.startAt)) / 60000));
            if (minutes < 60) return `${minutes} min`;
            return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
        },
    },
    methods: {
        isDone(workout) {
            return !!workout.iteration.completedAt;
        },
        statusText(workout) {
            if (workout.iteration.completedAt) return `Done ${toShortTimeString(workout.iteration.completedAt)}`;
            return 'In progress';
        },
        openWorkout(workout) {
            openWorkoutPanel(this.appStore, workout);
        },
        /* Completes the workout in progress the way the workout panel's Stop → Log does: from its start to its last
         * logged set (now if none is logged), with an event */
        async finish() {
            let workout = this.active;
            if (!workout || this.isFinishing) return;
            let logged = workout.sections.flatMap(s => s.exercises).flatMap(e => e.sets).filter(isLogged);
            let lastLogged = logged.reduce((latest, set) => Math.max(latest, +new Date(set.iteration.completedAt)), 0);
            let endAt = (lastLogged ? new Date(lastLogged) : new Date()).toJSON();
            this.isFinishing = true;
            try {
                await this.workoutStore.completeWorkout(workout.id, workout.iteration.startAt, endAt, true);
            } finally {
                this.isFinishing = false;
            }
        },
    },
}

/* { exercises, exercisesDone, sets, setsDone }: an exercise is done when all its sets are logged */
function progress(workout) {
    let exercises = workout ? (workout.sections || []).flatMap(s => s.exercises || []) : [];
    let sets = exercises.flatMap(e => e.sets || []);
    return {
        exercises: exercises.length,
        exercisesDone: exercises.filter(e => (e.sets || []).length > 0 && e.sets.every(isLogged)).length,
        sets: sets.length,
        setsDone: sets.filter(isLogged).length,
    };
}
</script>

<style scoped>
.dash-exercise {
    gap: 12px;
    padding-top: 12px;
}

.empty {
    font-size: 13px;
    color: var(--dash-muted);
}

.banner {
    gap: 12px;
    padding: 10px 12px 10px 14px;
    border-radius: 12px;
    border: 1px solid #F3D58A;
    background-color: #FFF6E0;
}

.banner-title {
    font-size: 15px;
    font-weight: 600;
    color: #8A5A00;
}

.banner-sub {
    font-size: 12px;
    color: #8A5A00;
}

.finish-btn {
    flex-shrink: 0;
    padding: 6px 14px;
    border: none;
    border-radius: 14px;
    background-color: #2EA816;
    font-size: 14px;
    font-weight: 600;
    color: white;
}

.finish-btn:disabled {
    opacity: 0.6;
}

.stats {
    gap: 8px;
}

.stat {
    flex: 1 1 0;
    min-width: 0;
    gap: 2px;
    padding: 9px 10px;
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
}

.workout {
    gap: 12px;
    min-height: 28px;
    cursor: pointer;
}

.workout-name {
    min-width: 0;
    font-size: 15px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.workout-status {
    flex-shrink: 0;
    font-size: 13px;
    color: var(--dash-muted);
}

/* Status circle (same as DashboardV3's) */
.status {
    display: inline-flex;
    flex-shrink: 0;
    width: 20px;
    height: 20px;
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
</style>
