"use strict";

const fs = require("node:fs");
const { search, downloadAudio, removeLater } = require("../src/songDownload");

const ORDER = ["api", "ytdl", "yta2", "ytaudio"];

function extractMessageId(sent) {
  if (sent == null) return null;
  if (typeof sent === "string") return sent;
  if (Array.isArray(sent)) return extractMessageId(sent[0]);
  if (typeof sent === "object") {
    if (Array.isArray(sent.messageIDs) && sent.messageIDs.length) {
      return String(sent.messageIDs[0]);
    }
    return (
      sent.messageID ||
      sent.messageId ||
      (sent.data && (sent.data.messageID || sent.data.messageId)) ||
      null
    );
  }
  return null;
}

async function unsend(api, message, id) {
  if (!id) return;
  try { await api.unsendMessage(id); return; } catch (_) { /* fall through */ }
  try { await message.unsend(id); } catch (_) { /* already gone */ }
}

module.exports = {
  config: {
    name: "music2",
    aliases: ["song2", "play2"],
    version: "2.0.0",
    author: "InstaBOT",
    countDown: 5,
    role: 0,
    category: "media",
    description: { en: "Search YouTube, list 10 songs, send the chosen audio" },
    guide: { en: "{pn}  → list 10 results, reply with a number to get the audio" },
  },

  onStart: async function ({ api, message, args, setReplyHandler }) {
    const query = (args || []).join(" ").trim();

    if (!query) {
      return message.reply("Write a song name.\nExample: music2 eminem");
    }

    let results;
    try {
      results = await search(query, 10);
    } catch (e) {
      return message.reply(`❌ Search failed. (${String((e && e.message) || e)})`);
    }

    if (!results.length) {
      return message.reply(`❌ No results for "${query}".`);
    }

    const lines = results.map((v, i) => {
      const num = String(i + 1).padStart(2, " ");
      const dur = v.duration ? ` (${v.duration})` : "";
      return `${num}. ${v.title}${dur}`;
    });

    const body =
      `🎵 Results for "${query}"\n` +
      `━━━━━━━━━━━━━━\n` +
      lines.join("\n") +
      `\n━━━━━━━━━━━━━━\n` +
      `↩ Reply with a number (1-${results.length}) to get the audio.\n` +
      `Reply "cancel" to abort.`;

    const sent = await message.reply(body);
    const sentId = extractMessageId(sent);

    if (!sentId) {
      return message.reply("Could not arm reply handler (no message id returned).");
    }

    const handleReply = async (ctx) => {
      const replyMsg = ctx.message;
      const replyEvent = ctx.event;
      const replyApi = ctx.api || api;
      const rearm = ctx.setReplyHandler;

      const body = String(replyEvent.body || "").trim();

      if (/^cancel$/i.test(body)) {
        await unsend(replyApi, replyMsg, sentId);
        return replyMsg.reply("Cancelled.");
      }

      const pick = parseInt(body, 10);
      if (!Number.isInteger(pick) || pick < 1 || pick > results.length) {
        const hint = await replyMsg.reply(
          `Reply with a number from 1 to ${results.length}, or "cancel".`
        );
        const hintId = extractMessageId(hint);
        if (hintId && typeof rearm === "function") rearm(handleReply, hintId);
        return;
      }

      const song = results[pick - 1];
      const wait = await replyMsg.reply(`⏳ Downloading: ${song.title}`).catch(() => null);

      let file;
      try {
        file = await downloadAudio(song.url, ORDER);

        // THE fix: route through IG2's message helper so it becomes sendAudio.
        // Never api.sendMessage directly — that bypasses the media router.
        await replyMsg.reply({ attachment: fs.createReadStream(file) });

        await unsend(replyApi, replyMsg, sentId);
        await unsend(replyApi, replyMsg, extractMessageId(wait));
      } catch (e) {
        await unsend(replyApi, replyMsg, extractMessageId(wait));
        await replyMsg.reply(
          `❌ Could not get the song. (${String((e && e.message) || e).slice(0, 200)})`
        );
      } finally {
        if (file) removeLater(file);
      }
    };

    setReplyHandler(handleReply, sentId);
  },
};
