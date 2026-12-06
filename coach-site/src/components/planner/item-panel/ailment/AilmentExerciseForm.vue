<template>
    <div class="ailment-exercise-form d-flex flex-column">
        <ExercisePicker label="Exercise" v-model="exercise.idExercise"/>
        <div class="d-flex gap-2">
            <div class="d-flex flex-column flex-grow-1">
                <span class="label">Prescription</span>
                <input class="textbox" v-model="exercise.prescription" placeholder="e.g. 3 × 45s"/>
            </div>
            <div class="d-flex flex-column flex-grow-1">
                <span class="label">How often</span>
                <input class="textbox" v-model="exercise.frequency" list="ailment-exercise-frequencies" placeholder="e.g. Daily"/>
                <datalist id="ailment-exercise-frequencies">
                    <option v-for="f in frequencies" :key="f" :value="f"></option>
                </datalist>
            </div>
        </div>
        <div class="d-flex gap-2">
            <div class="d-flex flex-column flex-grow-1">
                <span class="label">Started</span>
                <input class="textbox" type="date" v-model="exercise.startedAt"/>
            </div>
            <div class="d-flex flex-column flex-grow-1">
                <span class="label">Stopped (PT took you off it)</span>
                <input class="textbox" type="date" v-model="exercise.stoppedAt"/>
            </div>
        </div>
        <div class="d-flex justify-content-end gap-1">
            <button v-if="exercise.id" type="button" class="form-btn danger me-auto" :disabled="isSaving" @click="remove">Delete</button>
            <button v-if="exercise.id && !exercise.stoppedAt" type="button" class="form-btn outline" :disabled="isSaving" @click="stopToday">Stop today</button>
            <button type="button" class="form-btn outline" @click="$emit('cancel')">Cancel</button>
            <button type="button" class="form-btn primary" :disabled="!canSave" @click="save">{{ exercise.id ? 'Save' : 'Add' }}</button>
        </div>
    </div>
</template>

<script>
import { useAilmentStore } from '../../../../store/ailmentStore';
import ExercisePicker from '../../../avatar/body/ExercisePicker.vue';

/* Add or edit a PT exercise prescribed for an ailment. Stopping keeps its history; Delete removes it */
export default {
    name: 'AilmentExerciseForm',
    components: { ExercisePicker },
    props: {
        ailmentID: Number,
        /* An existing prescription to edit */
        initial: Object,
    },
    emits: ['saved', 'cancel'],
    setup() {
        return {
            ailmentStore: useAilmentStore()
        };
    },
    data: function () {
        return {
            frequencies: ["Daily", "2×/day", "Every other day", "3×/week", "2×/week", "Weekly"],
            exercise: this.initial
                ? { ...this.initial, prescription: this.initial.prescription || "", frequency: this.initial.frequency || "", stoppedAt: this.initial.stoppedAt || "" }
                : { id: 0, idAilment: this.ailmentID, idExercise: undefined, prescription: "", frequency: "", startedAt: toDateInput(new Date()), stoppedAt: "" },
            isSaving: false,
        }
    },
    computed: {
        canSave() {
            return !this.isSaving && !!this.exercise.idExercise && !!this.exercise.startedAt;
        }
    },
    methods: {
        async save() {
            this.isSaving = true;
            let { loggedDates, ...exercise } = this.exercise;
            let saved = await this.ailmentStore.saveExercise({ ...exercise, stoppedAt: exercise.stoppedAt || null });
            this.isSaving = false;
            if (saved) this.$emit('saved', saved);
        },
        stopToday() {
            this.exercise.stoppedAt = toDateInput(new Date());
            this.save();
        },
        async remove() {
            if (!confirm('Delete this PT exercise? Use Stop instead to keep its history.')) return;
            this.isSaving = true;
            let saved = await this.ailmentStore.deleteExercise(this.exercise.id);
            this.isSaving = false;
            if (saved) this.$emit('saved', saved);
        }
    },
}

function toDateInput(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
</script>

<style scoped>
.ailment-exercise-form {
    gap: 10px;
    padding: 10px;
    border-radius: 6px;
    background-color: #F8F9FA;
}
.label {
    font-size: 11px;
    font-weight: 500;
    color: #6C757D;
    margin-bottom: 4px;
}
.textbox {
    border: 1px solid rgba(0, 0, 0, .12) !important;
    border-radius: 4px;
    padding: 0 8px;
    background-color: white;
}
</style>
