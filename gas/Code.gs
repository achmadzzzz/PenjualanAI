// ==========================================================================
// SynthAl Digital — Google Apps Script Backend (Code.gs)
// Database Sheets (24 Kolom A:X) + Riwayat Transaksi + Email Anti-Spam + WA
// Jadwal: Cek tiap 15 menit, kirim otomatis jika >= 09:00 WIB & belum terkirim
// ==========================================================================
const DATA_SHEET = 'SynthAl_Data';
const TRX_SHEET = 'SynthAl_Transaksi';
const CONFIG_SHEET = 'SynthAl_Config';
const LOG_SHEET = 'SynthAl_NotifLog';
const TIMEZONE = 'Asia/Jakarta';

const DEFAULT_CONFIG = {
  waAdmin: '6285172050529',
  reminderDays: 7,
  fonnteToken: '',
  brandName: 'SynthAl Digital',
  defaultShopeeFeePercent: 0.5,
  defaultShopeeFixedFee: 0
};

const DATA_HEADERS = [
  'GroupID', 'NamaPaket', 'EmailAdmin', 'TglAktifGrup',
  'ModalDasar', 'PPNPercent', 'NominalPPN', 'TotalModalPlusPPN',
  'SlotKe', 'EmailPembeli', 'DurasiBulan', 'TglAktifUser',
  'TglBerakhirUser', 'NominalBayar', 'UpdatedAt',
  'UsernameShopee', 'NoPesanan', 'PotonganShopeePercent',
  'BiayaTetapShopeeRp', 'PotonganShopeeRp', 'DanaBersih',
  'StatusGaransi', 'CatatanSlot', 'JumlahPerpanjang'
];

const TRX_HEADERS = [
  'TrxID', 'Tanggal', 'Tipe', 'GroupID', 'NamaPaket',
  'SlotKe', 'EmailPembeli', 'UsernameShopee', 'NoPesanan',
  'DurasiBulan', 'TglMulai', 'TglBerakhir',
  'OmzetKotor', 'PotonganShopeeRp', 'DanaBersih', 'Catatan'
];

function getOrCreateSheet(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (headers && headers.length) {
      sheet.appendRow(headers);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
  }
  return sheet;
}

function readConfig() {
  const sheet = getOrCreateSheet(CONFIG_SHEET, ['Key', 'Value']);
  const values = sheet.getDataRange().getValues();
  const cfg = {
    waAdmin: DEFAULT_CONFIG.waAdmin,
    reminderDays: DEFAULT_CONFIG.reminderDays,
    fonnteToken: DEFAULT_CONFIG.fonnteToken,
    brandName: DEFAULT_CONFIG.brandName,
    defaultShopeeFeePercent: DEFAULT_CONFIG.defaultShopeeFeePercent,
    defaultShopeeFixedFee: DEFAULT_CONFIG.defaultShopeeFixedFee
  };
  for (let i = 1; i < values.length; i++) {
    const k = String(values[i][0] || '').trim();
    const v = values[i][1];
    if (k === 'waAdmin' && v !== '') cfg.waAdmin = String(v).trim();
    if (k === 'reminderDays' && v !== '') cfg.reminderDays = Number(v) || 7;
    if (k === 'fonnteToken') cfg.fonnteToken = String(v || '').trim();
    if (k === 'brandName' && v !== '') cfg.brandName = String(v).trim();
    if (k === 'defaultShopeeFeePercent' && v !== '') cfg.defaultShopeeFeePercent = Number(v);
    if (k === 'defaultShopeeFixedFee' && v !== '') cfg.defaultShopeeFixedFee = Number(v);
  }
  if (isNaN(cfg.defaultShopeeFeePercent)) cfg.defaultShopeeFeePercent = 0.5;
  if (isNaN(cfg.defaultShopeeFixedFee)) cfg.defaultShopeeFixedFee = 0;
  return cfg;
}

