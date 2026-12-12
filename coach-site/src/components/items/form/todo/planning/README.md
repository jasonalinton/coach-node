---
title: Todo Form · Planning tab
kind: feature
status: in-progress

matrix:
  layout: done
  navigation: n/a
  settings: done
  authorization: none
  logging: none
  database: done
  storage: n/a

wip:
  - title: Add iterations to schedules + Planning tab rework
    type: plan
    stage: needs-testing
    ref: https://github.com/jasonalinton/coach-node/issues/77
    updated: 2026-12-12
    resume: Both sides compile but haven't been run against the API. Restart the API debug session, then test adding (one day, through a date, past days, outside the range, new and existing events, Undo) on a todo's Planning tab.
---

# Todo Form · Planning tab

## Overview

**Purpose:** See and manage when a todo happens: which days it's planned on, which **schedules** (its repeats and time pairs) planned them, and how each iteration went.

**What it does:**
- **Planned days:** a three-month heat map, shaded by the points planned each day (not the number of iterations). A **Today** button returns to last month / this month / next month.
- **Schedules:** every repeat and time pair of the todo, as cards with their iteration count and a done / attempted / missed / upcoming breakdown. Hover a card to highlight its days and rows; click it to filter the table to it.
- **Add iterations to a schedule** (+ Iteration on a card): one day, or every unplanned repeat day through a date, optionally with an event. Days outside the schedule's range are allowed but warned and flagged. Days that have passed are added as completed.
- **Iterations table:** this todo's iterations, newest first, with inline editing, bulk edit, reschedule and delete. Hovering or opening a row highlights its days and its schedule card.

**Pain points it solves:**
- Adding a missed or future iteration for a repeat used to mean going through the planner day by day.
- Iterations that fall outside their repeat's or time pair's dates were invisible; now they're flagged.
- Counts used to cover only the months on screen; now they cover every iteration of the todo.

**Components:**
| File | Role |
|---|---|
| `TodoPlanning.vue` | The tab: heat map, schedule cards, iterations table, toast with Undo |
| `PlanningMonth.vue` | One heat-map month |
| `PlanningScheduleCard.vue` | A repeat or time-pair card, with the + Iteration button |
| `AddIterationPopover.vue` | Adding iterations (and events) to a schedule |
| `TableSettingsPopover.vue` | The table's months / max iterations settings |
| `IterationEditSheet.vue` | Edit sheet on phones (one or many iterations) |
| `planningUtility.js` | Status, formatting, schedule range and repeat-day helpers |

## Timeline

