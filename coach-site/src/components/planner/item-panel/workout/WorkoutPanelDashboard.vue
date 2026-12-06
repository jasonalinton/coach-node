<template>
    <div class="workout-panel-dashboard d-flex flex-column">
        <div class="workout card"
             @click="selectView('workoutList')">
            <span>Workouts</span>
        </div>
        <div class="exercise card"
             @click="selectView('exerciseList')">
            <span>Exercises</span>
        </div>
        <div class="goal card"
             @click="selectView('fitnessGoals')">
            <span>Goals</span>
        </div>
        <div class="skill card">
            <span>Skills</span>
        </div>
        <div class="muscle card">
            <span>Muscles</span>
        </div>
        <!-- Tracked in the AvatarPanel's Body tab -->
        <div class="ailment card">
            <span class="ailment-title">Ailments</span>
            <div v-for="ailment in activeAilments" :key="ailment.id"
                 class="ailment-row d-flex align-items-center" @click="openAilment(ailment)">
                <div class="badge" :style="{ 'background-color': painColor(latestPain(ailment)) }">{{ latestPain(ailment) ?? '–' }}</div>
                <span class="name flex-grow-1">{{ ailment.name }}</span>
                <span v-if="trend(ailment)" class="trend" :style="{ color: trend(ailment).color }">{{ trend(ailment).text }}</span>
            </div>
            <span v-if="!activeAilments.length" class="empty">Nothing tracked. Click the avatar in the Body tab to start.</span>
            <span v-if="ailmentStore.ailments.length" class="link" @click="openPTSummary">PT summary →</span>
        </div>
    </div>
</template>

<script>
import { useAppStore } from '@/store/appStore'
import { useAilmentStore } from '@/store/ailmentStore'
import { painColor, latestPain, painTrend } from '../../../avatar/body/ailmentUtility'

export default {
    name: 'WorkoutPanelDashboard',
    components: {  },
    props: {

    },
    setup() {
        return {
            appStore: useAppStore(),
            ailmentStore: useAilmentStore()
        };
    },
    data: function () {
        return {
        }
    },
    created: function() {
        if (!this.ailmentStore.isLoaded) this.ailmentStore.fill();
    },
    computed: {
        activeAilments() {
            return this.ailmentStore.activeAilments;
        }
    },
    methods: {
        painColor,
        latestPain,
        selectView(view) {
            this.appStore.selectWorkoutView(view);
        },
        openAilment(ailment) {
            this.appStore.openAilmentPanel('detail', ailment.id);
        },
        openPTSummary() {
            this.appStore.openAilmentPanel('summary');
        },
        trend(ailment) {
            let trend = painTrend(ailment);
            if (!trend) return undefined;
            if (trend.to < trend.from) return { text: `↘ ${trend.from}→${trend.to}`, color: '#2F8F5B' };
            if (trend.to > trend.from) return { text: `↗ ${trend.from}→${trend.to}`, color: '#E5484D' };
            return { text: `→ ${trend.to}`, color: '#6C757D' };
        }
    },
}

</script>

<style scoped>
.workout-panel-dashboard {
    padding: 8px;
}
.workout-panel-dashboard  .card {
    width: 255px;
    height: 100px;
    margin-left: auto;
    margin-right: auto;
    margin-bottom: 8px;
}
.workout-panel-dashboard  .card span {
    margin: auto;
}
/* Grows with its list instead of the fixed 100px */
.workout-panel-dashboard .ailment.card {
    height: auto;
    min-height: 100px;
    padding: 10px 12px;
    gap: 6px;
    text-align: left;
}
.workout-panel-dashboard .ailment.card span.ailment-title {
    margin: 0 auto 4px;
}
.ailment-row {
    gap: 8px;
    padding: 4px;
    border-radius: 6px;
    cursor: pointer;
}
.ailment-row:hover {
    background-color: #F8F9FA;
}
.badge {
    width: 22px;
    height: 22px;
    flex-shrink: 0;
    border-radius: 11px;
    color: white;
    font-size: 11px;
    font-weight: 700;
    line-height: 22px;
    text-align: center;
    padding: 0;
}
.workout-panel-dashboard .ailment.card span.name,
.workout-panel-dashboard .ailment.card span.trend,
.workout-panel-dashboard .ailment.card span.empty,
.workout-panel-dashboard .ailment.card span.link {
    margin: 0;
}
.name {
    font-size: 13px;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.trend {
    font-size: 11px;
    font-weight: 600;
    white-space: nowrap;
}
.empty {
    font-size: 12px;
    color: #6C757D;
}
.link {
    align-self: flex-end;
    font-size: 12px;
    font-weight: 500;
    color: #3B99FC;
    cursor: pointer;
}
</style>
