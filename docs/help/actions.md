# Help — The action popup
prefix: act

The callouts of the popup that raises or edits an action, wherever it
opens from; of a card's list of its actions; and of the message popup.
The format, the writing standard and `{label}` are as in priorities.md;
the pieces written once are in shared.md. A line that begins ">" is a
note, not words.

A change to a popup updates its callouts in the same commit. Run
`npm run help` (from app/) after editing this file.

## act.edit — An action
covers: shared/ui/actionUi.ts actions/quickAdd.ts

> The title row. A field's words read right on a new action and on a
> saved one.

### act.edit.problem — Its problem
This is the number of the problem the action belongs to. Press it to open the problem.

### act.edit.flag — {label}
Turn this on when the action needs support. Lists then show a flag on it, and the board above sees it too.

### act.edit.more — The ⋮ menu
This menu sends a message about the action, or cancels it. A cancelled action leaves the open lists.

> The left side: the action itself.

### act.edit.issue — {label}
The issue is the reason for the action. A new action does not need one.

### use shared.actionform

### act.edit.confidential — {label}
This hides the action from all but its people, the leaders of those assigned and super admins. A flag for support adds the owner of the board above, and endorsement adds the initiative's owner and sponsor.

### act.edit.pdca — {label}
The state shows how far the action has got. Closed completes it, and an action On hold never counts as late.

### act.edit.endorse — Awaiting endorsement
The work is complete and waits for approval. An endorser closes the action, or sends it back with a reason.

> The right side, which folds away.

### act.edit.side — Folding this side
Press the arrow to fold these fields away or bring them back. The app remembers your choice in this browser.

### act.edit.linked — {label}
This names the ritual, initiative or priority the action belongs to. With no link, it is a personal action.

### act.edit.card — {label}
This shows where the action sits. Choose another from the list to move it there.

### act.edit.comments — Comments
at: top
A comment saves when you save the action. You can change or delete your own for 24 hours.

### act.edit.comments.tell — {label}
at: left
Turn this on to send the comment by Teams when you save. It goes to the people assigned and whoever raised the action.

### act.edit.moves — Its due date moves
This counts how often the due date has moved. Press it to read each move and its reason.

### act.edit.attach — Attachments and links
Files and links that belong to the action sit here. The app keeps each one as you add it, before you save.

> The foot.

### act.edit.another — {label}
Press this to raise the action and start a new one. The new one keeps the due date and the link.

### act.edit.save — {label}
This stays grey until the action has all it needs. Point at it to read what is missing.

## act.list — A card's actions
covers: shared/ui/actionUi.ts

### use shared.actionrow

### act.list.raise — {label}
Press this to raise another action here. This list comes back when you finish.

## act.message — A message
covers: actions/message.ts

> One popup for every message the app offers: about an action, and
> after a step on a priority, a problem or a message.

### act.message.to — {label}
These people get the message. Type a name to add anyone from the app or the company directory.

### act.message.text — {label}
The app writes a first version, and you can change it. A link goes with the message.

### act.message.send — Sending it
Nothing goes out until you press one of these two buttons. This popup then says whether the message went.
