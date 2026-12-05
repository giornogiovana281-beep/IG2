~/.../IG2/commands $ cat 7mar.js
const axios = require("axios");
const Jimp = require("jimp");
const path = require("path");
const fs = require("fs");

module.exports = {
  config: {
    name: "7mar",
    aliases: ["donkey"],
    author: "OpenAI",
    category: "image",
    cooldown: 3,
    role: 0,
    description: "Put a user's profile picture on a donkey",
    usage: "Reply to a message with -7mar"
  },

  onStart: async function ({ api, event, message }) {
    try {
      // Get replied user ID
      let targetID =
        event.messageReply?.senderID ||
        event.messageReply?.senderId ||
        event.replyTo?.senderID ||
        event.replyTo?.senderId;

      if (!targetID) {
        const messages = await api.client.getMessages(event.threadID);
        const commandMessage = messages.find(
          m => m.id === event.messageID ||
               m.messageID === event.messageID
        );

        targetID =
          commandMessage?.replyTo?.senderId ||
          commandMessage?.replyTo?.senderID;
      }

      if (!targetID) {
        return message.reply("ردّ على رسالة ديال الشخص اللي بغيتي تحط صورتو.");
      }

      // Get user's profile picture
      const threadInfo = await api.getThreadInfo(event.threadID);
      const user = threadInfo.userInfo?.find(
        u => String(u.userID || u.id) === String(targetID)
      );

      const avatarURL = user?.thumbSrc || user?.profilePicture;

      if (!avatarURL) {
        return message.reply("ماقدرتش نلقى صورة البروفايل ديالو.");
      }

      // Download avatar
      const response = await axios.get(avatarURL, {
        responseType: "arraybuffer",
        timeout: 15000,
        maxContentLength: 10 * 1024 * 1024
      });

      const avatarBuffer = Buffer.from(response.data);

      // Load template
      const templatePath = path.join(
        __dirname,
        "assets",
        "7mar-template.png"
      );

      if (!fs.existsSync(templatePath)) {
        return message.reply("ملقيتش template ديال 7mar.");
      }

      const base = await Jimp.read(templatePath);
      const avatar = await Jimp.read(avatarBuffer);

      // Profile picture position on the donkey's face
      const avatarSize = 480;
      const avatarX = 360;
      const avatarY = 380;

      // Crop avatar into a square
      avatar.cover(avatarSize, avatarSize);

      // Make avatar circular
      const circle = new Jimp(
        avatarSize,
        avatarSize,
        0x00000000
      );

      const center = avatarSize / 2;
      const radius = avatarSize / 2;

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

      // Place profile picture over the donkey's face
      base.composite(circle, avatarX, avatarY);

      // Resize and compress
      base.resize(1024, 1024);
      base.quality(78);

      const output = await base.getBufferAsync(Jimp.MIME_JPEG);

      console.log(
        "[7MAR] Final image size:",
        (output.length / 1024).toFixed(0),
        "KB"
      );

      return message.reply({
        body: "🐴",
        attachment: output
      });

    } catch (error) {
      console.error("[7MAR ERROR]", error);
      return message.reply("وقع مشكل وأنا كنصاوب الصورة.");
    }
  }
};
~/.../IG2/commands $
