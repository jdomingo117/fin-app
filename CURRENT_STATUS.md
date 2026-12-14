---
aliases:
  - Halcyon current status
  - Halcyon resume point
tags:
  - halcyon
  - projects/fin-app
  - finance
type: handoff
status: current
project: Halcyon
updated: 2026-12-14
related:
  - "[[README]]"
  - "[[INDEX]]"
  - "[[SYSTEM_INTEGRITY]]"
  - "[[TAXONOMY_AND_LEDGER_PLAN]]"
---

# Halcyon — Current status

## Resume here for Console v2 close-out

Phase 7 close-out verification is complete on `codex/console-v2-closeout` against implementation revision `5d49e75`, based on the PR #33 squash merge at `4745360`. Subsequent commits contain documentation and fictional capture records only. All six TypeScript checks, 942 unit and corpus tests, production build, 445 Console Playwright passes (31 expected skips), 239 five-width fictional captures, 598 isolated Budget release checks, 8 of 8 provider-disabled Golden Budget candidate checks and the guarded read-only real-data review on port 5300 passed. Nothing has been pushed, opened as a PR or merged; the branch is stopped locally for owner review. Classic remains selectable in Settings and its retirement requires separate owner approval. See the [verification record](docs/design/console-v2-phase-7-review.md) and [Classic retirement inventory](docs/design/console-v2-classic-retirement.md).

## Console default-switch history from 29 November 2026

Console is the default appearance on `main`. The owner approved the switch on
26 November 2026, and PR #12 merged it as `c2fd2a0`. A profile with no saved
appearance opens Console. Saved Classic and Console choices are kept, and
Classic stays selectable in Settings. Sign-in is drawn in the Console design
whatever appearance is saved; recovery and onboarding still use the Classic
screens. Tags `console-default-switch` and
`console-pre-default-switch` mark the rollback releases.

**Observation** runs from 26 November to 10 December 2026, including the
30 November month-end. The checklist and log are in
[Default-switch observation](docs/design/console-rollout.md#default-switch-observation).
Classic removal needs separate owner approval after the window.

**Console Phase 6** integrates the remaining prototype ideas. See the
[Phase 6 plan](docs/design/console-phase-6-plan.md).

- **Batch 6A is merged.** PR #14 merged it into `main` as `66ac87e` on 27
  November 2026, during observation with owner approval. The batch adds Budget category-limit cards, an Expenses top-category
  card, an optional goal for the Overview ring and Home key hints. It uses
  existing reads only. See the [6A review](docs/design/console-phase-6a-review.md).
  On 27 November 2026 the owner approved the ring's goal as a per-device
  Settings choice and chose Budget's own order for the Home cards. That order
  landed after the merge, in a follow-up PR from `main`
  (`codex/console-phase-6a-budget-order`). The merge is in the observation log.
- **Batch 6B is merged.** PR #16 merged it into `main` as `a9293a2` on 27
  November 2026, during observation with owner approval. Control Centre shows up to three notices from Budget checks, bills due
  in 14 days, Ledger review, transfers and goals at their target, with an
  all-caught-up state. Quick actions add Quiet alerts and Rest. No new write
  path. See the [6B review](docs/design/console-phase-6b-review.md). On 27
  November the owner chose to let error toasts through Quiet alerts and kept
  the notice order, with target reached as the only goal milestone. The merge
  is in the observation log. CI on the merged head was still running at the
  merge; the `main` push run on `a9293a2` covers it.
- **Focus fix and 6B record are merged.** On 28 November 2026, with owner
  approval, PR #19 merged as `38fe946` (closing a dialog no longer returns focus
  to a row in an exiting route layer, so the Overview editor focuses the edited
  row) and PR #17, the 6B merge record, merged as `35e8c83`.
- **Batch 6C is merged.** PR #18 merged it into `main` as `b8cc938` on 28
  November 2026, during observation with owner approval, from head `c774824`
  with CI (WebKit included) green. Home has Money, Plan and Import rows
  switched by a visible tab control; Goals and Bills are the first Plan hubs,
  sharing one planning and one recurrence read and editing only through
  `manage-planning` and `manage-recurring-series`. The owner's 28 November
  review fixes are in: hover no longer selects a tile (a click selects, a second
  click opens), arrows work before anything has focus, the previous tile peeks
  past the row edge as in the prototype, and `manage-planning` loads again
  (it had thrown on load since the initial import, so goal saves failed).
  See the [6C review](docs/design/console-phase-6c-review.md); Ingestion's
  owner review is still to come. The merge is in the observation log.
- **Entry loader and entry sound are merged.** PR #20 merged them into `main`
  as `6f2e249` on 29 November 2026. The Classic boot was replaced by the Console loader from the
  prototype. It plays once per tab after sign-in, over the real account load,
  and offers Continue after 8s. Sign-in, the loader and the start screen play
  Console sound through one shared engine, and sign-in has a speaker toggle.
- **Overview revamp is merged.** PR #21 merged it into `main` as `97397f6` on
  7 December 2026, with owner approval during observation. It rebuilds the Overview hub on the
  prototype v2 layout under the existing hero, which now shows net worth with
  this month, cash on hand and liabilities in its strip. It adds a
  scrubbable net-worth chart, an allocation ring by account group, spending
  for the month so far against the same days last month, and icon rows for
  activity and holdings. No migration and no new write path. Captures are in
  `docs/design/captures/console-overview-revamp/`. The merge is in the
  observation log.
