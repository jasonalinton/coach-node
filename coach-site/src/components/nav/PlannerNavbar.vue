<template>
    <nav id="navbar" class="navbar navbar-expand-sm navbar-light">
        <div class="container-fluid d-flex flex-row">
            <div class="d-flex flex-row">
                <div class="d-flex flex-row">
                    <IconButton ref="menuButton" class="icon menu-button float-left" :class="{ open: isAppMenuOpen }" src="/icon/menu-button.png" :width="48" :height="48"
                                @clicked="toggleAppMenu"></IconButton>
                    <Teleport to="body">
                        <div v-if="isAppMenuOpen" ref="appMenu" class="app-menu" :style="appMenuPosition" role="menu">
                            <div class="app-menu-header">SETUP</div>
                            <button type="button" class="app-menu-item" role="menuitem" @click="openFromMenu('types')">
                                <img src="/icon/edit-button.png" width="16" height="16"/>
                                <span class="d-flex flex-column">
                                    <span>Types</span>
                                    <span class="app-menu-hint">Groups and options used across the planner</span>
                                </span>
                            </button>
                        </div>
                    </Teleport>
                    <img class="icon calendar-button float-left" src="/icon/planner-icon.png" :width="36" :height="36"
                         @click="toggleLeftPanel"/>
                    <a class="navbar-brand float-left" href="#">Inventory Planner</a>
                </div>
                <div class="d-flex flex-row">
                    <!-- <RouterLink class="btn btn-sm" :to="{path: '/planner', query: {page: 'planner', showLeft: true}}">Planner</RouterLink>
                    <RouterLink class="btn btn-sm" :to="{path: '/items', query: {page: 'items', showLeft: false}}">Items</RouterLink> -->
                    <!-- <button class="btn btn-sm" type="button" @click="selectPlanner">Planner</button>
                    <button class="btn btn-sm" type="button" @click="selectItems">Items</button> -->
                    <button class="btn btn-sm" type="button" @click="selectPage('planner')">Planner</button>
                    <button class="btn btn-sm" type="button" @click="selectPage('items')">Items</button>
                    <button class="btn btn-sm" type="button" @click="selectPage('timeline')">Timeline</button>
                    <button class="btn btn-sm" type="button" @click="selectPage('physical')">Physical</button>
                    <button class="btn btn-sm" type="button" @click="selectPage('mental')">Mental</button>
                    <button class="btn btn-sm" type="button" @click="selectPage('emotional')">Emotional</button>
                    <button class="btn btn-sm" type="button" @click="selectPage('social')">Social</button>
                    <button class="btn btn-sm" type="button" @click="selectPage('financial')">Financial</button>
                </div>
            </div>
            <div v-if="selectedPage == 'planner'" class="d-flex flex-row me-5">
                <IconButton class="arrow" src="/icon/previous.png" :width="24" :height="24"
                            @clicked="previous" />
                <IconButton class="arrow" src="/icon/next.png" :width="24" :height="24"
                            @clicked="next" />
                <select v-model="view">
                    <option v-for="_view in views" :key="_view.id" :value="_view.id">{{ _view.text }}</option>
                </select>
                <select v-if="view == 1" v-model="dayCount">
                    <option v-for="weekView in weekViews" :key="weekView.id" :value="weekView.id">{{ weekView.text }}</option>
                </select>
            </div>
        </div>
    </nav>
</template>

<script>
import { useAppStore } from '@/store/appStore'
import IconButton from '../controls/button/IconButton.vue';
import { addDay, subtractDay, today } from '../../../utility';

let views = [
    { id: 1, text: 'Week', view: 'week'},
    { id: 2, text: 'Month', view: 'month' },
    { id: 3, text: 'Sprint', view: 'sprint' },
]

let weekViews = [
    { id: 1, text: 'One'},
    { id: 2, text: 'Two'},
    { id: 3, text: 'Three'},
    { id: 4, text: 'Four'},
    { id: 5, text: 'Five'},
    { id: 7, text: 'Week'},
]

