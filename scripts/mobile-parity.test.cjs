const assert = require('node:assert/strict');
const { test } = require('node:test');
const Module = require('node:module');
const path = require('node:path');
const fs = require('node:fs');
const { buildSync } = require('esbuild');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { QueryClient, QueryClientProvider } = require('@tanstack/react-query');
const { MemoryRouter } = require('react-router-dom');

// Compile the app's actual modules in memory. Axios uses a test adapter below; no server is called.
const memory = new Map();
global.window = { localStorage: { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value), removeItem: key => memory.delete(key) } };
const result = buildSync({
    stdin: { contents: `
        export * from './src/lib/notificationRouting';
        export * from './src/lib/notificationsApi';
        export * from './src/lib/resultVerification';
        export * from './src/lib/serverClock';
        export * from './src/lib/tournamentJoinCode';
        export * from './src/components/tournament/form/useTournamentForm';
        export { normalizeTournamentOverview } from './src/types/tournament';
        export { apiClient, authenticatedFetch, ENDPOINTS } from './src/lib/api';
        export { createTeam, joinTeam, requestJoinTeam } from './src/lib/teamApi';
        export { default as i18n, setLanguage, dateLocale, SUPPORTED_LANGUAGES } from './src/i18n';
        export { MatchCheckInPanel } from './src/components/match/MatchCheckInPanel';
        export { ResultVerificationCard } from './src/components/match/ResultVerificationCard';
        export { AuthProvider } from './src/context/AuthContext';
        export { NotificationsProvider } from './src/context/NotificationsContext';
        export { default as NotificationsPage } from './src/pages/NotificationsPage';
        export { ProfileStatsPanel } from './src/components/profile/ProfileStatsPanel';
        export { ProfileStatsContent } from './src/components/profile/ProfileStatsContent';
        export { ProfileMatchesTab } from './src/components/profile/ProfileTabLists';
        export { TournamentTable } from './src/components/tournament/TournamentTable';
        export { ExportBracketModal } from './src/components/modals/ExportBracketModal';
        export { HelpCenterPage } from './src/pages/SupportPages';
        export { getCountryName, getRegionName } from './src/lib/countries';
        export { normalizeTeamMatchDetails } from './src/lib/teamMatch';
        export { homeOverview } from './src/lib/homeOverview';
        export { HomeMatchTable } from './src/components/home/HomeMatchTable';
        export { HomeActivityFeed } from './src/components/home/HomeActivityFeed';
        export { default as HomePage } from './src/pages/HomePage';
    `, resolveDir: path.resolve(__dirname, '..'), loader: 'ts' },
    bundle: true, platform: 'node', format: 'cjs', write: false,
    define: { 'import.meta.env': '{"PROD":false,"VITE_API_BASE_URL":"http://test.invalid"}' },
    packages: 'external',
});
const compiled = new Module(path.join(__dirname, 'parity-bundle.cjs'), module);
compiled.filename = path.join(__dirname, 'parity-bundle.cjs');
compiled.paths = module.paths;
compiled._compile(result.outputFiles[0].text, compiled.filename);
const app = compiled.exports;
const h = React.createElement;

test('notification routes preserve solo, team, chat and organizer destinations', () => {
    const route = app.notificationDestination;
    assert.equal(route({ type: 'friend_request' }), '/social?tab=requests');
    assert.equal(route({ type: 'friend_accepted', userId: 'player' }), '/player/player');
    assert.equal(route({ type: 'resultproposed', tournamentId: 'cup' }), '/my-matches');
    assert.equal(route({ type: 'DIRECT_MESSAGE', chatId: 'dm' }), '/chat/dm');
    assert.equal(route({ type: 'adminhelp', tournamentId: 'cup' }), '/tournament/cup?adminHelp=1');
    assert.equal(route({ type: 'MatchMessage', tournamentId: 'cup', matchId: 'game', teamMatchId: 'tie' }), '/tournament/cup?teamMatch=tie&match=game&tab=chat');
    assert.equal(route({ type: 'checkin', tournamentId: 'cup', matchId: 'game' }), '/tournament/cup?match=game&tab=match');
    // "Agreed outside the app" by the other side opens the match; the availability-matched push has no tournament.
    assert.equal(route({ type: 'matchScheduled', tournamentId: 'cup', matchId: 'game' }), '/tournament/cup?match=game&tab=match');
    assert.equal(route({ type: 'matchScheduled', matchId: 'game' }), '/my-matches');
    assert.equal(route({ type: 'teamtiebreak', tournamentId: 'cup', teamMatchId: 'tie' }), '/tournament/cup?teamMatch=tie&tab=match');
    assert.equal(route({ hubId: 'hub' }), '/hub/hub');
    assert.equal(route(null), null);
    assert.equal(route({}), null);
    assert.equal(route({ tournamentId: 'cup/other?tab=chat' }), '/tournament/cup%2Fother%3Ftab%3Dchat');
});

