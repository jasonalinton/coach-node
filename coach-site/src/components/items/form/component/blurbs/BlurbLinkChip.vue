<template>
    <!-- Figma: Rethink / Link Chip -->
    <span class="link-chip d-inline-flex align-items-center" :title="tooltip">
        <span class="icon d-flex" v-html="icon"></span>
        <span class="label">{{ label }}</span>
        <button v-if="removable" type="button" class="remove d-flex" aria-label="Unlink"
                @click.stop="$emit('remove')">
            <svg width="11" height="11" viewBox="0 0 11 11" fill="none" stroke="#9CA3AF" stroke-width="0.92"
                 stroke-linecap="round"><path d="M8.25 2.75L2.75 8.25M2.75 2.75L8.25 8.25"/></svg>
        </button>
    </span>
</template>

<script>
import { linkIconSvg, linkKind, mappingText, mappingTypeText } from './blurbUtility';

export default {
    name: 'BlurbLinkChip',
    emits: ['remove'],
    props: {
        // { mappingType, idEntity }
        mapping: Object,
        // { goalStore, todoStore, metricStore, ... }
        stores: Object,
        removable: Boolean,
    },
    computed: {
        icon() {
            return linkIconSvg(linkKind(this.mapping.mappingType));
        },
        typeText() {
            return mappingTypeText(this.mapping.mappingType);
        },
        label() {
            return mappingText(this.stores, this.mapping.mappingType, this.mapping.idEntity)
                ?? `${this.typeText} #${this.mapping.idEntity}`;
        },
        tooltip() {
            return `${this.typeText} · #${this.mapping.idEntity}`;
        },
    },
}
</script>

<style scoped>
.link-chip {
    gap: 5px;
    max-width: 100%;
    padding: 3px 8px;
    border: 1px solid #E5E7EB;
    border-radius: 999px;
    background-color: white;
    font-size: 12px;
    font-weight: 500;
    line-height: 16px;
    color: #3F3F3F;
}

.icon {
    flex-shrink: 0;
}

.label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.remove {
    flex-shrink: 0;
    padding: 0;
    border: none;
    background: none;
}

.remove:hover svg {
    stroke: #3F3F3F;
}
</style>
