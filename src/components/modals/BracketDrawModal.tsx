import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
    AlertCircle,
    ArrowRight,
    ChevronLeft,
    ChevronRight,
    Circle,
    CircleDot,
    Hand,
    Info,
    Layers,
    Loader2,
    Network,
    Plus,
    RefreshCw,
    Shuffle,
    TrendingUp,
    Users,
    X,
    XCircle,
    Zap,
} from 'lucide-react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { SearchInput } from '../ui/SearchInput';
import { ConfirmationModal } from './ConfirmationModal';
import { COLORS } from '../../lib/theme';
import { withAlpha } from '../../lib/utils';
import {
    BracketSeedingMode,
    getStandardSeedOrder,
} from '../../types/tournament';
import type {
    BracketDrawEntrant,
    BracketDrawOptions,
    BracketDrawPlan,
} from '../../types/tournament';

export interface BracketDrawModalProps {
    visible: boolean;
    onClose: () => void;
    /** Draw setup from the draw-options endpoint. Null while it's still loading. */
    options: BracketDrawOptions | null;
    loading?: boolean;
    error?: string | null;
    /** True while the bracket is being generated. */
    busy?: boolean;
    onRetry?: () => void;
    onConfirm: (mode: BracketSeedingMode, plan: BracketDrawPlan | null) => void;
}

type Step = 'mode' | 'arrange';

/** Which spot the entrant picker is currently filling. */
type PickerTarget =
    | { kind: 'slot'; index: number }
    | { kind: 'bucket'; index: number };

const shuffle = <T,>(items: T[]): T[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
};

const MODE_ACCENT: Record<BracketSeedingMode, string> = {
    [BracketSeedingMode.Random]: COLORS.primary,
    [BracketSeedingMode.Manual]: COLORS.info,
    [BracketSeedingMode.Seeded]: COLORS.warning,
    [BracketSeedingMode.Pots]: COLORS.highlight,
};

const MODE_ICON: Record<BracketSeedingMode, ReactNode> = {
    [BracketSeedingMode.Random]: <Shuffle size={21} />,
    [BracketSeedingMode.Manual]: <Hand size={21} />,
    [BracketSeedingMode.Seeded]: <TrendingUp size={21} />,
    [BracketSeedingMode.Pots]: <Layers size={21} />,
};

function modeTitle(mode: BracketSeedingMode) {
    switch (mode) {
        case BracketSeedingMode.Manual: return i18n.t("bracket:mode.manual");
        case BracketSeedingMode.Seeded: return i18n.t("bracket:mode.seeded");
        case BracketSeedingMode.Pots: return i18n.t("bracket:mode.pots");
        default: return i18n.t("bracket:mode.random");
    }
}

function modeSubtitle(mode: BracketSeedingMode, options: BracketDrawOptions, isGroups: boolean) {
    const who = i18n.t(options.isTeamTournament ? 'bracket:teams' : 'bracket:players');

    switch (mode) {
        case BracketSeedingMode.Random:
            return isGroups
                ? i18n.t("bracket:blurb.randomGroups", { who: who })
                : i18n.t("bracket:blurb.randomBracket", { who: who });

        case BracketSeedingMode.Manual:
            return isGroups
                ? i18n.t("bracket:blurb.manualGroups")
                : i18n.t("bracket:blurb.manualBracket");

        case BracketSeedingMode.Seeded:
            return isGroups
                ? i18n.t("bracket:blurb.seededGroups")
                : i18n.t("bracket:blurb.seededBracket");

        case BracketSeedingMode.Pots:
            return i18n.t("bracket:blurb.pots", { who: who, count: options.potCount ?? 0 });

        default:
            return '';
    }
}

/** Groups and pots share the same bucket editor; only the labels and the size rules differ. */
type BucketKind = 'group' | 'pot';

const groupLetter = (index: number) =>
    index < 26 ? String.fromCharCode(65 + index) : String(index + 1);

function initialsOf(name: string) {
    return (name || '')
        .split(' ')
        .map(part => part?.[0] ?? '')
        .join('')
        .toUpperCase()
        .slice(0, 2);
}

/**
 * Web port of gamehubz-mobile/src/components/modals/BracketDrawModal.tsx.
 *
 * Full-screen draw picker shown instead of firing the bracket generation straight off the Create
 * Bracket button. Step one chooses how the draw is made; step two — only for the hand-made modes —
 * hands the whole screen to the bracket (or group sheets) and opens a searchable entrant picker
 * when a spot is clicked. Keeping the field in a picker layer rather than a chip rail is deliberate:
 * a rail wraps into ragged rows and eats the space the bracket itself needs.
 *
 * Web-only change: the editors lay out in columns on a wide viewport (the phone's single column is
 * the sm-and-below case), which is what makes a 16-slot draw readable without endless scrolling.
 */
