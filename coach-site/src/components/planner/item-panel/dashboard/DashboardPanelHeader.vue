<template>
    <ItemPanelHeader title="Dashboard" :sort="sort" @onSortChange="onSortChange" />
</template>

<script>
import { useAppStore } from '@/store/appStore';
import ItemPanelHeader from '../component/ItemPanelHeader.vue';

/* Dashboard designs; the header's select switches between them (like WorkoutPanelHeader) */
const VARIANTS = ['DashboardView', 'DashboardV3'];

/* Used by DashboardPanel and, on mobile, in place of the main navbar (MobileNavbar) */
export default {
    name: 'DashboardPanelHeader',
    components: { ItemPanelHeader },
    setup() {
        return {
            appStore: useAppStore()
        };
    },
    computed: {
        sort() {
            return {
                by: this.appStore.itemPanel.dashboard.designVariant,
                items: VARIANTS.map((text, index) => ({ id: index + 1, text }))
            };
        }
    },
    methods: {
        onSortChange(variant) {
            this.appStore.setDashboardPanelVariant(variant);
        }
    }
}
</script>
