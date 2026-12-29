<template>
    <div class="dash-verification-settings d-flex flex-column">
        <button class="back" type="button" @click="$emit('close')">‹ Dashboard</button>
        <div class="titles d-flex flex-column">
            <span class="title">Verification</span>
            <span class="intro">What has to be checked before a day can close. Changes apply from today; days already
                closed keep the rules they closed under.</span>
        </div>

        <!-- Closing the day: the cards a day needs (requirement rows with itemKey '') -->
        <div class="card-surface settings-card d-flex flex-column">
            <span class="card-title">Closing the day</span>
            <span class="card-sub">A day closes once every section switched on here is verified.</span>
            <div v-for="card in closeCards" :key="card.id" class="row d-flex flex-row align-items-center">
                <div class="row-label d-flex flex-column flex-grow-1">
                    <span>{{ card.text }}</span>
                    <span v-if="card.note" class="row-note">{{ card.note }}</span>
                </div>
                <button class="toggle" type="button" :class="{ on: isOn(card.id, CARD_KEY) }" :aria-pressed="isOn(card.id, CARD_KEY)"
                        :aria-label="`${card.text} required to close the day`" @click="toggle(card.id, CARD_KEY)"><span></span></button>
            </div>
        </div>

        <!-- Sleep -->
        <div class="card-surface settings-card d-flex flex-column">
            <span class="card-title">Sleep</span>
            <span class="card-sub">Approve the night's times. Asked for early, while they're fresh.</span>
            <div v-for="time in sleepTimes" :key="time.key" class="row d-flex flex-row align-items-center">
                <span class="row-label flex-grow-1">{{ time.text }}</span>
                <button class="check" type="button" :class="{ on: options(SLEEP).times.includes(time.key) }"
                        :aria-pressed="options(SLEEP).times.includes(time.key)" :aria-label="time.text"
                        @click="toggleSleepTime(time.key)"><svg viewBox="0 0 16 16"><path d="M4.5 8.2l2.3 2.3 4.7-4.8" /></svg></button>
            </div>
            <div class="row d-flex flex-row align-items-center">
                <div class="row-label d-flex flex-column flex-grow-1">
                    <span>Ask after</span>
                    <span class="row-note">The card asks once the night has imported</span>
                </div>
                <input class="time" type="time" id="verify-sleep-ask-after" :value="timeValue(options(SLEEP).startTime) || '08:00'"
                       @change="setOption(SLEEP, null, null, $event.target.value)">
            </div>
        </div>

        <!-- Nutrition -->
        <div class="card-surface settings-card d-flex flex-column">
            <span class="card-title">Nutrition</span>
            <span class="card-sub">Meals to account for every day, even with no meal logged.</span>
            <div class="chips d-flex flex-row flex-wrap">
                <button v-for="(slot, index) in mealSlots" :key="slot.id" class="chip" type="button"
                        :class="{ on: isOn(NUTRITION, slotKey(slot.id)) }" :aria-pressed="isOn(NUTRITION, slotKey(slot.id))"
                        @click="toggle(NUTRITION, slotKey(slot.id), { idSlot: slot.id, position: index })">{{ slot.text }}</button>
            </div>
            <div class="row d-flex flex-row align-items-center">
                <div class="row-label d-flex flex-column flex-grow-1">
                    <span>Extra meals</span>
                    <span class="row-note">Meals added to the day are verified through their iteration</span>
                </div>
                <button class="toggle" type="button" :class="{ on: options(NUTRITION).extraMeals }" :aria-pressed="!!options(NUTRITION).extraMeals"
                        aria-label="Extra meals" @click="setOption(NUTRITION, 'extraMeals', !options(NUTRITION).extraMeals)"><span></span></button>
            </div>
        </div>

        <!-- Inventory Log: item × time of day, and each time's window -->
        <div class="card-surface settings-card d-flex flex-column">
            <span class="card-title">Inventory Log</span>
            <span class="card-sub">Log or confirm each item in each time of day.</span>
            <div class="grid">
                <div class="grid-row grid-head">
                    <span></span>
                    <div v-for="slot in timeSlots" :key="slot.id" class="grid-time d-flex flex-column align-items-center">
                        <span class="time-name">{{ slot.text }}</span>
                        <span class="time-window">{{ windowText(slot) }}</span>
                    </div>
                </div>
                <div v-for="item in inventoryItems" :key="item.id" class="grid-row">
                    <span class="grid-item">{{ item.text }}</span>
                    <div v-for="(slot, index) in timeSlots" :key="slot.id" class="grid-cell">
                        <button class="check" type="button" :class="{ on: isOn(INVENTORY, itemSlotKey(item.id, slot.id)) }"
                                :aria-pressed="isOn(INVENTORY, itemSlotKey(item.id, slot.id))" :aria-label="`${item.text}, ${slot.text}`"
                                @click="toggle(INVENTORY, itemSlotKey(item.id, slot.id), { idLogItem: item.id, idSlot: slot.id, position: index })">
                            <svg viewBox="0 0 16 16"><path d="M4.5 8.2l2.3 2.3 4.7-4.8" /></svg></button>
                    </div>
                </div>
            </div>
            <button class="link" type="button" @click="editingTimes = !editingTimes">{{ editingTimes ? 'Done editing times' : 'Edit times of day' }}</button>
            <div v-if="editingTimes" class="windows d-flex flex-column">
                <div v-for="slot in timeSlots" :key="slot.id" class="row d-flex flex-row align-items-center">
                    <span class="row-label flex-grow-1">{{ slot.text }}</span>
                    <input class="time" type="time" :id="`verify-window-start-${slot.id}`" :value="slot.startTime"
                           :aria-label="`${slot.text} starts`" @change="saveWindow(slot, $event.target.value, slot.endTime)">
                    <span class="dash">–</span>
                    <input class="time" type="time" :id="`verify-window-end-${slot.id}`" :value="slot.endTime"
                           :aria-label="`${slot.text} ends`" @change="saveWindow(slot, slot.startTime, $event.target.value)">
                </div>
            </div>
            <div class="row d-flex flex-row align-items-center">
                <div class="row-label d-flex flex-column flex-grow-1">
                    <span>Verify automatically</span>
                    <span class="row-note">A slot counts as verified once the item is logged in it</span>
                </div>
                <button class="toggle" type="button" :class="{ on: options(INVENTORY).autoVerify }" :aria-pressed="!!options(INVENTORY).autoVerify"
                        aria-label="Verify automatically" @click="setOption(INVENTORY, 'autoVerify', !options(INVENTORY).autoVerify)"><span></span></button>
            </div>
        </div>

        <!-- Routines -->
        <div class="card-surface settings-card d-flex flex-column">
            <span class="card-title">Routines</span>
            <span class="card-sub">Every task's iteration is verified on its own. Switch on a routine to also check it as a
                whole, on days it's scheduled.</span>
            <div v-for="routine in routines" :key="routine.id" class="row d-flex flex-row align-items-center">
                <span class="row-label flex-grow-1">{{ routine.text }}</span>
                <button class="toggle" type="button" :class="{ on: isOn(ROUTINES, routineKey(routine.id)) }"
                        :aria-pressed="isOn(ROUTINES, routineKey(routine.id))" :aria-label="routine.text"
                        @click="toggle(ROUTINES, routineKey(routine.id), { idRoutine: routine.id })"><span></span></button>
            </div>
            <span v-if="routines.length == 0" class="row-note">No scheduled routines</span>
        </div>

        <!-- Briefing -->
        <div class="card-surface settings-card d-flex flex-column">
            <span class="card-title">Briefing</span>
            <div class="row d-flex flex-row align-items-center">
                <div class="row-label d-flex flex-column flex-grow-1">
                    <span>Steps verify themselves</span>
                    <span class="row-note">Completing the briefing or debriefing verifies it</span>
                </div>
                <button class="toggle" type="button" :class="{ on: options(BRIEFING).stepsVerifyThemselves }"
                        :aria-pressed="!!options(BRIEFING).stepsVerifyThemselves" aria-label="Steps verify themselves"
                        @click="setOption(BRIEFING, 'stepsVerifyThemselves', !options(BRIEFING).stepsVerifyThemselves)"><span></span></button>
            </div>
        </div>

        <!-- Exercise -->
        <div class="card-surface settings-card d-flex flex-column">
            <span class="card-title">Exercise</span>
            <div class="row d-flex flex-row align-items-center">
                <div class="row-label d-flex flex-column flex-grow-1">
                    <span>Planned workouts</span>
                    <span class="row-note">Each planned workout's iteration</span>
                </div>
                <button class="toggle" type="button" :class="{ on: options(EXERCISE).plannedWorkouts }" :aria-pressed="!!options(EXERCISE).plannedWorkouts"
                        aria-label="Planned workouts" @click="setOption(EXERCISE, 'plannedWorkouts', !options(EXERCISE).plannedWorkouts)"><span></span></button>
            </div>
            <div class="row d-flex flex-row align-items-center">
                <div class="row-label d-flex flex-column flex-grow-1">
                    <span>Days with no workout</span>
                    <span class="row-note">Also confirm a day had no workout</span>
                </div>
                <button class="toggle" type="button" :class="{ on: options(EXERCISE).noWorkoutDays }" :aria-pressed="!!options(EXERCISE).noWorkoutDays"
                        aria-label="Days with no workout" @click="setOption(EXERCISE, 'noWorkoutDays', !options(EXERCISE).noWorkoutDays)"><span></span></button>
            </div>
        </div>

        <!-- Dopamine -->
        <div class="card-surface settings-card d-flex flex-column">
            <span class="card-title">Dopamine</span>
            <span class="card-sub">Items to confirm you logged each day.</span>
            <div class="chips d-flex flex-row flex-wrap">
                <button v-for="(item, index) in dopamineItems" :key="item.id" class="chip" type="button"
                        :class="{ on: isOn(DOPAMINE, itemKey(item.id)) }" :aria-pressed="isOn(DOPAMINE, itemKey(item.id))"
                        @click="toggle(DOPAMINE, itemKey(item.id), { idLogItem: item.id, position: index })">{{ item.text }}</button>
            </div>
        </div>

        <span v-if="error" class="error">{{ error }}</span>
    </div>
