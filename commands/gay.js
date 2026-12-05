const axios = require("axios");
const Jimp = require("jimp");

module.exports = {
  config: {
    name: "gay",
    aliases: [],
    author: "You",
    category: "image",
    cooldown: 3,
    role: 0,
    description: {
      en: "Add a transparent rainbow Pride overlay to a profile picture."
    },
    usage: {
      en: "-gay (reply to a message)"
    }
  },

  onStart: async function ({ api, event, message }) {
    try {
      // 1. تحديد الشخص اللي رديتي على الميساج ديالو
      let targetID =
        event.messageReply?.senderID ||
        event.messageReply?.senderId;

      if (!targetID && event.messageID && event.threadID) {
        const messages = await api.client.getMessages(event.threadID);

        const commandMessage = messages.find(m =>
          String(m.id || m.messageID) === String(event.messageID)
        );

        targetID =
          commandMessage?.replyTo?.senderId ||
          commandMessage?.replyTo?.senderID;
      }

      if (!targetID) {
        return message.reply(
          "ردّ على ميساج ديال الشخص اللي بغيتي تعدّل صورة البروفايل ديالو."
        );
      }

      // 2. جلب معلومات أعضاء المحادثة
      const threadInfo = await api.getThreadInfo(event.threadID);
      const users = threadInfo?.userInfo || [];

      const user = users.find(u =>
        String(u.userID || u.id) === String(targetID)
      );

      if (!user) {
        return message.reply(
          "ماقدرتش نلقى معلومات هاد الشخص فالمحادثة."
        );
      }

      // 3. جلب رابط صورة البروفايل
      const avatarURL =
        user.thumbSrc ||
        user.profilePicture ||
        user.profilePic ||
        user.avatar ||
        user.photoUrl ||
        user.picture ||
        user.imageUrl;

      if (
        typeof avatarURL !== "string" ||
        !/^https?:\/\//i.test(avatarURL)
      ) {
        return message.reply(
          "ماقدرتش نلقى رابط صورة البروفايل ديالو."
        );
      }

      // 4. تحميل الصورة
      const response = await axios.get(avatarURL, {
        responseType: "arraybuffer",
        timeout: 20000
      });

      const image = await Jimp.read(
        Buffer.from(response.data)
      );

      image.cover(600, 600);

      // 5. ألوان قوس قزح
      const prideColors = [
        0xE40303,
        0xFF8C00,
        0xFFED00,
        0x008026,
        0x004DFF,
        0x750787
      ];

      const alpha = Math.round(255 * 0.35);
      const stripeHeight = 600 / prideColors.length;

      const overlay = new Jimp(600, 600, 0x00000000);

      for (let y = 0; y < 600; y++) {
        const stripe = Math.min(
          prideColors.length - 1,
          Math.floor(y / stripeHeight)
        );

        const color = prideColors[stripe];
        const rgba = ((color & 0xFFFFFF) * 256 + alpha) >>> 0;

        for (let x = 0; x < 600; x++) {
          overlay.setPixelColor(rgba, x, y);
        }
      }

      // 6. دمج التأثير مع الصورة
      image.composite(overlay, 0, 0);

      const output = await image.getBufferAsync(Jimp.MIME_PNG);

      // 7. إرسال الصورة
      return message.reply({
        body: "🏳️‍🌈 a77 3lk algay dyli",
        attachment: output
      });

    } catch (error) {
      console.error("gay command error:", error);

      return message.reply(
        "وقع مشكل فالصورة. شوف الخطأ فالـTermux."
      );
    }
  }
};
