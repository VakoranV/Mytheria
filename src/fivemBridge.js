const express = require('express');
const helmet = require('helmet');
const { clean } = require('./discordLogger');

function identifiersToMap(identifiers = []) {
  const result = {};
  for (const identifier of identifiers) {
    if (typeof identifier !== 'string') continue;
    const index = identifier.indexOf(':');
    if (index === -1) continue;
    result[identifier.slice(0, index)] = identifier.slice(index + 1);
  }
  return result;
}

function formatEntity(entity = {}) {
  const identifiers = identifiersToMap(entity.identifiers || []);
  const discord = identifiers.discord ? `<@${identifiers.discord}> (${identifiers.discord})` : '-';

  return [
    `Oyun ID: ${entity.serverId ?? entity.id ?? '-'}`,
    `Ad: ${entity.name || '-'}`,
    `Discord: ${discord}`,
    `Steam hex: ${identifiers.steam || '-'}`,
    `License: ${identifiers.license || '-'}`,
    `FiveM: ${identifiers.fivem || '-'}`,
    `IP: ${identifiers.ip || entity.endpoint || '-'}`
  ].join('\n');
}

class FiveMBridge {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.server = null;
  }

  readToken(req) {
    const auth = req.headers.authorization || '';
    if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
    return req.headers['x-mytheria-token'] || '';
  }

  requireToken(req, res, next) {
    if (!this.config.fivem.bridgeToken) {
      res.status(503).json({ ok: false, error: 'FIVEM_BRIDGE_TOKEN ayarlanmamis' });
      return;
    }

    if (this.readToken(req) !== this.config.fivem.bridgeToken) {
      res.status(401).json({ ok: false, error: 'Yetkisiz token' });
      return;
    }

    next();
  }

  async handleLog(req, res) {
    const body = req.body || {};
    const eventName = body.event || body.type || 'fivem_event';
    const title = body.title || `FiveM log: ${eventName}`;
    const details = body.details || {};

    await this.logger.log('fivem', clean(title, 250), [
      { name: 'Olay', value: clean(eventName, 200), inline: true },
      { name: 'Resource', value: clean(body.resource || details.resource || '-', 200), inline: true },
      { name: 'Kaynak', value: clean(formatEntity(body.source || {}), 1024) },
      { name: 'Hedef', value: clean(formatEntity(body.target || {}), 1024) },
      { name: 'Mesaj', value: clean(body.message || '-', 800) },
      { name: 'Detaylar', value: clean(details, 1000) }
    ], { color: 0x7c3aed });

    res.json({ ok: true });
  }

  start() {
    const app = express();
    app.use(helmet());
    app.use(express.json({ limit: '256kb' }));

    app.get('/health', (_req, res) => {
      res.json({ ok: true, service: 'mytheria-security-bot' });
    });

    app.post('/fivem/log', this.requireToken.bind(this), (req, res) => {
      this.handleLog(req, res).catch((error) => {
        console.error('FiveM log endpoint hatasi:', error);
        res.status(500).json({ ok: false, error: 'Log islenemedi' });
      });
    });

    this.server = app.listen(this.config.fivem.bridgePort, this.config.fivem.bridgeHost, () => {
      console.log(`FiveM log koprusu: http://${this.config.fivem.bridgeHost}:${this.config.fivem.bridgePort}/fivem/log`);
    });
  }
}

module.exports = { FiveMBridge, identifiersToMap, formatEntity };
