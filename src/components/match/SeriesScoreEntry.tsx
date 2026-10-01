import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Undo2, Zap } from 'lucide-react';
import { cn } from '../../lib/utils';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { PlayerIdentity, hasNickname } from './PlayerIdentity';
import {
    SeriesWinCondition,
    bestOfForSeries,
    evaluateSeries,
    isSeriesOver,
    minimumGamesRequired,
    playableGames,
    seriesBlockLabel,
} from '../../lib/series';
import type { SeriesFormat, SeriesGame, SeriesOutcome } from '../../lib/series';

interface GameRow {
    left: string;
    right: string;
    seriesNumber: number;
}

interface SeriesScoreEntryProps {
    /** Left column player — the parent decides whose side that is (usually the logged-in player). */
    leftName: string;
    /** In-game nickname, shown on its own gamepad line under the username. */
    leftNickname?: string | null;
    leftAvatarUrl?: string | null;
    rightName: string;
    rightNickname?: string | null;
    rightAvatarUrl?: string | null;
    format: SeriesFormat;
    /**
     * Whether a level series can go to a tiebreak replay. True only for solo knockout matches:
     * league / group / Swiss record a level series as a draw, and a level team sub-match is settled
     * one level up by the tie itself.
     */
    allowTiebreak: boolean;
    /** Games already reported, in the same left/right orientation as the labels. */
    initialGames?: SeriesGame[];
    /** Fires on every edit. `isComplete` means the series is finished and safe to submit. */
    onChange: (games: SeriesGame[], outcome: SeriesOutcome, isComplete: boolean) => void;
    /** False for viewers who can't report this match — the games still render, read-only. */
    editable?: boolean;
}

const isFilled = (row: GameRow) => row.left !== '' && row.right !== '';

/** Games recorded so far in one series: the unbroken run from the top, so a gap ends the record. */
const contiguousFilled = (rows: GameRow[]) => {
    let count = 0;
    while (count < rows.length && isFilled(rows[count])) count++;
    return count;
};

/** Groups rows into their series, in order, keeping each block's index into the flat list. */
function groupRows(rows: GameRow[]): { seriesNumber: number; rows: GameRow[]; offset: number }[] {
    const blocks: { seriesNumber: number; rows: GameRow[]; offset: number }[] = [];

    rows.forEach((row, index) => {
        const last = blocks[blocks.length - 1];
        if (last && last.seriesNumber === row.seriesNumber) last.rows.push(row);
        else blocks.push({ seriesNumber: row.seriesNumber, rows: [row], offset: index });
    });

    return blocks;
}

/** Lays every series out at full length, so a Bo5 shows five rows from the start. */
function buildRows(initialGames: SeriesGame[] | undefined, format: SeriesFormat): GameRow[] {
    const games = initialGames ?? [];
    const seriesCount = games.length === 0 ? 1 : Math.max(...games.map(g => g.seriesNumber));
    const rows: GameRow[] = [];

    for (let seriesNumber = 1; seriesNumber <= seriesCount; seriesNumber++) {
        const bestOf = bestOfForSeries(seriesNumber, format);
        // Only what could have been played: a game recorded after the series was already decided
        // is one the server will refuse, so it must not come back into the form as an edit.
        const played = playableGames(
            games.filter(g => g.seriesNumber === seriesNumber),
            bestOf,
            format.condition,
        );

        for (let i = 0; i < bestOf; i++) {
            const game = played[i];
            rows.push({
                left: game ? String(game.homeScore) : '',
                right: game ? String(game.awayScore) : '',
                seriesNumber,
            });
        }
    }

    return rows;
}

function collectGames(rows: GameRow[]): SeriesGame[] {
    const games: SeriesGame[] = [];

    for (const block of groupRows(rows)) {
        for (const row of block.rows) {
            if (!isFilled(row)) break;
            games.push({
                homeScore: parseInt(row.left, 10),
                awayScore: parseInt(row.right, 10),
                seriesNumber: block.seriesNumber,
            });
        }
    }

    return games;
}

