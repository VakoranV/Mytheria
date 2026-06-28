require('dotenv').config();

const { loadConfig } = require('../src/config');

const config = loadConfig();
const errors = [];
const warnings = [];

function requireValue(name, value) {
  if (!value) errors.push(`${name} eksik`);
}

function requireSnowflake(name, value) {
  if (!/^\d{16,22}$/.test(String(value || ''))) errors.push(`${name} gecersiz: ${value || 'bos'}`);
}

requireValue('DISCORD_TOKEN', config.token);
requireValue('CLIENT_ID', config.clientId);
requireValue('FIVEM_BRIDGE_TOKEN', config.fivem.bridgeToken);

requireSnowflake('GUILD_ID', config.guildId);
requireSnowflake('OWNER_ID', config.ownerId);
requireSnowflake('VOICE_CHANNEL_ID', config.voiceChannelId);
requireSnowflake('JOIN_ROLE_ID', config.joinRoleId);
requireSnowflake('REGISTRATION_NOTIFY_CHANNEL_ID', config.registrationNotifyChannelId);
requireSnowflake('REGISTRATION_STAFF_ROLE_ID', config.registrationStaffRoleId);

for (const roleId of config.botCommandRoleIds) requireSnowflake('BOT_COMMAND_ROLE_IDS', roleId);
for (const roleId of config.assignableRoleIds) requireSnowflake('ASSIGNABLE_ROLE_IDS', roleId);
for (const [name, channelId] of Object.entries(config.channels)) requireSnowflake(`${name} log channel`, channelId);

if (config.fivem.bridgeToken && config.fivem.bridgeToken.length < 32) {
  warnings.push('FIVEM_BRIDGE_TOKEN en az 32 karakter rastgele olursa daha guvenli olur');
}

if (Number.parseInt(process.versions.node.split('.')[0], 10) < 20) {
  errors.push(`Node.js 20+ gerekli, mevcut: ${process.version}`);
}

console.log('Mytheria doctor');
console.log(`Node: ${process.version}`);
console.log(`Guild: ${config.guildId}`);
console.log(`FiveM: ${config.fivem.serverIp}:${config.fivem.serverPort}`);
console.log(`Bridge: ${config.fivem.bridgeHost}:${config.fivem.bridgePort}`);

if (warnings.length) {
  console.log('\nUyarilar:');
  for (const warning of warnings) console.log(`- ${warning}`);
}

if (errors.length) {
  console.log('\nHatalar:');
  for (const error of errors) console.log(`- ${error}`);
  process.exit(1);
}

console.log('\nDoctor OK.');
