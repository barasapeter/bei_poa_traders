(function () {
    const grid = document.getElementById('cashierGrid');
    const filters = document.querySelectorAll('.cashier-filter');
    let cashiers = [];
    let selectedStatus = '';
    function escapeHtml(value) {
        const node = document.createElement('span');
        node.textContent = value ?? '—';
        return node.innerHTML;
    }
    function statusLabel(status) {
        if (status === 'inactive') return 'Awaiting Activation';
        return status.charAt(0).toUpperCase() + status.slice(1);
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
        grid.innerHTML = visible.map(cashier => `<article class="cashier-card" data-id="${cashier.uuid}">
            <div class="cashier-avatar">${cashier.avatar_image_url ? `<img src="${escapeHtml(cashier.avatar_image_url)}" alt="">` : '<i class="fas fa-user"></i>'}</div>
            <div class="cashier-info"><div class="cashier-name"><h3>${escapeHtml(cashier.name)}</h3><span class="cashier-status ${cashier.status}">${statusLabel(cashier.status)}</span></div><p><i class="fas fa-id-card"></i> ${escapeHtml(cashier.id_number)}</p><p><i class="fas fa-phone"></i> ${escapeHtml(cashier.main_phone)}</p><small>Added ${new Date(cashier.created_at).toLocaleDateString()}</small></div>
            <button class="cashier-toggle ${cashier.status === 'disabled' ? 'enable' : 'disable'}" data-status="${cashier.status === 'disabled' ? 'active' : 'disabled'}"><i class="fas fa-${cashier.status === 'disabled' ? 'user-check' : 'user-slash'}"></i> ${cashier.status === 'disabled' ? 'Enable' : 'Disable'}</button>
        </article>`).join('');
    }
    async function load() {
        try {
            const response = await fetch('/api/v1/cashiers');
            if (response.status === 401) return window.location.href = '/';
            if (!response.ok) throw new Error();
            cashiers = await response.json();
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
