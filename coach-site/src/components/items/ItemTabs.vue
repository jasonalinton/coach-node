<template>
    <div id="items">
        <nav id="nav-tab" class="item-tabs" role="tablist">
            <button v-for="tab in tabs" :key="tab.key"
                    :id="`item-${tab.key}-tab`" class="item-tab" :class="{ active: selectedTab == tab.key }"
                    type="button" role="tab" :aria-controls="`nav-${tab.key}`" :aria-selected="selectedTab == tab.key"
                    @click="selectTab(tab.key)">
                <img v-if="tab.icon" :src="`/icon/${tab.icon}`" width="18" height="18" />
                <svg v-else width="18" height="18" viewBox="0 0 18 18">
                    <path d="M2.5 13.5l4-4.5 3 2.5 6-7" fill="none" stroke="#2E9E6B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                <span>{{ tab.text }}</span>
            </button>
        </nav>
        <ItemTab v-show="selectedTab == 'metric'" 
                  id="nav-metric" class="tab-pane fade" 
                  :class="[{ active: selectedTab == 'metric', show: selectedTab == 'metric' }]"
                  :config="metricConfig"
                  role="tabpanel" aria-labelledby="item-metric-tab"></ItemTab>
        <ItemTab v-show="selectedTab == 'goal'" 
                  id="nav-goal" class="tab-pane fade" 
                  :class="[{ active: selectedTab == 'goal', show: selectedTab == 'goal' }]"
                  :config="goalConfig"
                  role="tabpanel" aria-labelledby="item-goal-tab"></ItemTab>
        <ItemTab v-show="selectedTab == 'todo'"
                  id="nav-todo" class="tab-pane fade" 
                  :class="[{ active: selectedTab == 'todo', show: selectedTab == 'todo' }]" 
                  :config="todoConfig"
                  role="tabpanel" aria-labelledby="item-todo-tab">
        </ItemTab>
        <ItemTab v-show="selectedTab == 'routine'" 
                  id="nav-routine" class="tab-pane fade" 
                  :class="[{ active: selectedTab == 'routine', show: selectedTab == 'routine' }]"
                  :config="routineConfig"
                  role="tabpanel" aria-labelledby="item-routine-tab"></ItemTab>
    </div>
</template>

<script>
import { useAppStore } from '@/store/appStore'
import MetricConfig from '../../config/items/metric-config'
import GoalConfig from '../../config/items/goal-config'
import TodoConfig from '../../config/items/todo-config'
import RoutineConfig from '../../config/items/routine-config'
import ItemConfigModel from '../../config/items/item-config'
import ItemTab from './ItemTab.vue'
import { SELECTED_ITEM_TAB } from '../../model/appDefaults'

// Metric has no icon file; it gets an inline line-chart glyph
const tabs = [
    { key: 'metric', text: 'Metrics', icon: null },
    { key: 'goal', text: 'Goals', icon: 'goal-icon.png' },
    { key: 'todo', text: 'Todos', icon: 'todo-icon.png' },
    { key: 'routine', text: 'Routines', icon: 'routine-icon.png' },
]

export default {
  name: 'ItemTabs',
  components: { ItemTab },
  data: function() {
    return {
      appStore: undefined,
      tabs,
      metricConfig: null,
      goalConfig: null,
      todoConfig: null,
      routineConfig: null,
    }
  },
  created: function() {
    this.appStore = useAppStore();

    this.metricConfig = new ItemConfigModel(MetricConfig);
    this.goalConfig = new ItemConfigModel(GoalConfig);
    this.todoConfig = new ItemConfigModel(TodoConfig);
    this.routineConfig = new ItemConfigModel(RoutineConfig);
  },
  computed: {
      selectedTab() {
          return this.appStore?.itemTabs?.selectedTab || SELECTED_ITEM_TAB;
      }
  },
  methods: {
      selectTab(tab) {
          this.appStore.selectItemTab(tab);
      }
  }
}
</script>

<style>
#app {
  font-family: Avenir, Helvetica, Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-align: center;
  color: #2c3e50;
  /* margin-top: 60px; */
}

.table {
    text-align: start;
    margin-bottom: 0px;
    /* display: block; */
    overflow: scroll;
}

.nav-tabs {
  border-top: none;
}

.nav-tabs .nav-link.active {
  border-radius: 0px;
  border-bottom: 1px rgb(222, 226, 230) solid;
  background-color: #DEECF9;
}
</style>

<style scoped>
.item-tabs {
  display: flex;
  background-color: white;
  border-bottom: 1px solid #DEE2E6;
}

.item-tab {
  flex: 1 1 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px 16px 8px;
  margin-bottom: -1px;
  border: none;
  border-bottom: 2px solid transparent;
  background: none;
  color: #6C757D;
  font-size: 15px;
  line-height: 22px;
}

.item-tab:hover:not(.active) {
  color: #212529;
}

.item-tab.active {
  color: #212529;
  font-weight: 600;
  border-bottom-color: #0D6EFD;
}

.item-tab img, .item-tab svg {
  flex-shrink: 0;
}
</style>
