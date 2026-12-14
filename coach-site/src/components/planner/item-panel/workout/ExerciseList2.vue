<template>
    <ExerciseForm v-if="selectedExerciseID" :id="selectedExerciseID" @back="selectedExerciseID = undefined" />
    <div v-else class="exercise-list-2 d-flex flex-column flex-grow-1">
        <!-- Pick -->
        <template v-if="step == 'pick'">
            <div class="list-header d-flex flex-column">
                <div class="title-row d-flex flex-row align-items-center">
                    <div class="d-flex flex-column flex-grow-1 overflow-hidden">
                        <span class="eyebrow">{{ isSelector ? 'Adding to' : 'Exercises' }}</span>
                        <span class="title">{{ isSelector ? targetName : 'All exercises' }}</span>
                    </div>
                    <button class="round-button" type="button" title="Close" @click="back">
                        <svg width="12" height="12" viewBox="0 0 12 12"><path d="m2 2 8 8m0-8-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
                    </button>
                </div>
                <label class="search d-flex flex-row align-items-center">
                    <svg width="16" height="16" viewBox="0 0 16 16"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m11 11 3.2 3.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
                    <input type="text" v-model="searchTerm" placeholder="Search or create an exercise" spellcheck="false" />
                    <button v-if="searchTerm" class="clear" type="button" title="Clear" @click="searchTerm = ''">
                        <svg width="10" height="10" viewBox="0 0 10 10"><path d="m2 2 6 6m0-6-6 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
                    </button>
                </label>
                <div v-if="muscleGroupChips.length" class="chips d-flex flex-row">
                    <button class="chip" :class="{ active: !idMuscleGroup }" type="button" @click="idMuscleGroup = undefined">All</button>
                    <button v-for="group in muscleGroupChips" :key="group.id"
                            class="chip" :class="{ active: idMuscleGroup == group.id }" type="button"
                            @click="idMuscleGroup = (idMuscleGroup == group.id) ? undefined : group.id">{{ group.name }}</button>
                </div>
            </div>

            <div class="body position-relative flex-grow-1">
                <div class="scroll" ref="scroll" :class="{ 'has-tray': isSelector && picked.length }">
                    <!-- No match: create it here -->
                    <div v-if="searchTerm.trim() && filtered.length == 0" class="create-card d-flex flex-column">
                        <span class="muted">Nothing called "{{ searchTerm.trim() }}" yet</span>
                        <button class="create-row d-flex flex-row align-items-center" type="button"
                                :disabled="isCreating" @click="createExercise">
                            <span class="add-dot filled">
                                <svg width="12" height="12" viewBox="0 0 12 12"><path d="M6 1.5v9M1.5 6h9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
                            </span>
                            <span>{{ isCreating ? 'Creating…' : `Create "${titleCase(searchTerm.trim())}"` }}</span>
                        </button>
                        <span class="eyebrow">Main muscle group</span>
                        <div class="d-flex flex-row flex-wrap gap-6">
                            <button v-for="group in mainMuscleGroups" :key="group.id"
                                    class="chip" :class="{ active: newMuscleGroupIDs.includes(group.id) }" type="button"
                                    @click="toggleNewMuscleGroup(group.id)">{{ group.name }}</button>
                        </div>
                        <span class="note">
                            Creates it{{ isSelector ? ' and picks it' : '' }}. Media and variations can be added later from the
                            <a href="#" @click.prevent="selectedExerciseID = -1">full exercise form</a>.
                        </span>
                    </div>

                    <section v-for="section in sections" :key="section.key" class="group" :ref="section.key">
                        <div class="eyebrow">{{ section.label }}</div>
                        <div v-for="exercise in section.exercises" :key="exercise.id"
                             class="row-item d-flex flex-row align-items-center" :class="{ picked: isPicked(exercise) }"
                             v-media="mediaIDs(exercise)" @click="onRowClicked(exercise)">
                            <span class="thumb" :style="thumbStyle(exercise)"></span>
                            <span class="text d-flex flex-column">
                                <span class="name">{{ exercise.name }}</span>
                                <span class="meta-row d-flex flex-row align-items-center">
                                    <span v-if="inWorkout[exercise.id]" class="in-workout d-flex flex-row align-items-center" title="Already in this workout">
                                        <svg width="10" height="10" viewBox="0 0 10 10"><rect x="1" y="1.5" width="8" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3 4.2h4M3 6.2h2.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>
                                        {{ inWorkoutText(exercise) }}
                                    </span>
                                    <span class="meta">{{ meta(exercise) }}</span>
                                </span>
                            </span>
                            <span class="add-dot" :class="{ filled: isPicked(exercise), chevron: !isSelector }">
                                <svg v-if="!isSelector" width="12" height="12" viewBox="0 0 12 12"><path d="m4.5 2.5 3.5 3.5-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
                                <svg v-else-if="isPicked(exercise)" width="12" height="12" viewBox="0 0 12 12"><path d="m2 6.3 2.5 2.5L10 3.3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
                                <svg v-else width="12" height="12" viewBox="0 0 12 12"><path d="M6 1.5v9M1.5 6h9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
                            </span>
                        </div>
                    </section>

                    <!-- Some matches, none exact: still offer to create it -->
                    <button v-if="searchTerm.trim() && filtered.length && !hasExactMatch" class="create-inline d-flex flex-row align-items-center"
                            type="button" :disabled="isCreating" @click="createExercise">
                        <span class="add-dot filled">
                            <svg width="12" height="12" viewBox="0 0 12 12"><path d="M6 1.5v9M1.5 6h9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
                        </span>
                        <span>{{ isCreating ? 'Creating…' : `Create "${titleCase(searchTerm.trim())}"` }}</span>
                    </button>
                </div>

                <!-- Jump to a letter -->
                <div v-if="showRail" class="rail d-flex flex-column">
                    <button v-for="group in letterGroups" :key="group.letter" type="button"
                            @click="scrollToLetter(group.letter)">{{ group.letter }}</button>
                </div>

                <!-- Picks so far -->
                <div v-if="isSelector && picked.length" class="tray d-flex flex-column">
                    <div class="d-flex flex-row flex-wrap gap-6">
                        <button v-for="exercise in pickedExercises" :key="exercise.id" class="tray-chip d-flex flex-row align-items-center"
                                type="button" title="Remove" @click="unpick(exercise.id)">
                            {{ exercise.name }}{{ inWorkout[exercise.id] ? ` · ${ordinal(inWorkout[exercise.id].count + 1)}` : '' }}
                            <svg width="10" height="10" viewBox="0 0 10 10"><path d="m2 2 6 6m0-6-6 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
                        </button>
                    </div>
                    <button class="primary" type="button" @click="goToSetup">
                        Next: set up {{ picked.length }} {{ picked.length == 1 ? 'exercise' : 'exercises' }}
                    </button>
                </div>
            </div>
        </template>

        <!-- Set up before adding -->
        <template v-else>
            <div class="list-header d-flex flex-column">
                <div class="title-row d-flex flex-row align-items-center">
                    <button class="round-button" type="button" title="Back" @click="step = 'pick'">
                        <svg width="12" height="12" viewBox="0 0 12 12"><path d="M7.5 2 3.5 6l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
                    </button>
                    <div class="d-flex flex-column flex-grow-1 overflow-hidden">
                        <span class="eyebrow">Set up</span>
                        <span class="title">{{ picked.length }} {{ picked.length == 1 ? 'exercise' : 'exercises' }} → {{ sectionName }}</span>
                    </div>
                </div>
            </div>
            <div class="body position-relative flex-grow-1">
                <div class="scroll has-tray">
                    <!-- Only when the workout is going and something in the section is logged -->
                    <div v-if="lastLogged" class="placement-card d-flex flex-column">
                        <span class="eyebrow">Place in {{ sectionName }}</span>
                        <button class="option d-flex flex-row align-items-center" :class="{ active: placement == 'afterLogged' }"
                                type="button" @click="placement = 'afterLogged'">
                            <span class="radio"></span>
                            <span class="d-flex flex-column">
                                <span class="option-title">After last logged</span>
                                <span class="meta">Right after {{ lastLogged.name }}{{ lastLogged.nextName ? `, before ${lastLogged.nextName}` : '' }}</span>
                            </span>
                        </button>
                        <button class="option d-flex flex-row align-items-center" :class="{ active: placement == 'end' }"
                                type="button" @click="placement = 'end'">
                            <span class="radio"></span>
                            <span class="d-flex flex-column">
                                <span class="option-title">End of {{ sectionName }}</span>
                                <span class="meta">After {{ lastLogged.lastName }}</span>
                            </span>
                        </button>
                    </div>
                    <div v-for="(exercise, index) in pickedExercises" :key="exercise.id" class="setup-card d-flex flex-column">
                        <div class="d-flex flex-row align-items-center">
                            <span class="thumb small" :style="thumbStyle(exercise)"></span>
                            <span class="text d-flex flex-column">
                                <span class="name">{{ exercise.name }}</span>
                                <span class="meta">{{ lastSessionText(exercise) }}</span>
                            </span>
                            <button class="round-button small" type="button" title="Remove" @click="unpick(exercise.id)">
                                <svg width="10" height="10" viewBox="0 0 10 10"><path d="m2 2 6 6m0-6-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
                            </button>
                        </div>
                        <div v-if="inWorkout[exercise.id]" class="meta-row d-flex flex-row align-items-center">
                            <span class="in-workout d-flex flex-row align-items-center">
                                <svg width="10" height="10" viewBox="0 0 10 10"><rect x="1" y="1.5" width="8" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3 4.2h4M3 6.2h2.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>
                                {{ inWorkoutText(exercise) }}
                            </span>
                            <span class="meta">This adds a {{ ordinal(inWorkout[exercise.id].count + 1) }} {{ exercise.name }}</span>
                        </div>
                        <div class="segmented d-flex flex-row">
                            <button v-for="measure in MEASURES" :key="measure.id" type="button"
                                    :class="{ active: setups[exercise.id].measures.includes(measure.id) }"
                                    @click="toggleMeasure(exercise.id, measure.id)">{{ measure.label }}</button>
                        </div>
                        <div class="steppers d-flex flex-row flex-wrap">
                            <div class="stepper-field d-flex flex-column">
                                <span class="eyebrow">Sets</span>
                                <div class="stepper d-flex flex-row align-items-center">
                                    <button type="button" @click="nudge(exercise.id, 'sets', -1, 1)">−</button>
                                    <span>{{ setups[exercise.id].sets }}</span>
                                    <button type="button" @click="nudge(exercise.id, 'sets', 1, 1)">+</button>
                                </div>
                            </div>
                            <div v-for="measure in activeMeasures(exercise.id)" :key="measure.id" class="stepper-field d-flex flex-column">
                                <span class="eyebrow">{{ measure.unit }}</span>
                                <div class="stepper d-flex flex-row align-items-center">
                                    <button type="button" @click="nudge(exercise.id, measure.prop, -measure.step, 0)">−</button>
                                    <span>{{ setups[exercise.id][measure.prop] }}</span>
                                    <button type="button" @click="nudge(exercise.id, measure.prop, measure.step, 0)">+</button>
                                </div>
                            </div>
                        </div>
                        <label v-if="canSuperset && index < pickedExercises.length - 1" class="toggle-row d-flex flex-row align-items-center">
                            <input type="checkbox" v-model="setups[exercise.id].supersetWithNext" />
                            <span class="toggle"></span>
                            Superset with {{ pickedExercises[index + 1].name }}
                        </label>
                    </div>
                </div>
                <div class="footer d-flex flex-column">
                    <button class="primary" type="button" :disabled="isSaving || picked.length == 0" @click="addToSection">
                        {{ isSaving ? 'Adding…' : `Add to ${sectionName}` }}
                    </button>
                </div>
            </div>
        </template>
    </div>
