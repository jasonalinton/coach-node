import { startOfDay, endOfDay } from '../../../../../utility/timeUtility';

/* Builds the proposed plan for the Replan form. Pure: nothing is saved here.
 *
 * Blocks: the day's blocks ({ key, repeat, event, tasks, timeEstimates, points, orderTime }) with ALL of their tasks,
 * including ones a previous replan removed, so they can come back when there's room. timeEstimates and points map
 * taskKey → minutes and points (see blockTaskPoints). orderTime is the block's place in the day by its routine
 * repeat's time (minutes after midnight), used to order tasks and moved blocks instead of when the block happens
 * to be scheduled.
 *
 * Blocks whose start has passed, from the plan start (now, or the start of a future day):
 *   - Nothing logged (no task completed or attempted), whether in progress or missed: the whole block is replanned.
 *     It moves to after now, sized to the tasks it keeps
 *   - Something logged and open tasks left, but interrupted (its time is up, another block started or had a task
 *     logged since, or nothing was logged in it for STALE_MINUTES): it's split. The block ends at its last
 *     logged task and a new block with the same name takes the open tasks, placed after now like a moved block
 *   - Otherwise (still going, or everything done) it keeps its times
 * Blocks scheduled to start at or after the end time are left as they are: the plan doesn't reach them.
 * What's already on the calendar (busy: events and scheduled tasks outside the blocks, see getBusyTimes) is planned
 * around: blocks are only placed in the free time between them.
 *
 * Blocks are placed in block order: the user's (blockOrder), or by default moved blocks by repeat time and
 * upcoming ones by their scheduled time.
 *
 * Priority is across the whole day, not per block: open tasks are picked in priority order (primary, secondary,
 * tertiary goal todos, then block order and routine order) and each is kept only if the plan still fits with it,
 * so a block holding lower-priority work can't push a higher-priority task past the end time. Completed and
 * attempted tasks are always kept. Tasks the user chose to keep (keptKeys) are added on top, even if that puts
 * the plan over. See schedule */

const MINUTE = 60000;
// A moved block is sized to its kept tasks' time, but never shorter than this
const MIN_BLOCK_MINUTES = 15;
// A block with logged tasks counts as interrupted when nothing was logged in it for this long
const STALE_MINUTES = 45;
// A split block keeps at least this long, when its tasks were logged before it started
const MIN_SPLIT_MINUTES = 5;

export function taskKey(task) {
    let idTodo = task.idTodo ?? task.todoID;
    return (idTodo != null) ? `todo-${idTodo}` : `iteration-${task.id}`;
}

/* The task's key within its block. The same todo can be in more than one block (Wash your face in Morning Hygiene
 * and in Night), so what a plan removes or keeps is recorded per block */
export function blockTaskKey(blockKey, task) {
    return `${blockKey}/${taskKey(task)}`;
}

/* Whether the day plan's removed task keys cover the task in the block. A split's new block also answers to the key
 * it had in the plan that made it (continuesKey, `continue-<split block key>`). Plans saved before keys were per
 * block hold bare task keys, which cover the todo in every block */
export function isRemovedTask(removedTaskKeys, block, task) {
    let key = taskKey(task);
    return removedTaskKeys.has(key) || removedTaskKeys.has(`${block.key}/${key}`)
        || (!!block.continuesKey && removedTaskKeys.has(`${block.continuesKey}/${key}`));
}

function estimate(block, task) {
    return (block.timeEstimates || {})[taskKey(task)] || 0;
}

/* The task's points in this block: the routine block's points for the todo, falling back to the task's own */
export function blockTaskPoints(block, task) {
    let points = (block.points || {})[taskKey(task)];
    return (points != null) ? points : task.points;
}

/* The block's place in the day: its repeat's time if known, otherwise the time of day it's scheduled at */
function orderTime(block) {
    if (block.orderTime != null) return block.orderTime;
    let start = new Date(block.event.startAt);
    return start.getHours() * 60 + start.getMinutes();
}

function timeOfDay(ms) {
    let date = new Date(ms);
    return date.getHours() * 60 + date.getMinutes();
}

function isLogged(task) {
    return !!task.completedAt || !!task.attemptedAt;
}

