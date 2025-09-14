


# Spaceman Predict Bot

## Bot Telegram dan Backend API untuk Analisis Multiplier

Selamat datang di dokumentasi proyek Spaceman Predict Bot. Proyek ini bertujuan untuk mengembangkan bot Telegram dan API backend yang komprehensif untuk mengumpulkan data multiplier, melatih model statistik/Machine Learning (ML), melakukan backtest strategi, dan menyajikan hasil analisis secara visual dan terstruktur. Bot ini dirancang dengan fitur kontrol akses berbasis peran (Role-Based Access Control - RBAC) untuk membedakan fungsionalitas antara pengguna Admin dan User biasa, memastikan keamanan dan relevansi fitur bagi setiap peran.

Proyek ini dikembangkan dengan fokus pada fungsionalitas 100% dan kemudahan penggunaan, sambil tetap menekankan tujuan edukasi dan disclaimer yang jelas di setiap output. Dengan Node.js sebagai fondasi, proyek ini memanfaatkan berbagai pustaka dan teknologi modern untuk memberikan solusi yang kuat dan fleksibel untuk analisis data multiplier.



## 1. Instalasi

Untuk menjalankan proyek ini secara lokal, ikuti langkah-langkah berikut:

### 1.1. Prasyarat
Pastikan Anda memiliki perangkat lunak berikut terinstal di sistem Anda:
*   Node.js (versi 18 atau lebih baru)
*   npm atau Yarn (npm direkomendasikan)
*   Git
*   Docker (opsional, untuk deployment)

### 1.2. Kloning Repositori
```bash
git clone https://github.com/IbraDecode/spaceman-predict-bot.git # (Asumsi repositori ini akan dibuat)
cd spaceman-predict-bot
```

### 1.3. Instalasi Dependensi
```bash
npm install
```

### 1.4. Konfigurasi Lingkungan
Buat file `.env` di direktori root proyek berdasarkan contoh `.env.example` (atau langsung edit `.env` yang sudah ada) dan isi variabel-variabel berikut:

```
TELEGRAM_BOT_TOKEN=YOUR_TELEGRAM_BOT_TOKEN
ADMIN_TELEGRAM_ID=YOUR_TELEGRAM_ADMIN_ID
DB_PATH=./data/spaceman_predict.db
PORT=3000
ADMIN_API_TOKEN=ibra_admin_token
USER_API_TOKEN=user_token
```

*   `TELEGRAM_BOT_TOKEN`: Token bot Telegram Anda, dapat diperoleh dari BotFather.
*   `ADMIN_TELEGRAM_ID`: ID pengguna Telegram Anda (sebagai admin). Anda bisa mendapatkan ID ini dari bot seperti `@userinfobot`.
*   `DB_PATH`: Jalur ke file database SQLite. Defaultnya adalah `./data/spaceman_predict.db`.
*   `PORT`: Port untuk API backend. Defaultnya adalah `3000`.
*   `ADMIN_API_TOKEN`: Token API rahasia untuk akses admin ke API backend.
*   `USER_API_TOKEN`: Token API rahasia untuk akses user biasa ke API backend.

### 1.5. Inisialisasi Database
Database akan otomatis diinisialisasi saat server Node.js pertama kali dijalankan. Pastikan direktori `data` ada di root proyek (`mkdir data`).



## 2. Penggunaan

Proyek ini terdiri dari dua komponen utama: Telegram Bot dan Backend API. Keduanya dapat dijalankan secara terpisah atau bersamaan.

### 2.1. Menjalankan Backend API
API backend menyediakan endpoint untuk interaksi programatik, seperti mengimpor/mengekspor data, melatih model, dan menjalankan backtest. Untuk menjalankannya:

```bash
node server.js
```

Server akan berjalan di port yang ditentukan dalam file `.env` (default: `3000`). Anda dapat mengakses API melalui `http://localhost:3000/api`.

### 2.2. Menjalankan Telegram Bot
Bot Telegram adalah antarmuka utama bagi pengguna untuk berinteraksi dengan sistem. Untuk menjalankannya:

```bash
node bot/index.js
```

Bot akan mulai polling untuk pesan baru dari Telegram. Pastikan `TELEGRAM_BOT_TOKEN` dan `ADMIN_TELEGRAM_ID` di `.env` telah dikonfigurasi dengan benar.

### 2.3. Perintah Telegram
Berikut adalah daftar perintah utama yang dapat digunakan dengan bot Telegram:

#### Perintah Umum (Admin & User):
*   `/start`: Mendapatkan pesan selamat datang dan disclaimer.
*   `/help`: Menampilkan daftar perintah yang tersedia sesuai dengan peran pengguna.
*   `/predict`: Mendapatkan prediksi probabilitas multiplier berikutnya berdasarkan model yang telah dilatih.
*   `/stats [N]`: Menampilkan statistik (rata-rata, max, min, std dev, median) untuk N ronde terakhir (default 200).