export default {
    name: "PlannerNavbar",
    components: { IconButton },
    data: function() {
        return {
            appStore: undefined,
            plannerStore: undefined,
            views,
            weekViews,
            isAppMenuOpen: false,
            appMenuPosition: {},
        }
    },
    created: async function() {
        this.appStore = useAppStore();

        let plannerStore = await import(`@/store/plannerStore`);
        this.plannerStore = plannerStore.usePlannerStore();
    },
    unmounted() {
        this.closeAppMenu();
    },
    computed: {
        selectedDate() {
            return (this.plannerStore) ? this.plannerStore.selectedDate : today();
        },
        selectedPage() {
            return (this.appStore) ? this.appStore.nav.selectedPage : "planner";
        },
        selectedView() {
            return (this.appStore) ? this.appStore.planner.selectedView : "week";
        },
        view: {
            get() {
                return this.views.find(_view => _view.view == this.selectedView).id;
            },
            set(id) {
                let view = this.views.find(_view => _view.id == id).view;
                this.appStore.selectPlannerView(view)
            }
        },
        dayCount: {
            get() {
                return (this.appStore) ? this.appStore.planner.dayCount : 7;
            },
            set(count) {
                this.appStore.setPlannerDayCount(count)
            }
        }
    },
    methods: {
        /* App menu (the hamburger button): setup pages such as Types */
        toggleAppMenu() {
            if (this.isAppMenuOpen) {
                this.closeAppMenu();
                return;
            }
            let rect = this.$refs.menuButton.$el.getBoundingClientRect();
            this.appMenuPosition = { left: `${rect.left}px`, top: `${rect.bottom + 4}px` };
            this.isAppMenuOpen = true;
            document.addEventListener('mousedown', this.onAppMenuMousedown);
            document.addEventListener('keydown', this.onAppMenuKeydown);
        },
        closeAppMenu() {
            this.isAppMenuOpen = false;
            document.removeEventListener('mousedown', this.onAppMenuMousedown);
            document.removeEventListener('keydown', this.onAppMenuKeydown);
        },
        onAppMenuMousedown(e) {
            let inMenu = this.$refs.appMenu && this.$refs.appMenu.contains(e.target);
            let onButton = this.$refs.menuButton.$el.contains(e.target);
            if (!inMenu && !onButton) this.closeAppMenu();
        },
        onAppMenuKeydown(e) {
            if (e.key == 'Escape') this.closeAppMenu();
        },
        openFromMenu(page) {
            this.closeAppMenu();
            this.selectPage(page);
        },
        previous() {
            this.plannerStore.selectDate(subtractDay(this.selectedDate, this.dayCount));
        },
        next() {
            this.plannerStore.selectDate(addDay(this.selectedDate, this.dayCount));
        },
        selectPage(page) {
            this.appStore.selectPage(page)
        },
        toggleLeftPanel() {
            this.appStore.toggleLeftPanel();
        },
        selectPlanner() {
            this.$router.push('/planner')
        },
        selectItems() {
            this.$router.push('/items')
        },
        selectPhysical() {
            this.$router.push('/physical-view')
        },
        selectPhysical() {
            this.$router.push('/emotional-view')
        }
    }
};
</script>

<style scoped>
.navbar {
    border-bottom: 1px solid rgba(220, 220, 220, .5);
    padding-bottom: 7px;
    line-height: 38px;
}

.icon {
    margin: auto 12px auto 0px;
}

.menu-button {
    margin-right: 12px;
}

.btn:focus {
    box-shadow: none;
}
a.btn {
    line-height: 36px;
}

select {
    font-size: 14px;
    line-height: 14px;
    padding: 0px 4px;
    height: 32px;
    /* border: 1px solid #BCBCBC; */
    border: none;
    border-radius: 4px;
    color: #343434;
    background-color: white;
    margin: 0px 2px;
    margin-top: -1px;
}

select:hover {
    background-color: rgba(60, 64, 67, .08);
}

.arrow {
    margin-top: 2px;
}

.menu-button.open {
    background-color: rgba(60, 64, 67, .1);
    border-radius: 24px;
}

/* Teleported to body, so it isn't clipped by the navbar's scroll container */
.app-menu {
    position: fixed;
    z-index: 2000;
    width: 300px;
    padding: 6px 0;
    background-color: white;
    border: 1px solid rgba(0, 0, 0, .15);
    border-radius: 6px;
    box-shadow: 0 6px 16px rgba(0, 0, 0, .15);
    line-height: normal;
    text-align: left;
}

.app-menu-header {
    padding: 4px 12px;
    font-size: 11px;
    font-weight: 600;
    color: var(--gray-text);
}

.app-menu-item {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    width: 100%;
    padding: 6px 12px;
    border: none;
    background: transparent;
    font-size: 14px;
    text-align: left;
    color: #212529;
}

.app-menu-item img {
    margin-top: 2px;
}

.app-menu-item:hover {
    background-color: var(--hover-gray);
}

.app-menu-hint {
    font-size: 12px;
    color: var(--gray-text);
}
</style>