const {
  ChannelType,
  PermissionFlagsBits,
  SlashCommandBuilder
} = require('discord.js');
const { clean, formatUser, formatChannel } = require('./discordLogger');
const { canManageAssignableRole, canUseBot, isOwner } = require('./permissions');

function optionSummary(interaction) {
  if (!interaction.options?.data?.length) return '-';
  return interaction.options.data.map((option) => {
    const value = option.user?.id || option.role?.id || option.channel?.id || option.value;
    return `${option.name}: ${value}`;
  }).join('\n');
}

function statusText(status) {
  if (!status) return 'Henuz durum olculmedi.';
  const online = status.online ? 'ACIK' : 'KAPALI';
  const active = `${status.clients ?? 0}/${status.maxClients ?? '?'}`;
  const players = status.players?.length
    ? status.players.slice(0, 15).map((player) => {
      const identifiers = Array.isArray(player.identifiers) ? player.identifiers.join(', ') : '-';
      return `${player.id ?? '-'} | ${player.name || '-'} | ${identifiers}`;
    }).join('\n')
    : 'Aktif oyuncu yok veya players.json bos.';

  return [
    `Durum: ${online}`,
    `Sunucu: ${status.hostname || '-'}`,
    `IP: ${status.address}`,
    `Anlik aktif: ${active}`,
    `Son kontrol: ${status.checkedAt}`,
    '',
    players
  ].join('\n');
}

class CommandHandler {
  constructor(client, config, store, logger, security, statusMonitor) {
    this.client = client;
    this.config = config;
    this.store = store;
    this.logger = logger;
    this.security = security;
    this.statusMonitor = statusMonitor;
  }

  init() {
    this.client.on('interactionCreate', (interaction) => this.handleInteraction(interaction));
  }

  commands() {
    return [
      new SlashCommandBuilder()
        .setName('yardim')
        .setDescription('Mytheria bot komutlarini gosterir'),
      new SlashCommandBuilder()
        .setName('rol-ver')
        .setDescription('Izinli rollerden birini uyeye verir')
        .addUserOption((option) =>
          option.setName('uye').setDescription('Rol verilecek uye').setRequired(true)
        )
        .addRoleOption((option) =>
          option.setName('rol').setDescription('Verilecek rol').setRequired(true)
        ),
      new SlashCommandBuilder()
        .setName('rol-al')
        .setDescription('Izinli rollerden birini uyeden alir')
        .addUserOption((option) =>
          option.setName('uye').setDescription('Rolu alinacak uye').setRequired(true)
        )
        .addRoleOption((option) =>
          option.setName('rol').setDescription('Alinacak rol').setRequired(true)
        ),
      new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Bot uzerinden uyeyi sunucudan atar')
        .addUserOption((option) =>
          option.setName('uye').setDescription('Kicklenecek uye').setRequired(true)
        )
        .addStringOption((option) =>
          option.setName('sebep').setDescription('Islem sebebi').setMaxLength(400)
        ),
      new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Bot uzerinden uyeyi banlar')
        .addUserOption((option) =>
          option.setName('uye').setDescription('Banlanacak uye').setRequired(true)
        )
        .addStringOption((option) =>
          option.setName('sebep').setDescription('Islem sebebi').setMaxLength(400)
        )
        .addIntegerOption((option) =>
          option
            .setName('mesaj-gun')
            .setDescription('Kac gunluk mesaj silinsin')
            .setMinValue(0)
            .setMaxValue(7)
        ),
      new SlashCommandBuilder()
        .setName('limitler')
        .setDescription('Gunluk kick/ban limitlerini gosterir')
        .addUserOption((option) =>
          option.setName('uye').setDescription('Kontrol edilecek yetkili')
        ),
      new SlashCommandBuilder()
        .setName('sunucu-durum')
        .setDescription('FiveM sunucu durumunu ve anlik aktifi gosterir'),
      new SlashCommandBuilder()
        .setName('kilitle')
        .setDescription('Kanalin mesaj yazma iznini kapatir')
        .addChannelOption((option) =>
          option
            .setName('kanal')
            .setDescription('Kilitlenecek kanal')
            .addChannelTypes(ChannelType.GuildText)
        )
        .addStringOption((option) =>
          option.setName('sebep').setDescription('Kilit sebebi').setMaxLength(400)
        ),
      new SlashCommandBuilder()
        .setName('kilit-ac')
        .setDescription('Kanal kilidini acar')
        .addChannelOption((option) =>
          option
            .setName('kanal')
            .setDescription('Kilidi acilacak kanal')
            .addChannelTypes(ChannelType.GuildText)
        )
        .addStringOption((option) =>
          option.setName('sebep').setDescription('Acma sebebi').setMaxLength(400)
        ),
      new SlashCommandBuilder()
        .setName('log-test')
        .setDescription('Log kanalina test mesaji gonderir')
    ].map((command) => command.setDMPermission(false));
  }

