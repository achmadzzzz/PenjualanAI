# SynthAl Digital — Manajemen Penjualan Akun Shopee & Auto-Notifikasi

Aplikasi web manajemen penjualan akun patungan (1 Admin Induk → maksimal 5 Slot User) dengan kalkulasi modal + PPN, potongan Shopee, filter periode bulan/tahun, perpanjang 1-klik (+1 Bulan) & riwayat transaksi, catatan/status klaim garansi per slot, ekspor CSV, serta sinkronisasi Google Sheets + auto-notifikasi email/WhatsApp.

Aplikasi ini dirancang **zero-build** menggunakan arsitektur **Classic Script Modular** (`window.SynthAl` namespace) sehingga dapat langsung dibuka lewat `file://` (tanpa error CORS ES Module) maupun disajikan lewat HTTP server statis.

---

## Struktur Folder & Tanggung Jawab Modul

```text
synthal-digital/
├── index.html            # Markup HTML utama, referensi CSS & urutan skrip JS
├── README.md             # Panduan engineer (dokumen ini)
├── css/
│   ├── tokens.css        # Design tokens (:root), CSS reset, utilitas ikon/spin, & toast
│   ├── layout.css        # Login view, sticky navbar, layout utama, KPI cards, period bar, alert banner, toolbar
│   ├── components.css    # Tombol, form, badge/chip, tree view grup & slot, semua modal
│   └── responsive.css    # Media queries responsif (<= 1024px, <= 640px, <= 379px)
├── js/
│   ├── config.js         # App.config (konstanta, STORAGE_KEYS, CLAIM_STATUS_META) & App.storage (safe localStorage)
│   ├── utils.js          # App.utils (helper tanggal, formatRupiah, escape/highlight HTML, validator, generator ID, toast)
│   ├── gas-script.js     # App.GAS_SCRIPT_CODE (string Code.gs untuk fitur Salin Kode di modal Sheets)
│   ├── state.js          # App.state (state terpusat) & App.store (data demo, normalizer, seeding, load/save/sync)
│   ├── finance.js        # App.finance (kalkulasi slot/grup/periode, status expired, alert WA, renewSlotOneClick)
│   ├── sheets.js         # App.sheets (updateConnectionBadge, pullFromGoogleSheets, pushToGoogleSheets, runNotifCheckViaSheets)
│   ├── ui-dashboard.js   # App.ui (populatePeriodYearOptions, renderPeriodBar, renderStats, renderAlertBanner, renderTree, renderAll)
│   ├── ui-modals.js      # App.modals (modal Grup, Slot User, Sheets, Konfirmasi, Riwayat Transaksi)
│   ├── export.js         # App.exporter (exportToCSV, exportTransactionsToCSV)
│   ├── auth.js           # App.auth (showLoginError, showLoginView, showAppView, performLogin)
│   └── app.js            # Event delegation, form listeners (initEvents), & bootstrap()
└── gas/
    └── Code.gs           # Kode backend Google Apps Script siap deploy ke Google Sheets
```

---

## Cara Menjalankan Secara Lokal

1. **Langsung di Browser (`file://`)**:
   Buka `synthal-digital/index.html` langsung di Chrome/Edge/Firefox.
2. **Atau via HTTP Server Statis**:
   ```bash
   npx serve synthal-digital
   # atau
   python3 -m http.server 8080 --directory synthal-digital
   ```
3. **Login Demo**:
   - Username: `admin`
   - Password: `admin123` (atau klik tombol **Masuk Cepat Demo**).

---

## Catatan State & Penyimpanan (`window.SynthAl`)

- Seluruh modul membungkus kode dalam IIFE `(function (App) { ... })(window.SynthAl = window.SynthAl || {});`.
- State runtime tersimpan di `window.SynthAl.state` (`groups`, `transactions`, `notifConfig`, filter periode, dll.).
- Persistence lokal menggunakan `localStorage` dengan fallback `memoryStorage` jika `localStorage` diblokir oleh browser/iframe:
  - `synthal_digital_groups_v8`: Daftar grup & 5 slot user.
  - `synthal_digital_transactions_v8`: Riwayat transaksi (`Baru` & `Perpanjang`).
  - `synthal_digital_notif_config_v8`: Pengaturan WA Admin, reminder H-hari, Fonnte token, & default fee Shopee.
  - `synthal_digital_sheets_url_v8` & `synthal_digital_autosync_v8`: URL Web App Google Sheets & status Auto-Sync.

---

## Deploy Backend Google Apps Script (`gas/Code.gs`)

1. Buka Google Sheets → **Ekstensi > Apps Script**.
2. Salin isi `gas/Code.gs` (atau salin langsung dari tab **Skrip Code.gs** di modal pengaturan aplikasi) dan simpan.
3. Klik **Terapkan > Deployment baru** → pilih **Aplikasi web** (Jalankan sebagai: **Saya**, Yang memiliki akses: **Siapa saja**).
4. Tempel URL `/exec` ke modal **Pengaturan Google Sheets & Auto-Notif** di aplikasi.
5. (Opsional) Jalankan fungsi `setupTriggerJam` di Apps Script Editor untuk mengaktifkan pengecekan notifikasi otomatis setiap 15 menit (mengirim mulai jam 09:00 WIB).
6. Pastikan setiap perubahan pada `gas/Code.gs` juga disinkronkan ke `js/gas-script.js`.
