"use strict";

const axios = require("axios");
const Jimp = require("jimp");
const path = require("path");
const fs = require("fs");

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
    m => m.id === event.messageID || m.messageID === event.messageID
  );

  const replyTo = commandMessage?.replyTo;

  return replyTo?.senderId
    ? String(replyTo.senderId)
    : replyTo?.senderID
      ? String(replyTo.senderID)
      : null;
}

function findParticipant(userInfo, userID) {
  return (userInfo || []).find(
    user => String(user.userID || user.id) === String(userID)
  );
}

async function downloadAvatar(user) {
  const url = user?.thumbSrc || user?.profilePicture;

  if (!url || !/^https?:\/\//i.test(url)) {
    throw new Error("Avatar URL not found");
  }

  const response = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 15000,
    maxContentLength: 10 * 1024 * 1024
  });

  return Buffer.from(response.data);
}

module.exports = {
  config: {
    name: "hug2",
    aliases: [],
    author: "You",
    category: "image",
    cooldown: 3,
    role: 0,
    description: {
      en: "Create a hug meme using two profile pictures."
    },
    usage: {
      en: "-hug2 (reply to a message)"
    }
  },

  onStart: async function ({ api, event, message }) {
    try {
      const senderID = String(event.senderID || event.userID || "");

      if (!senderID) {
        return message.reply("ماقدرتش نحدد صاحب الأمر.");
      }

      const targetID = await getReplyTarget(api, event);

      if (!targetID) {
        return message.reply(
          "ردّ على ميساج ديال الشخص اللي بغيتي تعانقو."
        );
      }

      const templatePath = path.join(
        __dirname,
        "assets",
        "hug2-template.jpg"
      );

      if (!fs.existsSync(templatePath)) {
        return message.reply(
          "ما لقيتش الصورة: commands/assets/hug2-template.jpg"
        );
      }

      const threadInfo = await api.getThreadInfo(event.threadID);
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

      const base = await Jimp.read(templatePath);

      const avatarSize = 140;

      async function makeCircle(buffer) {
        const avatar = await Jimp.read(buffer);
        avatar.cover(avatarSize, avatarSize);

        const circle = new Jimp(
          avatarSize,
          avatarSize,
          0x00000000
        );

        const center = avatarSize / 2;
        const radius = center;

        for (let y = 0; y < avatarSize; y++) {
          for (let x = 0; x < avatarSize; x++) {
            const dx = x - center;
            const dy = y - center;

            if (dx * dx + dy * dy <= radius * radius) {
              circle.setPixelColor(
                avatar.getPixelColor(x, y),
                x,
                y
              );
            }
          }
        }

        return circle;
      }

      const targetAvatar = await makeCircle(targetBuffer);
      const senderAvatar = await makeCircle(senderBuffer);

      // Target: left person
      base.composite(targetAvatar, 25, 210);

      // Sender: right person
      base.composite(senderAvatar, 210, 170);

      const output = await base.getBufferAsync(Jimp.MIME_PNG);

      return message.reply({
        body: "A7777 3likom 🫂💕",
        attachment: output
      });

    } catch (error) {
      console.error("[HUG2]", error.stack || error);

      return message.reply(
        "وقع مشكل فصناعة الصورة. شوف الخطأ فالـ Termux."
      );
    }
  }
};
