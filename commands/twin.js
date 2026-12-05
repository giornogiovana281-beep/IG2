"use strict";

const axios = require("axios");                                    const Jimp = require("jimp");                                      const path = require("path");                                      const fs = require("fs");                                                                                                             async function getReplyTarget(api, event) {
  const direct =                                                       event.messageReply?.senderID ||
    event.messageReply?.senderId ||
    event.replyTo?.senderID ||                                         event.replyTo?.senderId;

  if (direct) return String(direct);                               
  const messages = await api.client.getMessages(event.threadID);                                                                        if (!Array.isArray(messages)) return null;                       
  const commandMessage = messages.find(                                m =>
      m.id === event.messageID ||                                        m.messageID === event.messageID                                );

  const replyTo = commandMessage?.replyTo;                         
  return replyTo?.senderId
    ? String(replyTo.senderId)                                         : replyTo?.senderID
      ? String(replyTo.senderID)                                         : null;                                                      }                                                                                                                                     function findParticipant(userInfo, userID) {                         return (userInfo || []).find(
    user => String(user.userID || user.id) === String(userID)        );
}

async function downloadAvatar(user) {                                const url = user?.thumbSrc || user?.profilePicture;
                                                                     if (!url || !/^https?:\/\//i.test(url)) {
    throw new Error(                                                     "Couldn't find avatar URL for " +
      (user?.userID || user?.id || "unknown")                          );
  }                                                                
  const response = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 15000,                                                    maxContentLength: 10 * 1024 * 1024
  });                                                              
  return Buffer.from(response.data);                               }
                                                                   async function makeCircle(buffer, size) {
  const avatar = await Jimp.read(buffer);                            avatar.cover(size, size);
                                                                     const circle = new Jimp(
    size,
    size,
    0x00000000
  );
                                                                     const center = size / 2;
  const radius = center;                                           
  for (let y = 0; y < size; y++) {                                     for (let x = 0; x < size; x++) {
      const dx = x - center;                                             const dy = y - center;
                                                                         if (dx * dx + dy * dy <= radius * radius) {
        circle.setPixelColor(
          avatar.getPixelColor(x, y),
          x,                                                                 y
        );                                                               }
    }                                                                }
                                                                     return circle;
}                                                                  
module.exports = {                                                   config: {
    name: "twin",
    aliases: [],
    author: "You",                                                     category: "image",                                                 cooldown: 3,                                                       role: 0,                                                           description: {
      en: "Create a twin handshake meme using two profile pictures."
    },                                                                 usage: {                                                             en: "-twin (reply to a message)"                                 }                                                                },

  onStart: async function ({ api, event, message }) {                  try {
      const senderID = String(
        event.senderID || event.userID || ""
      );
                                                                         if (!senderID) {                                                     return message.reply("ماقدرتش نحدد صاحب الأمر.");                }                                                                                                                                     const targetID = await getReplyTarget(api, event);                                                                                    if (!targetID) {
        return message.reply(                                                "ردّ على ميساج ديال الشخص اللي بغيتي تدير معاه Twin."             );                                                               }                                                                                                                                     const templatePath = path.join(                                      __dirname,                                                         "assets",
        "twin-template.jpg"                                              );                                                                                                                                    if (!fs.existsSync(templatePath)) {
        return message.reply(                                                "ما لقيتش الصورة: commands/assets/twin-template.jpg"
        );                                                               }                                                            
      const threadInfo = await api.getThreadInfo(event.threadID);
      const userInfo = threadInfo?.userInfo || [];                 
      const targetUser = findParticipant(userInfo, targetID);            const senderUser = findParticipant(userInfo, senderID);                                                                               if (!targetUser || !senderUser) {
        throw new Error(                                                     "Could not find both users in thread userInfo"
        );                                                               }
                                                                         const [targetBuffer, senderBuffer] = await Promise.all([             downloadAvatar(targetUser),                                        downloadAvatar(senderUser)                                       ]);                                                                                                                                   const base = await Jimp.read(templatePath);
                                                                         // Avatar size
      const avatarSize = 140;                                                                                                               const [targetAvatar, senderAvatar] = await Promise.all([             makeCircle(targetBuffer, avatarSize),                              makeCircle(senderBuffer, avatarSize)                             ]);

      // Target: left person's face                                      base.composite(targetAvatar, 105, 110);

      // Command sender: right person's face                             base.composite(senderAvatar, 450, 160);                                                                                               const output = await base.getBufferAsync(Jimp.MIME_PNG);     
      return message.reply({                                               body: "TWINS 🤝",
        attachment: output                                               });

    } catch (error) {
      console.error("[TWIN]", error.stack || error);               
      return message.reply(                                                "وقع مشكل فصناعة الصورة. شوف الخطأ فالـ Termux."
      );                                                               }
  }                                                                };
