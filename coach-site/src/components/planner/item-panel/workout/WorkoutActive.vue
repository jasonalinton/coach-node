<template>
    <div class="workout-active d-flex flex-column flex-grow-1 overflow-scroll"
         :class="{ 'is-active': isActive }">
        <div class="label d-flex flex-row justify-content-between align-items-center">
            <div class="d-flex flex-row align-items-center overflow-hidden">
                <img class="icon-button me-1"
                     src='/icon/previous.png' width="24" height="24"
                     @click.prevent="back"/>
                <span class="workout-name">{{ name }}</span>
            </div>
            <div class="d-flex flex-row align-items-center position-relative flex-shrink-0">
                <span class="points me-2">{{ points }}</span>
                <button class="menu-button" :class="{ 'open': menu.isShown }" type="button" title="Workout menu"
                        @click.stop="toggleMenu">
                    <svg width="20" height="20" viewBox="0 0 20 20"><circle cx="4" cy="10" r="1.6"/><circle cx="10" cy="10" r="1.6"/><circle cx="16" cy="10" r="1.6"/></svg>
                </button>
                <!-- Workout Menu -->
                <div v-if="menu.isShown" class="context-menu d-flex flex-column" @click.stop>
                    <template v-if="!startAt">
                        <button class="context-item start" type="button" @click="startWorkout">
                            <svg width="16" height="16" viewBox="0 0 16 16"><path d="M5 3.5l7.5 4.5L5 12.5z"/></svg>Start workout
                        </button>
                        <div class="divider"></div>
                    </template>
                    <template v-if="newSectionTypes.length">
                        <button class="context-item" type="button" @click="menu.showSectionTypes = !menu.showSectionTypes">
                            <img src="/icon/add-button.png" width="16" height="16"/>Add section
                        </button>
                        <button v-for="sectionType in (menu.showSectionTypes ? newSectionTypes : [])" :key="sectionType.id"
                                class="context-item section-type" type="button" @click="addSection(sectionType.id)">
                            {{ sectionType.text }}
                        </button>
                    </template>
                    <button class="context-item" type="button" @click="toggleLoops">
                        <svg width="16" height="16" viewBox="0 0 16 16"><path d="M6 6.5V12a3 3 0 0 0 6 0V5a3 3 0 0 0-6 0v-.2M4.4 3.4L6 5l1.6-1.6" fill="none" stroke="#555" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
                        <span class="flex-grow-1">Circuit loops</span>
                        <span class="switch" :class="{ 'on': showLoops }"></span>
                    </button>
                    <template v-if="!completion.isActive">
                        <div class="divider"></div>
                        <button class="context-item" type="button" @click="toggleSettings">
                            <svg width="16" height="16" viewBox="0 0 16 16"><path d="M6.9 1.5h2.2l.3 1.7 1.2.7 1.6-.6 1.1 1.9-1.3 1.1v1.4l1.3 1.1-1.1 1.9-1.6-.6-1.2.7-.3 1.7H6.9l-.3-1.7-1.2-.7-1.6.6-1.1-1.9 1.3-1.1V6.3L2.7 5.2l1.1-1.9 1.6.6 1.2-.7z" fill="none" stroke="#555" stroke-width="1.1" stroke-linejoin="round"/><circle cx="8" cy="7.7" r="1.8" fill="none" stroke="#555" stroke-width="1.1"/></svg>{{ settings.isShown ? 'Hide settings' : 'Settings' }}
                        </button>
                    </template>
                </div>
            </div>
        </div>
        <!-- Settings (opened from the workout menu) -->
        <div v-if="settings.isShown && !completion.isActive" class="settings">
            <div class="d-flex flex-row justify-content-between align-items-center mt-2">
                <span class="settings-title">Settings</span>
                <button type="button" class="btn btn-link btn-sm p-0" @click="toggleSettings">Close</button>
            </div>
            <div class="d-flex flex-column mt-2">
                <!-- Type -->
                <div class="input-wrapper d-flex flex-row mb-2">
                    <label class="me-1" :for="`workout-type`">Type</label>
                    <select :id="`workout-type`" class="form-select form-select-sm" aria-label="select" v-model="workout.idType"> 
                        <option :value="null">None</option> 
                        <option v-for="workoutType in workoutTypes" v-bind:key="workoutType.id" :value="workoutType.id">{{workoutType.text}}</option> 
                    </select>
                </div>
                <!-- Time -->
                <div class="d-flex flex-column">
                    <DateTimeSelector class="date-selector" :class="{ 'invalid': !completion.isValid }"
                                        :dateTime="startAt" @onChange="setIterationTime($event, 'start')"/>
                    <DateTimeSelector class="date-selector mt-2" :class="{ 'invalid': !completion.isValid }"
                                        :dateTime="endAt" @onChange="setIterationTime($event, 'end')"/>
                </div>
                <!-- Is Template -->
                <div class="d-flex flex-row justify-items-start mt-2">
                    <input type="checkbox" id="is-template" v-model="workout.isTemplate" />
                    <label class="ms-1" for="is-template">Is Template</label>
                </div>
                <!-- Save -->
                <button type="button" class="btn btn-primary mt-2 mb-2" @click="saveSettings()">Save</button>
                <!-- Delete -->
                <button v-if="!settings.confimDelete" type="button" class="btn btn-danger mb-2" @click="settings.confimDelete = true">Delete</button>
                <!-- Delete Confirmation -->
                <div v-if="settings.confimDelete" class="d-flex flex-row mb-2 align-items-center">
                    <span>Are you sure?</span>
                    <button type="button" class="btn btn-warning ms-2" @click="settings.confimDelete = false">Cancel</button>
                    <button type="button" class="btn btn-danger ms-2" @click="deleteWorkout">Delete</button>
                </div>
            </div>
        </div>
        <div class="d-flex flex-column">
            <WorkoutSection v-for="section in sections" :key="section.id"
                            :section="section" :isActive="isActive" :settings="sectionSettings.find(x => x.id == section.id)"
                            :showLoops="showLoops" :time="sectionTimes[section.id]"
                            class="mt-2"/>
        </div>
        <!-- Add Section -->
        <div v-if="newSectionTypes.length && !completion.isActive" class="add-section d-flex flex-column mt-2">
            <button v-if="!addSectionShown" class="add-section-button" type="button" @click="addSectionShown = true">
                + Add section
            </button>
            <div v-else class="d-flex flex-row flex-wrap align-items-center gap-2">
                <button v-for="sectionType in newSectionTypes" :key="sectionType.id"
                        class="section-chip" type="button" @click="addSection(sectionType.id)">
                    {{ sectionType.text }}
                </button>
                <button class="btn btn-link btn-sm p-0 ms-auto" type="button" @click="addSectionShown = false">Cancel</button>
            </div>
        </div>
        <!-- Completion Controls -->
        <div v-if="isActive" class="completion d-flex flex-column justify-content-center position-sticky bottom-0">
            <QuickLogExercise v-if="!completion.isActive" :elapsed="timeSinceStart" @stop="stopWorkout" />
            <div v-if="completion.isActive" class="form-group d-flex flex-column">
                    <span class="finish-title">{{ duration ? `Finish workout · ${duration}` : 'Finish workout' }}</span>
                    <!-- Time -->
                    <div class="time-row d-flex flex-row align-items-center mt-2">
                        <label>Start</label>
                        <DateTimeSelector class="date-selector flex-grow-1" :class="{ 'invalid': !completion.isValid }"
                                            :dateTime="startAt" @onChange="setIterationTime($event, 'start')"/>
                    </div>
                    <div class="time-row d-flex flex-row align-items-center mt-2">
                        <label>End</label>
                        <DateTimeSelector class="date-selector flex-grow-1" :class="{ 'invalid': !completion.isValid }"
                                            :dateTime="endAt" @onChange="setIterationTime($event, 'end')"/>
                    </div>
                    <!-- Create Event -->
                    <div class="d-flex flex-row justify-items-start mt-2">
                        <span class="create-event" :class="{ 'selected': completion.createEvent }"
                              @click="completion.createEvent = !completion.createEvent">
                            Create Event
                        </span>
                    </div>
                    <!-- Log Buttom -->
                    <div class="d-flex flex-row mt-2">
                        <button type="button" class="btn btn-primary flex-grow-1" @click="completeWorkout">Log</button>
                        <button type="button" class="btn btn-outline-secondary ms-2" @click="cancelCompletion">Cancel</button>
                    </div>
            </div>
        </div>
    </div>
