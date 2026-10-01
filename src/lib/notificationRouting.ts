/** Web destinations for the mobile notification payloads. */
export function notificationDestination(raw: unknown): string | null {
    if (!raw || typeof raw !== 'object') return null;
    const data = raw as Record<string, unknown>;
    const id = (key: string) => typeof data[key] === 'string' && data[key] ? encodeURIComponent(data[key]) : null;
    const type = String(data.type ?? '').toLowerCase();
    if (type === 'friend_request') return '/social?tab=requests';
    if (type === 'friend_accepted' && id('userId')) return `/player/${id('userId')}`;
    if (type === 'resultproposed') return '/my-matches';
    if (type === 'direct_message' && id('chatId')) return `/chat/${id('chatId')}`;
    if (id('tournamentId')) {
        const params = new URLSearchParams();
        if (type === 'adminhelp') params.set('adminHelp', '1');
        else if (id('teamMatchId') || id('matchId')) {
            if (typeof data.teamMatchId === 'string') params.set('teamMatch', data.teamMatchId);
            if (typeof data.matchId === 'string') params.set('match', data.matchId);
            params.set('tab', ['matchmessage', 'adminhelpresolved'].includes(type) ? 'chat' : 'match');
        }
        return `/tournament/${id('tournamentId')}${params.size ? `?${params}` : ''}`;
    }
    if (id('chatId')) return `/chat/${id('chatId')}`;
    if (id('matchId')) return '/my-matches';
    if (id('hubId')) return `/hub/${id('hubId')}`;
    return null;
}

export function externalLinkFromNotification(raw: unknown): string | null {
    if (!raw || typeof raw !== 'object') return null;
    const data = raw as Record<string, unknown>;
    if (String(data.type).toLowerCase() !== 'link' || typeof data.url !== 'string') return null;
    const url = data.url.trim();
    return /^https?:\/\//i.test(url) ? url : null;
}