  async register() {
    if (!this.config.commandRegister) return;
    const guild = await this.client.guilds.fetch(this.config.guildId);
    await guild.commands.set(this.commands().map((command) => command.toJSON()));
    console.log('Slash komutlari guncellendi.');
  }

  async handleInteraction(interaction) {
    if (!interaction.isChatInputCommand() || interaction.guildId !== this.config.guildId) return;

    const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
    if (!canUseBot(this.config, member)) {
      await interaction.reply({ content: 'Bu botu kullanma yetkin yok.', ephemeral: true });
      return;
    }

    await this.logger.log('command', 'Bot komutu kullanildi', [
      { name: 'Yetkili', value: formatUser(interaction.user.id) },
      { name: 'Komut', value: `/${interaction.commandName}`, inline: true },
      { name: 'Kanal', value: formatChannel(interaction.channelId), inline: true },
      { name: 'Secenekler', value: clean(optionSummary(interaction), 1000) }
    ], { color: 0x2563eb });

    try {
      switch (interaction.commandName) {
        case 'yardim':
          await this.handleHelp(interaction);
          break;
        case 'rol-ver':
          await this.handleRole(interaction, 'add');
          break;
        case 'rol-al':
          await this.handleRole(interaction, 'remove');
          break;
        case 'kick':
          await this.handleKick(interaction);
          break;
        case 'ban':
          await this.handleBan(interaction);
          break;
        case 'limitler':
          await this.handleLimits(interaction);
          break;
        case 'sunucu-durum':
          await this.handleServerStatus(interaction);
          break;
        case 'kilitle':
          await this.handleLock(interaction, true);
          break;
        case 'kilit-ac':
          await this.handleLock(interaction, false);
          break;
        case 'log-test':
          await this.handleLogTest(interaction);
          break;
        default:
          await interaction.reply({ content: 'Bilinmeyen komut.', ephemeral: true });
      }
    } catch (error) {
      console.error('Komut hatasi:', error);
      const payload = { content: `Komut calisirken hata olustu: ${clean(error.message, 500)}`, ephemeral: true };
      if (interaction.deferred || interaction.replied) {
        await interaction.followUp(payload).catch(() => null);
      } else {
        await interaction.reply(payload).catch(() => null);
      }
    }
  }

  async handleHelp(interaction) {
    await interaction.reply({
      ephemeral: true,
      content: [
        'Mytheria komutlari:',
        '`/rol-ver` ve `/rol-al` izinli rolleri yonetir.',
        '`/kick` gunluk kisi basi 8 limit ile atar.',
        '`/ban` gunluk kisi basi 4 limit ile banlar.',
        '`/limitler` yetkilinin bugunku kullanimini gosterir.',
        '`/sunucu-durum` FiveM acik/kapali durumunu ve aktif oyuncuyu gosterir.',
        '`/kilitle` ve `/kilit-ac` kanali bot uzerinden yonetir.',
        '`/log-test` log kanalini test eder.'
      ].join('\n')
    });
  }

