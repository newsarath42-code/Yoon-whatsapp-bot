const { makeWASocket, useMultiFileAuthState, DisconnectReason } = require("@whiskeysockets/baileys")
const pino = require("pino")
const fs = require("fs")
const path = require("path")
const { execFile } = require("child_process")

const AUTH_DIR = process.env.AUTH_DIR || "auth"
const USERS_FILE = path.join(AUTH_DIR, "users.json")

let pairingRequested = false

const TEXT = {
  welcomeEn: `╭━━━〔 🤖 𝗬𝗢𝗢𝗡 𝗕𝗢𝗧 〕━━━╮
┃ 👋 Hello! Welcome to
┃ ✨ 𝗬𝗢𝗢𝗡 𝗕𝗢𝗧 ✨
╰━━━━━━━━━━━━━━━━╯

🌐 Please Choose Your Language

1️⃣ English 🇬🇧
2️⃣ සිංහල 🇱🇰

💬 Reply with *1* or *2*`,

  welcomeSi: `╭━━━〔 🤖 𝗬𝗢𝗢𝗡 𝗕𝗢𝗧 〕━━━╮
┃ 🙏 ආයුබෝවන්! සාදරයෙන්
┃ ✨ 𝗬𝗢𝗢𝗡 𝗕𝗢𝗧 ✨ වෙත
┃ පිළිගනිමු!
╰━━━━━━━━━━━━━━━━╯

🌐 කරුණාකර ඔබේ භාෂාව තෝරන්න

1️⃣ English 🇬🇧
2️⃣ සිංහල 🇱🇰

💬 *1* හෝ *2* ලෙස පිළිතුරු දෙන්න`,

  en: {
    selected: `✅ Language set to English 🇬🇧

🎵 Now send any *song name* or *YouTube link*!

📌 Example:
Manike Mage Hithe

🎬 You will get:
🖼️ Thumbnail
🎥 Video (480p)
🎧 Audio (MP3)`,
    searching: (s) => `🔍 Searching for...

🎵 *${s}*

⏳ Please wait a moment...
🖼️ Thumbnail + 🎥 Video + 🎧 Audio coming soon!`,
    thumb: (s) => `🖼️ *${s}*

✨ Thumbnail
🤖 𝗬𝗢𝗢𝗡 𝗕𝗢𝗧`,
    video: (s) => `🎥 *${s}*

📺 Quality: 480p
✨ Enjoy your video!
🤖 𝗬𝗢𝗢𝗡 𝗕𝗢𝗧`,
    done: `✅ Done!

🎵 Enjoy your song!
🤖 𝗬𝗢𝗢𝗡 𝗕𝗢𝗧

💬 Send another song name or link!`,
    error: `❌ Sorry, I couldn't find that.

💬 Please try another song name or link.`
  },

  si: {
    selected: `✅ භාෂාව සිංහල ලෙස තෝරා ගන්නා ලදී 🇱🇰

🎵 දැන් ඕනෑම *සිංදුවක නමක්* හෝ *YouTube link එකක්* එවන්න!

📌 උදාහරණයක්:
Manike Mage Hithe

🎬 ඔබට ලැබෙන්නේ:
🖼️ Thumbnail එක
🎥 Video එක (480p)
🎧 Audio එක (MP3)`,
    searching: (s) => `🔍 සොයමින් පවතී...

🎵 *${s}*

⏳ කරුණාකර මොහොතක් රැඳී සිටින්න...
🖼️ Thumbnail + 🎥 Video + 🎧 Audio ඉක්මනින් එනවා!`,
    thumb: (s) => `🖼️ *${s}*

✨ Thumbnail එක
🤖 𝗬𝗢𝗢𝗡 𝗕𝗢𝗧`,
    video: (s) => `🎥 *${s}*

📺 Quality: 480p
✨ Video එක රසවිඳින්න!
🤖 𝗬𝗢𝗢𝗡 𝗕𝗢𝗧`,
    done: `✅ ඉවරයි!

🎵 සිංදුව රසවිඳින්න!
🤖 𝗬𝗢𝗢𝗡 𝗕𝗢𝗧

💬 තවත් සිංදුවක නමක් හෝ link එකක් එවන්න!`,
    error: `❌ සමාවෙන්න, ඒක හොයාගන්න බැරි වුණා.

💬 කරුණාකර වෙනත් සිංදුවක නමක් හෝ link එකක් උත්සාහ කරන්න.`
  }
}

fs.mkdirSync(AUTH_DIR, { recursive: true })

let userLangs = {}
if (fs.existsSync(USERS_FILE)) {
  try { userLangs = JSON.parse(fs.readFileSync(USERS_FILE)) } catch {}
}