export function BracketDrawModal({
    visible,
    onClose,
    options,
    loading,
    error,
    busy,
    onRetry,
    onConfirm,
}: BracketDrawModalProps) {
    useTranslation();
    const [step, setStep] = useState<Step>('mode');
    const [mode, setMode] = useState<BracketSeedingMode>(BracketSeedingMode.Random);
    /** Elimination: one entry per bracket slot, null = empty (a bye once the draw is complete). */
    const [slots, setSlots] = useState<(string | null)[]>([]);
    /** Group / pot formats: bucket index → participant ids. */
    const [buckets, setBuckets] = useState<string[][]>([]);
    /** The spot whose entrant picker is open, if any. */
    const [picker, setPicker] = useState<PickerTarget | null>(null);
    const [search, setSearch] = useState('');
    /** Last stop before the tournament goes live and every participant is notified. */
    const [confirming, setConfirming] = useState(false);

    const isGroups = !!options?.groupsCount && options.groupsCount > 0;
    const bracketSize = options?.bracketSize ?? 0;
    const groupsCount = options?.groupsCount ?? 0;
    const potCount = options?.potCount ?? 0;
    const entrantCount = options?.entrantCount ?? 0;

    const entrantById = useMemo(() => {
        const map = new Map<string, BracketDrawEntrant>();
        (options?.entrants ?? []).forEach(e => map.set(e.participantId, e));
        return map;
    }, [options]);

    // Re-arm whenever the sheet opens or the field changes underneath it (a late approval, a
    // removed player) — a stale plan would be rejected by the server anyway.
    const fieldSignature = (options?.entrants ?? []).map(e => e.participantId).join(',');
    useEffect(() => {
        if (!visible) return;
        setStep('mode');
        setPicker(null);
        setSearch('');
        setConfirming(false);
        setMode(options?.supportedModes?.[0] ?? BracketSeedingMode.Random);
        setSlots([]);
        setBuckets([]);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [visible, fieldSignature]);

    const bucketKind: BucketKind = mode === BracketSeedingMode.Pots ? 'pot' : 'group';
    const bucketCount = bucketKind === 'pot' ? potCount : groupsCount;

    /** Pots hold one entrant per group; the last pot takes whatever is left over. */
    const potTarget = (index: number) => Math.min(groupsCount, entrantCount - index * groupsCount);

    const startArranging = () => {
        if (!options) return;
        if (isGroups) {
            setBuckets(Array.from({ length: bucketCount }, () => []));
        } else {
            setSlots(Array.from({ length: bracketSize }, () => null));
        }
        setPicker(null);
        setStep('arrange');
    };

    const placedIds = useMemo(() => {
        const ids = isGroups ? buckets.flat() : slots.filter((s): s is string => !!s);
        return new Set(ids);
    }, [isGroups, buckets, slots]);

    const unassigned = useMemo(
        () => (options?.entrants ?? []).filter(e => !placedIds.has(e.participantId)),
        [options, placedIds],
    );

    const visiblePool = useMemo(() => {
        const query = search.trim().toLowerCase();
        if (!query) return unassigned;
        return unassigned.filter(e => e.displayName.toLowerCase().includes(query));
    }, [unassigned, search]);

    // ---- placement -------------------------------------------------------

    const openPicker = (target: PickerTarget) => {
        if (busy) return;
        setSearch('');
        setPicker(target);
    };

    const closePicker = () => {
        setPicker(null);
        setSearch('');
    };

    /** Places the chosen entrant into whatever spot the picker was opened for. */
    const choose = (participantId: string) => {
        if (!picker) return;

        if (picker.kind === 'slot') {
            // Anyone already sitting there drops back into the pool.
            setSlots(prev => prev.map((value, i) => (i === picker.index ? participantId : value)));
        } else {
            setBuckets(prev => prev.map((b, i) => (i === picker.index ? [...b, participantId] : b)));
        }

        closePicker();
    };

    const clearSlot = (slotIndex: number) => {
        setSlots(prev => prev.map((value, i) => (i === slotIndex ? null : value)));
        closePicker();
    };

    const removeFromBucket = (bucketIndex: number, participantId: string) => {
        setBuckets(prev => prev.map((b, i) => (i === bucketIndex ? b.filter(x => x !== participantId) : b)));
    };

    const clearAll = () => {
        closePicker();
        if (isGroups) setBuckets(Array.from({ length: bucketCount }, () => []));
        else setSlots(Array.from({ length: bracketSize }, () => null));
    };

    /** Fills what's still empty at random, leaving anything already placed alone. */
    const autoFill = () => {
        const pool = shuffle(unassigned.map(e => e.participantId));
        if (!pool.length) return;
        closePicker();

        if (!isGroups) {
            // Byes belong opposite the top seeds, so prefer the slots the standard spread leaves
            // empty (seed > entrant count) and fill everything else first.
            const seedOrder = getStandardSeedOrder(bracketSize);
            const empty = slots
                .map((value, index) => ({ value, index }))
                .filter(s => !s.value)
                .map(s => s.index)
                .sort((a, b) => seedOrder[a] - seedOrder[b]);

            const next = [...slots];
            empty.forEach(slotIndex => {
                const id = pool.shift();
                if (id) next[slotIndex] = id;
            });
            setSlots(next);
            return;
        }

        const next = buckets.map(b => [...b]);
        if (bucketKind === 'pot') {
            for (let i = 0; i < next.length && pool.length; i++) {
                while (next[i].length < potTarget(i) && pool.length) next[i].push(pool.shift()!);
            }
        } else {
            // Always top up the smallest group, so an uneven field stays within one of itself.
            while (pool.length) {
                let smallest = 0;
                for (let i = 1; i < next.length; i++) if (next[i].length < next[smallest].length) smallest = i;
                next[smallest].push(pool.shift()!);
            }
        }
        setBuckets(next);
    };

    // ---- validation ------------------------------------------------------

    /** Index of the first round-1 match with neither side filled, or -1. */
    const emptyMatchIndex = () => {
        for (let i = 0; i + 1 < slots.length; i += 2) {
            if (!slots[i] && !slots[i + 1]) return i / 2;
        }
        return -1;
    };

    const problem = useMemo(() => {
        if (step !== 'arrange' || !options) return null;
        if (unassigned.length > 0) {
            return i18n.t(options.isTeamTournament ? 'bracket:stillToPlaceTeams' : 'bracket:stillToPlacePlayers', { count: unassigned.length });
        }
        if (bucketKind === 'pot') {
            const bad = buckets.findIndex((b, i) => b.length !== potTarget(i));
            if (bad >= 0) return i18n.t("bracket:potNeedsExactly", { pot: bad + 1, target: potTarget(bad), actual: buckets[bad].length });
        } else if (isGroups) {
            const bad = buckets.findIndex(b => b.length < 2);
            if (bad >= 0) return i18n.t("bracket:groupNeedsTwo", { group: groupLetter(bad) });
        } else {
            // Both sides empty isn't a bye, it's a match nobody can ever play — and the round it
            // feeds would wait forever for a winner. The server rejects it too.
            const bad = emptyMatchIndex();
            if (bad >= 0) return i18n.t("bracket:matchEmpty", { match: bad + 1 });
        }
        return null;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [step, options, unassigned.length, buckets, bucketKind, isGroups, slots, i18n.language]);

    // The server validates a plan against its own entrant list, so a payload whose list doesn't
    // match its own count could never produce a valid draw — say so instead of rendering an empty
    // bracket that reports "everyone is placed".
    const payloadBroken = !!options && (options.entrants?.length ?? 0) !== entrantCount;
    const shownError = error ?? (payloadBroken
        ? i18n.t("bracket:payloadBroken")
        : null);

    const needsSetup = mode === BracketSeedingMode.Manual || mode === BracketSeedingMode.Pots;
    const canSubmit = !busy && !!options && !payloadBroken && entrantCount >= 2 && !problem;

    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape' || busy) return;
            if (picker) closePicker();
            else onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, busy, picker, onClose]);

    if (!visible) return null;

    /** The CTA either advances to the arrange step, or asks for confirmation — never generates. */
    const submit = () => {
        if (!options || busy) return;

        if (step === 'mode' && needsSetup) {
            startArranging();
            return;
        }

        if (problem) return;

        setConfirming(true);
    };

    /** Fires only after the confirmation is accepted. */
    const generate = () => {
        setConfirming(false);

        if (step === 'mode') {
            onConfirm(mode, null);
            return;
        }

        if (mode === BracketSeedingMode.Pots) onConfirm(mode, { pots: buckets });
        else if (isGroups) onConfirm(mode, { groups: buckets });
        else onConfirm(mode, { slots });
    };

    // ---- pieces ----------------------------------------------------------

    const renderSlot = (slotIndex: number, sideLabel: string) => {
        const id = slots[slotIndex];
        const entrant = id ? entrantById.get(id) : undefined;
        const drawDone = unassigned.length === 0;

        return (
            <button
                type="button"
                onClick={() => openPicker({ kind: 'slot', index: slotIndex })}
                className="w-full flex flex-row items-center gap-2.5 px-3 py-2.5 rounded-2xl border text-left transition-transform active:scale-[0.99]"
                style={{
                    backgroundColor: entrant ? 'rgba(255,255,255,0.045)' : 'rgba(255,255,255,0.02)',
                    borderColor: entrant ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.05)',
                    borderStyle: entrant ? 'solid' : 'dashed',
                }}
            >
                <span className="text-[10px] font-semibold text-slate-600 w-4 shrink-0">{sideLabel}</span>

                {entrant ? (
                    <>
                        <PlayerAvatar src={entrant.avatarUrl ?? undefined} name={entrant.displayName} size="sm" />
                        <span className="flex-1 min-w-0 text-[13px] font-bold text-slate-100 truncate">
                            {entrant.displayName}
                        </span>
                        <ChevronRight size={15} className="text-slate-600 shrink-0" />
                    </>
                ) : (
                    <>
                        <span className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center bg-white/[0.04] text-slate-600">
                            <Plus size={16} />
                        </span>
                        <span className="flex-1 text-[12px] font-bold text-slate-600">
                            {drawDone ? i18n.t("bracket:bye") : i18n.t("bracket:tapToAdd")}
                        </span>
                    </>
                )}
            </button>
        );
    };

    const renderBracketEditor = () => {
        const matchCount = Math.max(0, Math.floor(bracketSize / 2));

        return (
            <div className="px-5 pb-4 grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: matchCount }, (_, i) => {
                    const home = slots[i * 2];
                    const away = slots[i * 2 + 1];
                    const drawDone = unassigned.length === 0;
                    const isBye = (!!home !== !!away) && drawDone;
                    // Nobody on either side once the field is placed — not a bye, an unplayable match.
                    const isEmpty = !home && !away && drawDone;

                    return (
                        <div
                            key={`match-${i}`}
                            className="rounded-2xl border p-3"
                            style={{
                                backgroundColor: 'rgba(255,255,255,0.02)',
                                borderColor: isEmpty ? 'rgba(239,68,68,0.45)' : 'rgba(255,255,255,0.06)',
                            }}
                        >
                            <div className="flex flex-row items-center justify-between mb-2 px-1">
                                <span className="text-[10px] font-semibold tracking-widest uppercase text-slate-500">
                                    {i18n.t("profile:matchWord")}{' '}{i + 1}
                                </span>
                                {isEmpty ? (
                                    <span className="px-2 py-0.5 rounded-full bg-red-500/15 border border-red-500/30 text-[9px] font-semibold tracking-wider text-red-300">
                                        {i18n.t("bracket:nobodyHere")}{' '}</span>
                                ) : isBye ? (
                                    <span className="px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/30 text-[9px] font-semibold tracking-wider text-amber-300">
                                        {i18n.t("bracket:bye")}{' '}</span>
                                ) : null}
                            </div>

                            <div className="flex flex-col gap-1.5">
                                {renderSlot(i * 2, '1')}
                                {renderSlot(i * 2 + 1, '2')}
                            </div>
                        </div>
                    );
                })}
            </div>
        );
    };

    const renderBucketEditor = () => (
        <div className="px-5 pb-4 grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
            {buckets.map((bucket, index) => {
                const isPot = bucketKind === 'pot';
                const target = isPot ? potTarget(index) : 0;
                const isFull = isPot && bucket.length === target;
                const accent = isPot ? COLORS.highlight : COLORS.info;

                return (
                    <div
                        key={`bucket-${index}`}
                        className="rounded-2xl border p-3"
                        style={{ backgroundColor: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.06)' }}
                    >
                        <div className="flex flex-row items-center justify-between mb-2.5 px-1">
                            <div className="flex flex-row items-center gap-2 min-w-0">
                                <span
                                    className="w-6 h-6 shrink-0 rounded-lg flex items-center justify-center text-[10px] font-semibold"
                                    style={{
                                        backgroundColor: withAlpha(accent, 0.12),
                                        border: `1px solid ${withAlpha(accent, 0.22)}`,
                                        color: accent,
                                    }}
                                >
                                    {isPot ? index + 1 : groupLetter(index)}
                                </span>
                                <span className="text-[13px] font-semibold text-white truncate">
                                    {isPot ? i18n.t("bracket:potN", { n: index + 1 }) : i18n.t("bracket:groupN", { n: groupLetter(index) })}
                                </span>
                            </div>

                            <span
                                className="text-[10px] font-semibold tracking-wide shrink-0"
                                style={{ color: isPot && isFull ? COLORS.primary : COLORS.slate500 }}
                            >
                                {isPot ? `${bucket.length}/${target}` : `${bucket.length}`}
                            </span>
                        </div>

                        <div className="flex flex-col gap-1.5">
                            {bucket.map(participantId => {
                                const entrant = entrantById.get(participantId);
                                return (
                                    <button
                                        key={participantId}
                                        type="button"
                                        onClick={() => removeFromBucket(index, participantId)}
                                        className="w-full flex flex-row items-center gap-2.5 px-3 py-2 rounded-2xl border border-white/[0.07] text-left transition-transform active:scale-[0.99]"
                                        style={{ backgroundColor: 'rgba(255,255,255,0.045)' }}
                                    >
                                        <span className="w-7 h-7 shrink-0 rounded-full flex items-center justify-center bg-white/[0.06] text-[9px] font-semibold text-slate-300">
                                            {initialsOf(entrant?.displayName ?? '?')}
                                        </span>
                                        <span className="flex-1 min-w-0 text-[13px] font-bold text-slate-100 truncate">
                                            {entrant?.displayName ?? i18n.t("common:unknown")}
                                        </span>
                                        <XCircle size={16} className="text-slate-600 shrink-0" />
                                    </button>
                                );
                            })}

                            {unassigned.length > 0 ? (
                                <button
                                    type="button"
                                    onClick={() => openPicker({ kind: 'bucket', index })}
                                    className="w-full flex flex-row items-center justify-center gap-2 py-2.5 rounded-2xl border border-dashed transition-transform active:scale-[0.99]"
                                    style={{ borderColor: withAlpha(accent, 0.3), backgroundColor: withAlpha(accent, 0.06), color: accent }}
                                >
                                    <Plus size={15} />
                                    <span className="text-[12px] font-semibold">
                                        {i18n.t("common:add")}{' '}{options?.isTeamTournament ? i18n.t("team:modeTeam") : i18n.t("bracket:card.player")}
                                    </span>
                                </button>
                            ) : null}
                        </div>
                    </div>
                );
            })}
        </div>
    );

    const renderModeStep = () => {
        if (!options) return null;

        if (entrantCount < 2) {
            return (
                <div className="py-12 px-8 flex flex-col items-center">
                    <Users size={32} className="text-slate-600" />
                    <p className="text-slate-400 text-sm text-center mt-3">
                        {i18n.t('bracket:needTwoEntrants', { noun: i18n.t(options.isTeamTournament ? 'bracket:teams' : 'bracket:players') })}{i18n.t(entrantCount === 1 ? 'bracket:isOne' : 'bracket:areNone')} {i18n.t('bracket:soFar')}
                    </p>
                </div>
            );
        }

        return (
            <div className="px-5 pb-4 flex flex-col gap-2.5">
                {options.supportedModes.map(supported => {
                    const active = supported === mode;
                    const accent = MODE_ACCENT[supported] ?? COLORS.primary;

                    return (
                        <button
                            key={supported}
                            type="button"
                            onClick={() => setMode(supported)}
                            className="flex flex-row items-center gap-3.5 rounded-2xl border p-4 text-left transition-transform active:scale-[0.99]"
                            style={{
                                backgroundColor: active ? withAlpha(accent, 0.08) : 'rgba(255,255,255,0.02)',
                                borderColor: active ? withAlpha(accent, 0.4) : 'rgba(255,255,255,0.06)',
                            }}
                        >
                            <span
                                className="w-11 h-11 shrink-0 rounded-2xl flex items-center justify-center"
                                style={{
                                    backgroundColor: withAlpha(accent, 0.12),
                                    border: `1px solid ${withAlpha(accent, 0.22)}`,
                                    color: accent,
                                }}
                            >
                                {MODE_ICON[supported]}
                            </span>

                            <span className="flex-1 min-w-0">
                                <span className="block text-[15px] font-semibold text-white">{modeTitle(supported)}</span>
                                <span className="block text-slate-400 text-[11px] mt-1 leading-4">
                                    {modeSubtitle(supported, options, isGroups)}
                                </span>
                            </span>

                            <span className="shrink-0" style={{ color: active ? accent : COLORS.slate600 }}>
                                {active ? <CircleDot size={18} /> : <Circle size={18} />}
                            </span>
                        </button>
                    );
                })}

                <div
                    className="flex flex-row items-center gap-2 rounded-2xl px-3.5 py-3 mt-1"
                    style={{ backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}
                >
                    <Info size={15} className="text-slate-500 shrink-0" />
                    <p className="flex-1 text-[11px] text-slate-500 leading-4">
                        {isGroups
                            ? i18n.t(options.qualifiersPerGroup ? 'bracket:summaryGroupsAdvance' : 'bracket:summaryGroups', { count: entrantCount, groups: groupsCount, advance: options.qualifiersPerGroup })
                            : (options.byeCount ? i18n.t('bracket:summaryBracketByes', { entrants: entrantCount, size: bracketSize, count: options.byeCount }) : i18n.t('bracket:summaryBracket', { count: entrantCount, size: bracketSize }))}
                    </p>
                </div>
            </div>
        );
    };

    /**
     * Entrant picker — a layer over the draw screen, not a nested dialog, so the arrangement stays
     * mounted behind it and the search box keeps focus.
     */
    const renderPicker = () => {
        if (!picker || !options) return null;

        const occupantId = picker.kind === 'slot' ? slots[picker.index] : null;
        const occupant = occupantId ? entrantById.get(occupantId) : undefined;

        const title = picker.kind === 'slot'
            ? i18n.t("bracket:matchSide", { match: Math.floor(picker.index / 2) + 1, side: (picker.index % 2) + 1 })
            : bucketKind === 'pot'
                ? `Pot ${picker.index + 1}`
                : `Group ${groupLetter(picker.index)}`;

        return (
            <div
                className="absolute inset-0 z-30 flex flex-col animate-fade-in"
                style={{ backgroundColor: COLORS.background }}
            >
                <div className="px-5 pt-4 pb-3 flex flex-row items-center gap-3 border-b border-white/[0.05] shrink-0">
                    <button
                        type="button"
                        onClick={closePicker}
                        aria-label={i18n.t("common:back")}
                        className="w-9 h-9 shrink-0 rounded-2xl flex items-center justify-center bg-white/[0.05] border border-white/[0.06] text-slate-300"
                    >
                        <ChevronLeft size={18} />
                    </button>

                    <div className="flex-1 min-w-0">
                        <h3 className="text-[16px] font-semibold text-white truncate">{title}</h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">{unassigned.length} {' '}{i18n.t("web:copy.leftToPlace")}</p>
                    </div>

                    <button
                        type="button"
                        onClick={closePicker}
                        aria-label={i18n.t("common:close")}
                        className="w-9 h-9 shrink-0 flex items-center justify-center rounded-full bg-white/[0.04] text-slate-400 hover:text-foreground transition-colors"
                    >
                        <X size={17} />
                    </button>
                </div>

                <div className="px-5 pt-3 pb-2 shrink-0 mx-auto w-full max-w-2xl">
                    <SearchInput
                        value={search}
                        onChange={setSearch}
                        placeholder={i18n.t("bracket:searchEntrants", { noun: options.isTeamTournament ? i18n.t("bracket:teams") : i18n.t("bracket:players") })}
                    />
                </div>

                <div className="flex-1 overflow-y-auto px-5 pt-1 pb-8 mx-auto w-full max-w-2xl">
                    {occupant ? (
                        <button
                            type="button"
                            onClick={() => clearSlot(picker.index)}
                            className="w-full flex flex-row items-center gap-3 px-3 py-3 rounded-2xl border mb-2 text-left"
                            style={{ backgroundColor: 'rgba(239,68,68,0.08)', borderColor: 'rgba(239,68,68,0.28)' }}
                        >
                            <span className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center bg-red-500/15 text-red-400">
                                <X size={16} />
                            </span>
                            <span className="flex-1 min-w-0 text-[13px] font-bold text-red-300 truncate">
                                {i18n.t('web:copy.clearSpot', { name: occupant.displayName })}
                            </span>
                        </button>
                    ) : null}

                    {visiblePool.map(entrant => (
                        <button
                            key={entrant.participantId}
                            type="button"
                            onClick={() => choose(entrant.participantId)}
                            className="w-full flex flex-row items-center gap-3 px-3 py-3 rounded-2xl border border-white/[0.06] mb-2 text-left transition-transform active:scale-[0.99]"
                            style={{ backgroundColor: 'rgba(255,255,255,0.03)' }}
                        >
                            <PlayerAvatar src={entrant.avatarUrl ?? undefined} name={entrant.displayName} size="sm" />
                            <span className="flex-1 min-w-0 text-[14px] font-bold text-slate-100 truncate">
                                {entrant.displayName}
                            </span>
                            <ChevronRight size={16} className="text-slate-600 shrink-0" />
                        </button>
                    ))}

                    {visiblePool.length === 0 ? (
                        <p className="text-[12px] text-slate-500 py-8 text-center">
                            {unassigned.length === 0
                                ? i18n.t("bracket:everyonePlaced")
                                : i18n.t("bracket:nobodyMatches", { search: search.trim() })}
                        </p>
                    ) : null}
                </div>
            </div>
        );
    };

    const headerSubtitle = step === 'mode'
        ? i18n.t("bracket:howDecided")
        : mode === BracketSeedingMode.Pots
            ? i18n.t("bracket:tapPot")
            : isGroups
                ? i18n.t("bracket:tapGroup")
                : i18n.t("bracket:tapSpot");

    const ctaLabel = step === 'mode'
        ? (needsSetup ? i18n.t("bracket:setUpDraw") : i18n.t("bracket:generateBracket"))
        : i18n.t("bracket:generateBracket");

    // What the organiser is about to commit to, spelled out before anyone gets a notification.
    const shapeLine = isGroups
        ? i18n.t('bracket:shapeGroups', { count: groupsCount })
        : options?.byeCount ? i18n.t('bracket:shapeBracketByes', { size: bracketSize, count: options.byeCount }) : i18n.t('bracket:shapeBracket', { size: bracketSize });

    const confirmMessage = i18n.t('bracket:confirmIntro', { mode: modeTitle(mode), count: entrantCount, noun: i18n.t(options?.isTeamTournament ? 'bracket:teams' : 'bracket:players'), shape: shapeLine })
        + i18n.t('bracket:confirmNotice') + (isGroups ? '.' : i18n.t('bracket:confirmTailBracket'));

    // Placement progress, so a big field doesn't need counting by eye.
    const placedCount = entrantCount - unassigned.length;
    const progressLine = isGroups
        ? i18n.t("bracket:placedCount", { placed: placedCount, total: entrantCount })
        : i18n.t("bracket:placedCountByes", { placed: placedCount, total: entrantCount, byes: Math.max(0, bracketSize - entrantCount) });

    return (
        <>
            {/* Full screen, not a sheet: a 16-slot bracket has nowhere to breathe in 60% of the
                viewport. The inner column is width-capped so it doesn't sprawl on a wide monitor. */}
            <div
                className="fixed inset-0 z-50 flex flex-col bg-background animate-fade-in"
                role="dialog"
                aria-modal="true"
                aria-label={i18n.t("bracket:bracketDraw")}
            >
                <div className="relative flex-1 flex flex-col min-h-0">
                    <div className="mx-auto w-full max-w-5xl flex-1 flex flex-col min-h-0">
                        {/* Header */}
                        <div className="px-5 py-4 border-b border-white/[0.05] shrink-0">
                            <div className="flex flex-row items-center gap-3">
                                {step === 'arrange' ? (
                                    <button
                                        type="button"
                                        onClick={() => { if (!busy) { closePicker(); setStep('mode'); } }}
                                        aria-label={i18n.t("web:copy.backToDraw")}
                                        className="w-9 h-9 shrink-0 rounded-2xl flex items-center justify-center bg-white/[0.05] border border-white/[0.06] text-slate-300"
                                    >
                                        <ChevronLeft size={18} />
                                    </button>
                                ) : (
                                    <span
                                        className="w-9 h-9 shrink-0 rounded-2xl flex items-center justify-center"
                                        style={{
                                            backgroundColor: 'rgba(16,185,129,0.12)',
                                            border: '1px solid rgba(16,185,129,0.25)',
                                            color: COLORS.primary,
                                        }}
                                    >
                                        <Network size={18} />
                                    </span>
                                )}

                                <div className="flex-1 min-w-0">
                                    <h2 className="text-xl font-semibold text-white truncate">
                                        {step === 'mode' ? i18n.t("bracket:bracketDraw") : modeTitle(mode)}
                                    </h2>
                                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                                        {step === 'arrange' && !shownError ? progressLine : headerSubtitle}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={busy ? undefined : onClose}
                                    aria-label={i18n.t("common:close")}
                                    className="w-9 h-9 shrink-0 flex items-center justify-center rounded-full bg-white/[0.04] text-slate-400 hover:text-foreground transition-colors"
                                >
                                    <X size={18} />
                                </button>
                            </div>
                        </div>

                        {/* Arrange-step shortcuts. One compact row — the field itself lives in the
                            picker, so everything below this belongs to the bracket. */}
                        {step === 'arrange' && options && !shownError ? (
                            <div className="flex flex-row gap-2 px-5 py-3 border-b border-white/[0.05] shrink-0">
                                <button
                                    type="button"
                                    onClick={autoFill}
                                    disabled={busy || unassigned.length === 0}
                                    className="flex-1 flex flex-row items-center justify-center gap-2 py-2.5 rounded-2xl border border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.06] transition-colors disabled:opacity-40"
                                >
                                    <Shuffle size={14} />
                                    <span className="text-[12px] font-semibold">{i18n.t("bracket:autoFillRest")}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={clearAll}
                                    disabled={busy}
                                    className="flex-1 flex flex-row items-center justify-center gap-2 py-2.5 rounded-2xl border border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.06] transition-colors disabled:opacity-40"
                                >
                                    <RefreshCw size={14} />
                                    <span className="text-[12px] font-semibold">{i18n.t("bracket:clear")}</span>
                                </button>
                            </div>
                        ) : null}

                        {/* Body takes whatever the header and footer leave — full height on purpose. */}
                        <div className="flex-1 overflow-y-auto pt-4 min-h-0">
                            {loading ? (
                                <div className="py-16 flex flex-col items-center justify-center">
                                    <Loader2 size={20} className="animate-spin text-primary" />
                                    <p className="text-slate-500 text-xs mt-3">{i18n.t("bracket:loadingField")}</p>
                                </div>
                            ) : shownError ? (
                                <div className="py-12 px-8 flex flex-col items-center">
                                    <AlertCircle size={32} className="text-destructive" />
                                    <p className="text-slate-400 text-sm text-center mt-3">{shownError}</p>
                                    {onRetry ? (
                                        <button
                                            type="button"
                                            onClick={onRetry}
                                            className="mt-4 px-4 py-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] text-[12px] font-semibold text-slate-300 hover:bg-white/[0.06] transition-colors"
                                        >
                                            {i18n.t("bracket:tryAgain")}{' '}</button>
                                    ) : null}
                                </div>
                            ) : !options ? null : step === 'mode' ? (
                                renderModeStep()
                            ) : isGroups ? (
                                renderBucketEditor()
                            ) : (
                                renderBracketEditor()
                            )}
                        </div>

                        {/* Footer */}
                        {!loading && !shownError && options ? (
                            <div className="px-5 pt-3 pb-5 border-t border-white/[0.05] flex flex-col gap-2.5 shrink-0">
                                {problem ? (
                                    <p className="text-[11px] font-bold text-amber-300 text-center line-clamp-2">{problem}</p>
                                ) : null}

                                <button
                                    type="button"
                                    onClick={submit}
                                    disabled={!canSubmit}
                                    className="w-full flex flex-row items-center justify-center gap-2 py-3.5 rounded-2xl transition-transform active:scale-[0.99] disabled:active:scale-100"
                                    style={{
                                        backgroundColor: canSubmit ? COLORS.primary : 'rgba(255,255,255,0.06)',
                                        color: canSubmit ? COLORS.primaryForeground : COLORS.slate500,
                                    }}
                                >
                                    {busy ? (
                                        <Loader2 size={16} className="animate-spin" />
                                    ) : step === 'mode' && needsSetup ? (
                                        <ArrowRight size={16} />
                                    ) : (
                                        <Zap size={16} />
                                    )}
                                    <span className="text-sm font-semibold">{ctaLabel}</span>
                                </button>
                            </div>
                        ) : null}
                    </div>

                    {renderPicker()}
                </div>
            </div>

            {/* Dismissed the moment it is accepted, so a failed generation surfaces its error over
                the draw screen rather than over a third stacked layer. */}
            <ConfirmationModal
                visible={confirming}
                onClose={() => setConfirming(false)}
                onConfirm={generate}
                title={i18n.t("tournament:details.startTournamentTitle")}
                message={confirmMessage}
                confirmText={i18n.t("bracket:generateBracket")}
                isDestructive={false}
                stacked
            />
        </>
    );
}
