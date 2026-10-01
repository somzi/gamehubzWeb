import { useTranslation } from 'react-i18next';
import { Info } from 'lucide-react';
import { SegmentedToggle } from '../ui/SegmentedToggle';
import { BestOfInput } from './BestOfInput';
import {
    SeriesWinCondition,
    bestOfInlineDescription,
    normalizeBestOf,
    tiebreakDescription,
} from '../../lib/series';
import type { SeriesWinConditionValue } from '../../lib/series';

const FIELD_LABEL = 'block text-xs font-semibold text-slate-500 uppercase tracking-widest mb-2';
const FIELD_HINT = 'text-[11px] text-slate-500 mt-2 leading-4';

interface MatchFormatPickerProps {
    bestOf: number;
    onBestOfChange: (value: number) => void;
    winCondition: SeriesWinConditionValue;
    onWinConditionChange: (value: SeriesWinConditionValue) => void;
    /** Null = a level series is replayed under the match's own Best-of. */
    tiebreakBestOf: number | null;
    onTiebreakBestOfChange: (value: number | null) => void;
    /**
     * True when the tournament has a knockout phase, where a level series has to be replayed.
     * League / group / Swiss record it as a draw instead, so the tiebreak control is hidden.
     */
    hasKnockout: boolean;
    /**
     * True when that knockout is played AFTER another phase (groups or Swiss), which is the only
     * case where a second length means anything — a plain bracket is one phase, and its Best-of
     * already describes every match it plays.
     */
    hasSeparateKnockoutPhase?: boolean;
    /** What the phase before the knockout is called, for the labels: "Group Stage" / "Swiss Rounds". */
    firstPhaseLabel?: string;
    /** Null = the knockout is played over the same Best-of as the phase before it. */
    knockoutBestOf?: number | null;
    onKnockoutBestOfChange?: (value: number | null) => void;
    /** Team tournaments: the format applies to each individual game inside a tie. */
    isTeamTournament?: boolean;
    /** Locks the controls once the format can no longer be changed for this tournament. */
    disabled?: boolean;
}

/**
 * Series format for a tournament: how many games a match is played over, how the winner of those
 * games is decided, and what happens when they finish level. Web port of
 * gamehubz-mobile/src/components/match/MatchFormatPicker.tsx.
 *
 * The length is stepped, not picked from a list, so every length is reachable and the line
 * underneath spells out what the number means.
 */
