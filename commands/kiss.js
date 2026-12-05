"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");
const axios = require("axios");
const Jimp = require("jimp");

const TEMPLATE = path.join(__dirname, "assets", "kiss-template.jpg");
const active = new Set();

function getReplyTargetFromMessage(message) {
  const replyTo = message?.replyTo;

  if (replyTo?.senderId) return String(replyTo.senderId);
  if (replyTo?.senderID) return String(replyTo.senderID);

  return null;
}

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
    m =>
      m.id === event.messageID ||
      m.messageID === event.messageID
  );

  return getReplyTargetFromMessage(commandMessage);
}

function findParticipant(userInfo, userID) {
  return (userInfo || []).find(
    user => String(user.userID || user.id) === String(userID)
  );
}

async function downloadAvatar(user) {
  const url = user?.thumbSrc || user?.profilePicture;

  if (!url || !/^https?:\/\//i.test(url)) {
    throw new Error(
      `No cached profile picture URL for user ${user?.userID || user?.id || "unknown"}`
    );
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
    name: "kiss",
    aliases: [],
    author: "You",
    category: "image",
    cooldown: 5,
    role: 0,
    description: {
      en: "Create a kiss image using profile pictures"
    },
    usage: {
      en: "Reply to someone's message with -kiss"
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
      `kiss-${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`
    );

    try {
      if (!fs.existsSync(TEMPLATE)) {
        throw new Error("Template not found: " + TEMPLATE);
      }

      const targetID = await getReplyTarget(api, event);

      if (!targetID) {
        return await message.reply(
          "جاوب على رسالة الشخص وكتب -kiss 💋"
        );
      }

      // Get participants and their cached profile picture URLs.
      const threadInfo = await api.getThreadInfo(threadID);
      const userInfo = threadInfo?.userInfo || [];

      const targetUser = findParticipant(userInfo, targetID);
      const senderUser = findParticipant(userInfo, senderID);

      if (!targetUser) {
        throw new Error(
          `Target ${targetID} was not found in thread userInfo`
        );
      }

      if (!senderUser) {
        throw new Error(
          `Bot sender ${senderID} was not found in thread userInfo`
        );
      }

      const [targetBuffer, senderBuffer] = await Promise.all([
        downloadAvatar(targetUser),
        downloadAvatar(senderUser)
      ]);

      const base = await Jimp.read(TEMPLATE);
      const avatarSize = 110;

      // Target avatar: left side.
      const targetAvatar = await makeCircle(targetBuffer, avatarSize);
      base.composite(targetAvatar, 20, 100);

      // Command sender avatar: right side.
      const senderAvatar = await makeCircle(senderBuffer, avatarSize);
      base.composite(senderAvatar, 240, 120);

      await base.quality(92).writeAsync(output);

      await api.sendMessage(
        {
          body: "💋😘",
          attachment: fs.createReadStream(output)
        },
        threadID
      );
    } catch (err) {
      console.error("[KISS]", err.stack || err);

      await message.reply(
        "ماقدرتش نصاوب الصورة. شوف الخطأ [KISS] فـ Termux."
      );
    } finally {
      active.delete(threadID);

      try {
        fs.unlinkSync(output);
      } catch (_) {}
    }
  }
};
