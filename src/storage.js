const fs = require('node:fs');
const path = require('node:path');

class JsonStore {
  constructor(filePath, timeZone) {
    this.filePath = filePath;
    this.timeZone = timeZone;
    this.state = {
      daily: {},
      status: {},
      seenAuditEntries: {}
    };
  }

  load() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (!fs.existsSync(this.filePath)) {
      this.save();
      return;
    }

    const raw = fs.readFileSync(this.filePath, 'utf8');
    if (!raw.trim()) return;

    const parsed = JSON.parse(raw);
    this.state = {
      daily: parsed.daily || {},
      status: parsed.status || {},
      seenAuditEntries: parsed.seenAuditEntries || {}
    };
  }

  save() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(this.state, null, 2));
  }

  todayKey() {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: this.timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    const parts = Object.fromEntries(
      formatter.formatToParts(new Date()).map((part) => [part.type, part.value])
    );
    return `${parts.year}-${parts.month}-${parts.day}`;
  }

  ensureDaily(userId) {
    const today = this.todayKey();
    if (!this.state.daily[today]) this.state.daily[today] = {};
    if (!this.state.daily[today][userId]) this.state.daily[today][userId] = {};
    return this.state.daily[today][userId];
  }

  incrementDaily(userId, action, amount = 1) {
    const bucket = this.ensureDaily(userId);
    bucket[action] = (bucket[action] || 0) + amount;
    this.pruneDaily();
    this.save();
    return bucket[action];
  }

  getDaily(userId, action) {
    const today = this.todayKey();
    return this.state.daily[today]?.[userId]?.[action] || 0;
  }

  getDailyUser(userId) {
    const today = this.todayKey();
    return { ...(this.state.daily[today]?.[userId] || {}) };
  }

  pruneDaily() {
    const keys = Object.keys(this.state.daily).sort();
    while (keys.length > 10) {
      const oldKey = keys.shift();
      delete this.state.daily[oldKey];
    }
  }

  rememberAuditEntry(entryId) {
    if (!entryId) return false;
    if (this.state.seenAuditEntries[entryId]) return true;
    this.state.seenAuditEntries[entryId] = Date.now();
    this.pruneAuditEntries();
    this.save();
    return false;
  }

  pruneAuditEntries() {
    const entries = Object.entries(this.state.seenAuditEntries);
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    for (const [id, timestamp] of entries) {
      if (timestamp < cutoff) delete this.state.seenAuditEntries[id];
    }
  }

  getStatusMessageId() {
    return this.state.status.messageId || null;
  }

  setStatusMessageId(messageId) {
    this.state.status.messageId = messageId;
    this.save();
  }

  getLastServerStatus() {
    return this.state.status.lastServerStatus || null;
  }

  setLastServerStatus(status) {
    this.state.status.lastServerStatus = status;
    this.save();
  }
}

module.exports = { JsonStore };