</template>

<script>
import { useAppStore } from '@/store/appStore'
import { useWorkoutStore } from '@/store/workoutStore';
import WorkoutSection from './WorkoutSection.vue';
import DateTimeSelector from '../../../controls/select/DateTimeSelector.vue';
import { timeSince } from '../../../../../utility/timeUtility';
import QuickLogExercise from './QuickLogExercise.vue';
import { workoutTypes, workoutSectionTypes } from '../../../../model/types.js';

export default {
    name: 'WorkoutActive',
    components: { WorkoutSection, DateTimeSelector, QuickLogExercise },
    props: {
        
    },
    setup() {
        return {
            appStore: useAppStore(),
            workoutStore: useWorkoutStore()
        };
    },
    data: function () {
        return {
            workoutTypes: workoutTypes,
            now: Date.now(),
            settings: {
                isShown: false,
                confimDelete: false
            },
            menu: {
                isShown: false,
                showSectionTypes: false
            },
            addSectionShown: false,
            /* Set from the menu and saved per workout; undefined falls back to hasCircuits */
            loopsOverride: undefined,
            completion: {
                isActive: false,
                isValid: true,
                createEvent: true
            },
            startAt: undefined,
            endAt: undefined
        }
    },
    created: function() {
        var _this = this
        setInterval(function () {
            _this.now = Date.now()
        }, 1000);
    },
    mounted: function() {
        document.addEventListener('click', this.closeMenu);
    },
    unmounted: function() {
        document.removeEventListener('click', this.closeMenu);
    },
    computed: {
        id() {
            return this.appStore.itemPanel.workout.selectedWorkoutID;
        },
        workout() {
            if (this.id) {
                let workout = this.workoutStore.getWorkout(this.id);
                return workout;
            }
            return undefined;
        },
        name() {
            return (this.workout) ? this.workout.name : "Loading..."
        },
        sections() {
            if (this.workout) {
                return this.workout.sections;
            }
            return [];
        },
        isActive() {
            if ((this.startAt && !this.endAt) || this.completion.isActive) {
                return true;
            }
            return false;
        },
        isComplete() {
            if (this.workout) {
                if (this.workout && this.workout.iteration && this.workout.iteration.completedAt) {
                        return true;
                }
            }
            return false;
        },
        timeSinceStart() {
            if (this.isActive && this.startAt) {
                let startAt = new Date(this.startAt);
                return timeSince(startAt, this.now);
            } else {
                return undefined;
            }
        },
        duration() {
            if (this.startAt && this.endAt && this.completion.isValid) {
                return timeSince(new Date(this.startAt), +new Date(this.endAt));
            }
            return undefined;
        },
        /* Any circuit with 2+ exercises */
        hasCircuits() {
            return this.sections.some(section => {
                let counts = {};
                return section.exercises.some(x => (counts[x.circuit ?? 0] = (counts[x.circuit ?? 0] ?? 0) + 1) > 1);
            });
        },
        showLoops() {
            return this.loopsOverride ?? this.hasCircuits;
        },
        /* Each section runs from its first logged set to its last; the section the quick log is on counts live.
         * Hidden until a set in the section is logged */
        sectionTimes() {
            let times = {};
            let activeExerciseID = this.appStore.itemPanel.workout.activeExerciseID;
            this.sections.forEach(section => {
                let loggedTimes = section.exercises
                    .flatMap(x => this.workoutStore.getSets(x.idWorkoutExercise))
                    .filter(set => set.iteration?.completedAt)
                    .map(set => +new Date(set.iteration.completedAt));
                if (!loggedTimes.length) return;
                let isCurrent = this.isActive && !this.completion.isActive
                    && section.exercises.some(x => x.idWorkoutExercise == activeExerciseID);
                let end = isCurrent ? this.now : Math.max(...loggedTimes);
                times[section.id] = formatDuration(end - Math.min(...loggedTimes));
            });
            return times;
        },
        /* Section types the workout doesn't have yet */
        newSectionTypes() {
            return workoutSectionTypes.filter(type => !this.sections.some(section => section.idSectionType == type.id));
        },
        points() {
            return (this.workout) ? this.workout.points : 0;
        },
        sectionSettings() {
            if (this.workout) {
                var settings = this.workoutStore.getDisplaySettings(this.workout.id);
                return settings.sections;
            }
            return undefined;
        }
    },
    methods: {
        stopWorkout,
        cancelCompletion,
        completeWorkout,
        setIterationTime,
        validateTimes,
        deleteWorkout,
        saveSettings,
        startWorkout,
        addSection,
        toggleMenu() {
            this.menu.isShown = !this.menu.isShown;
            this.menu.showSectionTypes = false;
        },
        closeMenu() {
            this.menu.isShown = false;
        },
        loadLoopsOverride() {
            let saved = null;
            try {
                saved = localStorage.getItem(`workout-active-circuit-loops-${this.id}`);
            } catch { /* fall back to the default */ }
            this.loopsOverride = (saved == null) ? undefined : saved == 'true';
        },
        toggleLoops() {
            this.loopsOverride = !this.showLoops;
            try {
                localStorage.setItem(`workout-active-circuit-loops-${this.id}`, this.loopsOverride);
            } catch { /* not saved; the toggle still applies until the panel changes workout */ }
        },
        toggleSettings() {
            this.closeMenu();
            this.settings.isShown = !this.settings.isShown;
            this.settings.confimDelete = false;
        },
        back() {
            this.appStore.onBackWorkoutPanel();
        }
    },
    watch: {
        workout: {
            handler(workout, oldWorkout) {
                if (!workout) return;
                let iteration = workout.iteration;
                // Switching workouts: drop the previous workout's times
                if (oldWorkout && oldWorkout.id != workout.id) {
                    this.startAt = undefined;
                    this.endAt = undefined;
                    this.completion.isActive = false;
                }
                if (iteration && iteration.startAt) {
                    this.startAt = iteration.startAt;
                }
                if (iteration && iteration.endAt) {
                    this.endAt = iteration.endAt;
                }
            },
            immediate: true
        },
        id: {
            handler(value) {
                let exercise = this.workoutStore.getActiveExercise(value);
                if (exercise) this.appStore.setActiveExercise(exercise.idWorkoutExercise);
                this.loadLoopsOverride();
            },
            immediate: true
        }
    }
}

