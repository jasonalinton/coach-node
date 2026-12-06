<template>
    <div class="ailment-form d-flex flex-column">
        <span class="title">{{ ailment.id ? 'Edit ailment' : 'New ailment' }}</span>
        <input class="textbox" v-model="ailment.name" placeholder="Where (e.g. Left knee)" ref="name"/>
        <input class="textbox" v-model="ailment.detail" placeholder="Detail (e.g. Patellar tendon)"/>
        <TagChips label="Side" :options="AILMENT.SIDES" v-model="ailment.side"/>
        <TagChips label="Front / back" :options="surfaces" v-model="ailment.isBack" required/>
        <TagChips label="Type" :options="AILMENT.TYPES" v-model="ailment.type"/>
        <input class="textbox" v-model="ailment.howItHappened" placeholder="How it happened"/>
        <ExercisePicker label="Exercise you were doing (if any)" v-model="ailment.idExercise"/>
        <div class="d-flex flex-column">
            <span class="label">Dance move you were doing (if any)</span>
            <input class="textbox" v-model="ailment.danceMove" placeholder="e.g. Pirouette from fourth"/>
        </div>
        <div class="d-flex flex-column">
            <span class="label">Started</span>
            <input class="textbox date-picker" type="date" v-model="ailment.startedAt"/>
        </div>
        <PainScale v-if="!ailment.id" v-model="pain" label="Pain right now"/>
        <div class="d-flex justify-content-end gap-1">
            <button type="button" class="form-btn outline" @click="$emit('cancel')">Cancel</button>
            <button type="button" class="form-btn primary" :disabled="!canSave" @click="save">{{ ailment.id ? 'Save' : 'Add' }}</button>
        </div>
    </div>
</template>

<script>
import { useAilmentStore } from '../../../store/ailmentStore';
import { AILMENT } from '../../../model/constants';
import TagChips from './TagChips.vue';
import PainScale from './PainScale.vue';
import ExercisePicker from './ExercisePicker.vue';

/* New ailment (prefilled from where the avatar was clicked) or edit an existing one's details */
export default {
    name: 'AilmentForm',
    components: { TagChips, PainScale, ExercisePicker },
    props: {
        initial: Object,
        /* { mapX, mapY, name, side } when the avatar is clicked while the form is open */
        position: Object,
    },
    emits: ['saved', 'cancel'],
    setup() {
        return {
            ailmentStore: useAilmentStore()
        };
    },
    data: function () {
        let today = new Date();
        return {
            AILMENT,
            surfaces: [
                { value: false, text: "Front", description: "On the front of your body. Shown as a solid pin" },
                { value: true, text: "Back", description: "On the back of your body (e.g. lower back, hamstring). Shown as a dashed ring at the same spot" }
            ],
            ailment: {
                id: 0, name: "", detail: "", side: undefined, isBack: false, type: undefined, howItHappened: "",
                startedAt: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`,
                status: "same", mapX: undefined, mapY: undefined, idExercise: undefined, danceMove: "",
                ...this.initial
            },
            pain: undefined,
            isSaving: false,
        }
    },
    mounted: function() {
        this.$refs.name.focus();
    },
    watch: {
        position(position) {
            if (!position) return;
            this.ailment.mapX = position.mapX;
            this.ailment.mapY = position.mapY;
            if (!this.ailment.name.trim()) this.ailment.name = position.name;
            if (!this.ailment.side) this.ailment.side = position.side;
        }
    },
    computed: {
        canSave() {
            return !this.isSaving && this.ailment.name.trim().length > 0;
        }
    },
    methods: {
        async save() {
            this.isSaving = true;
            let { entries, ...ailment } = this.ailment;
            let saved = await this.ailmentStore.saveAilment({ ...ailment, startedAt: ailment.startedAt || null });
            if (saved && !this.ailment.id && this.pain != undefined) {
                saved = await this.ailmentStore.saveEntry({ id: 0, idAilment: saved.id, dateTime: new Date(), pain: this.pain });
            }
            this.isSaving = false;
            if (saved) this.$emit('saved', saved);
        }
    },
}
</script>

<style scoped>
.ailment-form {
    gap: 10px;
    text-align: left;
}
.title {
    font-size: 15px;
    font-weight: 600;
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
</style>
