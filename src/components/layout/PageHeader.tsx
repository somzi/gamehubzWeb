import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { cn } from '../../lib/utils';

interface PageHeaderProps {
    title: string;
    showBack?: boolean;
    /** Where back goes when there's no history to pop (deep link / fresh tab). */
    backTo?: string;
    rightElement?: ReactNode;
    className?: string;
}

/** Web port of gamehubz-mobile/src/components/layout/PageHeader.tsx. */
export function PageHeader({ title, showBack, backTo, rightElement, className }: PageHeaderProps) {
    useTranslation();
    const navigate = useNavigate();

    // A page opened straight from a link has nothing to pop; fall back to backTo (or home)
    // so the arrow is never a dead control.
    const handleGoBack = () => {
        if (window.history.state?.idx > 0) navigate(-1);
        else navigate(backTo ?? '/home');
    };

    return (
        <div className={cn('bg-transparent', className)}>
            <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8">
                <div className="flex flex-row items-center gap-4 min-w-0">
                    {showBack && (
                        <button
                            type="button"
                            onClick={handleGoBack}
                            aria-label={i18n.t("tournament:manage.goBack")}
                            className="web-icon-button"
                        >
                            <ArrowLeft size={20} />
                        </button>
                    )}
                    <h1 className="text-2xl font-semibold text-white tracking-tight sm:text-3xl">{title}</h1>
                </div>
                <div className="flex flex-row items-center gap-3 shrink-0">{rightElement}</div>
            </div>
        </div>
    );
}
