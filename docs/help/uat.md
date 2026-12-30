# Help — UAT
prefix: uat

The callouts of the UAT tab, which only the people on an open test run
see. Settings → UAT, where a super admin sets up a run, has none. The
format, the writing standard and `{label}` are as in priorities.md.

A change to a screen updates its callouts in the same commit. Run
`npm run help` (from app/) after editing this file.

## uat.run — Your UAT run
covers: uat/uatTab.ts

### uat.run.progress — Your progress
The bar fills as you record results: passed, failed, blocked and skipped. It counts your own results only.

### uat.run.next — {label}
Press this to open the first case that has no result from you.

### uat.run.case — A test case
Each card is one case for you to test. Press its title to see the steps and what you should find.

### uat.run.case.fail — {label}
at: bottom
Press this when you do not get the expected result. A report opens, and the fail counts once you send it.

### uat.run.case.blocked — {label}
at: bottom
Press this when something stops you from testing the case. You say what it was.

### uat.run.case.undo — {label}
at: bottom
Press this to remove your result, so the case is open again. A report you sent stays.
