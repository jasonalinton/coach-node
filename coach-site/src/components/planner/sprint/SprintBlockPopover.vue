<template>
    <div class="sprint-popover d-flex flex-column" role="dialog" :aria-label="title" @mousedown.stop>
        <div class="d-flex flex-row align-items-center">
            <span class="bar" :style="{ 'background-color': color.main }"></span>
            <span class="title">{{ title }}</span>
            <button type="button" class="close ms-auto" aria-label="Close" @click="$emit('close')">×</button>
        </div>

        <div class="d-flex flex-row align-items-center gap-2">
            <input class="time-input" type="time" v-model="startTime" aria-label="Start time"/>
            <span>–</span>
            <input class="time-input" type="time" v-model="endTime" aria-label="End time"/>
            <span v-if="isRecommendedTime" class="muted">recommended time</span>
        </div>
        <div v-if="!isRecommendedTime" class="d-flex flex-row align-items-center gap-2 source-line">
            <span v-if="timeSource" class="muted">{{ timeSource }}</span>
            <button type="button" class="link" @click="$emit('useRecommended')">Use recommended · {{ recommendedText }}</button>
        </div>
        <span v-if="timeError" class="error">{{ timeError }}</span>

        <span class="section-head">When it is created</span>
        <div class="options d-flex flex-column">
            <label v-for="option in planOptions" :key="option.value" class="option d-flex flex-row" :class="{ selected: plan == option.value }">
                <input type="radio" name="sprint-plan" :value="option.value" v-model="plan"/>
                <span class="d-flex flex-column">
                    <span class="label">{{ option.label }}</span>
                    <span class="sub">{{ option.sub }}</span>
                </span>
            </label>
        </div>

        <template v-if="plan == 'dynamic'">
            <span class="section-head">It would get · {{ formatMinutes(checkedMinutes) }} of {{ formatMinutes(openMinutes) }} open</span>
            <span v-if="fixedCount > 0" class="muted">Plus the routine’s {{ fixedCount }} {{ fixedCount == 1 ? 'todo' : 'todos' }} ({{ formatMinutes(fixedMinutes) }}), always included</span>
            <div class="picks d-flex flex-column">
                <label v-for="pick in picks" :key="pick.todo.id" class="pick d-flex flex-row align-items-center" :class="{ phantom: pick.isPhantom }">
                    <input type="checkbox" :checked="!unchecked.includes(pick.todo.id)" @change="toggle(pick)"/>
                    <span class="d-flex flex-column flex-grow-1">
                        <span class="text">{{ pick.todo.text }}</span>
                        <span class="sub">{{ pick.meta }}</span>
                    </span>
                    <span class="minutes">{{ formatMinutes(pick.minutes) }}</span>
                </label>
                <span v-if="picks.length == 0" class="muted">{{ hasTypes ? 'Nothing of its types fits the open time.' : 'This routine has no todo types to plan from.' }}</span>
            </div>
        </template>

        <div class="footer d-flex flex-row align-items-center">
            <button v-if="isQueued" type="button" class="btn-light" @click="$emit('unqueue')">Don’t schedule</button>
            <button v-else-if="!isSkipped" type="button" class="btn-light" @click="$emit('skip')">Skip</button>
            <button v-else type="button" class="btn-light" @click="$emit('unskip')">Undo skip</button>
            <button type="button" class="btn-primary-pill ms-auto" :disabled="!!timeError" @click="submit">{{ submitText }}</button>
        </div>
    </div>
</template>

<script>
import { dynamicFill } from '../item-panel/event/blockCandidates';
import { formatMinutes, toTimeInput, atTime, minutesBetween, rangeText } from './sprintBlocks';

const planOptions = [
    { value: 'later', label: 'Plan later', sub: 'Create the event only. Plan it from its panel, or start it and pick as you go' },
    { value: 'dynamic', label: 'Dynamic plan', sub: 'Fill it with tasks by goal priority when you schedule' },
    { value: 'manual', label: 'Plan tasks now', sub: 'Pick its tasks here (manual plan). Saves the block when you save the plan' },
];

/* An empty block in sprint planning: set its time and how it's planned, then schedule it (it's queued until
 * Schedule N blocks) or plan its tasks now. The parent gives the block, its candidates and the routine's fixed minutes */
