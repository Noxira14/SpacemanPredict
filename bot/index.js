const TelegramBot = require("node-telegram-bot-api");
const dotenv = require("dotenv");
const { addRound, getAllRounds, clearRounds, getUserRole, createUser, setUserRole } = require("../db");
const { parseCsv, generateCsv } = require("../utils/csvHandler");
const { trainModel, predictNextMultiplier, getStats } = require("../ml");
const { runBacktest } = require("../ml/backtester");
const fs = require("fs");
const path = require("path");

dotenv.config();

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const bot = new TelegramBot(TOKEN, { polling: true });

const ADMIN_ID = process.env.ADMIN_TELEGRAM_ID; // Set your Telegram User ID as admin in .env

// Middleware untuk memeriksa peran pengguna
const checkRole = (roleRequired) => async (msg, match, next) => {
    const userId = msg.from.id;
    let user = await getUserRole(userId);
    if (!user) {
        await createUser(userId);
        user = await getUserRole(userId);
    }

    if (roleRequired.includes(user)) {
        return next();
    } else {
        bot.sendMessage(userId, "Maaf, Anda tidak memiliki izin untuk menggunakan perintah ini.");
    }
};

// Disclaimer umum
const disclaimer = "Untuk Ibra saja. Hanya untuk tujuan edukasi. Tidak dijamin. Jangan gunakan pada permainan uang sungguhan.";

// Perintah /start
bot.onText(/\/start/, async (msg) => {
    const userId = msg.from.id;
    await createUser(userId); // Pastikan user terdaftar
    bot.sendMessage(userId, `Selamat datang di Spaceman Predict Bot!\n\n${disclaimer}\n\nGunakan /help untuk melihat daftar perintah.`);
});

// Perintah /help
bot.onText(/\/help/, async (msg) => {
    const userId = msg.from.id;
    const userRole = await getUserRole(userId);
    let helpMessage = "Daftar perintah:\n";

    if (userRole === "admin") {
        helpMessage += "/start - Informasi awal & disclaimer\n";
        helpMessage += "/help - Daftar perintah\n";
        helpMessage += "/add <multiplier> - Tambahkan satu ronde manual (contoh /add 1.75)\n";
        helpMessage += "/import - Kirim file CSV (format: timestamp,multiplier) sebagai document untuk diimpor\n";
        helpMessage += "/export - Kirim CSV dari DB\n";
        helpMessage += "/train [threshold] [lookback] - Latih model (default threshold=2.0, lookback=10)\n";
        helpMessage += "/predict - Prediksi probabilitas next >= threshold berdasarkan model & history terakhir\n";
        helpMessage += "/stats [N] - Statistik N ronde terakhir (default 200)\n";
        helpMessage += "/backtest [prob_threshold] [bet] - Jalankan backtest sederhana dan kirim ringkasan + grafik PnL\n";
        helpMessage += "/clear - Hapus DB (konfirmasi dua langkah)\n";
        helpMessage += "/setadmin <user_id> - Tetapkan pengguna sebagai admin\n";
        helpMessage += "/removeadmin <user_id> - Hapus peran admin dari pengguna\n";
    } else {
        helpMessage += "/start - Informasi awal & disclaimer\n";
        helpMessage += "/help - Daftar perintah\n";
        helpMessage += "/predict - Prediksi probabilitas next >= threshold berdasarkan model & history terakhir\n";
        helpMessage += "/stats [N] - Statistik N ronde terakhir (default 200)\n";
    }
    bot.sendMessage(userId, helpMessage);
});

// Perintah /add (Admin Only)
bot.onText(/\/add (\d+\.?\d*)/, checkRole(["admin"]), async (msg, match) => {
    const userId = msg.from.id;
    const multiplier = parseFloat(match[1]);
    if (isNaN(multiplier)) {
        return bot.sendMessage(userId, "Format salah. Gunakan /add <multiplier>, contoh: /add 1.75");
    }
    const ts = new Date().toISOString();
    addRound(ts, multiplier);
    bot.sendMessage(userId, `Multiplier ${multiplier} berhasil ditambahkan. ${disclaimer}`);
});

// Perintah /import (Admin Only)
bot.onText(/\/import/, checkRole(["admin"]), async (msg) => {
    const userId = msg.from.id;
    bot.sendMessage(userId, "Silakan kirim file CSV Anda (format: timestamp,multiplier) sebagai dokumen.");
});

