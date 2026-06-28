const {
  entersState,
  getVoiceConnection,
  joinVoiceChannel,
  VoiceConnectionStatus
} = require('@discordjs/voice');

class VoiceKeeper {
  constructor(client, config, logger) {
    this.client = client;
    this.config = config;
    this.logger = logger;
    this.timer = null;
  }

  async connect() {
    if (!this.config.voiceChannelId) return;

    const channel = await this.client.channels.fetch(this.config.voiceChannelId).catch(() => null);
    if (!channel || !channel.isVoiceBased()) {
      await this.logger.log('security', 'Ses kanali bulunamadi', [
        { name: 'Kanal ID', value: this.config.voiceChannelId }
      ], { color: 0xdc2626 });
      return;
    }

    const current = getVoiceConnection(channel.guild.id);
    if (current && current.state.status !== VoiceConnectionStatus.Destroyed) return;

    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: channel.guild.id,
      adapterCreator: channel.guild.voiceAdapterCreator,
      selfDeaf: true,
      selfMute: true
    });

    connection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([
          entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(connection, VoiceConnectionStatus.Connecting, 5_000)
        ]);
      } catch {
        connection.destroy();
        setTimeout(() => this.connect().catch(() => null), 3_000);
      }
    });

    await this.logger.log('general', 'Bot ses kanalina baglandi', [
      { name: 'Kanal', value: `<#${channel.id}> (${channel.id})` }
    ], { color: 0x16a34a });
  }

  start() {
    this.connect().catch((error) => console.error('Ses baglanti hatasi:', error));
    this.timer = setInterval(() => {
      this.connect().catch((error) => console.error('Ses baglanti hatasi:', error));
    }, 60_000);
  }
}

module.exports = { VoiceKeeper };
