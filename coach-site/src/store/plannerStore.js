import { defineStore, acceptHMRUpdate } from 'pinia'
import { today, startOfDay } from '../../utility'
import { dateOnly } from '../../utility/timeUtility';
import { postEndpoint } from '../api/api';
import { REPETITION, TIMEFRAME } from '../model/constants';

/* The day as "YYYY-MM-DD", the server's DateOnly format. Day plans are keyed by it */
export function dayPlanDate(date) {
    let day = startOfDay(date);
    let pad = n => String(n).padStart(2, '0');
    return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

export const usePlannerStore = defineStore('planner', {
    state: () => ({
        currentTime: new Date(),
        selectedDate: today(new Date()),
        repeats: [],
        timePairs: [],
        // Approved replans by day (dayPlanDate), from the server: { endTime, removedBlockKeys, removedTaskKeys,
        // blockOrder, splits }, or null for a day that has none
        dayPlans: {},
    }),
    getters: {
        activeRepeats() {
            let repeats = this.repeats.filter(repeat => {
                // If start date is before selected date
                if (repeat.startDate && +repeat.startDate.toDate() <= +this.selectedDate) {
                    if (repeat.endDate) {
                        if (+repeat.endDate.toDate() >= +this.selectedDate) {
                            return true
                        }
                    } else {
                        return true; // If no end date
                    }
                }
            })
            return repeats;
        },
        activeBlockRepeats() {
            let selectedDate = this.selectedDate;
            let blockRepeats = this.repeats.filter(x => x.isBlock);
            blockRepeats = blockRepeats.filter(repeat => {
                if (!repeat.startDate) return false;
                if (+repeat.startDate.toDate() > +selectedDate) return false;
                if (repeat.endDate && +repeat.endDate.toDate() < +selectedDate) return false;
                return true;
            });
            blockRepeats = blockRepeats.filter(repeat => !!repeat.startTime);
            blockRepeats = blockRepeats.filter(repeat => repeat.isRoutineRepeat);
            return blockRepeats;
        },
    },
    actions: {
        initialize() {
            this.getRepeatsAndTimePairs();
        },
        getDayPlan(date) {
            return this.dayPlans[dayPlanDate(date)] || undefined;
        },
        /* Loads the day's approved replan from the server (saved with eventStore.applyDayPlan) */
        fetchDayPlan(date) {
            let key = dayPlanDate(date);
            return postEndpoint("Event", "GetDayPlan", { date: key })
                .then(response => {
                    if (response?.status?.success) this.dayPlans = { ...this.dayPlans, [key]: response.result || null };
                    return response?.result;
                });
        },
        // Keeps the plan the server returned after saving, so the panel shows it without refetching
        setDayPlan(date, plan) {
            this.dayPlans = { ...this.dayPlans, [dayPlanDate(date)]: plan };
        },
        getRepeatsAndTimePairs() {
            return postEndpoint("Planner", "GetRepeatsAndTimepairs")
                .then(response => {
                    this.repeats = response.result.repeats;
                    this.timePairs = response.result.timePairs;
                });
        },
        getActiveRepeats(idTimeframe, selectedDate) {
            let idRepetition = 0;
            if (idTimeframe == TIMEFRAME.DAY) {
                idRepetition = REPETITION.DAILY;
            } else if (idTimeframe == TIMEFRAME.WEEK) {
                idRepetition = REPETITION.WEEKLY;
            } else if (idTimeframe == TIMEFRAME.MONTH) {
                idRepetition = REPETITION.MONTHLY;
            } else if (idTimeframe == TIMEFRAME.YEAR) {
                idRepetition = REPETITION.ANUALLY;
            }

            let repeats = this.repeats.filter(repeat => {
                if (repeat.idTimeframe != idRepetition) {
                    return false;
                }

                // TODO: HANDLE IRREGULAR TIMEFRAMES

                // If start date is before selected date
                if (repeat.startDate && +repeat.startDate.toDate() <= +selectedDate) {
                    if (repeat.endDate) {
                        if (+repeat.endDate.toDate() >= +selectedDate) {
                            return true
                        }
                    } else {
                        return true; // If no end date
                    }
                }
            })
            return repeats;
        },
        getActiveTimePairs(idTimeframe, selectedDate) {
            let timePairs = this.timePairs.filter(timePair => {
                if (idTimeframe) {
                    if (timePair.idTimeframe != idTimeframe) {
                        return false;
                    }
                }

                // TODO: HANDLE IRREGULAR TIMEFRAMES

                // If start date is before selected date
                if (timePair.startAt && +timePair.startAt.toDate() <= +selectedDate) {
                    if (timePair.endAt) {
                        if (+timePair.endAt.toDate() >= +selectedDate) {
                            return true
                        }
                    } else {
                        return true; // If no end date
                    }
                }
            })
            return timePairs;
        },
        isRepeatPlannedOnDate(id, selectedDate) {
            let repeat = this.repeats.find(x => x.id == id);
            let isActive = false;
            if (repeat.startDate && +repeat.startDate.toDate() <= +selectedDate) {
                if (repeat.endDate) {
                    if (+repeat.endDate.toDate() >= +selectedDate) {
                        isActive = true
                    }
                } else {
                    isActive = true; // If no end date
                }
            }
            if (!isActive) {
                return false;
            }
            if (repeat.idTimeframe == REPETITION.WEEKLY) {
                let dow = selectedDate.getDay() + 1;
                let isOnDay = repeat.dayIndecies.some(x => x == dow);
                return isOnDay;
            }
            if (repeat.idTimeframe == REPETITION.MONTHLY) {
                let date = selectedDate.getDate();
                let isOnDay = repeat.dayIndecies.some(x => x == date);
                return isOnDay;
            }
        },
        startClock() {
            this.currentTime = new Date();
            let seconds = this.currentTime.getSeconds();
            
            setTimeout(() => {
                this.currentTime = new Date();
                setInterval(() => {
                    this.currentTime = new Date();
                }, 60000);
            }, (60 - seconds) * 1000)
        },
        selectDate(date) {
            this.selectedDate = startOfDay(new Date(date));
        },
        createRepeat() {
            return {
                id: null,
                routineRepeatID: null,
                startDate: dateOnly(new Date()),
                endDate: undefined,
                startTime: undefined,
                endTime: undefined,
                startRepeat: {
                    id: null,
                    dateTime: today(new Date()).toJSON(),
                    type: 80,
                    endPoint: 84,
                    moment: 87,
                    idType: 80,
                    idEndPoint: 84,
                    idMoment: 87
                },
                endRepeat: null,
                startIteration: null,
                endIteration: null,
                duration: null,
                type: 80,
                timeframe: 63,
                moment: 0,
                points: null,
                position: null,
                isRecommended: false,
                isEventVisible: false,
                idInheritance: 142,
                idType: 80,
                idTimeframe: 63,
                idMoment: 0,
                // idTodo: 519,
                todoIDs: [],
                interval: 1,
                frequency: 1,
                pointInTime: null,
                pointInTimeIndex: 0,
                dayIndecies: [],
                routineRepeat: null,
                todoRepeats: [],
                positions: []
            }
        },
        createTimePair() {
            return {
                id: null,
                idTodo: null,
                idParent: null,
                idTimeType: 80,
                idInheritance: 140,
                // idTimeframe: 43,
                idTimeframe: null,
                points: null,
                startTime: {
                    id: null,
                    dateTime: today(new Date()).toJSON(),
                    idType: 81,
                    idEndPoint: 84,
                    idMoment: 89
                },
                endTime: {
                    id: null,
                    dateTime: today(new Date()).toJSON(),
                    idType: 81,
                    idEndPoint: 84,
                    idMoment: 89
                },
                isOwner: true,
                isRecommended: false,
                isEventVisible: false,
                todoIDs: [],
            }
        },
    },
})

/* Hot-swap the store's actions and getters in dev, so components that hot-update don't call an outdated store */
if (import.meta.hot) {
    import.meta.hot.accept(acceptHMRUpdate(usePlannerStore, import.meta.hot));
}
