"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");
const axios = require("axios");
const Jimp = require("jimp");

const TEMPLATE = path.join(__dirname, "assets", "femboy-template.jpg");
const active = new Set();

async function getReplyTarget(api, event) {
  const direct =
    event.messageReply?.senderID ||
    event.messageReply?.senderId ||
    event.replyTo?.senderID ||
    event.replyTo?.senderId;

  if (direct) return String(direct);

  const messages = await api.client.getMessages(event.threadID);
  if (!Array.isArray(messages)) return null;

  const commandMessage = messages.find(
    m => String(m.id || m.messageID) === String(event.messageID)
  );

  return String(
    commandMessage?.replyTo?.senderId ||
    commandMessage?.replyTo?.senderID ||
    ""
  ) || null;
}

function findParticipant(userInfo, userID) {
  return (userInfo || []).find(
    user => String(user.userID || user.id) === String(userID)
  );
}

async function downloadAvatar(user) {
  const url = user?.thumbSrc || user?.profilePicture;

  if (!url || !/^https?:\/\//i.test(url)) {
    throw new Error("Profile picture URL not found");
  }

  const response = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 20000,
    maxContentLength: 10 * 1024 * 1024
  });

  return Buffer.from(response.data);
}

async function makeCircle(buffer, size) {
  const image = await Jimp.read(buffer);
  image.cover(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - size / 2;
      const dy = y - size / 2;

      if (dx * dx + dy * dy > (size / 2) ** 2) {
        image.setPixelColor(0x00000000, x, y);
      }
    }
  }

  return image;
}

module.exports = {
  config: {
    name: "femboy",
    aliases: [],
    author: "VOID",
    category: "image",
    cooldown: 5,
    role: 0,
    description: {
      en: "Femboy vibe check meme"
    },
    usage: {
      en: "Reply to someone's message with -femboy"
    }
  },

  onStart: async function ({ api, event, message }) {
    const senderID = String(event.senderID || event.userID || "");
    const threadID = event.threadID;

    if (!senderID) {
      return message.reply("ماقدرتش نحدد صاحب الأمر.");
    }

    if (active.has(threadID)) return;
    active.add(threadID);

    const output = path.join(
      os.tmpdir(),
      `femboy-${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`
    );

    try {
      if (!fs.existsSync(TEMPLATE)) {
        throw new Error("Template not found: " + TEMPLATE);
      }

      const targetID = await getReplyTarget(api, event);

      if (!targetID) {
        return await message.reply(
          "رد على رسالة الشخص وكتب -femboy 🎀"
        );
      }

      const threadInfo = await api.getThreadInfo(threadID);
      const userInfo = threadInfo?.userInfo || [];

      const targetUser = findParticipant(userInfo, targetID);

      if (!targetUser) {
        throw new Error("Target user not found in thread userInfo");
      }

      const avatarBuffer = await downloadAvatar(targetUser);

      const base = await Jimp.read(TEMPLATE);

      // Avatar placement over the character's face.
      const avatarSize = 200;
      const avatar = await makeCircle(avatarBuffer, avatarSize);

      base.composite(avatar, 300, 280);

      // Random meme result (not a real detector).
      const percentage = Math.floor(Math.random() * 101);

      const font = await Jimp.loadFont(Jimp.FONT_SANS_32_WHITE);

      base.print(
        font,
        0,
        1430,
        {
          text: `VIBE CHECK: ${percentage}%`,
          alignmentX: Jimp.HORIZONTAL_ALIGN_CENTER
        },
        base.bitmap.width,
        50
      );

      await base.writeAsync(output);

      return await api.sendMessage(
        {
          body: `🎀 FEMBOY VIBE CHECK: ${percentage}%`,
          attachment: fs.createReadStream(output)
        },
        threadID,
        event.messageID
      );

    } catch (error) {
      console.error("[FEMBOY ERROR]", error);

      return message.reply(
        "❌ وقع مشكل أثناء إنشاء الصورة: " + error.message
      );

    } finally {
      active.delete(threadID);

      setTimeout(() => {
        fs.promises.unlink(output).catch(() => {});
      }, 10000);
    }
  }
};
