import i18n, { dateLocale } from '../../i18n';
import { Fragment, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays, Clock } from 'lucide-react';
import { BracketMatch, teamProgressFrom } from './BracketMatch';
import { BracketZoomControls } from './BracketZoomControls';
import { SeriesFormatChip, roundSeriesFormat } from './SeriesFormatChip';
import {
    BASE_GAP,
    CARD_OVERHANG,
    CONNECTOR_W,
    FORMAT_ROW_H,
    HEADER_H,
    LINE_DEFAULT,
    LINE_MY_PATH,
    MATCH_H,
    MATCH_W,
    STROKE,
    getRoundStatus,
    traceMyPath,
    useBracketZoom,
} from './bracketShared';
import { parseUtcDate } from '../../lib/utils';
import type { BracketMatchData, BracketRound } from '../../types/bracket';

// LB layout is a flat column-per-round grid: match counts don't halve cleanly between rounds
// (a "minor" consolidation round is followed by a "major" round with the same count once a
// fresh batch of WB losers drops in), so the binary-tree connector geometry used by
// TournamentBracket doesn't apply. Cards are stacked top-to-bottom inside each round column,
// and connectors are instead drawn data-driven from each match's nextMatchId (see `connectors`):
// this works for the irregular LB topology and still forms a clean Y-merge for paired feeders,
// matching the winners-bracket look.

interface LosersBracketProps {
    rounds: BracketRound[];
    onMatchClick?: (match: BracketMatchData) => void;
    currentUserId?: string;
    currentUsername?: string;
    isAdmin?: boolean;
    onEditDeadline?: (round: BracketRound) => void;
    tournamentStatus?: number;
    isTeamTournament?: boolean;
    /** Rendered on the left of the zoom-controls row (e.g. the admin Help Requests pill). */
    headerLeft?: ReactNode;
}

// LB rounds alternate: round 1 takes WB R1 losers, round 2 takes WB R2 losers, then 3 is a
// consolidation, 4 takes WB R3 losers, and so on. We label them so participants can tell at
// a glance whether a fresh wave of losers will drop into this round.
//
// We anchor "LB Final" / "LB Semifinal" to the MAX persisted round number rather than the
// length of the visible rounds array — the DE bye cascade can collapse early LB rounds out
// of the structure (a 5-player bracket has no LB R1 to show), and we don't want a collapse
// to push every later round's label up by one.
function getLbRoundLabel(roundNumber: number, maxRoundNumber: number): string {
    if (roundNumber === maxRoundNumber) return i18n.t('bracket:card.lbFinal');
    if (roundNumber === maxRoundNumber - 1) return i18n.t('bracket:card.lbSemifinal');
    return i18n.t('bracket:card.lbRound', { n: roundNumber });
}

