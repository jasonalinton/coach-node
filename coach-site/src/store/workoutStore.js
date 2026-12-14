import { defineStore, acceptHMRUpdate } from 'pinia'
import { getWorkoutInfo, getWorkout, getWorkouts, getExercises, getWorkoutIDFromEvent, getExerciseHistory } from '../api/workoutAPI'
import { replaceOrAddItem, removeItemByID, sortAsc, sortNumAsc, sortDateDesc } from '../../utility';
import { getSocketConnection, deferUpdate } from './socket'
import { postEndpoint } from '../api/api';

let initialized = false;

/* Resolves with check()'s first truthy result, or undefined after the timeout */
function waitFor(check, timeout = 10000, interval = 100) {
    return new Promise(resolve => {
        const startedAt = Date.now();
        const tick = () => {
            let result;
            try {
                result = check();
            } catch (error) {
                /* A throw inside setTimeout would leave the promise pending forever */
                console.error('waitFor:', error);
                return resolve(undefined);
            }
            if (result) resolve(result);
            else if (Date.now() - startedAt > timeout) resolve(undefined);
            else setTimeout(tick, interval);
        };
        tick();
    });
}

export const useWorkoutStore = defineStore('workout', {
    state: () => ({
        workouts: [],
        exercises: [],
        sets: [],
        variations: [],
        muscleGroups: [],
        muscles: [],
        exerciseHistory: [],
        displaySettings: [],
        requests: [],
        loadedRange: {
            startAt: undefined,
            endAt: undefined
        },
        dragged: {
            exerciseID: undefined,
        },
        selectedWorkoutID: undefined
    }),
    getters: {
        getDragged() {
            return this.dragged;
        },
        getSets: (state) => (idWorkoutSectionExercise) => {
            return state.sets.filter(s => s.idWorkoutSectionExercise == idWorkoutSectionExercise);
        }
    },
    actions: {
        async initialize() {
            let promise = this.fill();
            this.connectSocket();
            initialized = true;
            return promise;
        },
        async refresh() {
            let promise = this.fill();
            return promise;
        },
        async fill() {
            let promise = getWorkoutInfo().then(res => {
                this.workouts = res.workouts;
                this.exercises = res.exercises;
                this.variations = res.variations;
                this.muscleGroups = res.muscleGroups;
                this.muscles = res.muscles;
                this.sets = res.workouts.flatMap(w =>
                    w.sections.flatMap(s =>
                        s.exercises.flatMap(e => e.sets ?? [])
                    )
                );

                // TODO: If iteration is null and idIteration exists, get iteration from server
                let workouts = this.workouts.filter(w => w.iteration && w.iteration.startAt);
                workouts = sortDateDesc(workouts, 'iteration.startAt');
                if (workouts.length > 0) {
                    let startAt = (new Date(workouts.at(-1).iteration.startAt)).startOfDay();
                    let endAt = (new Date(workouts.at(0).iteration.startAt)).endOfDay();
                    this.loadedRange.startAt = startAt;
                    this.loadedRange.endAt = endAt;
                }
            });

            return promise;
        },
        // NOTE: This is not neccesary yet. 
        //       You don't need all the exercise details in the workout object
        initializeItems() {
            let _this = this;
            this.workouts.forEach(w => {
                w.exercises.forEach(e => {
                    let exercise = _this.exercises.find(x => x.id == e.exercise.id);
                    if (exercise) {
                        e.exercise = exercise;
                    }
                });
            });
        },
        setDraggedProps(exerciseID) {
            this.dragged.exerciseID = exerciseID;
        },
        clearDraggedProps() {
            this.dragged.exerciseID = undefined;
        },
        selectWorkout(id) {
            this.selectedWorkoutID = id;
        },
        /* Sections added after the settings were first made (a new section) get an entry too */
        getDisplaySettings(workoutID) {
            var settings = this.displaySettings.find(x => x.workoutID == workoutID);
            if (!settings) {
                settings = { workoutID, sections: [] };
                this.displaySettings.push(settings);
                settings = this.displaySettings.at(-1);
            }
            var workout = this.getWorkout(workoutID);
            (workout?.sections ?? []).forEach(section => {
                if (!settings.sections.some(x => x.id == section.id)) {
                    settings.sections.push({ id: section.id, isOpen: true });
                }
            });
            return settings;
        },
        async getWorkoutIDFromEvent(eventID) {
            var id = await getWorkoutIDFromEvent(eventID);
            var workout = getWorkout(id);
            if (!workout) {
                workout = await getWorkout(id)
                .then(workout => {
                    replaceOrAddItem(workout, _this.workouts);
                    return workout;
                });
            }
            return id;
        },
        getWorkout(id) {
            const _this = this;
            var workout = this.workouts.find(x => x.id == id);
            if (!workout) {
                getWorkout(id)
                .then(workout => {
                    replaceOrAddItem(workout, _this.workouts);
                })
                return undefined;
            }
            return workout;
        },
        getWorkouts(shouldRequestServer) {
            const _this = this;
            if (shouldRequestServer) {
                getWorkouts()
                .then(workouts => {
                    workouts.forEach(workout => {
                        replaceOrAddItem(workout, _this.workouts);
                    });
                    return workouts;
                })
            }
            return this.workouts;
        },
        // Ensure the store holds every workout in [startAt, endAt]. Coverage is
        // judged against loadedRange and the ranges already requested via
        // fetchWorkoutsInRange (tracked in this.requests); only an uncovered range
        // hits the server.
        ensureWorkoutsInRange(startAt, endAt) {
            if (!this.isRangeLoaded(startAt, endAt)) {
                this.fetchWorkoutsInRange(startAt, endAt);
            }
            return this.getWorkoutsInRange(startAt, endAt);
        },
        isRangeLoaded(startAt, endAt) {
            let start = +new Date(startAt);
            let end = +new Date(endAt);
            let covers = (s, e) => +new Date(s) <= start && +new Date(e) >= end;

            if (this.loadedRange.startAt && this.loadedRange.endAt
                && covers(this.loadedRange.startAt, this.loadedRange.endAt)) {
                return true;
            }
            return this.requests.some(r =>
                r.endpoint == "GetWorkoutsInRange" && r.requestProps
                && covers(r.requestProps.startAt, r.requestProps.endAt));
        },
        fetchWorkoutsInRange(startAt, endAt) {
            let request = {
                endpoint: "GetWorkoutsInRange",
                requestProps: { startAt, endAt },
                requestTime: new Date(),
                isProcessing: true
            };
            this.requests.push(request);

            // Keep the record only if the fetch actually succeeds. postEndpoint
            // swallows network/parse errors and resolves undefined, and returns an
            // envelope with status.success === false on a server error — in every
            // non-success case drop the record so isRangeLoaded() won't treat the
            // range as covered and the next navigation retries.
            let dropRequest = () => { this.requests = this.requests.filter(r => r !== request); };

            postEndpoint("Physical", "GetWorkoutsInRange", { startAt, endAt })
                .then(response => {
                    if (!response || !response.status || !response.status.success) {
                        dropRequest();
                        return;
                    }
                    let workouts = response.result ?? [];
                    if (workouts.length > 0) {
                        let merged = [...this.workouts];
                        workouts.forEach(workout => replaceOrAddItem(workout, merged));
                        deferUpdate(() => { this.workouts = sortAsc(merged); });
                    }
                    if (response.updates) {
                        this.runUpdates(response.updates);
                    }
                    request.isProcessing = false;
                })
                .catch(dropRequest);

            return this.workouts;
        },
        getWorkoutsInRange(startAt, endAt) {
            let start = +new Date(startAt);
            let end = +new Date(endAt);
            return this.workouts.filter(workout => {
                if (!workout.iteration || !workout.iteration.startAt) {
                    return false;
                }
                let t = +new Date(workout.iteration.startAt);
                return t >= start && t <= end;
            });
        },
        async getWorkoutsCount(startAt, count) {
            let response = await postEndpoint("Physical", "GetWorkoutsCount", { startAt, count });

            let workouts = response?.result ?? [];

            if (response?.updates) {
                // Socket disconnected: the envelope carries the rows; runUpdates()
                // merges updates.workouts via replaceOrAddItem + deferUpdate reassign.
                this.runUpdates(response.updates);
            } else if (workouts.length > 0) {
                // Socket connected: merge this page ourselves, matching the
                // runUpdates() convention (copy -> replaceOrAddItem -> deferUpdate).
                let merged = [...this.workouts];
                workouts.forEach(workout => replaceOrAddItem(workout, merged));
                deferUpdate(() => { this.workouts = sortAsc(merged); });
            }

            // Advance the "loaded back to" cursor to the oldest workout in this
            // page, keyed by iteration.startAt (same key fill() uses).
            if (workouts.length > 0) {
                let oldest = sortDateDesc(workouts, 'iteration.startAt').at(-1);
                let cursor = oldest?.iteration?.startAt;
                if (cursor) {
                    this.loadedRange.startAt = (new Date(cursor));
                }
            }

            return workouts;
        },
        getActiveWorkouts() {
            let workouts = this.workouts.filter(workout => {
                if (workout.iteration) {
                    return (!workout.iteration.completedAt);
                } else {
                    return false;
                }
            });
            return workouts;
        },
        getWorkoutsInDate(date) {
            let workouts = this.workouts.filter(workout => {
                if (workout.iteration && +workout.iteration.startAt.startOfDay() == +date) {
                    return true;
                } else {
                    return false;
                }
            });
            return workouts;
        },
        getExercise(id) {
            return this.exercises.find(x => x.id == id);
        },
        getExercises(shouldRequestServer) {
            const _this = this;
            if (shouldRequestServer) {
                getExercises()
                .then(exercises => {
                    exercises.forEach(exercise => {
                        replaceOrAddItem(exercise, _this.exercises);
                    });
                    return exercises;
                })
            }
            return this.exercises;
        },
        getWorkoutExercise(idWorkoutExercise, idWorkout) {
            let exercise;
            let workout = this.workouts.find(x => x.id == idWorkout);
            if (workout) {
                for (let i = 0; i < workout.sections.length; i++) {
                    exercise = workout.sections[i].exercises.find(x => x.idWorkoutExercise == idWorkoutExercise);
                    if (exercise) {
                        break;
                    }
                }
            }
            return exercise;
        },
        getVariation(id) {
            return this.variations.find(x => x.id == id);
        },
        getVariations() {
            return this.variations;
        },
        getExerciseHistory(idExercise, variationIDs) {
            let _this = this;
            variationIDs = variationIDs || [];
            let variationIDString = sortNumAsc(variationIDs).toString();

            getExerciseHistory(idExercise, variationIDs)
            .then(result => {
                let index = this.exerciseHistory.findIndex(x => {
                    let xVariationString = sortNumAsc(x.variationIDs).toString();
                    return (x.idExercise == idExercise) && variationIDString == xVariationString;
                });
                let history = {
                    idExercise,
                    variationIDs,
                    history: result
                };
                if (index == -1) {
                    _this.exerciseHistory.push(history);
                } 
                // else {
                //     _this.exerciseHistory.splice(index, 1, history);
                // }
            });
            let history = this.exerciseHistory.find(x => {
                let xVariationString = sortNumAsc(x.variationIDs).toString();
                return (x.idExercise == idExercise) && variationIDString == xVariationString;
            });

            return (history) ? history.history : [];
        },
        findExerciseHistory(idExercise, variationIDs) {
            let variationIDString = sortNumAsc([...(variationIDs || [])]).toString();
            let history = this.exerciseHistory.find(x => {
                let xVariationString = sortNumAsc([...x.variationIDs]).toString();
                return (x.idExercise == idExercise) && variationIDString == xVariationString;
            });
            return (history) ? history.history : undefined;
        },
        /* Always refetches and replaces the cached entry; getExerciseHistory only fills it once */
        async loadExerciseHistory(idExercise, variationIDs) {
            variationIDs = variationIDs || [];
            let variationIDString = sortNumAsc([...variationIDs]).toString();

            let result = await getExerciseHistory(idExercise, variationIDs);
            if (!result) return undefined;

            let history = { idExercise, variationIDs, history: result };
            let index = this.exerciseHistory.findIndex(x => {
                let xVariationString = sortNumAsc([...x.variationIDs]).toString();
                return (x.idExercise == idExercise) && variationIDString == xVariationString;
            });
            if (index == -1) {
                this.exerciseHistory.push(history);
            } else {
                this.exerciseHistory.splice(index, 1, history);
            }
            return result;
        },
        getSetsForIterations(iterationIDs) {
            let sets = this.sets.filter(set => {
                return set.idIteration && iterationIDs.includes(set.id);
            });
            return sets;
        },
        getExerciseIDOfTodo(idTodo) {
            var exercise = this.exercises.find(x => x.idTodo == idTodo);
            return (exercise) ? exercise.id : undefined;
        },
        getExerciseForTodo(idTodo) {
            var exercise = this.exercises.find(x => x.idTodo == idTodo);
            return exercise;
        },
        addVariation(name, typeID, typeName) {
            let variation_existing = this.variations.find(v => v.name == name && v.type.id == typeID);
            if (!variation_existing) {
                let variation_new = {
                    name,
                    description: undefined,
                    type: {
                        id: typeID,
                        text: typeName
                    }
                }
                this.variations.splice(0, 0, variation_new);
            }

        },
        /* No circuit: each exercise gets its own new circuit at the end of the section.
         * Circuit only: new circuits inserted there. Circuit + position: joins that circuit there. */
        addExercisesToSection(idWorkout, idWorkoutSection, exerciseIDs, circuit, position) {
            let data = { exerciseIDs, idWorkout, idWorkoutSection, circuit, position };
            return postEndpoint("Physical", "AddExercisesToWorkout", data)
                .then(this.onResponse);

        },
        /* items: [{ idExercise, sets: [{ reps, weight, holdSeconds, timeSeconds }], supersetWithNext }]
         * Adds the exercises like addExercisesToSection, a superset sharing one circuit, then saves each one's sets.
         * AddExercisesToWorkout only returns true, so the sets wait for the new workout exercises to arrive as updates */
        async addExercisesToSectionWithSets(idWorkout, idWorkoutSection, items, circuit, position) {
            const sectionExercises = () => this.workouts.find(w => w.id == idWorkout)
                ?.sections?.find(s => s.id == idWorkoutSection)?.exercises ?? [];
            const existingIDs = sectionExercises().map(x => x.idWorkoutExercise);

            let groups = [];
            items.forEach((item, index) => {
                if (index > 0 && items[index - 1].supersetWithNext) groups.at(-1).push(item);
                else groups.push([item]);
            });

            if (position != undefined || groups.length == items.length) {
                await this.addExercisesToSection(idWorkout, idWorkoutSection, items.map(x => x.idExercise), circuit, position);
            } else {
                /* One new circuit per group, in order, starting where a lone add would */
                let next = circuit ?? Math.max(0, ...sectionExercises().map(x => x.circuit ?? 0)) + 1;
                for (const group of groups) {
                    await this.addExercisesToSection(idWorkout, idWorkoutSection, [group[0].idExercise], next);
                    if (group.length > 1) {
                        await this.addExercisesToSection(idWorkout, idWorkoutSection, group.slice(1).map(x => x.idExercise), next, 2);
                    }
                    next++;
                }
            }

            const added = await waitFor(() => {
                const exercises = sectionExercises().filter(x => !existingIDs.includes(x.idWorkoutExercise));
                return (exercises.length >= items.length) ? exercises : undefined;
            });
            if (!added) return false;

            for (const item of items) {
                const index = added.findIndex(x => x.id == item.idExercise);
                if (index < 0) continue;
                const [workoutExercise] = added.splice(index, 1);
                for (let i = 0; i < item.sets.length; i++) {
                    await this.saveSet({ id: -(i + 1), idWorkoutSectionExercise: workoutExercise.idWorkoutExercise, ...item.sets[i] });
                }
            }
            return true;
        },
        getActiveExercise(idWorkout) {
            let exercise;
            let workout = this.workouts.find(x => x.id == idWorkout);
            if (workout) {
                let exercises = workout.sections.flatMap(x => x.exercises);
                for (let i = 0; i < exercises.length; i++) {
                    let isPending = false;
                    exercise = exercises[i];
                    exercise.sets.forEach(set => {
                        if (set.iteration == undefined) {
                            isPending = true;
                        }
                    });
                    if (isPending) {
                        break;
                    }
                }
            }
            return exercise;
        },
        getNextWorkoutExercise(idWorkout, idWorkoutExercise) {
            let nextExercise;
            let workout = this.workouts.find(x => x.id == idWorkout);
            if (workout) {
                let exercises = workout.sections.flatMap(x => x.exercises);
                let index = exercises.findIndex(x => x.id == idWorkoutExercise);
                if (index < exercises.length - 1) {
                    let exercise = exercises[index + 1];
                    return exercise;
                }
            }
            return nextExercise;
        },
        getPreviouseExercise(idWorkout, idWorkoutExercise) {
            
        },
        getMuscleGroup(id) {
            return this.muscleGroups.find(x => x.id == id);
        },
        getMuscleGroups() {
            return this.muscleGroups;
        },
        async saveExercise(model) {
            return postEndpoint("Physical", "SaveExercise", model)
                .then(this.onResponse);
        },
        async saveWorkout(model) {
            return postEndpoint("Physical", "SaveWorkout", model)
                .then(this.onResponse);
        },
        /* model: { name, description, idType, isTemplate, exercises } (CreateWorkoutModel). Resolves to the new workout,
         * added to the store here since the hub's updates may not carry it */
        async createWorkout(model) {
            let workout = await postEndpoint("Physical", "CreateWorkout", model)
                .then(this.onResponse);
            if (workout) this.runUpdates({ workouts: [workout] });
            return workout;
        },
        async saveWorkoutExercise(id, circuit, position, tempo_4DigitCode, tempo_CR, tempo_BPM, restSeconds) {
            let model = {
                workoutSectionExerciseID: id,
                circuit,
                position,
                tempo_4DigitCode,
                tempo_CR,
                tempo_BPM,
                restSeconds
            }
            return postEndpoint("Physical", "SaveWorkoutExercise", model)
                .then(this.onResponse);
        },
        async copyAndStartWorkout(workoutID, startAt) {
            let data = { workoutID, startAt };
            return postEndpoint("Physical", "CopyAndStartWorkout", data)
                .then(this.onResponse);
        },
        async saveSet(model) {
            return postEndpoint("Physical", "SaveSet", model)
                .then(this.onResponse);
        },
        async logSet(setID, completedAt) {
            return postEndpoint("Physical", "LogSet", { setID, completedAt })
                .then(this.onResponse);
        },
        /* Send the local time; the server's own clock is UTC on Azure */
        async logAllSets(idWorkoutExercise, completedAt = new Date()) {
            return postEndpoint("Physical", "LogAllSets", { idWorkoutSectionExercise: idWorkoutExercise, completedAt })
                .then(this.onResponse);
        },
        async completeWorkout(workoutID, startAt, endAt, createEvent) {
            let data = { workoutID, startAt, endAt, createEvent };
            return postEndpoint("Physical", "CompleteWorkout", data)
                .then(this.onResponse);
        },
        async repositionExercise(exerciseID, sectionID, position) {
            let data = { exerciseID, sectionID, position };
            return postEndpoint("Physical", "RepositionExercise", data)
                .then(this.onResponse);
        },
        /* Saves a section's whole order; the API renumbers circuits and positions in the order given */
        async saveSectionOrder(idWorkoutSection, exercises, removedIDs) {
            return postEndpoint("Physical", "SaveSectionOrder", { idWorkoutSection, exercises, removedIDs })
                .then(this.onResponse);
        },
        /* Resolves to the section's ID. An empty section isn't sent to the client, so add exercises to it next */
        async addWorkoutSection(idWorkout, idSectionType) {
            return postEndpoint("Physical", "AddWorkoutSection", { idWorkout, idSectionType })
                .then(this.onResponse);
        },
        async removeExerciseFromWorkout(idWorkoutExercise) {
            return postEndpoint("Physical", "RemoveExerciseFromWorkout", { idWorkoutSectionExercise: idWorkoutExercise })
                .then(this.onResponse);
        },
        async createFitnessGoal(idGoalTimePairTodo, frequency, sets, reps, weight, time) {
            let model = { idGoalTimePairTodo, frequency, sets, reps, weight, time};
            postEndpoint("Physical", "CreateFitnessGoal", model)
                .then(this.onResponse);
        },
        async saveFitnessGoal(idFitnessGoal, frequency, sets, reps, weight, time) {
            let model = { idFitnessGoal, frequency, sets, reps, weight, time};
            postEndpoint("Physical", "SaveFitnessGoal", model)
                .then(this.onResponse);
        },
        onResponse(response) {
            if (response.updates)
                this.runUpdates(response.updates);
                return response.result;
        },
        /* Merges when the deferred update runs, not when it's queued, so updates landing in the same tick
         * (a response and the hub's copy of it) build on each other instead of the last one overwriting the rest */
        runUpdates(updates) {
            let _this = this;
            if (updates.workouts?.length > 0 || updates.workoutIDsRemoved?.length > 0) {
                deferUpdate(() => {
                    let workouts = [..._this.workouts];
                    let sets = [..._this.sets];
                    (updates.workouts ?? []).forEach(workout => {
                        replaceOrAddItem(workout, workouts);
                        (workout.sections ?? []).flatMap(s => (s.exercises ?? []).flatMap(e => e.sets ?? []))
                            .forEach(set => replaceOrAddItem(set, sets));
                    });
                    (updates.workoutIDsRemoved ?? []).forEach(id => removeItemByID(id, workouts));
                    _this.workouts = sortAsc(workouts);
                    _this.sets = sets;
                });
            }
            if (updates.exercises?.length > 0) {
                deferUpdate(() => {
                    let exercises = [..._this.exercises];
                    updates.exercises.forEach(exercise => replaceOrAddItem(exercise, exercises));
                    _this.exercises = sortAsc(exercises);
                });
            }
            if (updates.sets?.length > 0 || updates.setIDsRemoved?.length > 0) {
                deferUpdate(() => {
                    let sets = [..._this.sets];
                    (updates.sets ?? []).forEach(set => replaceOrAddItem(set, sets));
                    (updates.setIDsRemoved ?? []).forEach(setID => removeItemByID(setID, sets));
                    _this.sets = sets;
                });
            }
        },
        connectSocket() {
            if (!initialized) {
                let coachConnection = getSocketConnection("coachHub");
                coachConnection.on("SendUpdates", updateModel => {
                    this.runUpdates(updateModel);
                });
            }
        }
    },
})

/* Hot-swap the store's actions and getters in dev, so components that hot-update don't call an outdated store */
if (import.meta.hot) {
    import.meta.hot.accept(acceptHMRUpdate(useWorkoutStore, import.meta.hot));
}