/**
 * Best-of entry: the whole series is laid out, but only the games that need playing are open. Web
 * port of gamehubz-mobile/src/components/match/SeriesScoreEntry.tsx.
 *
 * A Bo5 shows five rows from the start with the last two dimmed, because three is the fewest that
 * can settle it. Each further row unlocks only once the score makes it necessary, so the format's
 * shape is visible up front while the form never asks for a game that cannot change the result.
 *
 * Everything is computed from the shared series module, the same rules the server enforces on
 * submit, so what the form calls finished is what the server accepts.
 */
export function SeriesScoreEntry({
    leftName,
    leftNickname,
    leftAvatarUrl,
    rightName,
    rightNickname,
    rightAvatarUrl,
    format,
    allowTiebreak,
    initialGames,
    onChange,
    editable = true,
}: SeriesScoreEntryProps) {
    const { t } = useTranslation('match');
    const { t: tw } = useTranslation('web');
    // The raw `format` prop is fine here: the initializer runs once, so identity churn can't reach it.
    const [rows, setRows] = useState<GameRow[]>(() => buildRows(initialGames, format));

    // Callers build the format object inline, so a fresh identity arrives on every parent render.
    // Rebuilding it from its primitive fields keeps everything memoised below stable — otherwise the
    // outcome recomputes each render, the onChange effect fires, the parent sets state from it, and
    // that re-render produces yet another format object: an unbounded update loop.
    const stableFormat = useMemo<SeriesFormat>(
        () => ({ bestOf: format.bestOf, tiebreakBestOf: format.tiebreakBestOf, condition: format.condition }),
        [format.bestOf, format.tiebreakBestOf, format.condition],
    );

    const games = useMemo(() => collectGames(rows), [rows]);
    const outcome = useMemo(() => evaluateSeries(games, stableFormat), [games, stableFormat]);

    useEffect(() => {
        // Reportable as soon as the current series is played out. A level knockout series counts:
        // the tiebreak is a game still to be played, often days later, so the server records the
        // series and parks the match awaiting it rather than forcing one all-in-one submission.
        const isComplete = games.length > 0 && outcome.currentSeriesOver;

        onChange(games, outcome, isComplete);
        // onChange identity is not stable across parent renders; the payload is what matters.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [games, outcome, allowTiebreak]);

    const setCell = (index: number, side: 'left' | 'right', value: string) => {
        const digits = value.replace(/[^0-9]/g, '').slice(0, 3);
        setRows(current => current.map((r, i) => (i === index ? { ...r, [side]: digits } : r)));
    };

    const startTiebreak = () => {
        setRows(current => {
            const next = outcome.currentSeriesNumber + 1;
            const length = bestOfForSeries(next, stableFormat);
            return [
                ...current,
                ...Array.from({ length }, () => ({ left: '', right: '', seriesNumber: next })),
            ];
        });
    };

    /** Clears the last recorded game rather than removing its row — the layout stays put. */
    const undoLastGame = () => {
        setRows(current => {
            const lastFilled = current.map(isFilled).lastIndexOf(true);
            if (lastFilled < 0) return current;
            return current.map((r, i) => (i === lastFilled ? { ...r, left: '', right: '' } : r));
        });
    };

    // Reserve the nickname line on both sides when either player has one, so the two columns line up.
    const pairingHasNickname = hasNickname(leftNickname) || hasNickname(rightNickname);

    const isSingleGame = stableFormat.bestOf <= 1 && outcome.currentSeriesNumber === 1;
    const isAggregate = stableFormat.condition === SeriesWinCondition.AggregateScore;

    // How far each series is opened up: the games it must play whatever happens, then one more at a
    // time for as long as the score leaves the outcome open. A settled series opens nothing further.
    const blocks = useMemo(() => groupRows(rows).map(block => {
        const bestOf = bestOfForSeries(block.seriesNumber, stableFormat);
        const played = contiguousFilled(block.rows);
        const settled = isSeriesOver(
            games.filter(g => g.seriesNumber === block.seriesNumber),
            bestOf,
            stableFormat.condition,
        );

        const unlocked = settled
            ? played
            : Math.min(bestOf, Math.max(minimumGamesRequired(bestOf, stableFormat.condition), played + 1));

        return { ...block, bestOf, played, unlocked };
    }), [rows, games, stableFormat]);

    const cellClass = (open: boolean, tone: 'left' | 'right') => cn(
        'w-full text-center font-semibold h-12 rounded-2xl border outline-none transition-colors disabled:cursor-not-allowed placeholder:text-[#1E293B]',
        tone === 'left' ? 'text-primary' : 'text-white',
        open
            ? 'bg-background-deep text-xl border-primary/30 focus:border-primary/60'
            : 'bg-background-deep/60 text-lg border-white/[0.06] focus:border-primary/30',
    );

    return (
        <div className={cn('flex flex-col gap-3', !editable && 'opacity-60')}>
            {!isSingleGame && (
                <div className="flex flex-row items-center justify-between px-1">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-[2px]">
                        {t('series.bestOfN', { n: stableFormat.bestOf })} · {isAggregate ? t('series.aggregateScore') : t('series.matchWins')}
                    </span>
                    {games.length > 0 && editable && (
                        <button
                            type="button"
                            onClick={undoLastGame}
                            className="flex flex-row items-center gap-1 text-slate-500 hover:text-slate-300 transition-colors"
                        >
                            <Undo2 size={13} />
                            <span className="text-[10px] font-bold uppercase tracking-wider">{t('series.undoGame')}</span>
                        </button>
                    )}
                </div>
            )}

            <div className="rounded-[20px] bg-card/60 border border-white/[0.04] overflow-hidden">
                {/* Player headers: avatar plus both names. Who is entering a score for whom matters
                    more here than anywhere, so the in-game nickname stays visible. */}
                <div className="flex flex-row items-start px-4 pt-4 pb-2">
                    <span className="w-16 shrink-0" />
                    <div className="flex-1 min-w-0 flex flex-col items-center gap-1.5">
                        <PlayerAvatar src={leftAvatarUrl ?? undefined} name={leftName} size="sm" />
                        <PlayerIdentity
                            username={leftName}
                            nickname={leftNickname}
                            tone="home"
                            reserveNicknameSpace={pairingHasNickname}
                        />
                    </div>
                    <span className="w-8 shrink-0" />
                    <div className="flex-1 min-w-0 flex flex-col items-center gap-1.5">
                        <PlayerAvatar src={rightAvatarUrl ?? undefined} name={rightName} size="sm" />
                        <PlayerIdentity
                            username={rightName}
                            nickname={rightNickname}
                            tone="away"
                            reserveNicknameSpace={pairingHasNickname}
                        />
                    </div>
                </div>

                {blocks.map(block => (
                    <div key={block.seriesNumber}>
                        {block.seriesNumber > 1 && (
                            <div className="flex flex-row items-center gap-2 px-4 pt-3 pb-1">
                                <Zap size={12} className="text-warning" />
                                <span className="text-[10px] font-semibold text-warning uppercase tracking-[2px]">
                                    {seriesBlockLabel(block.seriesNumber)} · Bo{block.bestOf}
                                </span>
                            </div>
                        )}

                        {block.rows.map((row, positionInSeries) => {
                            const index = block.offset + positionInSeries;
                            // Beyond what the score has made necessary: shown so the format's length
                            // is visible, dimmed and closed so it can't be filled out of turn.
                            const locked = positionInSeries >= block.unlocked;
                            // The one row the reporter is being asked for right now.
                            const open = !locked && !isFilled(row) && positionInSeries === block.played;
                            const gameLabel = isSingleGame ? t('series.score') : t('series.gameN', { n: positionInSeries + 1 });
                            return (
                                <div
                                    key={index}
                                    className={cn(
                                        'flex flex-row items-center px-4 py-2',
                                        open && 'bg-primary/[0.04]',
                                        locked && 'opacity-35',
                                    )}
                                >
                                    <span className={cn(
                                        'w-16 shrink-0 text-[11px] font-bold uppercase tracking-wider',
                                        open ? 'text-primary' : 'text-slate-500',
                                    )}>
                                        {gameLabel}
                                    </span>

                                    <div className="flex-1 min-w-0">
                                        <input
                                            type="text"
                                            inputMode="numeric"
                                            aria-label={`${gameLabel} — ${leftName}`}
                                            className={cellClass(open, 'left')}
                                            placeholder={locked ? '–' : '0'}
                                            value={row.left}
                                            onChange={e => setCell(index, 'left', e.target.value)}
                                            disabled={!editable || locked}
                                        />
                                    </div>

                                    <span className="w-8 shrink-0 text-center text-[11px] font-semibold text-slate-600">:</span>

                                    <div className="flex-1 min-w-0">
                                        <input
                                            type="text"
                                            inputMode="numeric"
                                            aria-label={`${gameLabel} — ${rightName}`}
                                            className={cellClass(open, 'right')}
                                            placeholder={locked ? '–' : '0'}
                                            value={row.right}
                                            onChange={e => setCell(index, 'right', e.target.value)}
                                            disabled={!editable || locked}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ))}

                {!isSingleGame && <SeriesSummary outcome={outcome} format={stableFormat} leftName={leftName} rightName={rightName} />}
            </div>

            {outcome.isLevel && allowTiebreak && editable && (
                <button
                    type="button"
                    onClick={startTiebreak}
                    className="rounded-[20px] p-4 flex flex-row items-center gap-3 bg-warning/[0.08] border border-warning/20 text-left hover:bg-warning/[0.12] transition-colors"
                >
                    <span className="w-10 h-10 rounded-2xl bg-warning/15 flex items-center justify-center shrink-0 text-warning">
                        <Zap size={18} />
                    </span>
                    <span className="flex-1 min-w-0">
                        <span className="block text-[10px] font-semibold text-warning uppercase tracking-[2px]">{t('series.matchTied')}</span>
                        <span className="block text-[11px] text-slate-400 mt-0.5">
                            {tw('series.tapToPlayTiebreak', { n: bestOfForSeries(outcome.currentSeriesNumber + 1, stableFormat) })}
                        </span>
                    </span>
                    <ChevronRight size={18} className="text-warning shrink-0" />
                </button>
            )}
        </div>
    );
}

/** The running / final line under the games: who leads, who won, and why the form stopped asking. */
function SeriesSummary({
    outcome,
    format,
    leftName,
    rightName,
}: {
    outcome: SeriesOutcome;
    format: SeriesFormat;
    leftName: string;
    rightName: string;
}) {
    const { t } = useTranslation('match');
    const { homeHeadline, awayHeadline, currentSeriesOver, isLevel, gamesInCurrentSeries, currentSeriesBestOf } = outcome;

    if (gamesInCurrentSeries === 0) {
        return (
            <div className="px-4 py-3 border-t border-white/[0.04]">
                <p className="text-[11px] text-slate-500 text-center">{t('series.enterGameOne')}</p>
            </div>
        );
    }

    const leader = homeHeadline > awayHeadline ? leftName : rightName;
    const clinchedEarly = currentSeriesOver && gamesInCurrentSeries < currentSeriesBestOf;

    return (
        <div className="px-4 py-3 border-t border-white/[0.04] flex flex-col items-center">
            <div className="flex flex-row items-baseline gap-2">
                <span className="text-2xl font-semibold text-primary">{homeHeadline}</span>
                <span className="text-sm font-semibold text-slate-600">—</span>
                <span className="text-2xl font-semibold text-white">{awayHeadline}</span>
            </div>

            {currentSeriesOver ? (
                <p className={cn('text-[11px] font-bold mt-1 text-center', isLevel ? 'text-warning' : 'text-primary')}>
                    {isLevel
                        ? t('series.seriesLevel')
                        : t('series.winsTheSeries', { leader, high: Math.max(homeHeadline, awayHeadline), low: Math.min(homeHeadline, awayHeadline) })}
                    {clinchedEarly ? t('series.endedAfterGame', { n: gamesInCurrentSeries }) : ''}
                </p>
            ) : (
                <p className="text-[11px] text-slate-500 mt-1 text-center">
                    {format.condition === SeriesWinCondition.AggregateScore
                        ? t('series.gamesPlayed', { played: gamesInCurrentSeries, total: currentSeriesBestOf })
                        : t('series.gameOfUpTo', { n: gamesInCurrentSeries + 1, total: currentSeriesBestOf })}
                </p>
            )}
        </div>
    );
}
