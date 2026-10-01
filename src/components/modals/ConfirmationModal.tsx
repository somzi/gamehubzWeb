import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { HelpCircle, TriangleAlert } from 'lucide-react';
import { Button } from '../ui/Button';

/** Web port of gamehubz-mobile/src/components/modals/ConfirmationModal.tsx. */
export interface ConfirmationModalProps {
    visible: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    isDestructive?: boolean;
    isLoading?: boolean;
    /**
     * Stack the actions full-width (primary on top) instead of side by side. Kept as a prop even
     * though the web has room for long labels, so ported call sites stay identical to mobile.
     */
    stacked?: boolean;
}

export function ConfirmationModal({
    visible,
    onClose,
    onConfirm,
    title,
    message,
    confirmText,
    cancelText,
    isDestructive = true,
    isLoading = false,
    stacked = false,
}: ConfirmationModalProps) {
    const { t } = useTranslation('common');
    const confirmLabel = confirmText ?? t('confirm');
    const cancelLabel = cancelText ?? t('cancel');
    // Escape closes, matching the modal's hardware-back behaviour on mobile. Ignored while the
    // confirmed action is in flight, same as the backdrop below.
    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !isLoading) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, isLoading, onClose]);

    if (!visible) return null;

    const Icon = isDestructive ? TriangleAlert : HelpCircle;
    const accent = isDestructive ? 'rgb(var(--destructive))' : 'rgb(var(--primary))';

    return (
        <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-pine/40 backdrop-blur-[3px] p-6 animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label={title}
        >
            <button
                type="button"
                aria-label={t('close')}
                className="absolute inset-0 cursor-default"
                onClick={isLoading ? undefined : onClose}
            />

            <div className="relative bg-card w-full max-w-sm rounded-xl overflow-hidden border border-border/10 shadow-2xl animate-scale-in">
                <div className="p-8 flex flex-col items-center">
                    <div
                        className="w-20 h-20 rounded-full flex items-center justify-center mb-6"
                        style={{ backgroundColor: isDestructive ? 'rgba(212,53,53,0.08)' : 'rgba(11,132,87,0.08)' }}
                    >
                        <Icon size={48} color={accent} />
                    </div>

                    <h2 className="text-2xl font-bold text-foreground mb-2 text-center">{title}</h2>

                    {/* whitespace-pre-line: several call sites pass \n\n-separated paragraphs. */}
                    <p className="text-muted-foreground text-center leading-6 mb-8 text-base px-2 whitespace-pre-line">
                        {message}
                    </p>

                    {stacked ? (
                        // Primary first: the affirmative answer is the one the prompt is asking for.
                        <div className="w-full flex flex-col gap-3">
                            <Button
                                variant={isDestructive ? 'destructive' : 'default'}
                                onClick={onConfirm}
                                loading={isLoading}
                                className="w-full h-14 rounded-xl"
                            >
                                {confirmLabel}
                            </Button>
                            <Button variant="outline" onClick={onClose} disabled={isLoading} className="w-full h-14 rounded-xl">
                                {cancelLabel}
                            </Button>
                        </div>
                    ) : (
                        <div className="flex flex-row gap-3 w-full">
                            <Button variant="outline" onClick={onClose} disabled={isLoading} className="flex-1 h-14 rounded-xl">
                                {cancelLabel}
                            </Button>
                            <Button
                                variant={isDestructive ? 'destructive' : 'default'}
                                onClick={onConfirm}
                                loading={isLoading}
                                className="flex-1 h-14 rounded-xl"
                            >
                                {confirmLabel}
                            </Button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
