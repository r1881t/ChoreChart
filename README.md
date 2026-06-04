# Household Chore Dashboard

This is the first vibe-coded slice of a chore chart app: a browser dashboard with
daily chores, a weekly preview, chore weights, daily availability, green
checkmarks, and completion tracking.

## Run it

Open `index.html` in a browser. No install step is required.

## What this slice proves

- Chores have a frequency, weight, last completed date, and completion history.
- Routine chores reset cleanly instead of becoming an overdue pile.
- Maintenance chores carry forward as one increasingly urgent item.
- The daily planner picks due chores without exceeding that day's capacity when possible.
- The weekly preview simulates the next seven days so future chores do not all pile up at once.
- Completed chores stay on the daily board and fill their checkmark green.
- Demo data is saved in `localStorage`, so edits survive a refresh.

## Good next sprint

Move this into a React Native + Expo project while keeping the scheduling logic as
a testable module. After that, we can add SQLite or Supabase for persistence and
household/user support.
