import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Calendar,
  Check,
  FileSpreadsheet,
  GitMerge,
  RefreshCw,
  Shuffle,
  Users,
  X,
} from 'lucide-react';
import {
  generateRoundRobinFixtures,
  standingsFromTournamentMatches,
} from '../domain/cricketEngine';
import type { GeneratedFixture, MatchRecord, Tournament, TournamentRegistration } from '../domain/types';

interface TournamentHubProps {
  tournament: Tournament;
  matches: MatchRecord[];
  onApproveRegistration: (regId: string) => void;
  onRejectRegistration: (regId: string) => void;
  onMergeDuplicate: (regId: string) => void;
  onSyncGoogleForm: () => string;
  onLaunchFixtureMatch: (fixture: GeneratedFixture) => void;
  onOpenMatch: (matchId: string) => void;
}

type HubTab = 'standings' | 'fixtures' | 'registrations' | 'teams';

export function TournamentHub({
  tournament,
  matches,
  onApproveRegistration,
  onRejectRegistration,
  onMergeDuplicate,
  onSyncGoogleForm,
  onLaunchFixtureMatch,
  onOpenMatch,
}: TournamentHubProps) {
  const [tab, setTab] = useState<HubTab>('standings');
  const [generatedPreview, setGeneratedPreview] = useState<GeneratedFixture[] | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [regFilter, setRegFilter] = useState<'ALL' | TournamentRegistration['status']>('ALL');

  const tournamentMatches = matches.filter((m) => m.tournamentId === tournament.id);

  const standings = useMemo(
    () => standingsFromTournamentMatches(tournament.teams, tournamentMatches),
    [tournament.teams, tournamentMatches]
  );

  const filteredRegistrations = tournament.registrations.filter((r) =>
    regFilter === 'ALL' ? true : r.status === regFilter
  );

  const pendingCount = tournament.registrations.filter(
    (r) => r.status === 'PENDING' || r.status === 'DUPLICATE'
  ).length;

  const handleGenerateFixtures = () => {
    const preview = generateRoundRobinFixtures(
      tournament.teams,
      tournament.location || 'Match ground'
    );
    setGeneratedPreview(preview);
  };

  const handleSync = () => {
    const msg = onSyncGoogleForm();
    setSyncMessage(msg);
  };

  return (
    <div className="space-y-6">
      {/* Tournament Header */}
      <section className="rounded-2xl border border-[var(--mp-border)] bg-[var(--mp-surface)] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[var(--mp-text-secondary)]">
              {tournament.season} · {tournament.location}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--mp-text-primary)] mt-1">
              {tournament.name}
            </h1>
            <p className="text-xs text-[var(--mp-text-secondary)] mt-1.5">
              {tournament.formatLabel} · {tournament.oversPerInnings} overs per innings · Public slug:{' '}
              <span className="font-mono-num text-[var(--mp-accent)]">/t/{tournament.slug}</span>
            </p>
          </div>

          <div className="flex items-center gap-6 text-right shrink-0">
            <div>
              <p className="text-xs text-[var(--mp-text-secondary)]">Teams</p>
              <p className="font-display text-xl font-bold text-[var(--mp-text-primary)] tabular-nums">
                {tournament.teams.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--mp-text-secondary)]">Action needed</p>
              <p className="font-display text-xl font-bold text-[var(--mp-warning)] tabular-nums">
                {pendingCount}
              </p>
            </div>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div
          role="tablist"
          aria-label="Tournament sections"
          className="mt-5 pt-1 border-t border-[var(--mp-border)] flex items-center gap-1 overflow-x-auto no-scrollbar"
        >
          {(
            [
              { id: 'standings', label: 'Standings' },
              { id: 'fixtures', label: 'Fixtures' },
              { id: 'registrations', label: `Registrations (${tournament.registrations.length})` },
              { id: 'teams', label: 'Teams & Squads' },
            ] as { id: HubTab; label: string }[]
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`relative min-h-[44px] px-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-[var(--mp-accent)] font-semibold'
                    : 'text-[var(--mp-text-secondary)] hover:text-[var(--mp-text-primary)]'
                }`}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId="tournamentTabLine"
                    transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                    className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-[var(--mp-accent)]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* STANDINGS TAB */}
      {tab === 'standings' && (
        <section className="rounded-2xl border border-[var(--mp-border)] bg-[var(--mp-surface)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--mp-border)] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--mp-text-primary)]">
                Points Table &amp; Net Run Rate
              </h2>
              <p className="text-xs text-[var(--mp-text-secondary)]">
                Points and net run rate come from completed matches in this tournament
              </p>
            </div>
            <span className="text-xs text-[var(--mp-text-secondary)]">
              Win 2 pts · Tie 1 pt
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs font-semibold text-[var(--mp-text-secondary)] border-b border-[var(--mp-border)] bg-[var(--mp-surface-alt)]/40">
                  <th className="py-3 pl-5 pr-2 text-left w-10">#</th>
                  <th className="py-3 px-2 text-left">Team</th>
                  <th className="py-3 px-3 text-right">P</th>
                  <th className="py-3 px-3 text-right">W</th>
                  <th className="py-3 px-3 text-right">L</th>
                  <th className="py-3 px-3 text-right">Pts</th>
                  <th className="py-3 px-3 text-right">NRR</th>
                  <th className="py-3 pl-3 pr-5 text-right">Form</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--mp-border)]/70">
                {standings.map((row, idx) => (
                  <tr
                    key={row.teamId}
                    className="hover:bg-[var(--mp-surface-alt)]/40 transition-colors"
                  >
                    <td className="py-3.5 pl-5 pr-2 font-mono-num text-xs text-[var(--mp-text-secondary)]">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: row.accentColor }}
                          aria-hidden="true"
                        />
                        <span className="font-semibold text-[var(--mp-text-primary)]">
                          {row.teamName}
                        </span>
                        {row.played > 0 && idx < 4 && (
                          <span className="text-[11px] text-[var(--mp-accent)] font-medium hidden sm:inline">
                            Q
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-num text-[var(--mp-text-secondary)]">
                      {row.played}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-num text-[var(--mp-text-primary)]">
                      {row.won}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-num text-[var(--mp-text-secondary)]">
                      {row.lost}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-num font-bold text-[var(--mp-text-primary)]">
                      {row.points}
                    </td>
                    <td
                      className={`py-3.5 px-3 text-right font-mono-num font-semibold ${
                        row.nrr >= 0 ? 'text-[var(--mp-accent)]' : 'text-[var(--mp-danger)]'
                      }`}
                    >
                      {row.nrr >= 0 ? `+${row.nrr.toFixed(3)}` : row.nrr.toFixed(3)}
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right font-mono-num text-xs">
                      {row.form.length === 0 ? (
                        <span className="text-[var(--mp-text-secondary)]">—</span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5">
                          {row.form.map((f, fi) => (
                            <span
                              key={fi}
                              className={
                                f === 'W'
                                  ? 'font-bold text-[var(--mp-accent)]'
                                  : f === 'L'
                                    ? 'font-semibold text-[var(--mp-danger)]'
                                    : 'text-[var(--mp-text-secondary)]'
                              }
                            >
                              {f}
                            </span>
                          ))}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* FIXTURES TAB */}
      {tab === 'fixtures' && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-[var(--mp-border)] bg-[var(--mp-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[var(--mp-text-primary)]">
                  Active Schedule
                </h2>
                <p className="text-xs text-[var(--mp-text-secondary)]">
                  Click any scheduled or live fixture to launch the scorer
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateFixtures}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[var(--mp-accent)] text-[var(--mp-on-accent)] text-xs font-semibold hover:bg-[var(--mp-accent-hover)] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Preview Round-Robin Generator</span>
              </button>
            </div>

            {tournamentMatches.length === 0 ? (
              <p className="text-sm text-[var(--mp-text-secondary)]">
                No fixtures have been started yet. Generate a round-robin, then launch a match.
              </p>
            ) : (
            <div className="divide-y divide-[var(--mp-border)]/70">
              {tournamentMatches.map((m) => (
                <div
                  key={m.id}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-[var(--mp-text-primary)]">
                      {m.teamA.name} vs {m.teamB.name}
                    </p>
                    <p className="text-xs text-[var(--mp-text-secondary)] mt-0.5">
                      {m.matchLabel} · {m.venue} · {m.status === 'COMPLETED' ? m.resultSummary : m.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenMatch(m.id)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface-alt)]/50 text-xs font-semibold text-[var(--mp-text-primary)] hover:bg-[var(--mp-surface-alt)] transition-colors whitespace-nowrap"
                  >
                    {m.status === 'LIVE' ? 'Resume Scorer' : 'Open Match'}
                  </button>
                </div>
              ))}
            </div>
            )}
          </section>

          {generatedPreview && (
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl border border-[var(--mp-accent)]/40 bg-[var(--mp-surface)] p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[var(--mp-accent)]" />
                  <h3 className="text-sm font-bold text-[var(--mp-text-primary)]">
                    Generated Round-Robin Preview ({generatedPreview.length} matches · Circle method)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setGeneratedPreview(null)}
                  className="text-xs font-medium text-[var(--mp-text-secondary)] hover:text-[var(--mp-text-primary)]"
                >
                  Dismiss preview
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[28rem] overflow-y-auto">
                {generatedPreview.map((fix) => (
                  <div
                    key={fix.id}
                    className="rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface-alt)]/40 p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <p className="text-[11px] font-mono-num text-[var(--mp-text-secondary)]">
                        Round {fix.round} · Match {fix.matchNumber} · {fix.slotLabel}
                      </p>
                      <p className="text-sm font-semibold text-[var(--mp-text-primary)] mt-1">
                        {fix.teamA.name} vs {fix.teamB.name}
                      </p>
                      <p className="text-xs text-[var(--mp-text-secondary)] mt-0.5">{fix.venue}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onLaunchFixtureMatch(fix)}
                      className="self-start min-h-[34px] px-3 py-1 rounded-lg bg-[var(--mp-accent-soft)] text-[var(--mp-accent)] text-xs font-semibold hover:brightness-95 transition-all"
                    >
                      Launch Scorer
                    </button>
                  </div>
                ))}
              </div>
            </motion.section>
          )}
        </div>
      )}

      {/* REGISTRATIONS TAB */}
      {tab === 'registrations' && (
        <section className="rounded-2xl border border-[var(--mp-border)] bg-[var(--mp-surface)] overflow-hidden">
          <div className="p-5 border-b border-[var(--mp-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[var(--mp-accent)]" />
                <h2 className="text-base font-bold text-[var(--mp-text-primary)]">
                  Player Registrations &amp; Google Forms Import
                </h2>
              </div>
              <p className="text-xs text-[var(--mp-text-secondary)]">
                {tournament.googleFormConnected
                  ? 'Form responses appear here after a sync'
                  : 'No Google Form is connected. This list stays empty until players register.'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleSync}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[var(--mp-accent)] text-[var(--mp-on-accent)] text-xs font-semibold hover:bg-[var(--mp-accent-hover)] inline-flex items-center gap-2 transition-colors whitespace-nowrap self-start sm:self-auto"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync Google Form</span>
            </button>
          </div>

          {syncMessage && (
            <div
              role="status"
              className="px-5 py-2.5 bg-[var(--mp-accent-soft)] text-xs font-medium text-[var(--mp-accent)] border-b border-[var(--mp-border)]"
            >
              {syncMessage}
            </div>
          )}

          {/* Filter Bar */}
          <div className="px-5 py-3 border-b border-[var(--mp-border)] bg-[var(--mp-surface-alt)]/30 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(['ALL', 'PENDING', 'DUPLICATE', 'APPROVED', 'REJECTED'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setRegFilter(st)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  regFilter === st
                    ? 'bg-[var(--mp-surface)] text-[var(--mp-text-primary)] shadow-xs'
                    : 'text-[var(--mp-text-secondary)] hover:text-[var(--mp-text-primary)]'
                }`}
              >
                {st === 'ALL' ? 'All' : st[0] + st.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          {filteredRegistrations.length === 0 ? (
            <p className="px-5 py-8 text-sm text-[var(--mp-text-secondary)]">
              No player registrations yet.
            </p>
          ) : (
          <div className="divide-y divide-[var(--mp-border)]/70">
            {filteredRegistrations.map((reg) => (
              <div
                key={reg.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--mp-text-primary)]">
                    {reg.playerName}
                  </p>
                  <p className="text-xs text-[var(--mp-text-secondary)] mt-0.5">
                    {reg.role} · Preferred: {reg.preferredTeam} ·{' '}
                    {reg.source === 'GOOGLE_FORM' ? 'Google Form' : 'Manual'}
                    {reg.externalResponseId ? ` (${reg.externalResponseId})` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {reg.status === 'PENDING' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onApproveRegistration(reg.id)}
                        aria-label={`Approve ${reg.playerName}`}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[var(--mp-accent-soft)] text-[var(--mp-accent)] text-xs font-semibold hover:brightness-95 inline-flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRejectRegistration(reg.id)}
                        aria-label={`Reject ${reg.playerName}`}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--mp-border)] text-xs font-semibold text-[var(--mp-text-secondary)] hover:text-[var(--mp-danger)] inline-flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </>
                  )}
                  {reg.status === 'DUPLICATE' && (
                    <button
                      type="button"
                      onClick={() => onMergeDuplicate(reg.id)}
                      aria-label={`Merge duplicate registration for ${reg.playerName}`}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[var(--mp-warning-soft)] text-[var(--mp-warning)] text-xs font-semibold hover:brightness-95 inline-flex items-center gap-1.5"
                    >
                      <GitMerge className="w-3.5 h-3.5" />
                      <span>Merge Duplicate</span>
                    </button>
                  )}
                  {reg.status === 'APPROVED' && (
                    <span className="text-xs font-semibold text-[var(--mp-accent)]">Approved</span>
                  )}
                  {reg.status === 'REJECTED' && (
                    <span className="text-xs font-semibold text-[var(--mp-text-secondary)]">
                      Rejected
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
          )}
        </section>
      )}

      {/* TEAMS & SQUADS TAB */}
      {tab === 'teams' && tournament.teams.length === 0 && (
        <p className="rounded-2xl border border-[var(--mp-border)] bg-[var(--mp-surface)] p-8 text-sm text-[var(--mp-text-secondary)]">
          No teams in this tournament yet.
        </p>
      )}

      {tab === 'teams' && tournament.teams.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tournament.teams.map((team) => (
            <div
              key={team.id}
              className="rounded-2xl border border-[var(--mp-border)] bg-[var(--mp-surface)] p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: team.accentColor }}
                    aria-hidden="true"
                  />
                  <h3 className="font-display text-base font-bold text-[var(--mp-text-primary)]">
                    {team.name}
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-mono-num text-[var(--mp-text-secondary)]">
                  <Users className="w-3.5 h-3.5" />
                  {team.players.length}
                </span>
              </div>
              {team.players.length === 0 ? (
                <p className="text-xs text-[var(--mp-text-secondary)]">
                  Squad not listed yet. A playing XI is created when you launch a match.
                </p>
              ) : (
                <>
                  <ul className="divide-y divide-[var(--mp-border)]/60 text-xs">
                    {team.players.slice(0, 6).map((p) => (
                      <li key={p.id} className="py-2 flex items-center justify-between">
                        <span className="font-medium text-[var(--mp-text-primary)]">{p.name}</span>
                        <span className="text-[var(--mp-text-secondary)]">{p.role}</span>
                      </li>
                    ))}
                  </ul>
                  {team.players.length > 6 && (
                    <p className="text-[11px] text-[var(--mp-text-secondary)]">
                      +{team.players.length - 6} more squad players
                    </p>
                  )}
                </>
              )}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
