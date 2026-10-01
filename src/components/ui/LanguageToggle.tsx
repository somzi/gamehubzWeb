import { cn } from '../../lib/utils';
import { useLanguage } from '../../i18n/useLanguage';

/** Language choices shared with mobile, wrapping on narrow screens. */
export function LanguageToggle({ className }: { className?: string }) {
    const { options, language, change } = useLanguage();

    return (
        <div className={cn('flex flex-row flex-wrap justify-center gap-2', className)}>
            {options.map(option => {
                const active = option.code === language;

                return (
                    <button
                        key={option.code}
                        type="button"
                        onClick={() => { void change(option.code); }}
                        aria-pressed={active}
                        aria-label={option.label}
                        className={cn(
                            'flex flex-row items-center gap-1.5 px-3 py-1.5 rounded-full border transition-colors active:opacity-70',
                            active
                                ? 'bg-primary/10 border-primary/30'
                                : 'bg-white/[0.03] border-white/[0.07] hover:bg-white/[0.06]',
                        )}
                    >
                        <span className="text-[12px] leading-none">{option.flag}</span>
                        <span
                            className={cn(
                                'text-[11px] font-semibold uppercase tracking-wider',
                                active ? 'text-primary' : 'text-slate-500',
                            )}
                        >
                            {option.label}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}
