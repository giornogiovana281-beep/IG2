const fs = require("fs");
const path = require("path");

module.exports = {
  config: {
    name: "shkon",
    aliases: [],
    author: "DIFDA3",
    category: "fun",
    cooldown: 0,
    role: 0,
    description: {
      en: "Automatically send an image when someone says shkon"
    },
    usage: {
      en: "Automatic"
    }
  },

  onChat: async function ({ event, message }) {
    const body = String(event.body || "")
      .trim()
      .toLowerCase()
      .replace(/[؟?!.,،؛:]/g, "")
      .replace(/\s+/g, " ");

    const triggers = [
      "شكون",
      "chkon",
      "chkoun"
    ];

    if (!triggers.includes(body)) return;

    const imagePath = path.join(
      __dirname,
      "assets",
      "abb.jpg"
    );

    if (!fs.existsSync(imagePath)) {
      console.error("[shkon] Image not found:", imagePath);
      return;
    }

    try {
      await message.reply({
        attachment: fs.createReadStream(imagePath)
      });
    } catch (error) {
      console.error("[shkon] Failed to send image:", error);
    }
  },

  onStart: async function ({ message }) {
    return message.reply(
      "هاد الأمر كيخدم أوتوماتيكياً ملي شي واحد يكتب شكون أو chkon أو chkoun."
    );
  }
};
