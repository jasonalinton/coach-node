<template>
    <div class="exercise-picker d-flex flex-column">
        <span v-if="label" class="label">{{ label }}</span>
        <div class="d-flex align-items-center gap-1">
            <input class="textbox" :list="listID" v-model="text" :placeholder="placeholder" @change="resolve" @blur="resolve"/>
            <span v-if="modelValue" class="clear" title="Clear" @click="clear">×</span>
        </div>
        <span v-if="notFound" class="hint">No exercise named "{{ text }}"</span>
        <datalist :id="listID">
            <option v-for="exercise in exercises" :key="exercise.id" :value="exercise.name"></option>
        </datalist>
    </div>
</template>

<script>
import { useWorkoutStore } from '../../../store/workoutStore';

let pickerCount = 0;

/* Type-to-search exercise field (v-model is the exercise's ID). Exercises come from the workout store */
export default {
    name: 'ExercisePicker',
    props: {
        modelValue: Number,
        label: String,
        placeholder: {
            type: String,
            default: "Search exercises"
        },
    },
    emits: ['update:modelValue'],
    setup() {
        return {
            workoutStore: useWorkoutStore()
        };
    },
    data: function () {
        return {
            listID: `exercise-picker-${++pickerCount}`,
            text: "",
            notFound: false,
        }
    },
    created: function() {
        if (!this.workoutStore.exercises.length) this.workoutStore.getExercises(true);
        this.text = this.nameOf(this.modelValue);
    },
    computed: {
        exercises() {
            return [...this.workoutStore.exercises].sort((a, b) => a.name.localeCompare(b.name));
        }
    },
    methods: {
        nameOf(id) {
            return id ? (this.workoutStore.getExercise(id)?.name || "") : "";
        },
        resolve() {
            let text = this.text.trim();
            if (!text) {
                this.notFound = false;
                if (this.modelValue) this.$emit('update:modelValue', undefined);
                return;
            }
            let match = this.exercises.find(x => x.name.toLowerCase() == text.toLowerCase());
            this.notFound = !match;
            if (match && match.id != this.modelValue) this.$emit('update:modelValue', match.id);
        },
        clear() {
            this.text = "";
            this.notFound = false;
            this.$emit('update:modelValue', undefined);
        }
    },
    watch: {
        modelValue(id) {
            if (id && this.nameOf(id) != this.text) this.text = this.nameOf(id);
        },
        // Exercises can load after the picker shows an existing value
        exercises() {
            if (this.modelValue && !this.text) this.text = this.nameOf(this.modelValue);
        }
    }
}
</script>

<style scoped>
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
}
.clear {
    cursor: pointer;
    color: #6C757D;
    font-size: 16px;
    line-height: 16px;
    padding: 0 2px;
}
.hint {
    font-size: 11px;
    color: #DC3545;
    margin-top: 2px;
}
</style>
