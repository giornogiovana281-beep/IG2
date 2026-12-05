const {
  getYouTubeMp3,
  ensureLocalFile,
  cleanup,
  formatDuration,
} = require('../lib/downloader');
const { sendMedia } = require('../lib/media');

module.exports = {
  config: {
    name: 'ytmp3',
    aliases: ['mp3', 'yta', 'song'],
    version: '1.0.0',
    author: 'you',
    countDown: 10,
    role: 0,
    category: 'media',
    shortDescription: { en: 'YouTube → MP3 audio file' },
    longDescription: { en: 'Downloads the audio track from a YouTube video and sends it as an MP3 attachment.' },
    guide: { en: '{p}ytmp3 <youtube url>' },
  },

  onStart: async function ({ api, message, args, event }) {
    const input = (args || []).join(' ').trim();

    if (!input) {
      return message.reply('Usage: !ytmp3 <youtube url>');
    }

    const YT_URL = /(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/;
    if (!YT_URL.test(input)) {
      return message.reply('That does not look like a YouTube link.');
    }

    if (typeof message.react === 'function') {
      try { await message.react('⏳'); } catch {}
    }

    let file = null;
    try {
      const result = await getYouTubeMp3(input);
      file = await ensureLocalFile(result, 'mp3');

      const caption =
        `🎵 ${result.title}\n` +
        `👤 ${result.artist}\n` +
        `⏱ ${formatDuration(result.duration)}\n` +
        `📦 ${(result.size / 1024 / 1024).toFixed(2)} MB`;

      await sendMedia(api, message, file, caption);
      if (typeof message.react === 'function') {
        try { await message.react('✅'); } catch {}
      }
    } catch (err) {
      if (typeof message.react === 'function') {
        try { await message.react('❌'); } catch {}
      }
      throw err;
    } finally {
      await cleanup(file);
    }
  },
};
