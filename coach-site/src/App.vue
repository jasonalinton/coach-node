<template>
    <div id="app" >
        <StoryViewer />
        <AppMobile v-if="isExtraSmall"/>
        <div v-else class="grid-container" :style="{ gridTemplateColumns: gridColumns }">
            <div class="nav-bar d-flex overflow-scroll">
                <!-- <span>{{ page }}</span> -->
                <PlannerNavbar/>
            </div>
            <div class="grid-left-panel">
                <LeftPanel />
            </div>
            <div class="grid-body overflow-scroll" ref="body">
                <!-- <RouterView /> -->
                <Planner v-show="selectedPage == 'planner'" />
                <ItemTabs v-show="selectedPage == 'items'" />
                <BlogTimeline v-show="selectedPage == 'timeline'" />
                <GoalFormV2 v-if="selectedPage == 'goalForm'" :id="selectedGoalFormId" :key="`goal-form-${selectedGoalFormId}`" />
                <TodoForm v-if="selectedPage == 'todoForm'" :id="selectedTodoFormId" :key="`todo-form-${selectedTodoFormId}`" />
                <PhysicalView v-show="selectedPage == 'physical'" />
                <MentalView v-show="selectedPage == 'mental'" />
                <EmotionalView v-show="selectedPage == 'emotional'" />
                <SocialView v-show="selectedPage == 'social'" />
                <FinancialView v-show="selectedPage == 'financial'" />
                <TypesManager v-if="selectedPage == 'types'" />
            </div>
            <div class="grid-right-panel">
                <div class="panel-resize-handle" @mousedown="startPanelResize"></div>
                <ItemPanel />
            </div>
        </div>
    </div>
</template>

<script>
import AppMobile from "./components/mobile/AppMobile.vue";
import PlannerNavbar from "./components/nav/PlannerNavbar.vue";
import LeftPanel from "./components/planner/left-panel/LeftPanel.vue";
import ItemPanel from './components/planner/item-panel/ItemPanel.vue';
import Planner from "./components/planner/Planner.vue";
import ItemTabs from "./components/items/ItemTabs.vue";
import GoalFormV2 from "./components/items/form/goal-v2/GoalFormV2.vue";
import TodoForm from "./components/items/form/todo/TodoForm.vue";
import BlogTimeline from "./components/blog/BlogTimeline.vue";
import PhysicalView from "./components/metrics/physical/PhysicalView.vue";
import MentalView from "./components/metrics/mental/MentalView.vue";
import EmotionalView from "./components/metrics/emotional/EmotionalView.vue";
import SocialView from "./components/metrics/social/SocialView.vue";
import FinancialView from "./components/metrics/financial/FinancialView.vue";
import TypesManager from "./components/types/TypesManager.vue";
import StoryViewer from "./components/planner/story/StoryViewer.vue";
import { useAppStore } from '@/store/appStore'
import { usePlannerStore } from '@/store/plannerStore'
import { useEventStore } from '@/store/eventStore'
import { useIterationStore } from '@/store/iterationStore'
import { usePhysicalStore } from '@/store/physicalStore'
import { useMetricStore } from '@/store/metricStore'
import { useGoalStore } from '@/store/goalStore'
import { useTodoStore } from '@/store/todoStore'
import { useRoutineStore } from '@/store/routineStore'
import { useUniversalStore } from '@/store/universalStore'
import { useMediaStore } from '@/store/mediaStore'
import { createSocketConnection } from "./store/socket";
// import { RouterView } from 'vue-router'
import { LEFT_PANEL_WIDTH, RIGHT_PANEL_WIDTH, RIGHT_PANEL_TAB_WIDTH } from './model/appDefaults.js'

