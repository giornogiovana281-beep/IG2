
const fs = require("fs");
const path = require("path");

const audioDir = path.join(__dirname, "Audio");

const sounds = {
    w9: "w9.mp3",
    krk: "krk.mp3",
    zaml: "zaml.mp3",
    "3lach": "3lach.mp3",
    bzkk: "bzkk.mp3",
    mihwaya: "mihwaya.mp3",
    zmiralda: "zmiralda.mp3"
};

module.exports = {
    config: {
        name: "audio",
        aliases: Object.keys(sounds),
        version: "1.0",
        author: "InstaBOT",
        countDown: 2,
        role: 0,
        category: "media",
        description: { en: "Send custom audio clips" },
        guide: { en: "{pn} → send the selected audio" }
    },

    onStart: async function ({ event, message }) {
        const command = String(event.body || "")
            .trim()
            .split(/\s+/)[0]
            .replace(/^[^\w]+/, "")
            .toLowerCase();

        const filename = sounds[command];

        if (!filename)
            return message.reply("❌ Unknown audio command.");

        const file = path.join(audioDir, filename);

        if (!fs.existsSync(file))
            return message.reply("❌ Audio file not found: " + filename);

        return message.reply({
            attachment: fs.createReadStream(file)
        });
    }
};