function loggedAt(task) {
    let times = [task.completedAt, task.attemptedAt].filter(Boolean).map(time => +new Date(time));
    return times.length ? Math.max(...times) : 0;
}

/* Progress bands for a block's points: Failed under 25% of possible points, Almost 25–75%, Success 75–100%.
 * fill is how far it is within its band (0–1): Failed % ÷ 25, Almost (% − 25) ÷ 50, Success (% − 75) ÷ 25.
 * Undefined without points to earn */
export const PROGRESS_BANDS = [
    { name: 'failed', from: 0, to: 0.25 },
    { name: 'almost', from: 0.25, to: 0.75 },
    { name: 'success', from: 0.75, to: 1 },
];

export function progressBand(earned, possible) {
    if (!possible) return undefined;
    let percent = Math.min(Math.max(earned / possible, 0), 1);
    let band = PROGRESS_BANDS.find(b => percent < b.to) || PROGRESS_BANDS[PROGRESS_BANDS.length - 1];
    return { name: band.name, percent, fill: Math.min((percent - band.from) / (band.to - band.from), 1) };
}

const EDGE_TRACK = '#E5E7EB';
const BAND_COLORS = { failed: '#EF4444', almost: '#F59E0B', success: '#10B981' };

/* Style for a block card's left edge: the band's color filled from the bottom to how far the block is within its
 * band, then a short fade into the gray track. No band: just the track */
export function progressEdgeStyle(band) {
    if (!band) return { background: EDGE_TRACK };
    let color = BAND_COLORS[band.name];
    let fill = Math.round(band.fill * 100);
    if (fill >= 100) return { background: color };
    return { background: `linear-gradient(to top, ${color} 0%, ${color} ${Math.max(fill - 8, 0)}%, ${EDGE_TRACK} ${Math.min(fill + 8, 100)}%, ${EDGE_TRACK} 100%)` };
}

/* Where the plan starts: now for today, the start of the day for a future day, undefined for a past day */
export function planStart(selectedDate, now = new Date()) {
    if (+now > +endOfDay(selectedDate)) return undefined;
    let dayStart = startOfDay(selectedDate);
    return (+now > +dayStart) ? new Date(now) : dayStart;
}

