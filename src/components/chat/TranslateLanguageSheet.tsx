import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useEffect } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface Language {
    label: string;
    code: string;
    flag: string;
}

/** Ported verbatim from gamehubz-mobile — the codes are DeepL target-language codes. */
export const LANGUAGES: Language[] = [
    { label: 'Srpski', code: 'SR', flag: '🇷🇸' },
    { label: 'English', code: 'EN-US', flag: '🇺🇸' },
    { label: 'Español', code: 'ES', flag: '🇪🇸' },
    { label: 'Deutsch', code: 'DE', flag: '🇩🇪' },
    { label: 'Français', code: 'FR', flag: '🇫🇷' },
    { label: 'हिन्दी', code: 'HI', flag: '🇮🇳' },
    { label: 'العربية', code: 'AR', flag: '🇸🇦' },
    { label: 'Português', code: 'PT-PT', flag: '🇵🇹' },
    { label: 'Italiano', code: 'IT', flag: '🇮🇹' },
    { label: 'Türkçe', code: 'TR', flag: '🇹🇷' },
    { label: 'Русский', code: 'RU', flag: '🇷🇺' },
    { label: 'Polski', code: 'PL', flag: '🇵🇱' },
];

export interface TranslateLanguageSheetProps {
    visible: boolean;
    activeCode?: string | null;
    onSelect: (lang: Language) => void;
    onClose: () => void;
}

/**
 * Web port of gamehubz-mobile/src/components/chat/TranslateLanguageSheet.tsx.
 *
 * Mobile takes over the whole screen for this; on the web a 12-item list doesn't warrant that, so
 * it's a compact dialog (bottom sheet on phones). Same list, same copy, same active-language check.
 */
export function TranslateLanguageSheet({ visible, activeCode, onSelect, onClose }: TranslateLanguageSheetProps) {
    useTranslation();
    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, onClose]);

    if (!visible) return null;

    return (
        <div
            className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label={i18n.t("common:app.translateMessage")}
        >
            <button type="button" aria-label={i18n.t("common:close")} className="absolute inset-0 cursor-default" onClick={onClose} />

            <div className="relative w-full sm:max-w-sm bg-background-deep border-t sm:border border-white/10 rounded-t-[28px] sm:rounded-2xl flex flex-col max-h-[80vh] overflow-hidden animate-scale-in">
                <div className="flex flex-row items-center justify-between px-5 py-4 border-b border-white/5">
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={i18n.t("common:close")}
                        className="w-10 h-10 shrink-0 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-muted-foreground transition-colors"
                    >
                        <X size={20} />
                    </button>
                    <div className="flex flex-col items-center flex-1 mx-4 min-w-0">
                        <p className="text-sm font-semibold text-white uppercase tracking-[3px] text-center truncate w-full">
                            {i18n.t("common:app.translateMessage")}{' '}</p>
                        <p className="text-[10px] text-slate-500 font-bold mt-0.5">{i18n.t("match:translate.chooseTargetLanguage")}</p>
                    </div>
                    <span className="w-10 shrink-0" />
                </div>

                <div className="flex-1 overflow-y-auto">
                    {LANGUAGES.map(lang => {
                        const isActive = activeCode === lang.code;
                        return (
                            <button
                                key={lang.code}
                                type="button"
                                onClick={() => onSelect(lang)}
                                aria-label={i18n.t("match:translate.translateTo", { language: lang.label })}
                                className="w-full flex flex-row items-center gap-3.5 px-5 py-4 border-b border-white/10 hover:bg-white/5 transition-colors text-left"
                            >
                                <span className="text-[22px] leading-none shrink-0">{lang.flag}</span>
                                <span className={cn('flex-1 min-w-0 truncate text-[13px] font-semibold', isActive ? 'text-emerald-400' : 'text-white')}>
                                    {lang.label}
                                </span>
                                {isActive && <CheckCircle2 size={20} className="text-emerald-400 shrink-0" />}
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
