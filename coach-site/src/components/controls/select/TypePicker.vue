<template>
    <div ref="root" class="type-picker" @keydown.esc.stop="close">
        <button :id="id" type="button" class="form-select form-select-sm toggle" :disabled="disabled"
                :title="disabled ? disabledTitle : summaryTitle"
                aria-haspopup="listbox" :aria-expanded="isOpen" @click="toggle">
            <span class="summary" :class="{ placeholder: selectedIDs.length == 0 }">{{ summary }}</span>
        </button>
        <div v-if="isOpen" class="menu" role="listbox" :aria-multiselectable="multiple">
            <div v-if="isSearchShown" class="search">
                <input ref="search" v-model="searchText" type="text" class="textbox search-box" placeholder="Search types">
            </div>
            <!-- Single: clears the pick -->
            <div v-if="!multiple && !searchText" class="option none" :class="{ selected: selectedIDs.length == 0 }"
                 role="option" :aria-selected="selectedIDs.length == 0" @click="pick(null)">
                <span class="check-mark"><i v-if="selectedIDs.length == 0" class="fa-solid fa-check"></i></span>
                <span class="option-text">{{ placeholder }}</span>
            </div>
            <template v-for="option in visibleOptions" :key="option.id">
                <div class="option" :class="{ selected: !multiple && isSelected(option.id), root: option.isRoot }"
                     :style="{ paddingLeft: `${10 + (searchText ? 0 : option.depth) * 16}px` }"
                     role="option" :aria-selected="isSelected(option.id)" @click="onOptionClick(option.id)">
                    <input v-if="multiple" type="checkbox" class="form-check-input" tabindex="-1"
                           :checked="isSelected(option.id)" @click.prevent>
                    <span v-else class="check-mark"><i v-if="isSelected(option.id)" class="fa-solid fa-check"></i></span>
                    <span class="option-text">{{ option.text }}</span>
                    <span v-if="searchText && option.parentText" class="hint">in {{ option.parentText }}</span>
                </div>
                <div v-if="option.isRoot && !searchText && visibleOptions.length > 1" class="divider"></div>
            </template>
            <div v-if="visibleOptions.length == 0" class="empty">{{ searchText ? 'No types match' : 'No types here yet' }}</div>
        </div>
    </div>
</template>

<script>
import { useUniversalStore } from '@/store/universalStore';

/** A dropdown over one branch of the Type tree.
 *  Single: v-model is an id (or null), picking closes the menu. Multiple: v-model is an array of ids,
 *  the menu stays open and each tick also emits "toggle" so a parent can save just that change */
