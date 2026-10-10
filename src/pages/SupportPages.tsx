import { withAlpha } from '../lib/utils';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useState } from 'react';
import { Check, ChevronDown, ChevronRight, ChevronUp, Copy, HelpCircle, Info, Mail, MessageCircle, MessagesSquare } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { SectionLabel } from '../components/ui/SectionLabel';
import { COLORS } from '../lib/theme';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';

/**
 * Web port of gamehubz-mobile/src/screens/SupportScreens.tsx — Help Center, About Us and
 * Contact Us, the three destinations of the Settings "Support" group. All static content;
 * copy is unchanged.
 *
 * Deviations from mobile: `Linking.openURL` becomes a real `<a href>` (mailto: / the Discord
 * invite, which opens in a new tab), and the Reanimated expand/collapse becomes plain
 * conditional rendering — there is no ghosting problem to work around here.
 */

const SUPPORT_EMAIL = 'support@codespheresolutions.dev';
const DISCORD_INVITE = 'https://discord.gg/CUFWXhfRPb';
const DISCORD_BLURPLE = '#5865F2';
const APP_VERSION = import.meta.env.VITE_APP_VERSION ?? '1.0.0';

const FAQS: { question: string; answer: string }[] = [
    {
        get question() { return i18n.t("support:q1"); },
        get answer() { return i18n.t("support:a1"); },
    },
    {
        get question() { return i18n.t("support:q2"); },
        get answer() { return i18n.t("support:a2"); },
    },
    {
        get question() { return i18n.t("support:q3"); },
        get answer() { return i18n.t("support:a3"); },
    },
    {
        get question() { return i18n.t("support:q4"); },
        get answer() { return i18n.t("support:a4"); },
    },
    {
        get question() { return i18n.t("support:q5"); },
        get answer() { return i18n.t("support:a5"); },
    },
    {
        get question() { return i18n.t("support:q6"); },
        get answer() { return i18n.t("support:a6"); },
    },
];