</template>

<script>
import { VERIFICATION_CATEGORY, LOG_ITEMS } from '../../../../model/constants';
import { CARD_KEY, OPTIONS_KEY, slotKey, itemKey, itemSlotKey, routineKey, MEAL_SLOTS, TIME_SLOTS, cardOptions } from './dashVerification';

const INVENTORY_ITEM_IDS = [LOG_ITEMS.EMOTIONAL_MOOD, LOG_ITEMS.MENTAL_ENERGY, LOG_ITEMS.MENTAL_CLARITY, LOG_ITEMS.PHYSICAL_ENERGY, LOG_ITEMS.PHYSICAL_SLEEPINESS];

/* The Verification settings screen (Figma "Verification settings"), opened from the dashboard's gear. Every switch
 * saves a VerificationRequirement row from today on; see plannerStore.saveVerificationRequirement */
export default {
    name: 'DashVerificationSettings',
    emits: ['close'],
    data: function () {
        return {
            plannerStore: undefined,
            metricStore: undefined,
            routineStore: undefined,
            editingTimes: false,
            error: '',
            CARD_KEY,
            SLEEP: VERIFICATION_CATEGORY.SLEEP,
            ROUTINES: VERIFICATION_CATEGORY.ROUTINES,
            BRIEFING: VERIFICATION_CATEGORY.BRIEFING,
            INVENTORY: VERIFICATION_CATEGORY.INVENTORY,
            NUTRITION: VERIFICATION_CATEGORY.NUTRITION,
            EXERCISE: VERIFICATION_CATEGORY.EXERCISE,
            DOPAMINE: VERIFICATION_CATEGORY.DOPAMINE,
            mealSlots: MEAL_SLOTS,
            sleepTimes: [
                { key: 'inBed', text: 'In bed' },
                { key: 'outOfBed', text: 'Out of bed' },
                { key: 'asleep', text: 'Fell asleep' },
                { key: 'awake', text: 'Woke up' },
            ],
            closeCards: [
                { id: VERIFICATION_CATEGORY.SLEEP, text: 'Sleep' },
                { id: VERIFICATION_CATEGORY.ROUTINES, text: 'Routines', note: 'Only on days with a scheduled routine' },
                { id: VERIFICATION_CATEGORY.BRIEFING, text: 'Briefing' },
                { id: VERIFICATION_CATEGORY.INVENTORY, text: 'Inventory Log' },
                { id: VERIFICATION_CATEGORY.NUTRITION, text: 'Nutrition' },
                { id: VERIFICATION_CATEGORY.EXERCISE, text: 'Exercise', note: 'Only on days with a planned workout' },
                { id: VERIFICATION_CATEGORY.DOPAMINE, text: 'Dopamine' },
            ],
        }
    },
    created: async function() {
        this.plannerStore = (await import('@/store/plannerStore')).usePlannerStore();
        this.metricStore = (await import('@/store/metricStore')).useMetricStore();
        this.routineStore = (await import('@/store/routineStore')).useRoutineStore();
        this.plannerStore.loadVerificationRequirements();
    },
    computed: {
        currentRequirements() {
            return this.plannerStore ? this.plannerStore.verificationRequirements.filter(r => !r.endDate) : [];
        },
        // Each time of day with its saved window, or the default one
        timeSlots() {
            return TIME_SLOTS.map(slot => {
                let row = this.current(VERIFICATION_CATEGORY.INVENTORY, slotKey(slot.id));
                return row ? { ...slot, startTime: this.timeValue(row.startTime), endTime: this.timeValue(row.endTime) } : slot;
            });
        },
        logItems() {
            return this.metricStore ? this.metricStore.logItems : [];
        },
        inventoryItems() {
            return INVENTORY_ITEM_IDS.map(id => {
                let item = this.logItems.find(x => x.id == id);
                return item ? { id, text: item.text } : undefined;
            }).filter(Boolean);
        },
        dopamineItems() {
            return this.logItems.filter(x => !INVENTORY_ITEM_IDS.includes(x.id)).map(x => ({ id: x.id, text: x.text }));
        },
        // Routines with a schedule that hasn't ended
        routines() {
            if (!this.routineStore) return [];
            let now = +new Date();
            return this.routineStore.routines.filter(routine => (routine.repeats || []).some(repeat =>
                !repeat.endDate || +new Date(repeat.endDate.toDate ? repeat.endDate.toDate() : repeat.endDate) >= now));
        },
    },
    methods: {
        slotKey, itemKey, itemSlotKey, routineKey,
        current(idCategory, key) {
            return this.currentRequirements.find(r => r.idCategory == idCategory && (r.itemKey || '') == key);
        },
        isOn(idCategory, key) {
            return !!this.current(idCategory, key);
        },
        options(idCategory) {
            return cardOptions(this.currentRequirements, idCategory);
        },
        async save(requirement, isActive) {
            this.error = '';
            let ok = await this.plannerStore.saveVerificationRequirement(requirement, isActive);
            if (!ok) this.error = "Couldn't save that change. Try again.";
        },
        toggle(idCategory, key, links = {}) {
            this.save({ idCategory, itemKey: key, ...links }, !this.isOn(idCategory, key));
        },
        // Saves the card's options row with one switch changed (and Sleep's "ask after" time)
        setOption(idCategory, name, value, startTime) {
            let row = this.current(idCategory, OPTIONS_KEY);
            let saved = {};
            if (row && row.options) { try { saved = JSON.parse(row.options); } catch (e) { saved = {}; } }
            let options = { ...this.options(idCategory), ...saved };
            delete options.startTime;
            if (name) options[name] = value;
            let time = startTime ? `${startTime}:00` : (row ? row.startTime : undefined);
            this.save({ idCategory, itemKey: OPTIONS_KEY, options, startTime: time }, true);
        },
        toggleSleepTime(key) {
            let times = [...this.options(VERIFICATION_CATEGORY.SLEEP).times];
            times = times.includes(key) ? times.filter(t => t != key) : [...times, key];
            this.setOption(VERIFICATION_CATEGORY.SLEEP, 'times', times);
        },
        saveWindow(slot, startTime, endTime) {
            if (!startTime || !endTime) return;
            this.save({
                idCategory: VERIFICATION_CATEGORY.INVENTORY, itemKey: slotKey(slot.id), idSlot: slot.id,
                startTime: `${startTime}:00`, endTime: `${endTime}:00`, position: TIME_SLOTS.findIndex(s => s.id == slot.id),
            }, true);
        },
        // "06:00:00" -> "06:00"
        timeValue(time) {
            return time ? String(time).slice(0, 5) : '';
        },
        // "6–11"
        windowText(slot) {
            let hour = time => {
                let [h, m] = time.split(':').map(Number);
                let hour12 = h % 12 || 12;
                return m ? `${hour12}:${String(m).padStart(2, '0')}` : `${hour12}`;
            };
            return `${hour(slot.startTime)}–${hour(slot.endTime)}`;
        },
    },
}
</script>

