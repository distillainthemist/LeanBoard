# Help — Settings
prefix: set

The callouts of nine Settings tabs. The tabs that only super admins see
have none (Ben, 2026-12-30). The health check popup is board.health, in
boards.md. The format, the writing standard and `{label}` are as in
priorities.md. A line that begins ">" is a note, not words.

A change to a screen updates its callouts in the same commit. Run
`npm run help` (from app/) after editing this file.

## set.profile — My profile
covers: screens/settings.ts

### set.profile.viewas — View as
A super admin can see the app here as a site admin or a user sees it. Their own role does not change.

### set.profile.role — Your role
Your role sets what you can do in the app. A super admin sets it on the Users tab.

### set.profile.site — {label}
Your site sets the tabs you see on Home and the colour of the app. Home opens when you save a new site.

### set.profile.team — {label}
This lists the teams of the area you chose. Your team decides which shift meetings are yours.

## set.rituals — Rituals
covers: screens/settings.ts

### set.rituals.archived — {label}
Turn this on to list the archived rituals too.

### set.rituals.card — A ritual
Each card is one ritual, with its site, its timing and its owner. The colour shows its category.

### set.rituals.card.copy — {label}
at: bottom
Press this to copy a link to the ritual. It opens that day's meeting, or the closest one that was started.

### set.rituals.card.replicate — {label}
at: bottom
Press this to start a new ritual from this one. You name the copy, and it opens for you to change.

### set.rituals.card.archive — {label}
at: bottom
Archive takes the ritual out of every list and keeps its record. Restore brings it back.

## set.request — Request admin
covers: screens/settings.ts

### set.request.admins — Who to ask
These people can give you a role. Press an address to write to that person.

## set.users — Users
covers: screens/settings.ts

> This tab has no save bar: every change on a row is written at once.

### set.users.add — {label}
Press this to look in the company directory for the name you typed. You choose where the person sits as you add them.

### set.users.import — {label}
Press this to add many people at once, from the site owner's reporting lines. You check the list before the app adds anyone.

### set.users.row — A person
Each row is one person. A change on a row saves at once.

### set.users.row.directory — The directory line
at: left
This is the person's job title in the company directory. It warns when that account no longer works.

### set.users.row.place — Where they sit
at: top
These boxes place the person in the organisation. A new site clears the department, the area and the team.

### set.users.row.role — Their role
at: top
The role sets what the person can do. “What the roles mean”, under the list, explains each one.

### set.users.row.access — Access
at: bottom
Revoke takes the person off meeting rosters and people lists. The row stays here, so you can restore them.

### set.users.row.docs — Document roles
at: right
Owner/approver lets others name this person as a document's owner or approver. A controller always has both.

## set.org — Organisation
covers: screens/settingsOrg.ts screens/orgPlaces.ts screens/orgTeams.ts

> An organisation is its id and its name is a copy (architecture §3.9a):
> that is why the setup comes first, and why a rename loses nothing.

### set.org.setup — Organisation ids
An id keeps an organisation's records with it when its name changes. A super admin gives every organisation one here, once.

### set.org.handle — The handle
Drag this to change the order. A site also moves to another company this way.

### set.org.rename — The pencil
Press this to give a new name. Everything the app holds there follows the new name.

### set.org.owner — An owner
The owner answers for this part of the organisation. A team can have more than one.

### set.org.tabs — Hub tabs
These are the Home tabs that this site's people see. Press one to show it or hide it.

### set.org.cascade — Cascade customisation
This is the lowest level that can reword a priority from above. Levels under it take the priority as written.

### set.org.remove — The ×
Press this to remove a department, an area or a team. The app asks whether to move what it holds or to archive it.

### set.org.team — A team
A team belongs to an area. Its row shows the roster it follows, which you set in Site cadence.

### set.org.stamps — Organisation stamps
Each open action carries a stamp of its organisations, which Home filters by. Press the button when this line counts actions without one.

### set.org.unknown — Unknown organisations
A record can name an organisation that the app does not know. This check finds those records.

