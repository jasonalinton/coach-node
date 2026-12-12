<template>
    <div class="settings-layer" @click.self="$emit('close')">
        <form class="settings d-flex flex-column" :style="position" role="dialog" @submit.prevent="save" @click.stop>
            <div class="d-flex flex-column">
                <span class="title">Iteration table</span>
                <span class="subtitle">Shows whichever limit is reached first.</span>
            </div>
            <label class="setting d-flex flex-row align-items-center">
                <span class="flex-grow-1">Go back</span>
                <input class="control" type="number" min="1" v-model="draft.monthsBack"/>
                <span class="unit">months</span>
            </label>
            <label class="setting d-flex flex-row align-items-center">
                <span class="flex-grow-1">Show at most</span>
                <input class="control" type="number" min="1" v-model="draft.maxCount"/>
                <span class="unit">iterations</span>
            </label>
            <label class="check d-flex flex-row align-items-center">
                <input type="checkbox" class="form-check-input" v-model="draft.includeUpcoming"/>
                Always include upcoming iterations
            </label>
            <div class="footer d-flex flex-row align-items-center">
                <span class="hint flex-grow-1">All todos</span>
                <button type="button" class="form-btn outline" @click="$emit('close')">Cancel</button>
                <button type="submit" class="form-btn primary" :disabled="!isValid">Save</button>
            </div>
        </form>
    </div>
</template>

<script>
/** The Planning tab's iteration table limits: months back and max iterations (whichever is fewer) */
export default {
    name: 'TableSettingsPopover',
    props: {
        settings: Object, // { monthsBack, maxCount, includeUpcoming }
        anchor: Object    // trigger's getBoundingClientRect(); right edges line up
    },
    emits: ['save', 'close'],
    data: function() {
        return {
            draft: { ...this.settings }
        }
    },
    computed: {
        isValid() {
            return Number(this.draft.monthsBack) >= 1 && Number(this.draft.maxCount) >= 1;
        },
        position() {
            if (!this.anchor) return {};
            let left = Math.max(8, this.anchor.right - 300);
            return { left: `${left}px`, top: `${this.anchor.bottom + 6}px` };
        }
    },
    methods: {
        save() {
            if (!this.isValid) return;
            this.$emit('save', {
                monthsBack: Math.round(Number(this.draft.monthsBack)),
                maxCount: Math.round(Number(this.draft.maxCount)),
                includeUpcoming: !!this.draft.includeUpcoming
            });
        }
    },
    mounted() {
        this.onKeydown = (e) => { if (e.key == 'Escape') this.$emit('close') };
        document.addEventListener('keydown', this.onKeydown);
    },
    unmounted() {
        document.removeEventListener('keydown', this.onKeydown);
    }
}
</script>

<style scoped>
.settings-layer {
    position: fixed;
    inset: 0;
    z-index: 1060;
}

.settings {
    position: absolute;
    width: 300px;
    gap: 12px;
    padding: 12px 14px;
    text-align: start;
    background-color: white;
    border: 1px solid #DEE2E6;
    border-radius: 8px;
    box-shadow: 0 6px 16px rgba(0, 0, 0, .15);
}

.title {
    font-size: 14px;
    font-weight: 600;
    color: #212529;
}

.subtitle, .hint, .unit {
    font-size: 12px;
    color: #6C757D;
}

.setting {
    gap: 8px;
    font-size: 13px;
    color: #212529;
}

.unit {
    width: 64px;
}

.control {
    width: 64px;
    height: 28px;
    padding: 0 8px;
    border: 1px solid #CED4DA;
    border-radius: 4px;
    font-size: 13px;
    color: #212529;
}

.control:focus {
    outline: none;
    border-color: #86B7FE;
    box-shadow: 0 0 0 3px rgba(13, 110, 253, .25);
}

.check {
    gap: 8px;
    font-size: 13px;
    color: #212529;
}

.check .form-check-input {
    margin: 0;
}

.footer {
    gap: 8px;
    padding-top: 12px;
    border-top: 1px solid #E9ECEF;
}

/* Phones: a bottom sheet */
@media (max-width: 575.98px) {
    .settings-layer {
        background-color: rgba(0, 0, 0, .4);
    }

    .settings {
        inset: auto 0 0 0 !important;
        width: 100%;
        padding: 16px;
        border-radius: 16px 16px 0 0;
    }
}
</style>
