<template>
    <!-- Flashcards, rethink: "Coach recall" (Figma: Planner › Mental › "Flashcards — rethink") -->
    <div class="rc">
        <header class="rc-bar">
            <div class="rc-brand"><span>Coach</span><em>recall</em></div>
            <nav class="rc-tabs">
                <button v-for="tab in tabs" :key="tab.view" :class="{ selected: tabOf(view) == tab.view }" @click="go(tab.view)">{{ tab.label }}</button>
            </nav>
            <span class="flex-grow-1"></span>
            <span v-if="streakCount" class="rc-streak">{{ streakCount }}-day streak</span>
            <button class="rc-link" title="Switch to the v1 flashcards" @click="$emit('classic')">Classic view</button>
        </header>

        <div v-if="!store.isLoaded" class="rc-body"><div class="rc-card rc-msg">Loading your cards…</div></div>
        <RecallToday v-else-if="view == 'today'" @begin="begin" @capture="go('capture')" />
        <RecallSession v-else-if="view == 'session'" :key="sessionKey" :idDeck="sessionDeck" :cardIds="sessionCards"
                       :practice="sessionPractice" @exit="go(sessionCards ? 'topics' : 'today')" />
        <RecallCapture v-else-if="view == 'capture'" />
        <RecallTopics v-else-if="view == 'topics'" @review="begin" @reviewPicked="reviewPicked" />
    </div>
</template>

<script>
import { useFlashcardStore } from '@/store/flashcardStore'
import { streak } from '@/model/flashcards/flashcardSchedule'
import RecallToday from './RecallToday.vue'
import RecallSession from './RecallSession.vue'
import RecallCapture from './RecallCapture.vue'
import RecallTopics from './RecallTopics.vue'

export default {
    name: 'RecallView',
    components: { RecallToday, RecallSession, RecallCapture, RecallTopics },
    emits: ['classic'],
    data: function () {
        return {
            store: useFlashcardStore(),
            view: 'today',
            sessionKey: 0,
            sessionDeck: null,
            sessionCards: null,
            sessionPractice: false,
            tabs: [
                { view: 'today', label: 'Today' },
                { view: 'capture', label: 'Capture' },
                { view: 'topics', label: 'Topics' },
            ],
        }
    },
    created: function () {
        this.store.fill();
    },
    computed: {
        streakCount() { return streak(this.store.days, this.store.today); },
    },
    methods: {
        /* Topics › List: review just the picked cards. practice: grades don't change their schedules */
        reviewPicked(ids, practice) {
            this.sessionDeck = null;
            this.sessionCards = [...ids];
            this.sessionPractice = !!practice;
            this.sessionKey++;
            this.view = 'session';
        },
        tabOf(view) { return view == 'session' ? (this.sessionCards ? 'topics' : 'today') : view; },
        go(view) {
            if (view == 'today' || view == 'topics') this.store.fill();
            this.view = view;
        },
        /* idDeck: review one topic (from Topics), or all decks */
        begin(idDeck = null) {
            this.sessionDeck = typeof idDeck == 'number' ? idDeck : null;
            this.sessionCards = null;
            this.sessionPractice = false;
            this.sessionKey++;
            this.view = 'session';
        },
    },
}
</script>

<!-- Not scoped: the .rc- classes are shared by the Recall screens. Own type and palette, on purpose (see the rethink) -->
<style>
@import url('https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500&display=swap');

.rc {
    --rc-paper: #f4f1ea; --rc-card: #fffdf8; --rc-ink: #1d1b16; --rc-soft: #6f6a60; --rc-faint: #a39e92; --rc-line: #ded8cb;
    --rc-blue: #2b4bd8; --rc-blue-soft: #e7ecfc; --rc-yellow: #f5d547; --rc-yellow-soft: #fbf0b8;
    --rc-green: #2f7d4f; --rc-green-soft: #e3f1e7; --rc-red: #b8432f; --rc-red-soft: #f7e4df; --rc-amber: #a86a12; --rc-amber-soft: #f7ecd9;
    --rc-serif: 'Newsreader', Georgia, serif; --rc-sans: 'DM Sans', system-ui, sans-serif; --rc-mono: 'JetBrains Mono', ui-monospace, monospace;
    background: var(--rc-paper); color: var(--rc-ink); font-family: var(--rc-sans); text-align: left; min-height: 760px;
    container-type: inline-size;
}
.rc button { font: inherit; }
.rc-bar { display: flex; align-items: center; gap: 32px; height: 64px; padding: 0 40px; border-bottom: 1px solid var(--rc-line); }
.rc-brand { font-family: var(--rc-serif); font-size: 22px; font-weight: 600; display: flex; gap: 6px; }
.rc-brand em { color: var(--rc-blue); font-weight: 400; }
.rc-tabs { display: flex; gap: 24px; align-self: stretch; }
.rc-tabs button { border: 0; background: transparent; font-size: 15px; font-weight: 500; color: var(--rc-soft); border-bottom: 3px solid transparent; padding: 0 2px; }
.rc-tabs button.selected { color: var(--rc-ink); font-weight: 600; border-bottom-color: var(--rc-blue); }
.rc-streak { background: var(--rc-yellow-soft); border-radius: 99px; padding: 6px 12px; font-size: 13px; font-weight: 600; }
.rc-link { border: 0; background: transparent; color: var(--rc-soft); font-size: 13px; font-weight: 500; text-decoration: underline; }

