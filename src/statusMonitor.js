const { EmbedBuilder } = require('discord.js');
const { clean } = require('./discordLogger');

async function fetchJson(url, timeoutMs = 5000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

function asNumber(value, fallback = 0) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function playerLine(player) {
  const identifiers = Array.isArray(player.identifiers) ? player.identifiers.join(', ') : '-';
  return `${player.id ?? '-'} | ${player.name || '-'} | ping ${player.ping ?? '-'} | ${identifiers}`;
}

class FiveMStatusMonitor {
  constructor(config, store, logger) {
    this.config = config;
    this.store = store;
    this.logger = logger;
    this.latest = null;
    this.timer = null;
  }

  address() {
    return `${this.config.fivem.serverIp}:${this.config.fivem.serverPort}`;
  }

  baseUrl() {
    return `http://${this.address()}`;
  }

  async fetchStatus() {
    const base = this.baseUrl();
    const errors = [];
    let dynamic = null;
    let info = null;
    let players = [];

    try {
      dynamic = await fetchJson(`${base}/dynamic.json`);
    } catch (error) {
      errors.push(`dynamic.json: ${error.message}`);
    }

    try {
      info = await fetchJson(`${base}/info.json`);
    } catch (error) {
      errors.push(`info.json: ${error.message}`);
    }

    try {
      players = await fetchJson(`${base}/players.json`);
      if (!Array.isArray(players)) players = [];
    } catch (error) {
      errors.push(`players.json: ${error.message}`);
    }

    const online = Boolean(dynamic || info || players.length > 0);
    const hostname =
      dynamic?.hostname ||
      info?.vars?.sv_projectName ||
      info?.vars?.sv_hostname ||
      info?.server ||
      'Mytheria';

    const clients = asNumber(dynamic?.clients, players.length);
    const maxClients = asNumber(
      dynamic?.sv_maxclients ?? info?.vars?.sv_maxClients ?? info?.vars?.sv_maxclients,
      0
    );

    return {
      online,
      address: this.address(),
      hostname,
      clients: online ? clients : 0,
      maxClients: maxClients || '?',
      players,
      errors,
      checkedAt: new Date().toLocaleString('tr-TR', { timeZone: this.config.timeZone })
    };
  }

  buildEmbed(status) {
    const onlineText = status.online ? 'ACIK' : 'KAPALI';
    const activeText = `${status.clients}/${status.maxClients}`;
    const players = status.players?.length
      ? status.players.slice(0, 20).map(playerLine).join('\n')
      : 'Aktif oyuncu yok veya oyuncu listesi alinamadi.';

    const embed = new EmbedBuilder()
      .setTitle('Mytheria FiveM Sunucu Durumu')
      .setColor(status.online ? 0x16a34a : 0xdc2626)
      .setTimestamp(new Date())
      .setFooter({ text: 'Mytheria Security Bot' })
      .addFields(
        { name: 'Durum', value: onlineText, inline: true },
        { name: 'Anlik aktif', value: activeText, inline: true },
        { name: 'Adres', value: status.address, inline: true },
        { name: 'Sunucu', value: clean(status.hostname, 250) },
        { name: 'Son kontrol', value: status.checkedAt, inline: true },
        { name: 'Oyuncular', value: clean(players, 1024) }
      );

    if (status.errors?.length) {
      embed.addFields({ name: 'Kontrol notu', value: clean(status.errors.join('\n'), 800) });
    }

    return embed;
  }

  async updateStatusMessage(status) {
    const channel = await this.logger.fetchChannel('status');
    if (!channel) return;

    const payload = { embeds: [this.buildEmbed(status)] };
    const existingId = this.store.getStatusMessageId();

    if (this.config.fivem.statusMessageMode === 'edit' && existingId) {
      const existing = await channel.messages.fetch(existingId).catch(() => null);
      if (existing) {
        await existing.edit(payload).catch(() => null);
        return;
      }
    }

    const message = await channel.send(payload).catch(() => null);
    if (message && this.config.fivem.statusMessageMode === 'edit') {
      this.store.setStatusMessageId(message.id);
    }
  }

  async checkAndUpdate(options = {}) {
    const updateMessage = options.updateMessage !== false;
    const logChange = options.logChange !== false;
    const status = await this.fetchStatus();
    const previous = this.store.getLastServerStatus();

    this.latest = status;

    if (updateMessage) {
      await this.updateStatusMessage(status);
    }

    if (
      logChange &&
      this.config.fivem.statusChangeLogs &&
      previous &&
      previous.online !== status.online
    ) {
      await this.logger.log('status', 'FiveM sunucu durumu degisti', [
        { name: 'Onceki durum', value: previous.online ? 'ACIK' : 'KAPALI', inline: true },
        { name: 'Yeni durum', value: status.online ? 'ACIK' : 'KAPALI', inline: true },
        { name: 'Anlik aktif', value: `${status.clients}/${status.maxClients}`, inline: true },
        { name: 'Adres', value: status.address }
      ], { color: status.online ? 0x16a34a : 0xdc2626 });
    }

    this.store.setLastServerStatus({
      online: status.online,
      clients: status.clients,
      maxClients: status.maxClients,
      checkedAt: status.checkedAt
    });

    return status;
  }

  start() {
    const intervalMs = Math.max(30, this.config.fivem.statusIntervalSeconds) * 1000;
    this.checkAndUpdate({ updateMessage: true, logChange: true }).catch((error) => {
      console.error('FiveM durum kontrol hatasi:', error);
    });

    this.timer = setInterval(() => {
      this.checkAndUpdate({ updateMessage: true, logChange: true }).catch((error) => {
        console.error('FiveM durum kontrol hatasi:', error);
      });
    }, intervalMs);
  }
}

module.exports = { FiveMStatusMonitor };