test('announcement links only open HTTP(S) destinations with explicit link payloads', () => {
    assert.equal(app.externalLinkFromNotification({ type: 'LINK', url: ' https://example.com ' }), 'https://example.com');
    assert.equal(app.externalLinkFromNotification({ type: 'link', url: 'javascript:alert(1)' }), null);
    assert.equal(app.externalLinkFromNotification({ url: 'https://example.com' }), null);
});

test('private and match requirements survive PascalCase overview and edit payloads', () => {
    const raw = { Id: 'cup', Name: 'Cup', MaxPlayers: 8, Format: 3, IsPrivate: true, RequireMatchCheckIn: true, CheckInGraceMinutes: 12, RequireResultVerification: true };
    const overview = app.normalizeTournamentOverview(raw);
    assert.equal(overview.isPrivate, true);
    assert.equal(overview.requireMatchCheckIn, true);
    assert.equal(overview.checkInGraceMinutes, 12);
    assert.equal(overview.requireResultVerification, true);
    const values = app.tournamentToFormValues(raw);
    const payload = app.buildTournamentPayload('edit', values, { showRoundDuration: false });
    assert.equal(payload.IsPrivate, true);
    assert.equal(payload.RequireMatchCheckIn, true);
    assert.equal(payload.CheckInGraceMinutes, 12);
    assert.equal(payload.RequireResultVerification, true);
    const publicPayload = app.buildTournamentPayload('create', { ...values, isPrivate: false, requireMatchCheckIn: false, requireResultVerification: false }, { showRoundDuration: false });
    assert.equal(publicPayload.CheckInGraceMinutes, null);
    assert.equal(publicPayload.IsPrivate, false);
    assert.equal(publicPayload.RequireResultVerification, false);
});

test('ready-check grace rejects invalid values without changing valid form behavior', () => {
    const values = { ...app.CREATE_FORM_DEFAULTS, hubId: 'hub', name: 'Cup', maxPlayers: '8', requireMatchCheckIn: true };
    for (const grace of ['0', '181', '-1', '1.5', 'abc', '']) {
        assert.equal(app.validateTournamentForm('create', { ...values, checkInGraceMinutes: grace }, {}), app.i18n.t('tournament:validation.checkInGraceRange', { min: 1, max: 180 }));
    }
    assert.notEqual(app.validateTournamentForm('create', { ...values, checkInGraceMinutes: '10' }, {}), app.i18n.t('tournament:validation.checkInGraceRange', { min: 1, max: 180 }));
});

test('private team creation, joining and requests send the mobile API code contract', async () => {
    const requests = [];
    app.apiClient.defaults.adapter = async config => {
        requests.push({ url: config.url, body: JSON.parse(config.data ?? '{}') });
        return { data: { id: 'team' }, status: 200, statusText: 'OK', headers: {}, config };
    };
    await app.createTeam('cup', 'Team', true, '123456');
    await app.joinTeam('team', '123456');
    await app.requestJoinTeam('team', '123456');
    assert.deepEqual(requests.map(request => request.body.joinCode), ['123456', '123456', '123456']);
    assert.equal(requests[0].body.tournamentId, 'cup');
    assert.equal(requests[0].body.requiresApproval, true);
    assert.equal(requests[2].url, '/api/teams/team/request-join');
    await app.createTeam('cup', 'Public');
    assert.equal('joinCode' in requests[3].body, false);
});