#### Perintah Admin (Hanya Admin):
*   `/add <multiplier>`: Menambahkan satu ronde multiplier secara manual (contoh: `/add 1.75`).
*   `/import`: Meminta pengguna untuk mengirim file CSV berisi data multiplier. Bot akan memproses dan menyimpannya ke database.
*   `/export`: Mengekspor semua data multiplier yang tersimpan dalam database ke file CSV.
*   `/train [threshold] [lookback]`: Melatih model ML/statistik. `threshold` (default 2.0) adalah target multiplier, dan `lookback` (default 10) adalah jumlah ronde sebelumnya yang digunakan sebagai fitur.
*   `/backtest [prob_threshold] [bet]`: Menjalankan simulasi backtest strategi. `prob_threshold` (default 0.5) adalah probabilitas minimum untuk menempatkan taruhan, dan `bet` (default 10) adalah jumlah taruhan per ronde.
*   `/clear`: Memulai proses penghapusan semua data ronde dari database. Membutuhkan konfirmasi dengan `/confirm_clear`.
*   `/setadmin <user_id>`: Memberikan peran admin kepada pengguna Telegram dengan `user_id` tertentu.
*   `/removeadmin <user_id>`: Menghapus peran admin dari pengguna Telegram dengan `user_id` tertentu.

### 2.4. Akses API Backend
Endpoint API dapat diakses menggunakan token otentikasi yang ditentukan dalam file `.env` (`ADMIN_API_TOKEN` atau `USER_API_TOKEN`).

#### Contoh Penggunaan API (dengan `curl`):

**Mendapatkan Prediksi (User/Admin):**
```bash
curl -H "Authorization: Bearer user_token" http://localhost:3000/api/predict
```

**Mengimpor CSV (Admin Only):**
```bash
curl -X POST -H "Authorization: Bearer ibra_admin_token" -H "Content-Type: text/csv" --data-binary "@path/to/your/file.csv" http://localhost:3000/api/import
```

**Menjalankan Training (Admin Only):**
```bash
curl -X POST -H "Authorization: Bearer ibra_admin_token" -H "Content-Type: application/json" -d '{"threshold": 2.0, "lookback": 15}' http://localhost:3000/api/train
```

Pastikan untuk mengganti `user_token` dan `ibra_admin_token` dengan nilai yang sesuai dari file `.env` Anda, dan `path/to/your/file.csv` dengan jalur file CSV yang benar.


## 3. Struktur Proyek

```
spaceman_predict_bot/
├── api/                  # Modul untuk Express REST API
│   └── index.js          # Definisi endpoint API dan middleware
├── bot/                  # Modul untuk Telegram Bot handlers
│   └── index.js          # Logika bot Telegram dan penanganan perintah
├── config/               # Penanganan konfigurasi (misalnya, variabel lingkungan)
├── db/                   # Modul akses database (SQLite)
│   └── index.js          # Inisialisasi DB, fungsi CRUD untuk rounds, users, runs
├── data/                 # Direktori untuk file database SQLite dan output CSV/grafik
├── ml/                   # Modul untuk fitur ML/statistik
│   ├── index.js          # Logika pelatihan model, prediksi, dan statistik
│   └── backtester.js     # Logika untuk menjalankan backtest strategi dan pembuatan grafik PnL
├── utils/                # Fungsi utilitas umum
│   └── csvHandler.js     # Fungsi untuk parsing dan generate CSV
├── .env                  # File konfigurasi variabel lingkungan
├── package.json          # Metadata proyek dan daftar dependensi
├── package-lock.json     # Catatan dependensi yang tepat
├── server.js             # Entry point untuk Express REST API
└── README.md             # Dokumentasi proyek
```



## 4. Disclaimer

**PENTING:** Bot ini dikembangkan **hanya untuk tujuan edukasi dan analisis oleh Ibra Decode**. Ini tidak dimaksudkan untuk digunakan dalam permainan uang sungguhan atau untuk tujuan finansial lainnya. Tidak ada jaminan akurasi atau profitabilitas dari prediksi atau strategi yang dihasilkan oleh bot ini. Pengembang tidak bertanggung jawab atas kerugian atau kerusakan yang mungkin timbul dari penggunaan bot ini. Selalu gunakan dengan bijak dan pahami risikonya.

Setiap output dari bot ini akan selalu menyertakan disclaimer ini: "Untuk Ibra saja. Hanya untuk tujuan edukasi. Tidak dijamin. Jangan gunakan pada permainan uang sungguhan."


