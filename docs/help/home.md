# Help — Home
prefix: home

The callouts of Home's own three tabs (My day, Cadence and Actions, with
the personal plan drawn inside Actions) and of the plan's contexts. The
format, the writing standard and `{label}` are as in priorities.md; the
pieces written once are in shared.md. A line that begins ">" is a note,
not words.

A change to a screen updates its callouts in the same commit. Run
`npm run help` (from app/) after editing this file.

## home.myday — My day
covers: controls/LeanHub/editor.ts screens/hub.ts

### home.myday.tabs — The tabs
Each tab is one part of the app. A site chooses which tabs its people see.

### home.myday.tabs.late — The red count
at: right
This counts your late actions.

### home.myday.tabs.waiting — The grey count
at: right
This counts the items that wait for you on that tab.

### home.myday.meeting — A meeting
Each row is a meeting you own or take part in today. A site on another clock shows its own time, with yours under it.

### home.myday.actions — {label}
These are your actions that are late, due today or due this week. An action on hold does not show here.

### use shared.actionrow

### home.myday.more — The rest
This counts your other open actions. Press the link at its end to go to them.

## home.cadence — Cadence
covers: controls/LeanHub/editor.ts

### home.cadence.scope — Person or Organisation
Choose whether the calendar shows one person's meetings or an organisation's. The boxes beside it say which one.

### home.cadence.person — Whose meetings
Type a name to see that person's meetings. Empty the box to see everyone's.

### home.cadence.view — The view
Choose a week, a day or Rituals. Rituals lists the rituals in place of the calendar.

### home.cadence.meeting — A meeting
at: top
Each block is one meeting, placed when it starts for you. Press it to open its board.

### home.cadence.protected — Protected time
at: left
A coloured band marks protected time. The site sets these bands in Settings.

> The Rituals view.

### home.cadence.ritual — A ritual
Each row is one ritual. Press its name to open its board.

### home.cadence.ritual.link — {label}
at: right
Press this to copy a link to the ritual. It opens that day's meeting, or the closest one that was started.

## home.actions — Actions
covers: controls/LeanHub/editor.ts plan/planView.ts plan/model.ts

### home.actions.scope — Person or Organisation
Choose whether the list shows one person's actions or an organisation's. The boxes beside it say which one.

### home.actions.person — Whose actions
Type a name to see that person's actions. Empty the box to come back to your own.

### home.actions.group — The grouping
Choose how the list groups the actions: by where they came from, or by who holds them.

### home.actions.group.plan — {label}
at: bottom
My plan sorts your own actions into lists such as Next and Waiting for. Nobody else sees your plan.

### home.actions.add — A new action
This adds a personal action for the person on screen. It needs some words and a due date.

### home.actions.endorse — Awaiting your endorsement
Other people finished these actions, and each one waits for your approval. Open one to endorse it or send it back.

### home.actions.filter — The filter
Choose which actions to show. Done shows finished parts of actions that are still open.

### use shared.actionrow

### home.actions.supporting — Supporting
Here the person helps with an action that others must complete.

### home.actions.raised — Raised here, assigned elsewhere
This organisation raised these actions, and people outside it hold them.

### home.actions.done — Finished parts
Finished parts of open actions sit behind this line. Press it to show them.

> My plan: five columns where they fit, one page of groups where they do
> not. Each list's callout sits on its heading in both.

### home.actions.plan.reviewed — {label}
Press this when you have been through every list. The line beside it asks for a review once a week.

### home.actions.plan.contexts — {label}
A context is a place or a tool you work with, such as At desk. Press this to change yours.

### home.actions.plan.inbox — Inbox
A new action arrives here by itself. Move each one to the list where it belongs.

### home.actions.plan.next — Next
These are the actions you plan to do next, under the context each one needs.

### home.actions.plan.waiting — Waiting for
Keep an action here while it waits for someone or something else.

### home.actions.plan.held — Held by others
These are actions you raised that other people hold. Press the line to read them.

### home.actions.plan.notbefore — Not before
An action here goes back to its list on the day you choose. One that is late or due today always stays on show.

### home.actions.plan.someday — Someday / Maybe
Keep an action here when you may do it one day, but not now.

### home.actions.plan.context — A context
at: left
Each box is one context. Drag a card onto it to plan the action there.

### home.actions.plan.card — A card
at: top
Each card is one action. Drag it to another list to move it.

### home.actions.plan.card.more — A card's ⋮
at: right
This menu moves the action to a list, gives it a context or puts it away until a day.

### home.actions.plan.place — Its place
at: left
This shows where the action sits in your plan. Press it to choose another place or a context.

## home.contexts — Your contexts
covers: plan/planView.ts

### home.contexts.row — A context
Each row is one context, and Next groups your actions by them. Type over a name to change it.

### home.contexts.row.remove — Remove
at: right
Press this to remove the context. Its actions stay in their list, with no context.

### home.contexts.add — A new context
Type a place or a tool you work with. You can have up to 12 contexts.
