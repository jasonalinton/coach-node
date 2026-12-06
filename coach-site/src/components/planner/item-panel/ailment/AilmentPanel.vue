<template>
    <div class="ailment-panel d-flex flex-column flex-grow-1 overflow-scroll">
        <div class="panel-header d-flex align-items-center">
            <img class="icon-button" src="/icon/previous.png" width="20" height="20" title="Back" @click="back"/>
            <div class="tabs d-flex gap-1">
                <span class="app-pill" :class="{ selected: panel.view == 'detail', disabled: !panel.ailmentID }"
                      @click="panel.ailmentID && appStore.openAilmentPanel('detail', panel.ailmentID)">Ailment</span>
                <span class="app-pill" :class="{ selected: panel.view == 'summary' }"
                      @click="appStore.openAilmentPanel('summary', panel.ailmentID)">PT summary</span>
            </div>
        </div>
        <div class="panel-body">
            <AilmentDetail v-if="panel.view == 'detail'" :ailmentID="panel.ailmentID"/>
            <AilmentPTSummary v-else/>
        </div>
    </div>
</template>

<script>
import { useAppStore } from '../../../../store/appStore';
import { useAilmentStore } from '../../../../store/ailmentStore';
import AilmentDetail from './AilmentDetail.vue';
import AilmentPTSummary from './AilmentPTSummary.vue';

/* The workout panel's 'ailment' view (appStore.openAilmentPanel): an ailment's detail or the PT summary.
   Back returns the workout panel to the view it was on */
export default {
    name: 'AilmentPanel',
    components: { AilmentDetail, AilmentPTSummary },
    setup() {
        return {
            appStore: useAppStore(),
            ailmentStore: useAilmentStore()
        };
    },
    created: function() {
        if (!this.ailmentStore.isLoaded) this.ailmentStore.fill();
    },
    computed: {
        panel() {
            return this.appStore.itemPanel.ailment;
        }
    },
    methods: {
        back() {
            let workoutPanel = this.appStore.itemPanel.workout;
            if (workoutPanel.panelQueue.length) this.appStore.onBackWorkoutPanel();
            else workoutPanel.selectedView = 'dashboard';
        }
    },
}
</script>

<style scoped>
.ailment-panel {
    text-align: left;
}
.panel-header {
    gap: 10px;
    padding: 10px 18px;
    border-bottom: 1px solid rgba(220, 220, 220, .5);
}
.icon-button {
    cursor: pointer;
}
.app-pill.disabled {
    opacity: .5;
    cursor: default;
}
.panel-body {
    padding: 14px 18px 24px;
}
</style>
