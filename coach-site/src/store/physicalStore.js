import { defineStore, acceptHMRUpdate } from 'pinia';
import { getSocketConnection, deferUpdate } from './socket';
import { getMealsInRange, getWaterLogs } from '../api/physicalAPI';
import { sortAsc, replaceOrAddItem, removeItemByID, addDay } from '../../utility';
import { postEndpoint, URL } from '../api/api';
import { addYear } from '../../utility/timeUtility';

let initialized = false;
// Food item IDs already requested by getFoodItem, so missing items aren't fetched on every render
let pendingFoodItemIDs = new Set();
// Debounces nutrient history rebuilds so a burst of meal/water updates triggers one request
let nutrientHistoryRefreshTimer = undefined;

export const usePhysicalStore = defineStore('physical', {
    state: () => ({
        foodItems: [],
        meals: [],
        nutrientHistory: [],
        waterLogs: [],
        bodyMeasurements: [],
        sleepSessions: [],
        // The sleep targets (SleepRequirement): { bedtime, awaketime, requiredSleepHours }, null when none are set
        sleepRequirement: undefined,
        // Earliest day whose sleep sessions are loaded (they're loaded from there through today)
        sleepLoadedFrom: undefined
    }),
    getters: {
        
    },
    actions: {
        async initialize() {
            this.connectSocket();
            let now = new Date();
            // Daily totals only exist once PopulateNutrientHistory has run, so rebuild the
            // most recent day(s) on load; it returns the full history
            this.populateNutrientHistory(false, 7);
            postEndpoint("Physical", "GetWaterLogsInRange", { startAt: addYear(now, -1), endAt: addDay(now, 1) })
                .then(response => {
                    if (response?.result) this.waterLogs = response.result;
                });
             postEndpoint("Physical", "GetBodyMeasurements")
                .then(response => {
                    this.bodyMeasurements = response.result
                });

            initialized = true;
        },
        async getNutritionHistory(idTimeframe, startAt, endAt) {
            return postEndpoint("Physical", "GetNutritionHistory", { idTimeframe, startAt, endAt })
            .then(response => response.result);
        },
        async getNutrientHistory(startAt, endAt) {
            return postEndpoint("Physical", "GetNutrientHistory", { startAt, endAt })
            .then(response => response.result);
        },
        async populateNutrientHistory(overwriteAll = false, overwriteXDays = 30) {
            return postEndpoint("Physical", "PopulateNutrientHistory", { overwriteAll, overwriteXDays })
            .then(response => {
                if (response?.result) this.nutrientHistory = response.result;
                return response?.result;
            });
        },
        queueNutrientHistoryRefresh() {
            clearTimeout(nutrientHistoryRefreshTimer);
            nutrientHistoryRefreshTimer = setTimeout(() => this.populateNutrientHistory(false, 7), 2000);
        },
        async loadSleepRequirement() {
            if (this.sleepRequirement !== undefined) return;
            let response = await postEndpoint("Physical", "GetSleepRequirement").catch(() => undefined);
            if (response?.status?.success) this.sleepRequirement = response.result ?? null;
        },
        /* Sets the in-bed and out-of-bed times of the night that ended on date (Dates). Sent as local wall-clock time,
         * since sleep sessions are stored in the phone's local time. Resolves to the saved session */
        async saveSleepTimes(date, timeInBed, timeOutBed) {
            let local = d => {
                let x = new Date(d), p = n => String(n).padStart(2, '0');
                return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}:00`;
            };
            let response = await postEndpoint("Physical", "SaveSleepTimes",
                { date: local(new Date(new Date(date).setHours(0, 0, 0, 0))), timeInBed: local(timeInBed), timeOutBed: local(timeOutBed) });
            if (!response?.status?.success || !response.result) return undefined;
            let sessions = [...this.sleepSessions];
            replaceOrAddItem(response.result, sessions);
            this.sleepSessions = sessions.sort((a, b) => +new Date(a.date) - +new Date(b.date));
            return response.result;
        },
        /* Uploads a sleep export (CSV) to UploadSleepSessiosn and adds the sessions it saved.
         * Resolves to the saved sessions; throws with the server's message when the upload fails */
        async uploadSleepSessions(file) {
            let form = new FormData();
            form.append('file', file);
            let response = await fetch(`${URL}/api/Physical/UploadSleepSessions`, { method: 'POST', body: form });
            let body = await response.json().catch(() => undefined);
            if (!response.ok || !body?.status?.success) {
                throw new Error(body?.status?.message || `Upload failed (${response.status})`);
            }
            let sessions = [...this.sleepSessions];
            (body.result || []).forEach(session => replaceOrAddItem(session, sessions));
            this.sleepSessions = sessions.sort((a, b) => +new Date(a.date) - +new Date(b.date));
            return body.result || [];
        },
        /* Loads the sleep sessions from startAt through tomorrow, unless they already are.
         * A session's date is the day it ended (in local time) */
        async ensureSleepSessionsFrom(startAt) {
            let from = new Date(startAt);
            from.setHours(0, 0, 0, 0);
            if (this.sleepLoadedFrom && +this.sleepLoadedFrom <= +from) return;
            // A day either side: the server compares dates without time zones
            let response = await postEndpoint("Physical", "GetSleepSessionsInRange",
                { startAt: addDay(from, -1), endAt: addDay(new Date(), 2) })
                .catch(() => undefined);
            if (!response?.result) return;
            let sessions = [...this.sleepSessions];
            response.result.forEach(session => replaceOrAddItem(session, sessions));
            this.sleepSessions = sessions.sort((a, b) => +new Date(a.date) - +new Date(b.date));
            if (!this.sleepLoadedFrom || +from < +this.sleepLoadedFrom) this.sleepLoadedFrom = from;
        },
        getMealsInRange(startAt, endAt, shouldRequestServer) {
            let _this = this;
            if (shouldRequestServer) {
                getMealsInRange(startAt, endAt)
                .then(_meals => {
                    let meals = [..._this.meals];
                    _meals.forEach(meal => replaceOrAddItem(meal, meals));
                    _this.meals = sortAsc(meals);
                    // sortAsc(_this.meals, 'dateTime');
                });
            }
            // A meal's time is its dateTime (its iteration's start); startAt and endAt can be Dates or timestamps
            return this.meals.filter(meal =>
                meal.dateTime && +new Date(meal.dateTime) >= +startAt && +new Date(meal.dateTime) <= +endAt
            );
        },
        async getRecentFoodItems() {
            return postEndpoint("Physical", "GetRecentFoodItems")
            .then(response => response.result);
        },
        getRecentFoodItems2() {
            postEndpoint("Physical", "GetRecentFoodItems_Refactored")
                .then(response => {
                    response.result.forEach(item => {
                        replaceOrAddItem(item, this.foodItems);
                    })
                });

            return this.foodItems;
        },
        getFoodItem(id) {
            let foodItem = this.foodItems.find(x => x.id == id);
            if (!foodItem && !pendingFoodItemIDs.has(id)) {
                pendingFoodItemIDs.add(id);
                postEndpoint("Physical", "GetFoodItem", { id })
                    .then(response => {
                        if (response?.result) replaceOrAddItem(response.result, this.foodItems);
                    });
            }
            return foodItem;
        },
        async getWaterLogs() {
            let result = await getWaterLogs();
            return result;
        },
        getBodyMeasurements() {
            return this.bodyMeasurements;
        },
        async getPhysicalTypePoints() {
            return postEndpoint("Physical", "GetPhysicalTypePoints")
            .then(response => response.result);
        },
        async getPhysicalBatteryData(shouldRefresh) {
            return postEndpoint("Physical", "GetPhysicalBatteryData", { shouldRefresh })
            .then(response => response.result);
        },
        async foodSearchAutoComplete(searchTerm) {
            return postEndpoint("Physical", "FoodSearchAutoComplete", { query: searchTerm })
            .then(response => response.result);
        },
        async searchFoodUPC(upc) {
            return postEndpoint("Physical", "SearchFoodUPC", { upc })
            .then(response => response.result);
        },
        async searchLocalFoodItems(searchTerm) {
            return postEndpoint("Physical", "SearchFoodItem2s", { query: searchTerm })
            .then(response => response.result);
        },
        async saveFoodItem(foodItem) {
            return postEndpoint("Physical", "SaveFoodItem", { model: foodItem })
            .then(response => response.result);
        },
        async addFoodItemToMeal(model) {
            return postEndpoint("Physical", "AddFoodItemToMeal", model)
            .then(response => response.result);
        },
        async replaceOGFoodItem(id_OG, id_New) {
            return postEndpoint("Physical", "ReplaceOGFoodItem", {id_OG, id_New});
        },
        async logWater(amountFLOZ, dateTime, mealID) {
            return postEndpoint("Physical", "LogWater", { amountFLOZ, dateTime, mealID })
            .then(response => response.result);
        },
        async setMealTime(mealID, startAt, endAt) {
            return postEndpoint("Physical", "SetMealTime", { mealID, startAt, endAt })
            .then(response => response.result);
        },
        async removeFoodItem(mealID, foodItemID) {
            return postEndpoint("Physical", "RemoveFoodItem", { mealID, foodItemID })
            .then(response => response.result);
        },
        async setFoodItemQuantity(mealID, foodItemID, quantity) {
            return postEndpoint("Physical", "SetFoodItemQuantity", { mealID, foodItemID, quantity })
            .then(response => response.result);
        },
        /* The plate sheet (nutrition/plate). What it opens with for a meal (Breakfast, Lunch, Dinner or Snack):
         * { goTos: [{ foodItem, timesLogged, lastLoggedAt }], usual, savedUsuals, recentMeals }. A plate is
         * { mealID, name, dateTime, timesLogged, foodItems }; each food item has its nutrients per gram, with
         * quantity and idUnit set to the amount */
        async getMealLogOptions(meal) {
            return postEndpoint("Physical", "GetMealLogOptions", { meal })
            .then(response => response?.result);
        },
        /* Logs a plate's foods ({ foodItemID, idUnit, quantity }) to a meal: mealID, else the meal named `meal` on
         * dateTime's day. Resolves to { meal, mealFoodItemIDs }; the meal also arrives as an update */
        async logPlate({ mealID, meal, dateTime, items }) {
            let response = await postEndpoint("Physical", "LogPlate", { mealID, meal, dateTime, items });
            if (!response?.status?.success) throw new Error(response?.status?.message || "Couldn't log the plate");
            if (response.result?.meal) {
                let meals = [...this.meals];
                replaceOrAddItem(response.result.meal, meals);
                this.meals = sortAsc(meals);
            }
            return response.result;
        },
        // Takes back the food rows logPlate added
        async undoLogPlate(mealID, mealFoodItemIDs) {
            let response = await postEndpoint("Physical", "UndoLogPlate", { mealID, mealFoodItemIDs });
            if (!response?.status?.success) throw new Error(response?.status?.message || "Couldn't undo");
            if (response.result) {
                let meals = [...this.meals];
                replaceOrAddItem(response.result, meals);
                this.meals = sortAsc(meals);
            }
            return response.result;
        },
        /* Saves a plate as a usual meal (a meal with no time that only the plate sheet shows). Resolves to its ID */
        async saveUsualMeal(meal, name, items) {
            let response = await postEndpoint("Physical", "SaveUsualMeal", { meal, name, items });
            if (!response?.status?.success) throw new Error(response?.status?.message || "Couldn't save the usual");
            return response.result;
        },
        async removeUsualMeal(id) {
            let response = await postEndpoint("Physical", "RemoveUsualMeal", { id });
            if (!response?.status?.success) throw new Error(response?.status?.message || "Couldn't remove the usual");
            return response.result;
        },
        runUpdates(updates) {
            let _this = this;
            const deferred = [];
            /* Meal */
            if (updates.meals?.length > 0 || updates.mealIDsRemoved?.length > 0) {
                let meals = [..._this.meals];
                if (updates.meals?.length > 0) {
                    updates.meals.forEach(meal => {
                        replaceOrAddItem(meal, meals);
                    });
                }
                if (updates.mealIDsRemoved?.length > 0) {
                    updates.mealIDsRemoved.forEach(id => { removeItemByID(id, meals); });
                }
                deferred.push(() => { _this.meals = sortAsc(meals); });
                _this.queueNutrientHistoryRefresh();
            }
            /* Food Item */
            if (updates.foodItems?.length > 0 || updates.foodItemIDsRemoved?.length > 0) {
                let foodItems = [..._this.foodItems];
                if (updates.foodItems?.length > 0) updates.foodItems.forEach(item => replaceOrAddItem(item, foodItems));
                if (updates.foodItemIDsRemoved?.length > 0) updates.foodItemIDsRemoved.forEach(id => removeItemByID(id, foodItems));
                deferred.push(() => { _this.foodItems = sortAsc(foodItems); });
            }
            /* Water Log */
            if (updates.waterLogs?.length > 0 || updates.waterLogIDsRemoved?.length > 0) {
                let waterLogs = [..._this.waterLogs];
                if (updates.waterLogs?.length > 0) updates.waterLogs.forEach(log => replaceOrAddItem(log, waterLogs));
                if (updates.waterLogIDsRemoved?.length > 0) updates.waterLogIDsRemoved.forEach(id => removeItemByID(id, waterLogs));
                deferred.push(() => { _this.waterLogs = sortAsc(waterLogs); });
                _this.queueNutrientHistoryRefresh();
            }
            deferred.forEach(fn => deferUpdate(fn));
        },
        connectSocket() {
            if (!initialized) {
                let coachConnection = getSocketConnection("coachHub");
                coachConnection.on("SendUpdates", updateModel => {
                    this.runUpdates(updateModel);
                });
            }
        },
        createFoodItem() {
            return {
                id: null,
                edamamID: null,
                nutritionixID: null,
                name: null,
                brandName: null,
                quantity: 1,
                idUnit: null,
                unit: null,
                weight: 1,
                grams: null,
                upc: null,
                thumbURL: null,
                wasConsumed: false,
                units: [],
                calories: null,
                carbohydrates: null,
                protein: null,
                fat: null,
                calcium: null,
                cholesterol: null,
                monounsaturatedFat: null,
                polyunsaturatedFat: null,
                saturatedFat: null,
                transFat: null,
                iron: null,
                fiber: null,
                folate: null,
                potassium: null,
                magnesium: null,
                sodium: null,
                niacinB3: null,
                phosphorus: null,
                riboflavinB2: null,
                sugars: null,
                thiaminB1: null,
                vitaminE: null,
                vitaminA: null,
                vitaminB12: null,
                vitaminB6: null,
                vitaminC: null,
                vitaminD: null,
                vitaminK: null
            }
        }
    },
})

/* Hot-swap the store's actions and getters in dev, so components that hot-update don't call an outdated store */
if (import.meta.hot) {
    import.meta.hot.accept(acceptHMRUpdate(usePhysicalStore, import.meta.hot));
}
