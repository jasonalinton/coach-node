<template>
    <div class="workout-panel">
        <!-- Header -->
        <ItemPanelHeader v-show="showHead" 
            :title="title"/>
    </div>
</template>

<script>
import ItemPanelHeader from '../component/ItemPanelHeader.vue';

export default {
    name: 'WorkoutPanel',
    components: { ItemPanelHeader },
    props: {
        
    },
    setup() {
        return {
            workoutStore: useWorkoutStore()
        };
    },
    data: function () {
        return {
            title: "Workout Dashboard",
        }
    },
    methods: {
        
    },
}

</script>

<style scoped>

</style>