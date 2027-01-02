# Help — Meeting boards
prefix: board

The callouts of a meeting's board, the setup of a meeting, and the
health check popup. The format, the writing standard and `{label}` are
as in priorities.md; the pieces written once are in shared.md. A line
that begins ">" is a note, not words.

A change to a screen updates its callouts in the same commit. Run
`npm run help` (from app/) after editing this file.

## board.meeting — A meeting's board
covers: screens/board.ts controls/MeetingScheduler/editor.ts controls/BoardGrid/editor.ts

> An initiative's board is imp.board (improvement.md). The two share the
> toolbar: a name here on a shared button does nothing there.

### board.meeting.when — The meeting on show
This is the day and time of the meeting whose cards you see, with your own time where the site's clock differs. A lock beside it marks a closed meeting.

### board.meeting.health — The health check
The health check scores how well the meeting works. A number on the button is the latest score, out of 5.

### board.meeting.live — {label}
Press this to switch between live cards and their stored pictures. A closed meeting always shows its stored pictures.

### board.meeting.pane — {label}
Press this to open or close the side pane. The pane holds the meeting's details and its list of meetings.

### board.meeting.more — The board's ⋮
This menu copies a link to the meeting and adds an ad-hoc meeting. The owner and the site's admins also find Edit meeting here.

### board.meeting.category — The category
The colour and the name show what kind of meeting this is.

### use shared.board.card

> The side pane.

### board.meeting.about — Owner and place
This line names the owner and the part of the organisation the meeting belongs to. About opens its purpose and its people.

### board.meeting.people — Who attends
These people attend the meeting. A badge shows a person's place on the shift roster.

### board.meeting.adhoc — An ad-hoc meeting
Use this for one extra meeting outside the usual cadence. Choose its day and time first.

### board.meeting.shifts — Whose shifts
The list can show your own shift's meetings or those of every shift. Press the link to switch.

### board.meeting.row — A meeting
Each row is one meeting, the latest at the top. Press a row to put that meeting on the board.

### board.meeting.row.crew — Who is on shift
at: top
This badge is the place on the roster that works this shift.

### board.meeting.row.topic — Its topic
at: bottom
This is the topic the rotation gives this meeting.

### board.meeting.row.status — Its status
at: bottom
Recorded means someone has started the meeting, and Planned that it is still to come. Not started means its time has passed.

### board.meeting.row.lock — Locked
at: top
You can read a locked meeting but not change it. A meeting locks one day after its start.

### board.meeting.row.start — {label}
at: right
Press this to start the meeting. A daily or shift meeting can start up to 12 hours late, any other up to seven days.

### board.meeting.row.words — Its details
at: bottom
What you type here stays with this meeting, and moves with it. You can fill it in before the meeting starts.

### board.meeting.row.menu — The meeting's ⋮
at: right
This menu resets a meeting or moves it to another time. On a locked meeting it lets you change the cards again.

## board.setup — Setting up a meeting
covers: screens/wizard.ts controls/MeetingWizard/editor.ts

> One surface for every step: what is on the screen shows. The board
> designer inside the last step is not named here.

### board.setup.steps — The steps
Press a step to go to it. The later steps open once the meeting has a title.

### board.setup.leave — Leave the setup
This goes back to the board, or to Settings if you opened the setup there. The app keeps a new meeting only once you reach the Meeting board step.

> Basics.

### board.setup.title — {label}
This is the name people see on the board and in the cadence.

### board.setup.category — {label}
The category gives the meeting its colour on the calendar and on its board.

### board.setup.purpose — {label}
The purpose shows on the board, under About in the side pane.

### board.setup.owner — {label}
The owner can change this setup later, as an admin of the site can. Search for a person to choose one.

### board.setup.confidential — Confidential
A confidential meeting opens only for its owner and its participants. An admin who is neither cannot open its board.

> Organisation.

### board.setup.site — {label}
The site decides which teams and which shift rosters the other steps offer.

### board.setup.team — {label}
Choose a team to make this its own board. A daily or shiftly meeting then follows that team's shift roster.

### board.setup.process — {label}
This names the process the meeting looks after. The Cadence tab can show the meetings of one process.

### board.setup.also — {label}
The meeting also shows in the cadence of each place you add. A site admin there cannot change this setup.

> Cadence.

### board.setup.cadence — {label}
This sets how often the meeting runs. The fields below it change to suit.

### board.setup.roster — {label}
The roster says who is on shift for each meeting. The meeting list on the board shows it too.

### board.setup.covers — {label}
Each chip is one place on the roster, with the teams that hold it. A dashed chip has no team.

### board.setup.days — The days
Press each day the meeting runs on. Where a meeting has only one day, a new press replaces it.

### board.setup.first — {label}
The meeting repeats from this date. A monthly, quarterly or yearly meeting keeps its weekday and its week of the month.

### board.setup.checkins — {label}
A check-in is another session on the same day. It uses the same record and the same cards.

### board.setup.ahead — {label}
Type a number here so people can start a meeting before its day. With none, the planned meetings stop at today.

### board.setup.byday — {label}
A day can have a time and a topic of its own. An empty time takes the default time.

### board.setup.byweek — {label}
Each week of the month can have a time and a topic of its own. A day's own time comes before a week's.

> Participants.

### board.setup.teams — {label}
Tick this to bring in everyone in the teams on the roster. The list follows the teams as people join or leave.

### board.setup.people — {label}
These people attend the meeting. The board names them under About.

### board.setup.people.place — Their place
at: top
This is the place their team holds on the roster. They attend when that place is on shift.

### board.setup.people.always — Every occurrence
Tick this for a person who comes to every meeting, whatever their team's shifts.

### board.setup.add — {label}
Type a name to search the app and the directory. A person who is new to the app gets access when you add them.

### board.setup.byname — {label}
This adds a name alone, with no account behind it. That person cannot open a confidential meeting.

> Meeting records, Review and Meeting board.

### board.setup.columns — {label}
Each name becomes a box on every meeting's row, such as Topic or Chair. Press a name to change it; the words under it stay.

### board.setup.adjust — Adjusting one meeting
With this on, an open meeting's ⋮ offers Adjust board layout. It changes the cards of that meeting alone.

### board.setup.review — Your choices
Read your choices through here. A field you left empty has no line.

### board.setup.cards — The meeting's cards
This step saves a new meeting, then opens its board to design. A new board starts with an Agenda and an Actions card.

### board.setup.done — {label}
Press this to save the setup. You go back to the board, or to Settings if you came from there.

## board.health — A health check
covers: health/checkDialog.ts

> One popup, opened from a meeting's board, an initiative's board,
> Priorities, Documents and Settings: the words fit all of them.

### board.health.date — The day
This is the day of the check. You can choose an earlier day but not a later one.

### board.health.trend — {label}
These are the latest checks, each with its score. Press one to read its answers.

### board.health.card — A part
Each card is one part of the check, with its own score. Tick one answer for each question.

### board.health.card.na — {label}
at: top
Tick this where a question does not apply. The score then leaves the question out.

### board.health.actions — {label}
These are the actions that came out of this check.

### board.health.score — The score
This is the score of the whole check, out of 5. A question with no answer adds nothing to it.

### board.health.reset — {label}
Press this to clear every answer. The comments and the actions stay.

### board.health.void — {label}
An admin can void a check and give a reason. The check stays on record but leaves the trend.

### board.health.submit — {label}
Press this once every question has an answer. You can still change the check for seven days.
