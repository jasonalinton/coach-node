<template>
    <div class="block-picker" @keydown.esc.stop="$emit('close')">
        <div class="search d-flex flex-row align-items-center">
            <input ref="search" type="text" placeholder="Search todos" v-model.trim="search"
                   @keyup.enter="onEnter"/>
            <span class="esc">esc</span>
        </div>
        <div class="list">
            <template v-if="selectedMatches.length > 0">
                <div class="group-head">{{ search ? 'Matches in this block' : `In this block · ${selectedIDs.length}` }}</div>
                <button v-for="todo in selectedMatches" :key="todo.id" class="option d-flex flex-row align-items-center" type="button"
                        @click="$emit('toggle', todo.id)">
                    <span class="checkbox checked">✓</span>
                    <span class="name checked flex-grow-1 text-start">{{ todo.text }}</span>
                    <span class="meta">{{ metaText(todo) }}</span>
                </button>
            </template>
            <template v-if="shownOthers.length > 0">
                <div class="group-head">{{ search ? 'Other matches' : 'Other todos' }}</div>
                <button v-for="todo in shownOthers" :key="todo.id" class="option d-flex flex-row align-items-center" type="button"
                        @click="$emit('toggle', todo.id)">
                    <span class="checkbox"></span>
                    <span class="name flex-grow-1 text-start">{{ todo.text }}</span>
                    <span class="meta">{{ metaText(todo) }}</span>
                </button>
            </template>
            <div v-if="hiddenCount > 0" class="note">{{ hiddenCount }} more. Type to find them.</div>
            <div v-if="search && matches.length == 0" class="note">No todo named “{{ search }}”.</div>
        </div>
        <div class="footer d-flex flex-row align-items-center">
            <span class="selected-count">{{ selectedIDs.length }} selected</span>
            <button class="done ms-auto" type="button" @click="$emit('close')">Done</button>
        </div>
    </div>
</template>

<script>
// Unfiltered lists are long; show this many until a search narrows them
const MAX_SHOWN = 50;

/* Picks the todos always included in a block routine's blocks: this block's todos first (in its order), then every
 * other todo. Typing filters both. Same look and behavior as the type picker */
export default {
    name: 'BlockTodoPicker',
    props: {
        todos: { type: Array, default: () => [] },        // [{ id, text, typeID, timeEstimate }]
        selectedIDs: { type: Array, default: () => [] },
        typeOptions: { type: Array, default: () => [] },  // [{ id, text }], to show each todo's type
        defaultMinutes: { type: Number, default: 15 },
    },
    emits: ['toggle', 'close'],
    data: function() {
        return {
            search: '',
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
            let todos = this.todos.filter(todo => !todo.isDeleted);
            return search ? todos.filter(todo => todo.text?.toLowerCase().includes(search)) : todos;
        },
        selectedMatches() {
            return this.selectedIDs.map(id => this.matches.find(todo => todo.id == id)).filter(todo => todo);
        },
        otherMatches() {
            return this.matches.filter(todo => !this.selectedIDs.includes(todo.id))
                .sort((a, b) => (a.text || '').localeCompare(b.text || ''));
        },
        shownOthers() {
            return this.otherMatches.slice(0, MAX_SHOWN);
        },
        hiddenCount() {
            return this.otherMatches.length - this.shownOthers.length;
        },
    },
    methods: {
        metaText(todo) {
            let type = this.typeOptions.find(type => type.id == todo.typeID);
            let minutes = todo.timeEstimate || this.defaultMinutes;
            let time = minutes >= 60 ? `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ''}` : `${minutes}m`;
            return type ? `${type.text} · ${time}` : time;
        },
        onEnter() {
            if (this.otherMatches.length == 1 && this.selectedMatches.length == 0) this.$emit('toggle', this.otherMatches[0].id);
        },
    },
}
</script>

<style scoped src="./blockPicker.css"></style>
