<template>
    <div class="dashboard-v3 d-flex flex-column">
        <!-- Title row -->
        <div class="title-row d-flex flex-row justify-content-between align-items-end">
            <div class="titles d-flex flex-column">
                <span class="date">{{ dateLabel }}</span>
                <span class="title">Dashboard</span>
            </div>
            <div class="day-score d-flex flex-row align-items-center">
                <span class="status" :class="{ verified: verifiedCount > 0 }">
                    <svg v-if="verifiedCount > 0" viewBox="0 0 16 16"><path d="M4.5 8.2l2.3 2.3 4.7-4.8" /></svg>
                </span>
                <span class="score-text">{{ verifiedCount }} / {{ sections.length }} logged</span>
            </div>
        </div>

        <!-- Day of week toolbar -->
        <div class="week card-surface d-flex flex-row justify-content-between">
            <div v-for="day in week" :key="day.date"
                 class="day d-flex flex-column align-items-center"
                 :class="{ selected: day.date == selectedDay }"
                 @click="selectedDay = day.date">
                <span class="day-name">{{ day.name }}</span>
                <span class="day-number">{{ day.number }}</span>
                <span class="day-dot" :class="{ hidden: !day.logged && day.date != selectedDay }"></span>
            </div>
        </div>

        <!-- Today's log -->
        <div class="daily-log card-surface d-flex flex-column">
            <div class="d-flex flex-row justify-content-between align-items-baseline">
                <span class="log-title">Today's log</span>
                <span class="log-count">{{ verifiedCount }} of {{ sections.length }} sections verified</span>
            </div>
            <div class="segments d-flex flex-row">
                <div v-for="section in sections" :key="section.key" class="segment d-flex flex-column">
                    <span class="bar" :class="{ verified: section.verified }"></span>
                    <span class="segment-label" :class="{ verified: section.verified }">{{ section.short }}</span>
                </div>
            </div>
        </div>

        <!-- Section cards -->
        <div v-for="section in sections" :key="section.key"
             class="section card-surface d-flex flex-column"
             :class="{ verified: section.verified, expanded: expanded[section.key] }">
            <div class="section-head d-flex flex-row align-items-center" @click="toggleExpanded(section)">
                <div class="names d-flex flex-column flex-grow-1">
                    <span class="section-title">{{ section.title }}</span>
                    <span class="section-subtitle">{{ section.subtitle }}</span>
                </div>
                <button v-if="expanded[section.key]" class="log-btn" type="button" @click.stop>+ Log</button>
                <button class="verify-chip d-flex flex-row align-items-center" type="button"
                        :class="{ verified: section.verified }"
                        @click.stop="section.verified = !section.verified">
                    <span>{{ section.verified ? 'Verified' : 'Verify' }}</span>
                    <span class="status" :class="{ verified: section.verified }">
                        <svg v-if="section.verified" viewBox="0 0 16 16"><path d="M4.5 8.2l2.3 2.3 4.7-4.8" /></svg>
                    </span>
                </button>
                <svg v-if="!expanded[section.key]" class="chevron" viewBox="0 0 12 12"><path d="M2.5 4.5L6 8l3.5-3.5" /></svg>
            </div>
            <!-- Expanded body: blank for now, each section's content comes later -->
            <div v-if="expanded[section.key]" class="section-body"></div>
        </div>
    </div>
</template>

<script>
/* Dashboard v3 (Figma: Design Elements board, "Dashboard v3 (collapsed)").
   Mock data only; real data is hooked up in a later step */
export default {
    name: 'DashboardV3',
    data: function () {
        return {
            dateLabel: 'Wednesday, Apr 2',
            selectedDay: '2025-04-02',
            week: [
                { date: '2025-03-30', name: 'Sun', number: 30, logged: true },
                { date: '2025-03-31', name: 'Mon', number: 31, logged: true },
                { date: '2025-04-01', name: 'Tue', number: 1, logged: true },
                { date: '2025-04-02', name: 'Wed', number: 2, logged: false },
                { date: '2025-04-03', name: 'Thu', number: 3, logged: false },
                { date: '2025-04-04', name: 'Fri', number: 4, logged: false },
                { date: '2025-04-05', name: 'Sat', number: 5, logged: false },
            ],
            sections: [
                { key: 'sleep', title: 'Sleep', short: 'Sleep', subtitle: '7h 12m · 2 of 4 checks', verified: true },
                { key: 'routines', title: 'Routines', short: 'Routine', subtitle: '2 of 4 verified · 20/37 done', verified: true },
                { key: 'briefing', title: 'Briefing', short: 'Brief', subtitle: '4 of 6 on target', verified: true },
                { key: 'inventory', title: 'Inventory Log', short: 'Inv.', subtitle: 'Mood 7 · Mental 5 · Physical 8', verified: false },
                { key: 'nutrition', title: 'Nutrition', short: 'Food', subtitle: '1,420 kcal · 2 of 3 meals', verified: false },
                { key: 'exercise', title: 'Exercise', short: 'Gym', subtitle: 'Push Day · in progress', verified: false },
                { key: 'goals', title: 'Goals', short: 'Goals', subtitle: '2 of 3 on target', verified: false },
            ],
            expanded: {}
        }
    },
    computed: {
        verifiedCount() {
            return this.sections.filter(section => section.verified).length;
        }
    },
    methods: {
        toggleExpanded(section) {
            this.expanded[section.key] = !this.expanded[section.key];
        }
    },
}
</script>

