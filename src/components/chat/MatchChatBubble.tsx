import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useCallback, useState } from 'react';
import { Languages, Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { translateMessage } from '../../lib/translationApi';
import { TranslateLanguageSheet } from './TranslateLanguageSheet';
import type { Language } from './TranslateLanguageSheet';

export interface MatchChatBubbleProps {
    content: string;
    isMyComment: boolean;
}

/**
 * Web port of gamehubz-mobile/src/components/chat/MatchChatBubble.tsx, including the per-message
 * translate control.
 *
 * As on mobile, only incoming messages get the translate button — your own message is already in
 * your language. Translation state is per-bubble on purpose: picking a language for one message
 * doesn't retranslate the thread, which is what makes it cheap (one API call per message the user
 * actually wants read).
 */
export function MatchChatBubble({ content, isMyComment }: MatchChatBubbleProps) {
    useTranslation();
    const [translatedText, setTranslatedText] = useState<string | null>(null);
    const [translatedLang, setTranslatedLang] = useState<Language | null>(null);
    const [showOriginal, setShowOriginal] = useState(false);
    const [loading, setLoading] = useState(false);
    const [sheetOpen, setSheetOpen] = useState(false);
    const [failed, setFailed] = useState(false);

    const runTranslation = useCallback(async (lang: Language) => {
        setLoading(true);
        setFailed(false);
        try {
            const result = await translateMessage(content, lang.code);
            setTranslatedText(result);
            setTranslatedLang(lang);
            setShowOriginal(false);
        } catch (err) {
            console.warn('Translation failed', err);
            // Mobile silently swallows this, which reads as a dead button. Say it failed instead.
            setFailed(true);
        } finally {
            setLoading(false);
        }
    }, [content]);

    const onPickLanguage = useCallback((lang: Language) => {
        setSheetOpen(false);
        void runTranslation(lang);
    }, [runTranslation]);

    const displayText = translatedText && !showOriginal ? translatedText : content;
    const isShowingTranslation = !!translatedText && !showOriginal && !!translatedLang;
    const isShowingOriginalAfterTranslation = !!translatedText && showOriginal && !!translatedLang;

    const footerLinkClass = cn(
        'text-[10px] underline font-semibold',
        isMyComment ? 'text-slate-900' : 'text-primary',
    );
    const footerNoteClass = cn('text-[10px] italic', isMyComment ? 'text-slate-700' : 'text-slate-400');

    const bubble = (
        <div
            className={cn(
                'px-4 py-3 rounded-[20px]',
                isMyComment
                    ? 'bg-primary rounded-br-none'
                    : 'bg-slate-800 rounded-bl-none border border-white/5',
            )}
        >
            {/* whitespace-pre-wrap: users send multi-line messages and the mobile bubble keeps them. */}
            <p
                className={cn(
                    'leading-5 font-medium whitespace-pre-wrap break-words',
                    isMyComment ? 'text-slate-900' : 'text-white',
                )}
            >
                {displayText}
            </p>

            {isShowingTranslation && translatedLang && (
                <div className="flex flex-row items-center flex-wrap gap-2 mt-1.5">
                    <span className={footerNoteClass}>{i18n.t('web:copy.translatedTo', { language: translatedLang.label })}</span>
                    <button type="button" onClick={() => setShowOriginal(true)} className={footerLinkClass}>
                        {i18n.t("common:app.showOriginal")}{' '}</button>
                </div>
            )}

            {isShowingOriginalAfterTranslation && translatedLang && (
                <div className="flex flex-row items-center flex-wrap gap-2 mt-1.5">
                    <span className={footerNoteClass}>{i18n.t("common:app.originalSuffix")}</span>
                    <button type="button" onClick={() => setShowOriginal(false)} className={footerLinkClass}>
                        {i18n.t('web:copy.showTranslation', { language: translatedLang.label })}
                    </button>
                </div>
            )}

            {failed && (
                <div className="flex flex-row items-center flex-wrap gap-2 mt-1.5">
                    <span className={footerNoteClass}>{i18n.t("web:copy.translationFailed")}</span>
                    <button type="button" onClick={() => setSheetOpen(true)} className={footerLinkClass}>
                        {i18n.t("match:insights.retry")}{' '}</button>
                </div>
            )}
        </div>
    );

    if (isMyComment) return bubble;

    return (
        <div className="flex flex-row items-center gap-2">
            <div className="shrink min-w-0">{bubble}</div>
            <div className="w-5 h-5 shrink-0 flex items-center justify-center">
                {loading ? (
                    <Loader2 size={16} className="animate-spin text-[#7A8AA8]" />
                ) : (
                    <button
                        type="button"
                        onClick={() => setSheetOpen(true)}
                        aria-label={i18n.t("match:translate.translateMessage")}
                        title={i18n.t("match:translate.translateMessage")}
                        className="text-[#5F6E89] opacity-70 hover:opacity-100 transition-opacity"
                    >
                        <Languages size={18} />
                    </button>
                )}
            </div>

            <TranslateLanguageSheet
                visible={sheetOpen}
                activeCode={translatedLang?.code ?? null}
                onSelect={onPickLanguage}
                onClose={() => setSheetOpen(false)}
            />
        </div>
    );
}
