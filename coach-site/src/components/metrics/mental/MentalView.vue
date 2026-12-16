<template>
    <div class="mental-view">
        <div class="d-flex flex-column flex-grow-1">
            <!-- The rethink ("Coach recall") is the main design; v1 stays one click away -->
            <RecallView v-if="flashcardsView == 'recall'" @classic="setFlashcardsView('classic')" />
            <template v-else>
                <div class="classic-switch"><button @click="setFlashcardsView('recall')">Switch to the new recall view</button></div>
                <FlashcardsView />
            </template>
            <div class="hero">
                <img class="img-fluid" src="/metric/physical/Badass Workout Photo.jpg" />
            </div>
            <MetricTimeline class="posts" :idMetric="idMetric" />
        </div>
    </div>
</template>

<script>
import { usePlannerStore } from '@/store/plannerStore'
import { METRIC } from '../../../model/constants'
import MetricTimeline from '../component/blog/MetricTimeline.vue'
import FlashcardsView from './flashcards/FlashcardsView.vue'
import RecallView from './recall/RecallView.vue'

export default {
    name: 'MentalView',
    components: { MetricTimeline, FlashcardsView, RecallView },
    props: {
        
    },
    data: function () {
        return {
            plannerStore: undefined,
            universalStore: undefined,
            idMetric: METRIC.MENTAL,
            blurbs: [],
            flashcardsView: localStorage.getItem('flashcardsView') || 'recall',
        }
    },
    created: async function() {
        this.plannerStore = usePlannerStore();
    },
    methods: {
        setFlashcardsView(view) {
            this.flashcardsView = view;
            localStorage.setItem('flashcardsView', view);
        },

    },
}

</script>

<style scoped>
.hero img {
    max-height: 800px;
}

.card {
    min-width: 170px;
    min-height: 170px;
    background-color: gray;
}

.card .height {
    margin: 10px auto 0 auto;
}

.card .feet, .card .inch {
    font-size: 68px;
}

.card .weight {
    margin: 0 auto;
    font-size: 48px;
}

.card .ft, .card .in {
    font-size: 28px;
}

.classic-switch { background: #f5f5f5; padding: 8px 32px 0; text-align: right; }
.classic-switch button { border: 0; background: transparent; color: #6b7280; font-size: 13px; text-decoration: underline; }

.posts {
    padding: 0 12px;
}
</style>