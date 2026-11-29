<template>
    <svg class="circuit-loop" :width="WIDTH" :height="height" :viewBox="`0 0 ${WIDTH} ${height}`">
        <!-- Loop (2+ exercises) or a short stem (1 exercise) -->
        <path class="line" :d="linePath" />
        <!-- Trail from the last current exercise to the new one -->
        <template v-if="trail">
            <path :key="`trail-${trail.key}`" class="trail" pathLength="1" :d="trail.d" />
            <path v-if="trail.isAround" :key="`head-${trail.key}`" class="trail-head" :d="arrowPath" />
        </template>
        <!-- Pulse where a set was just logged -->
        <circle v-if="pulse" :key="`pulse-${pulse.key}`" class="pulse" :cx="X1" :cy="pulse.y" r="7" />
        <!-- One dot per exercise -->
        <circle v-for="(exercise, index) in exercises" :key="exercise.idWorkoutExercise"
                class="dot" :class="dotState(exercise)" :cx="X1" :cy="center(index)" r="3.5" />
    </svg>
</template>

<script>
import { useAppStore } from '@/store/appStore';
import { useWorkoutStore } from '@/store/workoutStore';

/* Every ExerciseCard is a fixed 60px row (40px thumbnail, nowrap text) */
const ROW = 60;
const RADIUS = 6;

export default {
    name: 'CircuitLoop',
    props: {
        /* One circuit's exercises, in order */
        exercises: Array,
        isActive: Boolean
    },
    data: function () {
        return {
            /* Created here, not in created(): the completedCounts watcher reads the store before created() runs */
            appStore: useAppStore(),
            workoutStore: useWorkoutStore(),
            WIDTH: 20,
            X1: 4,
            X2: 16,
            trail: undefined,
            pulse: undefined,
            animationKey: 0
        }
    },
    computed: {
        height() {
            return this.exercises.length * ROW;
        },
        top() {
            return this.center(0) - 18;
        },
        bottom() {
            return this.center(this.exercises.length - 1) + 18;
        },
        arrowTip() {
            return this.top + RADIUS + 3;
        },
        /* Down the left through the dots, round the bottom, up the right, over the top, into an arrowhead */
        linePath() {
            if (this.exercises.length < 2) {
                return `M ${this.X1} ${this.center(0) - 10} V ${this.center(0) + 10}`;
            }
            return `M ${this.X1} ${this.top + RADIUS + 6} ` + this.aroundPath(this.top + RADIUS + 6) + ` ${this.arrowPath}`;
        },
        arrowPath() {
            const k = 2.6;
            return `M ${this.X1 - k} ${this.arrowTip - k} L ${this.X1} ${this.arrowTip} L ${this.X1 + k} ${this.arrowTip - k}`;
        },
        activeExerciseID() {
            return this.appStore?.itemPanel.workout.activeExerciseID;
        },
        completedCounts() {
            let counts = {};
            this.exercises.forEach(exercise => {
                counts[exercise.idWorkoutExercise] = this.workoutStore.getSets(exercise.idWorkoutExercise)
                    .filter(set => set.iteration?.completedAt).length;
            });
            return counts;
        }
    },
    methods: {
        center(index) {
            return ROW / 2 + index * ROW;
        },
        /* From the left line at y, round the bottom, up the right, over the top, down to the arrow tip */
        aroundPath() {
            const r = RADIUS;
            return `V ${this.bottom - r} A ${r} ${r} 0 0 0 ${this.X2} ${this.bottom - r} V ${this.top + r} `
                + `A ${r} ${r} 0 0 0 ${this.X1} ${this.top + r} V ${this.arrowTip}`;
        },
        dotState(exercise) {
            if (!this.isActive) return '';
            if (exercise.idWorkoutExercise == this.activeExerciseID) return 'current';
            const sets = this.workoutStore.getSets(exercise.idWorkoutExercise);
            return (sets.length && this.completedCounts[exercise.idWorkoutExercise] == sets.length) ? 'complete' : '';
        },
        indexOf(idWorkoutExercise) {
            return this.exercises.findIndex(x => x.idWorkoutExercise == idWorkoutExercise);
        },
        clearAnimation(key) {
            setTimeout(() => {
                if (this.trail?.key == key) this.trail = undefined;
                if (this.pulse?.key == key) this.pulse = undefined;
            }, 1200);
        }
    },
    watch: {
        /* A set was logged here: pulse its dot */
        completedCounts(counts, previous) {
            if (!this.isActive || !previous) return;
            const logged = Object.keys(counts).find(id => counts[id] > (previous[id] ?? 0));
            if (logged === undefined) return;
            const key = ++this.animationKey;
            this.pulse = { key, y: this.center(this.indexOf(logged)) };
            this.clearAnimation(key);
        },
        /* The quick log moved within this circuit: run a trail to the new exercise, round the loop when going back up */
        activeExerciseID(id, previousID) {
            const from = this.indexOf(previousID), to = this.indexOf(id);
            if (!this.isActive || from == -1 || to == -1 || from == to) return;
            const key = ++this.animationKey;
            const isAround = to < from;
            const d = isAround
                ? `M ${this.X1} ${this.center(from)} ${this.aroundPath()} V ${this.center(to)}`
                : `M ${this.X1} ${this.center(from)} V ${this.center(to)}`;
            this.trail = { key, d, isAround };
            this.clearAnimation(key);
        }
    }
}
</script>

<style scoped>
.circuit-loop {
    position: absolute;
    top: 0;
    /* Centered in the gap between the thumbnail (12 + 40px) and the text (88px) */
    left: 59px;
    overflow: visible;
    pointer-events: none;
}

.line {
    fill: none;
    stroke: #BFC5CC;
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
}

.dot {
    fill: white;
    stroke: #ADB5BD;
    stroke-width: 1.5;
    transition: fill .2s ease-out, stroke .2s ease-out;
}

.dot.complete {
    fill: #ADB5BD;
}

.dot.current {
    fill: var(--pill-border-hover);
    stroke: var(--pill-border-hover);
}

.trail {
    fill: none;
    stroke: var(--pill-border-hover);
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
    animation: trail-draw .5s ease-in-out forwards, fade-out .3s ease-out .65s forwards;
}

.trail-head {
    fill: none;
    stroke: var(--pill-border-hover);
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
    opacity: 0;
    transform-box: fill-box;
    transform-origin: center;
    animation: head-pop .25s ease-out .45s forwards, fade-out .3s ease-out .65s forwards;
}

.pulse {
    fill: none;
    stroke: var(--pill-border-hover);
    stroke-width: 2;
    transform-box: fill-box;
    transform-origin: center;
    animation: pulse .5s ease-out forwards;
}

@keyframes trail-draw {
    to { stroke-dashoffset: 0; }
}

@keyframes head-pop {
    from { opacity: 0; transform: scale(.5); }
    60% { opacity: 1; transform: scale(1.35); }
    to { opacity: 1; transform: scale(1); }
}

@keyframes fade-out {
    to { opacity: 0; }
}

@keyframes pulse {
    from { opacity: 1; transform: scale(.6); }
    to { opacity: 0; transform: scale(2.2); }
}

@media (prefers-reduced-motion: reduce) {
    .trail, .trail-head, .pulse {
        display: none;
    }
}
</style>
