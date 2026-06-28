const { AuditLogEvent, Events, PermissionFlagsBits } = require('discord.js');
const { clean, formatUser, formatChannel } = require('./discordLogger');
const { isOwner } = require('./permissions');

const INVITE_PATTERN =
  /(discord\.gg\/|discord(?:app)?\.com\/invite\/|discord\.com\/servers\/)[a-z0-9-]+/i;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function roleList(roles) {
  if (!roles || roles.length === 0) return '-';
  return roles.map((roleId) => `<@&${roleId}> (${roleId})`).join('\n');
}

class SecurityService {
  constructor(client, config, store, logger) {
    this.client = client;
    this.config = config;
    this.store = store;
    this.logger = logger;
  }

  init() {
    this.client.on(Events.MessageCreate, (message) => this.handleMessage(message));
    this.client.on(Events.GuildMemberAdd, (member) => this.handleMemberAdd(member));
    this.client.on(Events.GuildMemberRemove, (member) => this.handleMemberRemove(member));
    this.client.on(Events.GuildBanAdd, (ban) => this.handleBanAdd(ban));

    this.client.on(Events.ChannelCreate, (channel) =>
      this.handleDangerousAudit(channel.guild, AuditLogEvent.ChannelCreate, channel.id, 'Kanal olusturuldu', [
        { name: 'Kanal', value: formatChannel(channel.id) }
      ])
    );
    this.client.on(Events.ChannelDelete, (channel) =>
      this.handleDangerousAudit(channel.guild, AuditLogEvent.ChannelDelete, channel.id, 'Kanal silindi', [
        { name: 'Kanal', value: `${channel.name || '-'} (${channel.id})` }
      ], true)
    );
    this.client.on(Events.ChannelUpdate, (oldChannel, newChannel) =>
      this.handleDangerousAudit(newChannel.guild, AuditLogEvent.ChannelUpdate, newChannel.id, 'Kanal duzenlendi', [
        { name: 'Kanal', value: formatChannel(newChannel.id) },
        { name: 'Eski ad', value: oldChannel.name || '-' },
        { name: 'Yeni ad', value: newChannel.name || '-' }
      ])
    );

    this.client.on(Events.GuildRoleCreate, (role) =>
      this.handleDangerousAudit(role.guild, AuditLogEvent.RoleCreate, role.id, 'Rol olusturuldu', [
        { name: 'Rol', value: `<@&${role.id}> (${role.id})` }
      ])
    );
    this.client.on(Events.GuildRoleDelete, (role) =>
      this.handleDangerousAudit(role.guild, AuditLogEvent.RoleDelete, role.id, 'Rol silindi', [
        { name: 'Rol', value: `${role.name} (${role.id})` }
      ], true)
    );
    this.client.on(Events.GuildRoleUpdate, (oldRole, newRole) =>
      this.handleDangerousAudit(newRole.guild, AuditLogEvent.RoleUpdate, newRole.id, 'Rol duzenlendi', [
        { name: 'Rol', value: `<@&${newRole.id}> (${newRole.id})` },
        { name: 'Eski ad', value: oldRole.name },
        { name: 'Yeni ad', value: newRole.name }
      ])
    );

    this.client.on(Events.GuildMemberUpdate, (oldMember, newMember) =>
      this.handleMemberRoleUpdate(oldMember, newMember)
    );
  }

  checkModerationQuota(userId, action) {
    if (isOwner(this.config, userId)) return { allowed: true, used: 0, limit: 'sinirsiz' };
    const limit = action === 'ban' ? this.config.maxDailyBans : this.config.maxDailyKicks;
    const used = this.store.getDaily(userId, action);
    return { allowed: used < limit, used, limit };
  }

  recordModeration(userId, action) {
    if (isOwner(this.config, userId)) return 0;
    return this.store.incrementDaily(userId, action, 1);
  }

  async handleMessage(message) {
    if (!message.guild || message.author.bot) return;
    if (message.author.id === this.config.inviteAllowUserId || isOwner(this.config, message.author.id)) return;
    if (!INVITE_PATTERN.test(message.content || '')) return;

    const count = this.store.incrementDaily(message.author.id, 'invite_violation', 1);

    if (this.config.inviteDeleteEnabled) {
      await message.delete().catch(() => null);
    }

    const timeoutMs = this.config.inviteTimeoutMinutes * 60 * 1000;
    if (timeoutMs > 0 && message.member?.moderatable) {
      await message.member.timeout(timeoutMs, 'Mytheria reklam/davet linki korumasi').catch(() => null);
    }

    await this.logger.log('security', 'Discord davet linki engellendi', [
      { name: 'Kullanici', value: formatUser(message.author.id) },
      { name: 'Kanal', value: formatChannel(message.channel.id) },
      { name: 'Gunluk ihlal', value: String(count), inline: true },
      { name: 'Mesaj', value: clean(message.content, 700) }
    ], { color: 0xd97706 });
  }