bot.on("document", checkRole(["admin"]), async (msg) => {
    const userId = msg.from.id;
    if (msg.document && msg.document.mime_type === "text/csv") {
        bot.sendMessage(userId, "Memproses file CSV Anda...");
        const fileId = msg.document.file_id;
        const fileLink = await bot.getFileLink(fileId);

        try {
            const response = await fetch(fileLink);
            const csvString = await response.text();
            const rounds = await parseCsv(csvString);
            addRoundsBatch(rounds);
            bot.sendMessage(userId, `Berhasil mengimpor ${rounds.length} ronde dari CSV. ${disclaimer}`);
        } catch (error) {
            bot.sendMessage(userId, `Gagal mengimpor CSV: ${error.message}. Pastikan format benar (timestamp,multiplier).`);
        }
    } else {
        bot.sendMessage(userId, "Mohon kirimkan file dalam format CSV.");
    }
});

// Perintah /export (Admin Only)
bot.onText(/\/export/, checkRole(["admin"]), async (msg) => {
    const userId = msg.from.id;
    try {
        const rounds = getAllRounds();
        if (rounds.length === 0) {
            return bot.sendMessage(userId, "Tidak ada data ronde untuk diekspor.");
        }
        const csvString = await generateCsv(rounds);
        const filePath = path.join(__dirname, "..", "data", "rounds_export.csv");
        fs.writeFileSync(filePath, csvString);
        bot.sendDocument(userId, filePath, { caption: `Data ronde Anda. ${disclaimer}` });
    } catch (error) {
        bot.sendMessage(userId, `Gagal mengekspor data: ${error.message}`);
    }
});

// Perintah /clear (Admin Only, dengan konfirmasi)
const clearConfirmation = {}; // Untuk menyimpan status konfirmasi
bot.onText(/\/clear/, checkRole(["admin"]), async (msg) => {
    const userId = msg.from.id;
    clearConfirmation[userId] = true;
    bot.sendMessage(userId, "Anda yakin ingin menghapus semua data ronde? Ketik /confirm_clear untuk melanjutkan atau perintah lain untuk membatalkan.");
});

bot.onText(/\/confirm_clear/, checkRole(["admin"]), async (msg) => {
    const userId = msg.from.id;
    if (clearConfirmation[userId]) {
        clearRounds();
        delete clearConfirmation[userId];
        bot.sendMessage(userId, `Semua data ronde telah dihapus. ${disclaimer}`);
    } else {
        bot.sendMessage(userId, "Tidak ada permintaan penghapusan yang tertunda. Gunakan /clear terlebih dahulu.");
    }
});

// Reset konfirmasi jika user mengetik perintah lain
bot.on("message", (msg) => {
    const userId = msg.from.id;
    if (clearConfirmation[userId] && !msg.text.startsWith("/confirm_clear") && !msg.text.startsWith("/clear")) {
        delete clearConfirmation[userId];
        bot.sendMessage(userId, "Penghapusan dibatalkan.");
    }
});

// Perintah /train (Admin Only)
bot.onText(/\/train(?: (\d+\.?\d*))?(?: (\d+))?/, checkRole(["admin"]), async (msg, match) => {
    const userId = msg.from.id;
    const threshold = parseFloat(match[1]) || 2.0;
    const lookback = parseInt(match[2]) || 10;

    bot.sendMessage(userId, "Processing training... Ini mungkin memakan waktu beberapa saat.");
    try {
        const result = await trainModel(threshold, lookback);
        bot.sendMessage(userId, `Pelatihan model selesai: ${JSON.stringify(result)}. ${disclaimer}`);
    } catch (error) {
        bot.sendMessage(userId, `Gagal melatih model: ${error.message}`);
    }
});

// Perintah /predict (Admin & User)
bot.onText(/\/predict/, checkRole(["admin", "user"]), async (msg) => {
    const userId = msg.from.id;
    bot.sendMessage(userId, "Processing prediction...");
    try {
        const prediction = await predictNextMultiplier();
        bot.sendMessage(userId, `Prediksi: ${prediction.prediction} dengan kepercayaan ${prediction.confidence}. ${disclaimer}`);
    } catch (error) {
        bot.sendMessage(userId, `Gagal mendapatkan prediksi: ${error.message}`);
    }
});