  async handleRole(interaction, mode) {
    const user = interaction.options.getUser('uye', true);
    const role = interaction.options.getRole('rol', true);
    const executor = await interaction.guild.members.fetch(interaction.user.id);

    if (!canManageAssignableRole(this.config, executor, role.id)) {
      await interaction.reply({ content: 'Bu rolu bot uzerinden verme/alma yetkin yok.', ephemeral: true });
      return;
    }

    const me = interaction.guild.members.me || await interaction.guild.members.fetchMe();
    if (role.managed || me.roles.highest.comparePositionTo(role) <= 0) {
      await interaction.reply({ content: 'Bot rolu bu rolden yuksek olmali ve rol yonetilebilir olmali.', ephemeral: true });
      return;
    }

    const target = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (!target) {
      await interaction.reply({ content: 'Uye bulunamadi.', ephemeral: true });
      return;
    }

    if (mode === 'add') {
      await target.roles.add(role, `Mytheria rol-ver: ${interaction.user.id}`);
    } else {
      await target.roles.remove(role, `Mytheria rol-al: ${interaction.user.id}`);
    }

    await this.logger.log('moderation', mode === 'add' ? 'Rol verildi' : 'Rol alindi', [
      { name: 'Yetkili', value: formatUser(interaction.user.id) },
      { name: 'Uye', value: formatUser(user.id) },
      { name: 'Rol', value: `<@&${role.id}> (${role.id})` }
    ], { color: 0x0ea5e9 });

    await interaction.reply({ content: `Islem tamam: <@${user.id}> ${mode === 'add' ? 'rol aldi' : 'rolu alindi'}: <@&${role.id}>`, ephemeral: true });
  }

  async handleKick(interaction) {
    const user = interaction.options.getUser('uye', true);
    const reason = interaction.options.getString('sebep') || 'Sebep girilmedi';

    if (user.id === this.config.ownerId && !isOwner(this.config, interaction.user.id)) {
      await interaction.reply({ content: 'Owner uzerinde islem yapilamaz.', ephemeral: true });
      return;
    }

    const quota = this.security.checkModerationQuota(interaction.user.id, 'kick');
    if (!quota.allowed) {
      await interaction.reply({ content: `Gunluk kick limitin dolu: ${quota.used}/${quota.limit}.`, ephemeral: true });
      return;
    }

    const target = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (!target || !target.kickable) {
      await interaction.reply({ content: 'Bu uye kicklenemiyor. Bot rol siralamasini kontrol et.', ephemeral: true });
      return;
    }

    await target.kick(`[Mytheria Bot] ${reason} | Yetkili: ${interaction.user.id}`);
    const used = this.security.recordModeration(interaction.user.id, 'kick');

    await this.logger.log('moderation', 'Bot uzerinden kick', [
      { name: 'Yetkili', value: formatUser(interaction.user.id) },
      { name: 'Hedef', value: `${user.tag}\n${formatUser(user.id)}` },
      { name: 'Gunluk limit', value: isOwner(this.config, interaction.user.id) ? 'Owner muaf' : `${used}/${this.config.maxDailyKicks}`, inline: true },
      { name: 'Sebep', value: reason }
    ], { color: 0xf97316 });

    await interaction.reply({ content: `<@${user.id}> kicklendi. Limit: ${isOwner(this.config, interaction.user.id) ? 'owner muaf' : `${used}/${this.config.maxDailyKicks}`}`, ephemeral: true });
  }