</template>

<script>
import { useAppStore } from '@/store/appStore';
import { useWorkoutStore } from '@/store/workoutStore';
import { useMediaStore } from '@/store/mediaStore';
import { workoutSectionTypes } from '../../../../model/types';
import { sortAlphaAsc, replaceOrAddItem } from '../../../../../utility';
import ExerciseForm from './ExerciseForm.vue';

/* What a set records; each adds a stepper in the set-up step */
const MEASURES = [
    { id: 'reps', label: 'Reps', prop: 'reps', unit: 'Reps', step: 1, default: 10 },
    { id: 'weight', label: 'Weight', prop: 'weight', unit: 'Weight (lb)', step: 5, default: 25 },
    { id: 'hold', label: 'Hold', prop: 'holdSeconds', unit: 'Hold (sec)', step: 5, default: 30 },
    { id: 'time', label: 'Time', prop: 'timeSeconds', unit: 'Time (sec)', step: 15, default: 60 },
];
const RECENT_COUNT = 5;
const DAY = 24 * 60 * 60 * 1000;

export default {
    name: 'ExerciseList2',
    components: { ExerciseForm },
    /* Fetches an exercise's thumbnail once its row scrolls near view, not for the whole library up front */
    directives: {
        media: {
            mounted(el, binding) {
                el._mediaIDs = binding.value;
                binding.instance.mediaObserver?.observe(el);
            },
            updated(el, binding) {
                el._mediaIDs = binding.value;
            },
            beforeUnmount(el, binding) {
                binding.instance.mediaObserver?.unobserve(el);
            }
        }
    },
    setup() {
        return {
            appStore: useAppStore(),
            workoutStore: useWorkoutStore(),
            mediaStore: useMediaStore()
        };
    },
    data: function () {
        return {
            MEASURES,
            step: 'pick',
            searchTerm: "",
            idMuscleGroup: undefined,
            picked: [],
            setups: {},
            newMuscleGroupIDs: [],
            selectedExerciseID: undefined,
            isCreating: false,
            isSaving: false,
            /* 'afterLogged' or 'end', when lastLogged offers the choice */
            placement: 'afterLogged'
        }
    },
    created: function() {
        this.mediaObserver = new IntersectionObserver(entries => {
            entries.filter(x => x.isIntersecting).forEach(entry => {
                (entry.target._mediaIDs || []).forEach(id => this.mediaStore.ensure(id));
                this.mediaObserver.unobserve(entry.target);
            });
        }, { rootMargin: '200px' });
    },
    beforeUnmount() {
        this.mediaObserver.disconnect();
    },
    computed: {
        exerciseListState() {
            return this.appStore.itemPanel.workout.exerciseList;
        },
        isSelector() {
            return !!this.exerciseListState.isSelector;
        },
        workout() {
            return this.workoutStore.workouts.find(x => x.id == this.appStore.itemPanel.workout.selectedWorkoutID);
        },
        sectionName() {
            const section = this.workout?.sections.find(x => x.id == this.exerciseListState.selectedSectionID);
            return this.sectionTypeName(section) || 'section';
        },
        targetName() {
            return this.workout ? `${this.sectionName} · ${this.workout.name}` : this.sectionName;
        },
        /* Where each exercise already is in this workout: { [idExercise]: { count, sections: { name: count } } } */
        inWorkout() {
            const inWorkout = {};
            (this.workout?.sections || []).forEach(section => {
                const name = this.sectionTypeName(section);
                section.exercises.forEach(x => {
                    const entry = inWorkout[x.id] ??= { count: 0, sections: {} };
                    entry.count++;
                    entry.sections[name] = (entry.sections[name] || 0) + 1;
                });
            });
            return inWorkout;
        },
        /* Same rule as WorkoutSection.addExercise: the section's most recently logged exercise, in a workout that's going.
         * Offers "after last logged" vs "end"; not when joining a circuit at a set position */
        lastLogged() {
            const iteration = this.workout?.iteration;
            if (!iteration?.startAt || iteration.endAt || !this.canSuperset) return undefined;
            const section = this.workout.sections.find(x => x.id == this.exerciseListState.selectedSectionID);
            if (!section) return undefined;
            const exercises = [...section.exercises].sort((a, b) =>
                ((a.circuit ?? 0) - (b.circuit ?? 0)) || ((a.position ?? 0) - (b.position ?? 0)));
            let last;
            exercises.forEach(exercise => {
                this.workoutStore.getSets(exercise.idWorkoutExercise)
                    .filter(set => set.iteration?.completedAt)
                    .forEach(set => {
                        if (!last || new Date(set.iteration.completedAt) > new Date(last.completedAt)) {
                            last = { completedAt: set.iteration.completedAt, exercise };
                        }
                    });
            });
            if (!last) return undefined;
            const circuit = last.exercise.circuit ?? 0;
            const next = exercises.find(x => (x.circuit ?? 0) > circuit);
            const name = x => this.workoutStore.getExercise(x?.id)?.name;
            return { circuit, name: name(last.exercise), nextName: name(next), lastName: name(exercises.at(-1)) };
        },
        /* Joining an existing circuit at a position: everything goes into that circuit */
        canSuperset() {
            return this.exerciseListState.nextExercisePosition == undefined;
        },
        exercises() {
            return sortAlphaAsc([...this.workoutStore.exercises], 'name');
        },
        mainMuscleGroups() {
            return this.workoutStore.muscleGroups.filter(x => x.isMain);
        },
        /* Main groups that at least one exercise works */
        muscleGroupChips() {
            const used = new Set(this.exercises.flatMap(x => (x.muscleGroups || []).map(g => g.id)));
            return this.mainMuscleGroups.filter(x => used.has(x.id));
        },
        filtered() {
            const term = this.searchTerm.trim().toLowerCase();
            return this.exercises.filter(x =>
                (!term || x.name.toLowerCase().includes(term)) &&
                (!this.idMuscleGroup || (x.muscleGroups || []).some(g => g.id == this.idMuscleGroup)));
        },
        hasExactMatch() {
            const term = this.searchTerm.trim().toLowerCase();
            return this.exercises.some(x => x.name.toLowerCase() == term);
        },
        /* Any word of the search (3+ letters) in the name */
        closeMatches() {
            const words = this.searchTerm.toLowerCase().split(/[\s-]+/).filter(x => x.length >= 3);
            return this.exercises.filter(x => words.some(w => x.name.toLowerCase().includes(w))).slice(0, 5);
        },
        /* Each exercise's most recent logged sets in the loaded workouts: { date, sets } */
        lastSessions() {
            const sessions = {};
            this.workoutStore.workouts.forEach(w => {
                w.sections.flatMap(s => s.exercises).forEach(e => {
                    const sets = this.workoutStore.getSets(e.idWorkoutExercise).filter(x => x.iteration?.completedAt);
                    if (sets.length == 0) return;
                    const date = new Date(Math.max(...sets.map(x => new Date(x.iteration.completedAt))));
                    if (!sessions[e.id] || sessions[e.id].date < date) sessions[e.id] = { date, sets };
                });
            });
            return sessions;
        },
        recent() {
            if (this.searchTerm.trim() || this.idMuscleGroup) return [];
            return this.exercises
                .filter(x => this.lastSessions[x.id])
                .sort((a, b) => this.lastSessions[b.id].date - this.lastSessions[a.id].date)
                .slice(0, RECENT_COUNT);
        },
        letterGroups() {
            const groups = [];
            this.filtered.forEach(exercise => {
                const letter = exercise.name.charAt(0).toUpperCase();
                if (groups.at(-1)?.letter == letter) groups.at(-1).exercises.push(exercise);
                else groups.push({ letter, exercises: [exercise] });
            });
            return groups;
        },
        showRail() {
            return !this.searchTerm.trim() && this.letterGroups.length > 4;
        },
        /* Close matches when nothing matches, else recent (unfiltered only) then A-Z */
        sections() {
            if (this.searchTerm.trim() && this.filtered.length == 0) {
                return this.closeMatches.length ? [{ key: 'close', label: 'Close matches', exercises: this.closeMatches }] : [];
            }
            const sections = this.letterGroups.map(g => ({ key: `letter-${g.letter}`, label: g.letter, exercises: g.exercises }));
            if (this.recent.length) sections.unshift({ key: 'recent', label: 'Recent', exercises: this.recent });
            return sections;
        },
        pickedExercises() {
            return this.picked.map(id => this.workoutStore.getExercise(id)).filter(x => x);
        }
    },
    methods: {
        sectionTypeName(section) {
            return workoutSectionTypes.find(x => x.id == section?.idSectionType)?.text;
        },
        /* "In Main", "In Main ×2", or "In Main & Warm-Up" */
        inWorkoutText(exercise) {
            const sections = Object.entries(this.inWorkout[exercise.id]?.sections || {});
            if (sections.length == 1) {
                const [name, count] = sections[0];
                return `In ${name}${count > 1 ? ` ×${count}` : ''}`;
            }
            return `In ${sections.map(([name]) => name).join(' & ')}`;
        },
        ordinal(n) {
            const suffix = (n % 100 >= 11 && n % 100 <= 13) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th');
            return `${n}${suffix}`;
        },
        isPicked(exercise) {
            return this.picked.includes(exercise.id);
        },
        onRowClicked(exercise) {
            if (!this.isSelector) {
                this.selectedExerciseID = exercise.id;
            } else if (this.isPicked(exercise)) {
                this.unpick(exercise.id);
            } else {
                this.picked.push(exercise.id);
            }
        },
        unpick(id) {
            this.picked = this.picked.filter(x => x != id);
            delete this.setups[id];
            if (this.step == 'setup' && this.picked.length == 0) this.step = 'pick';
        },
        meta(exercise) {
            const groups = [...(exercise.muscleGroups || [])]
                .sort((a, b) => (b.isPrimary - a.isPrimary) || (b.isSecondary - a.isSecondary))
                .slice(0, 2).map(x => x.name);
            const session = this.lastSessions[exercise.id];
            if (session) groups.push(this.agoText(session.date));
            return groups.join(' · ');
        },
        agoText(date) {
            const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / DAY);
            if (days <= 0) return 'today';
            if (days == 1) return 'yesterday';
            if (days < 7) return `${days} days ago`;
            return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        },
        lastSessionText(exercise) {
            const session = this.lastSessions[exercise.id];
            if (!session) return 'New · no history yet';
            const set = session.sets.at(-1);
            let text = `${session.sets.length} × `;
            if (set.reps) text += set.reps;
            else if (set.holdSeconds) text += `${set.holdSeconds}s hold`;
            else if (set.timeSeconds) text += `${set.timeSeconds}s`;
            else text = `${session.sets.length} sets`;
            if (set.weight) text += ` @ ${set.weight} lb`;
            return `Last ${this.agoText(session.date)}: ${text}`;
        },
        mediaIDs(exercise) {
            return [exercise.idThumbnailMediaAsset, exercise.idDemoMediaAsset].filter(x => x);
        },
        /* Same fallback as ExerciseCard: the thumbnail, else the demo's poster frame */
        thumbStyle(exercise) {
            const thumbnail = this.mediaStore.getMedia(exercise.idThumbnailMediaAsset);
            const demo = this.mediaStore.getMedia(exercise.idDemoMediaAsset);
            const url = thumbnail?.posterUrl || thumbnail?.url || demo?.posterUrl;
            return url ? { backgroundImage: `url("${url}")` } : {};
        },
        titleCase(text) {
            return text.replace(/\b\w/g, c => c.toUpperCase());
        },
        toggleNewMuscleGroup(id) {
            this.newMuscleGroupIDs = this.newMuscleGroupIDs.includes(id)
                ? this.newMuscleGroupIDs.filter(x => x != id)
                : [...this.newMuscleGroupIDs, id];
        },
        async createExercise() {
            const name = this.titleCase(this.searchTerm.trim());
            if (!name || this.isCreating) return;
            this.isCreating = true;
            try {
                const exercise = await this.workoutStore.saveExercise({
                    id: 0,
                    isNew: true,
                    isUpdated: true,
                    name: { value: name, isUpdated: true },
                    muscleGroups: this.newMuscleGroupIDs.map(id => ({ id, isPrimary: true, isAdded: true }))
                });
                if (exercise?.id) {
                    /* Don't wait for the update to list it */
                    replaceOrAddItem(exercise, this.workoutStore.exercises);
                    if (this.isSelector) this.picked.push(exercise.id);
                    else this.selectedExerciseID = exercise.id;
                    this.searchTerm = "";
                    this.newMuscleGroupIDs = [];
                }
            } finally {
                this.isCreating = false;
            }
        },
        scrollToLetter(letter) {
            const el = this.$refs[`letter-${letter}`]?.[0];
            if (el) this.$refs.scroll.scrollTo({ top: el.offsetTop - 4, behavior: 'smooth' });
        },
        /* Pre-filled from the last session, else 3 × 10 reps */
        goToSetup() {
            this.picked.forEach(id => {
                if (this.setups[id]) return;
                const set = this.lastSessions[id]?.sets.at(-1);
                const setup = { sets: this.lastSessions[id]?.sets.length || 3, measures: [], supersetWithNext: false };
                MEASURES.forEach(m => {
                    setup[m.prop] = set?.[m.prop] || m.default;
                    if (set?.[m.prop]) setup.measures.push(m.id);
                });
                if (setup.measures.length == 0) setup.measures.push('reps');
                this.setups[id] = setup;
            });
            this.step = 'setup';
        },
        toggleMeasure(id, measure) {
            const measures = this.setups[id].measures;
            this.setups[id].measures = measures.includes(measure) ? measures.filter(x => x != measure) : [...measures, measure];
        },
        activeMeasures(id) {
            return MEASURES.filter(m => this.setups[id].measures.includes(m.id));
        },
        nudge(id, prop, delta, min) {
            this.setups[id][prop] = Math.max(min, (this.setups[id][prop] || 0) + delta);
        },
        async addToSection() {
            this.isSaving = true;
            const items = this.picked.map((id, index) => {
                const setup = this.setups[id];
                const set = {};
                this.activeMeasures(id).forEach(m => set[m.prop] = setup[m.prop]);
                return {
                    idExercise: id,
                    sets: Array.from({ length: setup.sets }, () => ({ ...set })),
                    supersetWithNext: this.canSuperset && index < this.picked.length - 1 && setup.supersetWithNext
                };
            });
            try {
                await this.workoutStore.addExercisesToSectionWithSets(
                    this.appStore.itemPanel.workout.selectedWorkoutID,
                    this.exerciseListState.selectedSectionID,
                    items,
                    this.lastLogged
                        ? (this.placement == 'afterLogged' ? this.lastLogged.circuit + 1 : undefined)
                        : this.exerciseListState.nextExerciseCircuit,
                    this.exerciseListState.nextExercisePosition);
            } catch (error) {
                /* Stay on the picker so it can be retried */
                console.error('Adding exercises failed:', error);
                return;
            } finally {
                this.isSaving = false;
            }
            this.back();
        },
        back() {
            this.appStore.onBackWorkoutPanel();
            this.appStore.onDoneExerciseSelection();
        }
    },
    watch: {
        searchTerm() {
            this.$refs.scroll?.scrollTo({ top: 0 });
        },
        idMuscleGroup() {
            this.$refs.scroll?.scrollTo({ top: 0 });
        }
    }
}
</script>

