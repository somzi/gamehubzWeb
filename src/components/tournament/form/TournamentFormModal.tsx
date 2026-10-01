import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { Button } from '../../ui/Button';

interface TournamentFormModalProps {
    visible: boolean;
    onClose: () => void;
    /** Small uppercase line above the title ("New Tournament" / "Manage Tournament"). */
    eyebrow: string;
    title: string;
    submitLabel: string;
    isSubmitting: boolean;
    error: string | null;
    onSubmit: () => void;
    children: ReactNode;
}

/**
 * Shared chrome for the create and edit tournament forms: header, scrolling body, sticky footer
 * with the inline error and the submit button.
 *
 * Mobile renders create as a centred card and edit as a bottom sheet (a keyboard-avoidance
 * decision that has no web equivalent) — here both are the same centred dialog, wide enough for
 * the two-column section grid inside.
 */
export function TournamentFormModal({
    visible,
    onClose,
    eyebrow,
    title,
    submitLabel,
    isSubmitting,
    error,
    onSubmit,
    children,
}: TournamentFormModalProps) {
    const { t } = useTranslation('common');
    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !isSubmitting) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, isSubmitting, onClose]);

    if (!visible) return null;

    return (
        <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 sm:p-6 animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label={title}
        >
            <button
                type="button"
                aria-label={t('close')}
                className="absolute inset-0 cursor-default"
                onClick={isSubmitting ? undefined : onClose}
            />

            <div className="relative bg-background w-full max-w-3xl max-h-full rounded-2xl sm:rounded-2xl border border-white/10 shadow-2xl overflow-hidden flex flex-col animate-scale-in">
                <div className="flex flex-row justify-between items-center gap-4 p-6 border-b border-white/5 shrink-0">
                    <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-[2px] text-primary mb-0.5">{eyebrow}</p>
                        <h2 className="text-xl font-semibold text-white truncate">{title}</h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSubmitting}
                        aria-label={t('close')}
                        className="bg-white/5 p-2 rounded-full text-slate-400 hover:text-foreground transition-colors shrink-0"
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="px-5 py-4 overflow-y-auto min-h-0">
                    <div className="grid gap-4 lg:grid-cols-2 items-start pb-2">{children}</div>
                </div>

                <div className="p-5 bg-card border-t border-white/5 shrink-0">
                    {error && <p className="text-red-400 text-xs mb-3 text-center">{error}</p>}
                    <Button onClick={onSubmit} disabled={isSubmitting} loading={isSubmitting} className="w-full h-14 rounded-2xl">
                        {submitLabel}
                    </Button>
                </div>
            </div>
        </div>
    );
}
