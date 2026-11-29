<template>
    <ItemPanelHeader :title="title" :sort="sort" @onSortChange="onSortChange" />
</template>

<script>
import { useAppStore } from '@/store/appStore';
import ItemPanelHeader from '../component/ItemPanelHeader.vue';

/* Views with more than one design, keyed by selectedView. The header's select switches between them */
const VARIANTS = {
    dashboard: { key: 'workoutDashboard', items: ['WorkoutPanelDashboard', 'WorkoutDashboard', 'WorkoutDashboardLite'] },
    workoutActive: { key: 'workoutActive', items: ['ActiveWorkout', 'WorkoutActive'] },
    workoutExercise: { key: 'workoutExercise', items: ['WorkoutExercise', 'WorkoutExercise2', 'WorkoutExercise3'] },
    exerciseList: { key: 'exerciseList', items: ['ExerciseList', 'ExerciseList2'] },
};

const SORT_ITEMS = [
    { id: 1, text: "Custom" },
];

/* Used by WorkoutPanel and, on mobile, in place of the main navbar (MobileNavbar) */
export default {
    name: 'WorkoutPanelHeader',
    components: { ItemPanelHeader },
    setup() {
        return {
            appStore: useAppStore()
        };
    },
    data: function () {
        return {
        }
    },
    computed: {
        workoutPanel() {
            return this.appStore.itemPanel.workout;
        },
        title() {
            return this.workoutPanel.title;
        },
        variant() {
            return VARIANTS[this.workoutPanel.selectedView];
        },
        sort() {
            if (this.variant) {
                return {
                    by: this.workoutPanel.designVariants[this.variant.key],
                    items: this.variant.items.map((text, index) => ({ id: index + 1, text }))
                };
            }
            return { by: this.workoutPanel.sortBy, items: SORT_ITEMS };
        }
    },
    methods: {
        onSortChange(sortBy) {
            this.appStore.setWorkoutPanelVariant(this.variant?.key, sortBy);
        }
    }
}
</script>
