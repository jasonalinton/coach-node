<template>
    <div class="pt-summary d-flex flex-column">
        <div class="d-flex flex-column">
            <span class="title">For physical therapy</span>
            <span class="sub">{{ rangeText }}</span>
        </div>
        <div v-if="ailmentStore.ailments.length" class="chips d-flex flex-wrap">
            <span v-for="ailment in ailmentOptions" :key="ailment.id"
                  class="app-pill chip" :class="{ selected: ailment.id == selectedID }"
                  @click="selectedID = ailment.id">{{ ailment.name }}</span>
        </div>
        <span v-else class="sub">Nothing tracked yet. Add an ailment from the Body tab in the left panel.</span>

        <template v-if="ailment">
            <div class="range d-flex align-items-center gap-2">
                <span class="label">Since</span>
                <input class="textbox date-picker" type="date" v-model="since"/>
                <span class="link" @click="since = defaultSince">{{ lastVisit ? 'Last PT visit' : 'Last 2 weeks' }}</span>
            </div>
            <div class="block">
                <span class="block-title">Pain</span>
                <span v-if="pain.count == 0">No pain logged in this range.</span>
                <template v-else>
                    <span>Average {{ pain.avg }}<template v-if="pain.priorAvg != undefined"> (was {{ pain.priorAvg }} before that) — {{ pain.direction }}</template></span>
                    <span>Best: {{ pain.best }} · Worst: {{ pain.worst }}</span>
                </template>
            </div>
            <div class="block">
                <span class="block-title">Feels like</span>
                <span>{{ tagSummary('feels') || '–' }}</span>
            </div>
            <div class="block">
                <span class="block-title">Worse with</span>
                <span>{{ tagSummary('worseWith') || '–' }}</span>
            </div>
            <div class="block">
                <span class="block-title">What helped</span>
                <span>{{ tagSummary('helped') || '–' }}</span>
            </div>
            <div class="block">
                <span class="block-title">PT exercises</span>
                <span v-if="!exerciseSummary.length">–</span>
                <span v-for="line in exerciseSummary" :key="line">{{ line }}</span>
            </div>
            <div class="block">
                <span class="block-title">Flared up by</span>
                <span>{{ flaredBySummary || '–' }}</span>
            </div>
            <div v-if="notes.length" class="block">
                <span class="block-title">Notes</span>
                <span v-for="entry in notes" :key="entry.id">{{ formatEntryDate(entry.dateTime) }}: {{ entry.note }}</span>
            </div>

            <div class="d-flex flex-column gap-1">
                <span class="section">Questions for my PT</span>
                <div v-for="(question, index) in questions" :key="index" class="question d-flex align-items-start gap-2">
                    <span class="bullet">•</span>
                    <span class="flex-grow-1">{{ question }}</span>
                    <img class="icon-button delete" src="/icon/delete-dark.png" width="14" height="14" @click="removeQuestion(index)"/>
                </div>
                <input class="textbox" v-model="newQuestion" placeholder="Add a question, press Enter" @keydown.enter="addQuestion"/>
            </div>

            <div class="d-flex justify-content-end gap-1">
                <span v-if="copied" class="sub align-self-center">Copied</span>
                <button type="button" class="form-btn primary" @click="copy">Copy summary</button>
            </div>
        </template>
    </div>
</template>

<script>
import { useAilmentStore } from '../../../../store/ailmentStore';
import { useWorkoutStore } from '../../../../store/workoutStore';
import { painEntries, formatEntryDate } from '../../../avatar/body/ailmentUtility';

/* What to tell your physical therapist: one ailment since the last PT visit (or 2 weeks). Questions are kept per
   ailment in this browser (localStorage) */
