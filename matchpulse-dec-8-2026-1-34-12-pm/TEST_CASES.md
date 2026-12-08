# MatchPulse test cases

Use this checklist for tournament setup, match scoring, and quick matches. Cases marked **New** cover the requested quick team selection, player count, manual match end, and Player of the Match award.

## Tournament setup and teams

| ID | Scenario | Expected result |
| --- | --- | --- |
| TO-01 | Create a tournament with a name, season, location, at least two teams, and a valid overs value. | Tournament is saved, selected, and shown in the tournament area. |
| TO-02 | Submit tournament creation with a missing name or fewer than two teams. | Validation prevents creation and identifies the missing or invalid field. |
| TO-03 | Create a tournament with the minimum and maximum supported team counts and overs. | Accepted boundary values persist without layout or data errors. |
| TO-04 | Enter duplicate or whitespace-only team names. | Names are trimmed; duplicate/empty names are rejected or clearly disambiguated. |
| TO-05 | Open team and squad views for a tournament. | Every team and its roster are associated with the correct tournament. |
| TO-06 | View registrations with pending, approved, duplicate, and rejected statuses. | Status and preferred/assigned team are displayed accurately. |
| TO-07 | Sync registrations when no form is connected, and when a connected form has no new responses. | A clear status is returned; no registration is accidentally changed. |

## Tournament fixtures and match lifecycle

| ID | Scenario | Expected result |
| --- | --- | --- |
| TM-01 | Generate round-robin fixtures with an even number of teams. | Every pair plays once; fixture count is n × (n−1) / 2. |
| TM-02 | Generate round-robin fixtures with an odd number of teams. | Each round has a bye; each team plays every other team once. |
| TM-03 | Launch a fixture from the tournament. | Match has the tournament ID/name, fixture label, venue, overs, and team squads. |
| TM-04 | Score a tournament fixture through both innings. | Score and completed result appear in the fixture list and standings. |
| TM-05 | Complete a tournament match by chase, all out, or overs exhausted. | Winner, tie, run/wicket margin, and points table are correct. |
| TM-06 | End a tournament match early with no completed chase. | Match becomes final with a no-result/tied result appropriate to recorded innings; standings do not invent a winner. |
| TM-07 | Open and switch among multiple scheduled/live/completed matches. | Correct match state loads; match switching does not mix scorecards or event history. |
| TM-08 | Refresh or reopen after creating/scoring a tournament match. | Saved tournaments, matches, result, and award persist. |

## Match setup and scoring

| ID | Scenario | Expected result |
| --- | --- | --- |
| MA-01 | Start a match with two distinct team names and choose either team to bat first. | Selected batting team opens; the other team bowls first. |
| MA-02 | Leave a team name blank or enter the same name for both teams. | Match is not created; a useful validation message appears. |
| MA-03 | Set innings overs to minimum, preset, custom, and maximum supported values. | Match uses the selected legal-ball limit; invalid values are blocked. |
| MA-04 | Score 0, 1, 2, 3, 4, 5, and 6 runs. | Runs, boundary labels, ball count, batter stats, and strike rotation are correct. |
| MA-05 | Record wides and no-balls, including runs completed or scored off the bat. | Extras and total runs are correct; illegal deliveries do not consume a legal ball; free hit follows configured rules. |
| MA-06 | Record byes, leg byes, and penalty runs. | Correct extra category and total are shown; batter/bowler figures follow cricket scoring rules. |
| MA-07 | Record bowled, caught, LBW, run out, stumped, hit wicket, and retired out. | Correct batter is dismissed, next batter enters, and bowler credit follows dismissal rules. |
| MA-08 | Reach a completed over after legal balls, including intervening wides/no-balls. | Over ends after the configured legal deliveries; bowler-change prompt/state is correct. |
| MA-09 | Complete first innings by all out and by exhausting overs. | Innings break appears, target is first innings total + 1, and second innings can start. |
| MA-10 | Start the second innings and chase the target. | Correct batting/bowling teams, target, balls remaining, run rate, and chase state appear. |
| MA-11 | End a chase with a win, tie, or loss at the over/wicket limit. | Match finalizes with correct winner/tie and winning margin. |
| MA-12 | Undo a delivery, correct an earlier delivery, and make a manual score adjustment. | Totals recalculate; correction/adjustment is recorded in the audit history. |
| MA-13 | Try to score after innings break or match completion. | Scoring controls are disabled until the next innings starts; completed match cannot receive deliveries. |
| MA-14 | Share or open a public match view while live and after completion. | Public view reflects the same latest score, result, and completed-match award. |

## Quick match

| ID | Scenario | Expected result |
| --- | --- | --- |
| QM-01 | Open Quick Match and enter two new team names. | A match can be created without tournament registration. |
| QM-02 | **New:** Choose each team from the recent-team selectors. | Chosen team names and available roster names are used on the correct side. |
| QM-03 | **New:** Select different recent teams for both sides. | No side is swapped; batting-first choice uses the selected team names. |
| QM-04 | **New:** Edit a team name after choosing a recent team. | The edited name is used and the old selected roster is no longer silently applied. |
| QM-05 | **New:** Set players per team to 2, a middle value, and 15. | Each generated team has the requested number of players; all-out wicket limit reflects the lineup. |
| QM-06 | **New:** Select a recent squad with fewer or more players than the chosen count. | Lineup has exactly the chosen count; available names are retained and missing slots get placeholders. |
| QM-07 | **New:** Select innings overs and each batting-first option. | New match uses the chosen overs and initializes correct batting and bowling teams. |
| QM-08 | Select Detailed and Quick Score modes. | Match opens with the requested scoring mode and corresponding scorer behavior. |
| QM-09 | **New:** End a live match before any ball, during the first innings, during innings break, and during the chase. | Match becomes completed, scoring is disabled, final status appears, and no false winner is assigned when the result is not established. |
| QM-10 | **New:** End a match when the second innings is ahead, behind, or level. | Result identifies the correct winner or tie and margin. |
| QM-11 | **New:** Select a Player of the Match after completion. | Award is saved on the correct player and appears in the public match view. |
| QM-12 | **New:** Change or clear the Player of the Match selection. | Updated selection persists; clearing removes the award. |
| QM-13 | Refresh after creating, ending, and awarding a quick match. | Match setup, score, result, and award remain intact. |

## Follow-up edge cases

- Verify all numeric fields reject non-numeric, zero, negative, and out-of-range values.
- Verify long team/player names remain readable in quick match selectors, scorer headers, and public scorecards.
- Verify a no-result match, tied match, and completed match without a Player of the Match selection render without errors.
- Verify existing saved matches without `playerOfMatchId` still load normally.

## Executable coverage

Run the automated domain and setup-validation tests with `npm test`. They cover setup validation, quick-match roster sizing and innings initialization, run/extras scoring, dismissal credit, innings transitions, manual match endings, Player of the Match updates, round-robin pair generation, and completed-match standings.

The remaining cases in this checklist require browser interaction or persisted app state (such as tournament form flows, selecting teams in the modal, switching matches, refreshing, and checking the rendered public view). Keep those as manual acceptance checks until a browser test runner is added.
