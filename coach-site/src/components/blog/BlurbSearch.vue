<template>
    <div class="blurb-search d-flex flex-column">
        <div class="search-box d-flex flex-row align-items-center">
            <svg class="search-icon" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle cx="7" cy="7" r="5.25" stroke="currentColor" stroke-width="1.5"/>
                <path d="M11 11L14.5 14.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
            <input class="search-input" type="search" placeholder="Search blurbs"
                   :value="query" @input="onInput" @keydown.esc="clear"
                   spellcheck="false" aria-label="Search blurbs"/>
            <button v-if="query" type="button" class="clear-btn" @click="clear" aria-label="Clear search">×</button>
        </div>
        <div v-if="status" class="search-status">{{ status }}</div>
    </div>
</template>

<script>
import { useUniversalStore } from '@/store/universalStore'

const DEBOUNCE_MS = 300;
const MAX_RESULTS = 100; // matches the API's limit

/* Searches every blurb's title and text (all dates, not just the month shown).
 * Emits 'results' with the matching blurb IDs (thread roots, newest first), the IDs the search newly loaded and the
 * searched words (for highlighting), or null when the search is cleared. */
export default {
    name: 'BlurbSearch',
    props: {
        idMetric: Number
    },
    emits: ['results'],
    data: function () {
        return {
            universalStore: undefined,
            query: '',
            isSearching: false,
            resultCount: undefined,
            hasError: false,
            timer: undefined,
            requestNumber: 0
        }
    },
    created: function() {
        this.universalStore = useUniversalStore();
    },
    beforeUnmount: function() {
        clearTimeout(this.timer);
    },
    computed: {
        status() {
            if (!this.query.trim()) return '';
            if (this.hasError) return 'Search failed. Try again.';
            if (this.isSearching) return 'Searching…';
            if (this.resultCount === undefined) return '';
            if (this.resultCount == 0) return 'No blurbs match';
            if (this.resultCount >= MAX_RESULTS) return `Showing the ${MAX_RESULTS} newest matches`;
            return `${this.resultCount} ${this.resultCount == 1 ? 'blurb' : 'blurbs'}`;
        }
    },
    methods: {
        onInput(event) {
            this.query = event.target.value;
            clearTimeout(this.timer);
            if (!this.query.trim()) {
                this.reset();
                return;
            }
            this.isSearching = true;
            this.timer = setTimeout(this.search, DEBOUNCE_MS);
        },
        async search() {
            let requestNumber = ++this.requestNumber;
            this.hasError = false;
            try {
                let query = this.query.trim();
                let { ids, addedIDs } = await this.universalStore.searchBlurbs(query, this.idMetric);
                if (requestNumber != this.requestNumber) return; // a newer search replaced this one
                this.resultCount = ids.length;
                this.$emit('results', ids, addedIDs, query.split(/\s+/));
            } catch (error) {
                if (requestNumber != this.requestNumber) return;
                this.hasError = true;
                this.resultCount = undefined;
            } finally {
                if (requestNumber == this.requestNumber) this.isSearching = false;
            }
        },
        clear() {
            this.query = '';
            clearTimeout(this.timer);
            this.reset();
        },
        reset() {
            this.requestNumber++;
            this.isSearching = false;
            this.hasError = false;
            this.resultCount = undefined;
            this.$emit('results', null);
        }
    }
}
</script>

<style scoped>
.blurb-search {
    max-width: 720px;
    width: 100%;
    margin: 0 auto;
}

.search-box {
    height: 36px;
    padding: 0 10px;
    gap: 8px;
    background-color: #FFFFFF;
    border: 1px solid #DADADA;
    border-radius: 6px;
    color: #8A8A8A;
    transition: border-color 0.15s ease-in-out;
}

.search-box:focus-within {
    border-color: #039BE5;
}

.search-icon {
    flex-shrink: 0;
}

.search-input {
    flex: 1;
    min-width: 0;
    height: 100%;
    border: none;
    outline: none;
    background: transparent;
    font-size: 14px;
    color: #212529;
}

/* The clear button below replaces the browser's own */
.search-input::-webkit-search-cancel-button {
    -webkit-appearance: none;
}

.clear-btn {
    border: none;
    background: transparent;
    color: #8A8A8A;
    font-size: 18px;
    line-height: 1;
    padding: 0 2px;
    cursor: pointer;
}

.clear-btn:hover {
    color: #212529;
}

.search-status {
    margin-top: 6px;
    font-size: 12px;
    color: #6C757D;
    text-align: start;
}
</style>