### 2026-12-12 · AI session
**Overview:** API tidy-up and naming.
**Achieved:** Endpoints moved to the Todo flow (`AddIterationsToSchedule`, `GetTodoIterations`). New events are created in the same request, in one transaction. "Source" renamed to "schedule" in code and mockups. All of the todo's iterations are loaded into the store.
**Links:** [#77](https://github.com/jasonalinton/coach-node/issues/77)

### 2026-12-11 · AI session
**Overview:** Mocked up and built adding iterations to repeats and time pairs, then reworked the tab.
**Achieved:** + Iteration popover (one day / through a date, range warnings, events, Undo), past days added as completed, scrolling schedules column, table limits and settings, row ↔ heat map / card highlighting.
**Links:** [Figma mockup](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=4289-5494) · [#77](https://github.com/jasonalinton/coach-node/issues/77)

### 2026-11-28 · Commit
**Overview:** Blurb components (`44b9367`).

### 2026-11-26 · Commit
**Overview:** First version of the Planning tab (`09bdcc9`).

## Implementation

### Work Items

- [ ] [#77 Update the todo form's planning tab](https://github.com/jasonalinton/coach-node/issues/77) <Status s="in-progress" />

### Branches & Stash

<WipList />

## Brainstorm

- <Status s="idea" /> **Plan lanes** (the rethink mockup): every schedule as a lane on one shared day timeline. A repeat lane shows rings for unplanned days; click a ring to plan it, or drag across rings to plan a run. A time pair is a bar over its window. [Open in Figma](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=4292-7361)

### Open Questions

- [ ] Should the table settings sync across devices? They're in `localStorage` (per browser) because the API has no per-user settings table.
- [ ] Should hovering a table row also fade the other schedules' days and rows, like hovering a card does?
- [ ] Should "Through a date" support repeats that aren't on set days (monthly, or weekly without chosen days)? It's disabled for them now.

## Requirements

::: in-progress Built, not yet tested end to end
:::

- [x] Every schedule is listed, whatever months the heat map shows
- [x] The schedules column is as tall as the months and scrolls
- [x] Card counts and breakdowns cover every iteration of the schedule, loaded on screen or not
- [x] + Iteration on each card (on hover; always on touch screens)
- [x] Add one day, or every unplanned repeat day through a date (repeats on set days)
- [x] Next three unplanned repeat days as shortcuts; Today button in the calendar
- [x] Calendar shows planned (dot), unplanned repeat day (dashed ring), selected (filled), and the schedule's range (amber bar, shaded outside)
- [x] Days outside the schedule's range can be added, with a warning; repeats offer to extend their start/end instead
- [x] Iterations outside their schedule's range are flagged in the table and counted on the card
- [x] Days that have passed are added as completed (and fulfil repeat mappings like completing does)
- [x] Optional event: none, new (title, start/end, all day) or an existing event that day
- [x] The Event section defaults to New when the schedule's `isEventVisible` is on
- [x] A new event ends after the todo's time estimate, or 1 hour without one
- [x] Undo removes the new iterations and the events it created
- [x] The table shows upcoming iterations plus the last N months or N iterations, whichever is fewer; "Show more" reveals older ones
- [x] Hovering or opening a row highlights its days and schedule card; opening it scrolls to the card and moves the heat map to its date

## UX Design

### Reference

- Figma: [Planner → Todo page](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=1219-2147)
  - [Planning tab (original)](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=2871-1087) · [tablet & mobile](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=2886-3178) · [components](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=2870-1015)
  - [Add iterations, app style](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=4289-5494) · [its components](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=4288-5423)
  - [Add iterations, rethink (plan lanes)](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=4292-7361) · [its components](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=4290-7361)

### High-Fidelity

#### Add iterations, app style (built)

::: in-progress Built, not yet tested end to end
[Open in Figma](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=4289-5494)
:::

**A · Hover a card:** "+ Iteration" appears, and the repeat's end shows on the heat map ([Figma](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=4289-5498))

![A · Hover a card](./figma-a-hover-card.png)

**B · One day** ([Figma](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=4289-6171))

![B · One day](./figma-b-one-day.png)

**B2 · Day after the repeat ends:** warned, "Add anyway" ([Figma](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=4305-7507))

![B2 · Day outside the range](./figma-b2-outside-range.png)

**B3 · One day + new event** ([Figma](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=4308-8391))

![B3 · New event](./figma-b3-new-event.png)

**B4 · One day + existing event** ([Figma](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=4308-9251))

![B4 · Existing event](./figma-b4-existing-event.png)

**C · Through a date** ([Figma](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=4289-7017))

![C · Through a date](./figma-c-through-a-date.png)

**C2 · Through a date + an event on each day:** no time estimate, so 1 hour ([Figma](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=4308-10120))

![C2 · Through a date with events](./figma-c2-through-a-date-events.png)

**D · Time pair:** day outside its range; event on by default ([Figma](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=4289-7853))

![D · Time pair](./figma-d-time-pair.png)

**E · After adding:** new rows highlighted, Undo, outside-range iteration flagged ([Figma](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=4289-8683))

![E · After adding](./figma-e-after-adding.png)

**F · Table settings** ([Figma](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=4307-8033))

![F · Table settings](./figma-f-table-settings.png)

Differences between the mockup and the build:
- The mockup's table footer says "Load 100 more"; the build says "Show N more", since every iteration is already loaded.
- The mockup's event note says "Adds a Task event"; the build creates events of the Todo type (the API's default) and says "Adds an event".
- The mockup flags an outside-range row as "⚠ After repeat ends"; the build also covers "Before repeat starts" and the time-pair equivalents.

#### Rethink: plan lanes (explored, not built)

::: idea Explored, not built
[Open in Figma](https://www.figma.com/design/ZIcjKF0ivbNHfUlgmsZ1Bv/Planner?node-id=4292-7361)
:::

![Rethink: plan lanes](./figma-rethink-plan-lanes.png)

## Cross-Cutting

- **Todo Form:** the Planning tab sits next to Details and Blurbs. "Extend repeat" saves the repeat and passes it up (`saveRepeat`) so the form's own copy updates.
- **Item panel:** clicking a table row opens the iteration in the Todo item panel (`appStore.setSelectedTask`).
- **Events / Planner calendar:** iterations added with a new event show on the calendar; existing events are read from `eventStore`.
- **Repeat mappings:** completed iterations fulfil mappings on parent and child todos (Class / Package repeats), the same way `CompleteRepeatIteration` does.

## Data

### Database

| Database | Table | Columns | Notes |
|---|---|---|---|
| Coach | `Iteration` | `IdTodo`, `IdRepeat`, `IdTodoTimePair`, `IdTimeframe`, `StartAt`, `EndAt`, `Points`, `Text`, `AttemptedAt`, `CompletedAt` | No schema changes |
| Coach | `Event` | `IdType` (Todo), `Text`, `StartAt`, `EndAt`, `IsAllDay`, `IsVisible` | Created for "New" events |
| Coach | `Event_Iteration` | `IdEvent`, `IdIteration` | Maps an iteration to its event |

### API

#### `POST /api/Todo/GetTodoIterations`
- **How this feature uses it:** loads every dated iteration of the todo into the iteration store when the tab opens (or the todo changes).
- **Data manipulated:** none (read). Body: `{ idTodo }`. Returns the iterations, newest first.

#### `POST /api/Todo/AddIterationsToSchedule`
- **How this feature uses it:** the + Iteration popover's Add.
- **Data manipulated:** creates iterations for one repeat or time pair and, optionally, an event per iteration. All or nothing (one transaction).
- Body: `{ idTodo, idRepeat | idTimePair, text, points, iterations: [{ startAt, endAt, completedAt?, idEvent? | newEvent?: { text, startAt, endAt, isAllDay } }] }`. Returns the new iterations, with their `eventID`.

#### Also used
- `POST /api/Planner/GetAllIterationsInRange`: the heat map's months and the popover's calendar month.
- `POST /api/Planner/UpdateIteration`, `RescheduleIteration`, `DeleteIteration`: table edits, reschedule, delete and Undo.
- `POST /api/Todo/SaveTodoRepeat`: "Extend repeat".
- `POST /api/Event/DeleteEvent`: Undo of a new event.

### Storage Handling

- **Front-end stores / caching:** `iterationStore` holds the iterations (`getTodoIterations`, `addIterationsToSchedule`); counts and the table are computed from it. `eventStore` supplies the day's existing events. Hub updates (`SendUpdates`) keep both current.
- **Server caching:** none.

## Settings

| Setting | Description | Default |
|---|---|---|
| Go back (months) | How many months of past iterations the table shows | 12 |
| Show at most | How many past iterations the table shows; whichever limit is reached first wins | 100 |
| Always include upcoming iterations | Show every upcoming iteration on top of the limit | On |
| Show missed | Include missed iterations in the heat map's shading | On |

Table settings are stored in `localStorage` under `todo-planning-table`, and Show missed under `todo-planning-show-missed`. Both are shared by every todo, per browser.

## DevOps & Administration

### Tests

::: planned Not yet tested
No automated tests. Manual end-to-end testing against the API is still to do (see Branches & Stash).
:::
