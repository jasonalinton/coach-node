<template>
    <div class="dash-sheet-overlay" @click.self="$emit('close')">
        <div class="dash-sheet d-flex flex-column" role="dialog" aria-modal="true" :aria-label="title">
            <span class="handle"></span>
            <div class="sheet-head d-flex flex-row align-items-center">
                <div class="d-flex flex-column flex-grow-1">
                    <span class="sheet-title">{{ title }}</span>
                    <span v-if="subtitle" class="sheet-sub">{{ subtitle }}</span>
                </div>
                <button class="cancel" type="button" @click="$emit('close')">Cancel</button>
            </div>
            <div class="sheet-body d-flex flex-column">
                <slot />
            </div>
            <div class="sheet-foot d-flex flex-column">
                <slot name="footer" />
            </div>
        </div>
    </div>
</template>

<script>
/* A bottom sheet over the dashboard for its log forms (Figma "Dashboard log forms"). The body scrolls; the footer
 * (the Save button) stays in view */
export default {
    name: 'DashSheet',
    props: {
        title: { type: String, default: '' },
        subtitle: { type: String, default: '' },
    },
    emits: ['close'],
    mounted() {
        this.onKey = e => { if (e.key == 'Escape') this.$emit('close'); };
        window.addEventListener('keydown', this.onKey);
    },
    beforeUnmount() {
        window.removeEventListener('keydown', this.onKey);
    },
}
</script>

<style scoped>
.dash-sheet-overlay {
    position: fixed;
    inset: 0;
    z-index: 1050;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    align-items: center;
    background-color: rgba(20, 23, 26, 0.38);
}

.dash-sheet {
    width: 100%;
    max-width: 440px;
    max-height: 92vh;
    padding: 10px 20px max(20px, env(safe-area-inset-bottom));
    border-radius: 20px 20px 0 0;
    background-color: white;
    box-shadow: 0 -2px 16px rgba(0, 0, 0, 0.12);
    color: #1F2328;
}

.handle {
    align-self: center;
    width: 36px;
    height: 5px;
    margin-bottom: 10px;
    border-radius: 3px;
    background-color: #D9DBDF;
}

.sheet-head {
    gap: 8px;
    margin-bottom: 14px;
}

.sheet-title {
    font-size: 20px;
    font-weight: 600;
}

.sheet-sub {
    font-size: 13px;
    color: #5F6368;
}

.cancel {
    min-height: 44px;
    padding: 0 4px;
    border: none;
    background: none;
    font-size: 15px;
    font-weight: 500;
    color: #1A73E8;
}

.sheet-body {
    gap: 12px;
    overflow-y: auto;
    min-height: 0;
}

.sheet-foot {
    gap: 8px;
    padding-top: 14px;
}

.sheet-foot :deep(.save) {
    min-height: 48px;
    border: none;
    border-radius: 12px;
    background-color: #1A73E8;
    font-size: 15px;
    font-weight: 600;
    color: white;
}

.sheet-foot :deep(.save:disabled) {
    opacity: 0.5;
}

.sheet-foot :deep(.error) {
    font-size: 13px;
    color: #D93025;
}
</style>
