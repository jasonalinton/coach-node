<template>
    <!-- Figma: Blurbs rethink (v4) / Link popover -->
    <div class="link-popover d-flex flex-column" @keydown="onKeydown">
        <label class="search d-flex align-items-center">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#6B7280" stroke-width="1.17"
                 stroke-linecap="round"><circle cx="6.42" cy="6.42" r="4.67"/><path d="M12.25 12.25L9.74 9.74"/></svg>
            <input ref="search" v-model="searchTerm" type="text" placeholder="Search to link…" spellcheck="false" />
            <span class="hint">or #ID</span>
        </label>
        <div class="filters d-flex flex-wrap">
            <button v-for="filter in FILTERS" :key="filter.id" type="button" class="filter"
                    :class="{ active: filterID == filter.id }" @click="filterID = filter.id">{{ filter.text }}</button>
        </div>
        <div class="results d-flex flex-column">
            <div v-for="(result, index) in results" :key="result.key" class="result d-flex align-items-center"
                 :class="{ highlighted: index == highlightIndex }"
                 @mouseenter="highlightIndex = index" @mousedown.prevent @click="toggle(result)">
                <span class="type-icon d-flex" :style="{ backgroundColor: result.kind.color + '1A' }"
                      v-html="result.icon"></span>
                <span class="text d-flex flex-column">
                    <span class="name">{{ result.text }}</span>
                    <span class="sub">{{ result.typeText }} · #{{ result.id }}</span>
                </span>
                <svg v-if="isLinked(result)" class="check" width="16" height="16" viewBox="0 0 16 16" fill="none"
                     stroke="#3B99FC" stroke-width="1.33" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M13.33 4L6 11.33L2.67 8"/></svg>
            </div>
            <span v-if="!results.length" class="empty">No matches</span>
        </div>
        <div class="popover-footer d-flex justify-content-between">
            <span class="keys">↑↓ move · ↵ link · esc close</span>
            <span v-if="mappings.length" class="linked-count">{{ mappings.length }} linked</span>
        </div>
    </div>
</template>

<script>
import { BLURB_MAPPING_TYPE } from '../../../../../model/constants';
import { linkIconSvg, linkKind, mappingKey, mappingTypeText } from './blurbUtility';

const T = BLURB_MAPPING_TYPE;

// Item types the popover can search; their stores are loaded app-wide
const SOURCES = [
    { mappingType: T.GOAL, store: 'goalStore' },
    { mappingType: T.TODO, store: 'todoStore' },
    { mappingType: T.METRIC, store: 'metricStore' },
];

const FILTERS = [
    { id: 'all', text: 'All' },
    { id: T.GOAL, text: 'Goals' },
    { id: T.TODO, text: 'Todos' },
    { id: T.METRIC, text: 'Metrics' },
];

const MAX_RESULTS = 8;