function FaqItem({ question, answer }: { question: string; answer: string }) {
    useTranslation();
    const [open, setOpen] = useState(false);

    return (
        <button
            type="button"
            onClick={() => setOpen(prev => !prev)}
            aria-expanded={open}
            className="w-full text-left bg-ink/[0.02] border border-ink/[0.05] rounded-xl p-4 transition-transform active:scale-[0.99]"
        >
            <div className="flex flex-row items-center justify-between gap-3">
                <span className="text-ink font-bold text-sm flex-1 leading-5">{question}</span>
                <span className="w-7 h-7 shrink-0 rounded-full bg-ink/[0.04] border border-ink/[0.06] flex items-center justify-center text-ink-3">
                    {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </span>
            </div>
            {open && <p className="text-ink-3 text-[13px] leading-5 mt-3">{answer}</p>}
        </button>
    );
}

/** One tappable contact row: tinted icon chip, title, value, chevron. */
function ContactRow({
    href,
    icon,
    iconColor,
    title,
    value,
    valueClassName,
    external,
    accessory,
}: {
    href: string;
    icon: React.ReactNode;
    iconColor: string;
    title: string;
    value: string;
    valueClassName?: string;
    external?: boolean;
    /** A control of its own beside the row (e.g. copy) — outside the link, so it never opens it. */
    accessory?: React.ReactNode;
}) {
    useTranslation();
    const link = (
        <a
            href={href}
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className="flex-1 min-w-0 p-4 flex flex-row items-center gap-3 hover:opacity-80 transition-opacity"
        >
            <span
                className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center border"
                style={{
                    backgroundColor: `${withAlpha(iconColor, 0.102)}`,
                    borderColor: `${withAlpha(iconColor, 0.2)}`,
                    color: iconColor,
                }}
            >
                {icon}
            </span>
            <span className="flex-1 min-w-0">
                <span className="block text-ink font-bold text-sm">{title}</span>
                <span className={valueClassName ?? 'block text-ink-4 text-xs mt-0.5 truncate'}>{value}</span>
            </span>
            {!accessory && <ChevronRight size={16} className="text-ink-5 shrink-0" />}
        </a>
    );
    return (
        <div className="bg-card rounded-xl border border-ink/[0.06] flex flex-row items-center">
            {link}
            {accessory && <div className="pr-4 shrink-0">{accessory}</div>}
        </div>
    );
}

export function HelpCenterPage() {
    useTranslation();
    useDocumentTitle(i18n.t("support:helpCenter"));
    return (
        <div className="pb-10">
            <PageHeader title={i18n.t("support:helpCenter")} showBack backTo="/settings" />
            <div className="max-w-3xl px-5 sm:px-8 xl:px-10">
                <div className="pb-8">
                    <h2 className="text-xl font-semibold text-ink">{i18n.t("support:howCanWeHelp")}</h2>
                    <p className="mt-2 max-w-[60ch] text-[15px] leading-6 text-ink-3">
                        {i18n.t("support:findAnswers")}{' '}</p>
                </div>

                <SectionLabel icon={<MessagesSquare size={13} />} title={i18n.t("support:faqTitle")} />
                <div className="flex flex-col gap-3">
                    {FAQS.map(faq => (
                        <FaqItem key={faq.question} question={faq.question} answer={faq.answer} />
                    ))}
                </div>

                <div className="mt-8">
                    <SectionLabel icon={<Mail size={13} />} title={i18n.t("support:stillNeedHelp")} color={COLORS.info} />
                    <ContactRow
                        href={`mailto:${SUPPORT_EMAIL}`}
                        icon={<Mail size={18} />}
                        iconColor={COLORS.info}
                        title={i18n.t("support:emailSupport")}
                        value={SUPPORT_EMAIL}
                    />
                </div>
            </div>
        </div>
    );
}

export function AboutUsPage() {
    useTranslation();
    useDocumentTitle(i18n.t("support:aboutUs"));
    return (
        <div className="pb-10">
            <PageHeader title={i18n.t("support:aboutUs")} showBack backTo="/settings" />
            <div className="max-w-3xl px-5 sm:px-8 xl:px-10">
                <div className="pb-8">
                    <h2 className="text-3xl font-semibold text-ink tracking-tight">GameHubz</h2>
                </div>

                <div className="bg-ink/[0.02] border border-ink/[0.05] rounded-xl p-6">
                    <p className="text-ink-2 leading-7 text-center text-base">
                        {i18n.t('support:aboutLine1')} {i18n.t('support:aboutLine2')}
                    </p>
                </div>

                <div className="mt-12 flex flex-col items-center">
                    <p className="text-ink-4 text-xs text-center">{i18n.t("web:copy.version")}{' '}{APP_VERSION}</p>
                    <p className="text-ink-4 text-xs mt-2">{i18n.t("support:copyright")}</p>
                </div>
            </div>
        </div>
    );
}

export function ContactUsPage() {
    useTranslation();
    useDocumentTitle(i18n.t("support:contactUs"));
    // The address on its own, for people whose browser has no mail app behind mailto:.
    const { copied, copy } = useCopyToClipboard(1600);
    return (
        <div className="pb-10">
            <PageHeader title={i18n.t("support:contactUs")} showBack backTo="/settings" />
            <div className="max-w-3xl px-5 sm:px-8 xl:px-10">
                <div className="pb-8">
                    <h2 className="text-2xl font-semibold text-ink tracking-tight">{i18n.t("support:getInTouch")}</h2>
                    <p className="mt-2 max-w-[60ch] text-[15px] leading-6 text-ink-3">
                        {i18n.t("support:contactLine")}{' '}</p>
                </div>

                <div className="flex flex-col gap-3">
                    <ContactRow
                        href={`mailto:${SUPPORT_EMAIL}`}
                        icon={<Mail size={18} />}
                        iconColor={COLORS.primary}
                        title={i18n.t("support:emailSupport")}
                        value={copied ? i18n.t("common:app.copied") : SUPPORT_EMAIL}
                        valueClassName={copied ? 'block text-primary text-xs font-semibold mt-0.5 truncate' : undefined}
                        accessory={
                            <button
                                type="button"
                                onClick={() => copy(SUPPORT_EMAIL)}
                                aria-label={i18n.t("support:copyEmail")}
                                title={i18n.t("support:copyEmail")}
                                className="w-9 h-9 rounded-lg flex items-center justify-center border border-ink/10 bg-ink/[0.03] text-ink-3 hover:text-ink hover:border-ink/20 transition-colors"
                            >
                                {copied ? <Check size={16} className="text-primary" /> : <Copy size={16} />}
                            </button>
                        }
                    />
                    <ContactRow
                        href={DISCORD_INVITE}
                        icon={<MessageCircle size={18} />}
                        iconColor={DISCORD_BLURPLE}
                        title={i18n.t("support:joinDiscord")}
                        value="discord.gg/CUFWXhfRPb"
                        external
                    />
                </div>
            </div>
        </div>
    );
}
