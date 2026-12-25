<template>
    <div class="mobile-tab-panel d-flex flex-column flex-grow-1">
        <template v-if="selectedPage == 'items'">
            <ItemTableAndToolbar v-if="selectedItemTab == 'metric'" itemType="metric" />
            <ItemTableAndToolbar v-if="selectedItemTab == 'goal'" itemType="goal" />
            <ItemTableAndToolbar v-if="selectedItemTab == 'todo'" itemType="todo" />
            <ItemTableAndToolbar v-if="selectedItemTab == 'routine'" itemType="routine" />
        </template>
        <GoalFormV2 v-else-if="selectedPage == 'goalForm'" :id="selectedGoalFormId" :key="`goal-form-${selectedGoalFormId}`" />
        <TodoForm v-else-if="selectedPage == 'todoForm'" :id="selectedTodoFormId" :key="`todo-form-${selectedTodoFormId}`" />
        <template v-else>
            <DashboardPanel v-show="selectedPanel == 'dashboard'" class="item-panel" :showHead="false" />
            <BriefingPanel v-show="selectedPanel == 'briefing'" class="item-panel" :showHead="false" />
            <MetricPanel v-show="selectedPanel == 'metric'" class="item-panel" :showHead="false" />
            <GoalPanel v-show="selectedPanel == 'goal'" class="item-panel" :showHead="false" />
            <TodoPanel v-show="selectedPanel == 'todo'" class="item-panel" :showHead="false" />
            <RoutinePanel v-show="selectedPanel == 'routine'" class="item-panel" :showHead="false"/>
            <TaskRoutinePanel v-show="selectedPanel == 'task-routine'" class="item-panel" :showHead="false"/>
            <PlannerPanel v-show="selectedPanel == 'planner'" class="item-panel" :dayCount="2" :showHead="false"/>
            <EventPanel v-show="selectedPanel == 'event'" :props="eventPanelProps" class="item-panel" :showHead="false"/>
            <InventoryPanel v-show="selectedPanel == 'inventory'" class="item-panel" :showHead="false"/>
            <NutritionPanel v-if="selectedPanel == 'nutrition'" class="item-panel" :showHead="false"/>
            <WorkoutPanel v-show="selectedPanel == 'workout'" class="item-panel" :showHead="false"
                            :selectedWorkoutID="workoutPanelProps.selectedWorkoutID"
                            @selectWorkout="selectWorkout"/>
        </template>
    </div>
</template>

<script>
import { useAppStore } from '@/store/appStore'
import DashboardPanel from '../../planner/item-panel/dashboard/DashboardPanel.vue'
import BriefingPanel from '../../planner/item-panel/briefing/BriefingPanel.vue'
import MetricPanel from '../../planner/item-panel/MetricPanel.vue'
import GoalPanel from '../../planner/item-panel/goal/GoalPanel.vue'
import TodoPanel from '../../planner/item-panel/todo/TodoPanel.vue'
import RoutinePanel from '../../planner/item-panel/routine/RoutinePanel.vue'
import TaskRoutinePanel from '../../planner/item-panel/TaskRoutinePanel.vue'
import PlannerPanel from '../../planner/item-panel/planner/PlannerPanel.vue'
import EventPanel from '../../planner/item-panel/event/EventPanel.vue'
import InventoryPanel from '../../planner/item-panel/inventory/InventoryPanel.vue'
import NutritionPanel from '../../planner/item-panel/nutrition/NutritionPanel.vue'
import WorkoutPanel from '../../planner/item-panel/workout/WorkoutPanel.vue'
import ItemTableAndToolbar from '../../items/table/ItemTableAndToolbar.vue'
import GoalFormV2 from '../../items/form/goal-v2/GoalFormV2.vue'
import TodoForm from '../../items/form/todo/TodoForm.vue'
import { SELECTED_PAGE } from '../../../model/appDefaults'

export default {
    name: 'MobileItemTabPanel',
    components: { DashboardPanel, BriefingPanel, MetricPanel, GoalPanel, TodoPanel, RoutinePanel, TaskRoutinePanel, 
        PlannerPanel, EventPanel, InventoryPanel, NutritionPanel, WorkoutPanel, ItemTableAndToolbar,
        GoalFormV2, TodoForm },
    props: {
        
    },
    data: function () {
        return {
            appStore: undefined,
            eventPanelProps: { },
            workoutPanelProps: { 
                selectedWorkoutID: undefined
            }
        }
    },
    created: function() {
        this.appStore = useAppStore();
    },
    computed: {
        selectedPage() {
            return this.appStore?.nav?.selectedPage || SELECTED_PAGE;
        },
        selectedTodoFormId() {
            return (this.appStore) ? this.appStore.body.selectedTodoFormId : undefined;
        },
        selectedGoalFormId() {
            return (this.appStore) ? this.appStore.body.selectedGoalFormId : undefined;
        },
        selectedPanel() {
            if (this.appStore) {
                return this.appStore.itemPanel.selected;
            }
            return "";
        },
        selectedItemTab() {
            return this.appStore?.itemTabs?.selectedTab || SELECTED_ITEM_TAB;
        }
    },
    methods: {
        selectWorkout() {}
    },
}

</script>

<style scoped>
.mobile-tab-panel {
    overflow: scroll;
}

.item-panel { 
    width: 100%;
    height: 100%;
    overflow-y: scroll;
}
</style>