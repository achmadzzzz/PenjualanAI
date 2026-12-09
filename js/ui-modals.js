/**
 * ui-modals.js — Logika seluruh modal (Grup, Slot User, Pengaturan Sheets, Konfirmasi, & Riwayat Transaksi).
 */
(function (App) {
    'use strict';

    var cfg = App.config;
    var utils = App.utils;
    var finance = App.finance;

    function updateLivePpnPreview() {
        var basePrice = Number(document.getElementById('group-base-price').value) || 0;
        var ppnPercent = Number(document.getElementById('group-ppn-percent').value) || 0;
        var ppnAmount = Math.round(basePrice * (ppnPercent / 100));
        var totalModal = basePrice + ppnAmount;
        var perSlot = Math.ceil(totalModal / cfg.MAX_SLOTS);

        document.getElementById('live-base-price').textContent = utils.formatRupiah(basePrice);
        document.getElementById('live-ppn-percent').textContent = ppnPercent;
        document.getElementById('live-ppn-amount').textContent = '+ ' + utils.formatRupiah(ppnAmount);
        document.getElementById('live-total-modal').textContent = utils.formatRupiah(totalModal);
        document.getElementById('live-per-slot').textContent = utils.formatRupiah(perSlot) + ' / slot / bln';

        document.querySelectorAll('#ppn-pills-wrap .dur-pill-btn').forEach(function (btn) {
            var p = Number(btn.getAttribute('data-ppn'));
            btn.classList.toggle('active', p === ppnPercent);
        });
    }

    function openGroupModal(groupId) {
        var form = document.getElementById('group-form');
        form.reset();

        if (groupId) {
            var g = App.state.groups.find(function (item) { return item.id === groupId; });
            if (!g) return;
            document.getElementById('group-modal-title').textContent = 'Edit Grup Admin';
            document.getElementById('group-id').value = g.id;
            document.getElementById('group-package-name').value = g.packageName;
            document.getElementById('group-admin-email').value = g.adminEmail;
            document.getElementById('group-tgl-aktif').value = g.tglAktif;
            document.getElementById('group-base-price').value = g.basePrice;
            document.getElementById('group-ppn-percent').value = g.ppnPercent;
        } else {
            document.getElementById('group-modal-title').textContent = 'Tambah Grup Admin Baru';
            document.getElementById('group-id').value = '';
            document.getElementById('group-package-name').value = '';
            document.getElementById('group-tgl-aktif').value = utils.todayStr();
            document.getElementById('group-base-price').value = 309000;
            document.getElementById('group-ppn-percent').value = cfg.DEFAULT_PPN;
        }

        updateLivePpnPreview();
        document.getElementById('group-modal').classList.remove('hidden');
    }

    function closeGroupModal() {
        document.getElementById('group-modal').classList.add('hidden');
    }

    function updateUserModalLiveCalc() {
        var gid = document.getElementById('user-group-id').value;
        var g = App.state.groups.find(function (item) { return item.id === gid; });
        var tglAktif = document.getElementById('user-tgl-aktif').value;
        var durVal = Math.max(1, Math.min(36, parseInt(document.getElementById('user-durasi-bulan').value, 10) || 1));

        document.querySelectorAll('#dur-pills-wrap .dur-pill-btn').forEach(function (btn) {
            var m = parseInt(btn.getAttribute('data-months'), 10);
            btn.classList.toggle('active', m === durVal);
        });

        var expDate = utils.addMonthsToDateStr(tglAktif, durVal);
        document.getElementById('user-expiry-preview').textContent = expDate ? utils.formatTanggalIndo(expDate) : '-';

        var statusBadge = document.getElementById('user-expiry-status-badge');
        var st = finance.getExpiryStatus(expDate);
        statusBadge.className = 'status-chip ' + st.cls;
        statusBadge.textContent = st.label;

        if (g) {
            var fin = finance.getGroupFinancials(g);
            var suggested = Math.ceil((fin.totalModal / cfg.MAX_SLOTS) * durVal);
            document.getElementById('helper-dur-label').textContent = durVal;
            document.getElementById('user-modal-calc-suggest').textContent = utils.formatRupiah(suggested);
            document.getElementById('btn-auto-calc-text').textContent = 'Hitung Otomatis (Bagi 5 × ' + durVal + ' Bln)';
        }

        var grossVal = Math.max(0, Number(document.getElementById('user-amount-paid').value) || 0);
        var feePct = Number(document.getElementById('user-shopee-fee').value);
        var fixedFee = Number(document.getElementById('user-shopee-fixed').value);
        if (isNaN(feePct) || feePct < 0) feePct = 0;
        if (isNaN(fixedFee) || fixedFee < 0) fixedFee = 0;
        var feeRp = Math.round(grossVal * (feePct / 100)) + Math.round(fixedFee);
        var netRp = Math.max(0, grossVal - feeRp);

        var feeLabelParts = [feePct + '%'];
        if (fixedFee > 0) feeLabelParts.push('+ ' + utils.formatRupiah(fixedFee));

        document.getElementById('live-user-gross').textContent = utils.formatRupiah(grossVal);
        document.getElementById('live-user-fee-label').textContent = feeLabelParts.join(' ');
        document.getElementById('live-user-fee-rp').textContent = '- ' + utils.formatRupiah(feeRp);
        document.getElementById('live-user-net').textContent = utils.formatRupiah(netRp);

        document.querySelectorAll('#fee-pills-wrap .dur-pill-btn').forEach(function (btn) {
            var f = Number(btn.getAttribute('data-fee'));
            btn.classList.toggle('active', f === feePct);
        });
    }

    function openUserModal(groupId, slotIndex) {
        var g = App.state.groups.find(function (item) { return item.id === groupId; });
        if (!g) return;
        var existing = g.users[slotIndex];
        var fin = finance.getGroupFinancials(g);
        var nc = App.state.notifConfig;

        document.getElementById('user-form').reset();
        document.getElementById('user-group-id').value = groupId;
        document.getElementById('user-slot-index').value = slotIndex;
        document.getElementById('user-modal-subtitle').textContent = g.packageName + ' • Slot #' + (slotIndex + 1);

        if (existing) {
            document.getElementById('user-modal-title').textContent = 'Edit Slot #' + (slotIndex + 1);
            document.getElementById('user-email').value = existing.email;
            document.getElementById('user-shopee-username').value = existing.shopeeUsername || '';
            document.getElementById('user-shopee-order').value = existing.shopeeOrderNo || '';
            document.getElementById('user-tgl-aktif').value = existing.tglAktif;
            document.getElementById('user-durasi-bulan').value = existing.durasiBulan || 1;
            document.getElementById('user-amount-paid').value = existing.amountPaid;
            document.getElementById('user-shopee-fee').value = existing.shopeeFeePercent !== undefined ? existing.shopeeFeePercent : nc.defaultShopeeFee;
            document.getElementById('user-shopee-fixed').value = existing.shopeeFixedFee !== undefined ? existing.shopeeFixedFee : nc.defaultShopeeFixed;
            document.getElementById('user-claim-status').value = existing.claimStatus || '';
            document.getElementById('user-notes').value = existing.notes || '';
        } else {
            document.getElementById('user-modal-title').textContent = 'Isi Slot #' + (slotIndex + 1);
            document.getElementById('user-shopee-username').value = '';
            document.getElementById('user-shopee-order').value = '';
            document.getElementById('user-tgl-aktif').value = utils.todayStr();
            document.getElementById('user-durasi-bulan').value = 1;
            document.getElementById('user-amount-paid').value = Math.ceil(fin.totalModal / cfg.MAX_SLOTS);
            document.getElementById('user-shopee-fee').value = nc.defaultShopeeFee;
            document.getElementById('user-shopee-fixed').value = nc.defaultShopeeFixed;
            document.getElementById('user-claim-status').value = '';
            document.getElementById('user-notes').value = '';
        }

        updateUserModalLiveCalc();
        document.getElementById('user-modal').classList.remove('hidden');
    }

    function closeUserModal() {
        document.getElementById('user-modal').classList.add('hidden');
    }

    function switchSheetsTab(tabName) {
        var target = tabName === 'code' ? 'code' : 'config';
        document.getElementById('tab-sheets-config').classList.toggle('hidden', target !== 'config');
        document.getElementById('tab-sheets-code').classList.toggle('hidden', target !== 'code');
        document.querySelectorAll('#sheets-modal-tabs .modal-tab-btn').forEach(function (btn) {
            btn.classList.toggle('active', btn.getAttribute('data-tab') === target);
        });
    }

    function openSheetsModal(initialTab) {
        var nc = App.state.notifConfig;
        document.getElementById('sheets-url-input').value = App.state.sheetsUrl;
        document.getElementById('sheets-autosync-toggle').checked = App.state.autoSync;
        document.getElementById('notif-default-shopee-fee').value = nc.defaultShopeeFee !== undefined ? nc.defaultShopeeFee : 0.5;
        document.getElementById('notif-default-shopee-fixed').value = nc.defaultShopeeFixed !== undefined ? nc.defaultShopeeFixed : 0;
        document.getElementById('notif-wa-admin').value = nc.waAdmin || '';
        document.getElementById('notif-reminder-days').value = nc.reminderDays || 7;
        document.getElementById('notif-fonnte-token').value = nc.fonnteToken || '';
        document.getElementById('notif-brand-name').value = nc.brandName || 'SynthAl Digital';
        document.getElementById('gas-code-block').textContent = App.GAS_SCRIPT_CODE;
        switchSheetsTab(initialTab || 'config');
        document.getElementById('sheets-modal').classList.remove('hidden');
    }

    function closeSheetsModal() {
        document.getElementById('sheets-modal').classList.add('hidden');
    }

    function openConfirmModal(title, message, onOk) {
        document.getElementById('confirm-title').textContent = title;
        document.getElementById('confirm-message').textContent = message;
        App.state.confirmCallback = onOk;
        document.getElementById('confirm-modal').classList.remove('hidden');
    }

    function closeConfirmModal() {
        document.getElementById('confirm-modal').classList.add('hidden');
        App.state.confirmCallback = null;
    }

    function getFilteredHistoryTransactions() {
        var ym = App.state.trxScopeAll ? null : finance.getSelectedPeriodYM();
        return finance.getTransactionsForPeriod(ym).filter(function (t) {
            if (App.state.trxTypeFilter !== 'all' && t.tipe !== App.state.trxTypeFilter) return false;
            return true;
        });
    }

    function renderHistoryModal() {
        var ym = App.state.trxScopeAll ? null : finance.getSelectedPeriodYM();
        var activeYM = finance.getSelectedPeriodYM();
        var subEl = document.getElementById('history-modal-subtitle');
        var scopeBtn = document.getElementById('btn-trx-scope-toggle');
        if (subEl) {
            subEl.textContent = ym ? ('Periode: ' + utils.formatPeriodLabel(ym)) : 'Semua Waktu (' + App.state.transactions.length + ' transaksi)';
        }
        if (scopeBtn) {
            if (!activeYM) {
                scopeBtn.classList.add('hidden');
            } else {
                scopeBtn.classList.remove('hidden');
                scopeBtn.textContent = App.state.trxScopeAll ? ('Filter: ' + utils.formatPeriodLabel(activeYM)) : 'Tampilkan Semua Waktu';
            }
        }

        document.querySelectorAll('#trx-type-filter-group .pill-filter-btn').forEach(function (b) {
            b.classList.toggle('active', b.getAttribute('data-type') === App.state.trxTypeFilter);
        });

        var list = getFilteredHistoryTransactions();
        var sumGross = 0;
        var sumFee = 0;
        var sumNet = 0;
        list.forEach(function (t) {
            sumGross += Number(t.gross) || 0;
            sumFee += Number(t.feeAmount) || 0;
            sumNet += Number(t.net) || 0;
        });

        document.getElementById('trx-stat-count').textContent = list.length;
        document.getElementById('trx-stat-gross').textContent = utils.formatRupiah(sumGross);
        document.getElementById('trx-stat-fee').textContent = '- ' + utils.formatRupiah(sumFee);
        document.getElementById('trx-stat-net').textContent = utils.formatRupiah(sumNet);

        var container = document.getElementById('trx-list-container');
        if (list.length === 0) {
            container.innerHTML = '<div style="text-align:center; padding: 32px 16px; color: var(--text-muted); font-size: 13px;">Belum ada riwayat transaksi pada filter ini.</div>';
            return;
        }

        container.innerHTML = list.map(function (t) {
            var typeBadge = t.tipe === 'perpanjang'
                ? '<span class="trx-badge-perpanjang">Perpanjang</span>'
                : '<span class="trx-badge-baru">Baru</span>';
            var shopeeInfo = [];
            if (t.shopeeUsername) shopeeInfo.push('<span class="shopee-chip">@' + utils.escapeHtml(t.shopeeUsername) + '</span>');
            if (t.shopeeOrderNo) shopeeInfo.push('<span class="shopee-chip">#' + utils.escapeHtml(t.shopeeOrderNo) + '</span>');
            var noteHtml = t.catatan ? '<div style="font-size:11.5px; color:var(--text-secondary);">Catatan: ' + utils.escapeHtml(t.catatan) + '</div>' : '';

            return ''
                + '<div class="trx-item">'
                + '  <div class="trx-item-left">'
                + '    <div class="trx-item-top">'
                +        typeBadge
                + '      <span class="badge badge-pkg">' + utils.escapeHtml(t.packageName) + ' &bull; Slot #' + t.slotKe + '</span>'
                + '      <strong style="font-size:13px; color:var(--text-main); overflow-wrap:anywhere;">' + utils.escapeHtml(t.email) + '</strong>'
                + '    </div>'
                + '    <div class="trx-item-meta">'
                + '      <span>Tgl Catat: <strong>' + utils.formatTanggalIndo(t.tanggal) + '</strong></span>'
                + '      <span>Masa Aktif: ' + utils.formatTanggalIndo(t.tglMulai) + ' &rarr; ' + utils.formatTanggalIndo(t.tglBerakhir) + ' (' + t.durasiBulan + ' Bln)</span>'
                +        shopeeInfo.join('')
                + '    </div>'
                +      noteHtml
                + '  </div>'
                + '  <div class="trx-item-right">'
                + '    <div class="trx-amount-col">'
                + '      <div class="trx-amount-net">Net ' + utils.formatRupiah(t.net) + '</div>'
                + '      <div class="trx-amount-sub">Kotor ' + utils.formatRupiah(t.gross) + (t.feeAmount > 0 ? ' &minus; Pot. ' + utils.formatRupiah(t.feeAmount) : '') + '</div>'
                + '    </div>'
                + '    <button type="button" class="btn btn-danger-soft btn-sm" data-action="delete-trx" data-trx-id="' + utils.escapeHtml(t.id) + '" title="Hapus riwayat transaksi">Hapus</button>'
                + '  </div>'
                + '</div>';
        }).join('');
    }

    function openHistoryModal() {
        App.state.trxScopeAll = false;
        renderHistoryModal();
        document.getElementById('history-modal').classList.remove('hidden');
    }

    function closeHistoryModal() {
        document.getElementById('history-modal').classList.add('hidden');
    }

    function deleteTransaction(trxId) {
        openConfirmModal(
            'Hapus Riwayat Transaksi',
            'Hapus catatan transaksi ini dari riwayat omzet? Data slot aktif saat ini tidak akan terhapus.',
            function () {
                App.state.transactions = App.state.transactions.filter(function (t) { return t.id !== trxId; });
                App.store.saveAndMaybeSync();
                App.ui.renderAll();
                renderHistoryModal();
                utils.showToast('Riwayat transaksi berhasil dihapus.');
            }
        );
    }

    App.modals = {
        updateLivePpnPreview: updateLivePpnPreview,
        openGroupModal: openGroupModal,
        closeGroupModal: closeGroupModal,
        updateUserModalLiveCalc: updateUserModalLiveCalc,
        openUserModal: openUserModal,
        closeUserModal: closeUserModal,
        switchSheetsTab: switchSheetsTab,
        openSheetsModal: openSheetsModal,
        closeSheetsModal: closeSheetsModal,
        openConfirmModal: openConfirmModal,
        closeConfirmModal: closeConfirmModal,
        getFilteredHistoryTransactions: getFilteredHistoryTransactions,
        renderHistoryModal: renderHistoryModal,
        openHistoryModal: openHistoryModal,
        closeHistoryModal: closeHistoryModal,
        deleteTransaction: deleteTransaction
    };
})(window.SynthAl = window.SynthAl || {});