export default {
    name: "App",
    components: {
        AppMobile,
        PlannerNavbar,
        LeftPanel,
        ItemPanel,
        Planner,
        ItemTabs,
        GoalFormV2,
        TodoForm,
        BlogTimeline,
        PhysicalView,
        MentalView,
        EmotionalView,
        SocialView,
        FinancialView,
        TypesManager,
        StoryViewer,
        // RouterView
    },
    // defineProps: {
    //     page: String
    // },
    data: function () {
        return {
            itemsPage: {
                selectPanel: undefined,
            },
            appStore: undefined,
            plannerStore: undefined,
            eventStore: undefined,
            _resizeStartX: 0,
            _resizeStartWidth: 0,
        };
    },
    created: async function () {
        await this.initStores();
    },
    beforeUnmount () {
        if (typeof window !== 'undefined') {
            window.removeEventListener('resize', this.onResize, { passive: true });
            this._bodyResizeObserver?.disconnect();
            document.removeEventListener('mouseup', this.resetEventStartY, { passive: true })
        }
    },
    mounted () {
        this.onResize()
        window.addEventListener('resize', this.onResize, { passive: true });
        window.addEventListener('mouseup', this.resetEventStartY, { passive: true });
        // The body's width also changes without a window resize (panels toggling, async
        // content, scrollbars), so observe the element itself
        this._bodyResizeObserver = new ResizeObserver(() => this.onResize());
        this.observeBody();
        // document.addEventListener('mousemove', (e) => {
        //     this.appStore.setMouseXY(e.clientX, e.clientY);
        // });
    },
    computed: {
        isExtraSmall() {
            return (this.appStore) ? this.appStore.isExtraSmall : true;
        },
        leftPanelWidth() {
            return (this.appStore) ? this.appStore.leftPanel.width : LEFT_PANEL_WIDTH;
        },
        rightPanelWidth() {
            return (this.appStore) ? this.appStore.rightPanel.width : RIGHT_PANEL_WIDTH;
        },
        gridColumns() {
            const left = this.showLeftPanel ? `${this.leftPanelWidth}px` : '0px';
            const right = this.appStore?.itemPanel?.selected ? `${this.rightPanelWidth}px` : `${RIGHT_PANEL_TAB_WIDTH}px`;
            return `${left} auto ${right}`;
        },
        showLeftPanel() {
            return (this.appStore) ? this.appStore.leftPanel.isShown : true;
        },
        selectedPage() {
            return (this.appStore) ? this.appStore.nav.selectedPage : "planner";
        },
        selectedTodoFormId() {
            return (this.appStore) ? this.appStore.body.selectedTodoFormId : undefined;
        },
        selectedGoalFormId() {
            return (this.appStore) ? this.appStore.body.selectedGoalFormId : undefined;
        },
    },
    methods: {
        initStores,
        onResize,
        selectPage(page) {
            this.appStore.selectPage(page)
        },
        setRightPanelWidth(width) {
            this.appStore.setRightPanelWidth(width);
        },
        resetEventStartY,
        observeBody() {
            // isExtraSmall can change before mounted() creates the observer
            if (!this._bodyResizeObserver) return;
            this._bodyResizeObserver.disconnect();
            if (this.$refs['body']) {
                this._bodyResizeObserver.observe(this.$refs['body']);
            }
        },
        startPanelResize(e) {
            this._resizeStartX = e.clientX;
            this._resizeStartWidth = this.rightPanelWidth;
            document.addEventListener('mousemove', this._onPanelResize);
            document.addEventListener('mouseup', this._stopPanelResize);
            document.body.style.userSelect = 'none';
            document.body.style.cursor = 'col-resize';
        },
        _onPanelResize(e) {
            const delta = this._resizeStartX - e.clientX;
            this.setRightPanelWidth(Math.max(280, Math.min(800, this._resizeStartWidth + delta)));
        },
        _stopPanelResize() {
            document.removeEventListener('mousemove', this._onPanelResize);
            document.removeEventListener('mouseup', this._stopPanelResize);
            document.body.style.userSelect = '';
            document.body.style.cursor = '';
        },
    },
    watch: {
        '$route.query.page'(newPage) {
            this.selectPage(newPage);
        },
        '$route.query.showLeft'(showLeft) {
            if (showLeft === undefined) return;
            this.appStore.setLeftPanelVisibility(JSON.parse(showLeft));
        },
        '$route.query.showRight'(showRight) {
            if (showRight === undefined) return;
            this.appStore.setRightPanelVisibility(JSON.parse(showRight));
        },
        '$route.query.selectedId_GoalForm'(selectedGoalId) {
            if (selectedGoalId === undefined) return;
            this.appStore.selectGoalForm(selectedGoalId);
        },
        '$route.query.selectedId_TodoForm'(selectedTodoId) {
            if (selectedTodoId === undefined) return;
            this.appStore.selectTodoForm(selectedTodoId);
        },
        selectedPage(page) {
            if (page == 'planner') {
                this.appStore.setLeftPanelVisibility(true);
            } else if (page == 'items') {
                this.appStore.setLeftPanelVisibility(false);
            } else if (page == 'physical') {
                this.appStore.setLeftPanelVisibility(false);
            } else if (['todoForm', 'goalForm', 'types'].includes(page)) {
                this.appStore.setLeftPanelVisibility(false);
            }
        },
        isExtraSmall: {
            // The desktop body element is recreated when switching out of the mobile layout
            handler() {
                this.observeBody();
            },
            flush: 'post'
        }
    },
};

