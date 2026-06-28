const { EmbedBuilder } = require('discord.js');

function clean(value, max = 1000) {
  if (value === undefined || value === null || value === '') return '-';
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  if (text.length <= max) return text;
  return `${text.slice(0, max - 3)}...`;
}

function formatUser(id) {
  return id ? `<@${id}> (${id})` : '-';
}

function formatChannel(id) {
  return id ? `<#${id}> (${id})` : '-';
}

class DiscordLogger {
  constructor(client, config) {
    this.client = client;
    this.config = config;
  }

  channelId(type = 'general') {
    return this.config.channels[type] || this.config.channels.general;
  }

  async fetchChannel(type = 'general') {
    const id = this.channelId(type);
    if (!id) return null;
    const channel = await this.client.channels.fetch(id).catch(() => null);
    if (!channel || !channel.isTextBased()) return null;
    return channel;
  }

  async log(type, title, fields = [], options = {}) {
    const channel = await this.fetchChannel(type);
    if (!channel) {
      console.log(`[${type}] ${title}`, fields);
      return null;
    }

    const normalizedFields = Array.isArray(fields)
      ? fields
      : Object.entries(fields).map(([name, value]) => ({ name, value }));

    const embed = new EmbedBuilder()
      .setTitle(clean(title, 250))
      .setColor(options.color || 0x2f80ed)
      .setTimestamp(new Date())
      .setFooter({ text: options.footer || 'Mytheria Security Bot' });

    if (options.description) embed.setDescription(clean(options.description, 4000));

    for (const field of normalizedFields) {
      embed.addFields({
        name: clean(field.name, 256),
        value: clean(field.value, 1024),
        inline: Boolean(field.inline)
      });
    }

    return channel.send({ embeds: [embed] }).catch((error) => {
      console.error(`Log gonderilemedi (${type}):`, error);
      return null;
    });
  }

  async plain(type, content) {
    const channel = await this.fetchChannel(type);
    if (!channel) {
      console.log(`[${type}] ${content}`);
      return null;
    }
    return channel.send({ content: clean(content, 1800), allowedMentions: { parse: ['roles', 'users'] } });
  }
}

module.exports = {
  DiscordLogger,
  clean,
  formatUser,
  formatChannel
};
