<template>
    <div class="workout-section d-flex flex-column">
        <div class="header d-flex flex-row align-items-center position-relative"
             @click="clickSection">
            <span class="name flex-grow-1 text-start">{{ sectionName }}</span>
            <span class="progress-text me-2">{{ progress }}</span>
            <button class="menu-button" :class="{ 'open': isMenuShown }" type="button" title="Section menu"
                    @click.stop="isMenuShown = !isMenuShown">
                <svg width="20" height="20" viewBox="0 0 20 20"><circle cx="4" cy="10" r="1.6"/><circle cx="10" cy="10" r="1.6"/><circle cx="16" cy="10" r="1.6"/></svg>
            </button>
            <img v-if="!settings.isOpen" class="caret mx-2"
                    src='/icon/caret-right.png' width="5" height="8"/>
            <img v-if="settings.isOpen" class="caret mx-2"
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
        <div v-if="settings.isOpen" class="d-felx flex-column">
            <ExerciseCard class="exercise-card" v-for="exercise in exercises"
                          :exercise="exercise" :isActive="isActive"
                          @selectExercise="selectExercise($event)"/>
            <!-- <div class="exercise-card" v-for="exercise in exercises">
                {{ exercise.name }}
            </div> -->
        </div>
    </div>
</template>

<script>
import { useAppStore } from '@/store/appStore'
import { useWorkoutStore } from '@/store/workoutStore';
import ExerciseCard from './ExerciseCard.vue';
import { workoutSectionTypes } from '../../../../model/types';
import { clone } from '../../../../../utility';

export default {
    name: 'WorkoutSection',
    components: { ExerciseCard },
    props: {
        section: Object,
        isActive: Boolean,
        settings: Object
    },
    data: function () {
        return {
            appStore: undefined,
            workoutStore: null,
            workoutSectionTypes: clone(workoutSectionTypes),
            addedExercises: [],
            isMenuShown: false
        }
    },
    created: function() {
        this.appStore = useAppStore();
        this.workoutStore = useWorkoutStore();
    },
    mounted: function() {
        document.addEventListener('click', this.closeMenu);
    },
    unmounted: function() {
        document.removeEventListener('click', this.closeMenu);
    },
    computed: {
        sectionName() {
            let sectionType = this.workoutSectionTypes.find(x => x.id == this.section.idSectionType);
            return sectionType ? sectionType.text : '';
        },
        exercises() {
            let exercises = [];
            if (this.workoutStore) {
                this.section.exercises.forEach(x => {
                    let exercisesModel = this.workoutStore.getExercise(x.id);
                    let exercise = {
                        ...x,
                        ...exercisesModel
                    };
                    exercises.push(exercise);
                })
            }
            exercises.sort((a, b) => {
                if ((a.circuit ?? 0) !== (b.circuit ?? 0)) return (a.circuit ?? 0) - (b.circuit ?? 0);
                return (a.position ?? 0) - (b.position ?? 0);
            });
            return exercises;
        },
        progress() {
            let sets = (this.workoutStore) ? this.exercises.flatMap(x => this.workoutStore.getSets(x.idWorkoutExercise)) : [];
            let completedCount = sets.filter(set => set.iteration?.completedAt).length;
            return `${completedCount}/${sets.length} sets`;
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
            this.settings.isOpen = !this.settings.isOpen;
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

.progress-text {
    font-size: 12px;
    line-height: 16px;
    color: #6C757D;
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