async function initStores() {
    createSocketConnection("coachHub");

    this.appStore = useAppStore();
    this.plannerStore = usePlannerStore();
    
    let universalStore = useUniversalStore();
    this.eventStore = useEventStore();
    let iterationStore = useIterationStore();
    let physicalStore = usePhysicalStore();
    let metricStore = useMetricStore();
    let goalStore = useGoalStore();
    let todoStore = useTodoStore();
    let routineStore = useRoutineStore();
    let mediaStore = useMediaStore();

    let metricPromise = metricStore.initialize();
    let goalPromise = goalStore.initialize();
    let todoPromise = todoStore.initialize();
    let routinePromise = routineStore.initialize();
    
    this.plannerStore.initialize();
    universalStore.initialize();
    this.eventStore.initialize();
    iterationStore.initialize();
    physicalStore.initialize();
    mediaStore.initialize();

    await Promise.all([metricPromise, goalPromise, todoPromise, routinePromise]).then(() => {
        metricStore.initializeItems();
        goalStore.initializeItems();
        todoStore.initializeItems();
        routineStore.initializeItems();
    });
}

function onResize() {
    this.appStore.setWindowSize(window.innerWidth, window.innerHeight);
    this.appStore.setWindowOuterSize(window.outerWidth, window.outerHeight);
    if (!this.isExtraSmall) {
        this.appStore.setBodyOuterSize(this.$refs['body'].clientWidth, this.$refs['body'].clientHeight);
    }
}

function resetEventStartY() {
    if (this.eventStore) {
        this.eventStore.startY = undefined;
    }
}
</script>


<style>
/* Search matches on blurb cards (utility/searchHighlight.js) */
::highlight(blurb-search) {
    background-color: #FFE58A;
    color: inherit;
}

@import url('https://fonts.googleapis.com/css2?family=Varela+Round&display=swap');

:root {
    --background-color: #ffffff;
    --pill-default: #EFF6FC;
    --pill-border-hover: #3B99FC;
    --pill-background-selected: #BAD8F1;
    --task-color: #F4511E;
    --goal-color: #4285F4;
    --workout-red: #E25555;
    --form-header-hover: #005A9E;
    --hover-gray: #F5F5F5;
    --active-gray: rgb(60, 64, 67, .1);
    --dark-gray: darkgray;
    --dark-gray-text: #3F3F3F;
    --gray-text: #747474;

    --item-hover: #F5F5F5;
}

body { 
    overflow-x: hidden;
}

.grid-container {
    height: 100vh;
    /* This is supposed to prevent the viewport height being too large on mobile */
    /* https://stackoverflow.com/questions/37112218/css3-100vh-not-constant-in-mobile-browser */
    min-height: -webkit-fill-available;
    /* width: 100vw; */
    display: grid;
    /* gap: 20px; */
    grid-template-rows: 64px auto;
}

.panel-resize-handle {
    position: absolute;
    left: 0;
    top: 0;
    width: 4px;
    height: 100%;
    cursor: col-resize;
    z-index: 10;
}

.panel-resize-handle:hover {
    background-color: rgba(0, 0, 0, 0.08);
}

.nav-bar {
    /* background-color: darkcyan; */
    grid-row: 1;
    grid-column: 1 / span 2;
}

.grid-left-panel {
    grid-row: 2;
    grid-column: 1;
    overflow-y: hidden;
    height: 100%
}

.grid-body {
    height: 100%;
    width: 100%;
    overflow: hidden;
    /* background-color: darkgoldenrod; */
    grid-row: 2;
    grid-column: 2;
}

