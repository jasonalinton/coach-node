<template>
    <form class="type-form" @submit.prevent="save" @keydown.esc.stop="$emit('cancel')">
        <div class="d-flex flex-row gap-3">
            <div class="field flex-grow-1">
                <label class="control-label" :for="`type-form-${uid}-text`">Name</label>
                <input ref="text" :id="`type-form-${uid}-text`" class="textbox field-input" type="text" maxlength="191"
                       v-model="draft.text" placeholder="Name">
            </div>
            <div class="field alt-text">
                <label class="control-label" :for="`type-form-${uid}-alt`">Alt text</label>
                <input :id="`type-form-${uid}-alt`" class="textbox field-input" type="text" maxlength="191"
                       v-model="draft.altText" placeholder="Optional short label">
            </div>
        </div>
        <div class="field">
            <label class="control-label" :for="`type-form-${uid}-description`">Description</label>
            <textarea :id="`type-form-${uid}-description`" class="textarea field-input" rows="2" maxlength="191"
                      v-model="draft.description" placeholder="What this type means and when to use it"></textarea>
        </div>
        <div class="d-flex flex-row align-items-end gap-2">
            <div class="field parent">
                <label class="control-label" :for="`type-form-${uid}-parent`">Group (parent)</label>
                <select :id="`type-form-${uid}-parent`" class="select field-input" v-model="draft.parentID">
                    <option v-for="option in parentOptions" :key="option.id" :value="option.id">{{ option.label }}</option>
                </select>
            </div>
            <div class="flex-grow-1"></div>
            <button type="button" class="form-btn outline" @click="$emit('cancel')">Cancel</button>
            <button type="submit" class="form-btn primary" :disabled="!canSave">{{ isNew ? 'Add type' : 'Save' }}</button>
        </div>
    </form>
</template>

<script>
let nextUid = 1;

/** Name, alt text, description and parent of one type. Emits the edited copy; the parent saves it */
export default {
    name: 'TypeForm',
    props: {
        type: Object,          // { id (0 when new), parentID, text, altText, description }
        parentOptions: Array,  // [{ id, label }], the types this one can be moved under
        isSaving: Boolean
    },
    emits: ['save', 'cancel'],
    data: function() {
        return {
            uid: nextUid++,
            draft: {
                id: this.type.id || 0,
                parentID: this.type.parentID,
                text: this.type.text || '',
                altText: this.type.altText || '',
                description: this.type.description || ''
            }
        }
    },
    computed: {
        isNew() {
            return !this.draft.id;
        },
        canSave() {
            return !this.isSaving && this.draft.text.trim().length > 0;
        }
    },
    methods: {
        save() {
            if (!this.canSave) return;
            this.$emit('save', { ...this.draft });
        }
    },
    mounted() {
        this.$refs.text.focus();
    }
}
</script>

<style scoped>
.type-form {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px;
    margin: 6px 0;
    background-color: #F8FAFD;
    border: 1px solid var(--pill-background-selected);
    border-radius: 6px;
}

.field {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
}

.field .control-label {
    padding: 0;
}

.field-input {
    background-color: white;
}

/* Keeps the inputs visible at rest; the global textbox border is transparent until hover */
.field-input:not(:focus):not(:hover) {
    border-color: rgba(0, 0, 0, .15) !important;
}

.alt-text {
    width: 180px;
}

.parent {
    width: 220px;
}

.select {
    height: 28px;
}
</style>
