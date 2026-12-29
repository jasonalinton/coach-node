<template>
    <DashSheet title="Log sleep" :subtitle="nightLabel" @close="$emit('close')">
        <div v-for="field in fields" :key="field.key" class="time-field d-flex flex-column">
            <label class="field-label" :for="`sleep-${field.key}`">{{ field.text }}</label>
            <div class="field-row d-flex flex-row align-items-center">
                <button class="step" type="button" :aria-label="`${field.text} 15 minutes earlier`" @click="shift(field.key, -15)">−15</button>
                <input class="time" type="time" :id="`sleep-${field.key}`" :value="timeValue(times[field.key])"
                       @change="setTime(field.key, $event.target.value)">
                <button class="step" type="button" :aria-label="`${field.text} 15 minutes later`" @click="shift(field.key, 15)">+15</button>
            </div>
            <span class="field-date">{{ dayText(times[field.key]) }}</span>
        </div>

        <div class="summary d-flex flex-row align-items-baseline">
            <span class="in-bed flex-grow-1">{{ inBedText }}</span>
            <span v-if="bedCheck" class="check" :class="{ met: bedCheck.met }">{{ bedCheck.text }}</span>
        </div>

        <span v-if="night" class="note">Logged {{ clock(night.bedAt) }} → {{ clock(night.outAt) }}. Saving replaces this night's
            in-bed and out-of-bed times.</span>

        <template #footer>
            <span v-if="error" class="error">{{ error }}</span>
            <button class="save" type="button" :disabled="saving || !isValid" @click="save">{{ saving ? 'Saving…' : 'Save' }}</button>
        </template>
    </DashSheet>
</template>

<script>
import DashSheet from './DashSheet.vue';
import { nightOf, sleepTargets, durationText, clockText } from './dashSleep';
import { startOfDay } from '../../../../../utility/timeUtility';

const MINUTE = 60000;

/* The dashboard's Log sleep form (Figma "Dashboard log forms"): the in-bed and out-of-bed times of the night that ended
 * on the selected day. Opens on the night's saved times, else the sleep targets, else 11 PM → 7 AM */
export default {
    name: 'DashSleepForm',
    components: { DashSheet },
    props: {
        date: { type: Date, required: true },
    },
    emits: ['close'],
    data: function () {
        return {
            physicalStore: undefined,
            times: { inBed: undefined, outOfBed: undefined },
            fields: [
                { key: 'inBed', text: 'In bed' },
                { key: 'outOfBed', text: 'Out of bed' },
            ],
            saving: false,
            error: '',
        }
    },
    created: async function() {
        this.physicalStore = (await import('@/store/physicalStore')).usePhysicalStore();
        this.physicalStore.loadSleepRequirement();
        this.physicalStore.ensureSleepSessionsFrom(this.date);
        this.reset();
    },
    computed: {
        day() {
            return startOfDay(this.date);
        },
        night() {
            return this.physicalStore ? nightOf(this.physicalStore, this.day) : undefined;
        },
        targets() {
            return this.physicalStore ? sleepTargets(this.physicalStore) : {};
        },
        nightLabel() {
            let before = new Date(this.day.getFullYear(), this.day.getMonth(), this.day.getDate() - 1);
            let fmt = d => d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
            return `Night of ${fmt(before)} → ${fmt(this.day)}`;
        },
        isValid() {
            return this.times.inBed && this.times.outOfBed && +this.times.outOfBed > +this.times.inBed;
        },
        inBedText() {
            if (!this.isValid) return 'Out of bed has to be after in bed';
            return `${durationText((+this.times.outOfBed - +this.times.inBed) / MINUTE)} in bed`;
        },
        // Whether the in-bed time meets the bedtime target (minutes after 9 PM the evening before)
        bedCheck() {
            if (this.targets.bed == undefined || !this.times.inBed) return undefined;
            let minutes = (+this.times.inBed - (+this.day - 3 * 60 * MINUTE)) / MINUTE;
            let met = minutes <= this.targets.bed;
            return { met, text: `In bed by ${clockText(this.targets.bed)} ${met ? '✓' : '✕'}` };
        },
    },
    methods: {
        reset() {
            let night = this.night;
            if (night) {
                this.times = { inBed: new Date(night.bedAt), outOfBed: new Date(night.outAt) };
                return;
            }
            // From the targets (minutes after 9 PM the evening before), else 11 PM and 7 AM
            let axisStart = +this.day - 3 * 60 * MINUTE;
            let bed = this.targets.bed != undefined ? this.targets.bed : 120;
            let wake = this.targets.wake != undefined ? this.targets.wake : 600;
            this.times = { inBed: new Date(axisStart + bed * MINUTE), outOfBed: new Date(axisStart + wake * MINUTE) };
        },
        // A time from the input: in bed after noon is the evening before; out of bed is on the day
        setTime(key, value) {
            if (!value) return;
            let [h, m] = value.split(':').map(Number);
            let d = new Date(this.day);
            if (key == 'inBed' && h >= 12) d.setDate(d.getDate() - 1);
            d.setHours(h, m, 0, 0);
            this.times = { ...this.times, [key]: d };
        },
        shift(key, minutes) {
            if (!this.times[key]) return;
            this.times = { ...this.times, [key]: new Date(+this.times[key] + minutes * MINUTE) };
        },
        timeValue(date) {
            if (!date) return '';
            return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
        },
        dayText(date) {
            return date ? date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : '';
        },
        clock(date) {
            return new Date(date).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
        },
        async save() {
            if (!this.isValid || !this.physicalStore) return;
            this.saving = true;
            this.error = '';
            let saved = await this.physicalStore.saveSleepTimes(this.day, this.times.inBed, this.times.outOfBed);
            this.saving = false;
            if (saved) this.$emit('close');
            else this.error = "Couldn't save the night. Try again.";
        },
    },
    watch: {
        // The night loads after the form opens
        night(value, old) {
            if (value && !old) this.reset();
        },
        targets() {
            if (!this.night) this.reset();
        },
    },
}
</script>

<style scoped>
.time-field {
    gap: 6px;
    padding: 12px 14px;
    border-radius: 12px;
    background-color: #F5F6F8;
}

.field-label {
    font-size: 12px;
    font-weight: 500;
    color: #5F6368;
}

.field-row {
    gap: 8px;
}

.step {
    flex-shrink: 0;
    width: 48px;
    height: 44px;
    border: 1px solid #E4E6EA;
    border-radius: 10px;
    background-color: white;
    font-size: 13px;
    font-weight: 500;
}

.time {
    flex-grow: 1;
    min-width: 0;
    height: 44px;
    border: none;
    background: none;
    text-align: center;
    font-size: 26px;
    font-weight: 600;
}

.field-date {
    font-size: 11px;
    color: #5F6368;
}

.in-bed {
    font-size: 15px;
    font-weight: 600;
}

.check {
    font-size: 12px;
    color: #D93025;
}

.check.met {
    color: #2E9B22;
}

.note {
    padding: 10px 12px;
    border-radius: 10px;
    background-color: #E8F1FE;
    font-size: 12px;
}
</style>
