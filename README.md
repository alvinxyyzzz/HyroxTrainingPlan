# HYROX LAB · Release 159

Public entry: https://alvinxyyzzz.github.io/HyroxTrainingPlan/#today

Release 159 introduces five task-oriented views: Today, Calendar, Running, Performance, and Training Log. Today presents actual or planned training, 7-day volume, recovery observations, race countdown and upcoming sessions. Calendar retains the fixed Wednesday Petra WOD and Thursday Petra interval, World Gym PPL and hybrid guidance, and distinct actual versus planned training. The searchable training log links date-level Garmin activity, manual journals and Petra records. Older links still resolve to canonical routes. The 12-week plan and race dates remain unchanged.

Data snapshot was independently read back on 2026-12-29, through 2026-12-28 for activity records, 2026-12-29 for recovery, and 2026-12-23 for Petra. 132 activity files, 54 running files, 259.8049 km dedicated running. No new raw health values, GPS routes, original board photos, credentials or private Drive links are published; the authorized Drive ingestion workflow remains in the private repository. The public app is a read-only snapshot consumer, not a direct Garmin API client. Optional local import is explicit, not transmitted and only adds dates after the public snapshot to prevent duplicate anonymized records.

Release files: index.html, interface.css, coach-core.js, coach-app.js, data/coach-season-science.json, data/verified-training-summary.json, and versioned cache manifest. Original source JSON and prior plan retained. Service worker network-first cache with explicit stale/offline signal. Browser tests in qa_browser.cjs. Unit tests in qa_core.cjs. Run a static server from repo root; browser test self-starts a server. No external services/third-party scripts needed.


Earlier release documentation remains available in Git history. The current root documentation deliberately excludes old private-source links, raw health detail, and superseded schedule descriptions.