// Perintah /stats (Admin & User)
bot.onText(/\/stats(?: (\d+))?/, checkRole(["admin", "user"]), async (msg, match) => {
    const userId = msg.from.id;
    const n = parseInt(match[1]) || 200;

    bot.sendMessage(userId, `Mendapatkan statistik untuk ${n} ronde terakhir...`);
    try {
        const stats = await getStats(n);
        bot.sendMessage(userId, `Statistik (${n} ronde): Rata-rata: ${stats.average}, Max: ${stats.max}, Min: ${stats.min}. ${disclaimer}`);
    } catch (error) {
        bot.sendMessage(userId, `Gagal mendapatkan statistik: ${error.message}`);
    }
});

// Perintah /backtest (Admin Only)
bot.onText(/\/backtest(?: (\d+\.?\d*))?(?: (\d+\.?\d*))?/, checkRole(["admin"]), async (msg, match) => {
    const userId = msg.from.id;
    const prob_threshold = parseFloat(match[1]) || 0.5;
    const bet = parseFloat(match[2]) || 10;

    bot.sendMessage(userId, "Processing backtest... Ini mungkin memakan waktu beberapa saat.");
    try {
        const results = await runBacktest(prob_threshold, bet);
        let summaryMessage = `Hasil Backtest:\n`;
        summaryMessage += `Bankroll Awal: ${results.summary.initialBankroll}\n`;
        summaryMessage += `Bankroll Akhir: ${results.summary.finalBankroll}\n`;
        summaryMessage += `Profit: ${results.summary.profit}\n`;
        summaryMessage += `Total Trades: ${results.summary.totalTrades}\n`;
        summaryMessage += `Wins: ${results.summary.wins}\n`;
        summaryMessage += `Losses: ${results.summary.losses}\n`;
        summaryMessage += `Max Drawdown: ${results.summary.maxDrawdown}\n`;
        summaryMessage += `Longest Losing Streak: ${results.summary.longestLosingStreak}\n\n${disclaimer}`;

        bot.sendMessage(userId, summaryMessage);

        // Asumsi pnlGraph adalah base64 encoded PNG data
        // Dalam implementasi nyata, Anda mungkin perlu menyimpan gambar ke file dan mengirimkannya
        // Untuk saat ini, kita hanya akan mengirim pesan teks.
                if (results.pnlGraph) {
            const imageBuffer = Buffer.from(results.pnlGraph, 'base64');
            const imagePath = path.join(__dirname, "..", "data", `backtest_pnl_${userId}.png`);
            fs.writeFileSync(imagePath, imageBuffer);
            bot.sendPhoto(userId, imagePath, { caption: `Grafik PnL. ${disclaimer}` });
        }

    } catch (error) {
        bot.sendMessage(userId, `Gagal menjalankan backtest: ${error.message}`);
    }
});

// Perintah /setadmin (Admin Only)
bot.onText(/\/setadmin (\d+)/, checkRole(["admin"]), async (msg, match) => {
    const userId = msg.from.id;
    const targetUserId = parseInt(match[1]);
    if (isNaN(targetUserId)) {
        return bot.sendMessage(userId, "Format salah. Gunakan /setadmin <user_id>");
    }
    await createUser(targetUserId); // Pastikan user ada
    await setUserRole(targetUserId, "admin");
    bot.sendMessage(userId, `Pengguna ${targetUserId} sekarang adalah admin. ${disclaimer}`);
});

// Perintah /removeadmin (Admin Only)
bot.onText(/\/removeadmin (\d+)/, checkRole(["admin"]), async (msg, match) => {
    const userId = msg.from.id;
    const targetUserId = parseInt(match[1]);
    if (isNaN(targetUserId)) {
        return bot.sendMessage(userId, "Format salah. Gunakan /removeadmin <user_id>");
    }
    if (String(targetUserId) === String(ADMIN_ID)) {
        return bot.sendMessage(userId, "Anda tidak dapat menghapus peran admin dari diri sendiri.");
    }
    await createUser(targetUserId); // Pastikan user ada
    await setUserRole(targetUserId, "user");
    bot.sendMessage(userId, `Pengguna ${targetUserId} sekarang adalah user biasa. ${disclaimer}`);
});

// Error handling
bot.on("polling_error", (msg) => console.error(msg));

console.log("Telegram bot started...");

module.exports = bot;

