/**
 * export.js — Ekspor data grup/slot dan riwayat transaksi ke format CSV (UTF-8 BOM).
 */
(function (App) {
    'use strict';

    var cfg = App.config;
    var utils = App.utils;
    var finance = App.finance;

    function downloadCSV(filename, headers, rows) {
        var csvContent = '\uFEFF' + [headers.join(',')].concat(rows.map(function (r) { return r.join(','); })).join('\n');
        var blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    function exportToCSV() {
        if (App.state.groups.length === 0) {
            utils.showToast('Belum ada data untuk diekspor.', 'error');
            return;
        }

        var headers = [
            'Nama Paket',
            'Email Admin',
            'Tgl Aktif Grup',
            'Harga Modal Dasar',
            'PPN (%)',
            'Total Modal (+PPN)',
            'Slot Ke',
            'Email Pembeli',
            'Durasi (Bulan)',
            'Tgl Aktif User',
            'Tgl Berakhir User',
            'Status',
            'Username Shopee',
            'No. Pesanan Shopee',
            'Harga Jual Shopee',
            'Potongan Shopee (%)',
            'Total Potongan Shopee (Rp)',
            'Dana Bersih (Net)',
            'Status Garansi',
            'Catatan Slot',
            'Jumlah Perpanjang'
        ];
        var rows = [];

        App.state.groups.forEach(function (g) {
            var fin = finance.getGroupFinancials(g);
            g.users.forEach(function (u, idx) {
                var dur = u ? (u.durasiBulan || 1) : '';
                var expDate = u ? utils.addMonthsToDateStr(u.tglAktif, dur) : '-';
                var stLabel = u ? finance.getExpiryStatus(expDate).label : 'Kosong';
                var uf = finance.getUserFinancials(u);
                rows.push([
                    '"' + g.packageName.replace(/"/g, '""') + '"',
                    '"' + g.adminEmail + '"',
                    g.tglAktif,
                    fin.basePrice,
                    fin.ppnPercent,
                    fin.totalModal,
                    idx + 1,
                    u ? '"' + u.email + '"' : '-',
                    u ? dur : '-',
                    u ? u.tglAktif : '-',
                    u ? expDate : '-',
                    '"' + stLabel + '"',
                    u && u.shopeeUsername ? '"' + u.shopeeUsername.replace(/"/g, '""') + '"' : '-',
                    u && u.shopeeOrderNo ? '"' + u.shopeeOrderNo.replace(/"/g, '""') + '"' : '-',
                    uf.gross,
                    u ? uf.feePercent : 0,
                    uf.feeAmount,
                    uf.net,
                    u && u.claimStatus && cfg.CLAIM_STATUS_META[u.claimStatus] ? '"' + cfg.CLAIM_STATUS_META[u.claimStatus].label + '"' : '-',
                    u && u.notes ? '"' + u.notes.replace(/"/g, '""') + '"' : '-',
                    u ? (u.renewalCount || 0) : 0
                ]);
            });
        });

        downloadCSV('synthal-digital-penjualan-' + utils.todayStr() + '.csv', headers, rows);
        utils.showToast('Data berhasil diekspor ke file CSV.');
    }

    function exportTransactionsToCSV() {
        var list = App.modals.getFilteredHistoryTransactions();
        if (list.length === 0) {
            utils.showToast('Belum ada riwayat transaksi untuk diekspor.', 'error');
            return;
        }
        var headers = [
            'TrxID', 'Tanggal', 'Tipe', 'GroupID', 'Nama Paket', 'Slot Ke',
            'Email Pembeli', 'Username Shopee', 'No. Pesanan Shopee', 'Durasi (Bulan)',
            'Tgl Mulai', 'Tgl Berakhir', 'Omzet Kotor', 'Potongan Shopee (Rp)', 'Dana Bersih (Net)', 'Catatan'
        ];
        var rows = list.map(function (t) {
            return [
                '"' + t.id + '"',
                t.tanggal,
                '"' + t.tipe + '"',
                '"' + t.groupId + '"',
                '"' + String(t.packageName || '').replace(/"/g, '""') + '"',
                t.slotKe,
                '"' + String(t.email || '').replace(/"/g, '""') + '"',
                '"' + String(t.shopeeUsername || '').replace(/"/g, '""') + '"',
                '"' + String(t.shopeeOrderNo || '').replace(/"/g, '""') + '"',
                t.durasiBulan,
                t.tglMulai,
                t.tglBerakhir,
                t.gross,
                t.feeAmount,
                t.net,
                '"' + String(t.catatan || '').replace(/"/g, '""') + '"'
            ];
        });
        downloadCSV('synthal-digital-riwayat-transaksi-' + utils.todayStr() + '.csv', headers, rows);
        utils.showToast('Riwayat transaksi berhasil diekspor ke CSV.');
    }

    App.exporter = {
        exportToCSV: exportToCSV,
        exportTransactionsToCSV: exportTransactionsToCSV
    };
})(window.SynthAl = window.SynthAl || {});