/* 6:12, or 1:04:09 past an hour */
function formatDuration(ms) {
    let seconds = Math.max(0, Math.floor(ms / 1000));
    let hours = Math.floor(seconds / 3600);
    let minutes = Math.floor((seconds % 3600) / 60);
    let secs = String(seconds % 60).padStart(2, '0');
    return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${secs}` : `${minutes}:${secs}`;
}

/* Same as starting from the workout list: starts a copy, which replaces this workout in the panel */
function startWorkout() {
    this.closeMenu();
    this.workoutStore.copyAndStartWorkout(this.workout.id, new Date())
        .then((workout) => {
            if (workout) this.appStore.itemPanel.workout.selectedWorkoutID = workout.id;
        });
}

/* A new section isn't shown until it has exercises, so go straight to picking them */
function addSection(idSectionType) {
    this.closeMenu();
    this.addSectionShown = false;
    this.workoutStore.addWorkoutSection(this.workout.id, idSectionType)
        .then((idWorkoutSection) => {
            if (idWorkoutSection) this.appStore.onAddExerciseToSection(idWorkoutSection);
        });
}

function stopWorkout() {
    if (!this.completion.isActive) {
        let sets = this.sections
            .flatMap(x => x.exercises).flatMap(x => x.sets)
            .filter(set => set.iteration && set.iteration.completedAt);
            
        if (sets.length > 0) {
            let lastLoggedTime = new Date(sets[0].iteration.completedAt);
            sets.forEach(set => {
                if (set.iteration && set.iteration.completedAt) {
                    let completedAt = new Date(set.iteration.completedAt);
                    if (+completedAt > +lastLoggedTime) {
                        lastLoggedTime = completedAt;
                    }
                }
            });
            this.endAt = lastLoggedTime.toJSON();
        }
        this.validateTimes();
        this.completion.isActive = !this.completion.isActive;
        this.settings.isShown = false;
    }
}

function cancelCompletion() {
    this.endAt = undefined;
    this.completion.isActive = false;
}

function completeWorkout() {
    if (this.completion.isValid) {
        this.workoutStore.completeWorkout(this.workout.id, this.startAt, this.endAt, this.completion.createEvent)
        .then(() => {
            this.completion.isActive = false;
            this.back();
        });
    }
}

function setIterationTime(value, endpoint) {
    if (value) {
        if (endpoint == "start") {
            this.startAt = value;
        } else if (endpoint == "end") {
            this.endAt = value;
        }
        this.validateTimes();
    }
}

function validateTimes() {
    let iteration = this.workout.iteration || undefined;
    if (iteration) {
        if (this.startAt && this.endAt) {
            if (+new Date(this.startAt) > +new Date(this.endAt)) {
                this.completion.isValid = false;
            } else if (+new Date(this.startAt) <= +new Date(this.endAt)) {
                this.completion.isValid = true;
            }
        } else if (!this.endAt) {
            this.completion.isValid = false;
        } else {
            this.completion.isValid = true;
        }
    }
}

function deleteWorkout() {
    let model = { 
        id: this.id,
        isDeleted: true,
    };

    this.workoutStore.saveWorkout(model);
    this.appStore.onDoneWorkout();
    this.back();
}

function saveSettings() {
    let model = { 
        id: this.id,
        idType: this.workout.idType,
        isTypeUpdated: true,
        isUpdated: true,
        startAt: {
            isUpdated: this.startAt != undefined,
            value: this.startAt
        },
        endAt: {
            isUpdated: this.endAt != undefined,
            value: this.endAt
        },
        isTemplate: {
            isUpdated: true,
            value: this.workout.isTemplate
        },
     };
     
     this.workoutStore.saveWorkout(model);
}

</script>

<style scoped>
.workout-active {
    padding-top: 12px;
    padding-bottom: 12px;
}

.workout-active.is-active {
    padding-bottom: 0px;
}

/* Fill the panel so the quick log sits at the bottom even when the workout is short */
.workout-active {
    min-height: 0;
}

.completion {
    margin-top: auto;
}

.label {
    padding: 0 8px 4px 8px;
}

.workout-name {
    font-size: 18px;
    font-weight: 600;
    line-height: 24px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.points {
    font-size: 16px;
    line-height: 24px;
}

.menu-button {
    display: flex;
    padding: 2px;
    border: none;
    border-radius: 4px;
    background-color: transparent;
    fill: #555555;
}

.menu-button:hover,
.menu-button.open {
    background-color: #E9ECEF;
}

.context-menu {
    position: absolute;
    top: calc(100% + 4px);
    right: 0;
    z-index: 10;
    padding: 4px 0;
    background-color: white;
    border: 1px solid #DEE2E6;
    border-radius: 6px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.context-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 16px 6px 12px;
    border: none;
    background-color: transparent;
    font-size: 14px;
    line-height: 20px;
    text-align: start;
    white-space: nowrap;
}

.context-item:hover {
    background-color: #F5F5F5;
}

.context-item.start {
    color: #0D6EFD;
    fill: #0D6EFD;
}

.add-section {
    padding: 0 12px;
}

.add-section-button {
    padding: 10px;
    border: 1px dashed #CED4DA;
    border-radius: 6px;
    background-color: transparent;
    color: #6C757D;
    font-size: 14px;
}

.add-section-button:hover {
    background-color: #F8F9FA;
}

.section-chip {
    padding: 4px 12px;
    border: 1px solid #CED4DA;
    border-radius: 14px;
    background-color: white;
    font-size: 14px;
}

.section-chip:hover {
    background-color: #F5F5F5;
}

.context-item.section-type {
    padding-left: 36px;
}

.switch {
    position: relative;
    width: 28px;
    height: 16px;
    margin-left: 8px;
    border-radius: 8px;
    background-color: #CED4DA;
    transition: background-color .2s;
}

.switch::after {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background-color: white;
    transition: transform .2s;
}

.switch.on {
    background-color: #0D6EFD;
}

.switch.on::after {
    transform: translateX(12px);
}

.context-menu .divider {
    height: 1px;
    margin: 4px 0;
    background-color: #DEE2E6;
}

.completion {
    background-color: white;
}

.completion .form-group {
    padding: 12px;
    border-top: 1px solid #E0E0E0;
}

.finish-title {
    font-size: 14px;
    font-weight: 600;
    line-height: 20px;
    text-align: start;
}

.time-row label {
    width: 44px;
    font-size: 14px;
    color: #6C757D;
    text-align: start;
}

.date-selector.invalid {
    border: solid 1px red;
}

.settings-header {
    padding-left: 12px;
}

.settings {
    padding: 0 12px 8px 12px;
    border-bottom: 1px solid #E0E0E0;
}

.settings-title {
    font-weight: 600;
}

.create-event {
    cursor: pointer;
    padding: 4px 4px;
    line-height: 14px;
    font-size: 14px;
    background-color: var(--pill-default);
    border-radius: 4px;
    border: transparent solid 1px;
}
.create-event:hover {
    border: var(--pill-border-hover) solid 1px;
}
.create-event.selected {
    border: var(--pill-border-hover) solid 1px;
    background-color: var(--pill-background-selected);
}
.create-event:active {
    background-color: var(--pill-background-selected);
}
</style>