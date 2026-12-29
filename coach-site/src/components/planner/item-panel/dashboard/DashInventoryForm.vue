<template>
    <DashSheet title="Log inventory" :subtitle="subtitle" @close="$emit('close')">
        <span v-if="usingDefaults" class="note">No inventory items are required yet, so these are the usual three at every
            time of day. Choose them in the Verification settings.</span>

        <div v-for="item in items" :key="item.id" class="item d-flex flex-column">
            <div class="item-top d-flex flex-row align-items-baseline">
                <span class="item-name flex-grow-1">{{ item.text }}</span>
                <span class="item-count">{{ item.logged }} of {{ item.times.length }} logged</span>
            </div>
            <div v-for="time in item.times" :key="time.slot.id" class="time-row d-flex flex-row align-items-center">
                <div class="time-label d-flex flex-column">
                    <span class="time-name" :class="time.state">{{ time.slot.text }}</span>
                    <span class="time-state" :class="time.state">{{ stateText[time.state] }}</span>
                </div>
                <div class="scale d-flex flex-row" role="group" :aria-label="`${item.text}, ${time.slot.text}`">
                    <button v-for="n in 10" :key="n" class="n" type="button" :class="buttonClass(time, n)"
                            :aria-pressed="time.value == n" @click="pick(item, time, n)">{{ n }}</button>
                </div>
            </div>
        </div>

        <span class="hint">Tap a number to log it or change it. Blue = picked, not saved yet. Dashed = the last value logged.</span>

        <template #footer>
            <span v-if="error" class="error">{{ error }}</span>
            <button class="save" type="button" :disabled="saving || pickCount == 0" @click="save">
                {{ saving ? 'Saving…' : (pickCount ? `Save ${pickCount} ${pickCount == 1 ? 'item' : 'items'}` : 'Save') }}</button>
        </template>
    </DashSheet>
</template>

<script>
import DashSheet from './DashSheet.vue';
import { TIME_SLOTS, slotKey } from './dashVerification';
import { VERIFICATION_CATEGORY, LOG_ITEMS } from '../../../../model/constants';
import { startOfDay } from '../../../../../utility/timeUtility';

// Without requirements: the dashboard's three level items at every time of day
const DEFAULT_ITEM_IDS = [LOG_ITEMS.EMOTIONAL_MOOD, LOG_ITEMS.MENTAL_ENERGY, LOG_ITEMS.PHYSICAL_ENERGY];
const MINUTE = 60000;

/* The dashboard's Log inventory form (Figma "Dashboard log forms"): one group per required inventory item, with every
 * time of day it's required, each with a 1–10 scale. A time's value is the last check-in inside its window that day.
 * Saving logs each picked value: a change to a time that has a check-in updates it; otherwise a new check-in, now for
 * the current time of day and in the middle of the window for any other */