<style scoped>
.dash-verification-settings {
    gap: 12px;
}

.back {
    align-self: flex-start;
    padding: 0;
    border: none;
    background: none;
    font-size: 14px;
    font-weight: 500;
    color: #1A73E8;
}

.titles {
    gap: 2px;
}

.title {
    font-size: 28px;
    font-weight: 600;
}

.intro {
    font-size: 13px;
    color: var(--dash-muted);
}

.card-surface {
    background-color: white;
    border: 1px solid var(--dash-border);
    border-radius: 12px;
}

.settings-card {
    gap: 2px;
    padding: 14px 16px;
}

.card-title {
    font-size: 16px;
    font-weight: 600;
}

.card-sub {
    margin-bottom: 6px;
    font-size: 12px;
    color: var(--dash-muted);
}

.row {
    gap: 10px;
    min-height: 44px;
    padding: 6px 0;
    border-top: 1px solid #EEF0F2;
}

.row-label {
    min-width: 0;
    font-size: 14px;
}

.row-note {
    font-size: 11px;
    color: var(--dash-muted);
}

.toggle {
    position: relative;
    flex-shrink: 0;
    width: 40px;
    height: 24px;
    padding: 0;
    border: none;
    border-radius: 12px;
    background-color: #D9DBDF;
}

