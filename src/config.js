const path = require('node:path');

const DEFAULTS = {
  guildId: '843472317036363836',
  ownerId: '905510931709165639',
  voiceChannelId: '1519077129583722568',
  joinRoleId: '1519090080034193520',
  registrationNotifyChannelId: '1519077140635844682',
  registrationStaffRoleId: '1519076692428329052',
  botCommandRoleIds: ['1519076695217279178', '1519076692428329052'],
  roleManagerRoleId: '1519076695217279178',
  assignableRoleIds: [
    '1519076680558448784',
    '1519076678200983614',
    '1519076676581982230',
    '1519076675827007598',
    '1519076674694676512'
  ],
  logChannelId: '1520869473353994372',
  fivemServerIp: '46.203.182.78',
  fivemServerPort: 30120
};

function env(name, fallback = '') {
  const value = process.env[name];
  if (value === undefined || value === null || String(value).trim() === '') return fallback;
  return String(value).trim();
}

function envInt(name, fallback) {
  const raw = env(name, '');
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function envBool(name, fallback) {
  const raw = env(name, '');
  if (!raw) return fallback;
  return ['1', 'true', 'yes', 'evet', 'on'].includes(raw.toLowerCase());
}

function envList(name, fallback = []) {
  const raw = env(name, '');
  if (!raw) return fallback;
  return raw.split(',').map((item) => item.trim()).filter(Boolean);
}

function loadConfig() {
  const logChannelId = env('LOG_CHANNEL_ID', DEFAULTS.logChannelId);

  return {
    token: env('DISCORD_TOKEN'),
    clientId: env('CLIENT_ID'),
    guildId: env('GUILD_ID', DEFAULTS.guildId),
    ownerId: env('OWNER_ID', DEFAULTS.ownerId),
    timeZone: env('TIME_ZONE', 'Europe/Istanbul'),
    dataFile: env('DATA_FILE', path.join(process.cwd(), 'data', 'state.json')),
    commandRegister: envBool('DISCORD_COMMAND_REGISTER', true),

    voiceChannelId: env('VOICE_CHANNEL_ID', DEFAULTS.voiceChannelId),
    joinRoleId: env('JOIN_ROLE_ID', DEFAULTS.joinRoleId),
    registrationNotifyChannelId: env(
      'REGISTRATION_NOTIFY_CHANNEL_ID',
      DEFAULTS.registrationNotifyChannelId
    ),
    registrationStaffRoleId: env('REGISTRATION_STAFF_ROLE_ID', DEFAULTS.registrationStaffRoleId),

    botCommandRoleIds: envList('BOT_COMMAND_ROLE_IDS', DEFAULTS.botCommandRoleIds),
    roleManagerRoleId: env('ROLE_MANAGER_ROLE_ID', DEFAULTS.roleManagerRoleId),
    assignableRoleIds: envList('ASSIGNABLE_ROLE_IDS', DEFAULTS.assignableRoleIds),

    inviteAllowUserId: env('INVITE_ALLOW_USER_ID', env('OWNER_ID', DEFAULTS.ownerId)),
    inviteTimeoutMinutes: envInt('INVITE_VIOLATION_TIMEOUT_MINUTES', 60),
    inviteDeleteEnabled: envBool('INVITE_DELETE_ENABLED', true),

    maxDailyKicks: envInt('MAX_DAILY_KICKS', 8),
    maxDailyBans: envInt('MAX_DAILY_BANS', 4),
    manualModerationStrict: envBool('MANUAL_MODERATION_STRICT', true),
    antiNukeEnabled: envBool('ANTI_NUKE_ENABLED', true),
    dailyDangerousActionLimit: envInt('ANTI_NUKE_DAILY_DANGEROUS_LIMIT', 3),
    protectionAction: env('PROTECTION_ACTION', 'strip_roles'),
    quarantineRoleId: env('QUARANTINE_ROLE_ID'),

    channels: {
      general: logChannelId,
      security: env('SECURITY_LOG_CHANNEL_ID', logChannelId),
      moderation: env('MODERATION_LOG_CHANNEL_ID', logChannelId),
      joinLeave: env('JOIN_LEAVE_LOG_CHANNEL_ID', logChannelId),
      command: env('COMMAND_LOG_CHANNEL_ID', logChannelId),
      fivem: env('FIVEM_LOG_CHANNEL_ID', logChannelId),
      status: env('SERVER_STATUS_CHANNEL_ID', logChannelId)
    },

    fivem: {
      serverIp: env('FIVEM_SERVER_IP', DEFAULTS.fivemServerIp),
      serverPort: envInt('FIVEM_SERVER_PORT', DEFAULTS.fivemServerPort),
      statusIntervalSeconds: envInt('FIVEM_STATUS_INTERVAL_SECONDS', 60),
      statusMessageMode: env('STATUS_MESSAGE_MODE', 'edit'),
      statusChangeLogs: envBool('STATUS_CHANGE_LOGS', true),
      bridgeHost: env('FIVEM_BRIDGE_HOST', '0.0.0.0'),
      bridgePort: envInt('FIVEM_BRIDGE_PORT', 3031),
      bridgeToken: env('FIVEM_BRIDGE_TOKEN')
    }
  };
}

module.exports = {
  DEFAULTS,
  loadConfig,
  env,
  envInt,
  envBool,
  envList
};
