export let METRIC = {
    PHYSICAL: 1,
    SOCIAL: 2,
    MENTAL: 3,
    EMOTIONAL: 4,
    FINANCIAL: 5
};

/* Root node of the Type table's tree. Top-level type groups (Item, Priority, Timeframe, ...) are its children */
export let TYPE = {
    ROOT: 1,
    MEDIUM: 27,
    // Event Block Type: block routines are planned from its descendants, at any depth (BlockTypes.Root in the API)
    EVENT_BLOCK: 287
};

export let ITEMTYPES = {
    ITEMTYPE: 2,
    METRIC: 3,
    GOAL: 4,
    ROUTINE: 5,
    TODO: 6,
    TASK: 7
};

export let TODOTYPE = {
    TASK: 7,
    EVENT: 8,
    REMINDER: 9,
    TALLY: 10,
    INVERSE: 11,
    ERRAND: 12,
    MEMORIZATION: 190
};

export let ROUTINETYPES = {
    TASKROUTINE: 13,
    LIFESTYLE: 14,
    MAINTAINANCE: 15,
    HOUSEKEEPING: 16,
    BLOCKROUTINE: 191
};

export let TIMEFRAME = {
    MILLISECOND: 39,
    SECOND: 40,
    MINUTE: 41,
    HOUR: 42,
    DAY: 43,
    WORKDAY: 44,
    WEEKDAY: 45,
    WEEKENDDAY: 46,
    WEEKEND: 47,
    WEEK: 48,
    MONTH: 49,
    SEASON: 50,
    QUARTER: 51,
    TRIMESTER: 52,
    BIMESTER: 53,
    SEMESTER: 54,
    YEAR: 55,
    MILESTONE: 56,
    LIFE: 57
};

export let ITERATION_ACTION = {
    COMPLETE: 1,
    INCOMPLETE: 2,
    ATTEMPT: 3
};

export let REPETITION = {
    MILLISECONDLY: 59,
    SECONDLY: 60,
    MINUTELY: 61,
    HOURLY: 62,
    DAILY: 63,
    WORKDAYLY: 64,
    WEEKDAYLY: 65,
    WEEKENDDAYLY: 66,
    WEEKENDLY: 67,
    WEEKLY: 68,
    MONTHLY: 69,
    SEASONLY: 70,
    QUARTERLY: 71,
    TRIANUALLY: 72,
    BIANUALLY: 73,
    SENUANUALLY: 74,
    ANUALLY: 75
};

export let TIMETYPE = {
    SCHEDULED: 80,
    RECOMMENDED: 81,
    DUE: 82
};

export let ENDPOINT = {
    START: 84,
    END: 85
};

export let MOMENT = {
    DATE: 87,
    TIME: 88,
    DATETIME: 89
};

export let INHERITANCE = {
    SELF: 140,
    CHILDREN: 141,
    DESCENDANTS: 142
};

export let CONTROL = {
    CONTROL: 105,
    SLIDER: 106,
    NUMBERPAD: 107,
    COUNTER: 108,
    TEXTBOX: 109,
    TEXTAREA: 110,
    TEXTBLOCK: 111,
    DROPDOWN: 112
};

export let EVENTTYPE = {
    EVENTTYPE: 122,
    EVENT: 123,
    ALLDAY: 124,
    TODO: 125,
    TASK: 126,
    ROUTINE: 127,
    BLOCKROUTINE: 128,
    TASKROUTINE: 129,
    SUBTYPE: 130,
    SLEEP: 131,
    BRIEFING: 132,
    MEAL: 133,
    WORKOUT: 134,
    LOG: 135,
    INVENTORY: 136,
    TIME: 137,
    REPETITIVE: 138
};

export let TODO_ACTIVITY_TYPE = {
    TODO_ACTIVITY_TYPE: 160,
    LOG: 157,
    SLEEP: 153,
    BRIEFING: 154,
    MEAL: 155,
    WORKOUT: 156,
    EXERCISE: 158,
    WATER: 159,
    PHYSICAL_ACTIVITY: 222,
    DANCE_CLASS: 229,
    PHYSICAL_ACTIVITY: 230,
};

export let TODO_MAPPING_TYPE = {
    GROUP: 186,
    PACKAGE: 187,
    SEQUENCE: 188,
    CLASS: 189,
};

export let BLURB_MAPPING_TYPE = {
    METRIC: 201,
    GOAL: 202,
    TODO: 203,
    ITERATION: 204,
    ROUTINE: 205,
    BRIEFING: 206,
    FITNESSGOAL: 207,
    GOALTIMEPAIR: 208,
    GOALTIMEPAIRTODO: 209,
    TODOREPEAT: 210,
    TODOTIMEPAIR: 211,
    FOODITEM: 212,
    MEAL: 213,
    WORKOUT: 214,
    EXERCISE: 215,
    LOGENTRY: 216,
};

export let BLURBTYPE = {
    ADVICE: 162,
    REASON: 163,
    MEASUREOFSUCCESS: 164,
    NOTE: 165,
    BLURB: 166,
    QUESTION: 167,
    ANSWER: 168,
    INSECURITY: 169,
    REMINDER: 170,
    BRIEFING: 172,
    DEBRIEFING: 173,
    ISSUE: 184
};

