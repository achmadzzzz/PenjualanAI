/**
 * utils.js — Helper tanggal, formatter Rupiah, HTML escape/highlight, validator, generator ID, & Toast.
 */
(function (App) {
    'use strict';

    function todayStr() {
        var now = new Date();
        var y = now.getFullYear();
        var m = String(now.getMonth() + 1).padStart(2, '0');
        var d = String(now.getDate()).padStart(2, '0');
        return y + '-' + m + '-' + d;
    }

    function offsetDateStr(daysOffset, monthsOffset) {
        var now = new Date();
        var d = new Date(now.getFullYear(), now.getMonth() + (monthsOffset || 0), now.getDate() + (daysOffset || 0));
        var y = d.getFullYear();
        var m = String(d.getMonth() + 1).padStart(2, '0');
        var day = String(d.getDate()).padStart(2, '0');
        return y + '-' + m + '-' + day;
    }

    function addMonthsToDateStr(dateStr, months) {
        if (!dateStr) return '';
        var parts = String(dateStr).split('-');
        if (parts.length !== 3) return '';
        var y = parseInt(parts[0], 10);
        var m = parseInt(parts[1], 10) - 1;
        var d = parseInt(parts[2], 10);
        if (isNaN(y) || isNaN(m) || isNaN(d)) return '';
        var target = new Date(y, m + (parseInt(months, 10) || 1), d);
        return target.getFullYear() + '-' + String(target.getMonth() + 1).padStart(2, '0') + '-' + String(target.getDate()).padStart(2, '0');
    }

    function formatTanggalIndo(dateStr) {
        if (!dateStr) return '-';
        var parts = String(dateStr).split('-');
        if (parts.length !== 3) return dateStr;
        var months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        var mIdx = parseInt(parts[1], 10) - 1;
        var mName = months[mIdx] || parts[1];
        return parseInt(parts[2], 10) + ' ' + mName + ' ' + parts[0];
    }

    function getMonthNameIndo(monthNum) {
        var names = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        var idx = parseInt(monthNum, 10) - 1;
        return names[idx] || String(monthNum);
    }

    function formatPeriodLabel(ym) {
        if (!ym) return 'Semua Periode';
        var p = String(ym).split('-');
        if (p.length !== 2) return ym;
        return getMonthNameIndo(p[1]) + ' ' + p[0];
    }

    function formatRupiah(num) {
        var n = Math.round(Number(num) || 0);
        var neg = n < 0;
        var absStr = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        return (neg ? '-Rp ' : 'Rp ') + absStr;
    }

    function escapeHtml(str) {
        return String(str === null || str === undefined ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function highlightText(text, query) {
        var safe = escapeHtml(text);
        if (!query) return safe;
        var escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        var regex = new RegExp('(' + escapedQuery + ')', 'gi');
        return safe.replace(regex, '<mark class="search-hl">$1</mark>');
    }

    function isValidEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
    }

    function generateGroupId() {
        return 'GRP-' + Date.now().toString(36).toUpperCase() + '-' + Math.floor(100 + Math.random() * 900);
    }

    function generateTrxId() {
        return 'TRX-' + Date.now().toString(36).toUpperCase() + '-' + Math.floor(100 + Math.random() * 900);
    }

    function showToast(message, type) {
        var container = document.getElementById('toast-container');
        if (!container) return;
        var toast = document.createElement('div');
        toast.className = 'toast toast-' + (type || 'success');
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(function () {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(-8px)';
            setTimeout(function () {
                if (toast.parentNode) toast.parentNode.removeChild(toast);
            }, 260);
        }, 3200);
    }

    App.utils = {
        todayStr: todayStr,
        offsetDateStr: offsetDateStr,
        addMonthsToDateStr: addMonthsToDateStr,
        formatTanggalIndo: formatTanggalIndo,
        getMonthNameIndo: getMonthNameIndo,
        formatPeriodLabel: formatPeriodLabel,
        formatRupiah: formatRupiah,
        escapeHtml: escapeHtml,
        highlightText: highlightText,
        isValidEmail: isValidEmail,
        generateGroupId: generateGroupId,
        generateTrxId: generateTrxId,
        showToast: showToast
    };
})(window.SynthAl = window.SynthAl || {});
