require('dotenv').config();

const { Client, GatewayIntentBits, Partials, ActivityType } = require('discord.js');
const { CommandHandler } = require('./commands');
const { loadConfig } = require('./config');
const { DiscordLogger } = require('./discordLogger');
const { FiveMBridge } = require('./fivemBridge');
const { FiveMStatusMonitor } = require('./statusMonitor');
const { JsonStore } = require('./storage');
const { SecurityService } = require('./security');
const { VoiceKeeper } = require('./voice');

const config = loadConfig();

if (!config.token) {
  console.error('DISCORD_TOKEN eksik. .env dosyasini doldur.');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildVoiceStates
  ],
  partials: [Partials.Channel, Partials.GuildMember, Partials.User]
});

const store = new JsonStore(config.dataFile, config.timeZone);
store.load();

const logger = new DiscordLogger(client, config);
const security = new SecurityService(client, config, store, logger);
const statusMonitor = new FiveMStatusMonitor(config, store, logger);
const commands = new CommandHandler(client, config, store, logger, security, statusMonitor);
const voiceKeeper = new VoiceKeeper(client, config, logger);
const fivemBridge = new FiveMBridge(config, logger);

security.init();
commands.init();

client.once('ready', async () => {
  console.log(`${client.user.tag} aktif.`);
  client.user.setPresence({
    activities: [{ name: 'Mytheria koruma', type: ActivityType.Watching }],
    status: 'online'
  });

  await commands.register().catch((error) => {
    console.error('Komut kayit hatasi:', error);
  });

  await logger.log('general', 'Mytheria Security Bot aktif', [
    { name: 'Sunucu', value: config.guildId },
    { name: 'Owner', value: `<@${config.ownerId}> (${config.ownerId})` },
    { name: 'FiveM IP', value: `${config.fivem.serverIp}:${config.fivem.serverPort}` }
  ], { color: 0x16a34a });

  voiceKeeper.start();
  statusMonitor.start();
});

process.on('unhandledRejection', (error) => {
  console.error('Unhandled rejection:', error);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
});

fivemBridge.start();
client.login(config.token);
