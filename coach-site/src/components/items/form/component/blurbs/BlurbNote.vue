<template>
    <!-- Figma: Rethink / Note -->
    <div class="blurb-note d-flex" role="button" tabindex="0" title="Click to edit"
         @click="$emit('edit')" @keydown.enter.prevent="$emit('edit')">
        <span class="accent" :style="{ backgroundColor: accentColor }"></span>
        <div class="content d-flex flex-column">
            <span v-if="blurb.title" class="title">{{ blurb.title }}</span>
            <BlurbContent class="body" :blurb="blurb" />
            <div v-if="date || mappings.length" class="meta d-flex flex-wrap align-items-center">
                <span v-if="date" class="date">{{ date }}</span>
                <BlurbLinkChip v-for="mapping in mappings" :key="mappingKey(mapping)"
                               :mapping="mapping" :stores="stores" />
            </div>
        </div>
    </div>
</template>

<script>
import moment from 'moment';
import BlurbContent from '../../../../controls/display/BlurbContent.vue';
import BlurbLinkChip from './BlurbLinkChip.vue';
import { getBlurbMappings, linkKind, mappingKey } from './blurbUtility';

const DEFAULT_ACCENT = '#3B99FC';

export default {
    name: 'BlurbNote',
    components: { BlurbContent, BlurbLinkChip },
    emits: ['edit'],
    props: {
        blurb: Object,
        stores: Object,
        // A link not shown as a chip, e.g. the item whose form this is
        exclude: Object,
    },
    computed: {
        mappings() {
            let excludeKey = this.exclude ? mappingKey(this.exclude) : undefined;
            return getBlurbMappings(this.blurb).filter(m => mappingKey(m) != excludeKey);
        },
        // Colored by the first thing the blurb links to
        accentColor() {
            return this.mappings.length ? linkKind(this.mappings[0].mappingType).color : DEFAULT_ACCENT;
        },
        date() {
            return this.blurb.datetime ? moment(this.blurb.datetime).format('MMM D') : '';
        },
    },
    methods: {
        mappingKey,
    },
}
</script>

<style scoped>
.blurb-note {
    gap: 12px;
    padding-right: 14px;
    overflow: hidden;
    border: 1px solid #E5E7EB;
    border-radius: 10px;
    background-color: white;
    cursor: pointer;
    text-align: start;
}

.blurb-note:hover {
    border-color: #D1D5DB;
}

.accent {
    flex-shrink: 0;
    width: 4px;
}

.content {
    flex: 1 1 auto;
    min-width: 0;
    gap: 6px;
    padding: 12px 0;
}

.title {
    font-size: 15px;
    font-weight: 600;
    line-height: 21px;
    color: #1A1C1E;
}

.body {
    font-size: 14px;
    line-height: 20px;
    color: #3F3F3F;
    overflow-wrap: break-word;
}

.body :deep(p) {
    margin: 0;
}

.meta {
    gap: 6px;
    padding-top: 2px;
}

.date {
    font-size: 12px;
    line-height: 16px;
    color: #9CA3AF;
}
</style>
