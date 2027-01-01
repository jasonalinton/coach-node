<template>
    <div class="priority-goal-create d-flex flex-column" @keydown.enter.prevent="submit" @keydown.esc.prevent="$emit('cancel')">
        <!-- Name: typed for a new goal, fixed for an existing one -->
        <div class="d-flex flex-column section">
            <span class="label">{{ goal ? 'Goal' : 'New goal' }}</span>
            <input v-if="!goal" ref="name" v-model="name" class="name-input" type="text" />
            <span v-else class="goal-title">{{ goal.text }}</span>
        </div>
        <!-- Lane -->
        <div class="d-flex flex-column section">
            <span class="label">Lane</span>
            <div class="lane-picker d-flex flex-wrap">
                <span v-for="lane in lanes" :key="lane.key" class="lane-chip d-flex align-items-center"
                      :class="{ on: lane.key == selectedLaneKey }"
                      :style="{ borderColor: (lane.key == selectedLaneKey) ? lane.color : null }"
                      @click="selectedLaneKey = lane.key">
                    <span class="lane-dot" :style="{ backgroundColor: lane.color }">{{ lane.n }}</span>
                    {{ lane.label }}
                </span>
            </div>
        </div>
        <!-- Time pair or repeat -->
        <div class="d-flex flex-column section plan-as">
            <span class="label">Plan it as</span>
            <div class="kind-toggle d-flex">
                <span v-for="option in kindOptions" :key="option.kind"
                      class="toggle-option" :class="{ on: kind == option.kind }"
                      @click="kind = option.kind">{{ option.label }}</span>
            </div>
            <!-- Keep: the goal already has a time pair or repeat for this period -->
            <span v-if="kind == 'keep'" class="hint">{{ existingLabel }} Adding it only puts it in the lane.</span>
            <!-- Time pair -->
            <template v-if="kind == 'timePair'">
                <div class="d-flex fields">
                    <label class="field d-flex flex-column">
                        <span class="label">Starts</span>
                        <input v-model="start" class="date-input" type="date" />
                    </label>
                    <label class="field d-flex flex-column">
                        <span class="label">Ends</span>
                        <input v-model="end" class="date-input" type="date" :min="start" />
                    </label>
                </div>
                <span class="hint">{{ timePairHint }}</span>
            </template>
            <!-- Repeat -->
            <template v-if="kind == 'repeat'">
                <div class="d-flex align-items-center inline-row">
                    <span>Every</span>
                    <input v-model.number="interval" class="small-input number" type="number" min="1" />
                    <select v-model="repeatTimeframeID" class="small-input unit-select">
                        <option v-for="unit in repeatUnits" :key="unit.id" :value="unit.id">{{ unit.label }}</option>
                    </select>
                </div>
                <div class="d-flex align-items-center inline-row">
                    <span>Target</span>
                    <input v-model.number="points" class="small-input number" type="number" min="0" placeholder="—" />
                    <span class="muted">pts per {{ repeatUnitName }}</span>
                </div>
                <div class="d-flex fields">
                    <label class="field d-flex flex-column">
                        <span class="label">Starts</span>
                        <input v-model="repeatStart" class="date-input" type="date" />
                    </label>
                    <div class="field d-flex flex-column">
                        <span class="label">Ends</span>
                        <input v-if="hasRepeatEnd" v-model="repeatEnd" class="date-input" type="date" :min="repeatStart" />
                        <span v-else class="date-input no-end" @click="hasRepeatEnd = true">No end</span>
                    </div>
                </div>
                <span class="hint">The target sets the goal's points for each {{ repeatUnitName }}.</span>
            </template>
        </div>
        <!-- Actions -->
        <div class="actions d-flex align-items-center">
            <span class="hint flex-grow-1">Enter adds · Esc cancels</span>
            <button class="cancel-btn" type="button" @click="$emit('cancel')">Cancel</button>
            <button class="submit-btn" type="button" :disabled="!canSubmit" @click="submit">Add to {{ selectedLane.label }}</button>
        </div>
    </div>
</template>

