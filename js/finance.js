/**
 * finance.js — Kalkulasi keuangan, status masa aktif, alert WA, filter periode, & perpanjang 1-klik.
 */
(function (App) {
    'use strict';

    var utils = App.utils;

    function getFilledCount(g) {
        var count = 0;
        for (var i = 0; i < g.users.length; i++) {
            if (g.users[i]) count++;
        }
        return count;
    }

    function getUserFinancials(u) {
        if (!u) return { gross: 0, feePercent: 0, fixedFee: 0, feeAmount: 0, net: 0 };
        var nc = App.state.notifConfig;
        var gross = Math.max(0, Number(u.amountPaid) || 0);
        var feePercent = u.shopeeFeePercent !== undefined && u.shopeeFeePercent !== '' ? Number(u.shopeeFeePercent) : nc.defaultShopeeFee;
        var fixedFee = u.shopeeFixedFee !== undefined && u.shopeeFixedFee !== '' ? Number(u.shopeeFixedFee) : nc.defaultShopeeFixed;
        if (isNaN(feePercent) || feePercent < 0) feePercent = 0;
        if (isNaN(fixedFee) || fixedFee < 0) fixedFee = 0;
        var pctAmount = Math.round(gross * (feePercent / 100));
        var totalFee = pctAmount + Math.round(fixedFee);
        return {
            gross: gross,
            feePercent: feePercent,
            fixedFee: Math.round(fixedFee),
            feeAmount: totalFee,
            net: Math.max(0, gross - totalFee)
        };
    }

    function getGroupFinancials(g) {
        var basePrice = Number(g.basePrice) || 0;
        var ppnPercent = Number(g.ppnPercent) || 0;
        var ppnAmount = Math.round(basePrice * (ppnPercent / 100));
        var totalModal = basePrice + ppnAmount;
        var grossCollected = 0;
        var totalShopeeFee = 0;
        var netCollected = 0;
        for (var i = 0; i < g.users.length; i++) {
            if (g.users[i]) {
                var uf = getUserFinancials(g.users[i]);
                grossCollected += uf.gross;
                totalShopeeFee += uf.feeAmount;
                netCollected += uf.net;
            }
        }
        return {
            basePrice: basePrice,
            ppnPercent: ppnPercent,
            ppnAmount: ppnAmount,
            totalModal: totalModal,
            grossCollected: grossCollected,
            totalShopeeFee: totalShopeeFee,
            collected: netCollected,
            profit: netCollected - totalModal
        };
    }

    function getExpiryStatus(expiryDateStr) {
        if (!expiryDateStr) return { code: 'active', diffDays: 999, label: 'Aktif', cls: 'status-active' };
        var parts = String(expiryDateStr).split('-');
        if (parts.length !== 3) return { code: 'active', diffDays: 999, label: 'Aktif', cls: 'status-active' };

        var expDate = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        var now = new Date();
        var todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        var diffDays = Math.ceil((expDate.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24));
        var threshold = Math.max(1, parseInt(App.state.notifConfig.reminderDays, 10) || 7);

        if (diffDays <= 0) {
            return {
                code: 'expired',
                diffDays: diffDays,
                label: diffDays === 0 ? 'Expired Hari Ini' : 'Expired (' + Math.abs(diffDays) + 'h)',
                cls: 'status-expired'
            };
        }
        if (diffDays <= threshold) {
            return {
                code: 'expiring',
                diffDays: diffDays,
                label: 'Segera Habis (' + diffDays + 'h)',
                cls: 'status-expiring'
            };
        }
        return { code: 'active', diffDays: diffDays, label: 'Aktif', cls: 'status-active' };
    }

    function collectAlertUsers() {
        var expired = [];
        var expiring = [];
        App.state.groups.forEach(function (g) {
            g.users.forEach(function (u, idx) {
                if (!u) return;
                var dur = u.durasiBulan || 1;
                var expDate = utils.addMonthsToDateStr(u.tglAktif, dur);
                var st = getExpiryStatus(expDate);
                if (st.code === 'expired') {
                    expired.push({
                        packageName: g.packageName,
                        adminEmail: g.adminEmail,
                        slotKe: idx + 1,
                        email: u.email,
                        expDate: expDate,
                        lewatHari: Math.abs(st.diffDays)
                    });
                } else if (st.code === 'expiring') {
                    expiring.push({
                        packageName: g.packageName,
                        adminEmail: g.adminEmail,
                        slotKe: idx + 1,
                        email: u.email,
                        expDate: expDate,
                        sisaHari: st.diffDays
                    });
                }
            });
        });
        return { expired: expired, expiring: expiring };
    }

    function openManualWaAlert() {
        var alerts = collectAlertUsers();
        if (alerts.expired.length === 0) {
            utils.showToast('Saat ini tidak ada user yang berstatus Expired.', 'info');
            return;
        }

        var cleanWa = String(App.state.notifConfig.waAdmin || '').replace(/\D/g, '');
        if (!cleanWa) {
            utils.showToast('Isi Nomor WA Admin terlebih dahulu di Pengaturan.', 'error');
            App.modals.openSheetsModal('config');
            return;
        }

        var brand = App.state.notifConfig.brandName || 'SynthAl Digital';
        var msg = '*[ALERT EXPIRED - ' + brand + ']*\n';
        msg += 'Tanggal: ' + utils.formatTanggalIndo(utils.todayStr()) + '\n';
        msg += 'Total User Expired: ' + alerts.expired.length + ' akun\n\n';

        alerts.expired.forEach(function (item, idx) {
            msg += (idx + 1) + '. *' + item.packageName + '* (Slot #' + item.slotKe + ')\n';
            msg += '   User: ' + item.email + '\n';
            msg += '   Admin: ' + item.adminEmail + '\n';
            msg += '   Expired: ' + utils.formatTanggalIndo(item.expDate) + ' (Lewat ' + item.lewatHari + ' hari)\n\n';
        });
        msg += '_Dikirim 1-Klik dari aplikasi SynthAl Digital._';

        var waUrl = 'https://wa.me/' + cleanWa + '?text=' + encodeURIComponent(msg);
        window.open(waUrl, '_blank', 'noopener,noreferrer');
    }

    function getSelectedPeriodYM() {
        if (App.state.selectedPeriodMonth === 'all' || App.state.selectedPeriodYear === 'all') return null;
        return App.state.selectedPeriodYear + '-' + App.state.selectedPeriodMonth;
    }

    function getTransactionsForPeriod(ym) {
        if (!ym) return App.state.transactions;
        return App.state.transactions.filter(function (t) {
            return t.tanggal && String(t.tanggal).slice(0, 7) === ym;
        });
    }

    function getGroupTransactionsForPeriod(groupId, ym) {
        return getTransactionsForPeriod(ym).filter(function (t) {
            return t.groupId === groupId;
        });
    }

    function renewSlotOneClick(groupId, slotIndex) {
        var g = App.state.groups.find(function (item) { return item.id === groupId; });
        if (!g || !g.users[slotIndex]) return;
        var u = g.users[slotIndex];
        var oldDur = Math.max(1, parseInt(u.durasiBulan, 10) || 1);
        var currentExp = utils.addMonthsToDateStr(u.tglAktif, oldDur);
        var today = utils.todayStr();
        var newStart = (currentExp && currentExp > today) ? currentExp : today;
        var newEnd = utils.addMonthsToDateStr(newStart, 1);

        var nc = App.state.notifConfig;
        var renewalGross = Math.round((Number(u.amountPaid) || 0) / oldDur);
        var feePct = u.shopeeFeePercent !== undefined ? Number(u.shopeeFeePercent) : nc.defaultShopeeFee;
        var fixedFee = u.shopeeFixedFee !== undefined ? Number(u.shopeeFixedFee) : nc.defaultShopeeFixed;
        if (isNaN(feePct) || feePct < 0) feePct = 0;
        if (isNaN(fixedFee) || fixedFee < 0) fixedFee = 0;
        var feeAmount = Math.round(renewalGross * (feePct / 100)) + Math.round(fixedFee);
        var net = Math.max(0, renewalGross - feeAmount);

        u.tglAktif = newStart;
        u.durasiBulan = 1;
        u.amountPaid = renewalGross;
        u.renewalCount = (u.renewalCount || 0) + 1;

        App.state.transactions.unshift({
            id: utils.generateTrxId(),
            tanggal: today,
            tipe: 'perpanjang',
            groupId: g.id,
            packageName: g.packageName,
            adminEmail: g.adminEmail,
            slotKe: slotIndex + 1,
            email: u.email,
            shopeeUsername: u.shopeeUsername || '',
            shopeeOrderNo: u.shopeeOrderNo || '',
            durasiBulan: 1,
            tglMulai: newStart,
            tglBerakhir: newEnd,
            gross: renewalGross,
            feePercent: feePct,
            fixedFee: Math.round(fixedFee),
            feeAmount: feeAmount,
            net: net,
            catatan: 'Perpanjang 1-Klik (+1 Bulan)'
        });

        g.expanded = true;
        App.store.saveAndMaybeSync();
        App.ui.renderAll();
        utils.showToast('Slot #' + (slotIndex + 1) + ' diperpanjang +1 Bulan (s.d. ' + utils.formatTanggalIndo(newEnd) + ').');
    }

    App.finance = {
        getFilledCount: getFilledCount,
        getUserFinancials: getUserFinancials,
        getGroupFinancials: getGroupFinancials,
        getExpiryStatus: getExpiryStatus,
        collectAlertUsers: collectAlertUsers,
        openManualWaAlert: openManualWaAlert,
        getSelectedPeriodYM: getSelectedPeriodYM,
        getTransactionsForPeriod: getTransactionsForPeriod,
        getGroupTransactionsForPeriod: getGroupTransactionsForPeriod,
        renewSlotOneClick: renewSlotOneClick
    };
})(window.SynthAl = window.SynthAl || {});