function writeConfig(cfg) {
  const sheet = getOrCreateSheet(CONFIG_SHEET, ['Key', 'Value']);
  sheet.clearContents();
  const feePct = cfg.defaultShopeeFeePercent !== undefined ? Number(cfg.defaultShopeeFeePercent) : (cfg.defaultShopeeFee !== undefined ? Number(cfg.defaultShopeeFee) : 0.5);
  const feeFix = cfg.defaultShopeeFixedFee !== undefined ? Number(cfg.defaultShopeeFixedFee) : (cfg.defaultShopeeFixed !== undefined ? Number(cfg.defaultShopeeFixed) : 0);
  const rows = [
    ['Key', 'Value'],
    ['waAdmin', String(cfg.waAdmin || '').trim()],
    ['reminderDays', Number(cfg.reminderDays) || 7],
    ['fonnteToken', String(cfg.fonnteToken || '').trim()],
    ['brandName', String(cfg.brandName || 'SynthAl Digital').trim()],
    ['defaultShopeeFeePercent', isNaN(feePct) ? 0.5 : feePct],
    ['defaultShopeeFixedFee', isNaN(feeFix) ? 0 : feeFix]
  ];
  sheet.getRange(1, 1, rows.length, 2).setValues(rows);
  sheet.getRange(1, 1, 1, 2).setFontWeight('bold');
}