.toggle span {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background-color: white;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
    transition: left 0.15s;
}

.toggle.on {
    background-color: #5CB84A;
}

.toggle.on span {
    left: 19px;
}

.check {
    display: inline-flex;
    flex-shrink: 0;
    width: 22px;
    height: 22px;
    padding: 0;
    border: 1px solid #CDD0D5;
    border-radius: 6px;
    background-color: white;
}

.check svg {
    width: 100%;
    height: 100%;
    fill: none;
    stroke: transparent;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
}

.check.on {
    border-color: var(--dash-green-dark);
    background-color: var(--dash-green);
}

.check.on svg {
    stroke: var(--dash-text);
}

.chips {
    gap: 6px;
    padding: 4px 0 10px;
}

.chip {
    min-height: 32px;
    padding: 4px 12px;
    border: 1px solid #CDD0D5;
    border-radius: 16px;
    background-color: white;
    font-size: 13px;
    color: var(--dash-muted);
}

.chip.on {
    border-color: var(--dash-green-dark);
    background-color: var(--dash-green);
    font-weight: 500;
    color: var(--dash-text);
}

.grid {
    display: flex;
    flex-direction: column;
}

.grid-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) repeat(4, 52px);
    align-items: center;
    min-height: 40px;
    border-top: 1px solid #EEF0F2;
}

.grid-head {
    min-height: 0;
    padding-bottom: 6px;
    border-top: none;
}

.time-name {
    font-size: 11px;
    font-weight: 500;
}

.time-window {
    font-size: 10px;
    color: var(--dash-faint);
}

.grid-item {
    font-size: 14px;
}

.grid-cell {
    display: flex;
    justify-content: center;
}

.link {
    align-self: flex-start;
    padding: 8px 0;
    border: none;
    background: none;
    font-size: 13px;
    font-weight: 500;
    color: #1A73E8;
}

.time {
    width: 104px;
    height: 32px;
    padding: 0 8px;
    border: 1px solid #DADCE0;
    border-radius: 8px;
    background-color: #F5F6F8;
    font-size: 16px;
}

.dash {
    color: var(--dash-muted);
}

.error {
    font-size: 13px;
    color: #D93025;
}
</style>
