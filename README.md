# HYROX LAB · Release 157

Public entry: https://alvinxyyzzz.github.io/HyroxTrainingPlan/#week

Release 157 replaces the earlier single-file UI with a phone-first training cockpit, running analysis and performance screen. Coaching is separated from actual Garmin/Petra records; it does not use completion checkboxes. The new plan covers 2026-12-25–2027-03-13 and provides retrospective context for 2026-12-20–24, phase targets, day-level PPL and race-specific progression, recovery/deload gates, and sources. Official event schedule is provisional; the user's planned mixed doubles and men's open are March 12 and 13. Rehearsal is controlled, not a full-effort two-day race simulation.

Data snapshot was independently read back on 2026-12-25, through that date for activity records, 2026-12-24 for recovery, and 2026-12-23 for Petra. 125 activity files, 53 running files, 248.2793 km dedicated running. No new raw health values, GPS routes, original board photos, credentials or private Drive links are published; the legacy public JSON files and authorized Drive ingestion workflow remain unchanged. The public app is a read-only snapshot consumer, not a direct Garmin API client. Optional local import is explicit, not transmitted and only adds dates after the public snapshot to prevent duplicate anonymized records.

Release files: index.html, interface.css, coach-core.js, coach-app.js, data/coach-season-science.json, data/verified-training-summary.json, and versioned cache manifest. Original source JSON and prior plan retained. Service worker network-first cache with explicit stale/offline signal. Browser tests in qa_browser.cjs. Unit tests in qa_core.cjs. Run a static server from repo root; browser test self-starts a server. No external services/third-party scripts needed.


Earlier release documentation remains available in Git history. The current root documentation deliberately excludes old private-source links, raw health detail, and superseded schedule descriptions.
