<template>
    <div class="quick-log-exercise d-flex flex-column">
        <!-- Clock -->
        <div class="d-flex flex-row justify-content-between align-items-center">
            <div class="clock d-flex flex-row align-items-center">
                <img class="icon-button me-2" title="Stop workout"
                     src='/icon/circle-stop.png' width="20" height="20"
                     @click.prevent="$emit('stop')"/>
                <span>{{ elapsed }}</span>
            </div>
            <span v-if="activeSet" class="set-index">{{ `Set ${setNumber} of ${sets.length}` }}</span>
        </div>
        <!-- Text -->
        <div v-if="activeSet" class="d-flex flex-column">
            <span class="exercise-name">{{ `${activeExercise.exercise.name}` }}</span>
            <span class="detail-text" v-if="detailString">{{ detailString }}</span>
        </div>
        <!-- Buttons -->
        <div class="buttons d-flex flex-row" :class="{ 'is-logged': isLogged }">
            <button class="log-all" type="button" @click="logAllSets">
                <img src="/icon/check-double.png" width="20" height="20"/>Log All
            </button>
            <button class="log-set" type="button" @click="logSet">
                <img src="/icon/check.png" width="20" height="20"/>Log Set
            </button>
        </div>
    </div>
</template>

<script>
import { useAppStore } from '@/store/appStore';
import { useWorkoutStore } from '@/store/workoutStore';
import { listToString } from '../../../../../utility';

export default {
    name: 'QuickLogExercise',
    components: {  },
    props: {
        elapsed: String
    },
    emits: ['stop'],
    setup() {
        return {
            appStore: useAppStore(),
            workoutStore: useWorkoutStore()
        };
    },
    data: function () {
        return {
            activeSetID: undefined,
            isLogged: false,
            /* A set was just logged here; move on once the updated sets arrive */
            isAdvancePending: false
        }
    },
    computed: {
        idWorkout() {
            return this.appStore.itemPanel.workout.selectedWorkoutID;
        },
        idActiveExercise() {
            return this.appStore.itemPanel.workout.activeExerciseID;
        },
        activeExercise() {
            if (this.idActiveExercise) {
                let workoutExercise = this.workoutStore.getWorkoutExercise(this.idActiveExercise, this.idWorkout);
                return workoutExercise;
            }
            return undefined;
        },
        sets() {
            if (this.activeExercise) {
                return this.activeExercise.sets;
            }
            return [];
        },
        activeSet() {
            if (this.activeSetID) {
                let index = this.sets.findIndex(x => x.id == this.activeSetID);
                let set = this.sets[index];
                return set;
            }
            return undefined;
        },
        setNumber() {
            return this.sets.indexOf(this.activeSet) + 1;
        },
        detailString() {
            let values = [];
            if (this.reps) values.push(`${this.reps} REPS`);
            if (this.time) values.push(`${this.time} SECS`);
            if (this.hold) values.push(`${this.hold} SECS`);
            if (this.weight) values.push(`${this.weight} LBS`);
            return [this.variationString, values.join(' ')].filter(x => x).join(' · ');
        },
        variationString() {
            if (this.activeSet.variations.length > 0) {
                return listToString(this.activeSet.variations, 'name');
            } else {
                return undefined;
            }
        },
        reps() {
            if (this.activeSet && this.activeSet.reps) {
                return this.activeSet.reps;
            }
        },
        time() {
            if (this.activeSet && this.activeSet.timeSeconds) {
                return this.activeSet.timeSeconds;
            }
        },
        hold() {
            if (this.activeSet && this.activeSet.holdSeconds) {
                return this.activeSet.holdSeconds;
            }
        },
        weight() {
            if (this.activeSet && this.activeSet.weight) {
                return this.activeSet.weight;
            }
        }
    },
    methods: {
        logSet() {
            if (this.activeSet) {
                this.isLogged = true;
                let completedAt = (this.activeSet.iteration) ? undefined : new Date();
                if (completedAt) this.isAdvancePending = true;
                this.workoutStore.logSet(this.activeSet.id, completedAt);
            }
        },
        logAllSets() {
            this.isLogged = true;
            this.isAdvancePending = true;
            this.workoutStore.logAllSets(this.activeExercise.idWorkoutExercise);
        },
        /* Round-robin through the circuit: the next exercise in it with sets left, wrapping to the top.
         * Once the circuit is done, the next exercise in the workout with sets left.
         * Returns false when the quick log should stay on this exercise */
        advance() {
            let workout = this.workoutStore.getWorkout(this.idWorkout);
            if (!workout) return false;
            let ordered = workout.sections.flatMap(section => [...section.exercises]
                .sort((a, b) => ((a.circuit ?? 0) - (b.circuit ?? 0)) || ((a.position ?? 0) - (b.position ?? 0)))
                .map(exercise => ({ exercise, idSection: section.id })));
            let index = ordered.findIndex(x => x.exercise.idWorkoutExercise == this.idActiveExercise);
            if (index == -1) return false;

            let current = ordered[index];
            let hasSetsLeft = x => x.exercise.sets.some(set => set.iteration == undefined);
            let circuit = ordered.filter(x => x.idSection == current.idSection
                && (x.exercise.circuit ?? 0) == (current.exercise.circuit ?? 0));
            let at = circuit.indexOf(current);
            let next = [...circuit.slice(at + 1), ...circuit.slice(0, at + 1)].find(hasSetsLeft)
                ?? ordered.slice(index + 1).find(hasSetsLeft);
            if (!next || next === current) return false;

            this.appStore.setActiveExercise(next.exercise.idWorkoutExercise);
            return true;
        },
        // selectPreviousSet() {
        //     let id = this.workoutStore.getPreviousSetID(this.activeSet.id);
        //     this.appStore.setActiveSet(id);
        // },
        // selectNextSet() {
            
        // },
        // selectPreviousExercise() {

        // },
        // selectNextExercise() {

        // }
    },
    watch: {
        sets: {
            immediate: true,
            handler() {
                if (this.isAdvancePending) {
                    this.isAdvancePending = false;
                    if (this.advance()) return;
                }
                for (let i = 0; i < this.sets.length; i++) {
                    if (this.sets[i].iteration == undefined) {
                        this.activeSetID = this.sets[i].id;
                        break;
                    } else if (i == this.sets.length-1) {
                        let exercise = this.workoutStore.getNextWorkoutExercise(this.idWorkout, this.activeExercise.id);
                        if (exercise) {
                            this.appStore.setActiveExercise(exercise.idWorkoutExercise);
                        }
                    }
                }
            }
        },
        activeExercise() {
            this.isLogged = false;
        }
    }
}

