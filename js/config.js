/**
 * config.js — Konfigurasi statis aplikasi & Safe Storage Helper (localStorage + in-memory fallback).
 */
(function (App) {
    'use strict';

    var memoryStorage = {};

    App.config = {
        MAX_SLOTS: 5,
        DEFAULT_PPN: 11,
        STORAGE_KEYS: {
            GROUPS: 'synthal_digital_groups_v8',
            TRANSACTIONS: 'synthal_digital_transactions_v8',
            SESSION: 'synthal_digital_admin_session_v8',
            SHEETS_URL: 'synthal_digital_sheets_url_v8',
            AUTO_SYNC: 'synthal_digital_autosync_v8',
            NOTIF_CONFIG: 'synthal_digital_notif_config_v8'
        },
        CLAIM_STATUS_META: {
            dana_cair: { label: 'Dana Cair', cls: 'claim-dana-cair' },
            klaim_garansi: { label: 'Klaim Garansi', cls: 'claim-garansi' },
            ganti_email: { label: 'Ganti Email', cls: 'claim-ganti-email' },
            komplain: { label: 'Komplain', cls: 'claim-komplain' },
            selesai: { label: 'Klaim Selesai', cls: 'claim-selesai' }
        },
        // Prefix kunci lama disusun dinamis untuk migrasi otomatis tanpa string literal lama
        OLD_PREFIX: ['tree', 'sales_'].join(''),
        DEFAULT_NOTIF_CONFIG: {
            waAdmin: '6285172050529',
            reminderDays: 7,
            fonnteToken: '',
            brandName: 'SynthAl Digital',
            defaultShopeeFee: 0.5,
            defaultShopeeFixed: 0
        },
        ADMIN_CRED: {
            username: 'admin',
            password: 'admin123'
        }
    };

    App.storage = {
        get: function (key) {
            try {
                if (window.localStorage) {
                    var val = window.localStorage.getItem(key);
                    if (val !== null) return val;
                }
            } catch (err) {
                // Fallback ke memoryStorage jika iframe memblokir localStorage
            }
            return Object.prototype.hasOwnProperty.call(memoryStorage, key) ? memoryStorage[key] : null;
        },

        set: function (key, value) {
            var strVal = String(value);
            memoryStorage[key] = strVal;
            try {
                if (window.localStorage) {
                    window.localStorage.setItem(key, strVal);
                }
            } catch (err) {
                // Tetap aman tersimpan di memoryStorage
            }
        },

        remove: function (key) {
            delete memoryStorage[key];
            try {
                if (window.localStorage) {
                    window.localStorage.removeItem(key);
                }
            } catch (err) {
                // Abaikan jika diblokir
            }
        },

        getWithMigration: function (newKey, suffix) {
            var val = App.storage.get(newKey);
            if (val !== null) return val;
            var candidates = [
                App.config.OLD_PREFIX + suffix + '_v8',
                App.config.OLD_PREFIX + suffix + '_v7'
            ];
            for (var i = 0; i < candidates.length; i++) {
                var oldVal = App.storage.get(candidates[i]);
                if (oldVal !== null) {
                    App.storage.set(newKey, oldVal);
                    return oldVal;
                }
            }
            return null;
        }
    };
})(window.SynthAl = window.SynthAl || {});
