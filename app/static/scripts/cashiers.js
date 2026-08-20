(function () {
    const grid = document.getElementById('cashierGrid');
    const filters = document.querySelectorAll('.cashier-filter');
    const pager = document.getElementById('cashiersPager');
    let cashiers = [];
    let selectedStatus = window.requestedRecordId ? '' : 'active';
    const pageSize = 20;
    let offset = 0;
    let loading = false;
    let hasMore = true;
    let requestId = 0;
    let focusResolved = !window.requestedRecordId;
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
    async function updateSummary() {
        try {
            const response = await fetch('/api/v1/cashiers/summary');
            if (!response.ok) return;
            const summary = await response.json();
            document.getElementById('cashierTotal').textContent = summary.total;
            ['active', 'inactive', 'disabled'].forEach(status => {
                document.getElementById(`cashier${status.charAt(0).toUpperCase()}${status.slice(1)}`).textContent = summary[status];
            });
        } catch (_) { /* Keep the existing summary values. */ }
    }
    function render() {
        const visible = selectedStatus ? cashiers.filter(cashier => cashier.status === selectedStatus) : cashiers;
        if (!visible.length) {
            grid.innerHTML = '<div class="cashier-empty app-empty"><span class="app-empty-icon"><i class="fas fa-user-shield"></i></span><strong>No cashiers in this view</strong><p>Team members matching this status will appear here.</p><a class="app-empty-action" href="/cashiers/create"><i class="fas fa-plus"></i> Add cashier</a></div>';
            return;
        }
        grid.innerHTML = visible.map(cashier => {
            const detail = (label, icon, value) => `<div class="cashier-detail"><span class="cashier-detail-icon"><i class="fas fa-${icon}"></i></span><span><small>${label}</small><strong class="${value ? '' : 'is-empty'}">${value ? escapeHtml(value) : 'Not provided'}</strong></span></div>`;
            const details = [
                detail('ID number', 'id-card', cashier.id_number),
                detail('Main phone', 'phone', cashier.main_phone),
                detail('Other phone', 'phone', cashier.other_phone)
            ].join('');
            const added = cashier.created_at
                ? `<span class="cashier-added">Added ${new Date(cashier.created_at).toLocaleDateString('en-KE', {timeZone: 'Africa/Nairobi'})}</span>`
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
                <div class="cashier-details">${details}</div>
                ${credentials}
                <div class="cashier-card-foot">
                    ${added}
                    <div class="cashier-actions">
                        <button type="button" class="cashier-reset"><i class="fas fa-rotate-right"></i> ${cashier.status === 'inactive' ? 'New password' : 'Reset password'}</button>
                        <button type="button" class="cashier-toggle ${cashier.status === 'disabled' ? 'enable' : 'disable'}" data-status="${cashier.status === 'disabled' ? 'active' : 'disabled'}"><i class="fas fa-${cashier.status === 'disabled' ? 'user-check' : 'user-slash'}"></i> ${cashier.status === 'disabled' ? 'Restore access' : 'Restrict access'}</button>
                        <button type="button" class="cashier-delete" aria-label="Move ${escapeHtml(cashier.name)} to Trash" title="Move to Trash"><i class="fas fa-trash"></i></button>
                    </div>
                </div>
            </article>`;
        }).join('');
    }
    function pagerState(state) {
        if (!pager) return;
        pager.className = `list-pagination-status${state === 'end' ? ' is-end' : ''}`;
        pager.innerHTML = state === 'loading'
            ? '<span class="ui-spinner"></span><span>Loading more cashiers…</span>'
            : state === 'end' ? '<span>End of team</span>' : '';
    }
    async function load(reset = false) {
        if (reset) {
            cashiers = [];
            offset = 0;
            hasMore = true;
            requestId += 1;
            loading = false;
        }
        if (loading || !hasMore) return;
        const activeRequest = requestId;
        loading = true;
        if (offset > 0) pagerState('loading');
        try {
            const status = selectedStatus ? `&status=${encodeURIComponent(selectedStatus)}` : '';
            const response = await fetch(`/api/v1/cashiers?limit=${pageSize}&offset=${offset}${status}`);
            if (response.status === 401) { hasMore = false; return window.location.href = '/'; }
            if (!response.ok) throw new Error();
            const page = await response.json();
            if (activeRequest !== requestId) return;
            cashiers.push(...page);
            offset += page.length;
            hasMore = page.length === pageSize;
            render();
            if (!focusResolved) focusResolved = window.focusRequestedRecord?.(grid) === true;
            pagerState(hasMore ? '' : 'end');
        } catch (_) {
            hasMore = false;
            if (!offset) grid.innerHTML = '<div class="cashier-empty app-empty error"><span class="app-empty-icon"><i class="fas fa-circle-exclamation"></i></span><strong>Cashiers could not be loaded</strong><p>Check your connection, then refresh the page.</p></div>';
            pagerState('');
        } finally {
            if (activeRequest === requestId) {
                loading = false;
                if (hasMore && (!focusResolved || pager?.getBoundingClientRect().top < window.innerHeight + 240)) setTimeout(() => load(false), 0);
            }
        }
    }
    filters.forEach(button => button.addEventListener('click', function () {
        filters.forEach(filter => filter.classList.remove('active'));
        this.classList.add('active');
        selectedStatus = this.dataset.status;
        load(true);
    }));
    grid.addEventListener('click', async function (event) {
        const deleteButton = event.target.closest('.cashier-delete');
        if (deleteButton) {
            const card = deleteButton.closest('.cashier-card');
            const confirmed = await window.appConfirm({title:'Move cashier to Trash?', message:'The cashier will immediately lose access. Enter your administrator password to continue.', confirmLabel:'Move to Trash', tone:'danger', requirePassword:true});
            if (!confirmed) return;
            const response = await fetch(`/api/v1/cashiers/${card.dataset.id}`, {method:'DELETE'});
            if (response.ok) {
                cashiers = cashiers.filter(item => item.uuid !== card.dataset.id);
                load(true);
                updateSummary();
                window.showToast?.('Cashier moved to Trash.', 'success');
            } else {
                const data = await response.json();
                window.showToast?.(data.detail || 'Cashier could not be deleted.', 'error');
            }
            return;
        }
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
                load(true);
                updateSummary();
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
            load(true);
            updateSummary();
        } catch (_) {
            window.showToast?.('Network error. Please try again.', 'error');
            button.disabled = false;
        }
    });
    const observer = new IntersectionObserver(entries => {
        if (entries[0]?.isIntersecting) load(false);
    }, {rootMargin: '240px 0px'});
    if (pager) observer.observe(pager);
    if (window.requestedRecordId) {
        filters.forEach(filter => filter.classList.toggle('active', filter.dataset.status === ''));
    }
    updateSummary();
    load(true);
})();
