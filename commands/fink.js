const fs = require("fs");
const path = require("path");

module.exports = {
  config: {
    name: "fink",
    aliases: [],
    author: "DIFDA3",
    category: "fun",
    cooldown: 0,
    role: 0,
    description: {
      en: "Automatically send an image when someone says fink"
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
      "فينك",
      "fink",
      "fink abb",
      "فينك ابب",
      "finek"
    ];

    if (!triggers.includes(body)) return;

    const imagePath = path.join(
      __dirname,
      "assets",
      "fink.jpg"
    );

    if (!fs.existsSync(imagePath)) {
      console.error("[fink] Image not found:", imagePath);
      return;
    }

    try {
      await message.reply({
        attachment: fs.createReadStream(imagePath)
      });
    } catch (error) {
      console.error("[fink] Failed to send image:", error);
    }
  },

  onStart: async function ({ message }) {
    return message.reply(
      "هاد الأمر كيخدم أوتوماتيكياً ملي شي واحد يكتب فينك أو fink."
    );
  }
};