export default {
    name: 'SprintBlockPopover',
    props: {
        title: String,
        color: Object,
        day: Date,
        // The repeat's recommended time on the day: { start, end }
        recommended: Object,
        // The block as queued, if it is: { start, end, plan, tasks }
        queued: Object,
        // Its time now, if it was moved: { start, end }
        current: Object,
        isSkipped: Boolean,
        candidates: { type: Array, default: () => [] },
        fixedMinutes: { type: Number, default: 0 },
        fixedCount: { type: Number, default: 0 },
        hasTypes: Boolean,
        // Where a moved block's time came from: "estimate · your usual 2h"
        timeSource: String,
    },
    emits: ['close', 'schedule', 'planNow', 'skip', 'unskip', 'unqueue', 'useRecommended'],
    data: function() {
        let times = this.queued || this.current || this.recommended;
        return {
            planOptions,
            startTime: toTimeInput(times.start),
            endTime: toTimeInput(times.end),
            plan: this.queued?.plan || 'later',
            // Picks the user unchecked
            unchecked: [],
        }
    },
    computed: {
        isQueued() {
            return !!this.queued;
        },
        start() {
            return this.startTime ? atTime(this.day, this.startTime) : undefined;
        },
        end() {
            return this.endTime ? atTime(this.day, this.endTime) : undefined;
        },
        blockMinutes() {
            return (this.start && this.end) ? minutesBetween(this.start, this.end) : 0;
        },
        timeError() {
            if (!this.startTime || !this.endTime) return 'Set a start and end time';
            if (this.blockMinutes <= 0) return 'End after it starts';
            return '';
        },
        isRecommendedTime() {
            return this.start && this.end && +this.start == +this.recommended.start && +this.end == +this.recommended.end;
        },
        recommendedText() {
            return rangeText(this.recommended.start, this.recommended.end);
        },
        openMinutes() {
            return Math.max(this.blockMinutes - this.fixedMinutes, 0);
        },
        picks() {
            return dynamicFill(this.candidates, this.openMinutes);
        },
        checkedPicks() {
            return this.picks.filter(pick => !this.unchecked.includes(pick.todo.id));
        },
        checkedMinutes() {
            return this.checkedPicks.reduce((sum, pick) => sum + pick.minutes, 0);
        },
        submitText() {
            if (this.plan == 'manual') return 'Plan tasks';
            return this.isQueued ? 'Update' : 'Schedule';
        },
    },
    methods: {
        formatMinutes,
        toggle(pick) {
            this.unchecked = this.unchecked.includes(pick.todo.id)
                ? this.unchecked.filter(id => id != pick.todo.id)
                : [...this.unchecked, pick.todo.id];
        },
        submit() {
            if (this.timeError) return;
            if (this.plan == 'manual') {
                this.$emit('planNow', { start: this.start, end: this.end });
                return;
            }
            this.$emit('schedule', {
                start: this.start, end: this.end, plan: this.plan,
                tasks: this.plan == 'dynamic' ? this.checkedPicks : [],
            });
        },
    },
}
</script>

<style scoped>
.sprint-popover {
    position: absolute;
    z-index: 3000;
    width: 330px;
    max-height: 560px;
    overflow-y: auto;
    padding: 14px 14px 12px;
    gap: 10px;
    background-color: white;
    border: 1px solid #E3E6EA;
    border-radius: 10px;
    box-shadow: 0 8px 24px rgba(16, 24, 40, .16);
    font-size: 13px;
    text-align: left;
}

.bar {
    width: 4px;
    height: 18px;
    border-radius: 2px;
    margin-right: 8px;
    flex-shrink: 0;
}

.title {
    font-size: 15px;
    font-weight: 600;
    color: #1F2328;
}

.close {
    border: none;
    background: transparent;
    font-size: 18px;
    line-height: 1;
    color: #8A9099;
    padding: 0 2px;
}

.time-input {
    height: 30px;
    padding: 0 6px;
    border: 1px solid #D0D5DB;
    border-radius: 6px;
    font-size: 13px;
}

.muted {
    font-size: 12px;
    color: #8A9099;
}

.error {
    font-size: 12px;
    color: #C62828;
}

.link {
    border: none;
    background: transparent;
    padding: 0;
    font-size: 12px;
    color: #2F5BEA;
}

.section-head {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: .04em;
    text-transform: uppercase;
    color: #6B7280;
    margin-top: 2px;
}

.options {
    gap: 4px;
}

.option {
    gap: 10px;
    padding: 8px 10px;
    border-radius: 8px;
    cursor: pointer;
}

.option.selected {
    background-color: #EEF2FE;
}

.option input {
    margin-top: 3px;
}

.label {
    font-weight: 500;
    color: #1F2328;
}

.sub {
    font-size: 11px;
    color: #6B7280;
}

.picks {
    gap: 6px;
}

.pick {
    gap: 10px;
    padding: 8px 10px;
    border: 1px solid #E3E6EA;
    border-radius: 8px;
    cursor: pointer;
}

/* A task that isn't created yet */
.pick.phantom {
    border-style: dashed;
}

.text {
    color: #1F2328;
}

.minutes {
    font-size: 12px;
    color: #1F2328;
    white-space: nowrap;
}

.footer {
    gap: 8px;
    margin-top: 2px;
}

.btn-light,
.btn-primary-pill {
    height: 30px;
    padding: 0 14px;
    border-radius: 15px;
    font-size: 13px;
    font-weight: 500;
}

.btn-light {
    border: 1px solid #D0D5DB;
    background-color: white;
    color: #1F2328;
}

.btn-primary-pill {
    border: none;
    background-color: #2F5BEA;
    color: white;
}

.btn-primary-pill:disabled {
    opacity: .5;
}
</style>
