(function () {
    const sidebar = document.getElementById('sidebar');
    const openButton = document.getElementById('mobileToggle');
    const closeButton = document.getElementById('sidebarToggle');
    const overlay = document.getElementById('sidebarOverlay');
    const logoutButton = document.getElementById('logoutBtn');
    const mobileLayout = window.matchMedia('(max-width: 960px)');
    const requestedRecordId = new URLSearchParams(window.location.search).get('focus');

    window.requestedRecordId = requestedRecordId;
    window.focusRequestedRecord = function (scope = document) {
        if (!requestedRecordId || !scope) return false;
        const record = Array.from(scope.querySelectorAll('[data-id]'))
            .find(element => element.dataset.id === requestedRecordId);
        if (!record) return false;
        if (record.dataset.focusApplied !== 'true') {
            record.dataset.focusApplied = 'true';
            record.classList.add('record-focus-highlight');
            requestAnimationFrame(() => record.scrollIntoView({
                behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                block: 'center'
            }));
        }
        return true;
    };

    window.setDialogScrollLock = function (locked) {
        document.documentElement.classList.toggle('dialog-open', locked);
        document.body.classList.toggle('dialog-open', locked);
    };

    function setDrawer(open) {
        if (!sidebar) return;
        const shouldOpen = mobileLayout.matches && open;
        sidebar.classList.toggle('open', shouldOpen);
        overlay?.classList.toggle('active', shouldOpen);
        document.body.classList.toggle('sidebar-open', shouldOpen);
        openButton?.setAttribute('aria-expanded', String(shouldOpen));
        openButton?.setAttribute(
            'aria-label',
            shouldOpen ? 'Close navigation' : 'Open navigation'
        );
        sidebar.setAttribute(
            'aria-hidden',
            String(mobileLayout.matches && !shouldOpen)
        );
    }

    function markCurrentPage() {
        const path = window.location.pathname.replace(/\/+$/, '') || '/';
        let match;
        document.querySelectorAll('.sidebar-nav a').forEach(link => {
            link.classList.remove('active');
            const href = (link.getAttribute('href') || '').replace(/\/+$/, '');
            if (href && (path === href || path.startsWith(`${href}/`))) {
                if (!match || href.length > match.href.length) match = {link, href};
            }
        });
        match?.link.classList.add('active');
    }

    window.showToast = function (message, type = 'info') {
        let region = document.getElementById('toastRegion');
        if (!region) {
            region = document.createElement('div');
            region.id = 'toastRegion';
            region.className = 'toast-region';
            region.setAttribute('aria-live', 'polite');
            document.body.appendChild(region);
        }
        const toast = document.createElement('div');
        toast.className = `app-toast ${type}`;
        const icon = type === 'error' ? 'circle-exclamation' :
            type === 'success' ? 'circle-check' : 'circle-info';
        toast.innerHTML = `<i class="fas fa-${icon}"></i><span></span>`;
        toast.querySelector('span').textContent = message;
        region.appendChild(toast);
        requestAnimationFrame(() => toast.classList.add('show'));
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 180);
        }, 3200);
    };

    window.appConfirm = function ({
        title,
        message,
        confirmLabel = 'Confirm',
        tone = 'primary',
        requirePassword = false
    }) {
        return new Promise(resolve => {
            const previousDialog = document.querySelector('.action-dialog');
            if (previousDialog) {
                previousDialog.remove();
                window.setDialogScrollLock(false);
            }
            const dialog = document.createElement('dialog');
            dialog.className = `action-dialog ${tone}`;
            dialog.tabIndex = -1;
            dialog.innerHTML = `
                <form method="dialog" class="action-dialog-card">
                    <div class="dialog-icon"><i class="fas"></i></div>
                    <div class="dialog-copy">
                        <span class="dialog-eyebrow"></span>
                        <h2></h2>
                        <p></p>
                    </div>
                    <label class="dialog-password">
                        <span>Your password</span>
                        <div><i class="fas fa-lock"></i><input type="password" autocomplete="current-password" placeholder="Enter password to continue"></div>
                    </label>
                    <div class="dialog-error" role="alert"></div>
                    <div class="dialog-actions">
                        <button type="button" class="dialog-cancel">Cancel</button>
                        <button type="button" class="dialog-confirm"></button>
                    </div>
                </form>`;
            const icon = dialog.querySelector('.dialog-icon i');
            icon.classList.add(
                tone === 'danger' ? 'fa-triangle-exclamation' : 'fa-shield-halved'
            );
            dialog.querySelector('.dialog-eyebrow').textContent =
                requirePassword ? 'Authorize' : 'Please confirm';
            dialog.querySelector('h2').textContent = title;
            dialog.querySelector('.dialog-copy p').textContent = message;
            const passwordField = dialog.querySelector('.dialog-password');
            passwordField.hidden = !requirePassword;
            const confirmButton = dialog.querySelector('.dialog-confirm');
            confirmButton.textContent = confirmLabel;
            const cancelButton = dialog.querySelector('.dialog-cancel');
            const form = dialog.querySelector('form');
            const error = dialog.querySelector('.dialog-error');
            let settled = false;
            function finish(result) {
                if (settled) return;
                settled = true;
                dialog.close();
                dialog.remove();
                window.setDialogScrollLock(false);
                resolve(result);
            }
            cancelButton.addEventListener('click', () => finish(false));
            form.addEventListener('submit', event => {
                event.preventDefault();
                confirmButton.click();
            });
            dialog.addEventListener('cancel', event => {
                event.preventDefault();
                finish(false);
            });
            dialog.addEventListener('click', event => {
                if (event.target === dialog) finish(false);
            });
            confirmButton.addEventListener('click', async () => {
                error.textContent = '';
                if (requirePassword) {
                    const password = dialog.querySelector('input').value;
                    if (!password) {
                        error.textContent = 'Enter your password to continue.';
                        return;
                    }
                    confirmButton.disabled = true;
                    confirmButton.innerHTML =
                        '<span class="ui-spinner"></span><span>Verifying…</span>';
                    try {
                        const response = await fetch('/api/v1/auth/elevate', {
                            method: 'POST',
                            headers: {'Content-Type': 'application/json'},
                            body: JSON.stringify({password})
                        });
                        if (!response.ok) {
                            const data = await response.json();
                            error.textContent =
                                data.detail || 'Password verification failed.';
                            confirmButton.disabled = false;
                            confirmButton.textContent = confirmLabel;
                            return;
                        }
                    } catch (_) {
                        error.textContent = 'Could not verify your password.';
                        confirmButton.disabled = false;
                        confirmButton.textContent = confirmLabel;
                        return;
                    }
                }
                finish(true);
            });
            document.body.appendChild(dialog);
            window.setDialogScrollLock(true);
            dialog.showModal();
            setTimeout(() => {
                (requirePassword ? dialog : cancelButton).focus();
            }, 30);
        });
    };

    openButton?.addEventListener('click', () => setDrawer(true));
    closeButton?.addEventListener('click', () => setDrawer(false));
    overlay?.addEventListener('click', () => setDrawer(false));
    mobileLayout.addEventListener('change', () => setDrawer(false));
    document.querySelectorAll('.sidebar a').forEach(link => {
        link.addEventListener('click', () => setDrawer(false));
    });
    document.querySelectorAll('[data-href]').forEach(element => {
        element.addEventListener('click', function () {
            if (this.dataset.href) window.location.href = this.dataset.href;
        });
        if (element.getAttribute('role') === 'link') {
            element.addEventListener('keydown', function (event) {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    if (this.dataset.href) window.location.href = this.dataset.href;
                }
            });
        }
    });
    logoutButton?.addEventListener('click', () => {
        window.location.href = '/logout';
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') setDrawer(false);
        const target = event.target;
        const typing = target instanceof HTMLInputElement ||
            target instanceof HTMLTextAreaElement ||
            target instanceof HTMLSelectElement ||
            target?.isContentEditable;
        if (!typing && event.key.toLowerCase() === 'n') {
            event.preventDefault();
            window.location.href = '/orders/create';
        }
    });

    markCurrentPage();
    document.querySelector('.trash-nav')?.addEventListener('click', async event => {
        event.preventDefault();
        const confirmed = await window.appConfirm({title:'Open protected Trash?', message:'Enter your administrator password to view deleted records.', confirmLabel:'Open Trash', tone:'danger', requirePassword:true});
        if (confirmed) window.location.href = '/trash';
    });
    setDrawer(false);
})();
