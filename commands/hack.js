const axios = require("axios");
const Jimp = require("jimp");
const path = require("path");
const fs = require("fs");

module.exports = {
  config: {
    name: "hack",
    aliases: [],
    author: "DIFDA3",
    category: "image",
    cooldown: 5,
    role: 0,
    description: {
      en: "Create a fake Instagram hacking screenshot"
    },
    usage: {
      en: "-hack (reply to a message)"
    }
  },

  onStart: async function ({ api, event, message }) {
    try {
      // Get replied user's ID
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
          "ردّ على ميساج ديال الشخص اللي بغيتي تدير ليه hack."
        );
      }

      // Template path
      const templatePath = path.join(
        __dirname,
        "assets",
        "hack-template.jpg"
      );

      if (!fs.existsSync(templatePath)) {
        return message.reply(
          "ما لقيتش hack-template.jpg داخل commands/assets"
        );
      }

      // Find user in conversation participants
      const threadInfo = await api.getThreadInfo(event.threadID);
      const userInfo = threadInfo?.userInfo || [];

      const targetUser = userInfo.find(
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

      // Download profile picture
      const response = await axios.get(avatarUrl, {
        responseType: "arraybuffer",
        timeout: 15000
      });

      const avatarBuffer = Buffer.from(response.data);

      // Load and resize template
      const base = await Jimp.read(templatePath);
      base.resize(674, 1536);

      // Create circular profile picture
      const avatarSize = 170;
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

      // Place profile picture
      base.composite(mask, 252, 600);

      // Cover old username
      const cover = new Jimp(360, 48, 0x1b1b1bff);
      base.composite(cover, 157, 780);

      // Print new username
      const font = await Jimp.loadFont(
        Jimp.FONT_SANS_32_WHITE
      );

      const displayName =
        username.length > 22
          ? username.slice(0, 21) + "…"
          : username;

      base.print(
        font,
        157,
        780,
        {
          text: displayName,
          alignmentX: Jimp.HORIZONTAL_ALIGN_CENTER,
          alignmentY: Jimp.VERTICAL_ALIGN_MIDDLE
        },
        360,
        48
      );

      // Send result
      const output = await base.getBufferAsync(Jimp.MIME_PNG);

      return message.reply({
        body: "⚠ 𝙃𝘼𝘾𝙆𝙄𝙉𝙂 𝘾𝙊𝙈𝙋𝙇𝙀𝙏𝙀𝘿 ⚠\n☠ SYSTEM COMPROMISED • ACCESS GRANTED",
        attachment: output
      });

    } catch (error) {
      console.error("[HACK] Error:", error);

      return message.reply(
        "وقع مشكل فصناعة الصورة. شوف الخطأ فالـ Termux."
      );
    }
  }
};