<script>
import moment from 'moment';
import { REPETITION, KANBAN_TO_REPEAT_TIMEFRAME, ITEMTYPES } from '../../../../../model/constants';
import { repetitions as REPETITION_TYPES } from '../../../../../model/types';
import { getTimePair, isOneOffNode } from './priorityGoalTree';

const REPEAT_UNITS = [REPETITION.DAILY, REPETITION.WEEKLY, REPETITION.MONTHLY, REPETITION.ANUALLY];

export default {
    name: 'PriorityGoalCreate',
    emits: ['submit', 'cancel'],
    props: {
        goal: { type: Object, default: null },          // existing goal being added; null for a new one
        text: { type: String, default: '' },            // a new goal's name, as typed in the search
        laneKey: { type: String, required: true },
        lanes: { type: Array, required: true },
        idTimeframe: { type: Number, required: true },  // the panel's TIMEFRAME
        selectedDate: { type: Date, required: true },
        dateRange: { type: Object, required: true },    // { start, end } of the selected period
        periodTitle: { type: String, required: true }   // e.g. "This year"
    },
    data: function() {
        let start = toInputDate(this.dateRange.start);
        let end = toInputDate(this.dateRange.end);
        let existingKind = this.getExistingKind();
        return {
            name: this.text,
            selectedLaneKey: this.laneKey,
            existingKind,
            kind: existingKind ? 'keep' : 'timePair',
            defaultStart: start,
            defaultEnd: end,
            start,
            end,
            interval: 1,
            repeatTimeframeID: KANBAN_TO_REPEAT_TIMEFRAME[this.idTimeframe] ?? REPETITION.DAILY,
            points: null,
            repeatStart: start,
            hasRepeatEnd: false,
            repeatEnd: null
        }
    },
    mounted: function() {
        this.$refs.name?.focus();
    },
    computed: {
        selectedLane() {
            return this.lanes.find(lane => lane.key == this.selectedLaneKey) || this.lanes[0];
        },
        kindOptions() {
            let options = [{ kind: 'timePair', label: 'Time pair' }, { kind: 'repeat', label: 'Repeat' }];
            return (this.existingKind) ? [{ kind: 'keep', label: 'Keep as is' }, ...options] : options;
        },
        existingLabel() {
            let what = (this.existingKind == 'repeat') ? 'a repeat' : 'a time pair';
            return `Already set for ${this.periodTitle.toLowerCase()} by ${what}.`;
        },
        repeatUnits() {
            return REPEAT_UNITS.map(id => ({ id, label: REPETITION_TYPES.find(type => type.id == id)?.unit }))
                .map(unit => ({ ...unit, label: capitalize(unit.label) }));
        },
        repeatUnitName() {
            return REPETITION_TYPES.find(type => type.id == this.repeatTimeframeID)?.unit || '';
        },
        timePairHint() {
            if (this.start == this.defaultStart && this.end == this.defaultEnd) {
                return `Follows ${this.periodTitle}. Change either date for a custom range.`;
            }
            return 'Custom range. The goal shows in this view while its dates cover the selected date.';
        },
        canSubmit() {
            if (!this.goal && !this.name.trim()) return false;
            if (this.kind == 'timePair') return this.start && this.end && this.end >= this.start;
            if (this.kind == 'repeat') return this.interval >= 1 && this.repeatStart;
            return true;
        }
    },
    methods: {
        // 'timePair' or 'repeat' when the goal already has one for the selected period, else null
        getExistingKind() {
            if (!this.goal) return null;
            let { start, end } = this.dateRange;
            if (!isOneOffNode({ item: this.goal, idType: ITEMTYPES.GOAL }, this.idTimeframe, start, end)) return 'repeat';
            if (getTimePair(this.goal, this.idTimeframe, this.selectedDate)) return 'timePair';
            return null;
        },
        schedule() {
            if (this.kind == 'timePair') {
                return {
                    kind: 'timePair',
                    idTimeframe: this.idTimeframe,
                    start: moment(this.start, 'YYYY-MM-DD').startOf('day').toDate(),
                    end: moment(this.end, 'YYYY-MM-DD').endOf('day').toDate()
                };
            }
            if (this.kind == 'repeat') {
                return {
                    kind: 'repeat',
                    idTimeframe: this.repeatTimeframeID,
                    interval: this.interval,
                    points: this.points || null,
                    startDate: this.repeatStart,
                    endDate: (this.hasRepeatEnd && this.repeatEnd) ? this.repeatEnd : null
                };
            }
            return null;
        },
        submit() {
            if (!this.canSubmit) return;
            this.$emit('submit', { text: this.name.trim(), laneKey: this.selectedLaneKey, schedule: this.schedule() });
        }
    }
}

