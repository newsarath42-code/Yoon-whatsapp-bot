const { makeWASocket, useMultiFileAuthState, DisconnectReason } = require("@whiskeysockets/baileys")
const pino = require("pino")
const fs = require("fs")
const path = require("path")
const { execFile } = require("child_process")

const AUTH_DIR = process.env.AUTH_DIR || "auth"
const USERS_FILE = path.join(AUTH_DIR, "users.json")

let pairingRequested = false

const TEXT = {
  welcome: `┌──── 💖 YOON BOT 💖 ────┐
│
│  ✨ Hello! ✨
│  Welcome to YOON BOT 🫶
│
└────────────────────┘

🌸 Please choose your language 🌸

🇬🇧 1 - English
🇱🇰 2 - සිංහල

💌 Reply with *1* or *2*

┌──── 💖 YOON BOT 💖 ────┐
│
│  ✨ ආයුබෝවන්! ✨
│  YOON BOT එකට සාදරයෙන්
│  පිළිගන්නවා 🫶💖
│
└────────────────────┘

🌸 ඔයාගේ භාෂාව තෝරන්න 🌸

🇬🇧 1 - English
🇱🇰 2 - සිංහල

💌 *1* හෝ *2* කියලා එවන්න`,

  en: {
    selected: `┌──── ✨ ────┐
│  Yay! 🎉
│  Language set to *English* 🇬🇧
└────────────┘

💖 Now send me any song name or YouTube link!
🎵 I will bring Video + Audio + Thumbnail for you! 🫶`,
    searching: (s) => `✨ Wait... 💖

🔍 Searching for '${s}'...

🎬 Video... 🎵 Audio... 🖼️ Thumbnail...
⏳ All three are coming! 🫶✨`,
    thumb: `🖼️✨ Here is your lovely Thumbnail! 💖`,
    video: `🎬✨ Here is your Video! Enjoy! 💖
~ YOON BOT 🫶`,
    done: `┌──── 💖 ────┐
│  Done! 🎉
│  Enjoy your song! 🎧💖
│  With love - YOON BOT 🫶
└────────────┘`,
    error: `🥺 Sorry, I couldn't find that 💖

💌 Please try another song name or YouTube link!`
  },

  si: {
    selected: `┌──── ✨ ────┐
│  යායි! 🎉
│  *සිංහල* තෝරා ඇත 🇱🇰
└────────────┘

💖 දැන් ඕනෑම සිංදුවක නමක් හෝ YouTube ලින්ක් එකක් එවන්න!
🎵 වීඩියෝ + ඕඩියෝ + Thumbnail තුනම ගෙනත් දෙන්නම්! 🫶`,
    searching: (s) => `✨ ඉන්නකෝ... 💖

🔍 '${s}' හොයනවා...

🎬 වීඩියෝ... 🎵 සිංදුව... 🖼️ Thumbnail...
⏳ තුනම එනවා! 🫶✨`,
    thumb: `🖼️✨ මෙන්න ඔයාගේ ලස්සන Thumbnail එක! 💖`,
    video: `🎬✨ මෙන්න ඔයාගේ වීඩියෝව! රස විඳින්න! 💖
~ YOON BOT 🫶`,
    done: `┌──── 💖 ────┐
│  ඉවරයි! 🎉
│  සිංදුව රස විඳින්න! 🎧💖
│  ආදරෙන් - YOON BOT 🫶
└────────────┘`,
    error: `🥺 සමාවෙන්න, ඒක හොයාගන්න බැරි වුණා 💖

💌 වෙනත් සිංදුවක නමක් හෝ YouTube ලින්ක් එකක් එවන්න!`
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
        console.log("Logged out. AUTH_DIR eka aluth folder ekakata maru karala redeploy karanna.")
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
          console.log("rate-overlimit nam aaye redeploy karanna epa, paya 2-3k inna.")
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
      await sock.sendMessage(from, { text: TEXT.welcome })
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
      await sock.sendMessage(from, { text: TEXT.welcome })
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

      if (thumb) await sock.sendMessage(from, { image: fs.readFileSync(thumb), caption: t.thumb })
      if (video) await sock.sendMessage(from, { video: fs.readFileSync(video), caption: t.video })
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