<style scoped>
.exercise-list-2 {
    --ink: #1C1B19;
    --muted: #7A746A;
    --paper: #F6F3EE;
    --card: #FFFFFF;
    --line: #E6E0D6;
    --accent: #E8572A;
    --accent-soft: #FCE6DC;
    --accent-thumb: #F6C9B6;
    font-family: 'Manrope', system-ui, sans-serif;
    color: var(--ink);
    background-color: var(--paper);
    min-height: 0;
    overflow: hidden;
    text-align: start;
}

button {
    font: inherit;
    color: inherit;
    border: none;
    background: none;
    padding: 0;
}

.gap-6 {
    gap: 6px;
}

/* Header: outside the scroller, so it stays put */
.list-header {
    gap: 12px;
    padding: 16px 14px 12px;
    background-color: var(--paper);
    z-index: 2;
}

.title-row {
    gap: 10px;
}

.eyebrow {
    font-size: 11px;
    line-height: 14px;
    font-weight: 700;
    letter-spacing: .04em;
    text-transform: uppercase;
    color: var(--muted);
}

.title {
    font-size: 17px;
    line-height: 22px;
    font-weight: 800;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.round-button {
    width: 32px;
    height: 32px;
    flex-shrink: 0;
    border-radius: 16px;
    background-color: #ECE6DC;
    display: flex;
    align-items: center;
    justify-content: center;
}

.round-button.small {
    width: 24px;
    height: 24px;
    margin-left: 8px;
    color: var(--muted);
}

.search {
    gap: 8px;
    height: 44px;
    padding: 0 14px;
    border-radius: 14px;
    background-color: var(--card);
    border: 1.5px solid transparent;
    color: var(--muted);
    cursor: text;
}

.search:focus-within {
    border-color: var(--ink);
}

.search input {
    flex-grow: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: none;
    font-size: 15px;
    font-weight: 600;
    color: var(--ink);
}

.search input::placeholder {
    font-weight: 500;
    color: var(--muted);
}

.clear {
    width: 20px;
    height: 20px;
    border-radius: 10px;
    background-color: #ECE6DC !important;
    display: flex;
    align-items: center;
    justify-content: center;
}

.chips {
    gap: 6px;
    overflow-x: auto;
    scrollbar-width: none;
    margin: 0 -14px;
    padding: 0 14px;
}

.chips::-webkit-scrollbar {
    display: none;
}

.chip {
    flex-shrink: 0;
    padding: 6px 12px;
    border-radius: 999px;
    background-color: var(--card) !important;
    box-shadow: inset 0 0 0 1px var(--line);
    font-size: 13px;
    line-height: 18px;
    font-weight: 600;
}

.chip.active {
    background-color: var(--ink) !important;
    box-shadow: none;
    color: #FFFFFF;
}

.body {
    min-height: 0;
}

.scroll {
    position: absolute;
    inset: 0;
    overflow-y: auto;
    padding: 4px 14px 24px;
}

.scroll.has-tray {
    padding-bottom: 150px;
}

.group {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-bottom: 18px;
}

.row-item {
    gap: 12px;
    padding: 10px 12px 10px 10px;
    border-radius: 14px;
    background-color: var(--card);
    cursor: pointer;
    user-select: none;
}

.row-item:hover {
    box-shadow: inset 0 0 0 1px var(--line);
}

.row-item.picked {
    background-color: var(--accent-soft);
}

.thumb {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    border-radius: 10px;
    background-color: #EDE7DD;
    background-size: cover;
    background-position: center;
}

.thumb.small {
    width: 36px;
    height: 36px;
    margin-right: 12px;
}

.row-item.picked .thumb:not([style*="background-image"]) {
    background-color: var(--accent-thumb);
}

.text {
    flex-grow: 1;
    min-width: 0;
    gap: 2px;
}

.name {
    font-size: 15px;
    line-height: 20px;
    font-weight: 700;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.meta {
    font-size: 12px;
    line-height: 16px;
    font-weight: 500;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.meta-row {
    gap: 6px;
    min-width: 0;
}

.meta-row .meta {
    min-width: 0;
}

.in-workout {
    flex-shrink: 0;
    gap: 4px;
    padding: 2px 7px 2px 6px;
    border-radius: 6px;
    background-color: #EFEAE2;
    font-size: 11px;
    line-height: 14px;
    font-weight: 700;
    color: var(--muted);
    white-space: nowrap;
}

.row-item.picked .in-workout {
    background-color: var(--card);
}

.placement-card {
    gap: 8px;
    padding: 14px;
    margin-bottom: 18px;
    border-radius: 16px;
    background-color: var(--card);
}

.option {
    gap: 10px;
    padding: 10px 12px 10px 10px;
    border-radius: 12px;
    background-color: var(--paper) !important;
    text-align: start;
}

.option.active {
    background-color: var(--accent-soft) !important;
    box-shadow: inset 0 0 0 1.5px var(--accent);
}

.option-title {
    font-size: 14px;
    line-height: 18px;
    font-weight: 700;
}

.radio {
    width: 18px;
    height: 18px;
    flex-shrink: 0;
    border-radius: 9px;
    box-shadow: inset 0 0 0 2px var(--line);
}

.option.active .radio {
    box-shadow: inset 0 0 0 2px var(--accent), inset 0 0 0 5px var(--card);
    background-color: var(--accent);
}

.add-dot {
    width: 28px;
    height: 28px;
    flex-shrink: 0;
    border-radius: 14px;
    box-shadow: inset 0 0 0 1.5px var(--line);
    display: flex;
    align-items: center;
    justify-content: center;
}

.add-dot.filled {
    background-color: var(--accent);
    box-shadow: none;
    color: #FFFFFF;
}

.add-dot.chevron {
    box-shadow: none;
    color: var(--muted);
}

.rail {
    position: absolute;
    top: 8px;
    right: 2px;
    gap: 1px;
}

.rail button {
    font-size: 10px;
    line-height: 13px;
    font-weight: 700;
    color: var(--muted);
    padding: 0 3px;
}

.rail button:hover {
    color: var(--accent);
}

.create-card, .setup-card {
    gap: 12px;
    padding: 16px 14px;
    margin-bottom: 18px;
    border-radius: 16px;
    background-color: var(--card);
}

.create-card .muted {
    font-size: 13px;
    font-weight: 600;
    color: var(--muted);
}

.create-row, .create-inline {
    gap: 10px;
    font-size: 15px;
    font-weight: 800;
    text-align: start;
}

.create-inline {
    padding: 10px;
    margin-bottom: 18px;
}

.note {
    font-size: 12px;
    line-height: 16px;
    font-weight: 500;
    color: var(--muted);
}

.note a {
    color: var(--ink);
}

.tray, .footer {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    gap: 10px;
    padding: 12px 14px 16px;
}

.tray {
    background-color: var(--ink);
    border-radius: 20px 20px 0 0;
}

.footer {
    background-color: var(--paper);
}

.tray-chip {
    gap: 6px;
    padding: 5px 8px 5px 10px;
    border-radius: 999px;
    background-color: #34322E !important;
    color: #FFFFFF !important;
    font-size: 12px;
    font-weight: 600;
}

.tray-chip svg {
    color: #B9B2A6;
}

.primary {
    padding: 14px;
    border-radius: 14px;
    background-color: var(--accent) !important;
    color: #FFFFFF !important;
    font-size: 15px;
    font-weight: 800;
}

.primary:disabled {
    opacity: .6;
}

.segmented {
    gap: 4px;
    padding: 3px;
    border-radius: 10px;
    background-color: var(--paper);
}

.segmented button {
    flex: 1;
    padding: 6px 0;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 700;
    color: var(--muted);
}

.segmented button.active {
    background-color: var(--ink);
    color: #FFFFFF;
}

.steppers {
    gap: 10px;
}

.stepper-field {
    flex: 1 1 calc(50% - 5px);
    gap: 4px;
}

.stepper {
    padding: 6px;
    border-radius: 10px;
    box-shadow: inset 0 0 0 1px var(--line);
}

.stepper button {
    width: 26px;
    height: 26px;
    border-radius: 8px;
    background-color: var(--paper);
    font-size: 15px;
    font-weight: 700;
}

.stepper span {
    flex-grow: 1;
    text-align: center;
    font-size: 15px;
    font-weight: 800;
}

.toggle-row {
    gap: 8px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
}

.toggle-row input {
    display: none;
}

.toggle {
    width: 34px;
    height: 20px;
    flex-shrink: 0;
    border-radius: 10px;
    background-color: var(--line);
    position: relative;
    transition: background-color .15s;
}

.toggle::after {
    content: "";
    position: absolute;
    top: 3px;
    left: 3px;
    width: 14px;
    height: 14px;
    border-radius: 7px;
    background-color: #FFFFFF;
    transition: left .15s;
}

.toggle-row input:checked + .toggle {
    background-color: var(--accent);
}

.toggle-row input:checked + .toggle::after {
    left: 17px;
}
</style>