function saveUsers() {
  try { fs.writeFileSync(USERS_FILE, JSON.stringify(userLangs)) } catch {}
}

function run(args) {
  return new Promise((resolve, reject) => {
    execFile("yt-dlp", args, { maxBuffer: 1024 * 1024 * 20 }, (err, stdout, stderr) => {
      if (err) reject(new Error(stderr || err.message))
      else resolve(stdout)
    })
  })
}

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR)

  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: "silent" }),
    browser: ["Ubuntu", "Chrome", "20.0.04"]
  })

  sock.ev.on("creds.update", saveCreds)

  sock.ev.on("connection.update", (u) => {
    if (u.connection === "open") console.log("YOON BOT Connected!")
    if (u.connection === "close") {
      const code = u.lastDisconnect?.error?.output?.statusCode
      console.log("Connection closed:", code)
      if (code !== DisconnectReason.loggedOut) {
        setTimeout(startBot, 5000)
      } else {
        console.log("Logged out. Delete the auth volume data and redeploy.")
      }
    }
  })

  if (!state.creds.registered && !pairingRequested) {
    pairingRequested = true
    const num = (process.env.PHONE_NUMBER || "").replace(/[^0-9]/g, "")
    if (!num) {
      console.log("ERROR: PHONE_NUMBER variable eka Railway Variables wala na!")
    } else {
      setTimeout(async () => {
        try {
          const code = await sock.requestPairingCode(num)
          console.log("\n==============================")
          console.log("YOUR PAIRING CODE: " + code)
          console.log("WhatsApp > Linked Devices > Link a Device > Link with Phone Number")
          console.log("==============================\n")
        } catch (e) {
          console.log("Pairing error: " + e.message)
          console.log("Aaye redeploy karanna epa. Payak withara indala ekaparak redeploy karanna.")
        }
      }, 10000)
    }
  }

  sock.ev.on("messages.upsert", async ({ messages }) => {
    const msg = messages[0]
    if (!msg.message || msg.key.fromMe) return

    const from = msg.key.remoteJid
    if (!from || from.endsWith("@g.us")) return

    const text = (msg.message.conversation || msg.message.extendedTextMessage?.text || "").trim()
    if (!text) return

    if (["/start", "/lang", "hi", "hello"].includes(text.toLowerCase())) {
      await sock.sendMessage(from, { text: TEXT.welcomeEn })
      await sock.sendMessage(from, { text: TEXT.welcomeSi })
      return
    }

    if (text === "1" || text === "2") {
      const lang = text === "1" ? "en" : "si"
      userLangs[from] = lang
      saveUsers()
      await sock.sendMessage(from, { text: TEXT[lang].selected })
      return
    }

    if (!userLangs[from]) {
      await sock.sendMessage(from, { text: TEXT.welcomeEn })
      await sock.sendMessage(from, { text: TEXT.welcomeSi })
      return
    }

    const t = TEXT[userLangs[from]]
    await sock.sendMessage(from, { text: t.searching(text) })

    const id = Date.now().toString() + Math.floor(Math.random() * 1000)
    const search = text.includes("http") ? text : "ytsearch1:" + text

    try {
      await run([
        "-f", "best[height<=480][ext=mp4]/best[height<=480]/best",
        "--write-thumbnail",
        "--convert-thumbnails", "jpg",
        "--no-playlist",
        "-o", `song_${id}.%(ext)s`,
        search
      ])

      await run([
        "-x",
        "--audio-format", "mp3",
        "--no-playlist",
        "-o", `audio_${id}.%(ext)s`,
        search
      ])

      const files = fs.readdirSync(".")
      const thumb = files.find(f => f.startsWith(`song_${id}`) && f.endsWith(".jpg"))
      const video = files.find(f => f.startsWith(`song_${id}`) && (f.endsWith(".mp4") || f.endsWith(".webm") || f.endsWith(".mkv")))
      const audio = files.find(f => f.startsWith(`audio_${id}`) && f.endsWith(".mp3"))

      if (thumb) await sock.sendMessage(from, { image: fs.readFileSync(thumb), caption: t.thumb(text) })
      if (video) await sock.sendMessage(from, { video: fs.readFileSync(video), caption: t.video(text) })
      if (audio) await sock.sendMessage(from, { audio: fs.readFileSync(audio), mimetype: "audio/mpeg", fileName: text.slice(0, 60) + ".mp3" })

      await sock.sendMessage(from, { text: t.done })
    } catch (e) {
      console.log(e.message)
      await sock.sendMessage(from, { text: t.error })
    } finally {
      fs.readdirSync(".").forEach(f => {
        if (f.includes(`_${id}.`)) {
          try { fs.unlinkSync(f) } catch {}
        }
      })
    }
  })
}

startBot()
