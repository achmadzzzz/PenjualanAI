/**
 * auth.js — Autentikasi Admin & perpindahan tampilan Login <-> Dashboard.
 */
(function (App) {
    'use strict';

    var cfg = App.config;
    var utils = App.utils;

    function showLoginError(msg) {
        var box = document.getElementById('login-error');
        var txt = document.getElementById('login-error-text');
        txt.textContent = msg;
        box.classList.remove('hidden');
    }

    function hideLoginError() {
        document.getElementById('login-error').classList.add('hidden');
    }

    function showLoginView() {
        document.getElementById('app-view').classList.add('hidden');
        document.getElementById('login-view').classList.remove('hidden');
        document.getElementById('login-form').reset();
        hideLoginError();
    }

    function showAppView() {
        document.getElementById('login-view').classList.add('hidden');
        document.getElementById('app-view').classList.remove('hidden');
        App.sheets.updateConnectionBadge();
        App.ui.renderAll();
    }

    function performLogin(rawUser, rawPass) {
        var username = String(rawUser || '').trim().toLowerCase();
        var password = String(rawPass || '').trim();

        if (!username) {
            showLoginError('Username Admin wajib diisi.');
            return false;
        }
        if (!password) {
            showLoginError('Password Admin wajib diisi.');
            return false;
        }
        if (username !== cfg.ADMIN_CRED.username) {
            showLoginError('Username tidak ditemukan. Gunakan username: admin');
            return false;
        }
        if (password !== cfg.ADMIN_CRED.password) {
            showLoginError('Password salah. Gunakan password demo: admin123');
            return false;
        }

        hideLoginError();
        App.store.saveSession(true);
        showAppView();
        utils.showToast('Login berhasil! Selamat datang di SynthAl Digital.');
        return true;
    }

    App.auth = {
        showLoginError: showLoginError,
        hideLoginError: hideLoginError,
        showLoginView: showLoginView,
        showAppView: showAppView,
        performLogin: performLogin
    };
})(window.SynthAl = window.SynthAl || {});
