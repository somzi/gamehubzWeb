import type { ReactNode } from 'react';
import { Globe } from 'lucide-react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { SocialLinks } from './SocialLinks';
import type { MappedSocialLink } from '../../lib/social';
import { getCountryName, getRegionName } from '../../lib/countries';
import { useTranslation } from 'react-i18next';

interface ProfileIdentityCardProps {
    username: string;
    nickName: string;
    avatarUrl?: string | null;
    region?: number | null;
    countryName?: string | null;
    countryCode?: string | null;
    countryFlag?: string | null;
    socialLinks: MappedSocialLink[];
    actions?: ReactNode;
}

/** Shared, full-width identity masthead for own and public player profiles. */
export function ProfileIdentityCard({ username, nickName, avatarUrl, region, countryName, countryCode, countryFlag, socialLinks, actions }: ProfileIdentityCardProps) {
    const { t } = useTranslation();
    return (
        <header className="profile-masthead">
            <div className="flex min-w-0 items-center gap-5 sm:gap-7">
                <PlayerAvatar src={avatarUrl} name={username} size="profile" className="border border-white/15" />
                <div className="min-w-0">
                    <p className="mb-2 text-xs font-medium text-slate-500">{t('profile:playerProfile')}</p>
                    <h1 className="break-words text-3xl font-semibold leading-tight tracking-tight text-white sm:text-[40px]">{username}</h1>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-400">
                        <span className="text-primary">{nickName}</span>
                        {(countryName || countryCode) && <span className="inline-flex items-center gap-2"><span>{countryFlag}</span>{getCountryName(countryCode, countryName ?? undefined)}</span>}
                        <span className="inline-flex items-center gap-1.5"><Globe size={13} />{getRegionName(region)}</span>
                    </div>
                </div>
            </div>
            <div className="flex min-w-0 flex-col gap-3 lg:items-end">
                {actions}
                {socialLinks.length > 0 && <SocialLinks links={socialLinks} variant="inline" className="gap-x-5 gap-y-1 lg:justify-end" />}
            </div>
        </header>
    );
}