export default {
    name: 'DashInventoryForm',
    components: { DashSheet },
    props: {
        date: { type: Date, required: true },
    },
    emits: ['close'],
    data: function () {
        return {
            plannerStore: undefined,
            metricStore: undefined,
            now: new Date(),
            // "idLogItem|idSlot" -> picked value
            picks: {},
            saving: false,
            error: '',
            stateText: { logged: 'Logged', picked: 'Unsaved', now: 'Now', missed: 'Missed', later: 'Later' },
        }
    },
    created: async function() {
        this.plannerStore = (await import('@/store/plannerStore')).usePlannerStore();
        this.metricStore = (await import('@/store/metricStore')).useMetricStore();
        this.plannerStore.loadVerificationRequirements();
        if (this.metricStore.logItems.length == 0) this.metricStore.initializeLogItems();
    },
    computed: {
        day() {
            return startOfDay(this.date);
        },
        isToday() {
            return +this.day == +startOfDay(this.now);
        },
        subtitle() {
            let text = this.day.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
            let current = this.isToday ? this.slots.find(s => this.windowOf(s).start <= +this.now && +this.now < this.windowOf(s).end) : undefined;
            return current ? `${text} · now ${current.text}` : text;
        },
        requirements() {
            return this.plannerStore ? this.plannerStore.verificationRequirementsOn(this.day)
                .filter(r => r.idCategory == VERIFICATION_CATEGORY.INVENTORY) : [];
        },
        // The times of day, with their saved windows ("06:00:00"), else the defaults
        slots() {
            return TIME_SLOTS.map(slot => {
                let row = this.requirements.find(r => r.itemKey == slotKey(slot.id));
                return row && row.startTime && row.endTime ? { ...slot, startTime: row.startTime.slice(0, 5), endTime: row.endTime.slice(0, 5) } : slot;
            });
        },
        // [{ idLogItem, idSlot }] required on the day
        pairs() {
            return this.requirements.filter(r => r.idLogItem && r.idSlot).map(r => ({ idLogItem: r.idLogItem, idSlot: r.idSlot }));
        },
        usingDefaults() {
            return this.pairs.length == 0;
        },
        items() {
            if (!this.metricStore) return [];
            let ids = this.usingDefaults ? DEFAULT_ITEM_IDS : [...new Set(this.pairs.map(p => p.idLogItem))];
            return ids.map(id => {
                let logItem = this.metricStore.logItems.find(x => x.id == id);
                if (!logItem) return undefined;
                let slotIDs = this.usingDefaults ? this.slots.map(s => s.id) : this.pairs.filter(p => p.idLogItem == id).map(p => p.idSlot);
                let entries = this.entriesOf(logItem);
                let times = this.slots.filter(s => slotIDs.includes(s.id)).map(slot => this.timeOf(logItem, slot, entries));
                return { id, text: logItem.name, logItem, times, logged: times.filter(t => t.entry).length };
            }).filter(Boolean);
        },
        pickCount() {
            return Object.keys(this.picks).length;
        },
    },
    methods: {
        // { start, end } of a time of day's window on the day, as timestamps
        windowOf(slot) {
            let at = time => {
                let [h, m] = time.split(':').map(Number);
                let d = new Date(this.day);
                d.setHours(h, m, 0, 0);
                return +d;
            };
            let end = at(slot.endTime);
            if (slot.endTime == '23:59') end += MINUTE;
            return { start: at(slot.startTime), end };
        },
        // [{ entry, at, value }] in time order: the first field's value of each check-in
        entriesOf(logItem) {
            return (logItem.entries || []).map(entry => {
                let field = (entry.fieldValues || []).find(v => v.value != null && v.value !== '');
                return field ? { entry, at: +new Date(entry.dateTime), value: Number(field.value) } : undefined;
            }).filter(x => x && !isNaN(x.value)).sort((a, b) => a.at - b.at);
        },
        timeOf(logItem, slot, entries) {
            let { start, end } = this.windowOf(slot);
            let inWindow = entries.filter(e => e.at >= start && e.at < end);
            let last = inWindow[inWindow.length - 1];
            let before = entries.filter(e => e.at < start);
            let previous = before[before.length - 1];
            let key = `${logItem.id}|${slot.id}`;
            let picked = this.picks[key];
            let state = picked != undefined ? 'picked'
                : last ? 'logged'
                : (this.isToday && +this.now >= start && +this.now < end) ? 'now'
                : (+this.now >= end) ? 'missed' : 'later';
            return { slot, key, state, entry: last, value: picked != undefined ? picked : (last ? Math.round(last.value) : undefined),
                previous: previous ? Math.round(previous.value) : undefined, start, end };
        },
        buttonClass(time, n) {
            return {
                on: time.value == n,
                picked: time.state == 'picked' && time.value == n,
                previous: time.value != n && time.previous == n,
                missed: time.state == 'missed',
                later: time.state == 'later',
            };
        },
        // Tapping the picked number again drops the pick
        pick(item, time, n) {
            let picks = { ...this.picks };
            if (picks[time.key] == n || (picks[time.key] == undefined && time.entry && Math.round(time.entry.value) == n)) delete picks[time.key];
            else picks[time.key] = n;
            this.picks = picks;
        },
        async save() {
            if (!this.metricStore || this.pickCount == 0) return;
            this.saving = true;
            this.error = '';
            let failed = 0;
            for (let item of this.items) {
                let field = (item.logItem.fields || [])[0];
                if (!field) continue;
                for (let time of item.times) {
                    let value = this.picks[time.key];
                    if (value == undefined) continue;
                    let model = time.entry
                        // Changes that check-in: the server finds it by its exact dateTime
                        ? { logItemID: item.id, dateTime: time.entry.entry.dateTime, fields: [{ id: field.id, value: String(value) }], isNew: false, isUpdated: true }
                        : { logItemID: item.id, dateTime: this.newEntryTime(time), fields: [{ id: field.id, value: String(value) }], isNew: true, isUpdated: false };
                    let saved = await this.metricStore.logLogItem(model);
                    if (!saved) failed++;
                }
            }
            this.saving = false;
            if (failed) {
                this.error = `${failed} ${failed == 1 ? "value didn't" : "values didn't"} save. Try again.`;
                return;
            }
            this.picks = {};
            this.$emit('close');
        },
        // Now for the current time of day, else the middle of the window
        newEntryTime(time) {
            let now = +new Date();
            if (now >= time.start && now < time.end) return new Date(now);
            return new Date(Math.round((time.start + time.end) / 2));
        },
    },
}
</script>

<style scoped>
.note {
    padding: 10px 12px;
    border-radius: 10px;
    background-color: #E8F1FE;
    font-size: 12px;
}

.item {
    gap: 6px;
    padding: 10px 12px;
    border-radius: 12px;
    background-color: #F5F6F8;
}

.item-name {
    font-size: 14px;
    font-weight: 600;
}

.item-count {
    font-size: 12px;
    color: #5F6368;
}

.time-row {
    gap: 6px;
}

.time-label {
    flex-shrink: 0;
    width: 58px;
}

.time-name {
    font-size: 12px;
    font-weight: 500;
}

.time-name.now,
.time-name.picked {
    font-weight: 700;
}

.time-name.later {
    color: #9AA0A6;
}

.time-state {
    font-size: 10px;
    color: #9AA0A6;
}

.time-state.missed {
    color: #D93025;
}

.time-state.picked {
    color: #1A73E8;
}

.scale {
    flex: 1 1 0;
    min-width: 0;
    gap: 2px;
}

.n {
    flex: 1 1 0;
    min-width: 0;
    height: 32px;
    padding: 0;
    border: 1px solid #E4E6EA;
    border-radius: 6px;
    background-color: white;
    font-size: 12px;
    color: #1F2328;
}

.n.missed {
    border-color: #EDBFBA;
}

.n.later {
    opacity: 0.55;
}

.n.previous {
    border: 1px dashed #9AA0A6;
}

.n.on {
    border-color: #1F2328;
    background-color: #1F2328;
    font-weight: 600;
    color: white;
    opacity: 1;
}

.n.picked {
    border-color: #1A73E8;
    background-color: #1A73E8;
}

.hint {
    font-size: 11px;
    color: #5F6368;
}
</style>
