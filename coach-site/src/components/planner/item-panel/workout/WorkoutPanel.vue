<template>
    <div class="row g-0 h-100">
        <div class="workout-panel col h-100 d-flex flex-column flex-grow-1 overflow-hidden">
            <!-- Header -->
            <WorkoutPanelHeader v-show="showHead" />
            <WorkoutDashboard v-if="selectedView == 'dashboard' && designVariants.workoutDashboard == 'WorkoutDashboard'"/>
            <WorkoutDashboardLite v-if="selectedView == 'dashboard' && designVariants.workoutDashboard == 'WorkoutDashboardLite'"/>
            <WorkoutPanelDashboard v-if="selectedView == 'dashboard' && designVariants.workoutDashboard == 'WorkoutPanelDashboard'"/>
            <WorkoutList v-if="selectedView == 'workoutList'"
                         @setPanelHeader="setPanelHeader"/>
            <NewWorkoutForm v-if="selectedView == 'workoutForm'"/>
            <ActiveWorkout v-if="selectedView == 'workoutActive' && designVariants.workoutActive == 'ActiveWorkout'"/>
            <WorkoutActive v-if="selectedView == 'workoutActive' && designVariants.workoutActive == 'WorkoutActive'"/>
            <WorkoutExercise v-if="selectedView == 'workoutExercise' && designVariants.workoutExercise == 'WorkoutExercise'" />
            <WorkoutExercise2 v-if="selectedView == 'workoutExercise' && designVariants.workoutExercise == 'WorkoutExercise2'" />
            <WorkoutExercise3 v-if="selectedView == 'workoutExercise' && designVariants.workoutExercise == 'WorkoutExercise3'" />
            <ExerciseList v-if="selectedView == 'exerciseList' && designVariants.exerciseList == 'ExerciseList'" />
            <ExerciseList2 v-if="selectedView == 'exerciseList' && designVariants.exerciseList == 'ExerciseList2'" />
            <ExerciseForm v-if="selectedView == 'exerciseForm'" :id="appStore.itemPanel.workout.exerciseFormID" @back="back" />
            <ExerciseHistory v-if="selectedView == 'exerciseHistory'" />
            <WorkoutSectionForm v-if="selectedView == 'workoutSectionForm'" />
            <FitnessGoals v-if="selectedView == 'fitnessGoals'" />
            <AilmentPanel v-if="selectedView == 'ailment'" />
        </div>
    </div>
</template>

<script>
import { useAppStore } from '@/store/appStore'
import { useWorkoutStore } from '@/store/workoutStore';
import WorkoutPanelHeader from './WorkoutPanelHeader.vue';
import WorkoutList from './WorkoutList.vue';
import WorkoutDashboard from './WorkoutDashboard.vue';
import WorkoutPanelDashboard from './WorkoutPanelDashboard.vue';
import WorkoutDashboardLite from './WorkoutDashboardLite.vue';
import NewWorkoutForm from './NewWorkoutForm.vue';
import WorkoutActive from './WorkoutActive.vue';
import ActiveWorkout from './ActiveWorkout.vue';
import ExerciseList from './ExerciseList.vue';
import ExerciseList2 from './ExerciseList2.vue';
import ExerciseForm from './ExerciseForm.vue';
import WorkoutExercise from './WorkoutExercise.vue';
import WorkoutExercise2 from './WorkoutExercise2.vue';
import WorkoutExercise3 from './WorkoutExercise3.vue';
import ExerciseHistory from './ExerciseHistory.vue';
import FitnessGoals from './FitnessGoals.vue';
import WorkoutSectionForm from './WorkoutSectionForm.vue';
import AilmentPanel from '../ailment/AilmentPanel.vue';


export default {
    name: 'WorkoutPanel',
    components: { WorkoutPanelHeader, WorkoutList, NewWorkoutForm, WorkoutActive, ActiveWorkout,
        WorkoutDashboard, WorkoutPanelDashboard, WorkoutDashboardLite, ExerciseList, ExerciseList2, ExerciseForm, WorkoutExercise, WorkoutExercise2, WorkoutExercise3, ExerciseHistory, FitnessGoals, WorkoutSectionForm, AilmentPanel },
    props: {
        selectedDate: Date,
        showHead: {
            type: Boolean,
            default: true
        }
    },
    setup() {
        return {
            appStore: useAppStore(),
            workoutStore: useWorkoutStore()
        };
    },
    data: function () {
        return {
            lastPanel: "",
            panelQueue: [ ],
            workoutView: {
                workout: undefined
            },
            exerciseForm: {
                id: undefined
            }
        }
    },
    created: function() {
        this.workoutStore.initialize();
    },
    computed: {
        selectedView() {
            return this.appStore.itemPanel.workout.selectedView;
        },
        designVariants() {
            return this.appStore.itemPanel.workout.designVariants;
        }
    },
    methods: {
        setPanelHeader,
        selectWorkout,
        back
    }
}

function setPanelHeader(props) {
    this.appStore.setWorkoutPanelTitle(props.text);
}

function selectWorkout(workoutID) {
    // this.back();
    this.workoutStore.selectWorkout(workoutID);
}

function back() {
    this.appStore.onBackWorkoutPanel();
}
</script>

<style scoped>

</style>