export function proposePlan(blocks, { start, end, todoIDs = [], moveUnlogged = true, removeEmpty = false,
    keptKeys = [], removedBefore = {}, blockOrder = [], busy = [] }) {
    let s = +start;
    let e = +end;
    let busyTimes = mergeBusy(busy, s, e);
    let removedBlockKeys = new Set(removedBefore.blockKeys || []);
    let removedTaskKeys = new Set(removedBefore.taskKeys || []);
    let kept = new Set(keptKeys);
    let rank = task => {
        let index = todoIDs.indexOf(task.idTodo ?? task.todoID);
        return index == -1 ? todoIDs.length : index;
    };

    let items = blocks.map(block => {
        let bs = +new Date(block.event.startAt);
        let be = +new Date(block.event.endAt);
        let logged = block.tasks.filter(isLogged);
        return { block, key: block.key, bs, be, ns: bs, ne: be, duration: Math.max(be - bs, 0), order: orderTime(block),
            lastLog: logged.length ? Math.max(...logged.map(loggedAt)) : 0, hasLogs: logged.length > 0,
            hasOpen: block.tasks.some(task => !task.completedAt) };
    });
    items.forEach(i => i.state = classify(i));

    // Split blocks end at their last logged task; their open tasks go to a new block
    let continuations = items.filter(i => i.state == 'split').map(i => {
        i.ne = Math.min(i.be, Math.max(i.lastLog, i.bs + MIN_SPLIT_MINUTES * MINUTE));
        let block = { ...i.block, key: `continue-${i.key}`, repeat: undefined,
            event: { id: undefined, text: i.block.event.text, startAt: i.block.event.startAt, endAt: i.block.event.endAt },
            tasks: i.block.tasks.filter(task => !task.completedAt) };
        return { block, key: block.key, splitFrom: i.key, bs: i.bs, be: i.be, ns: i.bs, ne: i.be, order: i.order,
            duration: i.duration, state: 'continuation' };
    });

    // Block order: the user's (blockOrder, by block key; a split's new block goes by the split block's key), with
    // any block it doesn't list slotted in where the default order has it. The default is moved blocks by their
    // repeat time and upcoming ones by the time they're scheduled
    let moves = i => i.state == 'unlogged' || i.state == 'split';
    let defaultOrder = [...items]
        .sort((a, b) => (moves(a) ? a.order : timeOfDay(a.bs)) - (moves(b) ? b.order : timeOfDay(b.bs)) || a.bs - b.bs)
        .map(i => i.key);
    let order = blockOrder.filter(key => defaultOrder.includes(key));
    defaultOrder.forEach((key, index) => {
        if (order.includes(key)) return;
        let previous = defaultOrder.slice(0, index).reverse().find(k => order.includes(k));
        order.splice(previous ? order.indexOf(previous) + 1 : 0, 0, key);
    });
    items.forEach(i => i.order = order.indexOf(i.key));
    continuations.forEach(c => c.order = order.indexOf(c.splitFrom));

    // Which open tasks make the plan: picked across all blocks in priority order, each kept only if the plan still
    // fits with it (see schedule). Attempted tasks are always in. Tasks the user chose to keep are added after,
    // on top, so keeping one never pushes another out; the plan just goes over
    let plannable = [...items.filter(i => !['split', 'past', 'later'].includes(i.state)), ...continuations];
    let entries = plannable.flatMap(i => i.block.tasks
        .map((task, index) => ({ i, task, index, key: blockTaskKey(i.key, task), minutes: estimate(i.block, task) }))
        .filter(x => !x.task.completedAt));
    let required = entries.filter(x => isLogged(x.task));
    let forced = entries.filter(x => !isLogged(x.task) && kept.has(x.key));
    let candidates = entries.filter(x => !required.includes(x) && !forced.includes(x))
        .sort((a, b) => rank(a.task) - rank(b.task) || a.i.order - b.i.order || a.index - b.index);

    // trace: each task's step in the pick, for the form's Details
    let trace = required.map(x => ({ x, result: 'always', why: 'Started (attempted), so always kept' }));
    let selected = new Set(required);
    let overflow = schedule(selected).overflow;
    candidates.forEach(x => {
        selected.add(x);
        let tried = schedule(selected).overflow;
        if (tried > overflow) {
            selected.delete(x);
            trace.push({ x, result: 'skipped', why: `Adding it would put the plan ${Math.ceil(tried - overflow)}m over` });
        } else {
            overflow = tried;
            trace.push({ x, result: 'kept', why: 'Fits' });
        }
    });
    forced.forEach(x => {
        selected.add(x);
        trace.push({ x, result: 'forced', why: 'Kept by you, even if over' });
    });
    let plan = schedule(selected).times;

    let result = [...items, ...continuations].map(i => {
        if (i.state == 'split') return planSplit(i);
        if (i.state == 'past' || i.state == 'later') return planLocked(i);
        return planBlock(i, plan.get(i));
    });
    let startOf = b => b.after.removed ? b.before.startAt : b.after.startAt;
    result.sort((a, b) => startOf(a) - startOf(b) || (a.splitFrom ? 1 : 0) - (b.splitFrom ? 1 : 0));

    // The blocks the user can order: everything placed in order (not in progress, not over)
    let orderList = plannable.filter(i => i.state != 'current').sort((a, b) => a.order - b.order).map(i => {
        let open = i.block.tasks.filter(task => !task.completedAt);
        return { key: i.splitFrom || i.key, text: i.block.event.text,
            kind: i.state == 'upcoming' ? 'upcoming' : (i.state == 'continuation' ? 'continues' : 'moves'),
            time: i.state == 'upcoming' ? i.bs : undefined, orderTime: orderTime(i.block),
            tasks: open.length, minutes: open.reduce((total, task) => total + estimate(i.block, task), 0) };
    });

    let details = {
        blocks: [...items].sort((a, b) => a.order - b.order)
            .map(i => ({ key: i.key, text: i.block.event.text, state: i.state, scheduledAt: i.bs, endsAt: i.be })),
        busy: busyTimes.map(b => ({ key: b.keys.join(), texts: b.texts, startAt: b.startAt, endAt: b.endAt })),
        picks: trace.map(({ x, result, why }) => ({
            key: x.key, task: x.task, blockText: x.i.block.event.text, minutes: x.minutes,
            estimateSource: (x.i.block.estimateSources || {})[x.key], rank: rank(x.task) < todoIDs.length ? rank(x.task) + 1 : null,
            result, why })),
    };

    return { blocks: result, orderList, isCustomOrder: order.join() != defaultOrder.join(), details, ...summarize(result, s, e, busyTimes) };

    function classify(i) {
        if (i.bs >= e) return 'later';
        if (i.bs > s) return 'upcoming';
        if (!i.hasLogs) {
            if (moveUnlogged) return 'unlogged';
            return (i.be <= s) ? 'past' : 'current';
        }
        if (!i.hasOpen) return (i.be <= s) ? 'past' : 'current';
        let loggedSince = items.some(o => o !== i
            && ((o.lastLog > i.lastLog) || (o.block.event.id > 0 && o.bs > i.lastLog && o.bs <= s)));
        let interrupted = i.be <= s || loggedSince || (s - i.lastLog > STALE_MINUTES * MINUTE);
        return interrupted ? 'split' : 'current';
    }

    /* Times for every plannable block given the selected tasks, and how many minutes of selected work don't fit.
     *   - Blocks in progress keep their times (cut at the end time)
     *   - The rest go in block order. A moved block (nothing logged, or a split's new block) starts when the one
     *     before it ends, sized to its selected tasks (MIN_BLOCK_MINUTES at least), and is removed with none.
     *     An upcoming block starts at its time, or later if the one before it runs into it, and is removed with
     *     none if removeEmpty is on
     *   - Neither overlaps what's already on the calendar: a block that would overlap it starts after it instead (see freeAt)
     *   - Blocks that would start after the end time are removed */
    function schedule(selected) {
        let work = new Map();
        selected.forEach(x => work.set(x.i, (work.get(x.i) || 0) + x.minutes));
        let times = new Map();
        let overflow = 0;
        let place = (i, ns, ne, removed, reason, around = []) => {
            let minutes = work.get(i) || 0;
            let window = removed ? 0 : Math.max(ne - Math.max(ns, s), 0) / MINUTE;
            let over = Math.max(minutes - window, 0);
            overflow += over;
            times.set(i, { ns, ne, removed, reason, window, over, around });
        };

        let cursor = s;
        plannable.filter(i => i.state == 'current').forEach(i => {
            let ne = (i.be > e) ? Math.max(e, s) : i.be;
            place(i, i.bs, ne, false);
            cursor = Math.max(cursor, ne);
        });
        plannable.filter(i => i.state != 'current').sort((a, b) => a.order - b.order).forEach(i => {
            let moving = i.state == 'unlogged' || i.state == 'continuation';
            let minutes = work.get(i) || 0;
            if (!minutes && (moving || removeEmpty)) return place(i, i.bs, i.be, true, 'No tasks fit');
            let length = moving ? Math.max(minutes, MIN_BLOCK_MINUTES) * MINUTE : i.duration;
            let free = freeAt(moving ? cursor : Math.max(i.bs, cursor), length);
            let ns = free.at;
            if (ns >= e) return place(i, i.bs, i.be, true, 'Starts after the end time');
            let ne = ns + length;
            place(i, ns, Math.min(ne, e), false, undefined, free.around);
            cursor = Math.max(cursor, ne);
        });
        return { times, overflow };
    }

    /* The first time from `at` that a block of `length` ms fits without overlapping what's already on the calendar
     * (only up to the end time, where it's cut). Returns { at, around: the texts of what it had to go after } */
    function freeAt(at, length) {
        let around = [];
        for (let b of busyTimes) {
            if (b.endAt <= at) continue;
            if (b.startAt >= Math.min(at + length, e)) break;
            at = b.endAt;
            around.push(...b.texts);
        }
        return { at, around };
    }

    /* A block that's over and done with, or that starts after the end time: unchanged, as the last approved plan
     * had it */
    function planLocked(i) {
        let wasRemoved = removedBlockKeys.has(i.key);
        let tasks = i.block.tasks.map(task => {
            let wasVisible = !wasRemoved && !isRemovedTask(removedTaskKeys, i.block, task);
            return { task, key: blockTaskKey(i.key, task), taskKey: taskKey(task), minutes: estimate(i.block, task), points: blockTaskPoints(i.block, task),
                wasVisible, kept: wasVisible, byUser: false, change: wasVisible ? (task.completedAt ? 'done' : 'kept') : null,
                canKeep: false };
        });
        return {
            key: i.key, block: i.block, locked: true,
            before: { startAt: i.bs, endAt: i.be, removed: wasRemoved },
            after: { startAt: i.bs, endAt: i.be, removed: wasRemoved },
            timeChanged: false, change: null, reason: undefined, tasks, windowMinutes: 0, overMinutes: 0,
        };
    }

    /* The part of a split block that stays: it ends early and keeps its completed tasks. Its open tasks are
     * listed as moved out; the continuation block decides what happens to them */
    function planSplit(i) {
        let wasRemoved = removedBlockKeys.has(i.key);
        let tasks = i.block.tasks.map(task => {
            let wasVisible = !wasRemoved && !isRemovedTask(removedTaskKeys, i.block, task);
            let done = !!task.completedAt;
            return { task, key: blockTaskKey(i.key, task), taskKey: taskKey(task), minutes: estimate(i.block, task), points: blockTaskPoints(i.block, task),
                wasVisible, kept: done, byUser: false, change: done ? (wasVisible ? 'done' : 'added') : 'movedOut',
                canKeep: false };
        });
        return {
            key: i.key, block: i.block, locked: true, splitInto: `continue-${i.key}`,
            before: { startAt: i.bs, endAt: i.be, removed: wasRemoved },
            after: { startAt: i.bs, endAt: i.ne, removed: false },
            timeChanged: i.ne != i.be, change: 'ended', reason: undefined, tasks, windowMinutes: 0, overMinutes: 0,
        };
    }

    function planBlock(i, time) {
        let isContinuation = i.state == 'continuation';
        // A continuation didn't exist before; its tasks' visibility comes from the block it splits
        let wasRemoved = !isContinuation && removedBlockKeys.has(i.key);
        let sourceRemoved = isContinuation && removedBlockKeys.has(i.splitFrom);
        let removed = time.removed;
        let reason = time.reason;
        let around = (!removed && time.around.length) ? listText(time.around) : '';
        if (!removed && i.state == 'unlogged' && (time.ns != i.bs || time.ne != i.be)) {
            reason = 'Nothing logged yet, so the whole block moves to after now, fit to its tasks'
                + (around ? `, after ${around}` : '');
        } else if (around && time.ns != i.bs) {
            reason = `Moved to after ${around}, which is already on the calendar`;
        }

        // A continuation's tasks were hidden (or not) in the block it splits
        let source = isContinuation ? (items.find(o => o.key == i.splitFrom) || i).block : i.block;
        let tasks = i.block.tasks.map(task => {
            let key = blockTaskKey(i.key, task);
            let entry = entries.find(x => x.i === i && x.task === task);
            let isKept = !!task.completedAt || (!!entry && selected.has(entry));
            let wasVisible = !wasRemoved && !sourceRemoved && !isRemovedTask(removedTaskKeys, source, task);
            let change = null;
            if (isKept && wasVisible) change = isContinuation ? 'moved' : (task.completedAt ? 'done' : 'kept');
            else if (isKept) change = 'added';
            else if (wasVisible) change = 'removed';
            let minutes = estimate(i.block, task);
            return { task, key, taskKey: taskKey(task), minutes, points: blockTaskPoints(i.block, task), wasVisible, kept: isKept,
                byUser: kept.has(key) && !task.completedAt, change, canKeep: !task.completedAt,
                reason: isKept ? undefined : (removed ? `Block removed: ${reason.toLowerCase()}` 
                    : `Needs ${minutes}m; higher-priority tasks fill the time`) };
        });

        let timeChanged = !removed && !isContinuation && (time.ns != i.bs || time.ne != i.be);
        let change = null;
        if (isContinuation) change = removed ? null : 'continued';
        else if (removed && !wasRemoved) change = 'removed';
        else if (!removed && wasRemoved) change = 'restored';
        else if (timeChanged) change = (time.ns != i.bs) ? 'moved' : 'shortened';

        return {
            key: i.key,
            block: i.block,
            locked: false,
            splitFrom: i.splitFrom,
            before: { startAt: i.bs, endAt: i.be, removed: wasRemoved || isContinuation },
            after: { startAt: removed ? i.bs : time.ns, endAt: removed ? i.be : time.ne, removed },
            timeChanged,
            change,
            reason,
            tasks,
            windowMinutes: time.window,
            overMinutes: time.over,
        };
    }
}

