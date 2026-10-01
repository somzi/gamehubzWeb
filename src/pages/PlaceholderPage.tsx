import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { Link } from 'react-router-dom';
import { Construction } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/**
 * Temporary stand-in for screens not ported yet, so every route in the app resolves
 * while the port is in progress. Delete each usage as the real page lands.
 */
export default function PlaceholderPage({ title, mobileScreen }: { title: string; mobileScreen?: string }) {
    useTranslation();
    const { isAuthenticated } = useAuth();
    // Also the 404 route, so this is what an unknown URL reads as in history and bookmarks.
    useDocumentTitle(title);

    return (
        <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 text-center">
            <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mb-6">
                <Construction size={40} className="text-primary" />
            </div>

            <h1 className="text-2xl font-bold text-foreground mb-2">{title}</h1>
            <p className="text-muted-foreground max-w-sm text-sm leading-6">
                {i18n.t("web:copy.notAvailableYet")}{' '}{mobileScreen && (
                    <>
                        {' '}
                        {i18n.t("web:copy.mobileSource")}{' '}<code className="text-slate-300 break-all">{mobileScreen}</code>
                    </>
                )}
            </p>

            {!isAuthenticated && (
                <Link to="/login" className="mt-8 text-primary font-semibold hover:text-primary-bright transition-colors">
                    {i18n.t("web:copy.backToLogin")}{' '}</Link>
            )}
        </div>
    );
}