<style scoped>
.dashboard-v3 {
    --dash-bg: #F2F3F5;
    --dash-border: #E4E6EA;
    --dash-text: #1A1A1A;
    --dash-muted: #6B6F76;
    --dash-faint: #9A9EA5;
    --dash-green: #34C924;
    --dash-green-dark: #27A01A;
    --dash-green-text: #2E9B22;
    --dash-green-soft: #E7F8E3;
    --dash-green-border: #9BDE8F;
    --dash-blue: #3D85F0;
    --dash-blue-soft: #EAF3FE;
    --dash-blue-border: #A9CDF5;

    gap: 12px;
    padding: 20px 16px 24px;
    min-height: 100%;
    background-color: var(--dash-bg);
    font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    color: var(--dash-text);
    text-align: start;
}

.card-surface {
    background-color: white;
    border: 1px solid var(--dash-border);
    border-radius: 12px;
}

/* Title row */
.title-row {
    margin-bottom: 0;
}

.date {
    font-size: 13px;
    font-weight: 600;
    letter-spacing: .2px;
    text-transform: uppercase;
    color: var(--dash-muted);
}

.title {
    font-size: 28px;
    line-height: 34px;
    font-weight: 700;
    letter-spacing: -.4px;
}

.day-score {
    gap: 6px;
    height: 32px;
    padding: 0 12px 0 10px;
    margin-bottom: 2px;
    background-color: white;
    border: 1px solid var(--dash-border);
    border-radius: 16px;
}

.score-text {
    font-size: 14px;
    font-weight: 600;
}

/* Status circle (check) */
.status {
    display: inline-flex;
    flex-shrink: 0;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: 1px solid #CDD0D5;
    background-color: white;
}

.status.verified {
    background-color: var(--dash-green);
    border-color: var(--dash-green-dark);
}

.status svg {
    width: 100%;
    height: 100%;
    fill: none;
    stroke: var(--dash-text);
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
}

/* Week */
.week {
    padding: 5px;
}

.day {
    width: 44px;
    padding: 6px 0 5px;
    border-radius: 8px;
    cursor: pointer;
}

.day-name {
    font-size: 12px;
    line-height: 16px;
    color: var(--dash-muted);
}

.day-number {
    font-size: 18px;
    line-height: 24px;
    font-weight: 600;
}

.day-dot {
    width: 4px;
    height: 4px;
    margin-top: 2px;
    border-radius: 50%;
    background-color: var(--dash-green);
}

.day-dot.hidden {
    visibility: hidden;
}

.day.selected {
    background-color: var(--dash-blue);
}

.day.selected .day-name,
.day.selected .day-number {
    color: white;
}

.day.selected .day-dot {
    background-color: white;
}

/* Today's log */
.daily-log {
    gap: 8px;
    padding: 13px 15px 12px;
}

.log-title {
    font-size: 15px;
    font-weight: 600;
}

.log-count {
    font-size: 13px;
    color: var(--dash-muted);
}

.segments {
    gap: 4px;
}

.segment {
    flex: 1 1 0;
    gap: 6px;
    min-width: 0;
}

.segment .bar {
    height: 6px;
    border-radius: 3px;
    background-color: #ECEEF1;
}

.segment .bar.verified {
    background-color: var(--dash-green);
}

.segment-label {
    font-size: 11px;
    line-height: 13px;
    text-align: center;
    color: var(--dash-faint);
}

.segment-label.verified {
    font-weight: 600;
    color: var(--dash-green-text);
}

/* Section cards */
.section {
    padding: 15px 16px 15px 17px;
}

.section.verified {
    border: 1.5px solid var(--dash-green-border);
}

.section-head {
    gap: 8px;
    min-height: 35px;
    cursor: pointer;
}

.names {
    min-width: 0;
}

.section-title {
    font-size: 17px;
    line-height: 22px;
    font-weight: 600;
}

.section-subtitle {
    font-size: 13px;
    line-height: 18px;
    color: var(--dash-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.verify-chip,
.log-btn {
    flex-shrink: 0;
    height: 28px;
    border-radius: 14px;
    font-size: 14px;
    font-weight: 500;
    background-color: white;
}

.verify-chip {
    gap: 8px;
    padding: 0 4px 0 12px;
    border: 1px solid #CDD0D5;
    color: var(--dash-muted);
}

.verify-chip.verified {
    background-color: var(--dash-green-soft);
    border-color: var(--dash-green-border);
    color: var(--dash-green-text);
}

.log-btn {
    padding: 0 12px;
    background-color: var(--dash-blue-soft);
    border: 1px solid var(--dash-blue-border);
    color: var(--dash-blue);
}

.chevron {
    flex-shrink: 0;
    width: 12px;
    height: 12px;
    margin-left: 2px;
    fill: none;
    stroke: var(--dash-faint);
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
}

.section-body {
    min-height: 120px;
}
</style>
