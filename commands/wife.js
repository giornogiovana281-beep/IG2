"use strict";

const axios = require("axios");
const Jimp = require("jimp");                                      const path = require("path");
const fs = require("fs");
                                                                   async function getReplyTarget(api, event) {                          const direct =
    event.messageReply?.senderID ||                                    event.messageReply?.senderId ||
    event.replyTo?.senderID ||                                         event.replyTo?.senderId;                                                                                                            if (direct) return String(direct);
                                                                     const messages = await api.client.getMessages(event.threadID);
  if (!Array.isArray(messages)) return null;
                                                                     const commandMessage = messages.find(                                m => m.id === event.messageID || m.messageID === event.messageID
  );                                                               
  const replyTo = commandMessage?.replyTo;                                                                                              return replyTo?.senderId                                             ? String(replyTo.senderId)                                         : replyTo?.senderID
      ? String(replyTo.senderID)                                         : null;                                                      }
                                                                   function findParticipant(userInfo, userID) {
  return (userInfo || []).find(                                        user => String(user.userID || user.id) === String(userID)        );                                                               }                                                                                                                                     async function downloadAvatar(user) {                                const url = user?.thumbSrc || user?.profilePicture;
                                                                     if (!url || !/^https?:\/\//i.test(url)) {
    throw new Error("Avatar URL not found");
  }
                                                                     const response = await axios.get(url, {                              responseType: "arraybuffer",                                       timeout: 15000,                                                    maxContentLength: 10 * 1024 * 1024                               });                                                                                                                                   return Buffer.from(response.data);                               }                                                                                                                                     async function makeCircle(buffer, size) {                            const avatar = await Jimp.read(buffer);
  avatar.cover(size, size);                                        
  const circle = new Jimp(size, size, 0x00000000);
  const center = size / 2;                                           const radius = center;
                                                                     for (let y = 0; y < size; y++) {                                     for (let x = 0; x < size; x++) {
      const dx = x - center;                                             const dy = y - center;
                                                                         if (dx * dx + dy * dy <= radius * radius) {                          circle.setPixelColor(                                                avatar.getPixelColor(x, y),                                        x,
          y
        );
      }                                                                }                                                                }                                                                
  return circle;                                                   }
                                                                   module.exports = {                                                   config: {                                                            name: "wife",                                                      aliases: [],
    author: "You",
    category: "image",
    cooldown: 3,
    role: 0,                                                           description: {
      en: "Create a wedding template with two profile pictures."
    },                                                                 usage: {
      en: "-wife (reply to a message)"                                 }                                                                },                                                                                                                                    onStart: async function ({ api, event, message }) {                  try {
      const senderID = String(event.senderID || event.userID || "");

      if (!senderID) {
        return message.reply("ماقدرتش نحدد صاحب الأمر.");                }
                                                                         const targetID = await getReplyTarget(api, event);
                                                                         if (!targetID) {
        return message.reply(                                                "ردّ على ميساج ديال الشخص اللي بغيتي تدير معاه الصورة."
        );                                                               }

      const templatePath = path.join(
        __dirname,                                                         "assets",
        "wife-template.png"
      );
                                                                         if (!fs.existsSync(templatePath)) {                                  return message.reply(                                                "ما لقيتش الصورة: commands/assets/wife-template.png"             );                                                               }                                                                                                                                     const threadInfo = await api.getThreadInfo(event.threadID);
      const userInfo = threadInfo?.userInfo || [];                 
      const targetUser = findParticipant(userInfo, targetID);            const senderUser = findParticipant(userInfo, senderID);
                                                                         if (!targetUser || !senderUser) {                                    throw new Error("Could not find both users in thread userInfo");                                                                    }
                                                                         const [targetBuffer, senderBuffer] = await Promise.all([             downloadAvatar(targetUser),
        downloadAvatar(senderUser)                                       ]);
                                                                         const base = await Jimp.read(templatePath);

      // Avatar size
      const avatarSize = 300;

      const targetAvatar = await makeCircle(                               targetBuffer,
        avatarSize                                                       );                                                                                                                                    const senderAvatar = await makeCircle(                               senderBuffer,                                                      avatarSize                                                       );

      // Target profile: left circle                                     base.composite(targetAvatar, 340, 300);
                                                                         // Sender profile: right circle
      base.composite(senderAvatar, 667, 372);
                                                                         const output = await base.getBufferAsync(Jimp.MIME_JPEG, {
  quality: 65                                                      });                                                                
      return message.reply({                                               body: "a777 3likom 💍",
        attachment: output                                               });
                                                                       } catch (error) {
      console.error("[WIFE]", error.stack || error);               
      return message.reply(                                                "وقع مشكل فصناعة الصورة. شوف الخطأ فالـ Termux."
      );                                                               }
  }                                                                };