/* The busy times inside the plan's window, cut to it, with ones that overlap or touch merged:
 * [{ keys, texts, startAt, endAt }] by start */
function mergeBusy(busy, s, e) {
    let merged = [];
    [...busy]
        .map(b => ({ key: b.key, text: b.text, startAt: Math.max(+b.startAt, s), endAt: Math.min(+b.endAt, e) }))
        .filter(b => b.endAt > b.startAt)
        .sort((a, b) => a.startAt - b.startAt)
        .forEach(b => {
            let last = merged[merged.length - 1];
            if (last && b.startAt <= last.endAt) {
                last.endAt = Math.max(last.endAt, b.endAt);
                last.keys.push(b.key);
                if (b.text) last.texts.push(b.text);
            } else {
                merged.push({ keys: [b.key], texts: b.text ? [b.text] : [], startAt: b.startAt, endAt: b.endAt });
            }
        });
    return merged;
}

/* "Tandu drill", "Tandu drill and Lunch", "Tandu drill, Lunch and 2 more" */
function listText(texts) {
    let unique = [...new Set(texts)];
    if (unique.length == 0) return 'other events';
    if (unique.length == 1) return unique[0];
    if (unique.length == 2) return `${unique[0]} and ${unique[1]}`;
    return `${unique[0]}, ${unique[1]} and ${unique.length - 2} more`;
}

