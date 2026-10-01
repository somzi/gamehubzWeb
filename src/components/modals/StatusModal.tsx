import { withAlpha } from '../../lib/utils';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { Button } from '../ui/Button';

/** Web port of gamehubz-mobile/src/components/modals/StatusModal.tsx. */
export interface StatusModalProps {
    visible: boolean;
    onClose: () => void;
    type?: 'success' | 'error' | 'info';
    title: string;
    message: string;
    buttonText?: string;
}

const ICONS = {
    success: { Icon: CheckCircle2, color: 'rgb(var(--primary))' },
    error: { Icon: AlertCircle, color: 'rgb(var(--destructive))' },
    info: { Icon: Info, color: '#2F6BDE' },
} as const;

export function StatusModal({
    visible,
    onClose,
    type = 'success',
    title,
    message,
    buttonText,
}: StatusModalProps) {
    const { t } = useTranslation('common');
    // Escape closes, matching the mobile modal's hardware-back behaviour.
    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, onClose]);

    if (!visible) return null;

    const { Icon, color } = ICONS[type];

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-pine/40 backdrop-blur-[3px] p-6 animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label={title}
        >
            <button
                type="button"
                aria-label={t('close')}
                className="absolute inset-0 cursor-default"
                onClick={onClose}
            />

            <div className="relative bg-card w-full max-w-sm rounded-xl overflow-hidden border border-ink/10 shadow-2xl animate-scale-in">
                <div className="p-8 flex flex-col items-center">
                    <div
                        className="w-20 h-20 rounded-full flex items-center justify-center mb-6"
                        style={{ backgroundColor: `${withAlpha(color, 0.082)}` }}
                    >
                        <Icon size={48} color={color} />
                    </div>

                    <h2 className="text-2xl font-bold text-foreground mb-2 text-center">{title}</h2>

                    {/* whitespace-pre-line: getApiErrorMessage appends "\n(Ref: …)" on server errors. */}
                    <p className="text-muted-foreground text-center leading-6 mb-8 text-base px-2 whitespace-pre-line">
                        {message}
                    </p>

                    <Button
                        className="w-full h-14 rounded-xl"
                        onClick={onClose}
                        variant={type === 'error' ? 'destructive' : 'default'}
                        autoFocus
                    >
                        {buttonText ?? t('app.okay')}
                    </Button>
                </div>
            </div>
        </div>
    );
}