/** Web port of gamehubz-mobile/src/components/bracket/LosersBracket.tsx. */
export function LosersBracket({
    rounds,
    onMatchClick,
    currentUserId,
    currentUsername,
    isAdmin,
    onEditDeadline,
    tournamentStatus,
    isTeamTournament,
    headerLeft,
}: LosersBracketProps) {
    const { t } = useTranslation('bracket');
    const roundCount = rounds?.length ?? 0;
    const maxRoundNumber = roundCount ? Math.max(...rounds.map(r => r.roundNumber)) : 0;
    const contentWidth = roundCount * MATCH_W + Math.max(0, roundCount - 1) * CONNECTOR_W;

    const { containerRef, scale, zoomIn, zoomOut } = useBracketZoom(contentWidth, 0.85);

    // Best-of caption per round. It belongs in the header rather than on the cards, which sit in
    // fixed MATCH_H slots and would collide with each other if they grew.
    const roundFormats = useMemo(() => (rounds ?? []).map(r => roundSeriesFormat(r.matches)), [rounds]);
    // One height for every column, so cards across rounds stay on the same baseline.
    const headerH = HEADER_H + (roundFormats.some(Boolean) ? FORMAT_ROW_H : 0);

    // Match lookup, used by the path tracer.
    const matchById = useMemo(() => {
        const map: Record<string, BracketMatchData> = {};
        (rounds ?? []).forEach(r => r.matches.forEach(m => { map[m.id] = m; }));
        return map;
    }, [rounds]);

    // Feeder-centered layout. Each match is positioned on the vertical center of the matches that
    // feed it (its nextMatch predecessors) — exactly how the winners bracket centers a match
    // between its two feeders — so connectors run straight/clean instead of tangling, which is what
    // happens when every round is centered independently. The first round (and any match whose
    // feeders were collapsed out in a small/bye bracket) falls back to even stacking, and a
    // per-column guard guarantees cards never overlap.
    const layout = useMemo(() => {
        const P = MATCH_W + CONNECTOR_W;
        const SLOT = MATCH_H + BASE_GAP;

        // targetMatchId -> ids of the matches whose winner advances into it
        const feedersOf: Record<string, string[]> = {};
        (rounds ?? []).forEach(r => r.matches.forEach(m => {
            if (m.nextMatchId) (feedersOf[m.nextMatchId] ??= []).push(m.id);
        }));

        const pos: Record<string, { roundIdx: number; top: number; centerY: number; rightX: number; leftX: number }> = {};
        let areaH = 0;

        (rounds ?? []).forEach((round, roundIdx) => {
            let cursor = -Infinity; // top of the previously placed card in this column + SLOT
            round.matches.forEach((m, matchIdx) => {
                // Only feeders already placed (always in an earlier column, since they point forward).
                const feeders = (feedersOf[m.id] ?? []).filter(fid => pos[fid]);
                let desired: number;
                if (roundIdx === 0 || feeders.length === 0) {
                    desired = matchIdx === 0 ? 0 : cursor;
                } else {
                    desired = feeders.reduce((sum, fid) => sum + pos[fid].top, 0) / feeders.length;
                }
                const top = matchIdx === 0 ? desired : Math.max(desired, cursor);
                pos[m.id] = {
                    roundIdx,
                    top,
                    centerY: headerH + top + MATCH_H / 2,
                    rightX: roundIdx * P + MATCH_W,
                    leftX: roundIdx * P,
                };
                cursor = top + SLOT;
                if (top + MATCH_H > areaH) areaH = top + MATCH_H;
            });
        });

        return { pos, areaH };
    }, [rounds, headerH]);

    const totalH = layout.areaH + CARD_OVERHANG;
    const contentHeight = headerH + totalH;

    const myPathIds = useMemo(
        () => traceMyPath(rounds ?? [], matchById, currentUserId, currentUsername),
        [rounds, matchById, currentUserId, currentUsername],
    );

    // One connector per match → its nextMatch (forward, same-stage only). Paired feeders that
    // share a target naturally combine into the winners-bracket-style Y-merge. The LB final has
    // no in-stage nextMatch (the grand final is a separate stage), so it simply draws none.
    const connectors = useMemo(() => {
        const segs: { id: string; sx: number; sy: number; tx: number; ty: number; color: string }[] = [];
        (rounds ?? []).forEach(round => {
            round.matches.forEach(m => {
                if (!m.nextMatchId) return;
                const src = layout.pos[m.id];
                const tgt = layout.pos[m.nextMatchId];
                if (!src || !tgt || tgt.roundIdx <= src.roundIdx) return;
                const onMyPath = myPathIds.has(m.id) && myPathIds.has(m.nextMatchId);
                segs.push({
                    id: m.id,
                    sx: src.rightX,
                    sy: src.centerY,
                    tx: tgt.leftX,
                    ty: tgt.centerY,
                    color: onMyPath ? LINE_MY_PATH : LINE_DEFAULT,
                });
            });
        });
        return segs;
    }, [rounds, layout, myPathIds]);

    if (!rounds?.length) return null;

    const innerContent = (
        <div className="relative" style={{ width: contentWidth, height: contentHeight }}>
            {/* Connector lane — behind the cards, living in the gaps between columns. Each match
                links to its nextMatch (winner advances); paired feeders form a clean Y-merge that
                mirrors the winners-bracket connector styling. */}
            <div
                aria-hidden
                className="absolute top-0 left-0 pointer-events-none"
                style={{ width: contentWidth, height: contentHeight }}
            >
                {connectors.map(c => {
                    const midX = (c.sx + c.tx) / 2;
                    const vTop = Math.min(c.sy, c.ty);
                    const vH = Math.abs(c.ty - c.sy);
                    return (
                        <Fragment key={c.id}>
                            {/* stub out of the source card */}
                            <span className="absolute" style={{ left: c.sx, top: c.sy - STROKE / 2, width: midX - c.sx, height: STROKE, backgroundColor: c.color }} />
                            {/* vertical run across the gap */}
                            {vH > 0 && (
                                <span className="absolute" style={{ left: midX - STROKE / 2, top: vTop, width: STROKE, height: vH, backgroundColor: c.color }} />
                            )}
                            {/* stub into the target card */}
                            <span className="absolute" style={{ left: midX, top: c.ty - STROKE / 2, width: c.tx - midX, height: STROKE, backgroundColor: c.color }} />
                        </Fragment>
                    );
                })}
            </div>

            <div className="flex flex-row items-start">
                {rounds.map((round, roundIdx) => {
                    const roundStatus = getRoundStatus(round);
                    const canEditRound = isAdmin && tournamentStatus !== 4 && roundStatus !== 'completed';
                    const label = getLbRoundLabel(round.roundNumber, maxRoundNumber);

                    return (
                        <Fragment key={round.roundNumber}>
                            <div style={{ width: MATCH_W }}>
                                <div className="flex flex-col items-center justify-end pb-2.5" style={{ height: headerH }}>
                                    <div className="flex flex-row items-center gap-1.5">
                                        <span
                                            className="flex flex-row items-center gap-1.5 px-3 py-1.5 rounded-full border"
                                            style={{
                                                backgroundColor: roundStatus === 'active' ? 'rgba(244,63,94,0.7)' : 'rgba(255,255,255,0.03)',
                                                borderColor: roundStatus === 'active' ? 'rgba(251,113,133,0.4)' : 'rgba(255,255,255,0.07)',
                                            }}
                                        >
                                            {roundStatus === 'completed' && (
                                                <span aria-hidden className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#34D399' }} />
                                            )}
                                            {roundStatus === 'active' && (
                                                <span aria-hidden className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#FECDD3' }} />
                                            )}
                                            <span
                                                className="text-[11px] font-bold truncate max-w-[120px]"
                                                style={{
                                                    color: roundStatus === 'active' ? '#FFFFFF' : roundStatus === 'completed' ? '#64748B' : '#94A3B8',
                                                }}
                                            >
                                                {label}
                                            </span>
                                            <span
                                                className="text-[10px] font-semibold"
                                                style={{ color: roundStatus === 'active' ? 'rgba(254,205,211,0.85)' : '#475569' }}
                                            >
                                                {round.matches.length}
                                            </span>
                                        </span>

                                        {canEditRound && (
                                            <button
                                                type="button"
                                                onClick={() => onEditDeadline?.(round)}
                                                aria-label={`${t('card.editSchedule')} · ${label}`}
                                                className="w-7 h-7 rounded-full flex items-center justify-center"
                                                style={{
                                                    backgroundColor: 'rgba(244,63,94,0.1)',
                                                    border: '1px solid rgba(244,63,94,0.2)',
                                                    color: '#FB7185',
                                                }}
                                            >
                                                <CalendarDays size={12} />
                                            </button>
                                        )}
                                    </div>
                                    {round.roundDeadline && (
                                        <div className="flex flex-row items-center gap-1 mt-1">
                                            <Clock size={9} style={{ color: '#F87171' }} />
                                            <span className="text-[9px] font-semibold" style={{ color: '#F87171' }}>
                                                {parseUtcDate(round.roundDeadline).toLocaleDateString(dateLocale(), { month: 'short', day: 'numeric' })}
                                                {' '}
                                                {parseUtcDate(round.roundDeadline).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit', hour12: false })}
                                            </span>
                                        </div>
                                    )}
                                    {roundFormats[roundIdx] && (
                                        <SeriesFormatChip
                                            format={roundFormats[roundIdx]!}
                                            isTeamTournament={isTeamTournament}
                                            style={{ marginTop: 4 }}
                                        />
                                    )}
                                </div>

                                <div className="relative" style={{ width: MATCH_W, height: totalH }}>
                                    {round.matches.map(match => (
                                        <div
                                            key={match.id}
                                            className="absolute left-0"
                                            style={{ top: layout.pos[match.id]?.top ?? 0, width: MATCH_W }}
                                        >
                                            <BracketMatch
                                                home={match.home}
                                                away={match.away}
                                                startTime={match.startTime}
                                                status={match.status}
                                                onClick={onMatchClick ? () => onMatchClick(match) : undefined}
                                                currentUserId={currentUserId}
                                                currentUsername={currentUsername}
                                                isAdmin={isAdmin}
                                                isTeamTournament={isTeamTournament}
                                                proposedByUserId={(match as any).proposedByUserId ?? (match as any).ProposedByUserId ?? null}
                                                teamProgress={teamProgressFrom(match)}
                                                className={myPathIds.has(match.id) ? 'border-indigo-500/30' : undefined}
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {roundIdx < rounds.length - 1 && <div style={{ width: CONNECTOR_W }} />}
                        </Fragment>
                    );
                })}
            </div>
        </div>
    );

    return (
        <div ref={containerRef}>
            <BracketZoomControls scale={scale} zoomIn={zoomIn} zoomOut={zoomOut} headerLeft={headerLeft} />

            <div className="overflow-x-auto px-4 pt-3 pb-8">
                <div
                    className="relative overflow-hidden"
                    style={{ width: contentWidth * scale, height: contentHeight * scale }}
                >
                    <div
                        className="absolute top-0 left-0"
                        style={{
                            width: contentWidth,
                            height: contentHeight,
                            transform: `scale(${scale})`,
                            transformOrigin: 'top left',
                        }}
                    >
                        {innerContent}
                    </div>
                </div>
            </div>
        </div>
    );
}