function summarize(blocks, s, e, busyTimes = []) {
    // A split block's open tasks count before in the split block, and after in its continuation
    let inPlan = (t, side) => side == 'before' ? t.wasVisible : t.kept;
    let totals = side => {
        let visible = blocks.filter(b => !b[side].removed);
        let tasks = visible.flatMap(b => b.tasks.filter(t => inPlan(t, side)));
        let open = tasks.filter(t => !t.task.completedAt);
        return {
            tasks: tasks.length,
            points: tasks.reduce((total, t) => total + (t.points || 0), 0),
            minutes: open.reduce((total, t) => total + t.minutes, 0),
            endsAt: visible.length ? Math.max(...visible.map(b => b[side].endAt)) : undefined,
        };
    };

    // Open work still to place: tasks in blocks that can change (a split block's open tasks are in its continuation)
    let open = blocks.filter(b => !b.locked).flatMap(b => b.tasks).filter(t => !t.task.completedAt);
    let after = totals('after');
    let capacity = {
        // The window's time, less what's already on the calendar
        available: Math.max(e - s - busyTimes.reduce((total, b) => total + (b.endAt - b.startAt), 0), 0) / MINUTE,
        needed: open.reduce((total, t) => total + t.minutes, 0),
        // Kept open work in the blocks this plan places (not ones that are over or start after the end time)
        planned: blocks.filter(b => !b.locked && !b.after.removed).flatMap(b => b.tasks)
            .filter(t => t.kept && !t.task.completedAt).reduce((total, t) => total + t.minutes, 0),
        over: blocks.reduce((total, b) => total + b.overMinutes, 0),
    };

    let counts = {
        movedBlocks: blocks.filter(b => b.change == 'moved' || b.change == 'shortened').length,
        splitBlocks: blocks.filter(b => b.change == 'ended').length,
        removedBlocks: blocks.filter(b => b.change == 'removed').length,
        restoredBlocks: blocks.filter(b => b.change == 'restored').length,
        removedTasks: blocks.flatMap(b => b.tasks).filter(t => t.change == 'removed').length,
        addedTasks: blocks.flatMap(b => b.tasks).filter(t => t.change == 'added').length,
    };

    return { totals: { before: totals('before'), after }, capacity, counts };
}