export function MatchFormatPicker({
    bestOf,
    onBestOfChange,
    winCondition,
    onWinConditionChange,
    tiebreakBestOf,
    onTiebreakBestOfChange,
    hasKnockout,
    hasSeparateKnockoutPhase = false,
    firstPhaseLabel,
    knockoutBestOf = null,
    onKnockoutBestOfChange,
    isTeamTournament = false,
    disabled = false,
}: MatchFormatPickerProps) {
    const { t } = useTranslation('match');
    const { t: tw } = useTranslation('web');
    const isSeries = bestOf > 1;
    // With two phases the first control no longer speaks for the whole tournament, so it says
    // which half it governs.
    const phaseLabel = firstPhaseLabel ?? t('formatPicker.groupStage');
    const primaryLabel = hasSeparateKnockoutPhase ? t('formatPicker.phaseFormat', { phase: phaseLabel }) : t('formatPicker.matchFormat');
    // The length the knockout actually plays, whether it was chosen or inherited.
    const effectiveKnockoutBestOf = knockoutBestOf ?? bestOf;

    return (
        <div className="flex flex-col gap-4">
            {/* ── Match format ───────────────────────────────────────────── */}
            <div>
                <span className={FIELD_LABEL}>{primaryLabel}</span>

                <BestOfInput value={normalizeBestOf(bestOf)} onChange={onBestOfChange} disabled={disabled} />

                <p className={FIELD_HINT}>{bestOfInlineDescription(bestOf, winCondition)}</p>

                {isTeamTournament && (
                    <p className={FIELD_HINT}>
                        {t('formatPicker.appliesToEveryGame')} {tw('formatPicker.appliesToEveryGameTail')}
                    </p>
                )}
            </div>

            {/* ── Win condition — only meaningful with more than one game to compare ── */}
            {isSeries && (
                <div>
                    <span className={FIELD_LABEL}>{t('formatPicker.seriesDecidedBy')}</span>
                    <SegmentedToggle
                        options={[
                            { value: String(SeriesWinCondition.MatchWins), label: t('formatPicker.gamesWon') },
                            { value: String(SeriesWinCondition.AggregateScore), label: t('formatPicker.totalScore') },
                        ]}
                        value={String(winCondition)}
                        onChange={v => onWinConditionChange(v === '1' ? SeriesWinCondition.AggregateScore : SeriesWinCondition.MatchWins)}
                        disabled={disabled}
                        label={t('formatPicker.seriesDecidedBy')}
                    />
                    <p className={FIELD_HINT}>
                        {winCondition === SeriesWinCondition.AggregateScore
                            ? t('formatPicker.aggregateHint')
                            : t('formatPicker.matchWinsHint')}
                    </p>
                </div>
            )}

            {/* ── Knockout format ────────────────────────────────────────── */}
            {hasSeparateKnockoutPhase && onKnockoutBestOfChange && (
                <div>
                    <span className={FIELD_LABEL}>{t('formatPicker.knockoutFormat')}</span>

                    <SegmentedToggle
                        options={[
                            { value: 'same', label: t('formatPicker.sameAsPhase', { phase: phaseLabel }) },
                            { value: 'custom', label: t('formatPicker.different') },
                        ]}
                        value={knockoutBestOf == null ? 'same' : 'custom'}
                        onChange={v => onKnockoutBestOfChange(v === 'same' ? null : normalizeBestOf(bestOf))}
                        disabled={disabled}
                        label={t('formatPicker.knockoutFormat')}
                    />

                    {knockoutBestOf != null && (
                        <div className="mt-3">
                            <BestOfInput
                                value={normalizeBestOf(knockoutBestOf)}
                                onChange={onKnockoutBestOfChange}
                                disabled={disabled}
                            />
                        </div>
                    )}

                    <p className={FIELD_HINT}>
                        {knockoutBestOf == null
                            ? t('formatPicker.knockoutSameHint', { phase: phaseLabel.toLowerCase() })
                            : bestOfInlineDescription(effectiveKnockoutBestOf, winCondition)}
                        {' '}{tw('formatPicker.roundOverrideHint')}
                    </p>
                </div>
            )}

            {/* ── Tiebreak ───────────────────────────────────────────────── */}
            {hasKnockout && (
                <div>
                    <span className={FIELD_LABEL}>{t('formatPicker.knockoutTiebreak')}</span>

                    {/* Two mutually exclusive choices, so a toggle fits without crowding. */}
                    <SegmentedToggle
                        options={[
                            { value: 'same', label: t('formatPicker.sameFormat') },
                            { value: 'custom', label: t('formatPicker.different') },
                        ]}
                        value={tiebreakBestOf == null ? 'same' : 'custom'}
                        onChange={v => onTiebreakBestOfChange(v === 'same' ? null : normalizeBestOf(effectiveKnockoutBestOf))}
                        disabled={disabled}
                        label={t('formatPicker.knockoutTiebreak')}
                    />

                    {tiebreakBestOf != null && (
                        <div className="mt-3">
                            <BestOfInput
                                value={normalizeBestOf(tiebreakBestOf)}
                                onChange={onTiebreakBestOfChange}
                                disabled={disabled}
                            />
                        </div>
                    )}

                    <p className={FIELD_HINT}>{tiebreakDescription(effectiveKnockoutBestOf, tiebreakBestOf)}</p>

                    {/* Drawn games are allowed, so any Best-of can finish level — including odd ones.
                        Say so plainly instead of letting organizers assume Bo3 can't draw. */}
                    <div className="flex flex-row items-start gap-2 mt-3 px-3 py-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
                        <Info size={15} className="text-slate-500 shrink-0 mt-px" />
                        <p className="flex-1 text-[11px] text-slate-500 leading-4">
                            {t('formatPicker.tiebreakNote')} {tw('formatPicker.tiebreakNoteTail')}
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
