import i18n from '../i18n';

/**
 * Team tournament labels. Mobile dropped its TEAM_LABELS table when it went bilingual and reads
 * `team:` keys straight from i18n; the web keeps the constant names its screens already use, but
 * every one now resolves through i18n at the moment it is read — so the copy is the mobile copy,
 * in whichever language is active.
 *
 * Getters, not a frozen object: a value captured at import time would stay in the language the app
 * booted in.
 */
const KEYS = {
    // Mode Toggle
    MODE_SOLO: 'modeSolo',
    MODE_TEAM: 'modeTeam',
    MODE_LABEL: 'modeLabel',

    // Team Size
    TEAM_SIZE_LABEL: 'teamSizeLabel',
    TEAM_SIZE_PLACEHOLDER: 'teamSizePlaceholder',

    // Registration Modal
    REGISTRATION_MODAL_TITLE: 'registrationModalTitle',
    TAB_CREATE_TEAM: 'tabCreateTeam',
    TAB_JOIN_TEAM: 'tabJoinTeam',
    TEAM_NAME_LABEL: 'teamNameLabel',
    TEAM_NAME_PLACEHOLDER: 'teamNamePlaceholder',
    CREATE_TEAM_BUTTON: 'createTeamButton',
    JOIN_TEAM_BUTTON: 'joinTeamButton',
    NO_TEAMS_AVAILABLE: 'noTeamsAvailable',
    TEAM_FULL: 'teamFull',

    // Team Dashboard
    TEAM_DASHBOARD_TITLE: 'dashboardTitle',
    MEMBERS_LABEL: 'membersLabel',
    CAPTAIN_BADGE: 'captainBadge',
    LEAVE_TEAM_BUTTON: 'leaveTeamButton',
    REGISTER_TEAM_BUTTON: 'registerTeamButton',
    DELETE_TEAM_BUTTON: 'deleteTeamButton',
    KICK_MEMBER_BUTTON: 'kickMemberButton',
    EDIT_TEAM_NAME: 'editTeamName',
    MY_TEAM_BUTTON: 'myTeamButton',

    // Confirmation Modals
    CONFIRM_LEAVE_TITLE: 'confirmLeaveTitle',
    CONFIRM_LEAVE_MESSAGE: 'confirmLeaveMessage',
    CONFIRM_KICK_TITLE: 'confirmKickTitle',
    CONFIRM_KICK_MESSAGE: 'confirmKickMessage',
    CONFIRM_DELETE_TITLE: 'confirmDeleteTitle',
    CONFIRM_DELETE_MESSAGE: 'confirmDeleteMessage',
    CONFIRM_BUTTON: 'common:confirm',
    CANCEL_BUTTON: 'common:cancel',
    BACK_BUTTON: 'common:back',

    // Team Match Detail Modal
    MATCH_DETAIL_TITLE: 'matchDetailTitle',
    AGGREGATE_SCORE_LABEL: 'aggregateScoreLabel',
    SUB_MATCHES_LABEL: 'subMatchesLabel',
    TIE_BREAK_LABEL: 'tieBreakLabel',
    TIE_BREAK_BANNER: 'tieBreakBanner',
    TIE_BREAK_IN_PROGRESS: 'tieBreakInProgress',
    SELECT_REPRESENTATIVE: 'selectRepresentative',
    // Manager (hub owner / admin) variant — they nominate for both teams, not "their" team.
    SELECT_REPRESENTATIVES: 'selectRepresentatives',
    MANAGER_PICK_HINT: 'managerPickHint',
    CONFIRM_REPRESENTATIVE: 'confirmRepresentative',
    WILL_PLAY_TIE_BREAK_FOR: 'willPlayTieBreakFor',
    TIE_BREAK_LOCK_WARNING: 'tieBreakLockWarning',
    WAITING_FOR_OPPONENT: 'waitingForOpponent',
    WAITING_LABEL: 'waitingLabel',
    SUBMIT_SCORE: 'submitScore',
    HOME_REPRESENTATIVE: 'homeRepresentative',
    AWAY_REPRESENTATIVE: 'awayRepresentative',
    TEAM_WINS: 'teamWins',
    AWAITING_RESULTS: 'awaitingResults',

    // Tournament Details
    REGISTER_CREATE_JOIN: 'registerCreateJoin',
    TEAMS_SECTION_TITLE: 'teamsSectionTitle',
    NO_TEAMS_REGISTERED: 'noTeamsRegistered',

    // Errors
    ERROR_CREATE_TEAM: 'errors.createTeam',
    ERROR_JOIN_TEAM: 'errors.joinTeam',
    ERROR_RENAME_TEAM: 'errors.renameTeam',
    ERROR_DELETE_TEAM: 'errors.deleteTeam',
    ERROR_KICK_MEMBER: 'errors.kickMember',
    ERROR_LEAVE_TEAM: 'errors.leaveTeam',
    ERROR_FETCH_TEAMS: 'errors.fetchTeams',
    ERROR_SUBMIT_SCORE: 'errors.submitScore',
    ERROR_SUBMIT_REPRESENTATIVE: 'errors.submitRepresentative',
    ERROR_REGISTER_TEAM: 'errors.registerTeam',
} as const;

type TeamLabelKey = keyof typeof KEYS;

export const TEAM_LABELS = Object.defineProperties(
    {} as Record<TeamLabelKey, string>,
    Object.fromEntries(
        (Object.keys(KEYS) as TeamLabelKey[]).map(name => {
            const key = KEYS[name];
            const qualified = key.includes(':') ? key : `team:${key}`;
            return [name, { get: () => i18n.t(qualified), enumerable: true }];
        }),
    ),
) as Readonly<Record<TeamLabelKey, string>>;
