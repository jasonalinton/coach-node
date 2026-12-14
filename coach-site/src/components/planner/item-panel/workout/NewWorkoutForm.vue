<template>
    <div class="new-workout d-flex flex-column flex-grow-1 overflow-scroll">
        <div class="label d-flex flex-row align-items-center mb-3">
            <img class="icon-button me-1"
                 src='/icon/previous.png' width="24" height="24"
                 @click.prevent="back"/>
            <span>New Workout</span>
        </div>
        <form class="d-flex flex-column" @submit.prevent="create">
            <!-- Name -->
            <input class="textbox mb-2" type="text" ref="name" placeholder="Workout Name"
                   v-model.trim="name" spellcheck="true"/>
            <!-- Type -->
            <div class="field d-flex flex-row align-items-center mb-2">
                <label class="me-2" for="new-workout-type">Type</label>
                <select id="new-workout-type" class="form-select form-select-sm" v-model="idType">
                    <option :value="null">None</option>
                    <option v-for="workoutType in workoutTypes" :key="workoutType.id" :value="workoutType.id">{{ workoutType.text }}</option>
                </select>
            </div>
            <!-- First section: exercises are added to a section -->
            <div class="field d-flex flex-row align-items-center mb-2">
                <label class="me-2" for="new-workout-section">Section</label>
                <select id="new-workout-section" class="form-select form-select-sm" v-model="idSectionType">
                    <option v-for="sectionType in workoutSectionTypes" :key="sectionType.id" :value="sectionType.id">{{ sectionType.text }}</option>
                </select>
            </div>
            <!-- Is Template -->
            <div class="d-flex flex-row justify-items-start mb-3">
                <input type="checkbox" id="new-workout-is-template" v-model="isTemplate" />
                <label class="ms-1" for="new-workout-is-template">Is Template</label>
            </div>
            <span v-if="error" class="error text-start mb-2">{{ error }}</span>
            <button type="submit" class="btn btn-primary" :disabled="!name || isSaving">
                {{ isSaving ? 'Creating…' : 'Create & add exercises' }}
            </button>
        </form>
    </div>
</template>

<script>
import { useAppStore } from '@/store/appStore';
import { useWorkoutStore } from '@/store/workoutStore';
import { workoutTypes, workoutSectionTypes } from '../../../../model/types.js';

/* Creates an empty workout with one section, then opens it with the exercise picker on that section */
export default {
    name: 'NewWorkoutForm',
    setup() {
        return {
            appStore: useAppStore(),
            workoutStore: useWorkoutStore()
        };
    },
    data: function () {
        return {
            workoutTypes,
            workoutSectionTypes,
            name: "",
            idType: null,
            idSectionType: workoutSectionTypes[0].id,
            isTemplate: true,
            isSaving: false,
            error: undefined
        };
    },
    mounted() {
        this.$refs.name?.focus();
    },
    methods: {
        async create() {
            if (!this.name || this.isSaving) return;
            this.isSaving = true;
            this.error = undefined;
            try {
                let workout = await this.workoutStore.createWorkout({
                    name: this.name,
                    idType: this.idType,
                    isTemplate: this.isTemplate,
                    exercises: []
                });
                if (!workout) throw new Error("The workout wasn't created");

                let idSection = await this.workoutStore.addWorkoutSection(workout.id, this.idSectionType);

                /* Swap this form for the workout, so back from the workout skips the form */
                this.appStore.itemPanel.workout.selectedWorkoutID = workout.id;
                this.appStore.replaceWorkoutView("workoutActive");
                if (idSection) this.appStore.onAddExerciseToSection(idSection);
            } catch (ex) {
                this.error = ex?.message || "Couldn't create the workout";
            } finally {
                this.isSaving = false;
            }
        },
        back() {
            this.appStore.onBackWorkoutPanel();
        }
    }
}
</script>

<style scoped>
.new-workout {
    padding: 12px;
}

.label {
    font-size: 14px;
}

.field label {
    font-size: 14px;
    min-width: 56px;
    text-align: start;
}

.error {
    color: #C0392B;
    font-size: 13px;
}
</style>