export default {
    name: 'AilmentPTSummary',
    setup() {
        return {
            ailmentStore: useAilmentStore(),
            workoutStore: useWorkoutStore()
        };
    },
    data: function () {
        return {
            selectedID: undefined,
            since: undefined,
            newQuestion: "",
            questions: [],
            copied: false,
        }
    },
    created: function() {
        if (!this.ailmentStore.isLoaded) this.ailmentStore.fill();
        if (!this.workoutStore.exercises.length) this.workoutStore.getExercises(true);
    },
    computed: {
        ailmentOptions() {
            return [...this.ailmentStore.activeAilments, ...this.ailmentStore.resolvedAilments];
        },
        ailment() {
            return this.ailmentStore.getAilment(this.selectedID);
        },
        lastVisit() {
            let visits = (this.ailment?.entries || []).filter(x => x.isPTVisit);
            return visits[visits.length - 1];
        },
        defaultSince() {
            let date = this.lastVisit ? new Date(this.lastVisit.dateTime) : new Date(Date.now() - 14 * 24 * 3600e3);
            return toDateInput(date);
        },
        sinceTime() {
            return (this.since || this.defaultSince).toDate().getTime();
        },
        rangeText() {
            if (!this.ailment) return "Pick an ailment";
            let since = new Date(this.sinceTime).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
            let days = Math.max(1, Math.round((Date.now() - this.sinceTime) / (24 * 3600e3)));
            return `${this.lastVisit && !this.since ? 'Since last visit · ' : ''}${since} → today (${days} day${days == 1 ? '' : 's'})`;
        },
        entries() {
            return (this.ailment?.entries || []).filter(x => new Date(x.dateTime).getTime() >= this.sinceTime);
        },
        pain() {
            let inRange = painEntries({ entries: this.entries });
            let span = Date.now() - this.sinceTime;
            let prior = painEntries(this.ailment).filter(x => {
                let t = new Date(x.dateTime).getTime();
                return t < this.sinceTime && t >= this.sinceTime - span;
            });
            let avg = average(inRange.map(x => x.pain));
            let priorAvg = prior.length ? average(prior.map(x => x.pain)) : undefined;
            let sorted = [...inRange].sort((a, b) => a.pain - b.pain);
            let label = e => e ? `${formatEntryDate(e.dateTime)} (${e.pain})` : '–';
            return {
                count: inRange.length, avg, priorAvg,
                direction: priorAvg == undefined ? '' : avg < priorAvg ? 'trending down' : avg > priorAvg ? 'trending up' : 'about the same',
                best: label(sorted[0]), worst: label(sorted[sorted.length - 1]),
            };
        },
        /* Each PT exercise prescribed during the range: days a set was logged out of the days it was prescribed */
        exerciseSummary() {
            let since = toDateInput(new Date(this.sinceTime));
            let today = toDateInput(new Date());
            return (this.ailment?.exercises || [])
                .filter(x => x.startedAt <= today && (!x.stoppedAt || x.stoppedAt >= since))
                .map(x => {
                    let from = x.startedAt > since ? x.startedAt : since;
                    let to = x.stoppedAt && x.stoppedAt < today ? x.stoppedAt : today;
                    let days = Math.round((to.toDate() - from.toDate()) / (24 * 3600e3)) + 1;
                    let done = x.loggedDates.filter(d => d >= from && d <= to).length;
                    let name = this.workoutStore.getExercise(x.idExercise)?.name || 'Exercise';
                    let detail = [x.prescription, x.frequency].filter(Boolean).join(', ');
                    return `${name}${detail ? ` (${detail})` : ''}: ${done} of ${days} days${x.stoppedAt ? ' · stopped' : ''}`;
                });
        },
        /* Exercises and dance moves logged as flaring it up, most often first */
        flaredBySummary() {
            let total = this.entries.length;
            let counts = {};
            this.entries.forEach(e => {
                let exercise = e.idExercise ? this.workoutStore.getExercise(e.idExercise)?.name : undefined;
                [exercise, e.danceMove].filter(Boolean).forEach(x => counts[x] = (counts[x] || 0) + 1);
            });
            return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([x, n]) => `${x} (${n} of ${total})`).join(' · ');
        },
        notes() {
            return this.entries.filter(x => x.note).slice().reverse();
        }
    },
    methods: {
        formatEntryDate,
        tagSummary(field) {
            let total = this.entries.length;
            let counts = {};
            this.entries.forEach(e => e[field].forEach(t => counts[t] = (counts[t] || 0) + 1));
            return Object.entries(counts).sort((a, b) => b[1] - a[1])
                .map(([tag, n]) => `${tag} (${n} of ${total})`).join(' · ');
        },
        questionsKey() {
            return `ailment-pt-questions-${this.selectedID}`;
        },
        loadQuestions() {
            this.questions = JSON.parse(localStorage.getItem(this.questionsKey()) || '[]');
        },
        saveQuestions() {
            localStorage.setItem(this.questionsKey(), JSON.stringify(this.questions));
        },
        addQuestion() {
            if (!this.newQuestion.trim()) return;
            this.questions.push(this.newQuestion.trim());
            this.newQuestion = "";
            this.saveQuestions();
        },
        removeQuestion(index) {
            this.questions.splice(index, 1);
            this.saveQuestions();
        },
        async copy() {
            let lines = [`${this.ailment.name}${this.ailment.detail ? ` (${this.ailment.detail})` : ''} — ${this.rangeText}`];
            if (this.pain.count) {
                lines.push(`Pain: average ${this.pain.avg}${this.pain.priorAvg != undefined ? ` (was ${this.pain.priorAvg}, ${this.pain.direction})` : ''}. Best ${this.pain.best}, worst ${this.pain.worst}.`);
            }
            [['Feels like', 'feels'], ['Worse with', 'worseWith'], ['What helped', 'helped']].forEach(([label, field]) => {
                let text = this.tagSummary(field);
                if (text) lines.push(`${label}: ${text}`);
            });
            if (this.exerciseSummary.length) lines.push('PT exercises:', ...this.exerciseSummary.map(x => `- ${x}`));
            if (this.flaredBySummary) lines.push(`Flared up by: ${this.flaredBySummary}`);
            if (this.notes.length) lines.push('Notes:', ...this.notes.map(e => `- ${formatEntryDate(e.dateTime)}: ${e.note}`));
            if (this.questions.length) lines.push('Questions:', ...this.questions.map(q => `- ${q}`));
            await navigator.clipboard.writeText(lines.join('\n'));
            this.copied = true;
            setTimeout(() => this.copied = false, 2000);
        }
    },
    watch: {
        ailmentOptions: {
            handler(options) {
                if (!options.find(x => x.id == this.selectedID)) this.selectedID = options[0]?.id;
            },
            immediate: true
        },
        selectedID() {
            this.since = undefined;
            this.loadQuestions();
        }
    }
}

