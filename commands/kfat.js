const axios = require("axios");
const Jimp = require("jimp");
const path = require("path");
const fs = require("fs");

module.exports = {
  config: {
    name: "kfat",
    aliases: [],
    author: "DIFDA3",
    category: "image",
    cooldown: 5,
    role: 0,
    description: {
      en: "Create the largest kfat certificate of 2026"
    },
    usage: {
      en: "-kfat (reply to a message)"
    }
  },

  onStart: async function ({ api, event, message }) {
    try {
      // Find replied user
      let targetID =
        event.messageReply?.senderID ||
        event.messageReply?.senderId;

      if (!targetID && api.client?.getMessages) {
        const messages = await api.client.getMessages(event.threadID);

        const commandMessage = messages.find(
          m =>
            String(m.id || m.messageID) ===
            String(event.messageID)
        );

        targetID = commandMessage?.replyTo?.senderId;
      }

      if (!targetID) {
        return message.reply(
          "ردّ على ميساج ديال الشخص اللي بغيتي تعطيه شهادة الكفات 😂"
        );
      }

      // Template
      const templatePath = path.join(
        __dirname,
        "assets",
        "kfat-template.png"
      );

      if (!fs.existsSync(templatePath)) {
        return message.reply(
          "ما لقيتش kfat-template.png داخل commands/assets"
        );
      }

      // Get participant info
      const threadInfo = await api.getThreadInfo(event.threadID);
      const users = threadInfo?.userInfo || [];

      const targetUser = users.find(
        user =>
          String(user.userID || user.id) === String(targetID)
      );

      if (!targetUser) {
        return message.reply(
          "ماقدرتش نلقى معلومات هاد الشخص فالمحادثة."
        );
      }

      const username =
        targetUser.username ||
        targetUser.vanity ||
        targetUser.name ||
        String(targetID);

      const avatarUrl =
        targetUser.thumbSrc ||
        targetUser.profilePicture;

      if (!avatarUrl || !/^https?:\/\//i.test(avatarUrl)) {
        return message.reply(
          "ماقدرتش نلقى صورة البروفايل ديالو."
        );
      }

      // Download avatar
      const response = await axios.get(avatarUrl, {
        responseType: "arraybuffer",
        timeout: 15000
      });

      const avatarBuffer = Buffer.from(response.data);

      // Load certificate
      const base = await Jimp.read(templatePath);

      // Original template dimensions: 1224 x 1285
      base.resize(1224, 1285);

      // Create circular avatar
      const avatarSize = 260;
      const avatar = await Jimp.read(avatarBuffer);

      avatar.cover(avatarSize, avatarSize);

      const mask = new Jimp(
        avatarSize,
        avatarSize,
        0x00000000
      );

      const center = avatarSize / 2;

      for (let y = 0; y < avatarSize; y++) {
        for (let x = 0; x < avatarSize; x++) {
          const dx = x - center;
          const dy = y - center;

          if (dx * dx + dy * dy <= center * center) {
            mask.setPixelColor(
              avatar.getPixelColor(x, y),
              x,
              y
            );
          }
        }
      }

      // Avatar placeholder position
      base.composite(mask, 482, 393);

      // Clear placeholder username without covering its border
      const usernameCover = new Jimp(
        590,
        72,
        0xffffffff
      );

      base.composite(usernameCover, 317, 746);

      // Print username
      const font = await Jimp.loadFont(
        Jimp.FONT_SANS_32_BLACK
      );

      const displayName =
        username.length > 25
          ? username.slice(0, 24) + "…"
          : username;

      base.print(
        font,
        317,
        746,
        {
          text: "@" + displayName,
          alignmentX: Jimp.HORIZONTAL_ALIGN_CENTER,
          alignmentY: Jimp.VERTICAL_ALIGN_MIDDLE
        },
        590,
        72
      );

      // Export image
      const output = await base.getBufferAsync(Jimp.MIME_PNG);

      return message.reply({
        body: "🏆 شهادة أكبر كفات لعام 2026 😂",
        attachment: output
      });

    } catch (error) {
      console.error("[KFAT] Error:", error);

      return message.reply(
        "وقع مشكل فصناعة الشهادة. شوف الخطأ فالـ Termux."
      );
    }
  }
};
