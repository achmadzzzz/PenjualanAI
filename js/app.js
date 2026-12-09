/**
 * app.js — Entrypoint aplikasi: Event delegation, form listeners (initEvents), & bootstrap().
 */
(function (App) {
    'use strict';

    var cfg = App.config;
    var storage = App.storage;
    var utils = App.utils;
    var store = App.store;
    var finance = App.finance;
    var sheets = App.sheets;
    var ui = App.ui;
    var modals = App.modals;
    var exporter = App.exporter;
    var auth = App.auth;

    function initEvents() {
        document.getElementById('login-form').addEventListener('submit', function (e) {
            e.preventDefault();
            auth.performLogin(
                document.getElementById('login-username').value,
                document.getElementById('login-password').value
            );
        });

        document.getElementById('search-input').addEventListener('input', ui.renderTree);
        document.getElementById('period-month-select').addEventListener('change', function (e) {
            App.state.selectedPeriodMonth = e.target.value;
            if (App.state.selectedPeriodMonth !== 'all' && App.state.selectedPeriodYear === 'all') {
                App.state.selectedPeriodYear = utils.todayStr().slice(0, 4);
            }
            ui.renderAll();
        });
        document.getElementById('period-year-select').addEventListener('change', function (e) {
            App.state.selectedPeriodYear = e.target.value;
            if (App.state.selectedPeriodYear === 'all') {
                App.state.selectedPeriodMonth = 'all';
            } else if (App.state.selectedPeriodMonth === 'all') {
                App.state.selectedPeriodMonth = utils.todayStr().slice(5, 7);
            }
            ui.renderAll();
        });

        document.getElementById('group-base-price').addEventListener('input', modals.updateLivePpnPreview);
        document.getElementById('group-ppn-percent').addEventListener('input', modals.updateLivePpnPreview);
        document.getElementById('user-tgl-aktif').addEventListener('change', modals.updateUserModalLiveCalc);
        document.getElementById('user-durasi-bulan').addEventListener('input', modals.updateUserModalLiveCalc);
        document.getElementById('user-amount-paid').addEventListener('input', modals.updateUserModalLiveCalc);
        document.getElementById('user-shopee-fee').addEventListener('input', modals.updateUserModalLiveCalc);
        document.getElementById('user-shopee-fixed').addEventListener('input', modals.updateUserModalLiveCalc);

        document.getElementById('group-form').addEventListener('submit', function (e) {
            e.preventDefault();
            var id = document.getElementById('group-id').value;
            var packageName = document.getElementById('group-package-name').value.trim();
            var adminEmail = document.getElementById('group-admin-email').value.trim();
            var tglAktif = document.getElementById('group-tgl-aktif').value;
            var basePrice = Math.max(0, Number(document.getElementById('group-base-price').value) || 0);
            var ppnPercent = Math.max(0, Number(document.getElementById('group-ppn-percent').value) || 0);

            if (!packageName) {
                utils.showToast('Nama paket wajib diisi.', 'error');
                return;
            }
            if (!utils.isValidEmail(adminEmail)) {
                utils.showToast('Format email Admin tidak valid.', 'error');
                return;
            }

            if (id) {
                var g = App.state.groups.find(function (item) { return item.id === id; });
                if (g) {
                    g.packageName = packageName;
                    g.adminEmail = adminEmail;
                    g.tglAktif = tglAktif;
                    g.basePrice = basePrice;
                    g.ppnPercent = ppnPercent;
                    store.saveAndMaybeSync();
                    utils.showToast('Grup "' + packageName + '" berhasil diperbarui.');
                }
            } else {
                App.state.groups.unshift({
                    id: utils.generateGroupId(),
                    packageName: packageName,
                    adminEmail: adminEmail,
                    tglAktif: tglAktif,
                    basePrice: basePrice,
                    ppnPercent: ppnPercent,
                    expanded: true,
                    users: [null, null, null, null, null]
                });
                store.saveAndMaybeSync();
                utils.showToast('Grup "' + packageName + '" berhasil ditambahkan.');
            }

            modals.closeGroupModal();
            ui.renderAll();
        });

        document.getElementById('user-form').addEventListener('submit', function (e) {
            e.preventDefault();
            var gid = document.getElementById('user-group-id').value;
            var slotIdx = parseInt(document.getElementById('user-slot-index').value, 10);
            var email = document.getElementById('user-email').value.trim();
            var shopeeUsername = document.getElementById('user-shopee-username').value.trim().replace(/^@/, '');
            var shopeeOrderNo = document.getElementById('user-shopee-order').value.trim();
            var tglAktif = document.getElementById('user-tgl-aktif').value;
            var durasiBulan = Math.max(1, Math.min(36, parseInt(document.getElementById('user-durasi-bulan').value, 10) || 1));
            var amountPaid = Math.max(0, Number(document.getElementById('user-amount-paid').value) || 0);
            var rawFee = Number(document.getElementById('user-shopee-fee').value);
            var rawFix = Number(document.getElementById('user-shopee-fixed').value);
            var nc = App.state.notifConfig;
            var shopeeFeePercent = isNaN(rawFee) ? nc.defaultShopeeFee : Math.max(0, Math.min(50, rawFee));
            var shopeeFixedFee = isNaN(rawFix) ? nc.defaultShopeeFixed : Math.max(0, Math.round(rawFix));
            var claimStatus = document.getElementById('user-claim-status').value;
            var notes = document.getElementById('user-notes').value.trim();

            if (!utils.isValidEmail(email)) {
                utils.showToast('Format email pembeli tidak valid.', 'error');
                return;
            }

            var g = App.state.groups.find(function (item) { return item.id === gid; });
            if (!g || isNaN(slotIdx) || slotIdx < 0 || slotIdx >= cfg.MAX_SLOTS) return;

            var existing = g.users[slotIdx];
            var renewalCount = existing ? (existing.renewalCount || 0) : 0;

            g.users[slotIdx] = {
                email: email,
                shopeeUsername: shopeeUsername,
                shopeeOrderNo: shopeeOrderNo,
                tglAktif: tglAktif,
                durasiBulan: durasiBulan,
                amountPaid: amountPaid,
                shopeeFeePercent: shopeeFeePercent,
                shopeeFixedFee: shopeeFixedFee,
                claimStatus: claimStatus,
                notes: notes,
                renewalCount: renewalCount
            };

            var feeAmt = Math.round(amountPaid * (shopeeFeePercent / 100)) + Math.round(shopeeFixedFee);
            var netAmt = Math.max(0, amountPaid - feeAmt);
            var expEnd = utils.addMonthsToDateStr(tglAktif, durasiBulan);

            if (!existing) {
                App.state.transactions.unshift({
                    id: utils.generateTrxId(),
                    tanggal: tglAktif || utils.todayStr(),
                    tipe: 'baru',
                    groupId: g.id,
                    packageName: g.packageName,
                    adminEmail: g.adminEmail,
                    slotKe: slotIdx + 1,
                    email: email,
                    shopeeUsername: shopeeUsername,
                    shopeeOrderNo: shopeeOrderNo,
                    durasiBulan: durasiBulan,
                    tglMulai: tglAktif,
                    tglBerakhir: expEnd,
                    gross: amountPaid,
                    feePercent: shopeeFeePercent,
                    fixedFee: shopeeFixedFee,
                    feeAmount: feeAmt,
                    net: netAmt,
                    catatan: notes
                });
            } else {
                var matchTrx = App.state.transactions.find(function (t) {
                    return t.groupId === g.id && t.slotKe === (slotIdx + 1) && t.tglMulai === existing.tglAktif;
                });
                if (matchTrx) {
                    matchTrx.email = email;
                    matchTrx.shopeeUsername = shopeeUsername;
                    matchTrx.shopeeOrderNo = shopeeOrderNo;
                    matchTrx.durasiBulan = durasiBulan;
                    matchTrx.tglMulai = tglAktif;
                    matchTrx.tglBerakhir = expEnd;
                    matchTrx.gross = amountPaid;
                    matchTrx.feePercent = shopeeFeePercent;
                    matchTrx.fixedFee = shopeeFixedFee;
                    matchTrx.feeAmount = feeAmt;
                    matchTrx.net = netAmt;
                    if (notes) matchTrx.catatan = notes;
                }
            }

            g.expanded = true;
            store.saveAndMaybeSync();
            modals.closeUserModal();
            ui.renderAll();
            utils.showToast('Slot #' + (slotIdx + 1) + ' (' + durasiBulan + ' Bulan) berhasil disimpan.');
        });

        document.addEventListener('click', function (e) {
            if (e.target && e.target.classList && e.target.classList.contains('modal-backdrop')) {
                if (e.target.id === 'group-modal') { modals.closeGroupModal(); return; }
                if (e.target.id === 'user-modal') { modals.closeUserModal(); return; }
                if (e.target.id === 'sheets-modal') { modals.closeSheetsModal(); return; }
                if (e.target.id === 'confirm-modal') { modals.closeConfirmModal(); return; }
                if (e.target.id === 'history-modal') { modals.closeHistoryModal(); return; }
            }

            var btn = e.target.closest('[data-action]');
            if (!btn) return;
            var action = btn.getAttribute('data-action');
            var gid = btn.getAttribute('data-gid');
            var slotIdx = parseInt(btn.getAttribute('data-slot'), 10);

            if (action === 'toggle-login-pass') {
                var input = document.getElementById('login-password');
                input.type = input.type === 'password' ? 'text' : 'password';
            } else if (action === 'quick-login') {
                document.getElementById('login-username').value = cfg.ADMIN_CRED.username;
                document.getElementById('login-password').value = cfg.ADMIN_CRED.password;
                auth.performLogin(cfg.ADMIN_CRED.username, cfg.ADMIN_CRED.password);
            } else if (action === 'logout') {
                store.saveSession(false);
                auth.showLoginView();
                utils.showToast('Anda telah keluar dari sesi Admin.', 'info');
            } else if (action === 'add-group') {
                modals.openGroupModal(null);
            } else if (action === 'edit-group') {
                modals.openGroupModal(gid);
            } else if (action === 'delete-group') {
                var gDel = App.state.groups.find(function (item) { return item.id === gid; });
                if (!gDel) return;
                modals.openConfirmModal(
                    'Hapus Grup Admin',
                    'Hapus grup "' + gDel.packageName + ' (' + gDel.adminEmail + ')" beserta seluruh slot user di dalamnya?',
                    function () {
                        App.state.groups = App.state.groups.filter(function (item) { return item.id !== gid; });
                        store.saveAndMaybeSync();
                        ui.renderAll();
                        utils.showToast('Grup berhasil dihapus.');
                    }
                );
            } else if (action === 'toggle-group') {
                var gTog = App.state.groups.find(function (item) { return item.id === gid; });
                if (gTog) {
                    gTog.expanded = !gTog.expanded;
                    store.saveLocalGroups();
                    ui.renderTree();
                }
            } else if (action === 'add-user' || action === 'edit-user') {
                modals.openUserModal(gid, slotIdx);
            } else if (action === 'renew-user') {
                finance.renewSlotOneClick(gid, slotIdx);
            } else if (action === 'set-period-all') {
                App.state.selectedPeriodMonth = 'all';
                App.state.selectedPeriodYear = 'all';
                ui.renderAll();
            } else if (action === 'set-period-current') {
                var nowStr = utils.todayStr();
                App.state.selectedPeriodYear = nowStr.slice(0, 4);
                App.state.selectedPeriodMonth = nowStr.slice(5, 7);
                ui.renderAll();
            } else if (action === 'open-history-modal') {
                modals.openHistoryModal();
            } else if (action === 'close-history-modal') {
                modals.closeHistoryModal();
            } else if (action === 'set-trx-type-filter') {
                App.state.trxTypeFilter = btn.getAttribute('data-type') || 'all';
                modals.renderHistoryModal();
            } else if (action === 'toggle-trx-scope') {
                App.state.trxScopeAll = !App.state.trxScopeAll;
                modals.renderHistoryModal();
            } else if (action === 'delete-trx') {
                modals.deleteTransaction(btn.getAttribute('data-trx-id'));
            } else if (action === 'export-trx-csv') {
                exporter.exportTransactionsToCSV();
            } else if (action === 'set-note-preset') {
                var stVal = btn.getAttribute('data-status') || '';
                var noteVal = btn.getAttribute('data-note') || '';
                document.getElementById('user-claim-status').value = stVal;
                document.getElementById('user-notes').value = noteVal;
            } else if (action === 'clear-user') {
                var gClr = App.state.groups.find(function (item) { return item.id === gid; });
                if (!gClr || !gClr.users[slotIdx]) return;
                modals.openConfirmModal(
                    'Hapus User Slot #' + (slotIdx + 1),
                    'Kosongkan pembeli "' + gClr.users[slotIdx].email + '" dari Slot #' + (slotIdx + 1) + '?',
                    function () {
                        gClr.users[slotIdx] = null;
                        store.saveAndMaybeSync();
                        ui.renderAll();
                        utils.showToast('Slot #' + (slotIdx + 1) + ' berhasil dikosongkan.');
                    }
                );
            } else if (action === 'set-filter') {
                App.state.currentCapacityFilter = btn.getAttribute('data-filter') || 'all';
                document.querySelectorAll('#pill-filter-group .pill-filter-btn').forEach(function (b) {
                    b.classList.toggle('active', b === btn);
                });
                ui.renderTree();
            } else if (action === 'clear-search') {
                document.getElementById('search-input').value = '';
                ui.renderTree();
            } else if (action === 'expand-all') {
                App.state.groups.forEach(function (g) { g.expanded = true; });
                store.saveLocalGroups();
                ui.renderTree();
            } else if (action === 'collapse-all') {
                App.state.groups.forEach(function (g) { g.expanded = false; });
                store.saveLocalGroups();
                ui.renderTree();
            } else if (action === 'set-ppn') {
                document.getElementById('group-ppn-percent').value = btn.getAttribute('data-ppn');
                modals.updateLivePpnPreview();
            } else if (action === 'set-duration') {
                document.getElementById('user-durasi-bulan').value = btn.getAttribute('data-months');
                modals.updateUserModalLiveCalc();
            } else if (action === 'set-shopee-fee') {
                document.getElementById('user-shopee-fee').value = btn.getAttribute('data-fee');
                modals.updateUserModalLiveCalc();
            } else if (action === 'auto-calc-pay') {
                var gAuto = App.state.groups.find(function (item) { return item.id === document.getElementById('user-group-id').value; });
                if (!gAuto) return;
                var durVal = Math.max(1, Math.min(36, parseInt(document.getElementById('user-durasi-bulan').value, 10) || 1));
                var fin = finance.getGroupFinancials(gAuto);
                var totalSuggest = Math.ceil((fin.totalModal / cfg.MAX_SLOTS) * durVal);
                document.getElementById('user-amount-paid').value = totalSuggest;
                modals.updateUserModalLiveCalc();
                utils.showToast('Nominal diisi otomatis: ' + utils.formatRupiah(totalSuggest) + ' (' + durVal + ' Bulan).', 'info');
            } else if (action === 'close-group-modal') {
                modals.closeGroupModal();
            } else if (action === 'close-user-modal') {
                modals.closeUserModal();
            } else if (action === 'open-sheets-config') {
                modals.openSheetsModal('config');
            } else if (action === 'close-sheets-modal') {
                modals.closeSheetsModal();
            } else if (action === 'switch-sheets-tab') {
                modals.switchSheetsTab(btn.getAttribute('data-tab'));
            } else if (action === 'pull-sheets') {
                sheets.pullFromGoogleSheets(false, false);
            } else if (action === 'push-sheets') {
                sheets.pushToGoogleSheets(false);
            } else if (action === 'export-csv') {
                exporter.exportToCSV();
            } else if (action === 'wa-manual-alert') {
                finance.openManualWaAlert();
            } else if (action === 'test-run-notif') {
                sheets.runNotifCheckViaSheets();
            } else if (action === 'save-notif-settings') {
                var urlVal = document.getElementById('sheets-url-input').value.trim();
                var autoVal = document.getElementById('sheets-autosync-toggle').checked;
                var defFeeVal = Number(document.getElementById('notif-default-shopee-fee').value);
                var defFixVal = Number(document.getElementById('notif-default-shopee-fixed').value);
                var waVal = document.getElementById('notif-wa-admin').value.replace(/\D/g, '');
                var daysVal = Math.max(1, Math.min(30, parseInt(document.getElementById('notif-reminder-days').value, 10) || 7));
                var tokenVal = document.getElementById('notif-fonnte-token').value.trim();
                var brandVal = document.getElementById('notif-brand-name').value.trim() || 'SynthAl Digital';

                if (urlVal && urlVal.indexOf('https://script.google.com/macros/s/') !== 0) {
                    utils.showToast('URL harus berupa Web App Google Apps Script (.../exec).', 'error');
                    return;
                }

                App.state.notifConfig = {
                    waAdmin: waVal,
                    reminderDays: daysVal,
                    fonnteToken: tokenVal,
                    brandName: brandVal,
                    defaultShopeeFee: isNaN(defFeeVal) ? 0.5 : Math.max(0, Math.min(50, defFeeVal)),
                    defaultShopeeFixed: isNaN(defFixVal) ? 0 : Math.max(0, Math.round(defFixVal))
                };
                store.saveLocalNotifConfig();
                App.state.autoSync = autoVal;
                storage.set(cfg.STORAGE_KEYS.AUTO_SYNC, String(App.state.autoSync));

                if (urlVal) {
                    App.state.sheetsUrl = urlVal;
                    storage.set(cfg.STORAGE_KEYS.SHEETS_URL, App.state.sheetsUrl);
                    sheets.updateConnectionBadge();
                    ui.renderAll();
                    sheets.pullFromGoogleSheets(true, true).then(function (ok) {
                        if (ok) {
                            utils.showToast('Pengaturan disimpan & ' + App.state.groups.length + ' grup ditarik dari Google Sheets!');
                            modals.closeSheetsModal();
                        }
                    });
                } else {
                    App.state.sheetsUrl = '';
                    storage.remove(cfg.STORAGE_KEYS.SHEETS_URL);
                    sheets.updateConnectionBadge();
                    ui.renderAll();
                    utils.showToast('Pengaturan berhasil disimpan (Mode Lokal).');
                    modals.closeSheetsModal();
                }
            } else if (action === 'disconnect-sheets') {
                App.state.sheetsUrl = '';
                storage.remove(cfg.STORAGE_KEYS.SHEETS_URL);
                document.getElementById('sheets-url-input').value = '';
                sheets.updateConnectionBadge();
                utils.showToast('Koneksi Google Sheets diputuskan.', 'info');
            } else if (action === 'copy-gas-code') {
                var copyBtn = document.getElementById('btn-copy-gas-code');
                var ta = document.createElement('textarea');
                ta.value = App.GAS_SCRIPT_CODE;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                try {
                    document.execCommand('copy');
                    var origText = copyBtn.textContent;
                    copyBtn.textContent = 'Tersalin!';
                    utils.showToast('Kode Google Apps Script (Code.gs) berhasil disalin!');
                    setTimeout(function () { copyBtn.textContent = origText; }, 1800);
                } catch (err) {
                    utils.showToast('Gagal menyalin otomatis. Silakan salin manual.', 'error');
                }
                document.body.removeChild(ta);
            } else if (action === 'confirm-cancel') {
                modals.closeConfirmModal();
            } else if (action === 'confirm-ok') {
                var cb = App.state.confirmCallback;
                modals.closeConfirmModal();
                if (typeof cb === 'function') cb();
            }
        });
    }

    function bootstrap() {
        try {
            store.loadLocalData();
        } catch (err) {
            App.state.groups = store.buildDefaultGroups().map(function (g, idx) { return store.normalizeGroup(g, idx); });
            App.state.transactions = store.seedTransactionsFromGroups(App.state.groups);
        }
        initEvents();
        if (App.state.isLoggedIn) {
            auth.showAppView();
        } else {
            auth.showLoginView();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootstrap);
    } else {
        bootstrap();
    }
})(window.SynthAl = window.SynthAl || {});
