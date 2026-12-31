import { defineStore, acceptHMRUpdate } from 'pinia'
import { EVENTTYPE, CALENDAR_TYPES } from '../model/constants'
import { useWorkoutStore } from '@/store/workoutStore'
import { LEFT_PANEL_WIDTH, RIGHT_PANEL_WIDTH, SELECTED_ITEM_TAB } from '../model/appDefaults'

/*
Local Storage:
DayCount
CalendarView
Selected Page
*/

export const useAppStore = defineStore('app', {
    state: () => ({
        windowWidth: undefined,
        windowHeight: undefined,
        windowOuterWidth: undefined,
        bodyOuterHeight: undefined,
        bodyOuterWidth: undefined,
        windowOuterHeight: undefined,
        mouseX: undefined,
        mouseY: undefined,
        browserType: undefined,
        isTouchscreen: undefined,
        isExtraSmall: undefined,
        selectedItemPanel: "todo",
        isTabBarShown: true,
        navbar: {
            active: "main",
            selectedPage: 'planner',
        },
        showLeftPanel: true,
        /* Calendar */
        isMobileCalendarShown: false,
        calendarMobile: {
            isShown: false,
            type: undefined
        },
        thumbnailCalendar: {
            monthCount: 1
        },
        planner: {
            selectedView: "week",
            dayCount: 7
        },
        itemPanel: {
            selected: (localStorage.getItem(`selected-item-panel`) == "undefined") 
                ? undefined : localStorage.getItem(`selected-item-panel`) 
                    || "todo",
            dashboard: {
                /* Design version shown by DashboardPanel; switched from DashboardPanelHeader's select */
                designVariant: localStorage.getItem('dashboard-panel-design-variant') || 'DashboardView',
            },
            briefing: {
                title: "Briefing",
                // Header toggles for the BriefingRethink variant
                noteFilter: 'all', // 'all' | 'brief' | 'debrief'
                showReasons: true,
                showPoints: true,
            },
            todo: {
                selectedTask: undefined,
                // For a phantom (unsaved) selected task: { saveEvent } resolving to its block's saved event, so the
                // task is created in its block when the form saves it (see IterationForm)
                selectedTaskContext: undefined,
                showRepeat: true,
                showTimeline: false,
                showRecommended: true,
                showHierarchy: true,
                sort: {
                    by: 'Default',
                    items: [
                        { id: 1, text: "Default" },
                        { id: 1, text: "Default2" },
                        { id: 2, text: "Backlog" },
                        { id: 3, text: "Custom" },
                        { id: 4, text: "Repetition" },
                        { id: 5, text: "Metric" },
                        { id: 5, text: "Memorization" },
                    ],
                },
            },
            goal: {
                showReverse: true,
                showTimeline: false,
                showHierarchy: true,
                sort: {
                    by: 'Priority',
                    items: [
                        { id: 1, text: "Dashboard" },
                        { id: 2, text: "Priority" },
                        { id: 3, text: "Timeframe" },
                        { id: 4, text: "Custom" },
                        { id: 5, text: "Repetition" },
                        { id: 6, text: "Metric" },
                        { id: 7, text: "Date" }
                    ]
                },
            },
            inventory: {
                title: "Inventory",
                showPrimary: true,
                showSecondary: false,
                showTertiary: false,
                primaryToggled: undefined,
                secondaryToggled: undefined,
                tertiaryToggled: undefined,
                clear: 0, // Incrementor to trigger watch value component
            },
            event: {
                type: undefined,
                event: undefined,
                panelQueue: []
            },
            workout: {
                /* Shared by WorkoutPanelHeader in the panel and in the mobile navbar */
                title: "Workout Dashboard",
                sortBy: localStorage.getItem('workout-panel-sort-by') || 'Custom',
                designVariants: {
                    workoutDashboard: 'WorkoutDashboard',
                    workoutActive: 'WorkoutActive',
                    workoutExercise: 'WorkoutExercise2',
                    exerciseList: 'ExerciseList2',
                    ...JSON.parse(localStorage.getItem('workout-panel-design-variants') || '{}')
                },
                selectedView: "dashboard",
                selectedWorkoutID: undefined,
                selectedExerciseID: undefined,
                activeExerciseID: undefined,
                exerciseFormID: undefined,
                sectionFormID: undefined,
                exerciseList: {
                    selectedSectionID: undefined,
                    nextExerciseCircuit: undefined,
                    nextExercisePosition: undefined,
                    isSelector: undefined
                },
                exerciseHistory: {
                    idExercise: undefined,
                    variationIDs: []
                },
                panelQueue: [ ],

            },
            /* Shown as the workout panel's 'ailment' view: opened from the workout dashboard or the AvatarPanel's Body tab */
            ailment: {
                view: "detail", // detail | summary
                ailmentID: undefined,
            },
        },
        nav: {
            selectedPage: localStorage.getItem(`selected-page`) || "planner",
            pages: [
                { id: 1, text: "Planner", route: "/planner" },
                { id: 2, text: "Items", route: "/items/todo" },
                { id: 3, text: "Physical View", route: "/physical-view" },
            ]
        },
        leftPanel: {
            isShown: true,
            width: parseInt(localStorage.getItem('left-panel-width') || `${LEFT_PANEL_WIDTH}`),
        },
        rightPanel: {
            isShown: true,
            width: parseInt(localStorage.getItem('right-panel-width') || `${RIGHT_PANEL_WIDTH}`),
        },
        body: {
            selectedTodoFormId: localStorage.getItem('selected-todo-form-id'),
            selectedGoalFormId: localStorage.getItem('selected-goal-form-id'),
        },
        itemTabs: {
            selectedTab: localStorage.getItem('selected-item-tab') || SELECTED_ITEM_TAB
        }
    }),
    getters: {
        bodyWidth() {
            return this.bodyOuterWidth;
        }
    },
    actions: {
        setWindowSize(width, height) {
            this.windowWidth = width;
            this.windowHeight = height;

            if (width < 576) {
                this.isExtraSmall = true;
            } else {
                this.isExtraSmall = false;
            }
        },
        setWindowOuterSize(width, height) {
            this.windowOuterWidth = width;
            this.windowOuterHeight = height;
        },
        setBodyOuterSize(width, height) {
            this.bodyOuterWidth = width;
            this.bodyOuterHeight = height;
        },
        setMouseXY(x, y) {
            this.mouseX = x;
            this.mouseY = y;
        },
        onMenuButtonClicked() {
            if (this.navbar.active == "main") {
                if (this.isTabBarShown) {
                    this.navbar.active = "itemPanel"
                    this.isTabBarShown = false;
                } else {
                    this.isTabBarShown = true;
                }
            } else {
                this.navbar.active = "main"
                if (!this.isTabBarShown) {
                    this.isTabBarShown = true;
                }
            }
        },
        /* Left Panel */
        toggleLeftPanel() {
            this.setLeftPanelVisibility(!this.leftPanel.isShown);
        },
        setLeftPanelVisibility(isVisible) {
            this.leftPanel.isShown = isVisible;
            localStorage.setItem('left-panel-visibility', isVisible);
        },
        setLeftPanelWidth(width) {
            this.leftPanel.width = width;
            localStorage.setItem('left-panel-width', width);
        },
        /* Right Panel */
        toggleRightPanel() {
            this.setRightPanelVisibility(!this.rightPanel.isShown);
        },
        setRightPanelVisibility(isVisible) {
            this.rightPanel.isShown = isVisible;
            localStorage.setItem('right-panel-visibility', isVisible);
        },
        setRightPanelWidth(width) {
            this.rightPanel.width = width;
            localStorage.setItem('right-panel-width', width);
        },
        selectPage(page) {
            this.nav.selectedPage = page;
            localStorage.setItem('selected-page', page);
        },
        selectTodoForm(id) {
            this.selectPage('todoForm');
            this.body.selectedTodoFormId = id;
            localStorage.setItem('selected-todo-form-id', id);
        },
        selectGoalForm(id) {
            this.selectPage('goalForm');
            this.body.selectedGoalFormId = id;
            localStorage.setItem('selected-goal-form-id', id);
        },
        selectPlannerView(view) {
            this.planner.selectedView = view;
        },
        setPlannerDayCount(count) {
            this.planner.dayCount = count;
        },
        selectItemTab(tab) {
            if (this.itemTabs.selectedTab == tab) {
                this.isTabBarShown = false;
            } else {
                this.itemTabs.selectedTab = tab;
                localStorage.setItem('selected-item-tab', tab);
            }
        },
        initItemPanels() {

        },
        onItemPanelTabButtonClicked(panel) {
            if (this.itemPanel.selected == panel) {
                if (this.navbar.active == "main") {
                    this.navbar.active = "itemPanel";
                } else {
                    this.isTabBarShown = false;
                }
            } else {
                this.setSelectedItemPanel(panel);
                this.navbar.active = "itemPanel";
            }
            // Auto-close the tab bar when the workout panel is selected
            if (panel == "workout") {
                this.isTabBarShown = false;
            }
        },
        /* Shows an ailment (view: detail, needs ailmentID) or the PT summary (view: summary) in the workout panel.
           The workout panel's back button returns to wherever it was */
        openAilmentPanel(view, ailmentID) {
            this.itemPanel.ailment.view = view;
            this.itemPanel.ailment.ailmentID = ailmentID;
            this.setSelectedItemPanel("workout");
            this.selectWorkoutView("ailment");
            this.navbar.active = "itemPanel";
        },
        setSelectedItemPanel(panel) {
            this.itemPanel.selected = panel;
            localStorage.setItem(`selected-item-panel`, panel);
        },
        setItemPanelSetting(panel, prop, value) {
            this.itemPanel[panel][prop] = value;
        },
        setItemPanelSortBy(panel, value) {
            this.itemPanel[panel].sort.by = value;
            localStorage.setItem(`${panel}-panel-sort-by`, value);
        },
        /* replace: swap the shown event (e.g. a phantom for its saved event) without adding a back step */
        async setSelectedEvent(eevent, replace) {
            let eventPanel = this.itemPanel.event;
            let isEventPanelType = [EVENTTYPE.TODO, EVENTTYPE.ROUTINE, EVENTTYPE.BLOCKROUTINE].includes(eevent.type.id);
            if (isEventPanelType && !replace) {
                // Only keep history while navigating within the event panel
                if (this.itemPanel.selected == "event") {
                    eventPanel.panelQueue.push({ type: eventPanel.type, event: eventPanel.event });
                } else {
                    eventPanel.panelQueue = [];
                }
            }

            if (eevent.type.id == EVENTTYPE.WORKOUT) {
                let workoutStore = useWorkoutStore();
                let workoutID = await workoutStore.getWorkoutIDFromEvent(eevent.id);
                this.selectWorkout(workoutID);
                this.itemPanel.selected = "workout";
            } else if (eevent.type.id == EVENTTYPE.TODO) {
                this.itemPanel.selected = "event";
                this.itemPanel.event.type = EVENTTYPE.TODO;
                this.itemPanel.event.event = eevent;
            } else if (eevent.type.id == EVENTTYPE.ROUTINE) {
                this.itemPanel.selected = "event";
                this.itemPanel.event.type = EVENTTYPE.ROUTINE;
                this.itemPanel.event.event = eevent;
            } else if (eevent.type.id == EVENTTYPE.BLOCKROUTINE) {
                this.itemPanel.selected = "event";
                this.itemPanel.event.type = EVENTTYPE.BLOCKROUTINE;
                this.itemPanel.event.event = eevent;
            }
        },
        setSelectedTask(task, context) {
            this.itemPanel.selected = "todo";
            this.itemPanel.todo.selectedTask = task;
            this.itemPanel.todo.selectedTaskContext = context;
        },
        toggleTabBar() {
            this.isTabBarShown = !this.isTabBarShown;
        },
        toggleMobileCalendar() {
            if (this.calendarMobile.isShown == false) {
                this.calendarMobile.type = CALENDAR_TYPES.WEEK;
                this.calendarMobile.isShown = true;
            } else if (this.calendarMobile.type == CALENDAR_TYPES.WEEK) {
                this.calendarMobile.type = CALENDAR_TYPES.MONTH;
                this.calendarMobile.isShown = true;
            } else if (this.calendarMobile.type == CALENDAR_TYPES.MONTH) {
                this.calendarMobile.type = undefined;
                this.calendarMobile.isShown = false;
            }
        },
        setCalendarMobileType(type) {
            if (type == CALENDAR_TYPES.WEEK) {
                this.calendarMobile.type = CALENDAR_TYPES.WEEK
            } else if (type == CALENDAR_TYPES.MONTH) {
                this.calendarMobile.type = CALENDAR_TYPES.MONTH
            }
        },
        /* Workout */
        selectWorkoutView(view) {
            let workoutPanel = this.itemPanel.workout
            if (workoutPanel.selectedView != view) {
                workoutPanel.panelQueue.push(workoutPanel.selectedView);
            }
            workoutPanel.selectedView = view;
        },
        /* Swaps the current view without queueing it, so back skips it */
        replaceWorkoutView(view) {
            this.itemPanel.workout.selectedView = view;
        },
        selectWorkout(id) {
            this.itemPanel.workout.selectedWorkoutID = id;
            this.selectWorkoutView("workoutActive")
        },
        selectExercise(id) {
            this.itemPanel.workout.selectedExerciseID = id;
            this.selectWorkoutView("workoutExercise")
        },
        setActiveExercise(id) {
            this.itemPanel.workout.activeExerciseID = id;
        },
        selectExerciseForm(idExercise) {
            this.itemPanel.workout.exerciseFormID = idExercise;
            this.selectWorkoutView("exerciseForm");
        },
        selectWorkoutSectionForm(idSection) {
            this.itemPanel.workout.sectionFormID = idSection;
            this.selectWorkoutView("workoutSectionForm");
        },
        selectExerciseHistory(idExercise, variationIDs) {
            this.itemPanel.workout.exerciseHistory.idExercise = idExercise;
            this.itemPanel.workout.exerciseHistory.variationIDs = [...variationIDs];
            this.selectWorkoutView("exerciseHistory")
        },
        /* No circuit adds new circuits at the end; a position needs a circuit */
        onAddExerciseToSection(idSection, circuit, position) {
            this.itemPanel.workout.exerciseList.selectedSectionID = idSection;
            this.itemPanel.workout.exerciseList.nextExerciseCircuit = circuit;
            this.itemPanel.workout.exerciseList.nextExercisePosition = position;
            this.itemPanel.workout.exerciseList.isSelector = true;

            this.selectWorkoutView("exerciseList");
        },
        onDoneExerciseSelection() {
            this.itemPanel.workout.exerciseList.selectedSectionID = undefined;
            this.itemPanel.workout.exerciseList.nextExerciseCircuit = undefined;
            this.itemPanel.workout.exerciseList.nextExercisePosition = undefined;
            this.itemPanel.workout.exerciseList.addedExerciseIDs = [];
            this.itemPanel.workout.exerciseList.isSelector = undefined;
        },
        onDoneWorkout() {
            this.itemPanel.workout.selectedWorkoutID = undefined;
            this.itemPanel.workout.selectedExerciseID = undefined;
            this.itemPanel.workout.activeExerciseID = undefined;
        },
        setDashboardPanelVariant(variant) {
            this.itemPanel.dashboard.designVariant = variant;
            localStorage.setItem('dashboard-panel-design-variant', variant);
        },
        setWorkoutPanelTitle(title) {
            this.itemPanel.workout.title = title;
        },
        /* A designVariants key sets that view's variant; no key sets the panel's sort */
        setWorkoutPanelVariant(key, variant) {
            let workoutPanel = this.itemPanel.workout;
            if (key) {
                workoutPanel.designVariants[key] = variant;
                localStorage.setItem('workout-panel-design-variants', JSON.stringify(workoutPanel.designVariants));
            } else {
                workoutPanel.sortBy = variant;
                localStorage.setItem('workout-panel-sort-by', variant);
            }
        },
        onBackWorkoutPanel() {
            this.itemPanel.workout.selectedView = this.itemPanel.workout.panelQueue.pop();
        },
        onBackEventPanel() {
            let previous = this.itemPanel.event.panelQueue.pop();
            this.itemPanel.event.type = previous ? previous.type : undefined;
            this.itemPanel.event.event = previous ? previous.event : undefined;
        }
    },
})

/* Hot-swap the store's actions and getters in dev, so components that hot-update don't call an outdated store */
if (import.meta.hot) {
    import.meta.hot.accept(acceptHMRUpdate(useAppStore, import.meta.hot));
}
