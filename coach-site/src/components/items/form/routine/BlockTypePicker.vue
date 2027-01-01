<template>
    <div class="block-picker" @keydown.esc.stop="$emit('close')">
        <div class="search d-flex flex-row align-items-center">
            <input ref="search" type="text" placeholder="Search or create a type" v-model.trim="search"
                   @keyup.enter="onEnter"/>
            <span class="esc">esc</span>
        </div>
        <div class="list">
            <template v-if="createText">
                <div class="group-head">No type named “{{ search }}”</div>
                <button class="create-row d-flex flex-row align-items-center" type="button" :disabled="isCreating" @click="create">
                    <span class="plus">+</span>
                    <span class="flex-grow-1 text-start">Create “{{ createText }}” and add it here</span>
                    <span class="key">Enter</span>
                </button>
            </template>
            <template v-if="selectedMatches.length > 0">
                <div class="group-head">{{ search ? 'Matches in this block' : `In this block · ${selectedIDs.length}` }}</div>
                <button v-for="type in selectedMatches" :key="type.id" class="option d-flex flex-row align-items-center" type="button"
                        @click="$emit('toggle', type.id)">
                    <span class="checkbox checked">✓</span>
                    <span class="name checked flex-grow-1 text-start">{{ type.text }}<span v-if="type.path" class="path"> · {{ type.path }}</span></span>
                    <span class="meta">{{ countText(type.id) }}</span>
                </button>
            </template>
            <template v-if="otherMatches.length > 0">
                <div class="group-head">{{ search ? 'Other matches' : 'Other types' }}</div>
                <button v-for="type in otherMatches" :key="type.id" class="option d-flex flex-row align-items-center" type="button"
                        @click="$emit('toggle', type.id)">
                    <span class="checkbox"></span>
                    <span class="name flex-grow-1 text-start">{{ type.text }}<span v-if="type.path" class="path"> · {{ type.path }}</span></span>
                    <span class="meta">{{ countText(type.id) }}</span>
                </button>
            </template>
            <div v-if="createText" class="note">A new type has no todos yet. Give todos this type and they’ll show up in this block.</div>
        </div>
        <div class="footer d-flex flex-row align-items-center">
            <span class="selected-count">{{ selectedIDs.length }} selected</span>
            <button class="done ms-auto" type="button" @click="$emit('close')">Done</button>
        </div>
    </div>
</template>

<script>
import { TYPE } from '../../../../model/constants';

/* Picks a block routine's types: this block's types first, then every other block type (TYPE.EVENT_BLOCK's descendants).
 * Typing filters both; when no type has that exact name, the top row creates it (under TYPE.EVENT_BLOCK) and adds it */
export default {
    name: 'BlockTypePicker',
    props: {
        options: { type: Array, default: () => [] },      // [{ id, text, path }], path: its parents for nested types
        selectedIDs: { type: Array, default: () => [] },
        todoCounts: { type: Object, default: () => ({}) }, // typeID -> number of todos with that type
        universalStore: { type: Object, default: undefined },
    },
    emits: ['toggle', 'close'],
    data: function() {
        return {
            search: '',
            isCreating: false,
        }
    },
    mounted() {
        this.$nextTick(() => {
            // It opens below its button; scroll the form so all of it shows instead of running under the footer
            this.$el.scrollIntoView?.({ block: 'nearest' });
            this.$refs.search?.focus({ preventScroll: true });
        });
    },
    computed: {
        matches() {
            let search = this.search.toLowerCase();
            return search ? this.options.filter(type => type.text.toLowerCase().includes(search)) : this.options;
        },
        selectedMatches() {
            // In the block's own order
            return this.selectedIDs.map(id => this.matches.find(type => type.id == id)).filter(type => type);
        },
        otherMatches() {
            return this.matches.filter(type => !this.selectedIDs.includes(type.id));
        },
        createText() {
            if (!this.search) return '';
            let exists = this.options.some(type => type.text.toLowerCase() == this.search.toLowerCase());
            return exists ? '' : this.search;
        },
    },
    methods: {
        countText(typeID) {
            let count = this.todoCounts[typeID] || 0;
            return `${count} ${count == 1 ? 'todo' : 'todos'}`;
        },
        async create() {
            if (!this.createText || !this.universalStore || this.isCreating) return;
            this.isCreating = true;
            try {
                let type = await this.universalStore.saveType({ parentID: TYPE.EVENT_BLOCK, text: this.createText });
                if (type?.id) this.$emit('toggle', type.id);
                this.search = '';
            } finally {
                this.isCreating = false;
            }
        },
        onEnter() {
            if (this.createText) this.create();
            else if (this.otherMatches.length == 1 && this.selectedMatches.length == 0) this.$emit('toggle', this.otherMatches[0].id);
        },
    },
}
</script>

<style scoped src="./blockPicker.css"></style>

<style scoped>
.path {
    font-weight: 400;
    color: #adb5bd;
}
</style>