function toInputDate(date) {
    return moment(date).format('YYYY-MM-DD');
}

function capitalize(text) {
    return (text) ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}
</script>

<style scoped>
.priority-goal-create {
    container-type: inline-size;
    gap: 14px;
    padding: 14px;
    border-radius: 12px;
    background-color: #ffffff;
    border: 1px solid #e8e2d8;
    box-shadow: 0 8px 20px rgba(26, 38, 31, 0.10);
    font-size: 13px;
}
.section {
    gap: 6px;
}
.plan-as {
    gap: 10px;
}
.label {
    font-size: 11px;
    font-weight: 600;
    color: #7a847f;
}
.name-input, .date-input, .small-input {
    border: 1px solid #e8e2d8;
    border-radius: 8px;
    background-color: #ffffff;
    color: #1c2b27;
    outline: none;
    min-width: 0;
}
.name-input {
    padding: 6.5px 9.5px;
    border: 1.5px solid #1f6f5c;
    font-size: 14px;
    font-weight: 500;
}
.goal-title {
    font-size: 14px;
    font-weight: 600;
}
.date-input {
    padding: 6px 8px;
    font-size: 13px;
    font-weight: 500;
    width: 100%;
}
.date-input:focus, .small-input:focus {
    border-color: #1f6f5c;
}
.no-end {
    color: #7a847f;
    cursor: pointer;
}
.lane-picker {
    gap: 6px;
}
.lane-chip {
    gap: 6px;
    padding: 3px 10px 3px 4px;
    border-radius: 14px;
    border: 1px solid #e8e2d8;
    font-size: 12px;
    font-weight: 500;
    color: #7a847f;
    cursor: pointer;
    user-select: none;
}
.lane-chip.on {
    background-color: #e3efe9;
    color: #1c2b27;
    font-weight: 600;
}
.lane-dot {
    width: 20px;
    height: 20px;
    border-radius: 10px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 600;
    color: #ffffff;
}
.kind-toggle {
    background-color: #efe9df;
    border-radius: 8px;
    padding: 2px;
}
.kind-toggle .toggle-option {
    flex: 1;
    white-space: nowrap;
    text-align: center;
    padding: 4px 10px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 500;
    color: #7a847f;
    cursor: pointer;
    user-select: none;
}
.kind-toggle .toggle-option.on {
    background-color: #ffffff;
    color: #1c2b27;
    font-weight: 600;
}
.fields {
    flex-wrap: wrap;
    gap: 8px;
}
/* Side by side when there's room, stacked in a narrow panel */
.field {
    flex: 1 1 130px;
    gap: 4px;
    min-width: 0;
}
.inline-row {
    gap: 8px;
}
.small-input {
    padding: 5px 8px;
    font-size: 13px;
    font-weight: 500;
}
.small-input.number {
    width: 56px;
}
.muted {
    color: #7a847f;
}
.hint {
    font-size: 11px;
    color: #7a847f;
}
.actions {
    gap: 8px;
}
.actions .hint {
    min-width: 0;
}
/* Narrow panel: the buttons need the whole row */
@container (max-width: 300px) {
    .actions .hint {
        display: none;
    }
    .actions {
        justify-content: flex-end;
    }
    .kind-toggle .toggle-option {
        padding: 4px 6px;
    }
}
.unit-select {
    cursor: pointer;
}
.cancel-btn, .submit-btn {
    flex-shrink: 0;
    white-space: nowrap;
    padding: 6px 12px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 600;
}
.cancel-btn {
    border: 1px solid #e8e2d8;
    background-color: transparent;
    color: #7a847f;
}
.submit-btn {
    border: 1px solid #1f6f5c;
    background-color: #1f6f5c;
    color: #ffffff;
}
.submit-btn:disabled {
    opacity: 0.5;
}
</style>
