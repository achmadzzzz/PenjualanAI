/**
 * sheets.js — Integrasi sinkronisasi Google Sheets (Pull, Push, Status Badge, & Test Notif).
 */
(function (App) {
    'use strict';

    var utils = App.utils;
    var store = App.store;

    function updateConnectionBadge() {
        var badge = document.getElementById('header-sheets-status');
        var dot = document.getElementById('status-dot');
        var spinner = document.getElementById('status-spinner');
        var text = document.getElementById('status-text');
        var info = document.getElementById('sync-info-text');

        if (App.state.isSyncing) {
            badge.className = 'status-badge status-badge-sync';
            dot.classList.add('hidden');
            spinner.classList.remove('hidden');
            text.textContent = 'Menyinkronkan...';
            return;
        }

        spinner.classList.add('hidden');
        dot.classList.remove('hidden');

        if (App.state.sheetsUrl) {
            badge.className = 'status-badge status-badge-online';
            dot.className = 'status-dot dot-emerald';
            text.textContent = 'Tersambung';
            info.textContent = App.state.autoSync
                ? 'Google Sheets terhubung (Auto-Sync Aktif). Perubahan tersimpan otomatis.'
                : 'Google Sheets terhubung (Auto-Sync Nonaktif). Gunakan Tarik/Simpan manual.';
        } else {
            badge.className = 'status-badge status-badge-local';
            dot.className = 'status-dot dot-amber';
            text.textContent = 'Mode Lokal';
            info.textContent = 'Mode Lokal: Data tersimpan di browser. Hubungkan Google Sheets agar tersimpan online.';
        }
    }

    function pullFromGoogleSheets(silent, keepLocalConfig) {
        if (!App.state.sheetsUrl) {
            if (!silent) {
                utils.showToast('Masukkan URL Google Sheets terlebih dahulu di Pengaturan.', 'info');
                App.modals.openSheetsModal('config');
            }
            return Promise.resolve(false);
        }

        App.state.isSyncing = true;
        updateConnectionBadge();
        return fetch(App.state.sheetsUrl, { method: 'GET' })
            .then(function (res) {
                if (!res.ok) throw new Error('HTTP ' + res.status);
                return res.json();
            })
            .then(function (data) {
                if (data && data.status === 'ok' && Array.isArray(data.groups)) {
                    if (data.config && typeof data.config === 'object') {
                        var nc = App.state.notifConfig;
                        var remoteFee = data.config.defaultShopeeFeePercent !== undefined ? Number(data.config.defaultShopeeFeePercent) : nc.defaultShopeeFee;
                        var remoteFix = data.config.defaultShopeeFixedFee !== undefined ? Number(data.config.defaultShopeeFixedFee) : nc.defaultShopeeFixed;
                        App.state.notifConfig = {
                            waAdmin: (keepLocalConfig && nc.waAdmin) ? nc.waAdmin : (data.config.waAdmin || nc.waAdmin),
                            reminderDays: keepLocalConfig ? nc.reminderDays : Math.max(1, Math.min(30, parseInt(data.config.reminderDays, 10) || nc.reminderDays)),
                            fonnteToken: (keepLocalConfig && nc.fonnteToken) ? nc.fonnteToken : (data.config.fonnteToken ? String(data.config.fonnteToken) : nc.fonnteToken),
                            brandName: (keepLocalConfig && nc.brandName) ? nc.brandName : (data.config.brandName || nc.brandName),
                            defaultShopeeFee: keepLocalConfig ? nc.defaultShopeeFee : (isNaN(remoteFee) ? 0.5 : Math.max(0, Math.min(50, remoteFee))),
                            defaultShopeeFixed: keepLocalConfig ? nc.defaultShopeeFixed : (isNaN(remoteFix) ? 0 : Math.max(0, Math.round(remoteFix)))
                        };
                        store.saveLocalNotifConfig();
                    }
                    App.state.groups = data.groups.map(function (g, idx) { return store.normalizeGroup(g, idx); });
                    store.saveLocalGroups();
                    if (Array.isArray(data.transactions) && data.transactions.length > 0) {
                        App.state.transactions = data.transactions.map(function (t, idx) { return store.normalizeTransaction(t, idx); });
                        store.saveLocalTransactions();
                    } else if (App.state.transactions.length === 0) {
                        App.state.transactions = store.seedTransactionsFromGroups(App.state.groups);
                        store.saveLocalTransactions();
                    }
                    App.ui.renderAll();
                    if (!silent) utils.showToast('Berhasil menarik ' + App.state.groups.length + ' grup dari Google Sheets.');
                    return true;
                }
                throw new Error(data && data.message ? data.message : 'Format respons tidak valid');
            })
            .catch(function (err) {
                utils.showToast('Gagal menarik data dari Google Sheets: ' + err.message, 'error');
                return false;
            })
            .finally(function () {
                App.state.isSyncing = false;
                updateConnectionBadge();
            });
    }

    function pushToGoogleSheets(silent) {
        if (!App.state.sheetsUrl) {
            if (!silent) {
                utils.showToast('Masukkan URL Google Sheets terlebih dahulu di Pengaturan.', 'info');
                App.modals.openSheetsModal('config');
            }
            return Promise.resolve(false);
        }

        App.state.isSyncing = true;
        updateConnectionBadge();
        var nc = App.state.notifConfig;
        var payloadCfg = {
            waAdmin: nc.waAdmin,
            reminderDays: nc.reminderDays,
            fonnteToken: nc.fonnteToken,
            brandName: nc.brandName,
            defaultShopeeFeePercent: nc.defaultShopeeFee,
            defaultShopeeFixedFee: nc.defaultShopeeFixed
        };
        return fetch(App.state.sheetsUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ groups: App.state.groups, transactions: App.state.transactions, config: payloadCfg })
        })
            .then(function (res) {
                if (!res.ok) throw new Error('HTTP ' + res.status);
                return res.json();
            })
            .then(function (data) {
                if (data && data.status === 'ok') {
                    if (!silent) utils.showToast('Data & pengaturan berhasil disimpan ke Google Sheets.');
                    return true;
                }
                throw new Error(data && data.message ? data.message : 'Gagal menyimpan data');
            })
            .catch(function (err) {
                utils.showToast('Gagal menyimpan ke Google Sheets: ' + err.message, 'error');
                return false;
            })
            .finally(function () {
                App.state.isSyncing = false;
                updateConnectionBadge();
            });
    }

    function runNotifCheckViaSheets() {
        if (!App.state.sheetsUrl) {
            utils.showToast('Simpan URL Web App Google Sheets terlebih dahulu.', 'error');
            return;
        }

        var btn = document.getElementById('btn-test-run-notif');
        btn.disabled = true;
        App.state.isSyncing = true;
        updateConnectionBadge();

        var sep = App.state.sheetsUrl.indexOf('?') === -1 ? '?' : '&';
        fetch(App.state.sheetsUrl + sep + 'action=runNotifCheck', { method: 'GET' })
            .then(function (res) {
                if (!res.ok) throw new Error('HTTP ' + res.status);
                return res.json();
            })
            .then(function (data) {
                if (data && data.status === 'ok' && data.summary) {
                    var s = data.summary;
                    utils.showToast('Tes Cek Selesai! Email: ' + s.emailsSent + ', Expired: ' + s.expiredCount + ' (' + s.waMessage + ')', 'info');
                } else {
                    throw new Error(data && data.message ? data.message : 'Respons tidak valid');
                }
            })
            .catch(function (err) {
                utils.showToast('Gagal menjalankan tes notifikasi: ' + err.message, 'error');
            })
            .finally(function () {
                btn.disabled = false;
                App.state.isSyncing = false;
                updateConnectionBadge();
            });
    }

    App.sheets = {
        updateConnectionBadge: updateConnectionBadge,
        pullFromGoogleSheets: pullFromGoogleSheets,
        pushToGoogleSheets: pushToGoogleSheets,
        runNotifCheckViaSheets: runNotifCheckViaSheets
    };
})(window.SynthAl = window.SynthAl || {});
