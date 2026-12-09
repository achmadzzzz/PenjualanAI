/**
 * state.js — State aplikasi terpusat (App.state), normalisasi data, & persistence (App.store).
 */
(function (App) {
    'use strict';

    var cfg = App.config;
    var storage = App.storage;
    var utils = App.utils;

    App.state = {
        groups: [],
        transactions: [],
        isLoggedIn: false,
        sheetsUrl: '',
        autoSync: true,
        isSyncing: false,
        currentCapacityFilter: 'all',
        selectedPeriodMonth: 'all',
        selectedPeriodYear: 'all',
        trxTypeFilter: 'all',
        trxScopeAll: false,
        confirmCallback: null,
        notifConfig: {
            waAdmin: cfg.DEFAULT_NOTIF_CONFIG.waAdmin,
            reminderDays: cfg.DEFAULT_NOTIF_CONFIG.reminderDays,
            fonnteToken: cfg.DEFAULT_NOTIF_CONFIG.fonnteToken,
            brandName: cfg.DEFAULT_NOTIF_CONFIG.brandName,
            defaultShopeeFee: cfg.DEFAULT_NOTIF_CONFIG.defaultShopeeFee,
            defaultShopeeFixed: cfg.DEFAULT_NOTIF_CONFIG.defaultShopeeFixed
        }
    };

    function buildDefaultGroups() {
        return [
            {
                id: 'GRP-001',
                packageName: 'Google AI Pro',
                adminEmail: 'admin.aipro01@gmail.com',
                tglAktif: utils.offsetDateStr(-35, 0),
                basePrice: 309000,
                ppnPercent: 11,
                expanded: true,
                users: [
                    { email: 'budi.santoso@gmail.com', shopeeUsername: 'budi_shop21', shopeeOrderNo: '261104SHP00101', tglAktif: utils.offsetDateStr(-4, -1), durasiBulan: 1, amountPaid: 90000, shopeeFeePercent: 0.5, shopeeFixedFee: 0, claimStatus: 'dana_cair', notes: 'Dana cair', renewalCount: 0 },
                    { email: 'siti.rahma@yahoo.com', shopeeUsername: 'siti.rahma99', shopeeOrderNo: '261109SHP00102', tglAktif: utils.offsetDateStr(1, -1), durasiBulan: 1, amountPaid: 85000, shopeeFeePercent: 0.5, shopeeFixedFee: 0, claimStatus: 'ganti_email', notes: 'Ganti email tgl 12', renewalCount: 1 },
                    { email: 'andi.wijaya@outlook.com', shopeeUsername: 'andi_wijaya88', shopeeOrderNo: '261110SHP00103', tglAktif: utils.offsetDateStr(2, -1), durasiBulan: 1, amountPaid: 80000, shopeeFeePercent: 0.5, shopeeFixedFee: 0, claimStatus: '', notes: '', renewalCount: 0 },
                    { email: 'dewi.lestari@gmail.com', shopeeUsername: 'dewi.store_id', shopeeOrderNo: '261120SHP00104', tglAktif: utils.offsetDateStr(-18, 0), durasiBulan: 1, amountPaid: 75000, shopeeFeePercent: 0.5, shopeeFixedFee: 0, claimStatus: 'klaim_garansi', notes: 'Menunggu verifikasi garansi', renewalCount: 0 },
                    { email: 'rizky.pratama@gmail.com', shopeeUsername: 'rizky_p77', shopeeOrderNo: '261130SHP00105', tglAktif: utils.offsetDateStr(-8, 0), durasiBulan: 1, amountPaid: 70000, shopeeFeePercent: 0.5, shopeeFixedFee: 0, claimStatus: 'dana_cair', notes: 'Dana cair', renewalCount: 0 }
                ]
            },
            {
                id: 'GRP-002',
                packageName: 'YouTube Premium Family',
                adminEmail: 'admin.ytfamily02@gmail.com',
                tglAktif: utils.offsetDateStr(-20, 0),
                basePrice: 139000,
                ppnPercent: 11,
                expanded: true,
                users: [
                    { email: 'nadia.putri@startup.io', shopeeUsername: 'nadia_putri04', shopeeOrderNo: '261113SHP00201', tglAktif: utils.offsetDateStr(5, -1), durasiBulan: 1, amountPaid: 35000, shopeeFeePercent: 0.5, shopeeFixedFee: 0 },
                    { email: 'hendra.kusuma@mail.com', shopeeUsername: 'hendra_ksm', shopeeOrderNo: '261130SHP00202', tglAktif: utils.offsetDateStr(-8, 0), durasiBulan: 3, amountPaid: 99000, shopeeFeePercent: 0.5, shopeeFixedFee: 0 },
                    { email: 'fajar.nugroho@gmail.com', shopeeUsername: 'fajar_ngr12', shopeeOrderNo: '261206SHP00203', tglAktif: utils.offsetDateStr(-2, 0), durasiBulan: 6, amountPaid: 195000, shopeeFeePercent: 0.5, shopeeFixedFee: 0 },
                    null,
                    null
                ]
            }
        ];
    }

    function normalizeGroup(g, idx) {
        var raw = g && typeof g === 'object' ? g : {};
        var rawUsers = Array.isArray(raw.users) ? raw.users : [];
        var cleanUsers = [];
        var nc = App.state.notifConfig;
        var defFee = nc && nc.defaultShopeeFee !== undefined ? nc.defaultShopeeFee : 0.5;
        var defFix = nc && nc.defaultShopeeFixed !== undefined ? nc.defaultShopeeFixed : 0;

        for (var i = 0; i < cfg.MAX_SLOTS; i++) {
            var u = rawUsers[i];
            if (u && typeof u === 'object' && u.email) {
                var dur = parseInt(u.durasiBulan, 10);
                var rawFee = u.shopeeFeePercent !== undefined && u.shopeeFeePercent !== null && u.shopeeFeePercent !== '' ? Number(u.shopeeFeePercent) : defFee;
                var rawFix = u.shopeeFixedFee !== undefined && u.shopeeFixedFee !== null && u.shopeeFixedFee !== '' ? Number(u.shopeeFixedFee) : defFix;
                cleanUsers.push({
                    email: String(u.email).trim(),
                    shopeeUsername: u.shopeeUsername ? String(u.shopeeUsername).trim().replace(/^@/, '') : '',
                    shopeeOrderNo: u.shopeeOrderNo ? String(u.shopeeOrderNo).trim() : '',
                    tglAktif: u.tglAktif ? String(u.tglAktif).split('T')[0] : utils.todayStr(),
                    durasiBulan: dur >= 1 && dur <= 36 ? dur : 1,
                    amountPaid: Math.max(0, Number(u.amountPaid) || 0),
                    shopeeFeePercent: isNaN(rawFee) ? defFee : Math.max(0, Math.min(50, rawFee)),
                    shopeeFixedFee: isNaN(rawFix) ? defFix : Math.max(0, Math.round(rawFix)),
                    claimStatus: u.claimStatus ? String(u.claimStatus).trim() : '',
                    notes: u.notes ? String(u.notes).trim() : '',
                    renewalCount: Math.max(0, parseInt(u.renewalCount, 10) || 0)
                });
            } else {
                cleanUsers.push(null);
            }
        }
        var baseP = raw.basePrice !== undefined ? Number(raw.basePrice) : (raw.packagePrice !== undefined ? Number(raw.packagePrice) : 0);
        var ppnP = raw.ppnPercent !== undefined && raw.ppnPercent !== null && raw.ppnPercent !== '' ? Number(raw.ppnPercent) : cfg.DEFAULT_PPN;
        return {
            id: raw.id ? String(raw.id) : ('GRP-' + (idx + 1)),
            packageName: raw.packageName ? String(raw.packageName).trim() : 'Paket Grup',
            adminEmail: raw.adminEmail ? String(raw.adminEmail).trim() : 'admin@gmail.com',
            tglAktif: raw.tglAktif ? String(raw.tglAktif).split('T')[0] : utils.todayStr(),
            basePrice: isNaN(baseP) ? 0 : Math.max(0, baseP),
            ppnPercent: isNaN(ppnP) ? cfg.DEFAULT_PPN : Math.max(0, ppnP),
            expanded: raw.expanded !== false,
            users: cleanUsers
        };
    }

    function normalizeTransaction(t, idx) {
        var raw = t && typeof t === 'object' ? t : {};
        var nc = App.state.notifConfig;
        var gross = Math.max(0, Number(raw.gross) || 0);
        var feePct = raw.feePercent !== undefined ? Number(raw.feePercent) : (nc.defaultShopeeFee || 0.5);
        var fixedFee = raw.fixedFee !== undefined ? Number(raw.fixedFee) : 0;
        var feeAmount = raw.feeAmount !== undefined ? Math.max(0, Number(raw.feeAmount) || 0) : (Math.round(gross * (feePct / 100)) + Math.round(fixedFee));
        var net = raw.net !== undefined ? Math.max(0, Number(raw.net) || 0) : Math.max(0, gross - feeAmount);
        return {
            id: raw.id ? String(raw.id) : ('TRX-' + (idx + 1)),
            tanggal: raw.tanggal ? String(raw.tanggal).split('T')[0] : utils.todayStr(),
            tipe: raw.tipe === 'perpanjang' ? 'perpanjang' : 'baru',
            groupId: raw.groupId ? String(raw.groupId) : '',
            packageName: raw.packageName ? String(raw.packageName) : 'Paket Grup',
            adminEmail: raw.adminEmail ? String(raw.adminEmail) : '',
            slotKe: Math.max(1, parseInt(raw.slotKe, 10) || 1),
            email: raw.email ? String(raw.email).trim() : '',
            shopeeUsername: raw.shopeeUsername ? String(raw.shopeeUsername).trim() : '',
            shopeeOrderNo: raw.shopeeOrderNo ? String(raw.shopeeOrderNo).trim() : '',
            durasiBulan: Math.max(1, parseInt(raw.durasiBulan, 10) || 1),
            tglMulai: raw.tglMulai ? String(raw.tglMulai).split('T')[0] : utils.todayStr(),
            tglBerakhir: raw.tglBerakhir ? String(raw.tglBerakhir).split('T')[0] : '',
            gross: gross,
            feePercent: isNaN(feePct) ? 0.5 : feePct,
            fixedFee: isNaN(fixedFee) ? 0 : fixedFee,
            feeAmount: feeAmount,
            net: net,
            catatan: raw.catatan ? String(raw.catatan).trim() : ''
        };
    }

    function seedTransactionsFromGroups(groupList) {
        var seeded = [];
        var nc = App.state.notifConfig;
        (groupList || []).forEach(function (g) {
            (g.users || []).forEach(function (u, idx) {
                if (!u || !u.email) return;
                var dur = u.durasiBulan || 1;
                var gross = Math.max(0, Number(u.amountPaid) || 0);
                var feePct = u.shopeeFeePercent !== undefined && u.shopeeFeePercent !== '' ? Number(u.shopeeFeePercent) : nc.defaultShopeeFee;
                var fixedFee = u.shopeeFixedFee !== undefined && u.shopeeFixedFee !== '' ? Number(u.shopeeFixedFee) : nc.defaultShopeeFixed;
                if (isNaN(feePct) || feePct < 0) feePct = 0;
                if (isNaN(fixedFee) || fixedFee < 0) fixedFee = 0;
                var feeAmount = Math.round(gross * (feePct / 100)) + Math.round(fixedFee);
                var net = Math.max(0, gross - feeAmount);

                seeded.push({
                    id: 'TRX-INIT-' + g.id + '-S' + (idx + 1),
                    tanggal: u.tglAktif || utils.todayStr(),
                    tipe: 'baru',
                    groupId: g.id,
                    packageName: g.packageName,
                    adminEmail: g.adminEmail,
                    slotKe: idx + 1,
                    email: u.email,
                    shopeeUsername: u.shopeeUsername || '',
                    shopeeOrderNo: u.shopeeOrderNo || '',
                    durasiBulan: dur,
                    tglMulai: u.tglAktif || utils.todayStr(),
                    tglBerakhir: utils.addMonthsToDateStr(u.tglAktif || utils.todayStr(), dur),
                    gross: gross,
                    feePercent: feePct,
                    fixedFee: Math.round(fixedFee),
                    feeAmount: feeAmount,
                    net: net,
                    catatan: u.notes || ''
                });
            });
        });
        seeded.sort(function (a, b) {
            return (b.tanggal || '').localeCompare(a.tanggal || '');
        });
        return seeded;
    }

    function saveLocalGroups() {
        storage.set(cfg.STORAGE_KEYS.GROUPS, JSON.stringify(App.state.groups));
    }

    function saveLocalTransactions() {
        storage.set(cfg.STORAGE_KEYS.TRANSACTIONS, JSON.stringify(App.state.transactions));
    }

    function saveLocalNotifConfig() {
        storage.set(cfg.STORAGE_KEYS.NOTIF_CONFIG, JSON.stringify(App.state.notifConfig));
    }

    function saveSession(loggedIn) {
        App.state.isLoggedIn = Boolean(loggedIn);
        if (App.state.isLoggedIn) {
            storage.set(cfg.STORAGE_KEYS.SESSION, 'true');
        } else {
            storage.remove(cfg.STORAGE_KEYS.SESSION);
        }
    }

    function saveAndMaybeSync() {
        saveLocalGroups();
        saveLocalTransactions();
        if (App.state.sheetsUrl && App.state.autoSync && App.sheets) {
            App.sheets.pushToGoogleSheets(true);
        }
    }

    function loadLocalData() {
        try {
            var rawCfg = storage.getWithMigration(cfg.STORAGE_KEYS.NOTIF_CONFIG, 'notif_config');
            if (rawCfg) {
                var parsedCfg = JSON.parse(rawCfg);
                var dFee = parsedCfg.defaultShopeeFee !== undefined ? Number(parsedCfg.defaultShopeeFee) : cfg.DEFAULT_NOTIF_CONFIG.defaultShopeeFee;
                var dFix = parsedCfg.defaultShopeeFixed !== undefined ? Number(parsedCfg.defaultShopeeFixed) : cfg.DEFAULT_NOTIF_CONFIG.defaultShopeeFixed;
                var savedBrand = typeof parsedCfg.brandName === 'string' && parsedCfg.brandName.trim() ? parsedCfg.brandName.trim() : cfg.DEFAULT_NOTIF_CONFIG.brandName;
                if (savedBrand.toLowerCase().indexOf(cfg.OLD_PREFIX.replace('_', '')) !== -1) {
                    savedBrand = cfg.DEFAULT_NOTIF_CONFIG.brandName;
                }
                App.state.notifConfig = {
                    waAdmin: typeof parsedCfg.waAdmin === 'string' ? parsedCfg.waAdmin : cfg.DEFAULT_NOTIF_CONFIG.waAdmin,
                    reminderDays: Math.max(1, Math.min(30, parseInt(parsedCfg.reminderDays, 10) || 7)),
                    fonnteToken: typeof parsedCfg.fonnteToken === 'string' ? parsedCfg.fonnteToken : '',
                    brandName: savedBrand,
                    defaultShopeeFee: isNaN(dFee) ? 0.5 : Math.max(0, Math.min(50, dFee)),
                    defaultShopeeFixed: isNaN(dFix) ? 0 : Math.max(0, Math.round(dFix))
                };
            }
        } catch (err) {
            App.state.notifConfig = {
                waAdmin: cfg.DEFAULT_NOTIF_CONFIG.waAdmin,
                reminderDays: cfg.DEFAULT_NOTIF_CONFIG.reminderDays,
                fonnteToken: cfg.DEFAULT_NOTIF_CONFIG.fonnteToken,
                brandName: cfg.DEFAULT_NOTIF_CONFIG.brandName,
                defaultShopeeFee: cfg.DEFAULT_NOTIF_CONFIG.defaultShopeeFee,
                defaultShopeeFixed: cfg.DEFAULT_NOTIF_CONFIG.defaultShopeeFixed
            };
        }

        try {
            var raw = storage.getWithMigration(cfg.STORAGE_KEYS.GROUPS, 'groups');
            if (raw) {
                var parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    App.state.groups = parsed.map(function (g, idx) { return normalizeGroup(g, idx); });
                } else {
                    App.state.groups = buildDefaultGroups().map(function (g, idx) { return normalizeGroup(g, idx); });
                    saveLocalGroups();
                }
            } else {
                App.state.groups = buildDefaultGroups().map(function (g, idx) { return normalizeGroup(g, idx); });
                saveLocalGroups();
            }
        } catch (err) {
            App.state.groups = buildDefaultGroups().map(function (g, idx) { return normalizeGroup(g, idx); });
        }

        try {
            var rawTrx = storage.get(cfg.STORAGE_KEYS.TRANSACTIONS);
            if (rawTrx) {
                var parsedTrx = JSON.parse(rawTrx);
                if (Array.isArray(parsedTrx)) {
                    App.state.transactions = parsedTrx.map(function (t, idx) { return normalizeTransaction(t, idx); });
                } else {
                    App.state.transactions = seedTransactionsFromGroups(App.state.groups);
                    saveLocalTransactions();
                }
            } else {
                App.state.transactions = seedTransactionsFromGroups(App.state.groups);
                saveLocalTransactions();
            }
        } catch (err) {
            App.state.transactions = seedTransactionsFromGroups(App.state.groups);
            saveLocalTransactions();
        }

        App.state.isLoggedIn = storage.getWithMigration(cfg.STORAGE_KEYS.SESSION, 'admin_session') === 'true';
        App.state.sheetsUrl = storage.getWithMigration(cfg.STORAGE_KEYS.SHEETS_URL, 'sheets_url') || '';
        var rawAuto = storage.getWithMigration(cfg.STORAGE_KEYS.AUTO_SYNC, 'autosync');
        App.state.autoSync = rawAuto === null ? true : rawAuto === 'true';
    }

    App.store = {
        buildDefaultGroups: buildDefaultGroups,
        normalizeGroup: normalizeGroup,
        normalizeTransaction: normalizeTransaction,
        seedTransactionsFromGroups: seedTransactionsFromGroups,
        saveLocalGroups: saveLocalGroups,
        saveLocalTransactions: saveLocalTransactions,
        saveLocalNotifConfig: saveLocalNotifConfig,
        saveSession: saveSession,
        saveAndMaybeSync: saveAndMaybeSync,
        loadLocalData: loadLocalData
    };
})(window.SynthAl = window.SynthAl || {});
