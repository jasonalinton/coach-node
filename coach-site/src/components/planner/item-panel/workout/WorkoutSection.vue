<template>
    <div class="workout-section d-flex flex-column">
        <div class="header d-flex flex-row"
             @click="clickSection">
            <span class="name">{{ sectionName }}</span>
            <img class="icon-button" src="/icon/reverse.png" :width="18" :height="18" title="Reorder"
                @click.stop="appStore.selectWorkoutSectionForm(section.id)" />
            <img class="icon-button" src="/icon/add-button.png" :width="20" :height="20" 
                @click="addExercise" />
            <img v-if="!settings.isOpen" class="caret mt-auto mb-auto me-2" 
                    src='/icon/caret-right.png' width="5" height="8"/>
            <img v-if="settings.isOpen" class="caret mt-auto mb-auto me-2" 
                    src='/icon/caret-down.png' width="8" height="5"/>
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
            addedExercises: []
        }
    },
    created: function() {
        this.appStore = useAppStore();
        this.workoutStore = useWorkoutStore();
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
        }
    },
    methods: {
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
.name {
    padding-left: 12px;
}

.caret {
    visibility: hidden;
}

.header:hover .caret {
    visibility: visible;
}

</style>