<template>
    <div class="workout-section d-flex flex-column">
        <div class="header d-flex flex-row align-items-center position-relative"
             @click="clickSection">
            <span class="name flex-grow-1 text-start">{{ sectionName }}</span>
            <span v-if="time" class="time-text d-flex flex-row align-items-center me-2" title="Time in section">
                <svg width="12" height="12" viewBox="0 0 12 12"><circle cx="6" cy="6" r="4.8" fill="none" stroke="currentColor" stroke-width="1.1"/><path d="M6 3.4V6l1.8 1.1" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/></svg>
                {{ time }}
            </span>
            <button class="menu-button" :class="{ 'open': isMenuShown }" type="button" title="Section menu"
                    @click.stop="isMenuShown = !isMenuShown">
                <svg width="20" height="20" viewBox="0 0 20 20"><circle cx="4" cy="10" r="1.6"/><circle cx="10" cy="10" r="1.6"/><circle cx="16" cy="10" r="1.6"/></svg>
            </button>
            <img v-if="!isOpen" class="caret mx-2"
                    src='/icon/caret-right.png' width="5" height="8"/>
            <img v-if="isOpen" class="caret mx-2"
                    src='/icon/caret-down.png' width="8" height="5"/>
            <!-- Section Menu -->
            <div v-if="isMenuShown" class="context-menu d-flex flex-column" @click.stop>
                <button class="context-item" type="button" @click="onAddExerciseClicked">
                    <img src="/icon/add-button.png" width="16" height="16"/>Add exercise
                </button>
                <button class="context-item" type="button" @click="onReorderClicked">
                    <img src="/icon/reverse.png" width="14" height="14"/>Reorder
                </button>
            </div>
        </div>
        <div v-if="isOpen" class="d-flex flex-column">
            <div v-for="circuit in circuits" :key="circuit.circuit" class="circuit position-relative">
                <ExerciseCard class="exercise-card" v-for="exercise in circuit.exercises" :key="exercise.idWorkoutExercise"
                              :exercise="exercise" :isActive="isActive" :showLoop="showLoops"
                              @selectExercise="selectExercise($event)"/>
                <CircuitLoop v-if="showLoops" :exercises="circuit.exercises" :isActive="isActive" />
            </div>
        </div>
    </div>
</template>

<script>
import { useAppStore } from '@/store/appStore'
import { useWorkoutStore } from '@/store/workoutStore';
import ExerciseCard from './ExerciseCard.vue';
import CircuitLoop from './CircuitLoop.vue';
import { workoutSectionTypes } from '../../../../model/types';
import { clone } from '../../../../../utility';

export default {
    name: 'WorkoutSection',
    components: { ExerciseCard, CircuitLoop },
    props: {
        section: Object,
        isActive: Boolean,
        settings: Object,
        showLoops: Boolean,
        /* Time spent in the section, e.g. "6:12"; hidden when undefined */
        time: String
    },
    setup() {
        return {
            appStore: useAppStore(),
            workoutStore: useWorkoutStore()
        };
    },
    data: function () {
        return {
            workoutSectionTypes: clone(workoutSectionTypes),
            addedExercises: [],
            isMenuShown: false
        }
    },
    mounted: function() {
        document.addEventListener('click', this.closeMenu);
    },
    unmounted: function() {
        document.removeEventListener('click', this.closeMenu);
    },
    computed: {
        /* No settings yet (a section just added) shows it open */
        isOpen() {
            return this.settings ? this.settings.isOpen : true;
        },
        sectionName() {
            let sectionType = this.workoutSectionTypes.find(x => x.id == this.section.idSectionType);
            return sectionType ? sectionType.text : '';
        },
        exercises() {
            let exercises = [];
            this.section.exercises.forEach(x => {
                let exercisesModel = this.workoutStore.getExercise(x.id);
                let exercise = {
                    ...x,
                    ...exercisesModel
                };
                exercises.push(exercise);
            })
            exercises.sort((a, b) => {
                if ((a.circuit ?? 0) !== (b.circuit ?? 0)) return (a.circuit ?? 0) - (b.circuit ?? 0);
                return (a.position ?? 0) - (b.position ?? 0);
            });
            return exercises;
        },
        /* Consecutive exercises with the same circuit number */
        circuits() {
            let circuits = [];
            this.exercises.forEach(exercise => {
                let last = circuits.at(-1);
                if (last && last.circuit == (exercise.circuit ?? 0)) {
                    last.exercises.push(exercise);
                } else {
                    circuits.push({ circuit: exercise.circuit ?? 0, exercises: [exercise] });
                }
            });
            return circuits;
        }
    },
    methods: {
        closeMenu() {
            this.isMenuShown = false;
        },
        onAddExerciseClicked() {
            this.closeMenu();
            this.addExercise();
        },
        onReorderClicked() {
            this.closeMenu();
            this.appStore.selectWorkoutSectionForm(this.section.id);
        },
        selectExercise(id) {
            this.appStore.selectExercise(id);
        },
        addExercise() {
            /* In an active workout, add a new circuit right after the exercise most recently logged in this section.
             * Nothing logged (or not active): no circuit, so it's added to the end */
            let circuit;
            if (this.isActive) {
                let lastLogged;
                this.exercises.forEach(exercise => {
                    this.workoutStore.getSets(exercise.idWorkoutExercise)
                        .filter(set => set.iteration?.completedAt)
                        .forEach(set => {
                            if (!lastLogged || +new Date(set.iteration.completedAt) > +new Date(lastLogged.completedAt)) {
                                lastLogged = { completedAt: set.iteration.completedAt, circuit: exercise.circuit ?? 0 };
                            }
                        });
                });
                if (lastLogged) circuit = lastLogged.circuit + 1;
            }
            this.appStore.onAddExerciseToSection(this.section.id, circuit);
        },
        clickSection() {
            if (this.settings) this.settings.isOpen = !this.settings.isOpen;
        }
    },
}

</script>

<style scoped>
.header {
    min-height: 28px;
    cursor: default;
}

.name {
    padding-left: 12px;
    font-weight: 600;
}

.time-text {
    gap: 4px;
    font-size: 12px;
    line-height: 16px;
    color: #6C757D;
    font-variant-numeric: tabular-nums;
}

.menu-button {
    display: flex;
    padding: 2px;
    border: none;
    border-radius: 4px;
    background-color: transparent;
    fill: #555555;
}

.menu-button:hover,
.menu-button.open {
    background-color: #E9ECEF;
}

.caret {
    visibility: hidden;
}

.header:hover .caret {
    visibility: visible;
}

.context-menu {
    position: absolute;
    top: 100%;
    right: 20px;
    z-index: 10;
    padding: 4px 0;
    background-color: white;
    border: 1px solid #DEE2E6;
    border-radius: 6px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.context-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 16px 6px 12px;
    border: none;
    background-color: transparent;
    font-size: 14px;
    line-height: 20px;
    text-align: start;
    white-space: nowrap;
}

.context-item:hover {
    background-color: #F5F5F5;
}

</style>