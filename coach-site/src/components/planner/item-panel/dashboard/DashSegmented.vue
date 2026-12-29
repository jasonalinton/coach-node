<template>
    <div class="dash-segmented d-flex flex-row">
        <button v-for="option in options" :key="option.key" type="button" class="segment"
                :class="{ selected: option.key == modelValue }"
                @click="$emit('update:modelValue', option.key)">{{ option.text }}</button>
    </div>
</template>

<script>
/* The dashboard charts' small segmented toggle. options: [{ key, text }]; v-model is the selected key */
export default {
    name: 'DashSegmented',
    props: {
        options: { type: Array, default: () => [] },
        modelValue: { type: String, default: undefined },
    },
    emits: ['update:modelValue'],
}
</script>

<style scoped>
.dash-segmented {
    gap: 2px;
    padding: 2px;
    border-radius: 8px;
    background-color: #EEF0F2;
}

.segment {
    padding: 3px 10px;
    border: none;
    border-radius: 6px;
    background: none;
    font-size: 12px;
    font-weight: 500;
    color: var(--dash-muted);
}

.segment.selected {
    background-color: white;
    font-weight: 600;
    color: var(--dash-text);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
}
</style>