  async handleBan(interaction) {
    const user = interaction.options.getUser('uye', true);
    const reason = interaction.options.getString('sebep') || 'Sebep girilmedi';
    const deleteDays = interaction.options.getInteger('mesaj-gun') || 0;

    if (user.id === this.config.ownerId && !isOwner(this.config, interaction.user.id)) {
      await interaction.reply({ content: 'Owner uzerinde islem yapilamaz.', ephemeral: true });
      return;
    }

    const quota = this.security.checkModerationQuota(interaction.user.id, 'ban');
    if (!quota.allowed) {
      await interaction.reply({ content: `Gunluk ban limitin dolu: ${quota.used}/${quota.limit}.`, ephemeral: true });
      return;
    }

    const target = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (target && !target.bannable) {
      await interaction.reply({ content: 'Bu uye banlanamiyor. Bot rol siralamasini kontrol et.', ephemeral: true });
      return;
    }

    await interaction.guild.members.ban(user.id, {
      deleteMessageSeconds: deleteDays * 24 * 60 * 60,
      reason: `[Mytheria Bot] ${reason} | Yetkili: ${interaction.user.id}`
    });
    const used = this.security.recordModeration(interaction.user.id, 'ban');

    await this.logger.log('moderation', 'Bot uzerinden ban', [
      { name: 'Yetkili', value: formatUser(interaction.user.id) },
      { name: 'Hedef', value: `${user.tag}\n${formatUser(user.id)}` },
      { name: 'Gunluk limit', value: isOwner(this.config, interaction.user.id) ? 'Owner muaf' : `${used}/${this.config.maxDailyBans}`, inline: true },
      { name: 'Silinen mesaj gunu', value: String(deleteDays), inline: true },
      { name: 'Sebep', value: reason }
    ], { color: 0xdc2626 });

    await interaction.reply({ content: `<@${user.id}> banlandi. Limit: ${isOwner(this.config, interaction.user.id) ? 'owner muaf' : `${used}/${this.config.maxDailyBans}`}`, ephemeral: true });
  }

  async handleLimits(interaction) {
    const user = interaction.options.getUser('uye') || interaction.user;
    const data = this.store.getDailyUser(user.id);
    const ownerText = isOwner(this.config, user.id) ? '\nOwner limitlerden muaftir.' : '';

    await interaction.reply({
      ephemeral: true,
      content: [
        `<@${user.id}> bugunku kullanim:`,
        `Kick: ${data.kick || 0}/${this.config.maxDailyKicks}`,
        `Ban: ${data.ban || 0}/${this.config.maxDailyBans}`,
        `Tehlikeli islem: ${data.dangerous_action || 0}/${this.config.dailyDangerousActionLimit}`,
        `Davet ihlali: ${data.invite_violation || 0}`,
        ownerText
      ].filter(Boolean).join('\n')
    });
  }

  async handleServerStatus(interaction) {
    await interaction.deferReply({ ephemeral: true });
    const status = await this.statusMonitor.checkAndUpdate({ updateMessage: true, logChange: false });
    await interaction.editReply({ content: `\`\`\`\n${clean(statusText(status), 1800)}\n\`\`\`` });
  }

  async handleLock(interaction, lock) {
    const channel = interaction.options.getChannel('kanal') || interaction.channel;
    const reason = interaction.options.getString('sebep') || (lock ? 'Kanal kilitlendi' : 'Kanal kilidi acildi');

    const me = interaction.guild.members.me || await interaction.guild.members.fetchMe();
    if (!me.permissions.has(PermissionFlagsBits.ManageChannels)) {
      await interaction.reply({ content: 'Botta Kanallari Yonet izni yok.', ephemeral: true });
      return;
    }

    await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
      SendMessages: lock ? false : null
    }, { reason: `[Mytheria Bot] ${reason} | Yetkili: ${interaction.user.id}` });

    await this.logger.log('moderation', lock ? 'Kanal kilitlendi' : 'Kanal kilidi acildi', [
      { name: 'Yetkili', value: formatUser(interaction.user.id) },
      { name: 'Kanal', value: formatChannel(channel.id) },
      { name: 'Sebep', value: reason }
    ], { color: lock ? 0xf97316 : 0x16a34a });

    await interaction.reply({ content: `${formatChannel(channel.id)} icin islem tamam.`, ephemeral: true });
  }

  async handleLogTest(interaction) {
    await this.logger.log('general', 'Mytheria log testi', [
      { name: 'Yetkili', value: formatUser(interaction.user.id) },
      { name: 'Kanal', value: formatChannel(interaction.channelId) },
      { name: 'Durum', value: 'Log sistemi calisiyor.' }
    ], { color: 0x16a34a });

    await interaction.reply({ content: 'Log test mesaji gonderildi.', ephemeral: true });
  }
}

module.exports = { CommandHandler, statusText };
