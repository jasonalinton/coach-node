<template>
    <div class="breakdown d-flex flex-column">
        <div class="d-flex flex-row align-items-baseline">
            <span class="title">Time by routine</span>
            <span class="ms-auto muted">Scheduled · Open</span>
        </div>
        <div v-for="row in rows" :key="row.routine.id" class="row-line d-flex flex-row align-items-center">
            <span class="name">{{ row.routine.text }}</span>
            <div class="track d-flex flex-row">
                <span class="seg" :style="{ width: `${percent(row.scheduled)}%`, 'background-color': row.color.main }"></span>
                <span class="seg queued" :style="{ width: `${percent(row.queued)}%`, 'border-color': row.color.main, 'background-color': row.color.tint }"></span>
                <span class="seg" :style="{ width: `${percent(row.open)}%`, 'background-color': row.color.tint }"></span>
            </div>
            <span class="hours">{{ hoursText(row) }}</span>
        </div>
        <span v-if="rows.length == 0" class="muted">No block routines with times in this sprint. Add a recommended time in a block routine’s form.</span>
        <div class="totals d-flex flex-row">
            <span class="strong">{{ formatHours(totals.scheduled) }} scheduled</span>
            <span v-if="totals.queued > 0" class="queued-text">+ {{ formatHours(totals.queued) }} to schedule</span>
            <span class="ms-auto muted-dark">{{ formatHours(totals.open) }} in open blocks</span>
        </div>
    </div>
</template>

<script>
import { formatHours } from './sprintBlocks';

/* Sprint planning's breakdown: for each block routine, the time scheduled (solid), queued to schedule (outlined) and
 * still in empty blocks (light), as minutes. rows: [{ routine, color, scheduled, queued, open }] */
export default {
    name: 'SprintBreakdown',
    props: {
        rows: { type: Array, default: () => [] },
    },
    computed: {
        max() {
            return Math.max(1, ...this.rows.map(row => row.scheduled + row.queued + row.open));
        },
        totals() {
            return this.rows.reduce((sum, row) => ({
                scheduled: sum.scheduled + row.scheduled,
                queued: sum.queued + row.queued,
                open: sum.open + row.open,
            }), { scheduled: 0, queued: 0, open: 0 });
        },
    },
    methods: {
        formatHours,
        percent(minutes) {
            return minutes / this.max * 100;
        },
        hoursText(row) {
            let scheduled = row.scheduled + row.queued;
            return row.open > 0 ? `${formatHours(scheduled)} · ${formatHours(row.open)}` : formatHours(scheduled);
        },
    },
}
</script>

<style scoped>
.breakdown {
    gap: 8px;
    padding: 14px;
    border: 1px solid #E3E6EA;
    border-radius: 10px;
    background-color: white;
    font-size: 12px;
}

.title {
    font-size: 14px;
    font-weight: 600;
    color: #1F2328;
}

.muted {
    font-size: 11px;
    color: #8A9099;
}

.muted-dark {
    color: #4B5563;
}

.name {
    width: 96px;
    flex-shrink: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: #1F2328;
}

.track {
    flex-grow: 1;
    height: 8px;
    margin: 0 10px;
    border-radius: 4px;
    background-color: #F1F3F5;
    overflow: hidden;
}

.seg {
    height: 100%;
}

.seg.queued {
    border: 1px dashed;
    box-sizing: border-box;
}

.hours {
    width: 72px;
    text-align: right;
    color: #4B5563;
    white-space: nowrap;
}

.totals {
    gap: 8px;
    padding-top: 10px;
    margin-top: 2px;
    border-top: 1px solid #E3E6EA;
    font-size: 13px;
}

.strong {
    font-weight: 600;
    color: #1F2328;
}

.queued-text {
    color: #5B21B6;
}
</style>
