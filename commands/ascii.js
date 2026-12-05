
const Jimp = require("jimp");
const axios = require("axios");

const CHARS = "@%#*+=-:. ";

module.exports = {
  config: {
    name: "ascii",
    aliases: ["art", "asci"],
    version: "1.0",
    author: "IG2",
    countDown: 5,
    role: 0,
    shortDescription: "Convert image to ASCII art",
    longDescription: "Convert a replied image into ASCII art",
    category: "media",
    guide: "{pn} (reply to an image)"
  },

  onStart: async function ({ message, event }) {
    try {
      const attachments = event.messageReply?.attachments || [];
      const img = attachments.find(a =>
        a.type === "photo" ||
        a.type === "image" ||
        /\.(jpg|jpeg|png|webp)(\?|$)/i.test(a.url || "")
      );

      if (!img?.url) {
        return message.reply("❌ Reply to an image first!");
      }

      const response = await axios.get(img.url, {
        responseType: "arraybuffer",
        timeout: 30000
      });

      const image = await Jimp.read(Buffer.from(response.data));
      image.resize(55, Jimp.AUTO).greyscale();

      let result = "";

      for (let y = 0; y < image.bitmap.height; y += 2) {
        for (let x = 0; x < image.bitmap.width; x++) {
          const pixel = Jimp.intToRGBA(
            image.getPixelColor(x, y)
          );

          const index = Math.floor(
            (pixel.r / 255) * (CHARS.length - 1)
          );

          result += CHARS[index];
        }
        result += "\n";
      }

      if (result.length > 15000) {
        return message.reply("❌ Image is too large for ASCII text.");
      }

      return message.reply("```text\n" + result + "\n```");

    } catch (err) {
      console.error("[ASCII ERROR]", err);
      return message.reply("❌ Failed to convert image to ASCII.");
    }
  }
};

