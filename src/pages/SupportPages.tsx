import { useState } from 'react';
import { ChevronDown, ChevronRight, ChevronUp, HelpCircle, Info, Mail, MessageCircle, MessagesSquare } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { SectionLabel } from '../components/ui/SectionLabel';
import { COLORS } from '../lib/theme';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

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
        question: 'How do I join a tournament?',
        answer: 'Navigate to the Hubs screen, find a Hub you like in the Discovery section, and join it. Once you are a member, you can find active competitions under the Upcoming Tournaments section.',
    },
    {
        question: 'How do I report a match result?',
        answer: 'You can report your score from your Home page by clicking on the active match, or by going to the tournament Bracket tab, clicking on your match, and submitting the result.',
    },
    {
        question: 'How can I create my own Hub?',
        answer: 'Go to the Hubs section and click the "Create" button. Follow the instructions to set up your community and start building your player base.',
    },
    {
        question: 'How do I find new Hubs to join?',
        answer: 'Use the Discovery tab within the Hubs section. This allows you to explore and search for different gaming communities that you might want to join.',
    },
    {
        question: 'How do I create a tournament?',
        answer: 'You must be the owner of a Hub to create tournaments. If you own a Hub, go to its settings menu where you will find the option to create and configure a new tournament.',
    },
    {
        question: 'How can I change my password?',
        answer: 'Navigate to your Profile screen. Under the account settings, you will find the option to securely update your password.',
    },
];

function FaqItem({ question, answer }: { question: string; answer: string }) {
    const [open, setOpen] = useState(false);

    return (
        <button
            type="button"
            onClick={() => setOpen(prev => !prev)}
            aria-expanded={open}
            className="w-full text-left bg-white/[0.02] border border-white/[0.05] rounded-2xl p-4 transition-transform active:scale-[0.99]"
        >
            <div className="flex flex-row items-center justify-between gap-3">
                <span className="text-white font-bold text-sm flex-1 leading-5">{question}</span>
                <span className="w-7 h-7 shrink-0 rounded-full bg-white/[0.04] border border-white/[0.06] flex items-center justify-center text-slate-400">
                    {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </span>
            </div>
            {open && <p className="text-slate-400 text-[13px] leading-5 mt-3">{answer}</p>}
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
    external,
}: {
    href: string;
    icon: React.ReactNode;
    iconColor: string;
    title: string;
    value: string;
    external?: boolean;
}) {
    return (
        <a
            href={href}
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className="bg-card p-4 rounded-2xl border border-white/[0.06] flex flex-row items-center gap-3 hover:opacity-80 transition-opacity"
        >
            <span
                className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center border"
                style={{
                    backgroundColor: `${iconColor}1A`,
                    borderColor: `${iconColor}33`,
                    color: iconColor,
                }}
            >
                {icon}
            </span>
            <span className="flex-1 min-w-0">
                <span className="block text-white font-bold text-sm">{title}</span>
                <span className="block text-slate-500 text-xs mt-0.5 truncate">{value}</span>
            </span>
            <ChevronRight size={16} className="text-slate-600 shrink-0" />
        </a>
    );
}

export function HelpCenterPage() {
    useDocumentTitle('Help Center');
    return (
        <div className="pb-10">
            <PageHeader title="Help Center" showBack backTo="/settings" />
            <div className="px-5 max-w-2xl">
                <div className="flex flex-col items-center py-6">
                    <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-4 text-primary">
                        <HelpCircle size={30} />
                    </div>
                    <h2 className="text-2xl font-black text-white text-center tracking-tight">How can we help?</h2>
                    <p className="text-slate-400 text-[13px] text-center mt-2 px-8 leading-5">
                        Find answers to the most common questions
                    </p>
                </div>

                <SectionLabel icon={<MessagesSquare size={13} />} title="Frequently Asked Questions" />
                <div className="flex flex-col gap-3">
                    {FAQS.map(faq => (
                        <FaqItem key={faq.question} question={faq.question} answer={faq.answer} />
                    ))}
                </div>

                <div className="mt-8">
                    <SectionLabel icon={<Mail size={13} />} title="Still need help?" color={COLORS.info} />
                    <ContactRow
                        href={`mailto:${SUPPORT_EMAIL}`}
                        icon={<Mail size={18} />}
                        iconColor={COLORS.info}
                        title="Email Support"
                        value={SUPPORT_EMAIL}
                    />
                </div>
            </div>
        </div>
    );
}

export function AboutUsPage() {
    useDocumentTitle('About Us');
    return (
        <div className="pb-10">
            <PageHeader title="About Us" showBack backTo="/settings" />
            <div className="px-5 max-w-2xl">
                <div className="flex flex-col items-center py-6">
                    <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-4 text-primary">
                        <Info size={30} />
                    </div>
                    <h2 className="text-3xl font-black text-white tracking-tight">GameHubz</h2>
                </div>

                <div className="bg-white/[0.02] border border-white/[0.05] rounded-3xl p-6">
                    <p className="text-slate-300 leading-7 text-center text-base">
                        GameHubz is the ultimate platform for tournament organizers and competitive gamers.
                        We provide the professional tools you need to create, manage, and scale your gaming communities
                        from the ground up.
                    </p>
                </div>

                <div className="mt-12 flex flex-col items-center">
                    <p className="text-slate-500 text-xs tracking-widest uppercase text-center">Version {APP_VERSION}</p>
                    <p className="text-slate-500 text-xs mt-2">© 2026 CodeSphere Solutions</p>
                </div>
            </div>
        </div>
    );
}

export function ContactUsPage() {
    useDocumentTitle('Contact Us');
    return (
        <div className="pb-10">
            <PageHeader title="Contact Us" showBack backTo="/settings" />
            <div className="px-5 max-w-2xl">
                <div className="flex flex-col items-center py-6 mb-2">
                    <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-4 text-primary">
                        <Mail size={30} />
                    </div>
                    <h2 className="text-2xl font-black text-white tracking-tight">Get in Touch</h2>
                    <p className="text-slate-400 text-[13px] text-center mt-2 px-8 leading-5">
                        Our team is here to support your competitive journey.
                    </p>
                </div>

                <div className="flex flex-col gap-3">
                    <ContactRow
                        href={`mailto:${SUPPORT_EMAIL}`}
                        icon={<Mail size={18} />}
                        iconColor={COLORS.primary}
                        title="Email Support"
                        value={SUPPORT_EMAIL}
                    />
                    <ContactRow
                        href={DISCORD_INVITE}
                        icon={<MessageCircle size={18} />}
                        iconColor={DISCORD_BLURPLE}
                        title="Join our Discord"
                        value="discord.gg/CUFWXhfRPb"
                        external
                    />
                </div>
            </div>
        </div>
    );
}