test('rejected invitation codes remain machine-readable through the fetch adapter', async () => {
    app.apiClient.defaults.adapter = async config => { throw { config, message: 'Request failed', response: { status: 403, statusText: 'Forbidden', data: { message: 'Code replaced', errorCode: 'join_code_wrong', stackTrace: 'private server detail' } } }; };
    const response = await app.authenticatedFetch(app.ENDPOINTS.RESOLVE_JOIN_CODE, { method: 'POST' });
    assert.equal(response.ok, false);
    const body = await response.json();
    assert.equal(app.isRejectedTournamentJoinCode(body), true);
    assert.equal(body.stackTrace, undefined);
    assert.equal(body.message.includes('private server detail'), false);
});

test('out-of-order inbox writes do not restore stale unread counters', () => {
    const client = new QueryClient();
    const old = { unseen: 2, unreadActions: 2, unreadUpdates: 0, unread: 2 };
    const latest = { unseen: 0, unreadActions: 0, unreadUpdates: 0, unread: 0 };
    client.setQueryData(app.NOTIFICATION_SUMMARY_KEY, old);
    const first = app.beginSummaryWrite();
    const second = app.beginSummaryWrite();
    assert.equal(app.acceptHubSummary(old), false);
    app.settleSummaryWrite(client, second, latest);
    app.settleSummaryWrite(client, first, old);
    assert.deepEqual(client.getQueryData(app.NOTIFICATION_SUMMARY_KEY), latest);
    client.clear();
});

test('verification preserves server report gates, device flags and typed video evidence', () => {
    const panel = app.normalizePanel({ MatchId: 'game', Required: true, ReportBlocked: true, IsManager: true, Records: [{ UserId: 'p', Username: 'Player', Status: 2, BiometricVerified: true, Evidence: { Url: 'https://example.com/video.mp4', MediaType: 1 }, Flags: ['sharedDevice'], Device: { DeviceId: 'phone', OtherAccounts: [{ UserId: 'other', Username: 'Other', CameFirst: true }] } }] });
    assert.equal(panel.reportBlocked, true);
    assert.equal(app.isVerified(panel.records[0]), true);
    assert.equal(panel.records[0].evidence.mediaType, 1);
    assert.deepEqual(panel.records[0].flags, ['sharedDevice']);
    assert.equal(panel.records[0].device.otherAccounts[0].cameFirst, true);
});

