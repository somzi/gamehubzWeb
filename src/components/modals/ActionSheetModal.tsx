import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MenuItem } from '../ui/MenuItem';
import { Button } from '../ui/Button';

export interface ActionSheetAction {
    label: string;
    /** Rendered lucide icon node, e.g. <Star size={17} />. */
    icon?: ReactNode;
    /** Leading glyph rendered instead of `icon` — e.g. a flag in the language picker. */
    emoji?: string;
    destructive?: boolean;
    /** Marks the active choice with a trailing check, for sheets used as a picker. */
    selected?: boolean;
    onClick: () => void;
}

interface ActionSheetModalProps {
    visible: boolean;
    onClose: () => void;
    title: string;
    subtitle?: string;
    /** Optional leading visual next to the title (e.g. an avatar). */
    header?: ReactNode;
    actions: ActionSheetAction[];
}

/**
 * Web port of gamehubz-mobile/src/components/modals/ActionSheetModal.tsx: grouped MenuItem rows,
 * regular actions first, destructive ones in their own tinted card.
 *
 * Two deliberate deviations:
 *  - It is a bottom sheet on phone widths and a centred dialog from `sm` up, where a sheet glued
 *    to the bottom edge of a 1440px window reads as a mistake.
 *  - Mobile defers each action by 350 ms so a follow-up native Alert isn't swallowed by the
 *    dismissing Modal on iOS. Web confirmations are plain elements with no such race, so the
 *    action runs immediately after the sheet closes.
 */
export function ActionSheetModal({ visible, onClose, title, subtitle, header, actions }: ActionSheetModalProps) {
    const { t } = useTranslation('common');
    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, onClose]);

    if (!visible) return null;

    const run = (action: () => void) => {
        onClose();
        action();
    };

    const regular = actions.filter(a => !a.destructive);
    const destructive = actions.filter(a => a.destructive);

    return (
        <div
            className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-pine/40 backdrop-blur-[3px] sm:p-6 animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label={title}
        >
            <button type="button" aria-label={t('close')} className="absolute inset-0 cursor-default" onClick={onClose} />

            <div className="relative w-full sm:max-w-sm bg-card border-t sm:border border-ink/[0.08] rounded-t-xl sm:rounded-xl px-5 pt-3 pb-6 animate-scale-in">
                {/* Grab handle — the sheet affordance, dropped once it becomes a centred dialog. */}
                <span aria-hidden className="sm:hidden block mx-auto w-10 h-1 rounded-full bg-ink/15 mb-4" />

                <div className="flex flex-row items-center gap-3 mb-5 px-1 pt-2 sm:pt-3">
                    {header}
                    <div className="flex-1 min-w-0">
                        <p className="text-ink text-lg font-semibold truncate">{title}</p>
                        {subtitle ? <p className="text-ink-4 text-xs mt-0.5 truncate">{subtitle}</p> : null}
                    </div>
                </div>

                {regular.length > 0 && (
                    <div className="web-panel overflow-hidden mb-3">
                        {regular.map((action, i) => (
                            <MenuItem
                                key={action.label}
                                icon={action.icon}
                                emoji={action.emoji}
                                label={action.label}
                                onClick={() => run(action.onClick)}
                                showChevron={false}
                                isLast={i === regular.length - 1}
                                rightElement={action.selected ? <Check size={18} className="text-primary" /> : undefined}
                            />
                        ))}
                    </div>
                )}

                {destructive.length > 0 && (
                    <div className="bg-red-500/[0.03] border border-red-500/10 rounded-xl overflow-hidden mb-3">
                        {destructive.map((action, i) => (
                            <MenuItem
                                key={action.label}
                                icon={action.icon}
                                emoji={action.emoji}
                                label={action.label}
                                onClick={() => run(action.onClick)}
                                destructive
                                showChevron={false}
                                isLast={i === destructive.length - 1}
                            />
                        ))}
                    </div>
                )}

                <Button variant="secondary" onClick={onClose} className="w-full h-14 rounded-xl">
                    {t('cancel')}
                </Button>
            </div>
        </div>
    );
}