.rc-body { padding: 40px 120px; display: flex; flex-direction: column; gap: 24px; }
@container (max-width: 1100px) { .rc-body { padding: 32px 40px; } .rc-bar { padding: 0 24px; gap: 20px; } }
@container (max-width: 700px) { .rc-body { padding: 24px 20px; } .rc-buckets { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.rc-card { background: var(--rc-card); border: 1px solid var(--rc-line); border-radius: 8px; }
.rc-msg { padding: 20px; color: var(--rc-soft); }
.rc-shadow { box-shadow: 0 2px 0 rgba(51, 38, 13, .06); }
.rc-caps { font-size: 11px; font-weight: 600; letter-spacing: .08em; color: var(--rc-soft); text-transform: uppercase; }
.rc-serif { font-family: var(--rc-serif); }
.rc-btn { display: inline-flex; align-items: center; gap: 10px; border-radius: 8px; padding: 14px 22px; font-size: 15px; font-weight: 600; border: 1px solid var(--rc-line); background: var(--rc-card); color: var(--rc-ink); }
.rc-btn:hover:not(:disabled) { background: #f6f2ea; }
.rc-btn.dark { background: var(--rc-ink); color: #fff; border-color: var(--rc-ink); }
.rc-btn.dark:hover:not(:disabled) { background: #000; }
.rc-btn:disabled { opacity: .45; cursor: default; }
.rc-btn.small { padding: 8px 14px; font-size: 13px; }
.rc-quiet { border: 0; background: transparent; color: var(--rc-soft); font-size: 14px; font-weight: 500; }
.rc-quiet:hover { color: var(--rc-ink); }
.rc-kbd { font-family: var(--rc-mono); font-size: 11px; font-weight: 500; color: var(--rc-soft); border: 1px solid var(--rc-line); border-radius: 4px; padding: 1px 6px; background: var(--rc-card); }
.rc-btn.dark .rc-kbd { background: #fff; }
.rc-topic { display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--rc-line); background: var(--rc-card); border-radius: 99px; padding: 4px 10px; font-size: 12px; font-weight: 600; }
.rc-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; flex: none; }
.rc-input { width: 100%; border: 1px solid var(--rc-line); background: var(--rc-card); border-radius: 8px; padding: 10px 12px; font-size: 15px; color: var(--rc-ink); outline: none; }
.rc-input:focus { border-color: var(--rc-blue); }
textarea.rc-input { resize: vertical; min-height: 90px; font-family: var(--rc-serif); font-size: 17px; line-height: 26px; }
.rc-seg { display: inline-flex; gap: 2px; padding: 3px; border-radius: 8px; background: #ebe6dc; }
.rc-seg button { border: 0; background: transparent; border-radius: 6px; padding: 6px 12px; font-size: 13px; font-weight: 500; color: var(--rc-soft); }
.rc-seg button.selected { background: var(--rc-card); color: var(--rc-ink); font-weight: 600; box-shadow: 0 1px 3px rgba(0, 0, 0, .08); }

/* Grades */
.rc-grades { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.rc-grade { display: flex; align-items: center; gap: 12px; border: 0; border-radius: 8px; padding: 16px 18px; text-align: left; }
.rc-grade .g-label { font-family: var(--rc-serif); font-size: 18px; font-weight: 600; display: block; }
.rc-grade .g-int { font-size: 13px; color: var(--rc-soft); display: block; }
.rc-grade.forgot { background: var(--rc-red-soft); } .rc-grade.forgot .g-label { color: var(--rc-red); }
.rc-grade.shaky { background: var(--rc-amber-soft); } .rc-grade.shaky .g-label { color: var(--rc-amber); }
.rc-grade.gotit { background: var(--rc-green-soft); } .rc-grade.gotit .g-label { color: var(--rc-green); }
.rc-grade.suggested { outline: 2px solid var(--rc-ink); outline-offset: 2px; }
.rc-grade:disabled { opacity: .6; }

/* Buckets */
.rc-buckets { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px; }
.rc-bucket { background: var(--rc-card); border: 1px solid var(--rc-line); border-radius: 6px; padding: 14px 10px 12px; text-align: center; }
.rc-bucket .n { font-family: var(--rc-serif); font-size: 26px; font-weight: 500; line-height: 1.1; }
.rc-bucket .l { font-size: 12px; font-weight: 500; color: var(--rc-soft); }
.rc-bucket.learned { background: var(--rc-green-soft); border-color: var(--rc-green); color: var(--rc-green); }
.rc-bucket.learned .l { color: var(--rc-green); }
</style>
