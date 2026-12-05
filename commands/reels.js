const fs = require("fs");                                                                                                                                 const path = require("path");
const os = require("os");
const { spawn } = require("child_process");

const active = new Set();

module.exports = {
  config: {
    name: "reels",
    aliases: [],
    author: "You",
    category: "media",
    cooldown: 0,
    role: 0,
    description: {
      en: "Automatically download Instagram Reels from group messages"
    },
    usage: { en: "Automatic" }
  },

  onChat: async function ({ event, message, api }) {
    const body = String(event.body || "");

    const match = body.match(
      /https?:\/\/(?:www\.)?instagram\.com\/(?:reel|reels|p)\/[A-Za-z0-9_-]+\/?(?:\?[^\s]*)?/i
    );

    if (!match) return;

    const url = match[0].replace(/[),.!?]+$/, "");
    if (active.has(url)) return;

    active.add(url);

    const messageID = event.messageID;
    const react = emoji => {
      if (!api || !messageID) return;
      try {
        api.setMessageReaction(emoji, messageID, () => {}, true);
      } catch (e) {
        console.error("[reels reaction]", e.message);
      }
    };

    const dir = fs.mkdtempSync(
      path.join(os.tmpdir(), "ig-reel-")
    );

    const output = path.join(dir, "video.%(ext)s");

    react("⏳");

    try {
      await new Promise((resolve, reject) => {
        const proc = spawn("yt-dlp", [
          "--no-playlist",
          "--max-filesize", "45M",
          "-f", "best[ext=mp4]/best",
          "--merge-output-format", "mp4",
          "-o", output,
          url
        ]);

        let errorText = "";

        proc.stderr.on("data", data => {
          errorText += data.toString();
        });

        proc.on("error", reject);

        proc.on("close", code => {
          if (code === 0) resolve();
          else reject(new Error(errorText || `yt-dlp exit ${code}`));
        });
      });

      const files = fs.readdirSync(dir)
        .filter(name => /\.(mp4|mkv|webm|mov)$/i.test(name));

      if (!files.length) {
        throw new Error("No video file found");
      }

      await message.reply({
        attachment: fs.createReadStream(
          path.join(dir, files[0])
        )
      });

      react("✅");
    } catch (err) {
      console.error("[reels]", err.message);
      react("❌");
    } finally {
      active.delete(url);
      fs.rmSync(dir, { recursive: true, force: true });
    }
  },

  onStart: async function ({ message }) {
    return message.reply(
      "خدام أوتوماتيكياً: صيفط رابط Reel ديال Instagram فالغروب."
    );
  }
};
