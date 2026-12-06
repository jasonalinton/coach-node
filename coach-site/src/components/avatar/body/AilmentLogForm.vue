<template>
    <div class="ailment-log-form d-flex flex-column">
        <div class="header d-flex align-items-center">
            <img class="icon-button" src="/icon/previous.png" width="16" height="16" @click="$emit('cancel')"/>
            <div class="d-flex flex-column">
                <span class="title" @click="$emit('openDetail', ailment.id)">{{ ailment.name }}</span>
                <span class="sub">{{ lastLogged }}</span>
            </div>
        </div>
        <PainScale v-model="entry.pain"/>
        <TagChips label="Feels like" :options="AILMENT.FEELS" v-model="entry.feels" multiple/>
        <TagChips label="Worse with" :options="AILMENT.WORSE_WITH" v-model="entry.worseWith" multiple/>
        <TagChips label="Helped" :options="AILMENT.HELPED" v-model="entry.helped" multiple/>
        <textarea class="textarea note" v-model="entry.note" placeholder="Note" rows="3"></textarea>
        <label class="pt-visit d-flex align-items-center gap-1">
            <input type="checkbox" v-model="entry.isPTVisit"/> PT visit (note what your therapist said)
        </label>
        <TagChips label="Status" :options="AILMENT.STATUSES" v-model="status" required/>
        <div class="d-flex justify-content-end gap-1">
            <button type="button" class="form-btn outline" @click="$emit('cancel')">Cancel</button>
            <button type="button" class="form-btn primary" :disabled="!canSave" @click="save">Log</button>
        </div>
    </div>
</template>

<script>
import { useAilmentStore } from '../../../store/ailmentStore';
import { AILMENT } from '../../../model/constants';
import { latestEntry, formatEntryDate } from './ailmentUtility';
import TagChips from './TagChips.vue';
import PainScale from './PainScale.vue';

/* Today's check-in on an ailment */
export default {
    name: 'AilmentLogForm',
    components: { TagChips, PainScale },
    props: {
        ailment: Object,
    },
    emits: ['saved', 'cancel', 'openDetail'],
    setup() {
        return {
            ailmentStore: useAilmentStore()
        };
    },
    data: function () {
        return {
            AILMENT,
            entry: { id: 0, idAilment: this.ailment.id, pain: undefined, feels: [], worseWith: [], helped: [], note: "", isPTVisit: false },
            status: this.ailment.status,
            isSaving: false,
        }
    },
    computed: {
        lastLogged() {
            let last = latestEntry(this.ailment);
            if (!last) return "Not logged yet";
            return `Last logged ${formatEntryDate(last.dateTime).toLowerCase()}${last.pain != undefined ? ` · ${last.pain}` : ''}`;
        },
        canSave() {
            let e = this.entry;
            return !this.isSaving && (e.pain != undefined || e.note.trim() || e.feels.length || e.worseWith.length
                || e.helped.length || e.isPTVisit || this.status != this.ailment.status);
        }
    },
    methods: {
        async save() {
            this.isSaving = true;
            let saved = await this.ailmentStore.saveEntry({ ...this.entry, dateTime: new Date() }, this.status);
            this.isSaving = false;
            if (saved) this.$emit('saved', saved);
        }
    },
}
</script>

<style scoped>
.ailment-log-form {
    gap: 10px;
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
.sub, .pt-visit {
    font-size: 11px;
    color: #6C757D;
}
.note {
    border: 1px solid rgba(0, 0, 0, .12) !important;
    border-radius: 4px;
}
</style>