  async handleMemberAdd(member) {
    if (member.guild.id !== this.config.guildId) return;

    let roleResult = 'Rol verilemedi';
    if (this.config.joinRoleId) {
      await member.roles.add(this.config.joinRoleId, 'Mytheria otomatik giris rolu')
        .then(() => {
          roleResult = `<@&${this.config.joinRoleId}> verildi`;
        })
        .catch((error) => {
          roleResult = `Rol verilemedi: ${error.message}`;
        });
    }

    if (this.config.registrationNotifyChannelId && this.config.registrationStaffRoleId) {
      const channel = await this.client.channels.fetch(this.config.registrationNotifyChannelId).catch(() => null);
      if (channel?.isTextBased()) {
        await channel.send({
          content:
            `<@&${this.config.registrationStaffRoleId}> kayıt beklemede: <@${member.id}> ` +
            `(${member.user.tag}, ${member.id})`,
          allowedMentions: { roles: [this.config.registrationStaffRoleId], users: [member.id] }
        }).catch(() => null);
      }
    }

    await this.logger.log('joinLeave', 'Sunucuya giris', [
      { name: 'Kullanici', value: `${member.user.tag}\n${formatUser(member.id)}` },
      { name: 'Otomatik rol', value: roleResult }
    ], { color: 0x16a34a });
  }

  async handleMemberRemove(member) {
    if (member.guild.id !== this.config.guildId) return;
    await delay(1500);

    const audit = await this.findRecentAudit(member.guild, AuditLogEvent.MemberKick, member.id);
    if (!audit) {
      await this.logger.log('joinLeave', 'Sunucudan cikis', [
        { name: 'Kullanici', value: `${member.user?.tag || '-'}\n${formatUser(member.id)}` }
      ], { color: 0x64748b });
      return;
    }

    await this.handleManualModeration(member.guild, audit, 'kick', member.id, member.user?.tag);
  }

  async handleBanAdd(ban) {
    if (ban.guild.id !== this.config.guildId) return;
    await delay(1500);

    const audit = await this.findRecentAudit(ban.guild, AuditLogEvent.MemberBanAdd, ban.user.id);
    if (!audit) {
      await this.logger.log('moderation', 'Ban algilandi', [
        { name: 'Kullanici', value: `${ban.user.tag}\n${formatUser(ban.user.id)}` },
        { name: 'Durum', value: 'Audit log eslesmesi bulunamadi' }
      ], { color: 0xdc2626 });
      return;
    }

    await this.handleManualModeration(ban.guild, audit, 'ban', ban.user.id, ban.user.tag);
  }

  async handleManualModeration(guild, audit, action, targetId, targetTag) {
    const executorId = audit.executorId || audit.executor?.id;
    if (!executorId || executorId === this.client.user.id) return;

    const used = this.recordModeration(executorId, action);
    const limit = action === 'ban' ? this.config.maxDailyBans : this.config.maxDailyKicks;
    const overLimit = !isOwner(this.config, executorId) && used > limit;

    await this.logger.log('moderation', `Manuel ${action} islemi algilandi`, [
      { name: 'Yetkili', value: formatUser(executorId) },
      { name: 'Hedef', value: `${targetTag || '-'}\n${formatUser(targetId)}` },
      { name: 'Gunluk kullanim', value: isOwner(this.config, executorId) ? 'Owner muaf' : `${used}/${limit}`, inline: true },
      { name: 'Sebep', value: audit.reason || '-' },
      { name: 'Strict mod', value: this.config.manualModerationStrict ? 'Acik' : 'Kapali', inline: true }
    ], { color: 0xdc2626 });

    if (!isOwner(this.config, executorId) && (this.config.manualModerationStrict || overLimit)) {
      await this.quarantineExecutor(guild, executorId, `Manuel ${action} islemi / limit ihlali`);
    }
  }

