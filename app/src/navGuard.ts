// Navigation guard — a single slot a screen can fill to veto (or defer)
// leaving it. The router consults it before tearing the screen down, so
// a screen with unsaved work can prompt Save / Discard / Cancel. Kept in
// its own module so the router and screens share it without an import
// cycle.

/** Returns true if it's OK to leave; false to stay put. May be async. */
export type LeaveGuard = () => Promise<boolean>;

let guard: LeaveGuard | null = null;

export function setLeaveGuard(fn: LeaveGuard | null): void {
  guard = fn;
}

export function getLeaveGuard(): LeaveGuard | null {
  return guard;
}

/** The address of the screen on show: what the router compares the next one
 *  with, and goes back to where leaving is refused. A screen that moves on
 *  by itself (`pushState` tells the router nothing) says so here, or its
 *  Back reads as no move at all and nobody is asked (2027-01-02). */
let shown = "#/";

export function hashShown(): string {
  return shown;
}

export function setHashShown(): void {
  shown = window.location.hash || "#/";
}