### set.org.lost — An unknown name
“It’s now…” links these records to the organisation you choose. The other button keeps the old name as an archived organisation.

### set.org.archived — Archived
Open this to see what someone archived. Press Restore to bring one back.

## set.process — Process
covers: processes/settingsTab.ts

> This tab has no save bar: every change is written at once.

### set.process.starter — Starting a hierarchy
Start empty and add areas yourself, or clone a central type. A clone arrives with its links to the central hierarchy already made.

### set.process.restore — {label}
Every area and process comes back, and so do their tags in SharePoint. Any that were archived one at a time before come back too.

### set.process.area — An area
Press the arrow to see its processes, and their sub-processes. A change here saves at once.

### set.process.link — The central link
This names the central process that this one compares as across sites. “Inherited” means the link comes from the level above.

### set.process.remove — The ×
Press this to archive a process and everything under it. Records that name it keep it.

### set.process.terms — The document tags
Documents pick their processes from a list in SharePoint. This line says whether that list took your change.

## set.cadence — Site cadence
covers: screens/settings.ts screens/rosterGrid.ts

### set.cadence.preview — {label}
Press this to see who works on each of the next 28 days. It uses the boxes as they stand, before you save.

### set.cadence.pattern — {label}
D is a day shift, N is a night shift and O is off. So 2D-2N-4O is two days, two nights and four days off.

### set.cadence.places — {label}
A place is a position in the rotation, such as A or B. Each one starts the pattern at a different point.

### set.cadence.grid — Teams on places
Each row is an area and each column is a place. A team in a cell follows this roster from that place.

### set.cadence.noroster — No roster
These teams follow no pattern. That is normal for a team that works Monday to Friday.

### set.cadence.own — Rosters of their own
These meetings do not follow a pattern of this site, so a change here does not reach them. Press one to choose its roster.

### set.cadence.protected — Protected times
The Cadence calendar on Home shades these hours for the site's people. It does not stop anyone from planning a meeting then.

## set.health — Health checks
covers: health/settingsTab.ts

### set.health.on — {label}
Turn this on to show the Health check button to this site's people. While it is off, nobody can run the check.

### set.health.criterion — A criterion
A criterion is one topic of the check, with its questions. It gets a score of its own, beside the score of the whole check.

### set.health.kind — How they answer
This sets the answers to a question: yes or no, all, some or no, or a list that you write.

### set.health.weight — Weights
A weight is what an answer scores. The answer with the highest weight gives the question its full score.

### set.health.recent — Recent checks
Each line is one check, with its status, its score and the person who did it.

## set.docui — Document interfaces
covers: docs/fieldUi/builderTab.ts docs/fieldUi/builderUi.ts

> One tab, two views: the list of interfaces, then the builder of one.
> The "Saved views" section under the list is docs/sharedViewsSection.ts
> and has no callouts here.

### set.docui.row — A field interface
A field interface is a page of large tiles that leads a person to a document. People open it from a link or a QR code.

### set.docui.fresh — Its last check
This shows when someone last checked the interface against the documents. It also says when the interface has changed since.

### set.docui.check — {label}
Press this to test the interface against the approved documents. The result lists empty tiles and documents that no tile reaches.

### set.docui.link — {label}
Press this for a link to copy and a QR code to print. Both can open the interface part way through its steps.

### set.docui.prefilter — Pre-filters
A pre-filter limits the whole interface, for example to one site. The interface only ever shows approved documents.

### set.docui.step — A step
Each step is one page of tiles. After the last step, the person sees the list of documents.

### set.docui.level — {label}
Terms sit inside other terms, as an area sits in a department. The level sets which of them become the tiles.

### set.docui.short — Short name
The tile shows this name instead of the full one.

### set.docui.others — All and Other
“All” goes on without choosing a tile. “Other” finds the documents that none of these tiles cover.

### set.docui.preview — The preview
This is the real page, with your changes in it. Press its tiles to try them.
