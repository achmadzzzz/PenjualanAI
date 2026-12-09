/**
 * ui-dashboard.js — Render Period Bar, KPI Stats, Alert Banner, dan Tree View Grup/Slot.
 */
(function (App) {
    'use strict';

    var cfg = App.config;
    var utils = App.utils;
    var finance = App.finance;

    function populatePeriodYearOptions() {
        var sel = document.getElementById('period-year-select');
        if (!sel) return;
        var yearsMap = {};
        var currentY = utils.todayStr().slice(0, 4);
        yearsMap[currentY] = true;
        App.state.groups.forEach(function (g) {
            if (g.tglAktif && g.tglAktif.length >= 4) yearsMap[g.tglAktif.slice(0, 4)] = true;
            (g.users || []).forEach(function (u) {
                if (u && u.tglAktif && u.tglAktif.length >= 4) yearsMap[u.tglAktif.slice(0, 4)] = true;
            });
        });
        App.state.transactions.forEach(function (t) {
            if (t.tanggal && t.tanggal.length >= 4) yearsMap[t.tanggal.slice(0, 4)] = true;
        });

        var years = Object.keys(yearsMap).sort(function (a, b) { return b.localeCompare(a); });
        var html = '<option value="all">Semua Tahun</option>' + years.map(function (y) {
            return '<option value="' + utils.escapeHtml(y) + '">' + utils.escapeHtml(y) + '</option>';
        }).join('');
        sel.innerHTML = html;
        if (App.state.selectedPeriodYear !== 'all' && yearsMap[App.state.selectedPeriodYear]) {
            sel.value = App.state.selectedPeriodYear;
        } else {
            sel.value = 'all';
            App.state.selectedPeriodYear = 'all';
        }
    }

    function renderPeriodBar() {
        var ym = finance.getSelectedPeriodYM();
        var badge = document.getElementById('active-period-badge');
        var monthSel = document.getElementById('period-month-select');
        var yearSel = document.getElementById('period-year-select');
        var btnAll = document.getElementById('btn-period-all');
        var btnCur = document.getElementById('btn-period-current');
        var histBadge = document.getElementById('history-count-badge');

        if (badge) badge.textContent = utils.formatPeriodLabel(ym);
        if (monthSel && monthSel.value !== App.state.selectedPeriodMonth) monthSel.value = App.state.selectedPeriodMonth;
        if (yearSel && yearSel.value !== App.state.selectedPeriodYear) yearSel.value = App.state.selectedPeriodYear;

        var nowYM = utils.todayStr().slice(0, 7);
        if (btnAll) {
            btnAll.className = !ym ? 'btn btn-indigo-soft btn-sm' : 'btn btn-outline btn-sm';
        }
        if (btnCur) {
            btnCur.className = ym === nowYM ? 'btn btn-indigo-soft btn-sm' : 'btn btn-outline btn-sm';
        }
        if (histBadge) {
            histBadge.textContent = finance.getTransactionsForPeriod(ym).length;
        }
    }

    function renderStats() {
        var ym = finance.getSelectedPeriodYM();
        var periodTrx = finance.getTransactionsForPeriod(ym);
        var visibleGroups = ym ? App.state.groups.filter(function (g) {
            var gYM = g.tglAktif ? String(g.tglAktif).slice(0, 7) : '';
            var hasTrx = periodTrx.some(function (t) { return t.groupId === g.id; });
            return (gYM && gYM <= ym) || hasTrx;
        }) : App.state.groups;

        var totalGroups = visibleGroups.length;
        var totalCap = totalGroups * cfg.MAX_SLOTS;
        var filledSlots = 0;
        var fullGroups = 0;
        var totalBase = 0;
        var totalPpn = 0;
        var totalModal = 0;
        var totalGross = 0;
        var totalFee = 0;
        var totalPaid = 0;

        visibleGroups.forEach(function (g) {
            var filled = finance.getFilledCount(g);
            filledSlots += filled;
            if (filled >= cfg.MAX_SLOTS) fullGroups++;

            var fin = finance.getGroupFinancials(g);
            totalBase += fin.basePrice;
            totalPpn += fin.ppnAmount;
            totalModal += fin.totalModal;
        });

        if (ym || App.state.transactions.length > 0) {
            periodTrx.forEach(function (t) {
                totalGross += Number(t.gross) || 0;
                totalFee += Number(t.feeAmount) || 0;
                totalPaid += Number(t.net) || 0;
            });
        } else {
            visibleGroups.forEach(function (g) {
                var fin = finance.getGroupFinancials(g);
                totalGross += fin.grossCollected;
                totalFee += fin.totalShopeeFee;
                totalPaid += fin.collected;
            });
        }

        var totalProfit = totalPaid - totalModal;
        var slotPct = totalCap > 0 ? Math.round((filledSlots / totalCap) * 100) : 0;
        var periodSuffix = ym ? ' (' + utils.formatPeriodLabel(ym) + ')' : '';

        document.getElementById('stat-groups-slots').textContent = totalGroups + ' Grup · ' + filledSlots + ' / ' + totalCap;
        document.getElementById('stat-slots-bar').style.width = slotPct + '%';
        document.getElementById('stat-full-info').textContent = fullGroups + ' grup penuh (5/5) · ' + slotPct + '% terisi';
        document.getElementById('stat-total-modal').textContent = utils.formatRupiah(totalModal);
        document.getElementById('stat-modal-breakdown').textContent = 'Dasar: ' + utils.formatRupiah(totalBase) + ' + PPN: ' + utils.formatRupiah(totalPpn);
        document.getElementById('stat-total-paid').textContent = utils.formatRupiah(totalPaid);
        document.getElementById('stat-paid-breakdown').textContent = 'Kotor: ' + utils.formatRupiah(totalGross) + ' − Pot: ' + utils.formatRupiah(totalFee) + ' · ' + periodTrx.length + ' trx' + periodSuffix;

        var profitEl = document.getElementById('stat-total-profit');
        var profitLabel = document.getElementById('stat-profit-label');
        var profitIcon = document.getElementById('stat-profit-icon');

        profitEl.textContent = (totalProfit > 0 ? '+' : '') + utils.formatRupiah(totalProfit);

        if (totalProfit >= 0) {
            profitEl.className = 'stat-value text-emerald';
            profitLabel.className = 'stat-sub text-emerald';
            profitLabel.textContent = (totalProfit === 0 ? 'Impas (Break-even)' : 'Untung / Profit') + periodSuffix;
            profitIcon.className = 'stat-icon icon-emerald';
        } else {
            profitEl.className = 'stat-value text-rose';
            profitLabel.className = 'stat-sub text-rose';
            profitLabel.textContent = 'Kurang dari modal (+PPN)' + periodSuffix;
            profitIcon.className = 'stat-icon icon-rose';
        }
    }

    function renderAlertBanner() {
        var banner = document.getElementById('notif-alert-banner');
        var descEl = document.getElementById('alert-banner-desc');
        var waBtn = document.getElementById('btn-wa-manual-alert');
        var alerts = finance.collectAlertUsers();

        if (alerts.expired.length === 0 && alerts.expiring.length === 0) {
            banner.classList.add('hidden');
            return;
        }

        banner.classList.remove('hidden');
        banner.classList.toggle('warning-only', alerts.expired.length === 0);

        var parts = [];
        if (alerts.expired.length > 0) {
            parts.push('<span class="alert-pill alert-pill-expired">' + alerts.expired.length + ' User Expired</span>');
        }
        if (alerts.expiring.length > 0) {
            parts.push('<span class="alert-pill alert-pill-expiring">' + alerts.expiring.length + ' Segera Habis (&le; H-' + (App.state.notifConfig.reminderDays || 7) + ')</span>');
        }
        parts.push('<span>Jadwal cek otomatis Google Sheets: <strong>di atas 09:00 WIB harian</strong>.</span>');
        descEl.innerHTML = parts.join(' ');
        waBtn.classList.toggle('hidden', alerts.expired.length === 0);
    }

    function renderTree() {
        var query = document.getElementById('search-input').value.trim().toLowerCase();
        var container = document.getElementById('tree-container');
        var emptyState = document.getElementById('empty-state');
        var ym = finance.getSelectedPeriodYM();
        var periodTrx = finance.getTransactionsForPeriod(ym);

        document.getElementById('clear-search-btn').classList.toggle('hidden', !query);

        var filtered = App.state.groups.filter(function (g) {
            if (ym) {
                var gYM = g.tglAktif ? String(g.tglAktif).slice(0, 7) : '';
                var hasTrx = periodTrx.some(function (t) { return t.groupId === g.id; });
                if ((!gYM || gYM > ym) && !hasTrx) return false;
            }

            var filled = finance.getFilledCount(g);
            if (App.state.currentCapacityFilter === 'available' && filled >= cfg.MAX_SLOTS) return false;
            if (App.state.currentCapacityFilter === 'full' && filled < cfg.MAX_SLOTS) return false;
            if (App.state.currentCapacityFilter === 'attention') {
                var hasIssue = g.users.some(function (u) {
                    if (!u) return false;
                    var exp = utils.addMonthsToDateStr(u.tglAktif, u.durasiBulan || 1);
                    var st = finance.getExpiryStatus(exp);
                    return st.code === 'expired' || st.code === 'expiring';
                });
                if (!hasIssue) return false;
            }
            if (App.state.currentCapacityFilter === 'notes') {
                var hasNoteOrClaim = g.users.some(function (u) {
                    return Boolean(u && (u.claimStatus || u.notes));
                });
                if (!hasNoteOrClaim) return false;
            }

            if (!query) return true;
            var matchGroup = g.adminEmail.toLowerCase().indexOf(query) !== -1
                || g.packageName.toLowerCase().indexOf(query) !== -1
                || g.id.toLowerCase().indexOf(query) !== -1;
            var matchUser = g.users.some(function (u) {
                if (!u) return false;
                var claimLbl = (u.claimStatus && cfg.CLAIM_STATUS_META[u.claimStatus]) ? cfg.CLAIM_STATUS_META[u.claimStatus].label.toLowerCase() : '';
                return u.email.toLowerCase().indexOf(query) !== -1
                    || (u.shopeeUsername && u.shopeeUsername.toLowerCase().indexOf(query) !== -1)
                    || (u.shopeeOrderNo && u.shopeeOrderNo.toLowerCase().indexOf(query) !== -1)
                    || (u.notes && u.notes.toLowerCase().indexOf(query) !== -1)
                    || (claimLbl && claimLbl.indexOf(query) !== -1);
            });
            return matchGroup || matchUser;
        });

        if (filtered.length === 0) {
            container.innerHTML = '';
            emptyState.classList.remove('hidden');
            return;
        }

        emptyState.classList.add('hidden');

        container.innerHTML = filtered.map(function (g) {
            var filled = finance.getFilledCount(g);
            var isFull = filled >= cfg.MAX_SLOTS;
            var pct = Math.round((filled / cfg.MAX_SLOTS) * 100);
            var isExpanded = query ? true : g.expanded;
            var fin = finance.getGroupFinancials(g);
            var groupTrx = periodTrx.filter(function (t) { return t.groupId === g.id; });
            var displayNet = fin.collected;
            var displayFee = fin.totalShopeeFee;
            if (ym || App.state.transactions.length > 0) {
                displayNet = 0;
                displayFee = 0;
                groupTrx.forEach(function (t) {
                    displayNet += Number(t.net) || 0;
                    displayFee += Number(t.feeAmount) || 0;
                });
            }
            var diff = displayNet - fin.totalModal;
            var diffLabel = diff > 0 ? 'Untung' : (diff === 0 ? 'Impas' : 'Kurang');
            var periodTag = ym ? ' (' + utils.formatPeriodLabel(ym) + ')' : '';

            var chevronSvg = isExpanded
                ? '<svg class="svg-icon" width="16" height="16" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"></polyline></svg>'
                : '<svg class="svg-icon" width="16" height="16" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"></polyline></svg>';

            var childrenHtml = g.users.map(function (u, idx) {
                var slotNum = idx + 1;
                if (u) {
                    var dur = u.durasiBulan || 1;
                    var expDate = utils.addMonthsToDateStr(u.tglAktif, dur);
                    var expStatus = finance.getExpiryStatus(expDate);
                    var uf = finance.getUserFinancials(u);
                    var shopeeHtml = '';
                    if (u.shopeeUsername) {
                        shopeeHtml += '<span class="shopee-chip">@' + utils.highlightText(u.shopeeUsername.replace(/^@/, ''), query) + '</span>';
                    }
                    if (u.shopeeOrderNo) {
                        shopeeHtml += '<span class="shopee-chip">#' + utils.highlightText(u.shopeeOrderNo, query) + '</span>';
                    }

                    var feeTextParts = [];
                    if (uf.feePercent > 0) feeTextParts.push(uf.feePercent + '%');
                    if (uf.fixedFee > 0) feeTextParts.push('+' + utils.formatRupiah(uf.fixedFee));
                    var feeHtml = uf.feeAmount > 0
                        ? '<span class="fee-chip">Pot. ' + feeTextParts.join(' ') + ' (-' + utils.formatRupiah(uf.feeAmount) + ')</span>'
                        : '';
                    var renewChip = (u.renewalCount && u.renewalCount > 0)
                        ? '<span class="renew-count-chip" title="Sudah diperpanjang ' + u.renewalCount + 'x">&#8635; ' + u.renewalCount + 'x</span>'
                        : '';
                    var claimMeta = (u.claimStatus && cfg.CLAIM_STATUS_META[u.claimStatus]) ? cfg.CLAIM_STATUS_META[u.claimStatus] : null;
                    var claimChip = claimMeta
                        ? '<span class="claim-chip ' + claimMeta.cls + '">' + utils.escapeHtml(claimMeta.label) + '</span>'
                        : '';
                    var noteRowHtml = u.notes
                        ? '<div class="slot-note-row"><svg class="svg-icon" width="13" height="13" style="color:var(--indigo-600);" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg><span>' + utils.highlightText(u.notes, query) + '</span></div>'
                        : '';

                    return ''
                        + '<div class="tree-node">'
                        + '  <div class="slot-filled">'
                        + '    <div class="slot-left">'
                        + '      <span class="slot-num slot-num-filled">#' + slotNum + '</span>'
                        + '      <div class="slot-user-details">'
                        + '        <div class="slot-top-line">'
                        + '          <span class="slot-email">' + utils.highlightText(u.email, query) + '</span>'
                        + '          <span class="duration-pill">' + dur + ' Bulan</span>'
                        + '          <span class="status-chip ' + expStatus.cls + '">' + expStatus.label + '</span>'
                        +            renewChip
                        +            claimChip
                        + '        </div>'
                        + '        <div class="slot-meta">'
                        + '          <span>' + utils.formatTanggalIndo(u.tglAktif) + ' &rarr; <strong>' + utils.formatTanggalIndo(expDate) + '</strong></span>'
                        +            shopeeHtml
                        + '          <span class="paid-badge" title="Harga Jual Kotor: ' + utils.formatRupiah(uf.gross) + '">Net ' + utils.formatRupiah(uf.net) + '</span>'
                        +            feeHtml
                        + '        </div>'
                        +          noteRowHtml
                        + '      </div>'
                        + '    </div>'
                        + '    <div class="slot-actions">'
                        + '      <button type="button" class="btn btn-emerald-soft btn-sm" data-action="renew-user" data-gid="' + utils.escapeHtml(g.id) + '" data-slot="' + idx + '" title="Perpanjang +1 Bulan &amp; catat riwayat">+1 Bln</button>'
                        + '      <button type="button" class="btn btn-indigo-soft btn-sm" data-action="edit-user" data-gid="' + utils.escapeHtml(g.id) + '" data-slot="' + idx + '">Edit</button>'
                        + '      <button type="button" class="btn btn-danger-soft btn-sm" data-action="clear-user" data-gid="' + utils.escapeHtml(g.id) + '" data-slot="' + idx + '">Hapus</button>'
                        + '    </div>'
                        + '  </div>'
                        + '</div>';
                }

                return ''
                    + '<div class="tree-node">'
                    + '  <div class="slot-empty">'
                    + '    <div style="display:flex; align-items:center; gap:10px;">'
                    + '      <span class="slot-num slot-num-empty">#' + slotNum + '</span>'
                    + '      <span class="slot-empty-text">Slot kosong &mdash; siap diisi pembeli baru</span>'
                    + '    </div>'
                    + '    <button type="button" class="btn btn-indigo-soft btn-sm" data-action="add-user" data-gid="' + utils.escapeHtml(g.id) + '" data-slot="' + idx + '">+ Isi Slot User</button>'
                    + '  </div>'
                    + '</div>';
            }).join('');

            return ''
                + '<div class="group-card">'
                + '  <div class="group-header ' + (isExpanded ? '' : 'collapsed') + '">'
                + '    <div class="group-main">'
                + '      <button type="button" class="toggle-tree-btn" data-action="toggle-group" data-gid="' + utils.escapeHtml(g.id) + '" title="' + (isExpanded ? 'Tutup cabang' : 'Buka cabang') + '">' + chevronSvg + '</button>'
                + '      <div class="group-info">'
                + '        <div class="group-title-row">'
                + '          <span class="badge badge-admin">ADMIN</span>'
                + '          <span class="badge badge-pkg">' + utils.highlightText(g.packageName, query) + '</span>'
                + '          <span class="group-email">' + utils.highlightText(g.adminEmail, query) + '</span>'
                + '          <span class="badge ' + (isFull ? 'badge-slot-ok' : 'badge-slot-open') + '">' + filled + ' / ' + cfg.MAX_SLOTS + ' User</span>'
                + '        </div>'
                + '        <div class="group-meta-row">'
                + '          <span>Tgl Aktif Grup: <strong>' + utils.formatTanggalIndo(g.tglAktif) + '</strong></span>'
                + '          <div class="progress-wrap">'
                + '            <div class="progress-track"><div class="progress-bar ' + (isFull ? 'bar-emerald' : 'bar-indigo') + '" style="width:' + pct + '%"></div></div>'
                + '            <span class="tabular-nums" style="font-size:11.5px; font-weight:700;">' + pct + '%</span>'
                + '          </div>'
                + '        </div>'
                + '        <div class="finance-pills">'
                + '          <span class="pill pill-slate">Modal/bln: ' + utils.formatRupiah(fin.basePrice) + ' + PPN ' + fin.ppnPercent + '% = <strong>' + utils.formatRupiah(fin.totalModal) + '</strong></span>'
                + '          <span class="pill pill-indigo">Bersih' + utils.escapeHtml(periodTag) + ': <strong>' + utils.formatRupiah(displayNet) + '</strong>' + (displayFee > 0 ? ' (Pot. -' + utils.formatRupiah(displayFee) + ')' : '') + '</span>'
                + '          <span class="pill ' + (diff >= 0 ? 'pill-emerald' : 'pill-rose') + '">' + diffLabel + ': <strong>' + (diff > 0 ? '+' : '') + utils.formatRupiah(diff) + '</strong></span>'
                + '        </div>'
                + '      </div>'
                + '    </div>'
                + '    <div class="group-actions">'
                + '      <button type="button" class="btn btn-outline btn-sm" data-action="edit-group" data-gid="' + utils.escapeHtml(g.id) + '">Edit</button>'
                + '      <button type="button" class="btn btn-danger-soft btn-sm" data-action="delete-group" data-gid="' + utils.escapeHtml(g.id) + '">Hapus</button>'
                + '    </div>'
                + '  </div>'
                + '  <div class="tree-body ' + (isExpanded ? '' : 'hidden') + '">'
                + '    <div class="tree-children">' + childrenHtml + '</div>'
                + '  </div>'
                + '</div>';
        }).join('');
    }

    function renderAll() {
        populatePeriodYearOptions();
        renderPeriodBar();
        renderStats();
        renderAlertBanner();
        renderTree();
    }

    App.ui = {
        populatePeriodYearOptions: populatePeriodYearOptions,
        renderPeriodBar: renderPeriodBar,
        renderStats: renderStats,
        renderAlertBanner: renderAlertBanner,
        renderTree: renderTree,
        renderAll: renderAll
    };
})(window.SynthAl = window.SynthAl || {});
