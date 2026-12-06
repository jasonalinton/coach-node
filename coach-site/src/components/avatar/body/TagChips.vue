<template>
    <div class="tag-chips d-flex flex-column">
        <span v-if="label" class="label">{{ label }}</span>
        <div class="chips d-flex flex-wrap">
            <span v-for="option in normalized" :key="option.value"
                  class="app-pill chip" :class="{ selected: isSelected(option.value) }"
                  :title="option.description"
                  @click="toggle(option.value)">{{ option.text }}</span>
        </div>
    </div>
</template>

<script>
/* .app-pill chips. multiple: v-model is an array of values; otherwise a single value (tap again to clear).
   options are strings or { value, text, description? } (description is shown as a tooltip) */
export default {
    name: 'TagChips',
    props: {
        modelValue: [Array, String, Boolean],
        options: Array,
        label: String,
        multiple: Boolean,
        required: Boolean,
    },
    emits: ['update:modelValue'],
    computed: {
        normalized() {
            return this.options.map(x => typeof x == 'object' ? x : { value: x, text: x });
        }
    },
    methods: {
        isSelected(value) {
            return this.multiple ? (this.modelValue || []).includes(value) : this.modelValue === value;
        },
        toggle(value) {
            if (this.multiple) {
                let values = [...(this.modelValue || [])];
                let index = values.indexOf(value);
                if (index == -1) values.push(value); else values.splice(index, 1);
                this.$emit('update:modelValue', values);
            } else if (this.modelValue === value) {
                if (!this.required) this.$emit('update:modelValue', undefined);
            } else {
                this.$emit('update:modelValue', value);
            }
        }
    },
}
</script>

<style scoped>
.label {
    font-size: 11px;
    font-weight: 500;
    color: #6C757D;
    margin-bottom: 4px;
}
.chips {
    gap: 4px;
}
.chip {
    font-size: 12px;
    line-height: 13px;
    padding: 4px 6px;
    user-select: none;
}
</style>