- **Console v2.** The owner confirmed the [Console v2 plan](docs/design/console-v2-plan.md)
  on 7 December 2026 and accepted the shared foundation gate on 8 December.
  Budget Overview merged as `fbbc9d7` through PR #29, the Budget reliability fix merged as
  `c5ffa64` through PR #30, Phase 6B-2 (Budget workflows) squash-merged as `e6a0d4d` through
  PR #31, and Phase 6C (Ingestion and Transfers) passed all five CI checks at `7778c37` and
  squash-merged as `198adc3` through PR #32. Phase 6D (Settings, Control Centre, Home polish
  and application-wide balance redaction persistence) passed all five CI checks at `241d677`
  and squash-merged through PR #33 as `4745360`. Phase 7 starts from that revision on
  `codex/console-v2-closeout`. Follow the
  [Phase 7 checklist](docs/design/console-v2-plan.md#phase-7--close-out) for the remaining
  presentation, reliability and verification work. Classic retirement needs separate approval.
- **CI note.** WebKit has crashed during `page.goto` in three recent CI runs
  ("Page crashed" or "internal error"), on different tests. It's a browser
  failure, not an assertion, but it makes WebKit results noisy.

## Wave 1–3C audit handoff — 21 November 2026

The authorized Wave 1–3C audit implementation is complete on
`feat/wave-3c-4-retire-global-refresh`, based on Wave 3C.3 `b175f80`.
Local `main` was fast-forwarded from `28eb39e` to `b175f80`; nothing was pushed.

- Wave 1 removed dead dependencies/code and standardized the Supabase v2 runner.
- Wave 2 extracted transfer/projection presentation and bounded sync polling.
- Wave 3A/3B preserved provider edits, atomic anchors and session/request sequencing.
- Wave 3C.1/3C.2 added tenant-scoped SQL reporting and wired reporting surfaces.
- Wave 3C.3 paged row/review queues and loaded complete parents only when editing.
- Wave 3C.4 lazily scopes taxonomy, ingestion identifiers, complete planning and
  recurrence evidence; Projections uses movement history and on-demand monthly
  valuations. DataContext has **three logical boot reads**, profile plus complete
  narrow account/connection directories, down from the **17 actual reads** in
  `b175f80` (the audit brief called this 18). No global transaction/allocation,
  achievement, legacy Budget or specialist collection remains. Settings callsign
  refreshes profile only. Same-user tenant switches and invalidated page/evidence
  completions are guarded and covered by offline tests.

The new additive migration is
`20261121020000_recurrence_scoped_helpers.sql`:
`recurrence_scope_summary(uuid,date,uuid[],text,jsonb)` is STABLE SECURITY INVOKER,
checks tenant membership, uses explicit tenant predicates and the fixed search
path, revokes PUBLIC/anon/service_role execution and grants authenticated only.
BudgetContext, query-budget and private Budget service contracts are intact.
Live acceptance QA required a corrective commit: recurring save validation now
refines the completed discriminated union, and detected-bill acceptance retains
its audit event for guarded Undo and clears its pre-selection when undone.

Verification/deployment notes: run the full offline suite after each commit;
the required final browser/PostgREST qualification uses a fresh disposable v2
stack with `max_rows=1000`, >1,000 ordinary/annual observations, saved planning
and Budget fixtures, exact request counts and zero runtime errors. Its observed
results and teardown are reported in the task handback; temporary QA artifacts
are removed. **No personal database contact, migration, hosted deployment or
release approval is part of this work.** Before any later persistent-target
migration, follow SYSTEM_INTEGRITY.md, back up that exact target, and forward
apply the unapplied Wave 3C read-contract migrations in order. Budget's existing
observed screen-reader and hosted qualification notes remain separate.

## Historical decisions and verification

**Budget V1 is live in the local main app for the configured owner — 10 November 2026.** Open [Budget](http://127.0.0.1:5300/budget) with the existing main-app account. The owner reported that the independent beginner checks passed. The protected backup, 48 forward migrations, data parity and signed-in smoke check are recorded in [[BUDGET_M7_RELEASE_DECISION]]. Observed screen-reader testing and hosted qualification remain open.

**R09 history coverage implemented — 9 November 2026.** [[BUDGET_R09_HISTORY_COVERAGE]] records the owner-only date confirmation and removal flow, plus isolated proof that forecasts and assistance use attested ranges and return to their safe fallback when evidence is revoked. No personal or hosted migration. Observed accessibility, independent beginner comprehension, hosted performance and exact target preflight remain open.

**M7.8 decision recorded — 9 November 2026: No-Go for real-data release.** The owner expressed approval to release Budget V1. [[BUDGET_M7_RELEASE_DECISION]] reconciles that approval with the verified candidate and the requirements open at the decision: R09 history coverage entry point, M7.3 observed accessibility, M7.4 independent beginner comprehension, M7.5 hosted/cold/load, and a named private target with its own preflight. No target was migrated or enabled.

**M7.7 live categorization verified — 9 November 2026.** After the owner restored Gemini credits, [[BUDGET_M7_LIVE_CATEGORIZATION]] recorded **eight passing live-provider golden tests**. The suite verified real cold AI classification, a fresh uncached Ledger suggestion, and unchanged transaction and merchant-cache state after closing the preview. All four rerun targets were cleaned up and the temporary provider file was removed. This completes the M7.7 evidence used in the decision above.

**M7.7 local candidate verified — 29 October 2026.** [[BUDGET_M7_CANDIDATE_OPERATIONS]] records final patched-installation passes: 560 lifecycle, 391 forecast/assistance/candidate assertions, eight provider-disabled golden tests, 78 passing WCAG scans, 609 unit passes/14 existing skips, types/build and eight telemetry-summary assertions. Budget now has fixed-field privacy-safe request metrics and redacted audit/error diagnostics. Compatible development dependency updates (Vite 6.4.5 / Vitest 4.1.12 in the lock) clear 17 npm advisory entries; no runtime dependency version or financial SQL changed. All sixteen M7.7 test projects, including the two live attempts, are cleaned up. [[BUDGET_OPERATIONS_RUNBOOK]] supplies private-exposure/monitoring/recovery procedures. The owner subsequently authorized the live Gemini categorization test; [[BUDGET_M7_LIVE_CATEGORIZATION]] records two isolated attempts and a definitive generation HTTP402 / RESOURCE_EXHAUSTED response: prepayment credits are depleted. The October attempts did not verify live classification/fresh-review; the November rerun above resolves that finding. Human/hosted/M7.8 gates remain open; No-Go. No deployment or personal migration.

**Installation/preview resume note:** source package files contain the validated security updates; primary `app/node_modules` and preview parent PID 80255 remain unchanged to preserve `halcyon-budget-m2-c65dd04871874dcb` / schema96 / port57300. Stopping its Vite child triggers fixture cleanup. Use a fresh patched install for candidate work; the successful isolated install is retained at `/var/folders/9x/g5gs98n95kj0m53j3g8dcypw0000gn/T/halcyon-m77-patched-source-b_vxbgaq/app`. Synchronize the primary install only when retiring that preview deliberately. The live-provider variant has since passed in a fresh isolated installation. M7.8 has recorded the decision above. R09 has since been implemented and verified on a fresh isolated target; human and hosted qualification can continue separately.

**M7.6 isolated migration/recovery rehearsal complete — 29 October 2026.** [[BUDGET_M7_MIGRATION_RECOVERY]] records 164 passing final assertions: populated forward migration from 64 to 104 migrations, pre-/post-Budget auth/application backups restored into separate databases, exact 81/108-table content and sequence parity, original-user password sign-in, tenant RLS, signed-cent totals, recorded review/reserves/edited drafts and receipt preservation with writes disabled/re-enabled. The focused workspace suite passes 25 tests. All three rehearsal projects are cleaned up; private fictional backups remain ignored outside Docker, and preview96/personal data are unchanged. Next engineering: M7.7 final candidate cross-feature/security/operations review. M7.3/M7.4 human, M7.5 hosted/cold/load and M7.8 release gates remain open; No-Go.

**R06 local performance admission verified — 29 October 2026.** [[BUDGET_M7_R06_OPTIMIZATION]] records schema 104 and passing original 10k/100k/1m targets: at 1m, workspace SQL p95 744.926ms, five warm API samples maximum 835ms, assistance API maximum 2,635ms. The first same-generation checkpoint miss was 4,325.854ms SQL; warm p95 is not a first-load/hosted guarantee. Separate suites pass 187 capacity, 142 history and 537 backend assertions; unit 595/14 existing skips, types and script syntax pass. Money/API/UI semantics are preserved, all fourteen run projects are cleaned up, and preview96/personal data are unchanged. M7.5 hosted/cold/load qualification remains pending; next M7.6 isolated migration/restore preparation. Human and release gates remain open / No-Go.

**M7.5 local measurements complete with findings — 29 October 2026.** [[BUDGET_M7_CAPACITY]] records 10k/100k/1m mixed-ledger measurements and the corrected-schema five-/ten-year history proof. Migration 97 restores the history guard bypassed by R01; it is verified only on disposable targets. New finding R06 remains open: 100k workspace SQL misses 1s; 1m workspace times out at 8s and assistance slightly exceeds 3s. The benchmark correctly fails admission. Next is SQL profiling/optimization and the same benchmark rerun. Hosted checks remain pending by explicit owner instruction. Preview retained on schema 96; personal database untouched. Human/operational/release gates remain open / No-Go.

**Approved Overview copy refinement complete — 28 October 2026.** [[BUDGET_OVERVIEW_COPY_REFINEMENT]] records the positive pending-overage sentence, explicit everyday-spending forecast heading/period end, and threshold policy retained in details. Six width/theme browser accessibility checks, future/stale guards, full TypeScript and production build pass; zero Budget writes. Only two presentation components differ from the pass-three source baseline. Prior owner acceptance remains recorded; this follow-up has engineering verification. Human and operational release gates remain open / No-Go.

**Owner Overview comparison accepted — 28 October 2026.** The owner confirmed all three clarity questions: “All 3 questions are a yes. We can resume to the next steps”. The three production passes and owner presentation checkpoint are complete. [[BUDGET_M7_HUMAN_VALIDATION]] now provides the observed accessibility protocol and independent beginner walkthrough. A human beginner tester is no longer available; screen-reader observation is not yet arranged. The owner requested an AI beginner-perspective critique, which does not close either human gate. M7.3/M7.4 results remain pending; M7.5–M7.8 and release remain open / No-Go.

**Overview simplification pass 3 engineering verified — 28 October 2026.** [[BUDGET_OVERVIEW_PASS_3_VERIFICATION]] records 472 fresh lifecycle checks and 442 final assembled checks across 96 migrations, with 131 passing automated accessibility scans and all 70 candidate cases. 595 unit passes/14 skips, types and build pass. A phone funding notice now precedes the positive allowance, using the existing qualified value; backend/calculations remain unchanged. The restored real preview received owner acceptance on 28 October 2026. M7 human/operational/release gates remain open; No-Go.

**Overview simplification pass 2 complete — 28 October 2026.** [[BUDGET_OVERVIEW_PASS_2_ATTENTION_COMMITMENTS_GOALS]] records the canonical single-priority decision beside the hero, retained reminder controls, compact bill/goal disclosures and optional ordinary income detail with visible funding gaps. 595 unit passes/14 skips, types/build, 30 full-workspace WCAG cases and original task checks pass. A real fictional-account reminder acknowledgement/Undo restored its state and preserved financial facts. Next is pass three assembled verification and owner comparison.

**Overview simplification pass 1 complete — 28 October 2026.** [[BUDGET_OVERVIEW_PASS_1_SUMMARY_FORECAST]] records the real hero/forecast composition, amount-based headline, solid/hatched comparison and preserved evidence/staleness guards. 595 unit passes/14 skips, types/build and 30 production presentation WCAG cases plus seven boundary/guard cases pass; zero Budget writes. The owner authorized this first pass only and requested a handback before pass two. Next: attention/bills/goals simplification, then assembled verification; no second-pass work has started.

**Current next step — Overview simplification study, 28 October 2026.** The owner says the R01 checks pass but finds the assembled page text-heavy and directionally overwhelming. [[BUDGET_OVERVIEW_SIMPLIFICATION_STUDY]] contains the separately authorized hierarchy and desktop/phone mockups with five states. Review at `http://127.0.0.1:57300/budget-overview-study.html`; production `/budget` remains intact. Owner mockup feedback precedes implementation and resumed human walkthroughs. Earlier R01 engineering evidence remains valid within its recorded scope; release remains No-Go.

**R01 engineering complete — 28 October 2026.** [[BUDGET_R01_SPENDING_FORECAST]] records forward migration 96 and the owner-approved median of three monthly daily gross rates, date-aware fixed bills, separate pending warnings and conservative unavailable states. Verification: 79 final forecast checks, 243 combined forecast/affected-candidate checks with 78 passing WCAG scans plus eight final threshold-explanation scans, 472 lifecycle checks, 589 unit passes/14 existing skips, full/focused/browser types and production build. These are separate runs, not additive unique checks. All 17 BUI presentation bursts remain delivered; R01–R05 engineering findings are now corrected. Next is the R01 affected-flow owner checkpoint and M7.3 observed human accessibility/M7.4 independent beginner walkthroughs, followed by M7.5–M7.8 operational/release gates. Release remains **No-Go**. No personal migration, deployment or commit occurred.

**Current direction — Budget concept-to-production presentation, 27 October 2026.**
The owner finds the production Budget visually overwhelming and prefers the approved concept.
[[BUDGET_UI_IMPLEMENTATION_HANDOFF]] is the engineer handover: context, visual/data/interaction
specifications, selective shadcn guidance and 17 bounded implementation bursts.
**BUI-04 is complete, with owner visual sign-off on 26 October 2026,** in [[BUDGET_BUI_04_HEADER_HERO]]: compact saved-period
header, Overview/My plan/Look back navigation, canonical everyday/income hero and
retained detail/settings links. Dates and money lead; lifecycle controls follow the
healthy overview. **Owner header/hero visual review is accepted**: “All visual tests pass my visual tests
at this point.” No visual changes were requested. Captures remain under `docs/budget-ui/bui-04/`.
**121 focused and 472 full lifecycle isolated checks across 91 migrations** pass
(separate targets/totals), plus 22 axe scans, 31 captures, 559 unit passes/14 skips,
full/focused/browser types, syntax and build. Exact targets
`halcyon-budget-m2-9ea2f0641b754dfd` / `halcyon-budget-m2-b11dc1ac993a4a86` cleaned.
That UI phase made no financial command/schema change or personal migration.
**Next engineering: R01 forecast implementation.** BUI-11 is complete in [[BUDGET_BUI_11_OWNER_HANDBACK]]: on 27 October 2026 the owner explicitly replied “Accept the visual presentation”. The engineering handback removes two unused Look back placeholder CSS rules; all other 440 BUI-10 source hashes match. Fresh 586 unit passes/14 skips, full/focused/browser types and build pass. BUI-10 remains the live-test baseline, rather than being claimed as a new BUI-11 run. Presentation acceptance does not close R01 or M7 human/release gates. BUI-10 is complete in [[BUDGET_BUI_10_CANDIDATE_VERIFICATION]]: 263 accessibility checks/64 states, 187 candidate checks/70 state-width-theme scans, and 472 lifecycle checks on separate fresh targets across 95 migrations. All 134 axe scans pass; 144 captures and manifests record seven financial/recovery states and the assembled UI. 586 unit passes/14 skips, full/focused/browser types and build pass. A phone theme-control overlap was fixed by reusing the shared toggle in the Budget header; other routes retain their floating control. No personal migration or exposure. BUI-09b is complete in [[BUDGET_BUI_09B_ASSISTANCE]]: retained native assistance task, numbered evidence/amounts/review sections, preserved optional-change controller, signed planning receipt, explicit fresh review and Close/Back focus recovery. 221 combined presentation/R02–R05 and 472 lifecycle checks pass on separate fresh targets across 95 migrations, with 42 combined WCAG scans, 30 presentation captures, 586 unit passes/14 skips and types/build. No personal migration. R05 is complete in [[BUDGET_R05_SIGNED_ESTIMATOR]]: signed median/range and canonical refund/split/transfer parity, explicit nonnegative manual allowance for negative observations, separate unassigned current credits, method-v2 compatibility and exact-cent guards. 73 reference / 98 dependency / 472 lifecycle checks pass on separate fresh targets across 95 migrations, four focused WCAG scans, 586 unit passes/14 skips and types/build. No personal migration. R04 is complete in [[BUDGET_R04_INPUT_REVIEW]]: chosen income and pay dates, individual costs/reserves/deadlines, selective application to edited/saved drafts, durable configurations and receipt-safe activation. 98 final combined / 472 lifecycle checks on separate fresh targets across 94 migrations, eight WCAG scans, 583 unit passes/14 skips and types/build pass. Paid observations use the manual matching route; unknown essential inputs do not support goal timing. Personal data remains untouched. R03 is complete in [[BUDGET_R03_READINESS]]: complete current-period usage bounds redirection, explicit future intent, reviewed reserve/schedule/capacity gates for goal outcomes, and exact deadline shortfalls. 39 focused / 472 lifecycle checks across 93 migrations, four accessibility scans, 574 unit passes/14 skips and types/build pass. R02 is corrected in [[BUDGET_R02_ELIGIBILITY]]: an additive query migration requires both three complete calendar months and six aligned fortnightly windows; client draft/outcome gates enforce the same rule. The personal database remains untouched. BUI-09a is complete in [[BUDGET_BUI_09A_MANUAL_SETUP]]: retained native setup with numbered sections and a separate saved-draft activation task; original financial bodies remain. 193 focused / 472 lifecycle checks pass on separate fresh targets, with 72 axe scans, 73 captures, 565 unit passes/14 skips and types/build. **All 17 presentation bursts are delivered, with owner visual acceptance recorded.** R01 engineering is complete; M7 human/operational/release work remains separate. This phase count excludes separate R01–R05 correctness work and M7 human/release gates. BUI-08b is complete in [[BUDGET_BUI_08B_LOOK_BACK]]: distinct original/latest/recorded facts, immutable review comparison, qualified manual activity, and original carry/reopen/Undo/next-period controller. 180 focused / 472 lifecycle checks pass on separate fresh disposable targets, with 70 axe scans, 70 captures, 8 keyboard-scroll checks, 565 unit passes/14 skips and types/build. BUI-08a is complete in [[BUDGET_BUI_08A_MY_PLAN]]: canonical saved current/future allocation summary, separate one-off cash/reserves, existing edit entry/controller and activity route. 68 focused / 472 lifecycle checks pass on separate fresh disposable targets, with 20 axe scans, 20 captures, 561 unit passes/14 skips and types/build. BUI-07c is complete in [[BUDGET_BUI_07C_ROLLOVER_LIFECYCLE]]: clearer category/rule and lifecycle/disposition review, preserved signed effects and native in-form preparation counts. 320 focused / 472 full lifecycle checks pass on separate disposable targets, with 112 axe scans, 113 captures, 32 keyboard-scroll checks, 559 unit passes/14 skips and types/build. BUI-07b is implemented in [[BUDGET_BUI_07B_FREQUENCY_ACCOUNTS]]: separate first/full frequency windows with three groups each, clearer dated account/role selection and preserved effect previews. 171 focused / 472 full lifecycle checks pass on separate fresh disposable targets, with 62 axe scans, 63 captures, 559 unit passes/14 skips and types/build. Exact test projects cleaned. BUI-07a is complete in [[BUDGET_BUI_07A_SETTINGS_HOST]]: one native settings host, preserved dirty drafts/refresh and save recovery. 91 focused / 472 lifecycle / 263 accessibility checks across 64 audited states pass on separate disposable targets, plus 22 focused axe scans, 23 captures, 559 unit passes/14 skips and types/build. BUI-06b is engineering-complete in
[[BUDGET_BUI_06B_CHECKS_GUIDANCE]]: primary everyday/commitments beside goals/checks,
optional recorded figures/guide, canonical priority/all-checks, persistent gaps and
exact allowance focus. **Owner assembled-overview visual review was accepted on 26 October 2026. R01
forecast remains explicitly unavailable and open before final checks acceptance.**
87 attention / 121 overview-recovery / 472 lifecycle checks pass on separate fresh
targets, plus 33 axe scans, 62 captures, unit/types/build. Exact projects cleaned.
The owner said “happy with the visual checkpoint” and authorized BUI-07a. R01 remains independently open.
BUI-06a is complete in [[BUDGET_BUI_06A_GOALS]]:
featured card/compact peers, separate reserve/bank/user evidence and reserve-only
track, qualified existing timing and original forms/recovery. 88 focused / 208
item-workspace isolated checks on separate targets, 22 axe scans, 24 captures,
559 unit passes/14 skips and static/build checks pass. Both exact projects cleaned.
The planned owner checkpoint after BUI-06b is accepted. BUI-05b is complete in [[BUDGET_BUI_05B_COMMITMENTS]]:
bills, upcoming costs and planned transfers use compact per-line disclosures with
canonical planned amounts, exact occurrences, distinct reserve/funding evidence and
retained task forms. 45 focused / 208 item-workspace checks pass on separate isolated
targets, plus ten axe scans, 11 captures, 559 unit passes/14 skips and static/build
checks. Both exact test projects cleaned. BUI-05a everyday rows are complete in
[[BUDGET_BUI_05A_EVERYDAY_ROWS]]: canonical category/Other rows, signed overages,
optional details, single-pool limits-off mode and preserved move/limit/activity forms.
51 focused and 208 existing item/workspace checks pass on separate isolated targets,
plus ten axe scans, 14 captures and unit/types/build. Both test projects are cleaned. The BUI-04 visual
checkpoint is closed. BUI-03 adapter and BUI-02
navigation/recovery contracts remain authoritative. The existing chunk advisory and R01 remain; R02–R05 are corrected.
BUI-01's 24 action families and 36 concept captures remain in [[BUDGET_BUI_01_REFERENCE_MAP]].
Owner visual checkpoints follow
BUI-04/06b; R01 precedes final checks acceptance and R02–R05 precede final assistance acceptance.
Complete the presentation work before final M7.3/M7.4 human validation of changed flows. Earlier
M7.2 results remain historical evidence; fresh automated checks are required after the UI changes.
R02–R05 are corrected; R01 and broader M7 release gates remain open. No app-wide redesign or personal rollout is
implied by this handover. Preview availability below is a historical launch record, not a health check.

**BUI-11 accepted visual handback — 27 October 2026.**
The owner explicitly selected “Accept the visual presentation”. See
[[BUDGET_BUI_11_OWNER_HANDBACK]] for the scope, exact two-rule unused CSS cleanup,
586 fresh unit passes/14 skips, types/build and next R01/M7 actions. All 17
presentation bursts are delivered; forecast and release acceptance remain open.
The existing fictional review runner `halcyon-budget-m2-f76a234b3e374c95` (PID
86115) is verified alive at `http://127.0.0.1:57300/budget`. The owner’s existing
session/page position was preserved, with no edit or save during inspection.
Screenshot: `/private/tmp/halcyon-bui11-ready.png`. No personal-stack inspection,
fixtures, migration or exposure occurred.

**BUI-10 owner-review site — launched 27 October 2026.**
Fresh disposable project `halcyon-budget-m2-f76a234b3e374c95`, runner PID 86115,
serves `http://127.0.0.1:57300/budget` (API/DB 57421/57422). Seven fictional
accounts pass normal password sign-in and their controls. The existing in-app tab
is signed into the healthy sample and reloaded with current candidate assets:
$290 everyday remaining, $6,000 expected income, $3,000 received and $200 Still
to plan. The quick theme control is now in the header; no edit/save was performed
in final inspection. See [[BUDGET_BUI_10_CANDIDATE_VERIFICATION]] and the capture
index under `docs/budget-ui/bui-10/`. The BUI-09b runner was retired and cleaned.
Runtime credentials remain private. Older launch records below are historical.
No personal-stack inspection, fixtures, migration or exposure occurred.

**BUI-09b assistance review preview — launched 27 October 2026.**
Fresh disposable project `halcyon-budget-m2-d142599a4ea34e92`, runner PID 59405,
serves `http://127.0.0.1:57300/budget` (API/DB 57421/57422). Seven fictional
accounts pass normal password sign-in. The existing in-app tab shows the new native
assistance final review, with $100 expected income, $25 chosen everyday allowance
and $75 Still to plan. History/input sections retain the signed evidence and
reviewed choices. Use this draft is enabled; nothing is saved or activated.
See [[BUDGET_BUI_09B_ASSISTANCE]] for 221 focused/472 lifecycle proof, exact cleanup,
screenshot and runtime handling. The R05 runner was retired and cleaned; older
preview launch records below are historical. Runtime credentials remain private.
Personal app/API 5300/54321 remain untouched.

**R05 signed-estimator review preview — launched 26 October 2026.**
Fresh disposable project `halcyon-budget-m2-880c033143ee46e5`, runner PID 43805,
serves `http://127.0.0.1:57300/budget` (API/DB 57421/57422). Seven fictional
accounts pass normal password sign-in and their controls. The existing in-app tab
shows signed observations: −$0.51 median and −$8 unassigned credits, with a separately
reviewed $25 everyday allowance/$100 expected income. Use this draft is enabled;
no draft was saved or plan activated. See [[BUDGET_R05_SIGNED_ESTIMATOR]] for proof,
cleanup audit and runtime handling. The R04 runner was retired and cleaned.
Credentials remain private in temporary runtime files. Personal app/API 5300/54321
remain untouched. Older preview entries below are historical launch records.

**BUI-09a manual setup review preview — launched 26 October 2026.**
Guarded disposable project `halcyon-budget-m2-18e5a35cc5754aa0`, runner PID 35933,
serves `http://127.0.0.1:57300/budget` (API/DB 57421/57422). Normal password sign-in
passes for healthy, fresh setup and recorded-review examples. The in-app browser
is signed into the fresh account with unsaved manual setup open; no draft or plan
was created in the final inspection. Runtime credentials
remain private, outside docs. Stop this exact verified runner before conflicting
tests; availability lasts while it remains alive. Personal app/API 5300/54321 are untouched.

**BUI-08b Look back review preview — launched and stopped 26 October 2026.**
Guarded disposable project `halcyon-budget-m2-31a581534b68422c`, runner PID 21119,
serves `http://127.0.0.1:57300/budget` (API/DB 57421/57422). Normal password sign-in
passes for the healthy sample, fresh setup and a recorded-review/late-correction
example. The in-app browser is signed into that review example with September
selected in Look back. Runtime credentials remain private, outside docs. Stop this exact verified
runner before conflicting tests; availability lasts while it remains alive. This exact runner/resources were removed before BUI-09a tests.
Personal app/API 5300/54321 are untouched.

**BUI-08a My plan review preview — launched and stopped 26 October 2026.**
Guarded disposable project `halcyon-budget-m2-0c01ef049aae48ee`, runner PID 96484,
serves `http://127.0.0.1:57300/budget` (API/DB 57421/57422). Normal sample/fresh-setup
password sign-in checks pass. The in-app browser is signed into the sample with
My plan open. Runtime credentials remain private, outside docs.
Stop this exact verified runner before conflicting tests; availability lasts while
it remains alive. This exact runner/resources were removed before BUI-08b tests. Personal app/API 5300/54321 are untouched.

**BUI-07c rollover/lifecycle review preview — launched and stopped 26 October 2026.**
Guarded disposable project `halcyon-budget-m2-b3e19bfef6644c49`, runner PID 76747,
serves `http://127.0.0.1:57300/budget` (API/DB 57421/57422). Sample/fresh-setup
password sign-in checks pass. The in-app browser is signed into the sample with
the lifecycle form open. Runtime credentials remain private, outside docs.
Stop this exact verified runner before conflicting tests; availability lasts while
it remains alive. This exact runner/resources were removed before BUI-08a tests. Personal app/API 5300/54321 are untouched.

**BUI-07b forms review preview — launched and stopped 26 October 2026.**
Guarded disposable project `halcyon-budget-m2-f74f7102d1084cb8`, runner PID 63823,
serves `http://127.0.0.1:57300/budget` (API/DB 57421/57422). Normal password sign-in
passes for sample and fresh-setup accounts. The in-app browser is signed into the
sample with the grouped frequency form open. Runtime credentials remain private,
outside repository docs. Stop this exact verified runner before conflicting tests;
This exact runner and its resources were removed before BUI-07c tests. Personal app/API 5300/54321 are untouched.

**BUI-07a settings review preview — launched and stopped 26 October 2026.**
Guarded disposable project `halcyon-budget-m2-d12d3c834afa4a4a`, runner PID 52643,
serves `http://127.0.0.1:57300/budget` (API/DB 57421/57422). Normal password sign-in
and sample/fresh-setup controls pass. The in-app browser is signed into the sample with
Budget settings open. Runtime credentials remain private, outside
repository docs. Stop this exact verified runner before conflicting fixture runs;
This exact runner was stopped and its guarded resources removed before BUI-07b tests. Personal port 5300/API 54321 are untouched.

**BUI-06b assembled-overview review preview — launched and stopped 26 October 2026.**
Guarded disposable project `halcyon-budget-m2-50730786d31a460f` serves
`http://127.0.0.1:57300/budget` (API/DB 57421/57422). Normal sample/fresh-setup
sign-in passed; the in-app browser is signed into the new sample and showing the
assembled everyday/goal columns. The healthy sample has zero active checks; issue
and review-form examples are in `docs/budget-ui/bui-06b/captures/`. Runtime
credentials remain private and outside docs. Availability lasts while this retained
runner lives. This runner was stopped and its exact disposable resources removed before BUI-07a tests. Owner visual acceptance was recorded on 26 October 2026; this is a local fictional preview.

**BUI-06a review preview — launched and stopped 26 October 2026.**
Guarded disposable project `halcyon-budget-m2-3dadf2d58a284109` serves
`http://127.0.0.1:57300/budget` (API/DB 57421/57422). Normal sample and fresh-setup
sign-in passed; its exact disposable runner was stopped before BUI-06b tests. The in-app browser was signed into the sample and showing Weekend
away in the new goal card. Runtime credentials remain private and outside repository
docs. Availability lasts while the retained runner lives; stop this exact disposable
runner before conflicting tests. Personal services/data/exposure remain unchanged.

**BUI-05b review preview — launched and stopped 26 October 2026.**
Guarded disposable project `halcyon-budget-m2-23578e0ea78e4263` serves
`http://127.0.0.1:57300/budget` on dedicated API/DB 57421/57422. Normal sample and
fresh-setup sign-in passed. The in-app browser is signed into the current sample
and scrolled to the compact commitments. The exact disposable runner was stopped before BUI-06a tests. Its three unconfigured allowances retain
Finish setup; configured partial-payment examples are in the phase captures.
Runtime credentials remain private and outside docs. Availability lasts while the
runner lives; stop this exact disposable runner before conflicting tests.

**BUI-05a review preview — launched and stopped 26 October 2026.**
Guarded disposable project `halcyon-budget-m2-0f945b8b9ace4b12` serves
`http://127.0.0.1:57300/budget` on the dedicated API/DB 57421/57422.
Normal sample/fresh-setup password login and headline controls passed; the in-app
browser is signed into the new sample and scrolled to Your everyday spending.
The sample starts with limits off; category-on screenshots are in the phase record.
Its exact disposable runner was stopped before BUI-05b tests; this launch is historical.
Private runtime credentials remain outside repository docs. This retained preview
lasts while its runner is alive; stop the exact disposable runner before conflicting
tests. Personal services and exposure remain unchanged.

**BUI-04 visual review preview — launched 25 October, stopped 26 October 2026.**
A new guarded disposable project `halcyon-budget-m2-7e361640947a4e3b` serves
`http://127.0.0.1:57300/budget` (API/DB 57421/57422). Normal password sign-in,
$290 remaining / $200 still-to-plan, goal dialog and fresh setup controls were verified.
The owner was given a desktop/phone walkthrough and explicitly accepted the current
visual checks on 26 October 2026. Device-specific results were not separately reported.
Credentials are runtime-only in the private `manual-preview.json`; do not put them in
repository docs. The exact disposable runner was stopped before the BUI-05a isolated tests.
This historical launch record does not identify an active preview. Personal port 5300 and
its database remain unchanged. No automated harness may reuse this running target;
stop the positively identified disposable runner before a conflicting run.

**Earlier manual validation preview — stopped during BUI-02, 25 October 2026.**
The recorded disposable project's orphaned API/database were stopped by exact ID,
with backup retained, before fresh BUI-02 tests. Its runner/frontend were no longer
active. The URL below is not currently a running manual review endpoint. No personal
stack was stopped. Relaunch through the guarded provisioner when a new review is needed.

Historical launch record:
`npm run preview:budget:manual` provisions a guarded disposable stack and retains its frontend/API
until stopped. This session launched `halcyon-budget-m2-55969f559171448a`, with the review UI at
`http://127.0.0.1:57300/budget` and API/DB ports 57421/57422. Normal password sign-in, Budget
navigation, the sample goal dialog and fresh manual setup controls were verified. Chrome was
opened and signed into the sample account. The normal app at port 5300 and personal database/
exposure were unchanged. Availability lasts only while the preview process remains alive;
credentials are in its private temporary `manual-preview.json`, never committed here. Stopping
the runner removes its disposable data. M7.3 human results remain pending.

**M7.2 automated accessibility audit complete — 22 October 2026.**
[[BUDGET_M7_ACCESSIBILITY]] records 64 rendered-state scans / 260 focused isolated checks across
91 migrations, keyboard-scroll and focus fixes, 320px light/dark, desktop, reflow and reduced-motion
evidence. Full/focused/browser TypeScript, 516 unit tests (14 skips) and build passed at that checkpoint.
M7.3 observed human accessibility validation remains pending after BUI work. R01–R05 were open at that checkpoint; R02–R05 are now corrected above. The
disposable target was cleaned up; no personal migration or feature exposure occurred.

**Prior M7.1 release-baseline audit — 22 October 2026.** The current checklist and acceptance
matrix are [[BUDGET_M7_RELEASE_VERIFICATION]]. M6's final broad run passed 472 checks across 91
migrations. Fresh M7.1 full/focused/browser TypeScript, 516 unit tests (14 skips) and production
build pass after correcting the Planning metric adapter. The existing Vite chunk advisory remains.
The audit qualifies M6's earlier blanket sign-off: R01–R05 track missing forecast implementation,
fortnightly eligibility, what-if readiness, confirmation/preservation and estimator edge proofs.
At that checkpoint, release remained No-Go and M7.2 was the next scheduled chunk;
bounded engineering follow-ups must close these findings before final release verification.
Human comprehension/accessibility, hosted performance, migration/restore rehearsal and rollout
remain pending. No personal migration or feature exposure occurred.

The following checkpoints are historical:

**M5 engineering-complete — 22 October 2026.** Migration 90 implements complete, resumable
before/after impact checks and short atomic acceptance for account, rollover and lifecycle controls.
The final broad regression passed **451 isolated SQL/Edge/browser checks across 90 migrations** in
`halcyon-budget-m2-8dce2fa40f254fb0`. The separate strict workload/recovery run passed **145 checks**
in `halcyon-budget-m2-3dd60fe0ec1347a7`, including the ten-year mixed corpus, signed archive release,
exact uncached-calculation parity, Save/Undo and phone/desktop interruption/reload. Fixture cleanup
passed and exact project resources were removed; follow-up label audits found no residual resources.
Budget TypeScript, **511 unit tests/14 existing skips** and production build passed. The known
unrelated full-app projection metric type mismatch/main-chunk warning remain.

No current M5 engineering item remains. Next planned implementation: **M6 assisted setup**, when
requested by the owner. M7 retains independent human/accessibility, broader hosted performance,
backup/restore/persistent migration rehearsal and rollout. See [[BUDGET_M5_IMPACT_PREPARATION]]
and plan 1.16 for implementation, verification and capacity limits. Earlier failures below are
historical. No personal database migration, feature enablement or rollout occurred.

**Prior M5 impact-scale checkpoint — 22 October 2026:** Migrations 84–89 remove repeated source-
bearing carry prefixes, unused evidence hashing in balance aggregates, repeated whole-ledger claim
proofs and per-transaction/per-line rescans. The dense ten-year fixture (120 periods / 120,000
expenses) now completes its full preview, accepted save, disabled receipt replay and guarded Undo
under the unchanged eight-second SQL bound. No financial constraint, evidence validity or exact
preview acceptance was relaxed; the interface is unchanged.

**At that checkpoint M5 was not closed.** The wider three-account / twelve-line / 240-split-child / 240-linked-claim
fixture matches the original resolver/raw financial kernels and has a correct complete SQL and
authenticated API preview, but its accepted save still times out during final validation.
Final strict run: dense preview/save/Undo **3,927 / 5,802 / 2,136 ms**; mixed preview **7,098 ms**,
save **8,068 ms, timed out**. The timeout preserved exact plan/source versions, dated scope,
operation/policy counts and both derived-cache hashes; the admission test deliberately remains red.
The strict mixed performance gate stays red. Next: durable/version-bound impact preparation with
short atomic acceptance/commit, not a longer timeout or incomplete money. See
[[BUDGET_M5_HISTORY_PERFORMANCE]] for current verification and the precise remaining boundary.
Full lifecycle regression: **432 isolated SQL/Edge/browser checks across 89 migrations**;
**503 unit tests passed/14 existing skips; focused Budget TypeScript and build passed**. Responsive
journeys, fixture counts and scoped project cleanup passed. The known unrelated full-app projection
metric type mismatch and main-chunk build warning remain.
M6/M7 are separate; no personal database reads/migrations, feature enablement or rollout occurred.

**Prior M5 long-history checkpoint — 22 October 2026:** Protected, resumable complete-workspace
preparation and fresh-projection base-fact reuse are implemented in migrations 82–83. Progress is
count-only until the complete compatible prefix is ready; reloads resume committed batches, stale
source/plan/role/method/expired facts cannot be reused, and edits remain disabled during preparation.
Plain-language progress and continuation use the existing shared operation components.

The full lifecycle suite passed **432 isolated SQL/Edge/browser checks across 83 migrations**;
the focused five-/ten-year suite passed **55 checks** (separate, non-additive run totals);
**503 unit tests passed/14 existing skips; focused Budget TypeScript and build passed**. Prepared
real-API reads measured 133 ms for 60 periods/18,000 expenses and 265 ms for 120 periods/120,000
expenses. Both responsive interruption/reload journeys and exact-project cleanup passed.
The known unrelated full-app projection metric mismatch/main-chunk warning remain.
See [[BUDGET_M5_HISTORY_PERFORMANCE]] for raw-reference,
benchmark-environment and timing-outlier qualifications.

**At that checkpoint:** the ten-year financial account-scope impact preview still hit the 8-second bound.
It fails closed; workspace resumption does not authorize an incomplete financial preview/commit.
Next: resumable/version-bound impact evaluation with atomic acceptance/commit, or proven further
complete-chain optimization, plus broader mixed claim/split/line scale admission. M6/M7 remain open.
No personal stack reads/migrations, feature enablement or rollout were performed.

**Prior M5 temporal integration checkpoint — 22 October 2026:** Combined monthly→fortnightly
and fortnightly→monthly bridge/full chains now exercise dated account scope, signed category/Other
carry, independent monthly goal cadence and explicit transition/continuing overrides. Cross-period
purchase/refund corrections and deletion recompute later balances while preserving reviewed facts;
goal pause/Undo preserves the current allowance and restores the saved continuing override.
Migration 81 fixes historical-period dropdowns omitting later saved budgets after reload, without
changing financial calculations. Authenticated 1440px/390px journeys revisit/reload all three periods.

Verified: **432 full isolated checks across 81 migrations; 44 focused temporal checks; 496 unit
tests passed/14 existing skips; focused Budget TypeScript/build passed**. Responsive captures and
exact-project fixture/resource cleanup were verified. Existing
unrelated full-app projection metric mismatch/main-chunk warning remain.
See [[BUDGET_M5_TEMPORAL_INTEGRATION]]. **Next M5 gate:** realistic complete-chain performance/
query-plan measurements and safe resumable evaluation; no truncation or invented balances.
M6/M7, independent comprehension/accessibility and rollout gates remain. No personal stack reads,
migrations or feature enablement were performed.

**Prior M5 attention checkpoint — 22 October 2026:** The counted in-page queue and owner
acknowledgement/snooze/show-again controls are implemented. Reminder preferences have their own
version and append-only history; they never change signed money, financial plan versions or pending
frequency intent. Gaps remain visible after review, and material worsening, due-date changes or
relevant evidence reinterpretation bring a check back. Unrelated source bumps do not repeatedly nag.
Financial correction actions reuse the plan editor, actual allowance inspection, Ledger and accounts.

Verified: **388 full isolated SQL/Edge/browser checks across 80 migrations; 40 focused follow-up
checks; 496 unit tests passed/14 existing skips; focused Budget TypeScript/build passed**. Responsive
captures and exact-project cleanup were verified. The known unrelated full-app projection metric
mismatch and main-chunk warning remain. See [[BUDGET_M5_ATTENTION_CONTROLS]].
Temporal/frequency/policy/goal integration is continued in the newer checkpoint above; realistic
complete-chain performance/resumption remains. Forecast/payday/detector-dependent queue reasons await real production
inputs/adapters; M6/M7 gates remain. No personal query/migration, feature enablement or rollout.

**Prior M5 budget/line lifecycle checkpoint — 21 October 2026:** Budget pause/resume and
bill/reserve/goal/transfer archive controls are implemented. Pausing blocks new periods/frequency
changes without hiding history or stopping real obligations. Resume reviews uncovered exact windows,
known spending and reserve effects with explicit carry acceptance; it creates no gap allocations.
Archive preserves current allocations/history, zeroes only that line's future refill and explicitly
retains or moves its signed reserve to Other/another usable reserve. Shortfalls, later corrections,
funding distinctions and guarded append-only Undo remain intact.

Verified: **360 isolated SQL/Edge/browser checks across 79 migrations; 493 unit tests passed/14
existing skips; focused Budget TypeScript/build passed**, 390px/1440px captures inspected and
disposable cleanup verified. Full-app TypeScript retains the known unrelated projection metric
mismatch; the existing chunk warning remains. See [[BUDGET_M5_BUDGET_LINE_CONTROLS]].
Attention controls outstanding at that checkpoint are closed by the newer attention record above.
Wider integration and performance/resumption remain open. No personal database query/migration or
feature flag enablement occurred.

**Prior M5 category checkpoint — 21 October 2026:** Category/Other signed rollover and explicit
retained/transferred/released carry disposition are implemented. Prospective next-boundary controls
cover individual/parent rules, next-category amounts/removal, separate protected balances and
server-owned removed-category labels. Full-chain before/after previews, fresh hashes, atomic
save/compatible undo and dated period/frequency adapters preserve history and new-resource identities.
Late shortfalls reduce budget room without silently consuming protected money or becoming savings.

Verified: **322 isolated SQL/Edge/browser checks across 78 migrations; 490 unit tests passed/14
existing skips; focused Budget TypeScript/build passed**, responsive captures and disposable cleanup
verified. Full-app TypeScript retains only the known unrelated projection metric mismatch; the
existing main-chunk warning remains. See [BUDGET_M5_CATEGORY_ROLLOVER.md](docs/budget/BUDGET_M5_CATEGORY_ROLLOVER.md).
The general line archive/disposition and budget pause/resume work outstanding at that checkpoint
is closed by the newer controls continuation above. Attention, wider temporal/goal integration and
realistic performance/resumption remain open. No personal query/migration or flag enablement occurred.

**Prior M5 account-policy checkpoint — 21 October 2026:** Effective-dated **account scope** is implemented
with three named date scopes, authoritative before/after effects across saved history and the next
date window, fresh preview validation, atomic save and guarded undo. Migration 77 adds immutable
account policy history and non-overlapping membership windows. Allocations, source transactions and
review snapshots are preserved; unavailable or incomplete results remain qualified.

Verification: **284 isolated checks across 77 migrations; 486 unit tests passed/14 existing skips;
focused Budget TypeScript/build passed**, 390px/1440px captures inspected and disposable cleanup
verified. Existing unrelated full-app metric mismatch/chunk warning remain. Implementation record:
[BUDGET_M5_ACCOUNT_POLICIES.md](docs/budget/BUDGET_M5_ACCOUNT_POLICIES.md). Category/Other signed rollover and
carry disposition are continued in the newer checkpoint above; general line archive remains. M5 remains
open for that work, pause/archive/attention, frequency integration and large-history performance/
resumption. No personal stack migration, query, feature flag enablement or M6 advancement.

**Prior M5 frequency continuation — 21 October 2026:** Durable guided monthly/fortnightly changes are now
implemented: one logical pending intent, separately reviewed first/bridge and full templates,
preserved category amounts/capacity checks, explicit gap/incomplete-data acceptance, boundary-only
application, cancellation/guarded undo and historical financial-write protection. Migration 76 adds
append-only frequency event history. Existing reserves, matches, dates and reviews survive;
applying a change creates durable period history rather than deleting/rewriting a period on undo.
Verified: **253 isolated SQL/Edge/browser checks across 76 migrations; 482 unit tests passed/14
existing skips; focused Budget TypeScript/build passed**, responsive captures inspected and
disposable cleanup verified. The unrelated full-app metric mismatch and existing chunk warning remain.
See [BUDGET_M5_LIFECYCLE_CONTROL.md](docs/budget/BUDGET_M5_LIFECYCLE_CONTROL.md) for final verification and
remaining effective scope/category/rollover, transition/policy integration, pause/archive/attention
and large-history performance/resumption gates. **M5 remains open; M6 has not started.** Budget
flags remain off by default and the personal stack has not been queried or migrated.

**Prior M5 foundation checkpoint — 21 October 2026:** Its first slice adds
saved-period navigation/opening, immutable completed-period reviews, signed everyday carry into
Other, late-source carry-chain recomputation and guarded review undo. See
[BUDGET_M5_LIFECYCLE_CONTROL.md](docs/budget/BUDGET_M5_LIFECYCLE_CONTROL.md) for verification and remaining
category/scope policies, frequency transitions, pause/archive/attention and full-chain performance/
resumption gates. Verified first slice: **223 isolated checks across 75 migrations, 475 unit tests
passed/14 existing skips, focused Budget TypeScript/build passed**; real desktop/phone journeys and
disposable cleanup verified. M5 is not closed and M6 has not started. No personal migration or flag enablement.

**Prior Budget checkpoint — 21 October 2026: M4 is engineering-complete.** The authenticated private
workspace supports dated schedules, targets, separate funding evidence, purchase/refund matches,
balanced allocation/reserve movements, category scopes and compatible undo after reload. The remaining
server recurring-history adapter, confirmed investment funding proof, featured-goal control and wider
desktop/tablet/phone interaction gates are now closed: **187 isolated SQL/Edge/browser checks across
73 migrations; 470 unit tests passed/14 existing skips; focused Budget TypeScript/build passed.** See
[BUDGET_M4_BILLS_RESERVES_GOALS.md](docs/budget/BUDGET_M4_BILLS_RESERVES_GOALS.md) for the exact boundary and
acceptance traceability; M5 was subsequently authorized as recorded above. No personal Budget
migration or flag enablement has occurred. The existing unrelated full-app TypeScript metric mismatch
and later M7 human/performance/backup/rollout gates remain open. Earlier
dated phase paragraphs below are historical checkpoints, not the current next step.

Halcyon is a working personal-finance SPA: Vite/React/TypeScript on the client,
with Supabase Auth, Postgres/RLS and validated Deno Edge Functions on the backend.
The earlier implementation run ended **2026-08-17**; work resumed with the
selected categorisation-review slice on **2026-09-17**. Gate 1 isolated-stack
validation completed on **2026-09-20**, followed by representative-CSV Gate 2
validation on **2026-09-21** and safe forward migration of the personal local
stack on **2026-09-26**. Real statement-import testing resumed on
**2026-09-30**. A full isolated golden-pass browser harness was added and passed
on **2026-10-01**. Durable recurring/planning work and the application-wide
legibility pass followed on 2026-10-13–15. This document is the concise current
handoff as at **2026-10-21**.

The application has moved well beyond the original thin MVP. Its major completed
capabilities are:

- authenticated, tenant-scoped accounts and a real-data dashboard, income,
  expenses, ingestion, settings and ledger experience;
- reviewed CSV ingestion with saved mappings, atomic batches, durable history,
  deduplication and merchant classification;
- direct read-only Up Bank connection, resumable sync, historical CSV cutover
  protection and bank-transfer review;
- a 13-category taxonomy with stable identities, user rules, custom
  subcategories, confidence policy, classification attributes and exact-cent
  transaction splits;
- a cross-page Ledger workflow with capped bulk correction, impact previews,
  guarded undo and browser-level accessibility coverage;
- an implemented selected-row “Review with categorisation engine” workflow that produces
  fresh non-mutating AI suggestions, protects manual/user-rule/bank/system
  decisions, applies individually accepted heterogeneous results atomically,
  rejects stale previews and provides grouped guarded undo (unit/type/build plus
  isolated migration, Edge Function, live-provider and rendered-browser Gate 1
  verification plus representative-CSV Gate 2 quality validation covered the original workflow).
  The review now also shows account, amount and original description, defaults to suggested changes
  with a clear empty state when none are available, supports status/search filters
  and locally staged category choices, and can hand a transaction to the full Ledger editor. Opening
  that editor excludes the row from the current preview; a saved editor change invalidates the whole
  preview before further apply. Active tenant custom subcategories are validated by the Edge Function;
  the existing atomic protection and guarded-undo boundary is unchanged. On 2026-10-17 the expanded
  workflow passed 15 deterministic isolated-stack API checks and two browser interaction tests
  (the browser previews are mocked), as well as the unit suite and production build. The suggested
  default and empty state were verified on 2026-10-18 with three isolated browser tests; and
- the Ledger uses the approved quiet toolbar: the counted Needs attention view replaces the
  header statistic; “Review categories” opens focused scope and batch setup, and “Continue review”
  exposes actual preview progress. Other lenses remain under More views, and selected-row review
  stays beside selection controls. Batches retain stable session membership, server protections,
  explicit apply/undo and next-batch warnings. The development-only concept page compares the
  quiet toolbar with a review strip and sidebar using fictional data;
  verification: 342 unit tests passed (14 skipped), seven browser regressions passed using
  in-memory fixtures, production build and browser-test typecheck passed. Desktop/phone review
  checked layout and overflow; the separate full app typecheck still reports the existing
  StrategicProjections metric-type mismatch at line 252;
- Vanguard managed-investment activity import, NAV valuation, performance/tax
  awareness and bank-to-investment cash-link review;
- recurring commitment overlays with stop/resume, guarded undo, in-app reminder
  states and bounded multi-year annual cadence detection; and
- durable, account-scoped financial planning goals, scenarios, planned events,
  month-by-month explainability, completed-month plan review and auditable
  rebaselining.

The latest application-wide `npx tsc --noEmit` check (Budget M2, 20 October) reports the existing
`PlanningMetric`/`ProjectionMetric` mismatch in `StrategicProjections.tsx:252`. The previously
reported `dashboard-insight` route-state comparison is not present in this run's diagnostics.
The separate browser-test typecheck passed in the earlier categorisation work; it was not rerun
for the pure Budget calculation layer. No unrelated type fixes were made in M1.

The detailed architectural map is [INDEX.md](INDEX.md). The original decision and
implementation diary is [CONTEXT.md](CONTEXT.md); it is useful background but is
not the live backlog.

**Budget discovery — 2026-10-19:** The owner accepted the research direction and requested a
feature/behaviour specification before UI/UX planning. The proposed baseline is
[BUDGET_FEATURE_SPEC.md](docs/budget/BUDGET_FEATURE_SPEC.md): monthly fixed/non-monthly/Flex budgeting,
protected contributions, optional category partitions, explicit reallocation/rollover controls,
source reconciliation and review history. It resolves the initial product recommendations and
records acceptance criteria. The initial UI/UX proposal is now in
[BUDGET_UI_UX_WIREFRAMES.md](docs/budget/BUDGET_UI_UX_WIREFRAMES.md), comparing three page structures and
recommending a Monthly workspace with contextual allocation previews, guided setup/review and
responsive inspection. Production integration has not started; the standalone concept is available below. A spendable-now cash
estimate is deferred until balance, pending and liability reconciliation can support it.
The owner subsequently agreed beginner-friendly language, guided setup, editable evidence-based
suggestions and help/estimate/defer input paths. These are now requirements in both Budget docs and
[BUDGET_GUIDANCE_AND_GOALS.md](docs/budget/BUDGET_GUIDANCE_AND_GOALS.md). The owner has now also accepted
the **Save for something** experience for named purchases/experiences using existing set-aside
rules. It is required V1 scope as B10 in feature specification v1.5, with acceptance criteria
AC36–AC43 and guided creation, plan-impact previews, honest progress, adjustment and purchase
completion. The fictional-data Monthly workspace concept is now implemented at
`/budget-concept.html`, including guided setup/draft resume, a snowboard goal with date/amount
planning, category adjustment/undo, goal changes and purchase simulation, scoped current/future
plan edits, and phone/dark states. It has no auth/data providers or real-account writes. The owner
review walkthrough and prototype boundaries are in [BUDGET_CONCEPT_REVIEW.md](docs/budget/BUDGET_CONCEPT_REVIEW.md).
Validation includes the 361-passing unit suite (14 skips), focused concept TypeScript, production
build, and browser-only journey/responsive/keyboard checks. The next stage is owner concept review,
not production rollout.

**Budget period decision — 2026-10-19:** The owner approved monthly and fortnightly budgets for
V1. Feature spec **v1.3 section 3.1 / AC44–AC49** defines actual anchored 14-day periods, dated
income/bills, per-period goal contributions and safe future-effective frequency changes, including
an explicitly reviewed transition period when aligning back to calendar months. Weekly/custom
periods remain later. The concept now includes frequency setup, **Overview** naming, a true
fortnightly example and guided switch previews on desktop and phone, including the short bridge,
goal/date effects, shortfall confirmation, saved future preview and cancellation/undo. The
browser-only suite has 24 passing cases. These remain local fictional previews; production period
closing, full templates and source reconciliation are not built. Next step: owner frequency review.
Longer-term progress is accepted backlog item **BG-L01 — Your progress**, recorded in feature spec
section 15.1, deferred until after Budget V1 and not scheduled. The concept completion and
production-readiness checklist is now in [BUDGET_CONCEPT_REVIEW.md](docs/budget/BUDGET_CONCEPT_REVIEW.md).

**Budget comprehension pass — 2026-10-20:** Implemented the owner-approved final refinement in
feature spec v1.4 section 4.3: headline meanings, separate confirmed/planned goal tracks, optional
five-step guide with setup-draft return, setup-complete guidance, grouped frequency review and a
worked period-end choice with persistence/undo and changed-source qualification. Carry choices
are labelled previews and do not alter the current budget. Desktop/phone checks pass; next step
is owner review and beginner comprehension walkthroughs, then production architecture/planning.
Automated checks do not establish human understanding. BG-L01 stays deferred.

**Budget suggestions — 2026-10-20:** The owner approved
[BUDGET_SUGGESTIONS_PROPOSAL.md](docs/budget/BUDGET_SUGGESTIONS_PROPOSAL.md); its rules/gates now supplement
feature spec v1.5. The concept implements **Try setup → Help me build a budget**, with a deterministic
history-derived draft, manual fallback, recent-change confirmation, explicit funding gaps and one
optional user-chosen goal trade-off. Current/future scope, setup-only apply, source fingerprints,
stale-review/manual conversion and goal intent preservation are covered. Outer Suggestions fixtures
are review-only controls. No AI, new page or real data integration. Validation: 361 unit tests
passed (14 skips), 24 browser journeys, focused TypeScript and build. Next: owner assisted-flow
review (now complete), independent comprehension checks and production architecture/implementation planning.

**Budget concept approval and scope freeze — 2026-10-20:** The owner explicitly approved recording
concept approval, freezing scope and preparing the technical plan. **BUDGET-V1-2026-10-20** in
[BUDGET_SCOPE_BASELINE.md](docs/budget/BUDGET_SCOPE_BASELINE.md) freezes feature spec v1.5 + approved S1
assisted setup, while keeping BG-L01/AI coaching and the other Later capabilities out of V1.
[BUDGET_IMPLEMENTATION_PLAN.md](docs/budget/BUDGET_IMPLEMENTATION_PLAN.md) now defines M0–M7, proposed
records/APIs, canonical SQL/source/coverage contracts, security/revision/undo semantics, responsive
handoff, safe migration/rollback and complete AC01–AC49 / SG01–SG09 test mapping. Status:
**concept approved; technical plan prepared; production implementation not started**. Next work,
when requested: M0 source/readiness proofs and schema/API review, not immediate live migration or
copying the fixture page into the app. This documentation task made no code/schema/data changes.

**Budget M0 contracts/proofs — 2026-10-20:** The owner authorized the first phase of the technical
plan. The M0 contract/readiness stage is complete in
[BUDGET_M0_CONTRACTS.md](docs/budget/BUDGET_M0_CONTRACTS.md): canonical split/effective-kind SQL semantics,
explicit coverage provenance, server recurring/confirmation contract, complete source mutation
inventory, tenant revision-gate + MVCC revalidation order, normalized storage/API/undo/draft
contracts, money/date bounds, legacy preservation and private exposure controls. The reproducible
networkless PostgreSQL experiment passed 15 checks, including 1,008 parity combinations, coverage
gaps/revocation/zero activity, a complete 100k-row total and real two-session gate ordering.
A separate uniquely generated Supabase project replayed all 64 migrations and passed full-schema
UUID/bytea/taxonomy/10k aggregate, real split-RPC and existing invoker/RLS source checks. Its fictional
transaction was rolled back and only its own project-labelled test resources were removed.
The existing classification/allocation/recurring suites passed 27 tests. These are source-readiness
proofs, not new Budget RLS, installed invalidation or end-to-end release evidence; mandatory M2–M7
gates remain unpassed. **Next: M1 calculation foundation**, not live migration. No personal data,
production Budget schema/endpoint, authenticated route or concept behavior was changed.

**Budget M1 calculation foundation — 2026-10-20:** Implemented the pure `app/src/lib/budget/`
modules and byte-identical Deno-safe mirror under `supabase/functions/_shared/budget/`. Includes
checked exact-cent money, strict dates/injected timezone clock, monthly/fortnightly/bridge windows,
real contribution dates, new-resource/allocation reconciliation, Flex partitions/removal,
conserved spending-line moves, signed reserve/carry, separate contribution evidence and conditional
purchase-goal funding/timing. [BUDGET_M1_FOUNDATION.md](docs/budget/BUDGET_M1_FOUNDATION.md) records contracts,
limitations and verification: 61 focused tests, 422 unit tests passed/14 existing skips, focused
client/server TypeScript and production build passed, native Node server smoke passed. Deno CLI
is unavailable; native Deno runtime is not claimed. Full app typecheck still reports only the
documented StrategicProjections metric mismatch at line 252. No UI/database changes or live
financial data access in M1. **Next: M2 durable boundary**, with isolated migrations and
owner/tenant/concurrency/duplicate-request/undo proofs; no personal migration authorized.

**Budget M2 durable boundary — 2026-10-20:** Implemented three additive migrations, 11 RLS-protected
tables, owner-only `manage-budget`, viewer-capable `query-budget`, SQL ownership/revision checks,
resumable immutable draft revisions, atomic activation and period/template revisions, durable
idempotent request receipts, guarded compensating undo, source invalidation and complete canonical
actuals/coverage diagnostics. `BUDGET_V1_ENABLED` defaults off and disabling new writes preserves
reads and receipt recovery. Live source account references use ownership triggers plus audited
gate-protected invalidation, avoiding implicit source-FK lock reversal during deletion. The legacy
`budgets` table and concept are unchanged. See
[BUDGET_M2_DURABLE_BOUNDARY.md](docs/budget/BUDGET_M2_DURABLE_BOUNDARY.md) for the isolated integration evidence,
supported commands and remaining workflow/release gates. Final validation: **94 integration checks
passed** across the complete 67-migration chain, including actual Edge JWT/role checks, real
import/undo/classification/split/transfer invalidation, competing writes and source/account deletion,
immutable intent/history, request recovery with writes disabled, date-bounded coverage revocation
and no repeated opening cash in future templates. 422 unit tests passed/14 existing skips; focused
Budget TypeScript and production build passed. Full-app typecheck retains the existing
StrategicProjections metric mismatch. All generated test resources were cleaned up.
**No personal migration or live Budget
route was added. Next: M3 manual vertical slice**, still privately exposed and without pretending
later matching, carry, review or suggestion workflows are complete.

**Budget M3 manual vertical slice — 2026-10-21:** Added authenticated `/budget` with private
navigation after Expenses, monthly/anchored-fortnightly manual setup, optional real AUD account
scope, no-bank/zero-income planning, durable setup save/resume/review/activation, Overview/My plan,
explicit period-only/period-and-future amounts, separate continuing gaps, scoped complete SQL totals
and truthful partial/unavailable states. `query-budget` adds a strict RLS-backed `workspace` read;
no new schema/migration was needed. `BudgetContext` owns tenant/user/role-separated state and exact
interrupted-command checkpoints with durable outcome lookup/replay. Flags stay off by default;
direct authenticated read/recovery survives hidden navigation and paused server writes.
Validation: **109 combined disposable Edge/SQL/browser checks passed**, all 67 migrations,
**447 unit tests passed/14 existing skips**, focused workspace TypeScript and production build passed.
Desktop/light and phone/dark captures were inspected; a genuine viewer tablet flow passed. The
existing full-app StrategicProjections type mismatch remains. The final generated project and all
its labelled resources were removed; personal auth/data/config were untouched. See
[BUDGET_M3_MANUAL_WORKSPACE.md](docs/budget/BUDGET_M3_MANUAL_WORKSPACE.md) for handoff, privacy and release
limitations. **Next: M4 bills/reserves/goals**, not public release or personal migration.

**Budget M4 manual core — 2026-10-21:** Implemented three more additive migrations (70 total) and
six protected append-only tables; strict item/match/manual-confirmation/reversal/limits/movement
commands extend the durable owner/idempotency/source-gate boundary. Goal reserves and recorded
funding remain separate; explicit purchases count once, linked refunds restore once, completion
stops future refill, and pause preserves the reserve. Calendar-date occurrences drive bill and
contribution amounts, including five-payment months. Source identities survive deletion and changed
evidence no longer counts as verified. The production page adds responsive, portalled tasks with
dirty/focus/error handling, source pagination, category/subcategory scopes and explicit release/undo.
Validation: **154 combined isolated SQL/Edge/browser checks passed across all 70 migrations**;
**459 unit tests passed/14 skips**, focused workspace TypeScript and production build passed.
Existing full-app StrategicProjections type mismatch remains. All disposable fixtures/resources
were cleaned up. No personal auth/data/config migration, reset or flag enablement occurred.
**Next: finish M4**, specifically complete-evidence recurring-detector extraction, confirmed
bank-to-investment funding, broader rendered interaction/acceptance coverage and remaining B10
presentation controls. Managed-recurring proposals/manual bill confirmation are implemented fallback,
not proof of a server history detector. Do not call M4 complete or advance to M5 prematurely.

## Important operational state

The default local Supabase database was reset during validation in August. The
owner has since recreated the account through normal sign-up, and a verified
custom-format backup captured a clean zero-row baseline. On 2026-09-26 it contained one user/profile,
one tenant/member, three accounts and zero transactions. A pre-migration backup
was catalog-verified at
`backups/halcyon-pre-categorization-migrations-20260926.dump` (SHA-256
`4da3ab92f986fd7a4d725aa7036b6f842b538ec99b51f8964bb0dd7f87755322`), then
the Gate 1/2 migrations `20260917000000` and `20260921000000` were applied with
forward-only `migration up`. Post-migration counts were unchanged. Do not run
reset-based validation or use this database for destructive test fixtures.

Real-data testing has now moved beyond that zero-row checkpoint. On 2026-09-30
the personal stack held 799 transactions from two durable upload batches and
203 suggested transfer links. Attempting to confirm the whole account-pair
group exposed a client/server cap mismatch: the UI selected 203 although the
validated Edge/SQL boundary permits 200 per atomic decision. The request was
rejected before execution and left zero transfer decisions. The client now
selects a deterministic maximum of 200, visibly defers the remainder to the
next action and has an exact 203-item regression. Preserve this imported state;
it is evidence, not a reason to reset.
A post-import custom-format backup was catalog-verified at
`backups/halcyon-post-test-import-20260930.dump` (SHA-256
`93e0b4f5214a4d191c0972bfd34995d40ec394094ae639c3260001d125f01c5c`).

On 2026-10-05, after a fresh restorable backup at
`backups/halcyon-pre-transaction-mutation-policy-20261005.dump` (SHA-256
`59baf2d1d2bfa2e95df318c2fe88cfe16d6fd1fb53af9bac23c69803921051cd`), the
forward-only ingestion migrations `20261004000000` and `20261004010000` were
applied to the personal stack. Identity/account/transaction counts remained
1/9/8,777 and the net ledger total remained 14,526,233 cents. `anon` and
`authenticated` now hold no direct INSERT, UPDATE or DELETE privilege on
`public.transactions`; imports remain available only through the validated
Edge Function/RPC boundary. No fixture data or reset was used.

Before any migration, recovery, live integration test or re-import, read and
follow [SYSTEM_INTEGRITY.md](SYSTEM_INTEGRITY.md). In particular, use a positively
identified isolated project for destructive test flows.

## Verified state at the last implementation pass

The August verification passed the unit suite, strict TypeScript check,
production build, live Phase 4/5 checks, database invariants and authenticated
Ledger browser checks. The current suite passes 321 unit tests with 14
environment-dependent skips, frontend and browser-suite
TypeScript checks, and a production build. On 2026-09-20 its migration applied
cleanly to a positively identified disposable Supabase project; the isolated
contract harness passed 13/13 checks, including a real Gemini preview that did
not mutate the transaction or teach the durable merchant cache. Authenticated
rendered validation then covered a mixed bank/AI selection, protection and
impact presentation, keyboard focus wrapping and Escape, atomic apply and
grouped undo. The personal local database was not used or modified.

Gate 2 then reset only that positively identified disposable stack and imported
the then-five-file representative bank CSV corpus through the production staging,
categorisation and atomic-ingestion path: 793 transactions across 167 merchants,
with 137 bank-sourced and 656 AI-sourced rows. The final run left 6 rows needing
review, including 3 unresolved. A cache-bypassing fresh review sampled 676 rows
and returned 618 unchanged, 38 actionable suggestions and 20 protected bank
rows; it made no transaction changes and added no merchant-cache entries. Gate
2 found and fixed two defects: nullable Lifestyle subcategories could derive a
NULL `is_subscription` into a NOT NULL column, and Gemini confidence was not
required by the response schema, causing every answer to fall back to 0.5. The
full migration chain and Gate 2 harness passed after both repairs. The personal
local database remained untouched.

On 2026-10-01 the new `npm run test:golden` harness passed against a fresh,
positively identified disposable Supabase project on dedicated ports. It
replayed every migration, served the real Edge Functions, created both accounts
through the rendered workflow, imported the current 565-row Macquarie
transaction and 234-row Macquarie savings CSVs, exercised live categorisation,
matched 203 transfer links (202 review plus one automatic), confirmed the safe
200-row batch and remaining decisions, generated a fresh categorisation-review
preview, and asserted 799 source rows, two upload batches, final balances and
zero browser errors. It then deleted only its fixture tenant/user and stopped
the disposable stack. The personal database was neither targeted nor modified.

## Sensible next directions

Choose one of these deliberately; they represent different kinds of work rather
than a single mandatory sequence.

1. **Keep the golden pass as the release gate.** Run `npm run test:golden`
   after changes to migrations, ingestion, transfer review or categorisation.
   It now provides the repeatable confidence check that was previously missing.
2. **Classification review workflow — Gates 1 and 2 complete.** The Ledger
   now previews and applies fresh suggestions for an intentional selected set,
   safe unresolved rows, or session-navigable bounded all-eligible batches (each at most
   500 rows), with protected decisions, impact preview, atomic application and
   guarded undo. Its isolated migration/API/browser gate and original five-file,
   793-row representative CSV quality gate are green. Durable/resumable review
   runs that persist after leaving or refreshing remain deliberately deferred unless repeated bounded-batch usage
   justifies a new persistence contract. The contract is in
   [TAXONOMY_AND_LEDGER_PLAN.md](docs/plans/TAXONOMY_AND_LEDGER_PLAN.md).
3. **Ingestion hardening is complete.** A 5,000
   physical-source-row cap fails closed before browser staging, in the Edge
   Function and in atomic SQL; categorisation retains successful ≤300-merchant
   batches when a later request fails and flags only unresolved rows for
   review; imports resolve active global and tenant-custom category pairs
   before entering the atomic write. Isolated golden coverage proves the
   source cap/anchor/zero-write boundary, server batch cap and taxonomy
   isolation. The release gate verifies
   sequential partial-overlap/reconciliation, atomic rollback, connected
   cutover and saved-profile persistence; it also bounds a hung categorisation
   chunk and verifies project-scoped test-container cleanup. A forward
   security migration removes the legacy browser-direct transaction-mutation
   path. The unit/build/browser-typecheck gate, real-AI golden rerun and
   six-file (2,850-row, 605-merchant) Gate 2 corpus are green; the non-mutating
   fresh review made no transaction writes or merchant-cache changes. The
   implementation workflow, phased contract and isolated-test gates are in
   [INGESTION_HARDENING_PLAN.md](docs/plans/INGESTION_HARDENING_PLAN.md); the original
   audit remains in [INGESTION_REVIEW.md](docs/plans/INGESTION_REVIEW.md).
4. **Investment expansion.** Add parcel-level cost base/disposal accounting or
   another provider/instrument adapter. The Vanguard vertical slice is designed
   as an adapter boundary, so this extends an existing model rather than starts
   a parallel one.
5. **Product polish.** Recurring write-back is now live as durable
   account-scoped schedule overlays, stop/resume tracking, guarded undo and
   in-app reminder states. Annual multi-year cadence detection is now live
   through a bounded Annual-only evidence window; two matching renewals remain
   excluded early signals until a third confirms them. Remaining related scope
   is, only if needed, separately designed email/push notification delivery.
6. **Planning experience.** The deterministic Strategic Projections calculator
   is already shipped in Income (cash/net-worth trajectories, dated goals and
   temporary what-if comparisons). Phase 1 of its durable follow-up is now
   live: account-scoped, persisted goals with audited service-only mutation,
   archive/pause state and guarded undo. Phase 2 is now also live: each goal
   gets a durable baseline, with isolated saved comparison scenarios,
   one-off/bounded-monthly planning events, scenario archive/restore/duplicate,
   guarded undo and an opt-in active-recurring forecast input that avoids
   historical double counting. Phase 3 is now live: saved baseline-versus-
   comparison forecasting, monthly opening-to-closing reconciliations,
   accessible table fallback, and clear completeness warnings. A Dashboard
   goal summary remains intentionally deferred. Phase 4 is now live: the
   workspace reconciles the most recent completed, account-scoped month to
   its saved plan and supports a no-write keep-plan choice, an auditable
   baseline version/guarded undo, or a copied actual-review scenario. Its
   bounded delivery plan is
   [PLANNING_EXPERIENCE_PLAN.md](docs/plans/PLANNING_EXPERIENCE_PLAN.md).
7. **Legibility and density — implementation complete; visual sign-off remains.** Shared
   typography, spacing, outcome and data-table primitives are now in use across the planning,
   categorisation, recurring, ingestion, settings and authentication surfaces. Planning charts now
   use the available space of their adjacent decision panel rather than leaving an empty plot area.
   The remaining closure task is an owner-led authenticated visual pass at the documented
   breakpoints and themes, followed by a commit; it is not an unimplemented product feature. The
   completed remediation and ongoing review rules are in
   [LEGIBILITY_AND_DENSITY_PLAN.md](docs/plans/LEGIBILITY_AND_DENSITY_PLAN.md) and
   [DESIGN_REVIEW_CHECKLIST.md](docs/plans/DESIGN_REVIEW_CHECKLIST.md).
8. **Operation status and progress feedback — Phases 0–4 complete.** The app-wide asynchronous
   workflow inventory, truthful-progress/accessibility contract and review-only concept route are
   documented in [OPERATION_STATUS_PLAN.md](docs/plans/OPERATION_STATUS_PLAN.md). Shared primitives now back
   the real Ledger categorisation preview: it shows completed bounded merchant groups, a no-write
   guarantee, accurate close/retry language and inline apply/undo activity without changing review
   or mutation guarantees. CSV staging shows real categorisation-batch counts; atomic imports and
   investment writes remain named indeterminate stages; provider flows show saved page/row
   checkpoints; and transfer queues name bounded refresh work. Routine account, Ledger, planning,
   recurring and identity writes now add a named inline activity cue without changing their
   underlying mutation/undo behavior; selected data tiles use compact loading activity rather than
   bare loading paragraphs. A single signed-in persistent notice reads durable `sync_runs` records
   for provider work that continues safely across navigation, naming the affected account and only
   displaying persisted page/transaction/change checkpoints. Phase 5 verification is in progress:
   status/provider/reduced-motion tests and a delayed no-write/retry Ledger browser regression are
   implemented and typechecked, while execution of that browser test requires a separately
   identified isolated Supabase target. The remaining closure tasks are that isolated run, the
   owner-led authenticated visual review, and the concept-route disposition.
9. **Throttled Budget refresh wording (resolved in Phase 7, 14 December 2026).** Commit `96e53f2`
   on `codex/console-v2-closeout` updates `ConsoleBudgetNotices.tsx` to explain when Budget is
   waiting for its automatic retry and when the user can retry manually using `BudgetContext`'s
   existing `retry_after` timing, covered by unit and Console browser regressions without changing
   server enforcement or Classic wording.
10. **Intermittent frequency-preview failure (monitored, 14 December 2026).** The Budget release
   suite once stopped at `app/scripts/test-budget-m5-interactions.mjs:86`: after the test cleared
   the frequency preview's First budget Everyday field, it read `100.00` again. It happened in one of
   two full runs on the 6B-1 branch. A bounded baseline of four runs, two on `main` and two on the
   branch, didn't reproduce it, so whether it predates 6B-1 is not established. The owner accepted it
   as a verification exception for 6B-1. In both 6B-2 and Phase 7 (`5d49e75`, disposable target
   `halcyon-budget-m2-3dd017a997fd4d2e`), the original release assertion remained intact and passed
   in the 598-check isolated release run, and Console browser regressions retained blank and edited
   inputs through refresh, preview changes and a changed source revision across Desktop, Phone and
   WebKit. The earlier 6B-1 intermittent failure still has no established root cause, so continue
   watching for any repeat. See the plan's latest handoff and Phase 7 review for run results.

## First commands when resuming

```bash
# From the project root; read SYSTEM_INTEGRITY.md before doing anything destructive.
npx supabase start
npx supabase functions serve --no-verify-jwt --env-file supabase/.env.local

# In another terminal
cd app
npm test
npm run build
npm run test:golden  # self-provisions and tears down an isolated local stack
```

Run browser and live integration harnesses only against an isolated, explicitly
acknowledged target; their safety guard intentionally refuses the personal local
database.