test('ready-check UI only permits participants within the active window', () => {
    const props = { matchId: 'game', scheduledTimeIso: new Date().toISOString(), homeLabel: 'Home', awayLabel: 'Away', graceMinutes: 10, onCheckedIn() {} };
    const active = { checkInOpensAt: new Date(Date.now() - 60_000).toISOString(), checkInDeadline: new Date(Date.now() + 600_000).toISOString() };
    const render = (state, isHome) => renderToStaticMarkup(h(app.MatchCheckInPanel, { ...props, state, isHome }));
    assert.match(render(active, true), /I(?:'|&#x27;)m ready/);
    assert.doesNotMatch(render(active, null), /I(?:'|&#x27;)m ready/);
    assert.doesNotMatch(render({ ...active, homeCheckedInOn: new Date().toISOString() }, true), /I(?:'|&#x27;)m ready/);
    assert.doesNotMatch(render({ ...active, checkInOpensAt: new Date(Date.now() + 60_000).toISOString() }, true), /I(?:'|&#x27;)m ready/);
    assert.match(render({ ...active, checkInDeadline: new Date(Date.now() - 1000).toISOString() }, true), /Settling the match/);
    assert.match(render({ ...active, homeCheckedInOn: new Date().toISOString(), awayCheckedInOn: new Date().toISOString() }, true), /Both ready/);
});

test('inbox renders categorized unread rows, deduplicates cursor pages and escapes payload text', () => {
    const client = new QueryClient();
    const row = { id: 'notice', title: '<script>unsafe</script>', body: 'Ready check', category: 1, createdOn: new Date().toISOString(), readOn: null, data: { type: 'checkin', tournamentId: 'cup', matchId: 'game' } };
    client.setQueryData(app.NOTIFICATION_SUMMARY_KEY, { unseen: 1, unreadActions: 1, unreadUpdates: 0, unread: 1 });
    client.setQueryData([...app.NOTIFICATIONS_KEY, 'all'], { pages: [{ items: [row], nextCursor: 'older' }, { items: [row], nextCursor: null }], pageParams: [null, 'older'] });
    const html = renderToStaticMarkup(h(QueryClientProvider, { client }, h(MemoryRouter, null, h(app.AuthProvider, null, h(app.NotificationsProvider, null, h(app.NotificationsPage))))));
    assert.equal((html.match(/&lt;script&gt;unsafe&lt;\/script&gt;/g) ?? []).length, 1);
    assert.match(html, /Needs you/);
    assert.match(html, /Mark all as read/);
    assert.match(html, /aria-label="Unread"/);
    client.clear();
});

test('all seven mobile languages include the notification namespace and Serbian Latin dates', async () => {
    assert.deepEqual(app.SUPPORTED_LANGUAGES.map(language => language.code), ['en', 'es', 'pt', 'pl', 'sr', 'ru', 'uk']);
    for (const language of app.SUPPORTED_LANGUAGES) {
        await app.setLanguage(language.code);
        assert.equal(app.i18n.exists('notifications:title'), true);
        assert.equal(app.i18n.exists('tournament:joinCode.title'), true);
        assert.equal(app.i18n.exists('match:checkIn.cta'), true);
    }
    await app.setLanguage('sr');
    assert.equal(app.dateLocale(), 'sr-Latn');
    await app.setLanguage('en');
});

test('server time handles clock skew and ignores malformed Date headers', () => {
    const start = Date.parse('2026-09-30T10:00:00Z');
    app.updateServerClockFromDateHeader('Wed, 30 Sep 2026 10:00:10 GMT', start, start + 1000);
    assert.equal(app.getServerClockOffset(), 10_000);
    app.updateServerClockFromDateHeader('invalid', start, start + 1000);
    assert.equal(app.getServerClockOffset(), 10_000);
});

test('a notification write from a cleared account cannot overwrite the next account counters', () => {
    const client = new QueryClient();
    const oldWrite = app.beginSummaryWrite();
    app.resetNotificationWrites();
    const current = { unseen: 1, unread: 1, unreadActions: 1, unreadUpdates: 0 };
    const newWrite = app.beginSummaryWrite();
    app.settleSummaryWrite(client, oldWrite, { unseen: 20, unread: 20, unreadActions: 20, unreadUpdates: 0 });
    assert.equal(client.getQueryData(app.NOTIFICATION_SUMMARY_KEY), undefined);
    assert.equal(app.acceptHubSummary(current), false);
    app.settleSummaryWrite(client, newWrite, current);
    assert.deepEqual(client.getQueryData(app.NOTIFICATION_SUMMARY_KEY), current);
    client.clear();
});

test('endpoint map still matches the mobile source exactly', t => {
    const mobilePath = path.resolve(__dirname, '../../../mobile/gamehubz-mobile/src/lib/api.ts');
    if (!fs.existsSync(mobilePath)) return t.skip('Mobile source is not present in this checkout');
    const mobile = fs.readFileSync(mobilePath, 'utf8');
    const web = fs.readFileSync(path.resolve(__dirname, '../src/lib/api.ts'), 'utf8');
    const map = source => source.match(/export const ENDPOINTS = \{[\s\S]*?\r?\n\};/)[0].replace(/\r\n/g, '\n');
    assert.equal(map(web), map(mobile));
});

test('all web locales contain every message and preserve its interpolation parameters', () => {
    const flatten = (object, prefix = '', result = {}) => {
        for (const [key, value] of Object.entries(object)) {
            if (typeof value === 'string') result[prefix + key] = value;
            else flatten(value, prefix + key + '.', result);
        }
        return result;
    };
    const read = code => flatten(JSON.parse(fs.readFileSync(path.resolve(__dirname, `../src/i18n/web/${code}.json`), 'utf8')));
    const english = read('en');
    const parameters = value => [...new Set([...value.matchAll(/{{([^}]+)}}/g)].map(match => match[1]))].sort();
    for (const { code } of app.SUPPORTED_LANGUAGES) {
        const translated = read(code);
        assert.deepEqual(Object.keys(translated).sort(), Object.keys(english).sort(), code);
        for (const [key, value] of Object.entries(english)) {
            assert.ok(translated[key].trim(), `${code}:${key}`);
            assert.deepEqual(parameters(translated[key]), parameters(value), `${code}:${key}`);
        }
    }
});

test('stats, export dialogs and FAQ use the current language including after switching back', async () => {
    for (const code of ['en', 'sr', 'es', 'pt', 'pl', 'ru', 'uk', 'en']) {
        await app.setLanguage(code);
        const stats = renderToStaticMarkup(h(app.ProfileStatsPanel, { stats: null, performance: [] }));
        const exported = renderToStaticMarkup(h(app.ExportBracketModal, { visible: true, onClose() {}, onSelect() {}, onCsvSelect() {} }));
        const help = renderToStaticMarkup(h(MemoryRouter, null, h(app.HelpCenterPage)));
        const escaped = text => renderToStaticMarkup(h('span', null, text)).slice(6, -7);
        assert.ok(stats.includes(escaped(app.i18n.t('profile:recentForm'))), code);
        assert.ok(exported.includes(escaped(app.i18n.t('tournament:export.rankingsCsv'))), code);
        assert.ok(help.includes(escaped(app.i18n.t('support:q1'))), code);
        assert.doesNotMatch(stats + exported + help, /(?:web:copy\.|notifications\.|undefined|\{\{\w+\}\})/);
    }
});

test('country display names and plural counts translate without changing backend enums', async () => {
    await app.setLanguage('sr');
    assert.equal(app.getCountryName('RS', 'Serbia'), 'Srbija');
    assert.equal(app.getCountryName('invalid', 'Fallback'), 'Fallback');
    assert.match(app.i18n.t('bracket:summaryBracketByes', { entrants: 5, size: 8, count: 3 }), /5.*8.*3/);
    const team = app.normalizeTeamMatchDetails({ Status: 'Pending', WinCondition: 'AggregateScore' });
    assert.equal(team.status, 'Pending');
    assert.equal(team.winCondition, 'AggregateScore');
    await app.setLanguage('en');
    assert.equal(app.getCountryName('RS', 'Serbia'), 'Serbia');
});

test('user-facing static text is routed through the translation resources', () => {
    const { audit } = require('./audit-translations.cjs');
    assert.deepEqual(audit(path.resolve(__dirname, '../src')), []);
});


test('desktop tournament records preserve navigation, private and scheduled states, approvals and zero prizes', () => {
    const html = renderToStaticMarkup(h(MemoryRouter, null, h(app.TournamentTable, { rows: [
        { id: 'private-cup', name: '<Cup>', description: 'Registration opens soon', hubName: 'Organizer', status: 'scheduled', date: '30 Sep 2026, 20:00', region: 'Europe', prizePool: '$0', isPrivate: true, badgeCount: 3 },
        { id: 'other-cup', name: 'Other cup', status: 'live', date: '30 Sep', region: 'Global', prizePool: '$undefined' },
    ] })));
    assert.match(html, /href="\/tournament\/private-cup"/);
    assert.match(html, /&lt;Cup&gt;/);
    assert.match(html, /Registration opens soon/);
    assert.match(html, /Private/);
    assert.match(html, /Opens.*30 Sep/);
    assert.match(html, /\$0/);
    assert.doesNotMatch(html, /undefined|NaN/);
    assert.equal((html.match(/<tr[ >]/g) ?? []).length, 3);
});

test('profile analytics retain the newest ten outcomes in chronological order without padding invented results', () => {
    const html = renderToStaticMarkup(h(app.ProfileStatsPanel, { stats: { totalMatches: 4, wins: 2, draws: 1, losses: 1, tournamentsWon: 0, winRate: 50 }, performance: [{ outcome: 'W' }, { outcome: 'D' }, { outcome: 'L' }] }));
    assert.match(html, /aria-label="1: Loss, 2: Draw, 3: Win"/);
    assert.equal((html.match(/<circle /g) ?? []).length, 3);
    assert.match(html, /50%/);
    const capped = renderToStaticMarkup(h(app.ProfileStatsPanel, { stats: null, performance: Array.from({ length: 12 }, (_, index) => ({ outcome: index === 11 ? 'L' : 'W' })) }));
    assert.equal((capped.match(/<circle /g) ?? []).length, 10);
    assert.doesNotMatch(capped, /aria-label="[^"]*Loss/);
});

test('profile statistics show request states rather than invented zero totals while unavailable', () => {
    const query = { isPending: true, isError: false, fetchStatus: 'fetching', refetch() {} };
    assert.match(renderToStaticMarkup(h(app.ProfileStatsContent, { query })), /Loading stats/);
    const failed = renderToStaticMarkup(h(app.ProfileStatsContent, { query: { ...query, isPending: false, isError: true } }));
    assert.match(failed, /Retry/);
    assert.doesNotMatch(failed, /0%/);
    assert.match(renderToStaticMarkup(h(app.ProfileStatsContent, { query: { ...query, fetchStatus: 'paused' } })), /offline/);
});

test('desktop match history preserves zero scores, tied results and PascalCase identity fields', () => {
    const html = renderToStaticMarkup(h(app.ProfileMatchesTab, {
        query: { isPending: false, fetchStatus: 'idle', isFetchingNextPage: false, hasNextPage: false, fetchNextPage() {} },
        matches: [{ UserScore: 0, OpponentScore: 0, IsWin: false, Username: 'Player', OpponentName: 'Opponent', TournamentName: 'Cup', HubName: 'Club', ScheduledTime: '2026-09-30T12:00:00Z' }],
        fallbackUserName: 'Fallback',
    }));
    assert.match(html, /Player/);
    assert.match(html, /Opponent/);
    assert.match(html, /Cup/);
    assert.match(html, /Club/);
    assert.match(html, /Draw/);
    assert.doesNotMatch(html, /Loss|Fallback|undefined/);
});

test('home overview sorts actual deadlines and schedules without changing cached rows', () => {
    const now = Date.parse('2026-09-30T12:00:00Z');
    const row = (id, scheduledTime, roundDeadline) => ({ id, scheduledTime, roundDeadline });
    const input = [row('later', '2026-09-30T15:00:00Z'), row('unknown', null), row('late-task', null, '2026-10-02T12:00:00Z'), row('early-task', null, '2026-10-01T12:00:00Z'), row('invalid-task', null, 'invalid'), row('earlier', '2026-09-30T14:00:00Z'), { ...row('locked', null), isRoundLocked: true }, row('invalid-time', 'invalid')];
    const snapshot = structuredClone(input);
    const overview = app.homeOverview(input, now);
    assert.deepEqual(overview.attention.map(row => row.id), ['early-task', 'late-task', 'unknown', 'invalid-task']);
    assert.deepEqual(overview.scheduled.map(row => row.id), ['earlier', 'later', 'invalid-time']);
    assert.equal(overview.next.id, 'earlier');
    assert.deepEqual(input, snapshot);
    assert.deepEqual(app.homeOverview([], now), { attention: [], scheduled: [], next: undefined });
    assert.equal(app.homeOverview([{ scheduledTime: '2026-09-30T10:00:00Z' }], now).next, undefined);
});

test('home prioritizes an active participant ready check and ignores expired, future, invalid or completed checks', () => {
    const now = Date.parse('2026-09-30T12:00:00Z');
    const ready = { id: 'ready', scheduledTime: '2026-09-30T11:59:00Z', checkIn: { enabled: true, isHome: false, homeCheckedInOn: '2026-09-30T11:58:00Z', checkInOpensAt: '2026-09-30T11:55:00Z', checkInDeadline: '2026-09-30T12:10:00Z' } };
    const future = { id: 'future', scheduledTime: '2026-09-30T13:00:00Z' };
    assert.equal(app.homeOverview([future, ready], now).next.id, 'ready');
    for (const change of [{ enabled: false }, { isHome: null }, { awayCheckedInOn: '2026-09-30T11:59:00Z' }, { checkInOpensAt: '2026-09-30T12:01:00Z' }, { checkInDeadline: '2026-09-30T12:00:00Z' }, { checkInDeadline: null }, { checkInDeadline: 'invalid' }]) {
        assert.equal(app.homeOverview([future, { ...ready, checkIn: { ...ready.checkIn, ...change } }], now).next.id, 'future', JSON.stringify(change));
    }
});

test('home table keeps match identity, tournament links, BO series, unread messages and readiness visible', async () => {
    await app.setLanguage('en');
    const future = new Date(Date.now() + 600_000).toISOString();
    const html = renderToStaticMarkup(h(MemoryRouter, null, h(app.HomeMatchTable, { matches: [{ id: 'game', opponentName: '<Opponent>', opponentNickname: 'Gamer', tournamentId: 'cup', tournamentName: 'Cup', hubName: 'Club', bestOf: 3, unreadMessages: 7, scheduledTime: future, roundDeadline: future, checkIn: { enabled: true, isHome: false, homeCheckedInOn: future, checkInDeadline: future } }], onOpen() {} })));
    assert.match(html, /<table/);
    assert.match(html, /scope="col"/);
    assert.match(html, /&lt;Opponent&gt;/);
    assert.match(html, /Gamer/);
    assert.match(html, /href="\/tournament\/cup"/);
    assert.match(html, /BO3/);
    assert.match(html, /Unread messages: 7/);
    assert.match(html, /Check in now/);
    assert.doesNotMatch(html, /undefined|NaN/);
    const missing = renderToStaticMarkup(h(MemoryRouter, null, h(app.HomeMatchTable, { matches: [{ opponentName: 'No ID', tournamentName: 'Cup', hubName: 'Club', scheduledTime: null }], pending: true, onOpen() {} })));
    assert.match(missing, /disabled=""/);
    assert.match(missing, /Not set/);
    assert.doesNotMatch(missing, /href="\/tournament\//);
});

test('home activity preserves full escaped messages and links only supplied tournament identities', () => {
    const html = renderToStaticMarkup(h(MemoryRouter, null, h(app.HomeActivityFeed, { activities: [{ hubName: 'Club', message: '<script>Entire actual event</script>', createdOn: '2026-09-30T12:00:00Z', tournamentId: 'cup', tournamentName: 'Cup' }, { hubName: 'Other', message: 'Another event', createdOn: '2026-09-30T11:00:00Z', tournamentName: 'Plain name' }] })));
    assert.match(html, /&lt;script&gt;Entire actual event&lt;\/script&gt;/);
    assert.match(html, /href="\/tournament\/cup"/);
    assert.match(html, /Plain name/);
    assert.equal((html.match(/<a /g) ?? []).length, 1);
    assert.doesNotMatch(html, /undefined|NaN/);
});

test('home distinguishes unknown query data from loaded empty matches and hub activity', () => {
    const render = client => renderToStaticMarkup(h(QueryClientProvider, { client }, h(MemoryRouter, null, h(app.AuthProvider, null, h(app.HomePage)))));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
    const loading = render(client);
    assert.match(loading, /role="status"/);
    assert.match(loading, /—/);
    assert.doesNotMatch(loading, /No matches waiting for availability/);
    client.setQueryData(['home-matches', undefined], []);
    client.setQueryData(['hub-activities'], []);
    const empty = render(client);
    assert.match(empty, /No matches waiting for availability/);
    assert.doesNotMatch(empty, /role="status"/);
    client.clear();
});
