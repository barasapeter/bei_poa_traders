(function () {
    const grid = document.getElementById('cashierGrid');
    const filters = document.querySelectorAll('.cashier-filter');
    let cashiers = [];
    let selectedStatus = 'active';
    function escapeHtml(value) {
        const node = document.createElement('span');
        node.textContent = value ?? '';
        return node.innerHTML;
    }
    function statusLabel(status) {
        if (status === 'inactive') return 'Awaiting Activation';
        return status.charAt(0).toUpperCase() + status.slice(1);
    }
    async function copyText(value) {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(value);
            return;
        }
        const field = document.createElement('textarea');
        field.value = value;
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();
        document.execCommand('copy');
        field.remove();
    }
    function updateSummary() {
        document.getElementById('cashierTotal').textContent = cashiers.length;
        ['active', 'inactive', 'disabled'].forEach(status => {
            document.getElementById(`cashier${status.charAt(0).toUpperCase()}${status.slice(1)}`).textContent =
                cashiers.filter(cashier => cashier.status === status).length;
        });
    }
    function render() {
        updateSummary();
        const visible = selectedStatus ? cashiers.filter(cashier => cashier.status === selectedStatus) : cashiers;
        if (!visible.length) {
            grid.innerHTML = '<div class="cashier-empty"><i class="fas fa-user-shield"></i><p>No cashiers in this view.</p><a href="/cashiers/create">Create a cashier</a></div>';
            return;
        }
        grid.innerHTML = visible.map(cashier => {
            const details = [
                cashier.id_number ? `<div class="cashier-detail"><i class="fas fa-id-card"></i><span><small>ID number</small><strong>${escapeHtml(cashier.id_number)}</strong></span></div>` : '',
                cashier.main_phone ? `<div class="cashier-detail"><i class="fas fa-phone"></i><span><small>Main phone</small><strong>${escapeHtml(cashier.main_phone)}</strong></span></div>` : '',
                cashier.other_phone ? `<div class="cashier-detail"><i class="fas fa-phone"></i><span><small>Other phone</small><strong>${escapeHtml(cashier.other_phone)}</strong></span></div>` : ''
            ].filter(Boolean).join('');
            const added = cashier.created_at
                ? `<span class="cashier-added">Added ${new Date(cashier.created_at).toLocaleDateString()}</span>`
                : '';
            const credentials = cashier.status === 'inactive' && cashier.temporary_password
                ? `<div class="cashier-credentials">
                    <div class="cashier-credentials-head"><span><i class="fas fa-lock"></i> Temporary login</span><small>Share securely with this cashier</small></div>
                    <div class="cashier-login-values">
                        <span><small>ID number</small><code class="cashier-login-id">${escapeHtml(cashier.id_number)}</code></span>
                        <span><small>Temporary password</small><code class="cashier-login-password">${escapeHtml(cashier.temporary_password)}</code></span>
                    </div>
                    <button type="button" class="cashier-copy"><i class="fas fa-copy"></i> Copy login details</button>
                </div>`
                : '';

            return `<article class="cashier-card" data-id="${cashier.uuid}">
                <div class="cashier-card-head">
                    <div class="cashier-avatar">${cashier.avatar_image_url ? `<img src="${escapeHtml(cashier.avatar_image_url)}" alt="">` : '<i class="fas fa-user"></i>'}</div>
                    <div class="cashier-identity"><h3>${escapeHtml(cashier.name)}</h3><span>Cashier</span></div>
                    <span class="cashier-status ${cashier.status}">${statusLabel(cashier.status)}</span>
                </div>
                ${details ? `<div class="cashier-details">${details}</div>` : ''}
                ${credentials}
                <div class="cashier-card-foot">
                    ${added}
                    <div class="cashier-actions">
                        <button type="button" class="cashier-reset"><i class="fas fa-rotate-right"></i> ${cashier.status === 'inactive' ? 'New password' : 'Reset password'}</button>
                        <button type="button" class="cashier-toggle ${cashier.status === 'disabled' ? 'enable' : 'disable'}" data-status="${cashier.status === 'disabled' ? 'active' : 'disabled'}"><i class="fas fa-${cashier.status === 'disabled' ? 'user-check' : 'user-slash'}"></i> ${cashier.status === 'disabled' ? 'Enable access' : 'Disable access'}</button>
                    </div>
                </div>
            </article>`;
        }).join('');
    }
    async function load() {
        try {
            const response = await fetch('/api/v1/cashiers');
            if (response.status === 401) return window.location.href = '/';
            if (!response.ok) throw new Error();
            cashiers = await response.json();
            selectedStatus = cashiers.some(cashier => cashier.status === 'active') ? 'active' : '';
            filters.forEach(filter => {
                filter.classList.toggle('active', filter.dataset.status === selectedStatus);
            });
            render();
        } catch (_) {
            grid.innerHTML = '<div class="cashier-empty error"><i class="fas fa-circle-exclamation"></i><p>Cashiers could not be loaded.</p></div>';
        }
    }
    filters.forEach(button => button.addEventListener('click', function () {
        filters.forEach(filter => filter.classList.remove('active'));
        this.classList.add('active');
        selectedStatus = this.dataset.status;
        render();
    }));
    grid.addEventListener('click', async function (event) {
        const copyButton = event.target.closest('.cashier-copy');
        if (copyButton) {
            const card = copyButton.closest('.cashier-card');
            const idNumber = card.querySelector('.cashier-login-id')?.textContent || '';
            const password = card.querySelector('.cashier-login-password')?.textContent || '';
            try {
                await copyText(`ID number: ${idNumber}\nTemporary password: ${password}`);
                window.showToast?.('Login details copied.', 'success');
            } catch (_) {
                window.showToast?.('Could not copy the login details.', 'error');
            }
            return;
        }

        const resetButton = event.target.closest('.cashier-reset');
        if (resetButton) {
            const card = resetButton.closest('.cashier-card');
            const cashier = cashiers.find(item => item.uuid === card.dataset.id);
            const confirmed = await window.appConfirm({
                title: 'Reset cashier password?',
                message: `This will invalidate ${cashier?.name || 'this cashier'}\'s current password and require them to set a new one after signing in with temporary credentials.`,
                confirmLabel: 'Reset password',
                tone: 'danger',
                requirePassword: true
            });
            if (!confirmed) return;
            resetButton.disabled = true;
            try {
                const response = await fetch(`/api/v1/cashiers/${card.dataset.id}/reset-password`, {
                    method: 'POST'
                });
                const data = await response.json();
                if (!response.ok) {
                    window.showToast?.(data.detail || 'Password could not be reset.', 'error');
                    resetButton.disabled = false;
                    return;
                }
                cashiers = cashiers.map(item => item.uuid === data.uuid ? data : item);
                selectedStatus = 'inactive';
                filters.forEach(filter => {
                    filter.classList.toggle('active', filter.dataset.status === selectedStatus);
                });
                render();
                window.showToast?.('Temporary login created. Copy it from the cashier card.', 'success');
            } catch (_) {
                window.showToast?.('Network error. Please try again.', 'error');
                resetButton.disabled = false;
            }
            return;
        }

        const button = event.target.closest('.cashier-toggle');
        if (!button) return;
        const card = button.closest('.cashier-card');
        const disabling = button.dataset.status === 'disabled';
        const confirmed = await window.appConfirm({
            title: disabling ? 'Disable this cashier?' : 'Enable this cashier?',
            message: disabling
                ? 'The cashier will be signed out and unable to access the system until enabled again.'
                : 'The cashier will regain access using their existing credentials.',
            confirmLabel: disabling ? 'Disable cashier' : 'Enable cashier',
            tone: disabling ? 'danger' : 'primary',
            requirePassword: disabling
        });
        if (!confirmed) return;
        button.disabled = true;
        try {
            const response = await fetch(`/api/v1/cashiers/${card.dataset.id}/status`, {
                method: 'PATCH',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({status: button.dataset.status})
            });
            const data = await response.json();
            if (!response.ok) {
                window.showToast?.(data.detail || 'Cashier status could not be changed.', 'error');
                button.disabled = false;
                return;
            }
            cashiers = cashiers.map(cashier => cashier.uuid === data.uuid ? data : cashier);
            window.showToast?.(`Cashier ${data.status === 'disabled' ? 'disabled' : 'enabled'}.`, 'success');
            render();
        } catch (_) {
            window.showToast?.('Network error. Please try again.', 'error');
            button.disabled = false;
        }
    });
    load();
})();
