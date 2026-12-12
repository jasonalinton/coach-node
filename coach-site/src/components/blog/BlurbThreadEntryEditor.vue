<template>
    <div class="thread-entry" :class="{ 'is-new': isNew }">
        <!-- Date chip: edits the entry's datetime; saving re-sorts the thread by date -->
        <div class="entry-delimiter">
            <label class="datetime-chip">
                <span v-if="isNew" class="chip-label">Now</span>
                <input type="datetime-local" v-model="datetimeInput" aria-label="Entry date and time"/>
            </label>
            <div class="rule"></div>
        </div>
        <EditorJS class="entry-editor" :class="{ dirty: isDirty }" v-model="json"
                  :placeholder="isNew ? 'Continue this thought...' : ''"/>
        <div class="entry-actions">
            <span class="btn-remove" @click="remove">Remove</span>
            <span class="btn-save" :class="{ disabled: !canSave }" @click="save">Save</span>
        </div>
    </div>
</template>

<script>
import moment from 'moment';
import EditorJS from '../controls/input/EditorJS.vue';
import { extractPlainText, isEmptyOutputData, legacyTextToOutputData } from '../../../utility/editorjsUtility';

const INPUT_FORMAT = 'YYYY-MM-DDTHH:mm';

/* One blurb in a thread, edited on its own inside BlurbForm: its own editor, date, Save and Remove.
 * With `entry` it edits that blurb; without, it's a new entry added to the thread of `idThreadBlurb`. */
export default {
    name: 'BlurbThreadEntryEditor',
    components: { EditorJS },
    props: {
        entry: { type: Object, default: undefined },
        idThreadBlurb: { type: Number, default: undefined },
    },
    emits: ['close'],
    data: function () {
        return {
            universalStore: undefined,
            json: null,
            datetimeInput: '',
            originalBlocks: '',
            originalDatetimeInput: '',
            isSaving: false,
        }
    },
    created: async function() {
        let universalStore = await import('@/store/universalStore');
        this.universalStore = universalStore.useUniversalStore();
        this.init();
    },
    computed: {
        isNew() {
            return !this.entry;
        },
        isDirty() {
            if (this.isNew) return !isEmptyOutputData(this.json);
            return JSON.stringify(this.json?.blocks ?? []) != this.originalBlocks
                || this.datetimeInput != this.originalDatetimeInput;
        },
        canSave() {
            return this.isDirty && !isEmptyOutputData(this.json) && !!this.datetimeInput && !this.isSaving;
        },
    },
    methods: {
        init() {
            if (this.entry) {
                this.json = this.entry.json ? JSON.parse(this.entry.json) : legacyTextToOutputData(this.entry.text);
                this.datetimeInput = moment(this.entry.datetime).format(INPUT_FORMAT);
            } else {
                this.json = null;
                this.datetimeInput = moment().format(INPUT_FORMAT);
            }
            this.originalBlocks = JSON.stringify(this.json?.blocks ?? []);
            this.originalDatetimeInput = this.datetimeInput;
        },
        // The entry's own datetime when the chip wasn't changed, so saving doesn't drop its seconds
        selectedDatetime() {
            if (this.entry && this.datetimeInput == this.originalDatetimeInput) return new Date(this.entry.datetime);
            return moment(this.datetimeInput, INPUT_FORMAT).toDate();
        },
        async save() {
            if (!this.canSave || !this.universalStore) return;
            this.isSaving = true;
            try {
                let text = extractPlainText(this.json);
                let json = JSON.stringify(this.json);
                if (this.isNew) {
                    await this.universalStore.addThreadEntry(this.idThreadBlurb, this.selectedDatetime(), text, json);
                    this.$emit('close');
                } else {
                    await this.universalStore.updateBlurb(this.entry.id, undefined, [], [], text, undefined,
                        this.selectedDatetime(), [], [], json);
                    this.originalBlocks = JSON.stringify(this.json?.blocks ?? []);
                    this.originalDatetimeInput = this.datetimeInput;
                }
            } finally {
                this.isSaving = false;
            }
        },
        async remove() {
            if (this.isNew) {
                this.$emit('close');
                return;
            }
            if (!window.confirm('Remove this entry from the thread? It will be deleted.')) return;
            await this.universalStore.removeThreadEntry(this.entry.id);
        },
    },
    watch: {
        // A saved change arriving from the server refreshes the entry, unless it's being edited here
        entry(newEntry, oldEntry) {
            if (!newEntry || this.isDirty) return;
            if (newEntry.json != oldEntry?.json || newEntry.datetime != oldEntry?.datetime) this.init();
        },
    },
}
</script>

<style scoped>
.thread-entry {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.entry-delimiter {
    display: flex;
    align-items: center;
    gap: 10px;
}

.rule {
    flex: 1;
    height: 1px;
    background-color: #e5e7eb;
}

.datetime-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    padding: 2px 8px;
    border: 1px solid #e5e7eb;
    border-radius: 6px;
    background-color: white;
    cursor: pointer;
}

.datetime-chip input {
    border: none;
    outline: none;
    padding: 0;
    background: transparent;
    font-size: 12px;
    font-weight: 500;
    color: #6b7280;
    cursor: pointer;
}

.is-new .datetime-chip {
    background-color: #e0f2f1;
    border-color: #80cbc4;
}

.is-new .datetime-chip input,
.chip-label {
    color: #00897b;
    font-size: 12px;
    font-weight: 600;
}

.is-new .rule {
    background-color: #b2dfdb;
}

.entry-editor {
    min-height: 96px;
    padding: 12px 16px;
    background-color: white;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    font-size: 15px;
    color: #1a1c1e;
}

.entry-editor.dirty,
.is-new .entry-editor {
    border-color: #00897b;
}

.entry-actions {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 8px;
}

.btn-remove {
    cursor: pointer;
    padding: 4px 10px;
    font-size: 13px;
    font-weight: 600;
    color: #6b7280;
}

.btn-save {
    cursor: pointer;
    padding: 4px 12px;
    border-radius: 999px;
    background-color: #00897b;
    color: white;
    font-size: 13px;
    font-weight: bold;
}

.btn-save.disabled {
    background-color: #9ca3af;
    cursor: default;
    pointer-events: none;
}
</style>
