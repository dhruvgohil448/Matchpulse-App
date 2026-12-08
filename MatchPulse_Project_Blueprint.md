# MatchPulse — Live Cricket Scoring & Tournament Management

> **Every match. Every moment. Live.**
>
> Product requirements document (PRD), UI/UX specification, technical architecture, database design, and implementation roadmap.

**Version:** 1.0  
**Date:** 8 December 2026  
**Status:** Proposed implementation blueprint  
**Initial sport:** Cricket, including local, tennis-ball and box cricket  
**Platforms:** iOS, Android and responsive public web  
**Working name:** MatchPulse (name and trademark availability not checked)

---

## Table of contents

1. [Product vision](#1-product-vision)
2. [Scope and success criteria](#2-scope-and-success-criteria)
3. [Roles and administration](#3-roles-and-administration)
4. [User journeys](#4-user-journeys)
5. [Functional requirements](#5-functional-requirements)
6. [Scoring engine and cricket rules](#6-scoring-engine-and-cricket-rules)
7. [One-tap sharing and public live experience](#7-one-tap-sharing-and-public-live-experience)
8. [Design system and app theme](#8-design-system-and-app-theme)
9. [Screen-by-screen UI specification](#9-screen-by-screen-ui-specification)
10. [Animations, haptics and ball indicators](#10-animations-haptics-and-ball-indicators)
11. [Technology stack and architecture](#11-technology-stack-and-architecture)
12. [Real-time delivery and performance](#12-real-time-delivery-and-performance)
13. [Offline scoring and conflict handling](#13-offline-scoring-and-conflict-handling)
14. [Database and data model](#14-database-and-data-model)
15. [Backend API and event contracts](#15-backend-api-and-event-contracts)
16. [Google Forms integration](#16-google-forms-integration)
17. [Fixture generation and statistics](#17-fixture-generation-and-statistics)
18. [Security and privacy](#18-security-and-privacy)
19. [Repository structure and engineering conventions](#19-repository-structure-and-engineering-conventions)
20. [Testing and acceptance criteria](#20-testing-and-acceptance-criteria)
21. [Deployment and operations](#21-deployment-and-operations)
22. [Implementation roadmap](#22-implementation-roadmap)
23. [Prioritized development backlog](#23-prioritized-development-backlog)
24. [Launch checklist and future scope](#24-launch-checklist-and-future-scope)
25. [Technical references and assumptions](#25-technical-references-and-assumptions)

---

## 1. Product vision

MatchPulse is a mobile-first cricket scoring and tournament management platform built for local matches, society leagues, college tournaments, corporate leagues and box cricket events.

The platform must be useful for two people in particular: the person scoring the match and the person opening a WhatsApp link to watch it. A scorer should record ordinary deliveries with one tap; a spectator should see the updated score almost immediately without installing an app, logging in or refreshing a page.

It must support two independent modes:

- **Quick Match:** Create and score a single friendly or local match manually, without creating a tournament, registering a roster in advance or generating fixtures.
- **Tournament:** Manage registration, teams, fixtures, live matches, scorecards, standings, player statistics and results for a complete competition.

Both modes use the same scoring engine, public link infrastructure and viewer interface. A standalone match must not be treated as a hidden one-match tournament.

### Product principles

- **Speed first:** Scoring is the primary interaction. Do not place heavy analytics or animations in its critical path.
- **Open by default when published:** A public match can be watched on supported Android and iOS browsers with no account or installation.
- **Administrator control:** Authorized administrators can correct scores, players, fixtures, rules and results, while preserving a record of changes.
- **Minimal steps:** Quick match creation, scoring and sharing must require as little data entry as possible.
- **One authoritative score:** All devices consume the same server-confirmed match state.
- **Cricket-aware:** Model legal balls, extras, wickets, innings and configurable local rules rather than simply incrementing a total.
- **Mobile-first:** Large touch targets, readable score typography, sunlight-friendly colors, low network overhead and reliable reconnect behavior.

### Problem statement

Local cricket is frequently managed through paper scorecards, spreadsheets, chat messages and separate registration forms. Organizers manually update scores, schedule matches and calculate statistics. Spectators have to ask for updates, and correcting an old delivery may create inconsistent totals. MatchPulse centralizes this workflow and publishes a single trustworthy live scoreboard.

## 2. Scope and success criteria

### 2.1 MVP scope (P0)

| Feature | Required outcome |
|---|---|
| Quick Match | Create a single match with manual team names and optional player names; score it immediately |
| Tournament management | Create a tournament, assign teams and generate or manually edit fixtures |
| Registration | Built-in registration and Google Form submission import with deduplication |
| Scorer app | Cross-platform iOS/Android scoring with ball-by-ball history, extras, wickets, undo and edit |
| Admin console | Manage match settings, rosters, innings, corrections, access, publication and result overrides |
| Live links | One Share Live button; stable HTTPS URL; opens publicly on mobile web |
| Live synchronization | Server-authoritative push updates to web viewers and native viewers, with resync fallback |
| Scorecard | Batting, bowling, extras, fall of wickets, overs, current partnership and result where data is available |
| Viewer animations | Small boundary, wicket, six, milestone and correction feedback without blocking updates |
| Standings | Points and net run rate where appropriate to configured competition rules |
| Network resilience | Local scorer queue, clear pending status, reconnect recovery and duplicate prevention |
| Theme | Responsive light/dark interface and accessibility support |

### 2.2 After MVP (P1/P2)

Stadium display mode, QR posters, detailed player profiles, advanced analytics, native deep links, push notifications, iOS Live Activities, multilingual UI, advanced fixture optimization, multi-organizer organizations, branded tournaments, exports and support for other sports. QR generation and basic result exports can be moved into MVP if capacity permits.

Do not prioritize AI, video streaming, player auctions, payments or social networking until the scoring and sharing experience is dependable.

### 2.3 Measurable targets

These are proposed launch targets, not measured guarantees. Measure on representative Android and iOS devices using Wi-Fi, 4G and poor-network simulations.

| Metric | Proposed target |
|---|---|
| Tap to local scorer feedback | p95 ≤ 100 ms |
| Tap to confirmed server acknowledgement | p95 ≤ 500 ms on a healthy regional connection |
| Scorer tap to visible update on an already-connected viewer | p95 ≤ 1 second; p99 ≤ 3 seconds under baseline load |
| Viewer receives update to UI paint | p95 ≤ 100 ms |
| Public page LCP | p75 ≤ 2.5 s on representative mobile 4G |
| Initial public-route JS budget | Aim ≤ 200 KB compressed, measured per route |
| Baseline load test | 10 simultaneous matches × 100 viewers; 1,000 viewers on a hot match in a separate test |
| Score correctness | Zero accepted duplicate events, zero silently lost acknowledged events, deterministic replay |
| Reconnect behavior | Latest committed snapshot restored automatically; gaps detected and recovered |
| Share flow | One tap to invoke share sheet once a match is publishable; no manual URL copying needed |
| Accessibility | WCAG 2.2 AA as a web target; native screen reader and dynamic type testing |

Offline scoring cannot produce immediate remote updates until connectivity returns. Mobile OSs can suspend background apps and browser tabs, so no promise of continuous background real-time updates; resync on resume.

## 3. Roles and administration

| Capability | Owner/admin | Assigned scorer | Captain (later) | Public viewer |
|---|---|---|---|---|
| Create quick match / tournament | Yes | If granted | No | No |
| Manage teams, players, rules and fixtures | Yes | Match roster setup if granted | Own team if enabled | No |
| Start, pause or resume scoring | Yes | Assigned match | No | No |
| Add deliveries and undo/edit deliveries | Yes | Assigned match | No | No |
| Override score, innings, result or standing | Yes, audited | No | No | No |
| Reopen a completed match | Yes | No | No | No |
| Assign or revoke scorer | Yes | No | No | No |
| Publish, unpublish or rotate share link | Yes | Publish/share if granted | Share public link | Share public link |
| View score and public stats | Yes | Yes | Yes | Yes, no login |
| View private registration data | Authorized admin | Only necessary roster fields | Limited | No |

### 3.1 Full administrator control

The admin must be able to edit any **business-level** entity within their own tournament or match:

- Names, logos, team assignments, player identities, playing XI, batting order and captains.
- Match date, venue, toss, teams, format, overs, bowler limit, playing rules and status.
- Any delivery, runs, extras, wickets, dismissed player, bowler and strike information.
- Innings totals, overs, target, result, points, penalty runs and manual adjudications.
- Fixture order, qualification, bracket advancement, scorer access, visibility and share links.
- Cancel, archive, restore, reset or reopen matches; merge duplicate player registrations.

Admin power is not a license to overwrite internal IDs, erase the audit trail, bypass authorization or silently invalidate the scoring model. Provide a dedicated **Admin → Corrections** workflow:

1. Select the event or field to change.
2. Show current value, proposed value and reason field.
3. Validate impact and preview recalculated scores and dependent matches/standings.
4. If downstream player assignments or innings outcomes become invalid, require repair or a clearly documented override.
5. Commit atomically, increase match version and broadcast a correction to viewers.
6. Store before/after values, actor, timestamp, reason and revision.

For ordinary scoring mistakes, allow a simple undo without requiring a lengthy reason. For result overrides, rules changed mid-match, resetting a score, or destructive operations, require explicit confirmation and reason. Completed matches can be reopened only by an admin. If a match feeds a knockout bracket with a downstream match already played, flag the bracket inconsistency for admin resolution rather than silently replacing participants.

### 3.2 Quick-score vs detailed-score mode

An administrator may directly set a scoreboard total when an existing game is joined late or a paper scorecard is being imported. This is a structured `MANUAL_SCORE_ADJUSTMENT` or starting snapshot, not a fake ball-by-ball history. Mark incomplete player statistics as unavailable or partial. Offer reconciliation into full event history later. Never invent batting or bowling figures from a total alone.

## 4. User journeys

### 4.1 Create a standalone match in seconds

```mermaid
flowchart TD
    A[Open app] --> B[Tap Quick Match]
    B --> C[Enter two team names and overs]
    C --> D{Detailed scorecard?}
    D -->|Yes| E[Add players manually or select saved roster]
    D -->|No| F[Start quick-score mode]
    E --> G[Select batting team and opening players]
    F --> H[Start scoring]
    G --> H
    H --> I[Tap Share Live]
    I --> J[Native share sheet opens]
    J --> K[WhatsApp or any other sharing destination]
    K --> L[Anyone opens HTTPS link and watches live]
```

Required setup fields: Team A, Team B and overs per innings (or an explicit unlimited/custom format). Provide sensible defaults such as 6-ball overs, 10 overs per innings and 1 run each for wide/no-ball. Optional: venue, match title, toss winner, decision, player names, team colors, match date, scoring rules and existing scoreboard values.

Detailed scoring asks for striker, non-striker and bowler at the appropriate time. Quick scoring permits unnamed players and hides unavailable statistics. The admin can add names later and link them to earlier events where they have sufficient information.

### 4.2 Tournament journey

```mermaid
flowchart LR
    A[Create tournament] --> B[Register players]
    B --> C[Approve and assign teams]
    C --> D[Generate or edit fixtures]
    D --> E[Assign scorer]
    E --> F[Score match]
    F --> G[Publish results]
    G --> H[Update standings and bracket]
```

A tournament match may reuse registered rosters. A match can also be added manually to a tournament, without regenerating all fixtures. Standalone matches remain independent unless an administrator explicitly imports or associates them with a tournament and resolves scoring/rules compatibility.

### 4.3 Spectator journey

Open WhatsApp group → tap match URL → public score appears immediately from current snapshot → realtime subscription connects → score changes automatically → boundary/wicket indicators animate → open scorecard/overs → share the same link → see final result after match completion.

No permission prompt, download banner, signup wall or mandatory app installation. Optionally offer a dismissible Open in App action later.

## 5. Functional requirements

### 5.1 Account and home

- Admin/scorer signs in using an email/password or OTP-based flow; public viewers never require account creation.
- Home shows Quick Match, Create Tournament, current matches, scheduled matches and recent results.
- Resume active scoring from the last persisted state; restore pending local events on restart.
- Search matches and tournaments; filter by live, upcoming and completed.
- Saved teams and player templates reduce setup time for repeat games.

### 5.2 Standalone match

- Create, edit, duplicate, cancel and archive a match without `tournament_id`.
- Add custom team/player names inline; do not require every participant to register an account.
- Configure overs, batting team, local rules, date, venue and publication visibility.
- Choose Quick Score or Detailed Score at setup; quick-score upgrade must preserve partial-data status.
- Record runs, wickets, extras, innings, manual scoreboard adjustments and result.
- Assign or transfer scoring control; keep a stable share URL across innings and ordinary corrections.
- View history, correct prior events, export or share result.

### 5.3 Tournament

- Draft/open/close registration; import Google Form responses; create registrations manually.
- Approve, reject, merge and assign players; manage teams and playing squads.
- Support round robin, knockout, groups + playoffs and custom fixtures.
- Assign time slots, grounds, scorers, team lineups and per-match overrides when rules allow.
- Publish public tournament page with fixtures, live matches, standings, results and public player stats.
- Automatically compute results and standings for finalized matches; allow audited admin adjustments.
- Archive tournament and export scorecards/standings. Avoid hard deletion of completed records by default.

### 5.4 Match status model

| Status | Behavior |
|---|---|
| `DRAFT` | Editable setup; not publicly visible unless intentionally published as upcoming |
| `SCHEDULED` | Ready for play; public page shows upcoming time if published |
| `LIVE` | Accept scoring events |
| `PAUSED` | Pause scoring; display reason, allow admin corrections |
| `INNINGS_BREAK` | Close innings; prepare next innings |
| `COMPLETED` | Final result and scorecard; scoring locked until admin reopens |
| `ABANDONED` / `CANCELLED` | Display explanation and no-result handling where applicable |

Publication status (`PRIVATE`, `UNLISTED`, `PUBLIC`) is separate from match status. Default new matches to private until a deliberate publish/share action. Unlisted means accessible to anyone with the link, not confidential. Public matches may appear in public tournament listings; unlisted ones do not appear in discovery. Admin can unpublish, which must revoke ongoing live access as well as future reads within the documented revocation window.

## 6. Scoring engine and cricket rules

### 6.1 Core interactions

Common runs `0 1 2 3 4 5 6` use direct buttons. Wide, no-ball, wicket and other extras open a small sheet only when more detail is needed; use a rapid default +1 action for standard wide/no-ball. Provide `Other` for unusual run values, penalties or local rules. Actions include Undo, Edit Ball, Change Bowler, Change Batter, Swap Strike, Pause, End Innings, Adjust Score and Finalize Match.

Show a wicket selection sheet with dismissal type, dismissed batter, credited bowler where applicable and new batter. Run-out must support completed runs and selection of the actual dismissed batter. The engine must handle legal/illegal deliveries and dismissal restrictions rather than treating all wicket events alike.

### 6.2 Rules and configuration

| Rule | Default / supported behavior |
|---|---|
| Balls per over | 6; configurable before play for local formats |
| Overs per innings | Configurable, e.g. 5/6/8/10/20/50 |
| Wide and no-ball | Default one penalty run; not legal deliveries in standard format |
| Byes / leg byes | Team extras, not batter runs; valid delivery accounting |
| Wickets | End innings when no eligible batting pair remains, subject to configured format |
| Strike rotation | Derived from runs actually completed and over transition, with rule-aware dismissal handling |
| Bowler change | Prompt at over boundary, enforce applicable limits and consecutive-over rules |
| Chase | Target normally first innings total + 1; finalize when valid winning event occurs |
| Free hit | Rule-set option; permitted dismissals enforced when enabled |
| Ties | Tie, shared points or separate super-over innings, according to configured rules |
| Local rules | Last batter stands, retirement, custom boundaries, maximum players, wide/no-ball scoring variants |

Version the ruleset and snapshot it on each match. Rule changes after play require admin review and replay or an explicit adjudication. Rain-shortened matches, DLS and complex competition-specific calculations are out of initial scope; permit an audited revised target/manual result without claiming an automated DLS implementation.

### 6.3 Authoritative computation

Represent each accepted scoring action as a typed event and compute a deterministic projection. Keep independent `legal_balls` and display overs as quotient/remainder (8.4 overs is 52 balls for 6-ball overs, not 8.4 decimal overs). Track:

- Team runs, wickets, legal balls, extras by type, innings status, target and remaining runs/balls.
- Batter runs, balls faced, boundaries, dismissal, current striker and non-striker.
- Bowler legal deliveries, runs conceded, wickets, economy and maidens, under chosen rules.
- Partnerships, fall of wickets, current over, recent deliveries and run rates.

Use integer fields for runs and balls. Derive run rates as `runs * ballsPerOver / legalBalls` only when denominators are nonzero. Round only for display. For no-balls and wides, distinguish runs off bat, extras and actual completed runs; do not rotate strike based on total penalty runs. Distinguish a boundary four/six from four/six total runs achieved through running or extras.

### 6.4 Implementation model

Use a pure shared TypeScript package for domain rules, validation and projection functions. The backend owns final validation and writes; the mobile app may use the same rules package for optimistic display. Start with standard limited-overs rules and a documented subset of local variations. Every supported ruleset requires fixtures/golden tests.

```ts
type MatchCommand =
  | { type: 'RECORD_DELIVERY'; delivery: DeliveryInput }
  | { type: 'UNDO_DELIVERY'; targetEventId: string }
  | { type: 'CORRECT_DELIVERY'; targetEventId: string; replacement: DeliveryInput; reason?: string }
  | { type: 'SELECT_BATTER'; playerId: string; role: 'striker' | 'nonStriker' }
  | { type: 'SELECT_BOWLER'; playerId: string }
  | { type: 'START_INNINGS'; battingTeamId: string }
  | { type: 'END_INNINGS'; reason: string }
  | { type: 'MANUAL_SCORE_ADJUSTMENT'; adjustment: ScoreAdjustment; reason: string }
  | { type: 'FINALIZE_RESULT'; result: MatchResult; reason?: string };
```

Commands are proposals, not proof that the score changed. The server authenticates actor, checks active scorer lease, expected version and rules, appends immutable events/revisions, computes snapshot and commits before reporting success. Corrections retain the original event and reference the replacement or void operation. Rebuild affected innings and subsequent state; preview and repair invalid downstream player or innings references rather than pretending any edit can be replayed without consequences.

## 7. One-tap sharing and public live experience

### 7.1 URL design

Use ordinary HTTPS URLs, never an app-only URL scheme, as the primary sharing mechanism.

```text
https://matchpulse.example/live/m_8qx3r2k9vn
https://matchpulse.example/t/premier-league-2026
https://matchpulse.example/scoreboard/m_8qx3r2k9vn
```

These are placeholders; a production domain must be registered and configured. Use an opaque, high-entropy public identifier generated server-side. It is a lookup key, not an admin credential. Keep it stable from scheduled to live to completed. A separate administrative action can rotate or revoke the link. Public URLs must never include scorer access tokens or private player data.

### 7.2 Share Live button

Always visible at the top of a live scorer screen and match details. On first tap, if actor may publish, call an idempotent publish endpoint that creates or returns the existing share URL. Return URL only after public snapshot availability is confirmed. Open the native iOS/Android share sheet immediately. Subsequent taps use the same valid URL; recheck if publication state changed. Disable duplicate in-flight requests. If initial publication fails, show a retry action, not a broken URL.

Sample message:

```text
🏏 Titans XI vs Warriors XI
Watch the live score and ball-by-ball updates:
https://matchpulse.example/live/m_8qx3r2k9vn
```

React Native share implementation sketch (platform-tested behavior required):

```ts
import { Share, Platform } from 'react-native';

async function shareLive(matchId: string) {
  const match = await ensurePublished(matchId);
  const url = match.publicUrl;
  const title = `${match.teamA} vs ${match.teamB}`;
  const message = `${title}\nWatch the live cricket score:`;
  await Share.share(
    Platform.OS === 'ios'
      ? { message, url }
      : { message: `${message}\n${url}`, title }
  );
}
```

Some recipient apps handle native URL and text fields differently; test the complete flow with WhatsApp, Messages, Telegram and copy-to-clipboard on real devices. Include a Copy Link fallback and a dedicated QR option in P1. No direct WhatsApp group posting without user selection/authorization; the OS share sheet lets the user choose the destination.

Public web uses the Web Share API when available and Clipboard API fallback; provide a selectable URL when either is unavailable. The browser user also sees a Share button.

### 7.3 Viewer requirements

- Opens in Safari on iOS, Chrome on Android, WhatsApp's in-app browsers and ordinary desktop browsers.
- No signup, app install or manual refresh; works with an ordinary browser session.
- Provide a server-rendered or promptly fetched current score snapshot so the first visible score does not depend on successful WebSocket connection.
- Live header includes match status, teams, batting score, overs, innings and a visible last-updated/reconnecting indicator.
- Show scorecard, ball history, batting/bowling summaries, chase equation, recent overs and match information.
- Viewer cannot edit scoring or see private registration details.
- After completion, same URL displays final result; no unnecessary live polling/subscriptions after final state unless checking for a reopen or correction.
- Corrected events update the score immediately without replaying misleading old celebrations.
- Metadata: match title, teams, competition and stable Open Graph image for attractive WhatsApp previews. Chat previews may be cached and are not real-time scoreboards; the opened page is live.
- Support browser foreground recovery, link sharing, loading, unpublished/invalid match page and network errors.

### 7.4 Native viewers and deep linking

MVP: both native platforms can open the public URL; installed users can also select public live matches inside the app. Use the same snapshot/event protocol everywhere. The browser remains the universal fallback even if no app is installed.

P1: configure iOS Universal Links and Android App Links using the production domain, AASA and `assetlinks.json`, native entitlement/intent settings, and Expo Router route mapping. A verified link may open an installed app directly depending on OS/browser behavior; web fallback must remain functional.

## 8. Design system and app theme

### 8.1 Creative direction — Stadium Minimal

A premium sports interface: clear numerical typography, compact score cards, soft rounded corners, calm surfaces and a restrained emerald accent. The screen should be usable in daylight at a cricket ground, not merely attractive in a design mockup. No heavy gradients, excessive shadows, glassmorphism or animated backgrounds. Use motion to communicate events, not decorate every screen.

### 8.2 Color tokens

| Token | Light | Dark | Usage |
|---|---|---|---|
| `background` | `#F5F7F6` | `#0D1312` | Main screen |
| `surface` | `#FFFFFF` | `#161E1C` | Cards, sheets |
| `surfaceAlt` | `#E9EFEC` | `#202C28` | Secondary surfaces |
| `textPrimary` | `#101B17` | `#F2F7F4` | Main text, score |
| `textSecondary` | `#4C6057` | `#A9BDB4` | Supporting text |
| `border` | `#D6E1DB` | `#35463D` | Dividers and outlines |
| `accent` | `#096A49` | `#46D49B` | Primary actions, boundaries |
| `onAccent` | `#FFFFFF` | `#09291C` | Text on accent buttons |
| `scoreHero` | `#102D24` | `#102D24` | Score hero background |
| `onScoreHero` | `#F6FFF9` | `#F6FFF9` | Hero text |
| `danger` | `#B42332` | `#FF828B` | Wickets, destructive actions |
| `warning` | `#91520D` | `#F8BE64` | Pending, network warnings |
| `six` | `#5745A6` | `#BAACFF` | Six event accent |
| `info` | `#175AB5` | `#8DBBFF` | Corrections and information |

These are proposed tokens; verify contrast for each actual foreground/background pair, including disabled and selected states. Never depend only on color to express a wicket, live status, pending update or error. Allow system/light/dark theme selection; use the same semantic tokens in native and web apps. Teams may have custom colors for logos or stripes, but cannot change semantic status colors or impair readability.

### 8.3 Typography, spacing and shape

- Use system fonts on mobile (SF family on iOS, Android system family) and a compact system font stack on web. Optionally use Inter later if the font-loading budget permits.
- Hero score: 44–56 pt/px, bold, tabular numbers; compact score card 28–32; titles 20–24; body 15–17; supporting text 12–14. Respect dynamic font scaling and avoid clipped score lines.
- Use a 4-unit spacing system: 4, 8, 12, 16, 20, 24, 32, 40. Screen horizontal padding 16; cards 12–16; radius 12–16; pills fully rounded.
- Interactive minimum 44×44 pt on iOS and 48×48 dp on Android; main scoring buttons approximately 56–64 high. Ensure controls remain reachable with one hand and account for safe areas.
- Icons: consistent outline set, with text labels for essential actions. Keep score numerals stable while updating.
- Use a sticky live header on viewer routes; avoid a fixed-height scoreboard when large text is enabled.

### 8.4 Ball indicator language

| Event | Chip label | Treatment |
|---|---|---|
| Dot | `0` | Neutral surface, clear outline |
| Ordinary runs | `1`, `2`, `3`, `5` | Neutral with high-contrast numeral |
| Boundary four | `4` | Emerald with explicit boundary label in accessible text |
| Boundary six | `6` | Purple accent with explicit six label |
| Wicket | `W` | Red accent and wicket label |
| Wide | `Wd`, `Wd+2` | Amber/neutral, distinct text |
| No-ball | `Nb`, `Nb+4` | Amber/neutral, distinct text |
| Byes / leg byes | `B1`, `LB2` | Neutral with text label |
| Correction | `Edited` marker | Blue indicator, replaces old chip |
| Pending local delivery | Clock icon + label | Dashed outline; scorer only |

An over groups by **legal** balls, so its visual row may contain more than six delivery chips. Use a wrapping list or horizontal scrolling, not a fixed six-slot assumption. A wicket with runs or an extra with a boundary needs a compound accessible label and may use a secondary indicator.

## 9. Screen-by-screen UI specification

### 9.1 Navigation

Native bottom tabs: Home, Matches, Tournaments, Profile. Put a prominent Quick Match button on Home and an entry point to create a tournament. Scoring is a dedicated full-screen workflow rather than another tab. Public web has no mandatory account/navigation shell; match view uses Live, Scorecard, Overs and Info tabs. Tournament web has Fixtures, Standings, Teams and Stats.

| Screen | Main elements / states |
|---|---|
| Sign in | Email/OTP, validation, network state; no public viewer login |
| Home | Quick Match, Create Tournament, live cards, resume scoring, recent results |
| Quick Match setup | Team names, format, optional roster, toss/rules, start action |
| Tournament setup | Name, logo, format, rules, dates, registration mode |
| Registrations | Search/filter, pending/approved, duplicates, import status |
| Teams and roster | Add/edit players, assign captains and teams, bulk selection |
| Fixtures | List/calendar, generation preview, manual edits, conflict warnings |
| Match setup | Playing teams/players, toss, scoring mode, rules, assign scorer |
| Scorer | Score, balls, batting/bowling, fast keypad, undo, share, sync status |
| Wicket / extras sheet | Contextual form with defaults and rule validation |
| Correction screen | Ball history, replacement details, preview, reason, apply |
| Admin console | Match settings, overrides, reopen, permissions, publication, audit |
| Public match page | Live score, chase, recent balls, commentary, scorecard, share |
| Tournament public page | Live and upcoming cards, results, standings, public stats |
| Match result | Winner/margin, scorecards, key figures, share result |
| Settings | Theme, accessibility, account, scorer preferences |

All data screens must support loading/skeleton, empty, error, offline/stale and success states. Avoid full-screen loaders during ordinary scoring and viewer updates.

### 9.2 Scorer wireframe (portrait)

```text
┌──────────────────────────────────────┐
│ ‹ Match 04      ● LIVE   [Share Live] │
│ Titans XI vs Warriors XI     ⋯ Admin │
├──────────────────────────────────────┤
│               86/2                   │
│         8.4 / 10 overs • 1st innings │
│     CRR 9.92         8 balls left    │
├──────────────────────────────────────┤
│ BATTER                  R   B    SR  │
│ A. Sharma *            42  25 168.0  │
│ R. Patel               28  19 147.4  │
│ BOWLER: D. Shah        2.4–0–22–1    │
│ THIS OVER      [1] [Wd] [0] [4] [1]  │
├──────────────────────────────────────┤
│ [ 0 ]    [ 1 ]    [ 2 ]    [ 3 ]    │
│ [ 4 ]    [ 5 ]    [ 6 ]    [ W ]    │
│ [ Wide +1 ]       [ No-ball +1 ]     │
│ [ Byes / LB ]     [ Other / Penalty ]│
│ [ ↶ Undo ] [ Edit ] [ More actions ] │
│ ✓ Synced • version 83                │
└──────────────────────────────────────┘
```

Illustrative values only. Keep the scoring controls fixed near the bottom and enable the summary region to scroll on small devices. Disable invalid actions with explanatory feedback. Do not block the keypad on every network round trip: maintain a local queue and clearly separate pending vs confirmed score.

### 9.3 Public viewer wireframe

```text
┌──────────────────────────────────────┐
│ MatchPulse       ● LIVE      [Share] │
│ Premier Cricket League • Match 04    │
│ TITANS XI             WARRIORS XI    │
│ 86/2 (8.4)            Yet to bat     │
│             1st innings              │
│ CRR 9.92    Updated just now         │
│ [1] [Wd] [0] [4] [1]                 │
├──────────────────────────────────────┤
│ Live      Scorecard     Overs   Info │
│ A. Sharma*     42 (25)               │
│ R. Patel       28 (19)               │
│ D. Shah        2.4–0–22–1            │
├──────────────────────────────────────┤
│ 8.4    1 run                         │
│ 8.3    FOUR — A. Sharma              │
│ 8.2    Dot ball                      │
│ ...                                  │
└──────────────────────────────────────┘
```

On the chase show target, needed runs, balls remaining and required run rate. On final state show a prominent result. Public scorecards for quick-score matches must omit unknown player details and clearly identify partial stats. On wider displays, use a centered max-width content area or two-column scorecard; no sideways overflow on mobile.

## 10. Animations, haptics and ball indicators

Motion is a small, deliberate layer on top of the score state. Do not delay or hide the new score while an animation is running. Only verified new events may trigger spectator celebrations. Prefer native transform/opacity animations or CSS transitions and avoid video, large Lottie files or layout-thrashing effects in MVP.

| Event | Viewer effect | Suggested duration | Scorer feedback |
|---|---|---|---|
| Normal delivery | Score crossfade/number change and new chip slide/fade | 120–180 ms | Subtle selection haptic |
| FOUR boundary | Emerald pulse around scorecard, small FOUR pill | 300–450 ms | Light impact |
| SIX boundary | Short purple/ring expansion, SIX pill | 350–500 ms | Medium impact |
| WICKET | Red outline pulse and WICKET label; no full-screen flash | 300–450 ms | Distinct medium/notification haptic |
| Wide/no-ball | Amber chip highlight, clear label | 150–220 ms | Light feedback |
| Fifty/hundred | Compact milestone banner where stats are known | 500–800 ms | Optional |
| Match end | Result banner fade/slide, restrained celebratory effect | 400–700 ms | Optional success feedback |
| Correction | Blue `Score corrected` label, update old chip | 180–250 ms | Confirmation |
| Reconnect / initial load | Render latest state directly | No historical celebrations | None |

### Animation orchestration

- Derive celebrations from authoritative event metadata, not by comparing numeric totals (an added four does not necessarily mean a boundary).
- Track highest displayed `version` and last animated event ID. Duplicate or old messages must not retrigger animations.
- If multiple updates arrive close together, update score to the newest version immediately, collapse visual effects and preserve all ball entries in history. Do not queue a long celebration backlog.
- Corrections, undo, snapshot loads and reconnect catch-up should not play old FOUR/SIX/WICKET effects.
- Honor `prefers-reduced-motion` on web and native accessibility reduced motion; replace moving effects with labels and subtle static highlights. Avoid flashing. Screen reader announcements must be concise and not overwhelm users; use a polite live region for updates.
- Haptics are optional in scorer preferences and device-dependent; never assume a mobile browser can vibrate or play sound. Viewer sound is off by default and not required.

## 11. Technology stack and architecture

### 11.1 Recommended stack

| Layer | Choice | Rationale |
|---|---|---|
| Native app | React Native + Expo + Expo Router + TypeScript | Shared iOS/Android code, navigation and native share sheet |
| Public viewer and admin web | Next.js App Router + TypeScript | Fast public routes, server-rendered metadata and mobile-first web |
| Styling | Shared semantic token package; NativeWind or RN StyleSheet; Tailwind/CSS on web | Consistent identity, choose one native styling strategy |
| Animation | React Native Reanimated on native, CSS on web | Lightweight event feedback |
| Server state | TanStack Query plus explicit realtime subscription store | Query caching and controlled snapshot reconciliation |
| Local scorer state | Small Zustand store or reducer; SQLite durable outbox | Fast scoring and recovery |
| Backend | Supabase Postgres, Auth, database functions/RPC; Edge Functions for webhooks/API orchestration | Managed relational database, transactions, authorization |
| Realtime | Supabase Broadcast, server-originated messages | Match-scoped push fanout |
| Validation | Zod + shared TypeScript domain rules | Validate external payloads and reuse domain types |
| Native share | React Native Share; Web Share + copy on web | Universal HTTPS link |
| Registration | Google Apps Script installable form-submit trigger and native form | Automatic player imports |
| Hosting | Vercel (web), Supabase (database/realtime), EAS build (native) | Simple managed deployment; choose nearby available regions |
| Observability | Structured logs, error monitoring, synthetic and load testing | Measure correctness and latency |
| Testing | Vitest/Jest, React Native Testing Library, Playwright, Maestro/Detox where suitable | Domain, UI, browser and native tests |

Use the latest compatible stable versions at implementation time, pin lockfiles, and do not guess version numbers. Do not build a separate Node/Socket.IO cluster and Supabase realtime simultaneously for MVP. Introduce a dedicated Node backend or fanout broker only if measured limits, operational needs or cost justify it.

### 11.2 System architecture

```mermaid
flowchart TD
    S[Expo iOS / Android scorer] --> Q[Optimistic state + SQLite outbox]
    Q --> A[Authenticated scoring command endpoint]
    G[Google Forms] --> GS[Apps Script webhook]
    GS --> R[Registration ingestion endpoint]
    A --> TX[Transactional scoring service / RPC]
    R --> DB[(PostgreSQL)]
    TX --> DB
    DB --> SN[Sanitized versioned public snapshot]
    SN --> B[Server-originated realtime Broadcast]
    SN --> W[Public snapshot API / Next.js page]
    B --> V[Public web viewers]
    B --> N[Native viewers]
    W --> V
    W --> N
    DB --> D[Admin dashboard / statistics]
```

The database is authoritative. Prefer a database-triggered broadcast on an allowlisted public projection, with transaction commit semantics verified in integration tests. If a separate service publishes, use a transactional outbox and retry worker so a committed score is recoverable even if the broadcast step fails. Do not publish directly from the scorer's phone. All admin and scorer updates use the same command pipeline.

Keep ordinary score updates small; update the current snapshot, recent deliveries and relevant player figures in the transaction. Rebuild more expensive tournament-wide analytics asynchronously with a version guard, except result/standing changes that require a consistent transaction or explicit recalculation state.

### 11.3 Realtime authorization design decision

Recommended MVP: use private match-scoped Broadcast channels. Provide a lightweight public viewer session endpoint that requires no user signup, validates the published match and issues a short-lived, receive-only session/token for the topic (using a supported Supabase JWT/auth integration verified against the chosen version). Enforce receive policy and deny viewer writes. Keep actor/scorer authentication separate. If implementing this token approach proves impractical, a deliberately public, sanitized server-only stream with robust publication/revocation controls is a possible alternative; do not expose raw database changes or accept viewer-originated authoritative messages. Validate provider behavior before committing to that alternative.

Public link access does not mean database tables are publicly writable. For unpublish/link rotation, invalidate snapshot access and stop publishing on the old channel; publish a revocation control message where possible, remove prior link mapping and use short-lived sessions plus revalidation on resume. A public score already copied by someone cannot be made private retroactively.

## 12. Real-time delivery and performance

### 12.1 Critical path

```mermaid
sequenceDiagram
    participant S as Scorer app
    participant A as Command API
    participant D as PostgreSQL transaction
    participant R as Realtime service
    participant V as Public viewer
    S->>S: Tap 4, persist queue, optimistic render
    S->>A: Command + clientEventId + expectedVersion
    A->>D: Auth, lease, validate, append event, update projection
    D-->>A: Commit version 84
    A-->>S: Accepted snapshot/version 84
    D-->>R: Committed public update version 84
    R-->>V: Match update version 84
    V->>V: Apply latest score immediately, animate FOUR if appropriate
```

Acknowledgement and Broadcast may arrive in either order after commit. Neither client should assume they arrive in a specific order. Apply updates monotonically by version; all scoring, corrections and other public-visible mutations increment the public revision. Define a single version stream per match (or separate command and public stream versions with an explicit mapping; MVP uses one public-visible revision counter and does not increment it for purely private edits).

### 12.2 Snapshot and subscription handshake

1. Render the initial server snapshot at version `v` if available.
2. Start realtime subscription and buffer messages until a subscribed acknowledgement.
3. Fetch an authoritative snapshot again after subscribing to close the fetch/subscribe race.
4. Apply that snapshot if newer; drain buffered messages in version order.
5. Ignore versions `<= currentVersion`; apply the next version if payload is complete and valid.
6. If a gap or invalid payload appears, fetch latest snapshot and relevant ball history; never wait indefinitely for a lost message.
7. Repeat resync on reconnect, browser visibility change, app foreground and periodic sanity check.

If the subscription cannot be established, use adaptive polling (e.g. every 3–5 seconds while foregrounded and live, with backoff and jitter). On healthy realtime connections, periodic checks can be less frequent (e.g. 30–60 seconds), balancing recovery and cost. Use conditional requests/ETags where feasible. WebSocket messages are an acceleration mechanism, not the sole durable source of truth. Completed matches can use lower-frequency revalidation or no live stream until reopened, depending on chosen product policy.

### 12.3 Payload strategy

Broadcast compact versioned public snapshots or deltas containing the new score, innings status, recent chips, current batters/bowler, latest event descriptor and timestamps. Never send private mobile numbers, notes, auth tokens or full event history per delivery. Keep target payload roughly 1–3 KB for routine updates, verify actual wire size. Fetch long scorecards and history separately, using version-aware invalidation and pagination. A scorecard viewed during live play must refresh consistently when affected by changes.

### 12.4 Latency and scaling plan

- Choose database/API/realtime region close to the expected audience where supported (initial audience: India). Test from actual target devices; avoid unnecessary cross-region API hops.
- Maintain an existing match-scoped connection; no new socket per delivery. Subscribe only to the matches being viewed.
- Avoid polling when healthy push is available; cache static UI assets on CDN, compress and lazy-load nonessential modules.
- Keep database transactions short with indexes and row-level locking; do not perform external network I/O inside the scoring transaction.
- Use incremental projections for regular deliveries; replay on corrections; make expensive recalculations visible and test their worst case.
- Keep public read endpoints and websocket/session issuance rate-limited without blocking normal match audiences behind shared network IPs. Watch concurrent connections, messages, egress, CPU, DB connection limits, slow queries and cost.
- Load-test a hot match independently from total viewers: 1 update/ball × 1,000 subscribers creates approximately 1,000 delivered messages, before reconnects or overhead. Verify current provider limits and plan pricing before launch.
- Capture client tap timestamp, server receive/commit timestamp, broadcast publish/receive and UI paint timing. Use synchronized test clocks or round-trip estimates for cross-device measurements; trace by event ID/version. Report p50/p95/p99.
- If baseline targets fail, profile region, API overhead, transaction execution, fanout and rendering in that order. Only then consider an external realtime broker, Redis or dedicated service.

## 13. Offline scoring and conflict handling

### 13.1 Durable local outbox

Persist each local command in SQLite before treating it as recoverable. Fields: client event UUID, match ID, expected base version, command JSON, local creation time, ordering index, status, attempt count and last error. Display `Pending · N balls` and an offline banner. Reuse event IDs on retry. Process per-match outbox in order, updating expected version after each confirmed command and preserving dependency on earlier pending commands. Do not show a pending change as synced.

The public website shows only confirmed server state plus last updated time. It cannot display an offline scorer's untransmitted data. Undo unsent commands locally if safe; if already sent or outcome unknown, reconcile first and use a server correction. Preserve unresolved queue on crash or restart; do not silently discard.

### 13.2 Concurrency

Use one active scoring lease per match with an epoch/fencing token. Server checks active scorer, expiry, epoch, role and expected version inside the write transaction. On admin takeover, advance the epoch so stale devices cannot overwrite new scores. An offline scorer may keep a local queue but loses authority to upload if the lease was taken over. Admin must review conflicting changes; no blind last-write-wins.

On duplicate command ID: return stored accepted result if payload matches; reject reuse of ID with different content. On version conflict: return `409` with latest version and safe snapshot; rebase only demonstrably safe commands or present a review screen. Never auto-merge two incompatible deliveries. On server timeout after commit: retry same command ID and reconcile. On unauthorized/invalid input: mark blocked and explain repair rather than retry indefinitely.

### 13.3 Recovery UI

Show clear states: Synced, Sending, Offline with pending count, Reconnecting, Conflict — review required. Use an expandable sync status panel with last sync time and queued items. If a new device starts scoring, warn the old device as soon as it reconnects. Match completion and destructive edits should require all pending commands to be resolved or explicitly discarded by authorized admin.

## 14. Database and data model

Use UUID primary keys and foreign keys; match public ID separate from internal ID. Store times in UTC and format in the user's timezone. The schema below is a logical blueprint rather than an executable migration; implement migrations and constraints during Phase 1.

| Table | Core fields / purpose |
|---|---|
| `profiles` | id (auth user), display_name, preferences |
| `workspaces` | id, owner_id, name; organizational boundary (can create one default per owner) |
| `workspace_members` | workspace_id, user_id, role, status |
| `tournaments` | id, workspace_id, name, slug, format, ruleset_id, status, dates, publication |
| `rulesets` | id, workspace_id, version, config_json, created_at |
| `teams` | id, workspace_id, name, short_name, color, logo_url |
| `players` | id, workspace_id, display_name, optional private contact fields stored separately |
| `player_private` | player_id, phone/email, consent, retention fields; restricted access |
| `tournament_teams` | tournament_id, team_id, group_id, seed |
| `team_memberships` | tournament_id (nullable), team_id, player_id, role; enforce suitable uniqueness for scope |
| `registrations` | id, tournament_id, source, external_response_id, normalized fields, status, player_id |
| `form_integrations` | id, tournament_id, external_form_id, field_mapping, encrypted/hashed secret reference, last_status |
| `venues` | id, workspace_id, name, available slots |
| `matches` | id, workspace_id, tournament_id nullable, team_a_id, team_b_id, rules_snapshot, version, status, mode, scheduled_at, venue_id, toss, result |
| `match_publications` | match_id, public_id unique, visibility, generation, published_at, revoked_at |
| `match_players` | match_id, team_id, player_id, lineup_role, batting_order, optional name snapshot |
| `scorer_leases` | match_id unique, scorer_id, epoch, expires_at |
| `innings` | id, match_id, number, batting_team_id, bowling_team_id, status, target, partial_data |
| `match_events` | id, match_id, innings_id nullable, event_type, command_id, sequence, target_event_id, actor_id, payload_json, created_at |
| `command_receipts` | match_id, client_event_id, payload_hash, accepted_version, response_ref; unique pair |
| `match_snapshots` | match_id unique, version, state_json, updated_at |
| `public_match_snapshots` | match_id, public_id, version, sanitized_json, updated_at; authorized view or API read |
| `player_match_stats` | match_id, player_id, innings_id, batting/bowling fields, partial flag |
| `standings` | tournament_id, team_id, group_id, played, won, lost, tied, no_result, points, NRR data |
| `fixture_dependencies` | match_id, slot, source_match_id or seed, qualification_type |
| `audit_logs` | workspace_id, match_id nullable, actor_id, action, before/after, reason, created_at |
| `publication_outbox` | optional if external publisher used: event_id, match_id, version, payload, retry_status |

### 14.1 Entity relationships

```mermaid
erDiagram
    WORKSPACES ||--o{ TOURNAMENTS : owns
    WORKSPACES ||--o{ MATCHES : owns
    TOURNAMENTS o|--o{ MATCHES : optional_parent
    TOURNAMENTS ||--o{ REGISTRATIONS : receives
    TOURNAMENTS ||--o{ TOURNAMENT_TEAMS : includes
    TEAMS ||--o{ TOURNAMENT_TEAMS : enters
    TEAMS ||--o{ TEAM_MEMBERSHIPS : has
    PLAYERS ||--o{ TEAM_MEMBERSHIPS : joins
    MATCHES ||--o{ MATCH_PLAYERS : roster
    PLAYERS ||--o{ MATCH_PLAYERS : participates
    MATCHES ||--o{ INNINGS : contains
    MATCHES ||--o{ MATCH_EVENTS : records
    MATCHES ||--o| MATCH_SNAPSHOTS : projects
    MATCHES ||--o{ MATCH_PUBLICATIONS : publishes
    MATCHES ||--o| SCORER_LEASES : controls
```

Quick matches create/reuse lightweight team records and may have no player rows initially. `tournament_id` stays nullable. Historical match rosters/name snapshots preserve past scorecards when a saved player or team is renamed, unless admin explicitly corrects that match.

### 14.2 Constraints and indexes

- Unique `(match_id, sequence)` for append order, `(match_id, client_event_id)` for idempotency and `(tournament_id, source, external_response_id)` for registration dedupe where external ID exists.
- Index matches by `(workspace_id, status, scheduled_at)`, `(tournament_id, scheduled_at)`; events by `(match_id, sequence)`; registrations by `(tournament_id, status)`; stats by match/player; active public ID by unique index.
- Enforce different opposing teams; match/innings team consistency, nonnegative counters, roster ownership, valid status transitions and rules-dependent limits at transactional service boundary.
- Lock match state row or use equivalent optimistic compare-and-swap when assigning sequence/version. Retain immutable audit and event records; corrections append rather than delete old scoring events.
- Use RLS for tenant isolation and private data. Deny ordinary client writes to authoritative scoring tables; restrict command RPC permissions and harden privileged functions with explicit access checks and safe search paths.

## 15. Backend API and event contracts

The API surface below may be implemented with Next.js route handlers, Supabase Edge Functions and/or secure database RPCs. Choose one scoring gateway, avoid duplicate validation implementations, and retain a single transactional write boundary. Version the public contract (`/api/v1`).

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/v1/matches` | Create standalone or tournament match |
| GET/PATCH | `/api/v1/matches/:id` | Authorized match detail/config edit |
| POST | `/api/v1/matches/:id/lease` | Acquire/renew/transfer scoring control (authorized) |
| POST | `/api/v1/matches/:id/commands` | Record delivery, undo, correct, adjust, finalize |
| GET | `/api/v1/matches/:id/events` | Authorized paginated event/audit history |
| POST | `/api/v1/matches/:id/publish` | Publish and return stable URL, idempotently |
| POST | `/api/v1/matches/:id/unpublish` | Revoke publication |
| POST | `/api/v1/matches/:id/rotate-link` | Replace public link, revoke old link |
| GET | `/api/v1/public/matches/:publicId` | Sanitized current snapshot, version, ETag |
| GET | `/api/v1/public/matches/:publicId/scorecard` | Public scorecard and data version |
| GET | `/api/v1/public/matches/:publicId/overs` | Paginated public deliveries |
| POST | `/api/v1/public/matches/:publicId/session` | Receive-only realtime credentials if required |
| POST/GET/PATCH | `/api/v1/tournaments` and `/:id` | Manage tournaments |
| POST | `/api/v1/tournaments/:id/fixtures/preview` | Generate candidate fixtures |
| POST | `/api/v1/tournaments/:id/fixtures/commit` | Save validated fixtures |
| POST | `/api/v1/integrations/forms/:integrationId/submissions` | Signed Google Forms ingestion |
| GET | `/api/v1/public/tournaments/:slug` | Public fixtures, teams and standings |

### 15.1 Delivery command example

```json
{
  "clientEventId": "a4d42b14-09dc-4a49-89cb-3a917808f3a1",
  "expectedVersion": 83,
  "leaseEpoch": 4,
  "command": {
    "type": "RECORD_DELIVERY",
    "delivery": {
      "inningsId": "innings_1",
      "strikerId": "player_1",
      "nonStrikerId": "player_2",
      "bowlerId": "player_8",
      "batRuns": 4,
      "extras": { "wide": 0, "noBall": 0, "bye": 0, "legBye": 0, "penalty": 0 },
      "completedRuns": 0,
      "boundary": "FOUR",
      "dismissal": null
    }
  }
}
```

IDs above are illustrative; use UUIDs in actual schema. The server derives legal-delivery accounting from rules, not an untrusted client Boolean. Validate mutually incompatible extras, boundaries, dismissal types and batter/bowler roles. Quick-score mode uses nullable player references and an explicit partial-data flag.

### 15.2 Example public broadcast

```json
{
  "schemaVersion": 1,
  "type": "MATCH_UPDATED",
  "publicId": "m_8qx3r2k9vn",
  "version": 84,
  "previousVersion": 83,
  "committedAt": "2026-12-08T06:15:00Z",
  "status": "LIVE",
  "inningsNumber": 1,
  "score": { "runs": 90, "wickets": 2, "legalBalls": 53, "oversDisplay": "8.5" },
  "latestEvent": { "id": "evt_084", "kind": "DELIVERY", "celebration": "FOUR", "chip": "4" },
  "recentBalls": ["1", "Wd", "0", "4", "1", "4"],
  "scorecardVersion": 84
}
```

Use a complete compact public projection in the actual MVP packet or explicitly specify delta semantics and fields; the example omits player summaries for brevity. For a correction, `kind` is `CORRECTION`, celebration is `NONE`, and the affected ball ID or invalidation marker is included. Clients validate schema/version and never trust unauthenticated client broadcasts as confirmed scores.

### 15.3 Command response and errors

Accepted: `200/201` with event ID, committed version, current snapshot and duplicate indicator when appropriate. Conflicts: `409` with machine-readable code and current version. Other statuses: `400/422` validation, `401` unauthenticated, `403` insufficient role or lease, `404/410` unknown/revoked resource as appropriate, `429` rate limit, `503` retryable service failure. Use structured errors and request IDs; never expose stack traces to the client. Admin settings edits should also have revision checks.

## 16. Google Forms integration

### 16.1 Setup

1. Admin creates a tournament, adds a Google Form URL and sets the expected fields (name required; phone, jersey, role, etc. optional/configured).
2. Form owner or an authorized editor installs a Google Apps Script bound to the form. An installable form-submit trigger runs under its creator's authority; it requires initial consent/setup and is not installed automatically just by pasting a link.
3. Generate a scoped per-integration secret from backend; store in Apps Script Script Properties, not the form or client code. Store server secret securely.
4. Trigger obtains form response ID and mapped answers and POSTs a signed payload over HTTPS.
5. Backend validates signature, timestamp, tournament/integration status and fields; upserts registration with external response ID and returns an idempotent result.
6. Player appears automatically in registrations; organizer approves or configures automatic approval. Update admin UI via authorized realtime subscription or query invalidation.

Use a **Forms-bound** trigger with `e.response`; a Sheets-bound form submission has a different event payload. Map stable form item IDs where possible, not only titles. Existing forms can be imported with a backfill/reconciliation task and deduplicated by response ID.

### 16.2 Illustrative Apps Script

```js
// Set WEBHOOK_URL and WEBHOOK_SECRET in Script Properties.
function installRegistrationTrigger() {
  // Run once as the authorized form owner; avoid duplicate triggers.
  const form = FormApp.getActiveForm();
  const exists = ScriptApp.getProjectTriggers().some(t =>
    t.getHandlerFunction() === 'onRegistrationSubmit' &&
    t.getEventType() === ScriptApp.EventType.ON_FORM_SUBMIT
  );
  if (!exists) {
    ScriptApp.newTrigger('onRegistrationSubmit').forForm(form).onFormSubmit().create();
  }
}

function onRegistrationSubmit(e) {
  const props = PropertiesService.getScriptProperties();
  const url = props.getProperty('WEBHOOK_URL');
  const secret = props.getProperty('WEBHOOK_SECRET');
  if (!url || !secret) throw new Error('Missing integration configuration');
  const response = e.response;
  const body = JSON.stringify({
    responseId: response.getId(),
    submittedAt: response.getTimestamp().toISOString(),
    answers: response.getItemResponses().map(r => ({
      itemId: String(r.getItem().getId()),
      title: r.getItem().getTitle(),
      value: r.getResponse()
    }))
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(timestamp + '.' + body, secret)
  );
  const result = UrlFetchApp.fetch(url, {
    method: 'post', contentType: 'application/json', payload: body,
    headers: { 'X-Webhook-Timestamp': timestamp, 'X-Webhook-Signature': signature },
    muteHttpExceptions: true
  });
  if (result.getResponseCode() < 200 || result.getResponseCode() >= 300) {
    throw new Error('Registration delivery failed: ' + result.getResponseCode());
  }
}
```

This is a starter integration sketch, not a deployed or tested script. Server must verify the HMAC against raw request bytes using the same Base64URL padding convention, constant-time comparison and a bounded timestamp window; allow retried/backfilled responses with a fresh request timestamp and unchanged response ID. Scope the endpoint/secret to one integration. Do not include secrets in logs.

Apps Script triggers and network calls have quotas and can fail. Implement a scheduled or manually invoked reconciliation function that iterates source responses, resends missing/failed IDs and reports last successful import; use bounded batches and backoff. Provide CSV/manual import fallback. Treat external form answers as untrusted input; sanitize rendered text, validate field lengths, and reject invalid mappings. Form registration updates are best-effort near-real-time, separate from latency-critical live scoring.

## 17. Fixture generation and statistics

### 17.1 Algorithms

- **Round robin:** circle method; rotate participants, add BYE for odd team count, generate one matchup per pair per round. Single round robin creates `n(n-1)/2` matches. Double round robin repeats with reversed home/away assignment if relevant.
- **Knockout:** allocate slots to next power of two, assign seeds/byes, record dependency edges for winner/loser qualification. Advance only finalized results.
- **Group + playoffs:** generate round robin within groups; qualify teams by configured tie breakers; create bracket dependencies.
- **Custom:** allow arbitrary match creation/reordering and venue/time/scorer assignment; validate overlapping schedules.
- Generate preview before commit. Allocate available venue/time slots with duration and breaks; check simultaneous assignments, team rest and scorer conflicts. If constraints cannot be satisfied, show unresolved fixtures and permit admin scheduling rather than silently overlapping matches.

### 17.2 Standings and player stats

Configure points for win/loss/tie/no-result and penalties. Derive standings from finalized matches, not from in-progress guesses. For net run rate under typical limited-overs rules, use total aggregate runs scored / overs faced minus aggregate runs conceded / overs bowled, with legal-ball conversion and rule-specific all-out innings treatment. Do not average individual match NRRs. Exclude or specially handle no-results, revised targets and other cases according to competition rules; test those variants. Quick-score matches with incomplete stats should not fabricate player leaderboards.

Maintain top run scorers, wicket-takers, strike rate, economy, boundaries, batting average, team results, partnerships and fall of wickets where complete data exists. Configure minimum participation for leaderboards. MVP can calculate player stats in projections; tournament aggregates update on finalization or correction. Admin adjustments to points, qualifications or results must be separate audited records so recalculation does not overwrite them.

## 18. Security and privacy

- All traffic over HTTPS/WSS. Use managed auth for writers; least-privilege roles for admins/scorers; verify tenant and match membership for every privileged operation.
- Enforce database RLS and server-side command validation; never put service-role keys, webhook secrets or privileged JWT signing keys in Expo bundles, `NEXT_PUBLIC_*` variables or public code.
- Use public sanitized DTOs and separate private storage for contact information; public scorecard contains display names, team and match stats only. Restrict sensitive fields, collect only needed data, and communicate public display/consent to participants.
- Public links are not authentication credentials. No edit links in chat previews. Use scoped realtime receive authorization and publication checks; deny arbitrary browser writes.
- Rate-limit create/publish/session/command/webhook endpoints and guard spam, malformed payloads and oversized requests. Escape player names, team names and user content in web views; do not render arbitrary HTML.
- Rotate integration secrets, manage session expiry, restrict CORS where applicable, configure secure headers/CSP for public site and protect cookie-based writer endpoints from CSRF where applicable.
- Audit sensitive admin changes, retain logs appropriately, redact personal data from telemetry, provide export/delete workflows for private registration details subject to applicable retention requirements.
- Define backup/restore procedures and test restore in staging. Use separate development/staging/production credentials and projects.
- Document consent, data retention, account access and visibility before collecting real participants' information; review applicable privacy obligations for actual deployment.

## 19. Repository structure and engineering conventions

Use a TypeScript monorepo (pnpm workspaces, optionally Turborepo) so native/web clients share domain types, score logic, validation and design tokens without coupling their UI layers.

```text
matchpulse/
├── apps/
│   ├── mobile/                 # Expo Router, scorer and native viewer
│   │   ├── app/                # Route layouts and screens
│   │   ├── features/           # matches, scoring, tournaments, registrations
│   │   ├── components/         # Native UI
│   │   └── services/           # API, SQLite, sync, share
│   └── web/                    # Next.js public pages + admin console
│       ├── app/live/[publicId]/
│       ├── app/t/[slug]/
│       ├── app/admin/
│       ├── app/api/v1/
│       ├── components/
│       └── features/
├── packages/
│   ├── domain/                 # Pure rules, event replay, NRR, fixtures
│   ├── contracts/              # DTOs, schemas, shared API types
│   ├── design-tokens/          # Color, spacing, typography, motion
│   └── api-client/             # Typed requests, realtime reconciliation
├── supabase/
│   ├── migrations/
│   ├── functions/
│   ├── tests/
│   └── seed.sql
├── integrations/google-forms/
├── tests/e2e/
├── docs/
├── .github/workflows/
├── .env.example
├── pnpm-workspace.yaml
└── README.md
```

Keep the domain package free from React, database and platform APIs. Unit test reducers and rules before UI implementation. Separate server-generated public DTOs from private entity types. Use strict TypeScript, lint, format, generated database types and versioned migrations. Avoid placing scoring logic in a UI component or trusting UI calculations as final.

Local setup: install Node LTS and pnpm; configure Expo and Supabase CLI with Docker as needed; install dependencies; initialize local Supabase; apply migrations and seed fictional matches; start web and mobile development servers; run unit/integration tests. Add exact commands and compatible versions to README once workspace scaffolding exists. For device testing, use a reachable LAN/dev API address, not device localhost. Use EAS development builds where native libraries require them.

Suggested CI commands (define package scripts during scaffolding): `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration`, `pnpm build`. Validate migrations in a fresh local database; run Playwright public viewer tests, and execute native smoke builds/tests on appropriate infrastructure.

## 20. Testing and acceptance criteria

### 20.1 Domain test matrix

| Case | Expected behavior |
|---|---|
| Dot, one, two, three, four, six | Correct score, legal ball count, boundary flags and strike |
| Five wides / no-ball with bat runs | Correct extras, legal balls, completed-run strike and batter figures |
| Byes/leg byes | Team extras and correct legal-delivery accounting |
| Over boundary | Correct next over, strike and bowler eligibility |
| Wicket and run-out | Correct dismissed batter, runs, wicket credit and next batter |
| Free hit, retirement, last-batter rule | Only valid actions under configured rules |
| Winning chase, all-out, tie, abandoned | Correct status, result and innings transitions |
| Undo latest / edit historical delivery | Same outcome as replay of corrected event sequence; audit retained |
| Earlier edit invalidates later innings or roster | Preview conflict and resolve explicitly; no silent invalid replay |
| Manual scoreboard entry | Correct public total; incomplete statistics labeled |
| Duplicate, out-of-order commands | Idempotent result or conflict; never double count |
| Fixture generation / NRR | Odd and even round robin, bracket byes, configured tiebreakers, all-out cases |

Test against documented rule examples and property invariants (nonnegative counts, legal balls never exceed configured limit for finalized ordinary innings, run sum consistency, deterministic replay). Include tests for changing rules, reopened matches and manual adjudications.

### 20.2 Integration and E2E

- Create a standalone match without tournament/player registration; start it; share URL; open on separate device and see update.
- Create tournament, import duplicate form responses, approve roster, generate fixtures, score and finalize match, verify standings.
- Record boundary on iOS scorer, watch from Android Chrome and Safari/WhatsApp iOS browser; repeat with Android scorer and iOS viewer.
- Test normal and long-press/rerouted WhatsApp share behaviors, canceled share sheet and clipboard fallback. Public URL works with no account, app or prior cookie.
- Simulate lost acknowledgement after commit, duplicate retry, delayed/reordered events, WebSocket disconnect, app kill, offline queue, lease takeover, version conflict and correction.
- Open viewer during active updates to test subscription handshake; background/foreground it and verify latest state. No historical animation replay on reconnect.
- Attempt viewer writes, cross-workspace access, forged webhook, unauthorized scorer and revoked link; ensure all rejected. Test cached pages and existing subscriptions after unpublish.
- Verify contrast, large text, screen readers, reduced motion, small viewport, sunlight usability and low-end device animations. Check public metadata and no private fields in network payloads.

### 20.3 Release gates

- [ ] Quick match is usable without tournament or full roster.
- [ ] Admin can correct any authorized business field, reopen match and override result with audit.
- [ ] Ordinary score actions can be recorded with one tap; detailed wickets/extras do not require unnecessary navigation.
- [ ] One Share Live tap invokes native share sheet; stable HTTPS URL opens publicly on Android/iOS browsers.
- [ ] Two independent spectators receive verified scores without manual refresh; fallback recovers from lost realtime messages.
- [ ] Corrected scorecard and standings reconcile correctly across clients.
- [ ] Baseline latency, load and bundle targets are measured and documented; failures resolved or explicitly accepted.
- [ ] No unhandled duplicate deliveries in retry tests; no loss of acknowledged events.
- [ ] Public private-data isolation, writer authorization, revocation and accessibility tests pass.

## 21. Deployment and operations

Use local, staging and production environments with isolated databases, storage and auth/realtime configuration. Set up a registered domain, TLS, DNS, stable route paths and public preview metadata. Deploy web/API to a suitable region and database/realtime to a nearby supported region. Validate real-device end-to-end before native distribution.

Deploy database changes with backward-compatible migrations; roll out server before clients when introducing optional new event fields. Retain backwards compatibility for installed mobile versions; gate unsupported major contracts with a clear update prompt. Use EAS internal distribution/TestFlight/Android internal testing before app-store production release. Public website can launch before app-store approvals if an authorized scoring interface is available.

Set up structured logs with event IDs and versions, alert on commit failures, persistent offline queue errors, high latency, realtime disconnect spikes, webhook failures and database saturation. Measure provider connection/message usage and configure budgets/alerts. Have a runbook: if live push fails, viewers fall back to snapshot polling; if writes fail, scorers queue locally and see status; after incident, reconcile and verify scores before finalization. Test backup restoration and rollback of web releases. Never treat chat preview text as live data.

## 22. Implementation roadmap

This is an illustrative 8–10 week solo-developer plan, not a commitment or delivery guarantee. It assumes prior experience with React Native/TypeScript and backend fundamentals. Calendar time depends heavily on cricket rule coverage, integration/debugging, device testing and scope. Implement a vertical live-scoring slice before the full tournament system.

| Phase | Indicative window | Deliverables | Exit gate |
|---|---|---|---|
| 0 — Product and UI foundations | Days 1–3 | Rules subset, user flows, tokens, score/scorer wireframes, monorepo, environments | Agreed scope and reproducible dev setup |
| 1 — Quick Match + domain | Week 1–2 | Auth, match creation, schema, event reducer, transaction, scorer keypad, undo | Local end-to-end standalone match with correct replay |
| 2 — Real-time + public link | Week 2–3 | Public Next.js route, snapshot API, Broadcast, subscription/resync, share sheet, ball animations | Share from scorer and see live update on two physical devices; benchmark latency |
| 3 — Reliable scoring/admin | Week 3–4 | Wickets/extras, innings, manual adjustments, correction previews, audit, lease, SQLite outbox | Golden tests, offline recovery and admin correction E2E pass |
| 4 — Tournament workflows | Week 4–6 | Teams, players, registrations, fixture generator, manual fixtures, public tournament page | Complete tournament setup and match linkage |
| 5 — Registration/statistics | Week 6–7 | Forms ingestion, backfill, points table, NRR, player scorecards, result overrides | Import, dedupe and standings correction tests pass |
| 6 — Hardening and beta | Week 7–9 | Load, security, accessibility, low-end devices, monitoring, public deployment, internal mobile builds | Release gates pass; trial at a real local match |
| 7 — Launch and improvements | Week 9–10+ | Address beta issues, public launch, app distribution, prioritize stadium/QR/deep links | Operational runbook and stable live scoring |

### Suggested first vertical slice

1. Create two manually named teams and a standalone 6-ball-over match.
2. Build a reducer for dot/ordinary runs and legal delivery count, test it.
3. Create transactional `RECORD_DELIVERY` endpoint with version/idempotency.
4. Build scorer screen using local optimistic state and confirmed response.
5. Publish sanitized snapshot and a stable public HTTPS link.
6. Build public web scoreboard and subscribe to committed updates.
7. Add one-tap native share and FOUR/SIX feedback, test scorer and spectator on separate phones.
8. Measure latency and fix update ordering/reconnect before expanding rules and tournament features.

This slice proves the project's central promise before time is spent on dashboards and complex fixture management. It is a development milestone, not a complete public release: extras, wickets, corrections, security and offline handling must be finished for MVP launch.

## 23. Prioritized development backlog

Use each item as an issue/epic; split into smaller implementation tasks as necessary. P0 = launch requirement; P1 = post-launch or optional acceleration; P2 = future.

| ID | Priority | Task | Dependencies |
|---|---|---|---|
| MP-001 | P0 | Scaffold monorepo, TS, lint, CI, dev DB | — |
| MP-002 | P0 | Shared types, design tokens, initial rule specification | 001 |
| MP-003 | P0 | Auth, workspace roles, RLS and migrations | 001 |
| MP-004 | P0 | Create standalone match and manual teams/rosters | 002, 003 |
| MP-005 | P0 | Event reducer and golden tests | 002 |
| MP-006 | P0 | Transactional commands, idempotency, versions, receipts | 003, 005 |
| MP-007 | P0 | Native scorer keypad and optimistic state | 004, 006 |
| MP-008 | P0 | Public snapshot, publication, opaque IDs | 006 |
| MP-009 | P0 | Public mobile-first live route and scorecard shell | 008 |
| MP-010 | P0 | Realtime authorization, broadcast, reconcile/poll | 008, 009 |
| MP-011 | P0 | Native and web share, preview metadata, copy fallback | 008, 009 |
| MP-012 | P0 | Ball chips, motion and accessible event labels | 007, 009, 010 |
| MP-013 | P0 | Wicket/extras/innings flows and complete stats | 005, 007 |
| MP-014 | P0 | Admin undo/edit, manual overrides and audit | 006, 013 |
| MP-015 | P0 | Scoring lease, SQLite outbox and conflict review | 006, 007 |
| MP-016 | P0 | Tournament setup, saved teams and registration UI | 003, 004 |
| MP-017 | P0 | Fixture generator, manual scheduling, conflicts | 016 |
| MP-018 | P0 | Google Forms webhook, dedupe, reconciliation | 016 |
| MP-019 | P0 | Standings, NRR, correction and bracket dependencies | 013, 014, 017 |
| MP-020 | P0 | Public tournament route and full public scorecards | 009, 019 |
| MP-021 | P0 | Native viewer browsing, shared realtime client | 010 |
| MP-022 | P0 | Security/revocation, E2E, load tests and instrumentation | 010, 014, 015, 020 |
| MP-023 | P0 | Deploy staging/production, beta at a local match | 022 |
| MP-024 | P1 | QR sharing, stadium display and downloadable reports | 023 |
| MP-025 | P1 | Verified app links, notifications, Live Activities | 023 |
| MP-026 | P2 | Multi-sport engines, branded leagues, advanced analytics | 023 |

## 24. Launch checklist and future scope

### Before the first real tournament

- [ ] Register production domain and validate project name/trademark availability.
- [ ] Configure organizer accounts, scorers, roles and recovery procedure.
- [ ] Confirm tournament rule settings, playing squads, venue/time slots and tie-break rules.
- [ ] Test Google Form with a sample response, duplicate delivery and manual reconciliation.
- [ ] Create and share test standalone match; verify WhatsApp link on Android and iOS with no app installed.
- [ ] Verify live boundary/wicket/correction animations, reduced motion and stale connection indicator.
- [ ] Test poor-network/offline scoring, reconnect, scorer handover and admin override.
- [ ] Run load test and review provider quotas, budgets and alerting.
- [ ] Ensure privacy/consent notices and data handling are appropriate for actual participants.
- [ ] Train scorer and admin; keep manual backup procedure for network or device failure.

### Future evolution

Stadium/projector live score display, branded league pages, QR posters, automated match-result graphics, player histories across seasons, optional push and Lock Screen updates, sponsor slots, scorecard export, configurable multilingual UI and sport-specific rule modules. Keep the shared competition model independent of cricket-specific scoring fields where practical; do not attempt a generic multi-sport scoring engine before cricket is stable.

## 25. Technical references and assumptions

### Official documentation

Checked for the proposed architecture; re-check compatible versions, quotas and provider configuration when implementing.

- [Supabase — Subscribing to database changes](https://supabase.com/docs/guides/realtime/subscribing-to-database-changes)
- [Supabase — Broadcast](https://supabase.com/docs/guides/realtime/broadcast)
- [Supabase — Realtime authorization](https://supabase.com/docs/guides/realtime/authorization)
- [Supabase — Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes)
- [Supabase — Realtime messages usage](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages)
- [Expo — Linking into your app](https://docs.expo.dev/linking/into-your-app/)
- [React Native — Share](https://reactnative.dev/docs/share)
- [Next.js — Dynamic route segments](https://nextjs.org/docs/app/api-reference/file-conventions/dynamic-routes)
- [Next.js — Metadata and Open Graph images](https://nextjs.org/docs/app/getting-started/metadata-and-og-images)
- [Google Apps Script — Installable triggers](https://developers.google.com/apps-script/guides/triggers/installable)
- [Google Apps Script — Event objects](https://developers.google.com/apps-script/guides/triggers/events)
- [MCC — Laws of Cricket](https://www.lords.org/mcc/the-laws-of-cricket) (reference for standard rules; individual playing conditions may differ)

### Decisions and limitations

- Cricket is the first sport, based on ball-by-ball scoring requirements. Specific local rules must be confirmed with the organizer; no assumption that every local match uses standard competition rules.
- MatchPulse is a working name; the example domain is intentionally non-production. The visual theme, recommended stack, role model and roadmap are proposed design choices.
- Initial public experience is responsive web, not an app download requirement. Native apps serve organizers/scorers and optional viewers on both platforms.
- Supabase and Expo are proposed, not mandatory. Validate private viewer token authorization, revocation, regional latency, realtime limits and cost with a small technical spike before committing.
- Code, schemas, wireframes, API examples and performance figures in this document are specifications or illustrative examples, not a built or tested implementation. No production service, Google Form, share URL or app has been deployed by preparing this document.
- Admin authority applies to business data within the authorized workspace, with validated correction flows and immutable history. This protects spectators from inconsistent or unauthorized scores.
- Near-real-time remote updates require internet connectivity and foreground client execution. No architecture can guarantee instant delivery on all devices and networks; benchmark under real local-match conditions.

---

**Final product promise:** Start any cricket match, score it with minimal effort, share one link, and let everyone follow the same live score — whether they use Android, iOS or a browser.
