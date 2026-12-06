<template>
    <div class="ailment-panel d-flex flex-column">
        <div class="panel-header d-flex align-items-center">
            <div class="tabs d-flex gap-1">
                <span class="app-pill" :class="{ selected: panel.view == 'detail' }"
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

/* Item panel for the Body tab's ailments, opened with appStore.openAilmentPanel */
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
}
</script>

<style scoped>
.panel-header {
    height: 64px;
    min-height: 64px;
    padding: 0 18px;
    border-bottom: 1px solid rgba(220, 220, 220, .5);
}
.ailment-panel {
    text-align: left;
}
.panel-body {
    padding: 14px 18px 24px;
}
</style>