  async handleMemberRoleUpdate(oldMember, newMember) {
    if (newMember.guild.id !== this.config.guildId) return;

    const oldRoles = new Set(oldMember.roles.cache.keys());
    const newRoles = new Set(newMember.roles.cache.keys());
    const added = [...newRoles].filter((roleId) => !oldRoles.has(roleId) && roleId !== newMember.guild.id);
    const removed = [...oldRoles].filter((roleId) => !newRoles.has(roleId) && roleId !== newMember.guild.id);
    if (added.length === 0 && removed.length === 0) return;

    await delay(1000);
    const audit = await this.findRecentAudit(newMember.guild, AuditLogEvent.MemberRoleUpdate, newMember.id);
    if (!audit) return;

    const executorId = audit.executorId || audit.executor?.id;
    if (!executorId || executorId === this.client.user.id) return;

    await this.logger.log('security', 'Uye rolu degisti', [
      { name: 'Yetkili', value: formatUser(executorId) },
      { name: 'Uye', value: `${newMember.user.tag}\n${formatUser(newMember.id)}` },
      { name: 'Eklenen roller', value: roleList(added) },
      { name: 'Alinan roller', value: roleList(removed) }
    ], { color: 0x7c3aed });

    if (newMember.id === this.config.ownerId && !isOwner(this.config, executorId)) {
      await this.quarantineExecutor(newMember.guild, executorId, 'Owner rolleriyle oynama girisimi');
    }
  }

  async handleDangerousAudit(guild, auditType, targetId, title, fields = [], immediate = false) {
    if (!guild || guild.id !== this.config.guildId || !this.config.antiNukeEnabled) return;
    await delay(1200);

    const audit = await this.findRecentAudit(guild, auditType, targetId);
    if (!audit) return;

    const executorId = audit.executorId || audit.executor?.id;
    if (!executorId || executorId === this.client.user.id) return;

    const count = isOwner(this.config, executorId)
      ? 0
      : this.store.incrementDaily(executorId, 'dangerous_action', 1);
    const shouldQuarantine =
      !isOwner(this.config, executorId) &&
      (immediate || count > this.config.dailyDangerousActionLimit);

    await this.logger.log('security', title, [
      { name: 'Yetkili', value: formatUser(executorId) },
      ...fields,
      { name: 'Gunluk tehlikeli islem', value: isOwner(this.config, executorId) ? 'Owner muaf' : `${count}/${this.config.dailyDangerousActionLimit}`, inline: true },
      { name: 'Audit sebep', value: audit.reason || '-' }
    ], { color: immediate ? 0xdc2626 : 0xf59e0b });

    if (shouldQuarantine) {
      await this.quarantineExecutor(guild, executorId, `${title} / anti-nuke`);
    }
  }

  async findRecentAudit(guild, auditType, targetId) {
    const logs = await guild.fetchAuditLogs({ type: auditType, limit: 6 }).catch(() => null);
    if (!logs) return null;

    for (const entry of logs.entries.values()) {
      if (Date.now() - entry.createdTimestamp > 15_000) continue;
      if (targetId && entry.target?.id !== targetId) continue;
      if (this.store.rememberAuditEntry(entry.id)) return null;
      return entry;
    }

    return null;
  }

  async quarantineExecutor(guild, executorId, reason) {
    if (!executorId || isOwner(this.config, executorId) || executorId === this.client.user.id) return;

    const member = await guild.members.fetch(executorId).catch(() => null);
    if (!member) return;

    const me = guild.members.me || await guild.members.fetchMe().catch(() => null);
    if (!me || !me.permissions.has(PermissionFlagsBits.ManageRoles)) {
      await this.logger.log('security', 'Karantina uygulanamadi', [
        { name: 'Yetkili', value: formatUser(executorId) },
        { name: 'Sebep', value: 'Botta Rolleri Yonet izni yok' },
        { name: 'Tetikleyen olay', value: reason }
      ], { color: 0xdc2626 });
      return;
    }

    const removable = member.roles.cache.filter((role) =>
      role.id !== guild.id &&
      !role.managed &&
      me.roles.highest.comparePositionTo(role) > 0
    );

    const removedRoleIds = [...removable.keys()];
    if (this.config.protectionAction === 'strip_roles' && removedRoleIds.length > 0) {
      await member.roles.remove(removedRoleIds, `Mytheria koruma: ${reason}`).catch(() => null);
    }

    if (this.config.quarantineRoleId) {
      const quarantineRole = guild.roles.cache.get(this.config.quarantineRoleId);
      if (quarantineRole && me.roles.highest.comparePositionTo(quarantineRole) > 0) {
        await member.roles.add(quarantineRole, `Mytheria koruma: ${reason}`).catch(() => null);
      }
    }

    await this.logger.log('security', 'Yetkili karantinaya alindi', [
      { name: 'Yetkili', value: formatUser(executorId) },
      { name: 'Sebep', value: reason },
      { name: 'Alinan roller', value: roleList(removedRoleIds) },
      { name: 'Karantina rolu', value: this.config.quarantineRoleId ? `<@&${this.config.quarantineRoleId}>` : 'Tanimli degil' }
    ], { color: 0xb91c1c });
  }
}

module.exports = { SecurityService, INVITE_PATTERN };