</script>

<style scoped>
.quick-log-exercise {
    gap: 10px;
    padding: 12px 16px;
    background-color: #292929;
    border-top-left-radius: 12px;
    border-top-right-radius: 12px;
}

span {
    text-align: start;
}

.clock {
    font-size: 14px;
    font-weight: 500;
    line-height: 18px;
    color: rgba(255, 255, 255, 0.87);
}

.set-index {
    font-size: 12px;
    line-height: 16px;
    color: rgba(255, 255, 255, 0.60);
}

.exercise-name {
    font-size: 20px;
    line-height: 24px;
    color: rgba(255, 255, 255, 0.87);
}

.detail-text {
    font-size: 14px;
    line-height: 18px;
    color: rgba(255, 255, 255, 0.60);
}

.buttons {
    gap: 8px;
}

.buttons button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 36px;
    border-radius: 6px;
    font-size: 14px;
    line-height: 20px;
}

.log-all {
    flex: 1;
    border: 1px solid rgba(255, 255, 255, 0.3);
    background-color: transparent;
    color: rgba(255, 255, 255, 0.87);
    font-weight: 500;
}

.log-all img {
    filter: brightness(0) invert(1);
}

.log-set {
    flex: 2;
    border: none;
    background-color: white;
    color: #292929;
    font-weight: 600;
}

.log-set img {
    filter: brightness(0) saturate(0) opacity(0.85);
}

.buttons.is-logged button {
    opacity: 0.6;
}
</style>