export default {
    name: 'BlurbLinkPopover',
    emits: ['toggle', 'close'],
    props: {
        stores: Object,
        // The draft's current links: [{ mappingType, idEntity }]
        mappings: { type: Array, default: () => [] },
        // A link not offered, e.g. the item whose form this is: { mappingType, idEntity }
        exclude: Object,
    },
    data: function () {
        return {
            FILTERS,
            searchTerm: '',
            filterID: 'all',
            highlightIndex: 0,
        }
    },
    mounted() {
        this.$refs.search.focus();
    },
    watch: {
        searchTerm() { this.highlightIndex = 0; },
        filterID() { this.highlightIndex = 0; },
    },
    computed: {
        results() {
            if (!this.stores?.goalStore) return [];
            let term = this.searchTerm.trim().toLowerCase();
            let idTerm = term.startsWith('#') ? Number(term.slice(1)) : undefined;
            let excludeKey = this.exclude ? mappingKey(this.exclude) : undefined;

            let results = [];
            SOURCES.filter(source => this.filterID == 'all' || this.filterID == source.mappingType).forEach(source => {
                let kind = linkKind(source.mappingType);
                this.stores[source.store].getItems().forEach(item => {
                    let key = mappingKey({ mappingType: source.mappingType, idEntity: item.id });
                    if (key == excludeKey) return;
                    let text = item.text ?? '';
                    let matches = (idTerm !== undefined) ? item.id == idTerm : text.toLowerCase().includes(term);
                    if (!matches) return;
                    results.push({
                        key, kind, text,
                        id: item.id,
                        mappingType: source.mappingType,
                        typeText: mappingTypeText(source.mappingType),
                        icon: linkIconSvg(kind, 14),
                        // Prefix matches first
                        rank: (term && !text.toLowerCase().startsWith(term)) ? 1 : 0,
                    });
                });
            });
            // With no search, show what's already linked first
            if (!term) results.forEach(result => { result.rank = this.isLinked(result) ? 0 : 1; });
            return results.sort((a, b) => a.rank - b.rank).slice(0, MAX_RESULTS);
        },
    },
    methods: {
        isLinked(result) {
            return this.mappings.some(m => mappingKey(m) == result.key);
        },
        toggle(result) {
            this.$emit('toggle', { mappingType: result.mappingType, idEntity: result.id });
        },
        onKeydown(event) {
            if (event.key == 'ArrowDown') {
                event.preventDefault();
                this.highlightIndex = Math.min(this.highlightIndex + 1, this.results.length - 1);
            } else if (event.key == 'ArrowUp') {
                event.preventDefault();
                this.highlightIndex = Math.max(this.highlightIndex - 1, 0);
            } else if (event.key == 'Enter') {
                event.preventDefault();
                event.stopPropagation();
                let result = this.results[this.highlightIndex];
                if (result) this.toggle(result);
            } else if (event.key == 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                this.$emit('close');
            }
        },
    },
}
</script>

<style scoped>
.link-popover {
    gap: 10px;
    padding: 12px 14px;
    border: 1px solid #E5E7EB;
    border-radius: 12px;
    background-color: white;
    box-shadow: 0 8px 24px rgba(0, 0, 0, .12);
}

.search {
    gap: 8px;
    margin: 0;
    padding: 8px 10px;
    border-radius: 8px;
    background-color: #F7F8FA;
}

.search input {
    flex: 1 1 auto;
    min-width: 0;
    padding: 0;
    border: none;
    outline: none;
    background: transparent;
    font-size: 14px;
    line-height: 20px;
    color: #1A1C1E;
}

.hint {
    font-size: 12px;
    line-height: 16px;
    color: #9CA3AF;
    white-space: nowrap;
}

.filters {
    gap: 6px;
}

.filter {
    padding: 4px 10px;
    border: none;
    border-radius: 999px;
    background-color: #F7F8FA;
    font-size: 12px;
    font-weight: 500;
    line-height: 16px;
    color: #6B7280;
}

.filter.active {
    background-color: #1A1C1E;
    color: white;
}

.results {
    gap: 2px;
    max-height: 300px;
    overflow-y: auto;
}

.result {
    gap: 10px;
    padding: 7px 8px;
    border-radius: 8px;
    cursor: pointer;
}

.result.highlighted {
    background-color: #EAF4FF;
}

.type-icon {
    flex-shrink: 0;
    padding: 6px;
    border-radius: 8px;
}

.text {
    flex: 1 1 auto;
    min-width: 0;
    text-align: start;
}

.name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 14px;
    font-weight: 500;
    line-height: 18px;
    color: #1A1C1E;
}

.sub {
    font-size: 12px;
    line-height: 16px;
    color: #9CA3AF;
}

.check {
    flex-shrink: 0;
}

.empty {
    padding: 8px;
    font-size: 13px;
    color: #9CA3AF;
}

.keys {
    font-size: 11px;
    line-height: 14px;
    color: #9CA3AF;
}

.linked-count {
    font-size: 12px;
    font-weight: 500;
    line-height: 14px;
    color: #3B99FC;
}
</style>
