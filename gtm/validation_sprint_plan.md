# RoleDrill — 14-Day Stage-1 Validation Sprint Plan (`2026-12-07` → `2026-12-21`)

**Venture:** `V-004` RoleDrill (`https://roledrill-web.vercel.app`)  
**Budget Cap:** **`$0.00`** (Tier-0 Vercel + Cloudflare Turnstile + Google AI Studio Free Tier + Deepgram `$200` Free Credit + Paddle MoR `5% + $0.50`)  
**Product Focus:** Behavioral Leadership & Executive Storytelling Bar-Raiser (`Amazon L5/L6 LP`, `Staff/EM Conflict`, `PM High-Stakes Tradeoff`) — explicitly excluding FAANG System Design (`HelloInterview`) and MBB Case (`CaseCoach`).

---

## 1. Non-Negotiable Stage-1 Pass / Kill Gate (`INV-09`)
Measured strictly on **external organic/referral traffic** (excluding studio tests flagged via `studioTest: true` or `x-roledrill-internal: 1`):
- **PASS requires ALL THREE within 14 days (by `2026-12-21`):**
  1. `>= 300` completed external spoken/transcript drills (`roledrill_drill_scored` / `/api/evaluate`)
  2. `>= 6` settled paid B2C `$39` 30-Day Sprint Passes (`>= $234` settled via Paddle MoR; `$199/mo` Coach Cohorts are additive bonus only, never a substitute for B2C demand)
  3. `< 20%` iOS Safari / in-app `WKWebView` `/api/transcribe` failure rate AND total unit inference/STT COGS `<= $1.50` per `$39` pass.
- **HARD KILL:** Miss `< 300` external drills OR `< 6` paid `$39` passes after publishing `10` short-form videos and pitching `18–25` career creators/coaches → archive immediately rather than adding features (`INV-09`).

---

## 2. Channel Coordination & Calendar (Zero Collision With CartSpec Dec 8–9)
- **Dec 7 (Day 1):** Ship hardened `roledrill-web.vercel.app` (`6/6` health flags live), render & publish **Short #1** (`Amazon L6 Ownership: 44/100 → 89/100`) on **ShipCraft Labs YouTube** (`@shipcraftlabs`), publish value-first behavioral telemetry breakdown draft ready for `r/ExperiencedDevs` / Indie Hackers.
- **Dec 8 (`13:35 IST` CartSpec Product Hunt Launch Window):** Hold `@shipcraftlabs` X & `ShipCraft Labs` LinkedIn strictly focused on CartSpec PH (`task-9925` / `task-9924`). Queue Creator/Coach email batch verification silently (Zero X/LinkedIn overlap).
- **Dec 9 (`20:30 IST` CartSpec Show HN Window):** Hold `@shipcraftlabs` technical social attention for Show HN (`task-10061`). Publish **Short #2** (`Staff Engineer Conflict Interruption Test`) on YouTube Shorts only.
- **Dec 10–14 (Days 4–8):** Publish **Short #3** (`PM Executive Stakes`) + cross-post native RoleDrill `9:16` MP4 roast clip on `@shipcraftlabs` X (`link in Reply #1`) & `ShipCraft Labs` LinkedIn (`link in First Comment`). Dispatch personalized 4–6 sentence creator `35%` affiliate & `$199/mo` coach cohort outreach via `devansh@vespori.com` (`<= 5/day`, strict `INV-02` public emails only).
- **Dec 15–21 (Days 9–14):** Double down strictly on whichever angle drives lowest CPA drills (L6 Ownership vs. Staff Disagreement vs. Coach Cohort) and run Day-14 Kill/Graduate Board Memo.
