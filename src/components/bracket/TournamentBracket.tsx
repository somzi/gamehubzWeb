import { dateLocale } from '../../i18n';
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
    UNIT,
    getRoundStatus,
    traceMyPath,
    useBracketZoom,
} from './bracketShared';
import { parseUtcDate } from '../../lib/utils';
import type { BracketMatchData, BracketRound } from '../../types/bracket';

/** Absolute top of a match card within its round's match-area box. */
function computeMatchTop(roundIdx: number, matchIdx: number): number {
    if (roundIdx === 0) return matchIdx * UNIT;
    // Center between the two feeder matches from the previous round
    return ((2 * matchIdx + 1) * Math.pow(2, roundIdx - 1) - 0.5) * UNIT;
}

interface TournamentBracketProps {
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

/**
 * Web port of gamehubz-mobile/src/components/bracket/TournamentBracket.tsx — the binary-tree
 * winners bracket. Geometry (card size, connector lane, feeder centring) is unchanged; the RN
 * horizontal ScrollView becomes `overflow-x-auto` and the connector Views become absolutely
 * positioned divs.
 *
 * The one real difference is the zoom: the phone hard-codes 0.7 because it never fits, while here
 * the initial scale is measured against the container (see useBracketZoom), so a laptop shows the
 * whole bracket at 1:1 with no sideways scrolling and a phone still degrades to a scroll strip.
 */
export function TournamentBracket({
    rounds,
    onMatchClick,
    currentUserId,
    currentUsername,
    isAdmin,
    onEditDeadline,
    tournamentStatus,
    isTeamTournament,
    headerLeft,
}: TournamentBracketProps) {
    const { t } = useTranslation('bracket');
    /* Total height of the match area — driven by the first (largest) round */
    const maxR1 = rounds?.[0]?.matches.length || 1;
    const totalH = maxR1 * UNIT - BASE_GAP + CARD_OVERHANG;

    /* Best-of caption per round. It lives in the header, not on the cards: the cards sit in fixed
       MATCH_H slots, so a strip on them would overflow into the next slot. */
    const roundFormats = useMemo(() => (rounds ?? []).map(r => roundSeriesFormat(r.matches)), [rounds]);
    /* One height for every column, so the cards of all rounds stay on the same baseline. */
    const headerH = HEADER_H + (roundFormats.some(Boolean) ? FORMAT_ROW_H : 0);

    /* Exact pixel dimensions of the bracket canvas */
    const roundCount = rounds?.length ?? 0;
    const contentWidth = roundCount * MATCH_W + Math.max(0, roundCount - 1) * CONNECTOR_W;
    const contentHeight = headerH + totalH;

    const { containerRef, scale, zoomIn, zoomOut } = useBracketZoom(contentWidth, 0.7);

    /* Match id → Match lookup */
    const matchById = useMemo(() => {
        const map: Record<string, BracketMatchData> = {};
        (rounds ?? []).forEach(r => r.matches.forEach(m => { map[m.id] = m; }));
        return map;
    }, [rounds]);

    const myPathIds = useMemo(
        () => traceMyPath(rounds ?? [], matchById, currentUserId, currentUsername),
        [rounds, matchById, currentUserId, currentUsername],
    );

    if (!rounds?.length) return null;

    const innerContent = (
        <div className="flex flex-row items-start">
            {rounds.map((round, roundIdx) => {
                const roundStatus = getRoundStatus(round);
                const isLastRound = roundIdx === rounds.length - 1;
                const canEditRound = isAdmin && tournamentStatus !== 4 && roundStatus !== 'completed';

                return (
                    <Fragment key={round.roundNumber}>
                        {/* ── Round column ──────────────────────────────── */}
                        <div style={{ width: MATCH_W }}>
                            {/* Header pill */}
                            <div
                                className="flex flex-col items-center justify-end pb-2.5"
                                style={{ height: headerH }}
                            >
                                <div className="flex flex-row items-center gap-1.5">
                                    <span
                                        className="flex flex-row items-center gap-1.5 px-3 py-1.5 rounded-full border"
                                        style={{
                                            backgroundColor: roundStatus === 'active' ? 'rgba(79,70,229,0.8)' : 'rgba(255,255,255,0.03)',
                                            borderColor: roundStatus === 'active' ? 'rgba(129,140,248,0.4)' : 'rgba(255,255,255,0.07)',
                                        }}
                                    >
                                        {roundStatus === 'completed' && (
                                            <span aria-hidden className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#34D399' }} />
                                        )}
                                        {roundStatus === 'active' && (
                                            <span aria-hidden className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#C7D2FE' }} />
                                        )}
                                        <span
                                            className="text-[11px] font-bold truncate max-w-[120px]"
                                            style={{
                                                color: roundStatus === 'active' ? '#FFFFFF' : roundStatus === 'completed' ? '#64748B' : '#94A3B8',
                                            }}
                                        >
                                            {round.name}
                                        </span>
                                        <span
                                            className="text-[10px] font-semibold"
                                            style={{ color: roundStatus === 'active' ? 'rgba(199,210,254,0.7)' : '#475569' }}
                                        >
                                            {round.matches.length}
                                        </span>
                                    </span>

                                    {/* Admin calendar button */}
                                    {canEditRound && (
                                        <button
                                            type="button"
                                            onClick={() => onEditDeadline?.(round)}
                                            aria-label={`${t('card.editSchedule')} · ${round.name}`}
                                            className="w-7 h-7 rounded-full flex items-center justify-center"
                                            style={{
                                                backgroundColor: 'rgba(99,102,241,0.1)',
                                                border: '1px solid rgba(99,102,241,0.2)',
                                                color: '#818CF8',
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

                            {/* Match cards — absolutely positioned within the match area */}
                            <div className="relative" style={{ width: MATCH_W, height: totalH }}>
                                {round.matches.map((match, matchIdx) => (
                                    <div
                                        key={match.id}
                                        className="absolute left-0"
                                        style={{ top: computeMatchTop(roundIdx, matchIdx), width: MATCH_W }}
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

                        {/* ── Connector column ──────────────────────────── */}
                        {!isLastRound && (
                            <div className="relative" style={{ width: CONNECTOR_W, height: headerH + totalH }}>
                                {Array.from({ length: Math.floor(round.matches.length / 2) }, (_, j) => {
                                    const topMatch = round.matches[2 * j];
                                    const botMatch = round.matches[2 * j + 1];
                                    if (!topMatch || !botMatch) return null;

                                    const topCenter = headerH + computeMatchTop(roundIdx, 2 * j) + MATCH_H / 2;
                                    const botCenter = headerH + computeMatchTop(roundIdx, 2 * j + 1) + MATCH_H / 2;
                                    const midCenter = (topCenter + botCenter) / 2;
                                    const halfW = CONNECTOR_W / 2;

                                    // Determine if this connector is on "my path"
                                    const nextMatch = topMatch.nextMatchId
                                        ? matchById[topMatch.nextMatchId]
                                        : botMatch.nextMatchId
                                            ? matchById[botMatch.nextMatchId]
                                            : null;
                                    const onMyPath =
                                        (myPathIds.has(topMatch.id) || myPathIds.has(botMatch.id)) &&
                                        !!nextMatch && myPathIds.has(nextMatch.id);
                                    const lineColor = onMyPath ? LINE_MY_PATH : LINE_DEFAULT;

                                    return (
                                        <Fragment key={j}>
                                            {/* Top horizontal stub */}
                                            <span className="absolute" style={{ left: 0, top: topCenter - STROKE / 2, width: halfW, height: STROKE, backgroundColor: lineColor }} />
                                            {/* Bottom horizontal stub */}
                                            <span className="absolute" style={{ left: 0, top: botCenter - STROKE / 2, width: halfW, height: STROKE, backgroundColor: lineColor }} />
                                            {/* Vertical connector */}
                                            <span className="absolute" style={{ left: halfW - STROKE / 2, top: topCenter, width: STROKE, height: botCenter - topCenter, backgroundColor: lineColor }} />
                                            {/* Right stub into next-round match */}
                                            <span className="absolute" style={{ left: halfW, top: midCenter - STROKE / 2, width: halfW, height: STROKE, backgroundColor: lineColor }} />
                                        </Fragment>
                                    );
                                })}
                            </div>
                        )}
                    </Fragment>
                );
            })}
        </div>
    );

    return (
        <div ref={containerRef}>
            <BracketZoomControls scale={scale} zoomIn={zoomIn} zoomOut={zoomOut} headerLeft={headerLeft} />

            <div className="overflow-x-auto px-4 pt-3 pb-8">
                {/*
                  Outer box is explicitly sized to the SCALED dimensions so the scroll container
                  only allocates real visual space — no excess blank area. The inner box lives
                  absolutely inside and scales from the top-left origin.
                */}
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