function average(values) {
    return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length * 10) / 10 : undefined;
}

function toDateInput(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
</script>

<style scoped>
.pt-summary {
    gap: 14px;
    font-size: 13px;
}
.title {
    font-size: 20px;
    font-weight: 600;
}
.sub {
    font-size: 12px;
    color: #6C757D;
}
.chips {
    gap: 4px;
}
.chip {
    font-size: 12px;
    line-height: 13px;
    padding: 4px 6px;
}
.label {
    font-size: 12px;
    color: #6C757D;
}
.range .textbox {
    width: auto;
}
.link {
    font-size: 12px;
    font-weight: 500;
    color: #3B99FC;
    cursor: pointer;
    white-space: nowrap;
}
.block {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 10px 12px;
    border-radius: 8px;
    background-color: #F8F9FA;
}
.block-title {
    font-size: 12px;
    font-weight: 600;
    color: #6C757D;
}
.section {
    font-size: 13px;
    font-weight: 600;
}
.bullet {
    color: #6C757D;
}
.textbox {
    border: 1px solid rgba(0, 0, 0, .12) !important;
    border-radius: 4px;
    padding: 0 8px;
}
.delete {
    visibility: hidden;
    cursor: pointer;
    margin-top: 3px;
}
.question:hover .delete {
    visibility: visible;
}
</style>
