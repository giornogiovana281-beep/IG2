"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");
const axios = require("axios");
const Jimp = require("jimp");

const TEMPLATE = path.join(__dirname, "assets", "kiss2-template.jpg");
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
      String(m.id || m.messageID) === String(event.messageID)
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
    name: "kiss2",
    aliases: [],
    author: "VOID",
    category: "image",
    cooldown: 5,
    role: 0,
    description: {
      en: "Create a kiss image using profile pictures"
    },
    usage: {
      en: "Reply to someone's message with -kiss2"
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
      `kiss2-${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`
    );

    try {
      if (!fs.existsSync(TEMPLATE)) {
        throw new Error("Template not found: " + TEMPLATE);
      }

      const targetID = await getReplyTarget(api, event);

      if (!targetID) {
        return await message.reply("جاوب على رسالة الشخص وكتب -kiss2 💋");
      }

      if (targetID === senderID) {
        return await message.reply("😂 مايمكنش تدير kiss مع راسك!");
      }

      const threadInfo = await api.getThreadInfo(threadID);
      const userInfo = threadInfo?.userInfo || [];

      const targetUser = findParticipant(userInfo, targetID);
      const senderUser = findParticipant(userInfo, senderID);

      if (!targetUser || !senderUser) {
        throw new Error("Could not find both users in thread userInfo");
      }

      const [targetBuffer, senderBuffer] = await Promise.all([
        downloadAvatar(targetUser),
        downloadAvatar(senderUser)
      ]);

      const base = await Jimp.read(TEMPLATE);

      // Avatar size
      const avatarSize = 100;

      const targetAvatar = await makeCircle(targetBuffer, avatarSize);
      const senderAvatar = await makeCircle(senderBuffer, avatarSize);

      // Target: left face
      base.composite(targetAvatar, 380, 30);

      // Sender: right face
      base.composite(senderAvatar, 260, 30);

      await base.writeAsync(output);

      return await api.sendMessage(
        {
          body: "💋❤️ Kiss!",
          attachment: fs.createReadStream(output)
        },
        threadID,
        event.messageID
      );

    } catch (error) {
      console.error("[KISS2 ERROR]", error);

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
