<template>
    <div ref="root" class="type-multiselect" @keydown.esc.stop="close">
        <button :id="id" type="button" class="form-select form-select-sm toggle" :disabled="disabled"
                :title="disabled ? disabledTitle : summaryTitle"
                aria-haspopup="listbox" :aria-expanded="isOpen" @click="toggle">
            <span class="summary" :class="{ placeholder: selectedIDs.length == 0 }">{{ summary }}</span>
        </button>
        <div v-if="isOpen" class="menu" role="listbox" aria-multiselectable="true">
            <label v-for="option in options" :key="option.id" class="option d-flex flex-row align-items-center"
                   :style="{ paddingLeft: `${10 + option.depth * 16}px` }">
                <input type="checkbox" class="form-check-input" :checked="selectedIDs.includes(option.id)"
                       @change="onToggle(option.id, $event.target.checked)">
                <span class="option-text">{{ option.text }}</span>
            </label>
            <div v-if="options.length == 0" class="empty">No types under this group yet</div>
        </div>
    </div>
</template>

<script>
/** Checkbox dropdown of every descendant of one type. Emits each toggle; the parent saves it */
export default {
    name: 'TypeMultiSelect',
    props: {
        id: String,
        rootID: { type: Number, required: true },
        typesByParent: { type: Object, required: true }, // universalStore.typesByParent
        selectedIDs: { type: Array, default: () => [] },
        disabled: Boolean,
        disabledTitle: String
    },
    emits: ['toggle'],
    data: function() {
        return {
            isOpen: false
        }
    },
    computed: {
        // Depth-first, so each type sits right under its parent, indented by depth
        options() {
            let options = [];
            let visit = (parentID, depth) => {
                (this.typesByParent[parentID] || []).forEach(type => {
                    options.push({ id: type.id, text: type.text, depth });
                    visit(type.id, depth + 1);
                });
            };
            visit(this.rootID, 0);
            return options;
        },
        selectedTexts() {
            return this.options.filter(option => this.selectedIDs.includes(option.id)).map(option => option.text);
        },
        summary() {
            if (this.selectedTexts.length == 0) return 'None';
            if (this.selectedTexts.length == 1) return this.selectedTexts[0];
            return `${this.selectedTexts.length} selected`;
        },
        summaryTitle() {
            return this.selectedTexts.join(', ');
        }
    },
    methods: {
        toggle() {
            if (this.isOpen) {
                this.close();
            } else {
                this.isOpen = true;
                document.addEventListener('mousedown', this.onDocumentMousedown);
            }
        },
        close() {
            this.isOpen = false;
            document.removeEventListener('mousedown', this.onDocumentMousedown);
        },
        onDocumentMousedown(event) {
            if (!this.$refs.root.contains(event.target)) {
                this.close();
            }
        },
        onToggle(typeID, isChecked) {
            this.$emit('toggle', { typeID, isChecked });
        }
    },
    unmounted() {
        document.removeEventListener('mousedown', this.onDocumentMousedown);
    }
}
</script>

<style scoped>
.type-multiselect {
    position: relative;
}

.toggle {
    width: 160px;
    text-align: left;
    line-height: normal;
}

.summary {
    display: block;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
}

.summary.placeholder {
    color: #6C757D;
}

.menu {
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
    z-index: 1000;
    min-width: 100%;
    width: max-content;
    max-width: 280px;
    max-height: 280px;
    overflow-y: auto;
    padding: 4px 0;
    background-color: white;
    border: 1px solid #CED4DA;
    border-radius: 6px;
    box-shadow: 0 4px 14px rgba(0, 0, 0, .14);
    text-align: left;
    line-height: normal;
}

.option {
    gap: 8px;
    padding: 5px 12px 5px 10px;
    font-size: 14px;
    cursor: pointer;
    white-space: nowrap;
}

.option:hover {
    background-color: var(--hover-gray);
}

.option .form-check-input {
    margin: 0;
    flex-shrink: 0;
}

.empty {
    padding: 5px 12px;
    font-size: 13px;
    color: #6C757D;
    white-space: nowrap;
}
</style>
