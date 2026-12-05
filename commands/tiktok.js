const { searchTikTok } = require('../lib/tiktokSearch');
const {
  getTikTok,
  ensureLocalFile,
  fetchToFile,
  cleanup,
  formatDuration,
} = require('../lib/downloader');
const { sendMedia } = require('../lib/media');

const TT_URL =
  /(?:tiktok\.com\/(?:@[\w.-]+\/video\/|t\/)|vm\.tiktok\.com\/|vt\.tiktok\.com\/)/;

function truncate(s, n) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

function fmtCount(n) {
  n = Number(n) || 0;
  if (n >= 1e9) return (n / 1e9).toFixed(1) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(n);
}

async function react(message, emoji) {
  if (typeof message.react !== 'function') return;
  try {
    await message.react(emoji);
  } catch {}
}

async function downloadByUrl(api, message, url) {
  await react(message, '⏳');
  let file = null;
  try {
    const result = await getTikTok(url);
    file = await ensureLocalFile(result, 'mp4');

    const caption =
      `🎬 ${truncate(result.title, 120)}\n` +
      `👤 @${result.artist}\n` +
      `⏱ ${formatDuration(result.duration)}`;

    await sendMedia(api, message, file, caption);
    await react(message, '✅');
  } catch (err) {
    await react(message, '❌');
    throw err;
  } finally {
    await cleanup(file);
  }
}

async function searchAndSend(api, message, query, pick) {
  await react(message, '⏳');

  let file = null;
  try {
    const results = await searchTikTok(query, { sort: 'relevance' });

    if (!results.length) {
      await react(message, '❌');
      return message.reply(`No TikTok results for: ${query}`);
    }

    const idx = Math.min(Math.max(pick, 1), results.length) - 1;
    const hit = results[idx];

    if (!hit.play) {
      await react(message, '❌');
      return message.reply('Search returned a video with no playable link.');
    }

    file = await fetchToFile(hit.play, 'mp4');

    const caption =
      `🎬 ${truncate(hit.desc, 120)}\n` +
      `👤 @${hit.author}\n` +
      `▶ ${fmtCount(hit.plays)} · ❤ ${fmtCount(hit.likes)}` +
      (results.length > 1 ? `\n🔎 result ${idx + 1}/${results.length}` : '');

    await sendMedia(api, message, file, caption);
    await react(message, '✅');
  } catch (err) {
    await react(message, '❌');
    throw err;
  } finally {
    await cleanup(file);
  }
}

module.exports = {
  config: {
    name: 'tiktok',
    aliases: ['tt', 'ttdl'],
    version: '2.0.0',
    author: 'you',
    countDown: 10,
    role: 0,
    category: 'media',
    shortDescription: { en: 'TikTok search & download (no watermark)' },
    longDescription: {
      en:
        'Send a TikTok URL to download it, or send search terms to find and ' +
        'send the top matching video. Prefix a number to pick a different ' +
        'result: "-tiktok 3 messi edit".',
    },
    guide: { en: '{p}tiktok <url | search terms>  |  {p}tiktok 3 <search terms>' },
  },

  onStart: async function ({ api, message, args }) {
    let input = (args || []).join(' ').trim();

    if (!input) {
      return message.reply(
        'Usage:\n' +
          '  -tiktok <tiktok url>\n' +
          '  -tiktok <search terms>\n' +
          '  -tiktok <n> <search terms>   (pick the nth result)'
      );
    }

    // URL → straight download
    if (TT_URL.test(input)) {
      return downloadByUrl(api, message, input);
    }

    // Optional leading index: "-tiktok 3 messi edit"
    let pick = 1;
    const m = input.match(/^(\d+)\s+(.+)$/);
    if (m) {
      pick = parseInt(m[1], 10) || 1;
      input = m[2].trim();
    }

    return searchAndSend(api, message, input, pick);
  },
};