export let CALENDAR_TYPES = {
    WEEK: "week",
    MONTH: "month"
};

export let WORKOUT_TYPES = {
    WORKOUT_TYPE: 223,
    PROGRESSIVE_OVERLOAD: 224,
    MOBILITY: 225,
    PHYSICAL_THERAPY: 226,
    SKILL: 227,
    BALEET_CONDITIONING: 228,
}

export let WORKOUT_SECTIONS = {
    MAIN: 150,
    WARMUP: 174,
    STRETCH: 175,
    WARMUP_STETCH: 176,
    SKILL_TRAINING: 177,
    STRENGTH: 178,
    COOL_DOWN: 179,
    MOBILITY: 180
}

export let EXERCISE_TEMPOS = {
    ECCENTRIC: 193,
    TOP_ISOMETRIC: 194,
    CONCENTRIC: 195,
    BOTTOM_ISOMETRIC: 196
}

export let EXERCISE_LATERALITY = {
    UNILATERAL: 198,
    BILATERAL: 199,
}

export let WORKOUT_VIEWS = {
    DASHBOARD: "dashboard",
    WORKOUT_LIST: "workoutList",
    WORKOUT_ACTIVE: "workoutActive",
    WORKOUT_FORM: "workoutForm",
    EXERCISE_LIST: "exerciseList",
    EXERCISE_FORM: "exerciseForm"
}

export let GOAL_TYPE = {
    GOAL_TYPE: 182,
    FITNESS: 183,
}

export let PRIORITY_GOAL = {
    PRIMARY: 426,
    SECONDARY: 427,
    TERTIARY: 428
}

// Kanban rows use TIMEFRAME ids while goal repeats use REPETITION ids for the same period
export let KANBAN_TO_REPEAT_TIMEFRAME = {
    [TIMEFRAME.DAY]: REPETITION.DAILY,
    [TIMEFRAME.WEEK]: REPETITION.WEEKLY,
    [TIMEFRAME.MONTH]: REPETITION.MONTHLY,
    [TIMEFRAME.YEAR]: REPETITION.ANUALLY
};

export let KANBAN_COLUMN = {
    KANBAN_COLUMN: 217,
    COMPLETE: 218,
    ACTIVE: 219,
    ON_HOLD: 220,
    ON_DECK: 221
};