.grid-right-panel {
    /* background-color:mediumseagreen; */
    grid-row: 1 / span 2;
    grid-column: 3;
    overflow-y: hidden;
    height: 100%;
    position: relative;
}

/* @font-face {
  font-family: "San Francisco";
  font-weight: 400;
  src: url("https://applesocial.s3.amazonaws.com/assets/styles/fonts/sanfrancisco/sanfranciscodisplay-regular-webfont.woff");
} */


/* @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@500;700&family=Varela+Round&display=swap'); */

.cursor-default {
    cursor: default;
}

.control-label {
    font-size: 12px;
    padding: 2px 8px;
    color: rgba(0, 0, 0, .55);
}

.textbox {
    height: 28px;
}

.textbox, .textarea, .select, .date-picker {
    width: 100%;
    font-size: 14px;
    line-height: 16px;
    padding: 2px 8px;
    /* padding-top: 4px; */
    /* color: #343434; */
    color: #212529;
    border-radius: 4px;
}

@media only screen and (max-width: 576px) {
    .textbox, .textarea, .select, .date-picker {
        font-size: 16px;
        line-height: 22px;
    }
}

.textarea {
    padding: 8px;
}

.textbox:not(.accissible), .textarea:not(.accissible), 
.select:not(.accissible), .date-picker:not(.accissible) {
    outline-style: none;
    -webkit-appearance: none;
    border: 1px solid rgba(0, 0, 0, .00);
    resize: vertical;
}

.textbox:not(.accissible):focus, .textarea:not(.accissible):focus, 
.select:not(.accissible):focus, .date-picker:not(.accissible):focus {
    border: 1px solid #039BE5;
    transition-property: border-color;
    transition-duration: 0.15s;
    transition-timing-function: ease-in-out;
    transition-delay: 0s;
    resize: vertical;
}

.textbox:not(.accissible):hover:not(:focus), .textarea:not(.accissible):hover:not(:focus), 
.select:not(.accissible):hover:not(:focus) .date-picker:not(.accissible):hover:not(:focus) {
    /* border: 1px solid rgba(0, 0, 0, .08); */
    border: 1px solid rgba(0, 0, 0, .2);
    resize: vertical;
}

.date-picker:not(:focus) {
    border: 1px solid rgba(0, 0, 0, .08) !important;
}

.form-select-sm {
    font-size: 14px;
    line-height: 14px;
}

.add-btn {
    width: 55px;
    height: 28px;
    line-height: 28px;
    padding-left: 5px;
    border: none;
    font-size: 12px;
    background-color: transparent;
}

.add-btn:hover {
    background-color: #DEECF9;
}

.add-btn img {
    margin-right: 5px;
    vertical-align: initial;
}

.add.textbox {
    border: none;
}

.background {
    background-color: white;
}

/* pills */
.app-pill {
    cursor: pointer;
    padding: 4px 4px;
    line-height: 14px;
    font-size: 14px;
    background-color: var(--pill-default);
    border-radius: 4px;
    border: transparent solid 1px;
}
.app-pill:hover {
    border: var(--pill-border-hover) solid 1px;
}
.app-pill.selected {
    border: var(--pill-border-hover) solid 1px;
    background-color: var(--pill-background-selected);
}
.app-pill:active {
    background-color: var(--pill-background-selected);
}
/* Compact form button - matches the 28-30px inputs and selects in forms */
.form-btn {
    height: 30px;
    padding: 0 12px;
    border: 1px solid transparent;
    border-radius: 6px;
    font-size: 14px;
    font-weight: 500;
    line-height: 28px;
    white-space: nowrap;
}
.form-btn.sm {
    height: 26px;
    padding: 0 8px;
    font-size: 13px;
    line-height: 24px;
}
.form-btn.primary {
    background-color: #0D6EFD;
    color: white;
}
.form-btn.primary:hover {
    background-color: #0B5ED7;
}
.form-btn.outline {
    background-color: white;
    border-color: #CED4DA;
    color: #343A40;
}
.form-btn.outline:hover {
    background-color: #F8F9FA;
}
.form-btn.danger {
    background-color: white;
    border-color: #F1AEB5;
    color: #DC3545;
}
.form-btn:disabled {
    opacity: .5;
}
</style>
