<template>
    <div class="row g-0 h-100">
        <div class="col h-100 d-flex flex-column">
            <div class="dashboard d-flex flex-column flex-grow-1 overflow-hidden">
                <DashboardPanelHeader v-show="showHead" />
                <div class="body d-flex flex-column flex-grow-1 overflow-auto">
                    <DashboardView v-if="designVariant == 'DashboardView'"/>
                    <DashboardV3 v-if="designVariant == 'DashboardV3'"/>
                </div>
            </div>
        </div>
    </div>
</template>

<script>
import { useAppStore } from '@/store/appStore';
import DashboardPanelHeader from './DashboardPanelHeader.vue';
import DashboardView from './DashboardView.vue';
import DashboardV3 from './DashboardV3.vue';
import { today } from '../../../../../utility/timeUtility';

export default {
    name: 'DashboardPanel',
    components: { DashboardPanelHeader, DashboardView, DashboardV3 },
    setup() {
        return {
            appStore: useAppStore()
        };
    },
    props: {
        showHead: {
            type: Boolean,
            default: true
        }
    },
    data: function () {
        return {
            plannerStore: undefined,
        }
    },
    created: async function() {
        let plannerStore = await import(`@/store/plannerStore`);
        this.plannerStore = plannerStore.usePlannerStore();
    },
    computed: {
        designVariant() {
            return this.appStore.itemPanel.dashboard.designVariant;
        },
        selectedDate() {
            if (this.plannerStore) {
                return this.plannerStore.selectedDate;
            }
            return today;
        },
    },
    methods: {
        
    },
}

</script>

<style scoped>
</style>