export default {
    name: 'TypePicker',
    props: {
        id: String,
        rootID: { type: Number, required: true },
        modelValue: { type: [Number, Array], default: null },
        multiple: Boolean,
        depth: { type: String, default: 'children' }, // 'children' | 'descendants'
        showRoot: Boolean,                              // the root itself is an option, listed first
        ignoreIDs: { type: Array, default: () => [] },  // left out, along with everything under them
        extraIDs: { type: Array, default: () => [] },   // types from elsewhere in the tree, listed after the branch
        placeholder: { type: String, default: 'None' },
        disabled: Boolean,
        disabledTitle: String,
        searchThreshold: { type: Number, default: 10 }  // more options than this shows a search box
    },
    emits: ['update:modelValue', 'toggle'],
    data: function() {
        return {
            universalStore: useUniversalStore(),
            isOpen: false,
            searchText: ''
        }
    },
    computed: {
        typesByParent() {
            return this.universalStore.typesByParent;
        },
        rootType() {
            return this.universalStore.types.find(type => type.id == this.rootID);
        },
        // Depth first, so each type sits right under its parent
        options() {
            let options = [];
            let baseDepth = 0;
            if (this.showRoot && this.rootType) {
                options.push({ id: this.rootType.id, text: this.rootType.text, depth: 0, parentText: null, isRoot: true });
                baseDepth = 1;
            }
            let visit = (parent, depth) => {
                (this.typesByParent[parent.id] || []).forEach(type => {
                    if (this.ignoreIDs.includes(type.id)) return;
                    options.push({ id: type.id, text: type.text, depth,
                                   parentText: (parent.id == this.rootID) ? null : parent.text, isRoot: false });
                    if (this.depth == 'descendants') {
                        visit(type, depth + 1);
                    }
                });
            };
            visit(this.rootType || { id: this.rootID, text: '' }, baseDepth);
            this.extraIDs
                .filter(id => !this.ignoreIDs.includes(id) && !options.some(option => option.id == id))
                .forEach(id => {
                    let type = this.universalStore.types.find(type => type.id == id);
                    if (!type) return;
                    let parent = this.universalStore.types.find(x => x.id == type.parentID);
                    options.push({ id: type.id, text: type.text, depth: baseDepth, parentText: parent?.text || null, isRoot: false });
                });
            return options;
        },
        visibleOptions() {
            let search = this.searchText.trim().toLowerCase();
            if (!search) return this.options;
            return this.options.filter(option => option.text.toLowerCase().includes(search));
        },
        isSearchShown() {
            return this.options.length > this.searchThreshold;
        },
        selectedIDs() {
            if (this.multiple) return this.modelValue || [];
            return (this.modelValue != null) ? [this.modelValue] : [];
        },
        // Picked types in tree order. One picked outside this list (e.g. ignored) still shows its name
        selectedTexts() {
            let texts = this.options.filter(option => this.selectedIDs.includes(option.id)).map(option => option.text);
            this.selectedIDs
                .filter(id => !this.options.some(option => option.id == id))
                .forEach(id => {
                    let type = this.universalStore.types.find(type => type.id == id);
                    if (type) texts.push(type.text);
                });
            return texts;
        },
        summary() {
            if (this.selectedTexts.length == 0) return this.placeholder;
            if (this.selectedTexts.length == 1) return this.selectedTexts[0];
            return `${this.selectedTexts.length} selected`;
        },
        summaryTitle() {
            return this.selectedTexts.join(', ');
        }
    },
    methods: {
        isSelected(typeID) {
            return this.selectedIDs.includes(typeID);
        },
        toggle() {
            if (this.isOpen) {
                this.close();
            } else {
                this.open();
            }
        },
        open() {
            this.isOpen = true;
            this.searchText = '';
            document.addEventListener('mousedown', this.onDocumentMousedown);
            this.$nextTick(() => this.$refs.search?.focus());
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
        onOptionClick(typeID) {
            if (this.multiple) {
                let isChecked = !this.isSelected(typeID);
                let ids = isChecked ? [...this.selectedIDs, typeID] : this.selectedIDs.filter(id => id != typeID);
                this.$emit('update:modelValue', ids);
                this.$emit('toggle', { typeID, isChecked });
            } else {
                this.pick(typeID);
            }
        },
        pick(typeID) {
            if (typeID != this.modelValue) {
                this.$emit('update:modelValue', typeID);
            }
            this.close();
        }
    },
    unmounted() {
        document.removeEventListener('mousedown', this.onDocumentMousedown);
    }
}
</script>

<style scoped>
.type-picker {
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
    max-width: 300px;
    max-height: 360px;
    overflow-y: auto;
    padding: 4px 0;
    background-color: white;
    border: 1px solid #CED4DA;
    border-radius: 6px;
    box-shadow: 0 4px 14px rgba(0, 0, 0, .14);
    text-align: left;
    line-height: normal;
}

.search {
    position: sticky;
    top: -4px;
    padding: 4px 8px 6px;
    background-color: white;
}

.search-box {
    width: 100%;
    height: 28px;
    padding: 0 8px;
    font-size: 13px;
    border: 1px solid #DEE2E6;
    border-radius: 4px;
}

.search-box:focus {
    outline: none;
    border-color: #86B7FE;
}

.option {
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 8px;
    padding: 5px 12px 5px 10px;
    font-size: 14px;
    cursor: pointer;
    white-space: nowrap;
}

.option:hover {
    background-color: var(--hover-gray);
}

.option.selected {
    background-color: #EFF6FC;
}

.option.none .option-text {
    color: #6C757D;
}

.option.root .option-text {
    font-weight: 600;
}

.option .form-check-input {
    margin: 0;
    flex-shrink: 0;
    pointer-events: none;
}

.check-mark {
    width: 14px;
    flex-shrink: 0;
    font-size: 12px;
    color: #0D6EFD;
}

.hint {
    margin-left: auto;
    padding-left: 12px;
    font-size: 12px;
    color: #6C757D;
}

.divider {
    height: 1px;
    margin: 4px 0;
    background-color: #E9ECEF;
}

.empty {
    padding: 5px 12px;
    font-size: 13px;
    color: #6C757D;
    white-space: nowrap;
}
</style>
