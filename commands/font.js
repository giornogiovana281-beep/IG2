
"use strict";

const fonts = require("fontstyles");

module.exports = {
    name: "font",
    aliases: ["fonts", "style"],
    description: "Convert text into 20 fancy fonts",
    guide: {
        short: "Decorate your text with 20 fonts",
        usage: "{pn} hello world"
    },

    onStart: async function ({ message, args }) {
        const input = args.join(" ").trim();

        if (!input) {
            return message.reply("❌ Please provide some text!\nExample: -font hello world");
        }

        const styles = [
            ["Bold", fonts.bold],
            ["Italic", fonts.italic],
            ["Italic Bold", fonts.italicBold],
            ["Monospace", fonts.monospace],
            ["Fancy", fonts.fancy],
            ["Medieval", fonts.medieval],
            ["Fraktur", fonts.fraktur],
            ["Bubble", fonts.bubble],
            ["Dark Bubble", fonts.darkBubble],
            ["Thin", fonts.thin],
            ["Underline", fonts.underline],
            ["Strikethrough", fonts.strikethrough],
            ["Mono", fonts.mono],
            ["Chroma", fonts.chroma],
            ["Classic", fonts.classic],
            ["Straight Jacket", fonts.straightJacket],
            ["Write", fonts.write],
            ["Origin", fonts.origin],
            ["Bin", fonts.bin],
            ["Bold Italic", text => fonts.italicBold(fonts.bold(text))]
        ];

        let result = `✨ FONT STYLES\n\nOriginal: ${input}\n\n`;

        for (let i = 0; i < styles.length; i++) {
            try {
                const converted = styles[i][1](input);
                result += `${i + 1}. ${styles[i][0]}\n${converted}\n\n`;
            } catch (err) {
                result += `${i + 1}. ${styles[i][0]}\n${input}\n\n`;
            }
        }

        return message.reply(result.trim());
    }
};

