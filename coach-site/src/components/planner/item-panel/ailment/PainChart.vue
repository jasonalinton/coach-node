<template>
    <svg class="pain-chart" :viewBox="`0 0 ${width} ${height}`" :width="'100%'" :height="height" preserveAspectRatio="none">
        <g v-for="v in [0, 5, 10]" :key="v">
            <line :x1="left" :x2="width" :y1="y(v)" :y2="y(v)" stroke="#E3E8EE"/>
            <text x="2" :y="y(v) + 3" class="axis">{{ v }}</text>
        </g>
        <g v-for="visit in ptVisits" :key="`pt${visit.id}`">
            <line :x1="x(visit.dateTime)" :x2="x(visit.dateTime)" :y1="4" :y2="height - 18" stroke="#3B99FC" stroke-dasharray="3 3"/>
            <text :x="x(visit.dateTime) + 3" y="12" class="pt">PT</text>
        </g>
        <path v-if="points.length > 1" :d="path" fill="none" stroke="#212529" stroke-opacity=".55" stroke-width="1.5" stroke-linejoin="round"/>
        <!-- Earlier times (before the ailment started) are hollow -->
        <circle v-for="p in points" :key="p.id" :cx="x(p.dateTime)" :cy="y(p.pain)" r="3.5"
                :fill="p.idIteration ? 'white' : painColor(p.pain)" :stroke="p.idIteration ? painColor(p.pain) : 'white'"
                :stroke-width="p.idIteration ? 1.5 : 1">
            <title>{{ new Date(p.dateTime).toLocaleString() }} · {{ p.pain }}{{ p.idIteration ? ' · earlier time' : '' }}</title>
        </circle>
        <text v-for="(tick, i) in ticks" :key="`t${i}`" :x="tick.x" :y="height - 4" class="axis"
              :text-anchor="i == 0 ? 'start' : i == ticks.length - 1 ? 'end' : 'middle'">{{ tick.label }}</text>
    </svg>
</template>

<script>
import { painColor } from '../../../avatar/body/ailmentUtility';

/* Pain over time: dots colored by pain, dashed lines on PT visits */
export default {
    name: 'PainChart',
    props: {
        entries: Array,
        height: { type: Number, default: 130 },
    },
    data: function () {
        return { width: 364, left: 20 }
    },
    computed: {
        points() {
            return this.entries.filter(x => x.pain != undefined);
        },
        ptVisits() {
            return this.entries.filter(x => x.isPTVisit);
        },
        range() {
            let times = this.entries.map(x => new Date(x.dateTime).getTime());
            let min = Math.min(...times), max = Math.max(...times);
            if (min == max) { min -= 12 * 3600e3; max += 12 * 3600e3; }
            return { min, max };
        },
        path() {
            return this.points.map((p, i) => `${i ? 'L' : 'M'}${this.x(p.dateTime).toFixed(1)} ${this.y(p.pain).toFixed(1)}`).join(' ');
        },
        ticks() {
            let { min, max } = this.range;
            return [0, 1 / 3, 2 / 3, 1].map(f => {
                let t = min + (max - min) * f;
                return { x: this.left + f * (this.width - this.left - 4), label: new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) };
            });
        }
    },
    methods: {
        painColor,
        x(dateTime) {
            let { min, max } = this.range;
            return this.left + 4 + (new Date(dateTime).getTime() - min) / (max - min) * (this.width - this.left - 12);
        },
        y(pain) {
            return 8 + (10 - pain) * (this.height - 30) / 10;
        }
    },
}
</script>

<style scoped>
.axis {
    font-size: 9px;
    fill: #6C757D;
}
.pt {
    font-size: 9px;
    fill: #3B99FC;
}
</style>
