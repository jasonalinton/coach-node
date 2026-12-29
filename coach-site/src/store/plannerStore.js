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
        // Verification (what was checked on a day) and its requirements (the Verification settings). A verification
        // row's existence is the verification: un-verifying deletes it. itemKey '' is a section itself, or the day
        // when idCategory is Day. Requirement rows apply from startDate through endDate (null = current)
        verifications: [],
        verificationRequirements: [],
        verificationRequirementsLoaded: false,
        // Days (dayPlanDate) whose verifications were requested, so each is fetched once
        verificationDaysLoaded: {},
    }),
    getters: {
        // "2026-12-29|260|slot:275" -> verification row
        verificationIndex: (state) => {
            let index = new Map();
            state.verifications.forEach(v => index.set(`${v.date}|${v.idCategory}|${v.itemKey || ''}`, v));
            return index;
        },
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
        /* Verification */
        async loadVerificationRequirements(force = false) {
            if (this.verificationRequirementsLoaded && !force) return;
            let response = await postEndpoint("Planner", "GetVerificationRequirements");
            if (response?.status?.success) {
                this.verificationRequirements = response.result || [];
                this.verificationRequirementsLoaded = true;
            }
        },
        /* Loads the verifications from startDate through endDate (Dates) unless they already are */
        async ensureVerifications(startDate, endDate) {
            let days = [];
            for (let d = startOfDay(startDate); +d <= +endDate; d.setDate(d.getDate() + 1)) days.push(dayPlanDate(d));
            if (days.length == 0 || days.every(day => this.verificationDaysLoaded[day])) return;
            days.forEach(day => { this.verificationDaysLoaded[day] = true; });
            let response = await postEndpoint("Planner", "GetVerifications", { startDate: days[0], endDate: days[days.length - 1] });
            if (!response?.status?.success) {
                days.forEach(day => { delete this.verificationDaysLoaded[day]; });
                return;
            }
            let others = this.verifications.filter(v => !days.includes(v.date));
            this.verifications = [...others, ...(response.result || [])];
        },
        getVerification(date, idCategory, itemKey = '') {
            return this.verificationIndex.get(`${dayPlanDate(date)}|${idCategory}|${itemKey}`);
        },
        isVerified(date, idCategory, itemKey = '') {
            return !!this.getVerification(date, idCategory, itemKey);
        },
        /* Verifies (or un-verifies) one thing on a day. links: { idSlot, idLogItem, idSleepSession, idRoutine }.
         * Shows the change at once and puts it back if the server refuses */
        async setVerified(date, idCategory, itemKey, isVerified, links = {}, method = 'manual') {
            let day = dayPlanDate(date);
            let keyOf = v => `${v.date}|${v.idCategory}|${v.itemKey || ''}`;
            let key = `${day}|${idCategory}|${itemKey || ''}`;
            let before = [...this.verifications];
            let others = this.verifications.filter(v => keyOf(v) != key);
            let row = { id: 0, date: day, idCategory, itemKey: itemKey || '', ...links, method, verifiedAt: new Date() };
            this.verifications = isVerified ? [...others, row] : others;

            let response = await postEndpoint("Planner", "SetVerification", {
                verification: { date: day, idCategory, itemKey: itemKey || '', ...links, method },
                isVerified,
            });
            if (!response?.status?.success) {
                this.verifications = before;
                return;
            }
            if (isVerified && response.result) {
                this.verifications = [...this.verifications.filter(v => keyOf(v) != key), response.result];
            }
        },
        /* The requirement rows in force on the day */
        verificationRequirementsOn(date) {
            let day = dayPlanDate(date);
            return this.verificationRequirements.filter(r => r.startDate <= day && (!r.endDate || r.endDate >= day));
        },
        /* Turns a requirement on (with these settings) or off, from today. requirement: { idCategory, itemKey, idSlot,
         * idLogItem, idRoutine, startTime, endTime, options (an object), position }. Resolves to whether it saved */
        async saveVerificationRequirement(requirement, isActive) {
            let body = { ...requirement, itemKey: requirement.itemKey || '' };
            if (body.options && typeof body.options != 'string') body.options = JSON.stringify(body.options);
            let response = await postEndpoint("Planner", "SaveVerificationRequirement",
                { requirement: body, isActive, today: dayPlanDate(new Date()) });
            if (response?.status?.success) this.verificationRequirements = response.result || [];
            return !!response?.status?.success;
        },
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
