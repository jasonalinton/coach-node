<template>
    <div class="ailment-log-form d-flex flex-column">
        <div v-if="!isEdit && !earlier" class="header d-flex align-items-center">
            <img class="icon-button" src="/icon/previous.png" width="16" height="16" @click="$emit('cancel')"/>
            <div class="d-flex flex-column">
                <span class="title" @click="$emit('openDetail', ailment.id)">{{ ailment.name }}</span>
                <span class="sub">{{ lastLogged }}</span>
            </div>
        </div>
        <span v-if="earlier" class="title">Earlier time</span>
        <span v-if="earlier" class="sub">A time this spot felt off before {{ ailment.name.toLowerCase() }} started. It's added to its todo as a completed task on that day.</span>
        <div v-if="isEdit || earlier" class="d-flex flex-column">
            <span class="label">When</span>
            <input class="textbox date-picker" type="datetime-local" v-model="localDateTime"/>
        </div>
        <PainScale v-model="entry.pain" :label="isEdit ? 'Pain (0–10)' : undefined"/>
        <TagChips label="Feels like" :options="AILMENT.FEELS" v-model="entry.feels" multiple/>
        <TagChips label="Worse with" :options="AILMENT.WORSE_WITH" v-model="entry.worseWith" multiple/>
        <TagChips label="Helped" :options="AILMENT.HELPED" v-model="entry.helped" multiple/>
        <ExercisePicker label="Exercise that flares it up (if any)" v-model="entry.idExercise"/>
        <div class="d-flex flex-column">
            <span class="label">Dance move that flares it up (if any)</span>
            <input class="textbox" v-model="entry.danceMove" placeholder="e.g. Relevé in fifth"/>
        </div>
        <textarea class="textarea note" v-model="entry.note" placeholder="Note" rows="3"></textarea>
        <label class="pt-visit d-flex align-items-center gap-1">
            <input type="checkbox" v-model="entry.isPTVisit"/> PT visit (note what your therapist said)
        </label>
        <TagChips v-if="!isEdit && !earlier" label="Status" :options="AILMENT.STATUSES" v-model="status" required/>
        <div class="d-flex justify-content-end gap-1">
            <button v-if="isEdit" type="button" class="form-btn danger me-auto" :disabled="isSaving" @click="deleteEntry">Delete</button>
            <button type="button" class="form-btn outline" @click="$emit('cancel')">Cancel</button>
            <button type="button" class="form-btn primary" :disabled="!canSave" @click="save">{{ isEdit ? 'Save' : earlier ? 'Add' : 'Log' }}</button>
        </div>
    </div>
</template>

<script>
import { useAilmentStore } from '../../../store/ailmentStore';
import { AILMENT } from '../../../model/constants';
import { latestEntry, formatEntryDate } from './ailmentUtility';
import TagChips from './TagChips.vue';
import PainScale from './PainScale.vue';
import ExercisePicker from './ExercisePicker.vue';

/* Today's check-in on an ailment, or edit an existing one (pass editEntry), or add an earlier time the spot
   felt off (earlier). Editing and earlier show a date and time instead of the ailment's status */
export default {
    name: 'AilmentLogForm',
    components: { TagChips, PainScale, ExercisePicker },
    props: {
        ailment: Object,
        /* An existing entry to edit */
        editEntry: Object,
        /* A new entry for a time before the ailment started */
        earlier: Boolean,
    },
    emits: ['saved', 'cancel', 'openDetail', 'deleted'],
    setup() {
        return {
            ailmentStore: useAilmentStore()
        };
    },
    data: function () {
        return {
            AILMENT,
            entry: this.editEntry
                ? { ...this.editEntry, feels: [...this.editEntry.feels], worseWith: [...this.editEntry.worseWith],
                    helped: [...this.editEntry.helped], note: this.editEntry.note || "", danceMove: this.editEntry.danceMove || "" }
                : { id: 0, idAilment: this.ailment.id, pain: undefined, feels: [], worseWith: [], helped: [], note: "", isPTVisit: false,
                    idExercise: undefined, danceMove: "" },
            localDateTime: this.editEntry ? toLocalInput(new Date(this.editEntry.dateTime))
                : this.earlier ? toLocalInput(earlierDefault(this.ailment)) : undefined,
            status: this.ailment.status,
            isSaving: false,
        }
    },
    computed: {
        isEdit() {
            return !!this.editEntry;
        },
        lastLogged() {
            let last = latestEntry(this.ailment);
            if (!last) return "Not logged yet";
            return `Last logged ${formatEntryDate(last.dateTime).toLowerCase()}${last.pain != undefined ? ` · ${last.pain}` : ''}`;
        },
        canSave() {
            let e = this.entry;
            if (this.isEdit || this.earlier) return !this.isSaving && !!this.localDateTime;
            return !this.isSaving && (e.pain != undefined || e.note.trim() || e.feels.length || e.worseWith.length
                || e.helped.length || e.isPTVisit || e.idExercise || e.danceMove.trim() || this.status != this.ailment.status);
        }
    },
    methods: {
        async deleteEntry() {
            let what = this.editEntry.idIteration ? 'this earlier time (and its task)' : 'this check-in';
            if (!confirm(`Delete ${what}?`)) return;
            this.isSaving = true;
            let saved = await this.ailmentStore.deleteEntry(this.editEntry.id);
            this.isSaving = false;
            if (saved) this.$emit('deleted', saved);
        },
        async save() {
            this.isSaving = true;
            let saved = this.isEdit
                ? await this.ailmentStore.saveEntry({ ...this.entry, dateTime: new Date(this.localDateTime) })
                : this.earlier
                    ? await this.ailmentStore.saveEntry({ ...this.entry, dateTime: new Date(this.localDateTime) }, undefined, true)
                    : await this.ailmentStore.saveEntry({ ...this.entry, dateTime: new Date() }, this.status);
            this.isSaving = false;
            if (saved) this.$emit('saved', saved);
        }
    },
}

/* Noon the day before the ailment started (or yesterday) */
function earlierDefault(ailment) {
    let date = ailment.startedAt ? ailment.startedAt.toDate() : new Date();
    date.setDate(date.getDate() - 1);
    date.setHours(12, 0, 0, 0);
    return date;
}

/* Date -> "YYYY-MM-DDTHH:mm" in local time, for a datetime-local input */
function toLocalInput(date) {
    let pad = n => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
</script>

<style scoped>
.ailment-log-form {
    gap: 10px;
    text-align: left;
}
.header {
    gap: 6px;
}
.icon-button {
    cursor: pointer;
}
.title {
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
}
.title:hover {
    text-decoration: underline;
}
.label {
    font-size: 11px;
    font-weight: 500;
    color: #6C757D;
    margin-bottom: 4px;
}
.textbox {
    border: 1px solid rgba(0, 0, 0, .12) !important;
    border-radius: 4px;
    padding: 0 8px;
}
.sub, .pt-visit {
    font-size: 11px;
    color: #6C757D;
}
.note {
    border: 1px solid rgba(0, 0, 0, .12) !important;
    border-radius: 4px;
}
</style>