export let LOG_ITEMS = {
    EMOTIONAL_MOOD: 1,
    MENTAL_ENERGY: 6,
    MENTAL_CLARITY: 7,
    PHYSICAL_ENERGY: 11,
    PHYSICAL_SLEEPINESS: 12,

}
/* Body tab (AvatarBody) pain & ailment tracker. Saved as these strings on Ailment / AilmentEntry */
export let AILMENT = {
    /* value is what's saved; description is the chip's tooltip */
    TYPES: [
        { value: "Pain", text: "Pain", description: "Hurts, but there's no specific injury you know of" },
        { value: "Injury", text: "Injury", description: "Damage from a specific incident, like a fall or an impact (bruise, fracture, cut, tendon irritation)" },
        { value: "Sprain", text: "Sprain", description: "Stretched or torn ligament, the tissue that connects bone to bone. Common name: rolled or twisted joint (e.g. rolled ankle)" },
        { value: "Strain", text: "Strain", description: "Stretched or torn muscle or tendon. Common name: pulled muscle (e.g. pulled hamstring)" },
        { value: "Tightness", text: "Tightness", description: "Stiff or restricted, less range of motion than usual. Common names: tight, knotted, a crick" },
        { value: "Numbness", text: "Numbness", description: "Reduced feeling, tingling or pins and needles, often from an irritated nerve. Common names: pinched nerve, fell asleep" },
        { value: "Swelling", text: "Swelling", description: "Puffy or enlarged from fluid build-up, often after an injury. Common name: inflammation" },
        { value: "Weirdness", text: "Weirdness", description: "Something feels off or unusual, but it isn't pain and you can't name it yet. Track it to see if it turns into something" }
    ],
    SIDES: [
        { value: "left", text: "Left", description: "Your left side (the avatar faces you, so it's on the right of the picture)" },
        { value: "right", text: "Right", description: "Your right side (on the left of the picture)" },
        { value: "both", text: "Both", description: "Both sides, e.g. both knees or across the whole lower back" }
    ],
    /* A link between two ailments, from the ailment you're linking from */
    LINK_TYPES: [
        { value: "continues", text: "Continues from", description: "This ailment is an earlier one that turned into this, e.g. a weirdness that became a strain" },
        { value: "connected", text: "Possibly connected", description: "You suspect they're related, e.g. a knee and hip on the same side" }
    ],
    STATUSES: [
        { value: "worse", text: "Getting worse", description: "More pain or less movement than last time" },
        { value: "same", text: "Same", description: "No real change since last time" },
        { value: "improving", text: "Improving", description: "Less pain or more movement than last time" },
        { value: "resolved", text: "Resolved", description: "Healed. Moves it to the resolved list and keeps its history" }
    ],
    FEELS: [
        { value: "Sharp", text: "Sharp", description: "Sudden, stabbing or shooting pain, often with a certain movement. Common names: stabbing, shooting" },
        { value: "Dull ache", text: "Dull ache", description: "Constant, low-level soreness. Common names: sore, achy" },
        { value: "Burning", text: "Burning", description: "Hot or stinging feeling, sometimes from an irritated nerve" },
        { value: "Throbbing", text: "Throbbing", description: "Pulsing pain that comes and goes with your heartbeat. Common name: pounding" },
        { value: "Stiff", text: "Stiff", description: "Hard to move or bend, especially after resting. Common names: tight, locked up" },
        { value: "Tingling", text: "Tingling", description: "Prickly or buzzing feeling, often from a nerve. Common name: pins and needles" },
        { value: "Weak", text: "Weak", description: "Less strength than normal, or it gives out under load. Common name: giving way" },
        { value: "Clicking", text: "Clicking", description: "A click, snap or catch when it moves, with or without pain. Common names: snapping, catching" },
        { value: "Popping", text: "Popping", description: "A pop or crack from a joint. Common name: cracking" },
        { value: "Pressure", text: "Pressure", description: "Full, tight or pushing feeling from the inside, not quite pain. Common name: fullness" },
        { value: "Twitching", text: "Twitching", description: "Small muscle movements you're not making on purpose. Common names: spasm, eyelid-style twitch" },
        { value: "Off", text: "Just off", description: "Feels different from normal but you can't describe it. Use the note to say how" }
    ],
    WORSE_WITH: [
        { value: "Stairs", text: "Stairs", description: "Going up or down stairs (note which in the log if it matters)" },
        { value: "Running", text: "Running", description: "Running or jogging, including the next day" },
        { value: "Squats", text: "Squats", description: "Squatting or deep knee bends, lifting or getting up from a low seat" },
        { value: "Sitting long", text: "Sitting long", description: "Sitting for a long time, like at a desk or driving" },
        { value: "Mornings", text: "Mornings", description: "Worse right after waking up, before you've warmed up" },
        { value: "Kneeling", text: "Kneeling", description: "Putting weight on your knees" },
        { value: "Standing on toes", text: "Standing on toes", description: "Rising onto the balls of your feet, like relevé or a calf raise. Common names: relevé, demi-pointe, tiptoes" },
        { value: "Lifting", text: "Lifting", description: "Picking things up or lifting weights" }
    ],
    HELPED: [
        { value: "Ice", text: "Ice", description: "Cold pack or ice, usually 10-20 minutes. Common name: icing" },
        { value: "Heat", text: "Heat", description: "Heating pad, hot shower or bath" },
        { value: "Rest", text: "Rest", description: "Taking a break from the activity that aggravates it" },
        { value: "PT exercises", text: "PT exercises", description: "The exercises your physical therapist gave you. Common name: rehab exercises" },
        { value: "Stretching", text: "Stretching", description: "Stretching or mobility work" },
        { value: "Massage", text: "Massage", description: "Massage, foam rolling or a massage gun" },
        { value: "Ibuprofen", text: "Ibuprofen", description: "Anti-inflammatory pain reliever. Common names: Advil, Motrin (an NSAID)" }
    ]
};

/* Daily nutrition goals (dashboard Nutrition section). Protein (g) and water (fl oz) have no stored goal:
 * their daily goal is the latest body weight in lb (see DashNutrition) */
export let NUTRITION_GOAL = {
    CALORIES_PER_DAY: 2000,
};

/* The meals food is logged to (the backend matches them by name to the meal todos). The plate sheet's target for a
 * meal is its share of NUTRITION_GOAL.CALORIES_PER_DAY; it opens on the first meal whose `until` hour hasn't passed */
export let MEALS = [
    { name: 'Breakfast', share: 0.25, until: 10.5 },
    { name: 'Lunch', share: 0.325, until: 15 },
    { name: 'Dinner', share: 0.325, until: 21 },
    { name: 'Snack', share: 0.1, until: 24 },
];

/* The daily-repeat todos the dashboard's Briefing section checks: a day is briefed (debriefed) once that day's
 * iteration of the todo is completed */
export let BRIEFING_TODO = {
    BRIEFING: 1556,
    DEBRIEFING: 1603,
};

/* Type rows for verification (Add Verification Table.sql gives them these fixed ids in every database).
 * A Verification or VerificationRequirement row's idCategory */
export let VERIFICATION_CATEGORY = {
    VERIFICATION_CATEGORY: 258,
    SLEEP: 260,
    ROUTINES: 261,
    BRIEFING: 262,
    INVENTORY: 263,
    NUTRITION: 264,
    EXERCISE: 265,
    DOPAMINE: 266,
    DAY: 267,
};

/* A required item with no iteration: a meal, or an inventory time of day. A row's idSlot */
export let VERIFICATION_SLOT = {
    VERIFICATION_SLOT: 259,
    BREAKFAST: 275,
    LUNCH: 276,
    DINNER: 277,
    SNACK: 278,
    MORNING: 279,
    MIDDAY: 280,
    EVENING: 281,
    NIGHT: 282,
};