function doGet(e) {
  try {
    if (e && e.parameter && e.parameter.action === 'runNotifCheck') {
      const summary = cekNotifikasiHarian(true);
      return ContentService
        .createTextOutput(JSON.stringify({ status: 'ok', summary: summary }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    const sheet = getOrCreateSheet(DATA_SHEET, DATA_HEADERS);
    const values = sheet.getDataRange().getValues();
    const cfg = readConfig();
    const groupsMap = {};
    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      const groupId = String(row[0] || '').trim();
      if (!groupId) continue;
      if (!groupsMap[groupId]) {
        groupsMap[groupId] = {
          id: groupId,
          packageName: String(row[1] || '').trim(),
          adminEmail: String(row[2] || '').trim(),
          tglAktif: formatDateCell(row[3]),
          basePrice: Number(row[4]) || 0,
          ppnPercent: row[5] === '' || row[5] === null || row[5] === undefined ? 11 : Number(row[5]),
          expanded: true,
          users: [null, null, null, null, null]
        };
      }
      const slotNum = parseInt(row[8], 10);
      const userEmail = String(row[9] || '').trim();
      if (slotNum >= 1 && slotNum <= 5 && userEmail) {
        const durasi = parseInt(row[10], 10);
        const feePct = (row.length > 17 && row[17] !== '' && row[17] !== null && row[17] !== undefined) ? Number(row[17]) : cfg.defaultShopeeFeePercent;
        const feeFix = (row.length > 18 && row[18] !== '' && row[18] !== null && row[18] !== undefined) ? Number(row[18]) : cfg.defaultShopeeFixedFee;
        groupsMap[groupId].users[slotNum - 1] = {
          email: userEmail,
          durasiBulan: durasi >= 1 ? durasi : 1,
          tglAktif: formatDateCell(row[11]),
          amountPaid: Number(row[13]) || 0,
          shopeeUsername: row.length > 15 ? String(row[15] || '').trim() : '',
          shopeeOrderNo: row.length > 16 ? String(row[16] || '').trim() : '',
          shopeeFeePercent: isNaN(feePct) ? 0.5 : feePct,
          shopeeFixedFee: isNaN(feeFix) ? 0 : feeFix,
          claimStatus: row.length > 21 ? String(row[21] || '').trim() : '',
          notes: row.length > 22 ? String(row[22] || '').trim() : '',
          renewalCount: row.length > 23 ? (parseInt(row[23], 10) || 0) : 0
        };
      }
    }
    const groups = Object.keys(groupsMap).map(function(k) { return groupsMap[k]; });
    const trxSheet = getOrCreateSheet(TRX_SHEET, TRX_HEADERS);
    const trxValues = trxSheet.getDataRange().getValues();
    const transactions = [];
    for (let j = 1; j < trxValues.length; j++) {
      const tr = trxValues[j];
      const trxId = String(tr[0] || '').trim();
      if (!trxId) continue;
      transactions.push({
        id: trxId,
        tanggal: formatDateCell(tr[1]),
        tipe: String(tr[2] || 'baru').trim(),
        groupId: String(tr[3] || '').trim(),
        packageName: String(tr[4] || '').trim(),
        slotKe: parseInt(tr[5], 10) || 1,
        email: String(tr[6] || '').trim(),
        shopeeUsername: String(tr[7] || '').trim(),
        shopeeOrderNo: String(tr[8] || '').trim(),
        durasiBulan: parseInt(tr[9], 10) || 1,
        tglMulai: formatDateCell(tr[10]),
        tglBerakhir: formatDateCell(tr[11]),
        gross: Number(tr[12]) || 0,
        feeAmount: Number(tr[13]) || 0,
        net: Number(tr[14]) || 0,
        catatan: tr.length > 15 ? String(tr[15] || '').trim() : ''
      });
    }
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', groups: groups, transactions: transactions, config: cfg }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    if (payload.config && typeof payload.config === "object") {
      writeConfig(payload.config);
    }
    const groups = Array.isArray(payload.groups) ? payload.groups : null;
    if (groups) {
      const sheet = getOrCreateSheet(DATA_SHEET, DATA_HEADERS);
      const nowIso = new Date().toISOString();
      sheet.clearContents();
      const rows = [DATA_HEADERS];
      groups.forEach(function(g) {
        const basePrice = Number(g.basePrice !== undefined ? g.basePrice : g.packagePrice) || 0;
        const ppnPercent = g.ppnPercent !== undefined ? Number(g.ppnPercent) : 11;
        const ppnAmount = Math.round(basePrice * (ppnPercent / 100));
        const totalModal = basePrice + ppnAmount;
        const users = Array.isArray(g.users) ? g.users : [];
        for (let i = 0; i < 5; i++) {
          const u = users[i];
          const hasUser = Boolean(u && u.email);
          const dur = hasUser && u.durasiBulan ? Number(u.durasiBulan) : 1;
          const tglEnd = hasUser && u.tglAktif ? calcExpiry(u.tglAktif, dur) : "";
          const gross = hasUser && u.amountPaid ? Number(u.amountPaid) : 0;
          const feePct = hasUser && u.shopeeFeePercent !== undefined ? Number(u.shopeeFeePercent) : 0.5;
          const feeFix = hasUser && u.shopeeFixedFee !== undefined ? Math.max(0, Number(u.shopeeFixedFee) || 0) : 0;
          const totalFeeRp = hasUser ? (Math.round(gross * (feePct / 100)) + feeFix) : 0;
          const netRp = hasUser ? Math.max(0, gross - totalFeeRp) : 0;
          rows.push([
            g.id || '', g.packageName || '', g.adminEmail || '', g.tglAktif || '',
            basePrice, ppnPercent, ppnAmount, totalModal,
            i + 1, hasUser ? u.email : '', hasUser ? dur : '',
            hasUser && u.tglAktif ? u.tglAktif : '', hasUser ? tglEnd : '',
            gross, nowIso,
            hasUser && u.shopeeUsername ? u.shopeeUsername : '',
            hasUser && u.shopeeOrderNo ? u.shopeeOrderNo : '',
            hasUser ? feePct : '', hasUser ? feeFix : 0, totalFeeRp, netRp,
            hasUser && u.claimStatus ? u.claimStatus : '',
            hasUser && u.notes ? u.notes : '',
            hasUser && u.renewalCount ? Number(u.renewalCount) : 0
          ]);
        }
      });
      sheet.getRange(1, 1, rows.length, DATA_HEADERS.length).setValues(rows);
      sheet.getRange(1, 1, 1, DATA_HEADERS.length).setFontWeight('bold');
      if (rows.length > 1) {
        const n = rows.length - 1;
        sheet.getRange(2, 5, n, 1).setNumberFormat('"Rp"#,##0');
        sheet.getRange(2, 6, n, 1).setNumberFormat('0"%"');
        sheet.getRange(2, 7, n, 2).setNumberFormat('"Rp"#,##0');
        sheet.getRange(2, 11, n, 1).setNumberFormat('0" Bulan"');
        sheet.getRange(2, 12, n, 2).setNumberFormat('yyyy-mm-dd');
        sheet.getRange(2, 14, n, 1).setNumberFormat('"Rp"#,##0');
        sheet.getRange(2, 18, n, 1).setNumberFormat('0.0"%"');
        sheet.getRange(2, 19, n, 3).setNumberFormat('"Rp"#,##0');
      }
    }
    if (Array.isArray(payload.transactions)) {
      const trxSheet = getOrCreateSheet(TRX_SHEET, TRX_HEADERS);
      trxSheet.clearContents();
      const trxRows = [TRX_HEADERS];
      payload.transactions.forEach(function(t) {
        trxRows.push([
          t.id || '', t.tanggal || '', t.tipe || 'baru', t.groupId || '', t.packageName || '',
          Number(t.slotKe) || 1, t.email || '', t.shopeeUsername || '', t.shopeeOrderNo || '',
          Number(t.durasiBulan) || 1, t.tglMulai || '', t.tglBerakhir || '',
          Number(t.gross) || 0, Number(t.feeAmount) || 0, Number(t.net) || 0, t.catatan || ''
        ]);
      });
      trxSheet.getRange(1, 1, trxRows.length, TRX_HEADERS.length).setValues(trxRows);
      trxSheet.getRange(1, 1, 1, TRX_HEADERS.length).setFontWeight('bold');
      if (trxRows.length > 1) {
        trxSheet.getRange(2, 13, trxRows.length - 1, 3).setNumberFormat('"Rp"#,##0');
      }
    }
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', savedGroups: groups ? groups.length : 0 }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function setupTriggerJam() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function(t) {
    if (t.getHandlerFunction() === 'cekNotifikasiHarian') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('cekNotifikasiHarian')
    .timeBased()
    .everyMinutes(15)
    .create();
  Logger.log('Trigger cekNotifikasiHarian (tiap 15 menit, kirim jika >= 09:00 WIB) aktif!');
}

function formatTanggalId(dateStr) {
  const p = String(dateStr || '').split('-');
  if (p.length !== 3) return dateStr;
  const bln = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return Number(p[2]) + " " + (bln[Number(p[1]) - 1] || p[1]) + " " + p[0];
}

function sendEmailSafe(to, subject, body, htmlBody, brandName, replyTo) {
  const opts = { name: brandName || "SynthAl Digital" };
  if (htmlBody) opts.htmlBody = htmlBody;
  if (replyTo) opts.replyTo = replyTo;
  try {
    GmailApp.sendEmail(to, subject, body, opts);
  } catch (gmailErr) {
    MailApp.sendEmail({ to: to, subject: subject, body: body, htmlBody: htmlBody, name: opts.name, replyTo: replyTo });
  }
}

function cekNotifikasiHarian(ignoreTimeCheck) {
  const now = new Date();
  const currentHour = Number(Utilities.formatDate(now, TIMEZONE, 'H'));
  if (ignoreTimeCheck !== true && currentHour < 9) {
    return { date: Utilities.formatDate(now, TIMEZONE, 'yyyy-MM-dd'), skipped: true, emailsSent: 0, expiredCount: 0, waMessage: 'Belum jam 09:00 WIB.' };
  }
  const cfg = readConfig();
  const ownerEmail = Session.getEffectiveUser().getEmail();
  const dataSheet = getOrCreateSheet(DATA_SHEET, DATA_HEADERS);
  const logSheet = getOrCreateSheet(LOG_SHEET, ['Timestamp', 'Tanggal Log', 'Tipe Notifikasi', 'Nama Paket / Grup', 'Target (Email / WA)', 'Detail Pesan', 'Status']);
  const nowTimestamp = Utilities.formatDate(now, TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
  const todayStr = Utilities.formatDate(now, TIMEZONE, 'yyyy-MM-dd');
  const todayParts = todayStr.split('-');
  const todayDate = new Date(Number(todayParts[0]), Number(todayParts[1]) - 1, Number(todayParts[2]));

  const logValues = logSheet.getDataRange().getValues();
  const sentToday = {};
  for (let i = 1; i < logValues.length; i++) {
    const logDate = formatDateCell(logValues[i][1]);
    const logType = String(logValues[i][2] || '').trim();
    const logGroup = String(logValues[i][3] || '').trim();
    const logTarget = String(logValues[i][4] || '').trim();
    const logStatus = String(logValues[i][6] || '').trim().toUpperCase();
    if (logDate === todayStr && (logStatus === 'SENT' || logStatus === 'DELIVERED')) {
      if (logType === 'EMAIL') sentToday['EMAIL|' + logGroup + '|' + logTarget] = true;
      if (logType === 'WA_ADMIN' || logType === 'EMAIL_ADMIN') sentToday['WA_ADMIN_EXPIRED'] = true;
    }
  }

  const values = dataSheet.getDataRange().getValues();
  const expiredList = [];
  let emailsSent = 0;
  let waMessage = '';

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const groupId = String(row[0] || '').trim();
    const packageName = String(row[1] || 'Paket').trim();
    const adminEmail = String(row[2] || '').trim();
    const slotKe = row[8];
    const userEmail = String(row[9] || '').trim();
    const durasi = Number(row[10]) || 1;
    const tglEndStr = formatDateCell(row[12]);
    const shopeeUser = row.length > 15 ? String(row[15] || '').trim() : '';
    const orderNo = row.length > 16 ? String(row[16] || '').trim() : '';
    if (!userEmail || !tglEndStr) continue;
    const ep = tglEndStr.split('-');
    if (ep.length !== 3) continue;
    const expDate = new Date(Number(ep[0]), Number(ep[1]) - 1, Number(ep[2]));
    const sisaHari = Math.round((expDate.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24));

    if (sisaHari > 0 && sisaHari <= cfg.reminderDays) {
      const groupLabel = packageName + ' (' + groupId + ' - Slot #' + slotKe + ')';
      const emailKey = 'EMAIL|' + groupLabel + '|' + userEmail;
      if (!sentToday[emailKey]) {
        const sapaan = shopeeUser ? ('Kak ' + shopeeUser) : ('Kak ' + userEmail.split('@')[0]);
        const tglIndo = formatTanggalId(tglEndStr);
        const orderSuffix = orderNo ? (' - Pesanan ' + orderNo) : '';
        const subject = 'Info masa aktif ' + packageName + ' berakhir ' + tglIndo + orderSuffix;
        const body = 'Halo ' + sapaan + ',\n\n' +
          'Sekadar menginformasikan bahwa masa aktif layanan ' + packageName + ' (' + durasi + ' Bulan) untuk akun ' + userEmail + ' akan berakhir pada ' + tglIndo + ' (' + sisaHari + ' hari lagi).' +
          (orderNo ? ('\nNomor Pesanan Shopee: ' + orderNo) : '') +
          '\n\nJika ingin memperpanjang atau ada kendala, silakan balas email ini atau hubungi kami lewat chat Shopee ' + cfg.brandName + '.\n\nTerima kasih,\n' + cfg.brandName;
        const htmlBody = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#1f2937;">' +
          '<p>Halo ' + sapaan + ',</p>' +
          '<p>Sekadar menginformasikan bahwa masa aktif layanan <strong>' + packageName + ' (' + durasi + ' Bulan)</strong> untuk akun <strong>' + userEmail + '</strong> akan berakhir pada <strong>' + tglIndo + '</strong> (' + sisaHari + ' hari lagi).</p>' +
          (orderNo ? ('<p>Nomor Pesanan Shopee: ' + orderNo + '</p>') : '') +
          '<p>Jika ingin memperpanjang atau ada kendala, silakan balas email ini atau hubungi kami lewat chat Shopee ' + cfg.brandName + '.</p>' +
          '<p>Terima kasih,<br>' + cfg.brandName + '</p></div>';
        try {
          sendEmailSafe(userEmail, subject, body, htmlBody, cfg.brandName, ownerEmail);
          logSheet.appendRow([nowTimestamp, todayStr, 'EMAIL', groupLabel, userEmail, 'Reminder H-' + sisaHari + ' (' + tglIndo + ')', 'SENT']);
          sentToday[emailKey] = true;
          emailsSent++;
          Utilities.sleep(1500);
        } catch (mailErr) {
          logSheet.appendRow([nowTimestamp, todayStr, 'EMAIL', groupLabel, userEmail, 'Gagal: ' + mailErr.toString(), 'FAILED']);
        }
      }
    }

    if (sisaHari <= 0) {
      expiredList.push({
        packageName: packageName, adminEmail: adminEmail, slotKe: slotKe,
        userEmail: userEmail, tglEndStr: tglEndStr, lewatHari: Math.abs(sisaHari)
      });
    }
  }

  if (expiredList.length > 0) {
    const waKey = 'WA_ADMIN_EXPIRED';
    if (sentToday[waKey]) {
      waMessage = 'Alert expired hari ini sudah dikirim.';
    } else {
      let msg = '*[ALERT EXPIRED - ' + cfg.brandName + ']*\nTanggal: ' + todayStr + '\nTotal: ' + expiredList.length + ' akun\n\n';
      expiredList.forEach(function(item, idx) {
        msg += (idx + 1) + '. *' + item.packageName + '* (Slot #' + item.slotKe + ')\n   User: ' + item.userEmail + '\n   Expired: ' + item.tglEndStr + ' (Lewat ' + item.lewatHari + ' hari)\n\n';
      });
      const groupSummary = 'Semua Grup (' + expiredList.length + ' akun)';
      if (cfg.waAdmin && cfg.fonnteToken) {
        try {
          const resp = UrlFetchApp.fetch('https://api.fonnte.com/send', {
            method: 'post', headers: { 'Authorization': cfg.fonnteToken },
            payload: { target: cfg.waAdmin, message: msg }, muteHttpExceptions: true
          });
          const code = resp.getResponseCode();
          let ok = code === 200;
          try { const p = JSON.parse(resp.getContentText()); if (p && p.status === false) ok = false; } catch (e) {}
          waMessage = (ok ? 'WA terkirim ke ' : 'Gagal kirim WA ke ') + cfg.waAdmin + ' (HTTP ' + code + ')';
          logSheet.appendRow([nowTimestamp, todayStr, 'WA_ADMIN', groupSummary, cfg.waAdmin, ok ? ('Rekap ' + expiredList.length + ' expired') : resp.getContentText(), ok ? 'DELIVERED' : 'FAILED']);
        } catch (waErr) {
          waMessage = 'Error WA: ' + waErr.toString();
          logSheet.appendRow([nowTimestamp, todayStr, 'WA_ADMIN', groupSummary, cfg.waAdmin, waErr.toString(), 'FAILED']);
        }
      } else if (ownerEmail) {
        try {
          sendEmailSafe(ownerEmail, 'Rekap ' + expiredList.length + ' Akun Expired - ' + cfg.brandName, msg, '', cfg.brandName, ownerEmail);
          waMessage = 'Fallback email rekap dikirim ke ' + ownerEmail;
          logSheet.appendRow([nowTimestamp, todayStr, 'EMAIL_ADMIN', groupSummary, ownerEmail, 'Fallback rekap ' + expiredList.length + ' expired', 'SENT']);
        } catch (adminErr) {
          waMessage = 'Gagal fallback email: ' + adminErr.toString();
          logSheet.appendRow([nowTimestamp, todayStr, 'EMAIL_ADMIN', groupSummary, ownerEmail, adminErr.toString(), 'FAILED']);
        }
      }
    }
  } else {
    waMessage = 'Tidak ada user expired hari ini.';
  }
  return { date: todayStr, emailsSent: emailsSent, expiredCount: expiredList.length, waMessage: waMessage };
}

function formatDateCell(val) {
  if (!val) return '';
  if (val instanceof Date) return Utilities.formatDate(val, TIMEZONE, 'yyyy-MM-dd');
  return String(val).trim().split('T')[0];
}

function calcExpiry(dateStr, months) {
  const p = String(dateStr || '').split('-');
  if (p.length !== 3) return '';
  const d = new Date(Number(p[0]), Number(p[1]) - 1 + Number(months || 1), Number(p[2]));
  return Utilities.formatDate(d, TIMEZONE, 'yyyy-MM-dd');
}