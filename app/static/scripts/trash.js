(function () {
    const root = document.getElementById('trashList');
    const count = document.getElementById('trashCount');
    const pager = document.getElementById('trashPager');
    const clearButton = document.getElementById('clearTrash');
    const pageSize = 20;
    let offset = 0;
    let loading = false;
    let hasMore = true;
    let requestId = 0;
    const typeIcons = {product: 'box', customer: 'address-book', order: 'receipt', cashier: 'user'};
    const typeLabels = {product: 'Product', customer: 'Customer', order: 'Order', cashier: 'Cashier'};
    const escapeHtml = value => String(value).replace(/[&<>'"]/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[character]));

    function state(icon, title, message, tone = '') {
        root.innerHTML = `<div class="trash-state ${tone}"><i class="fas fa-${icon} trash-state-icon"></i><strong>${title}</strong><p>${message}</p></div>`;
    }

    function formatDate(value) {
        if (!value) return 'Unknown date';
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? 'Unknown date' : date.toLocaleString('en-KE', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Nairobi'});
    }

    function info(icon, label, value, className = '') {
        if (value === null || value === undefined || value === '') return '';
        return `<div class="trash-info ${className}"><span class="trash-info-icon"><i class="fas fa-${icon}"></i></span><span class="trash-info-copy"><small>${label}</small><strong>${escapeHtml(value)}</strong></span></div>`;
    }

    function recordDetails(record) {
        const details = record.details || {};
        if (record.type === 'product') return {
            description: details.description || 'No product description',
            items: [
                info('coins', 'Selling price', `KES ${Number(details.price || 0).toLocaleString('en-KE', {minimumFractionDigits: 2})}`),
                info('boxes', 'Stock on hand', `${details.stock ?? 0} ${details.unit || 'units'}`),
                info('ruler', 'Unit', details.unit)
            ]
        };
        if (record.type === 'customer') return {
            description: details.business_name || 'Individual customer',
            items: [
                info('id-card', 'ID number', details.id_number),
                info('map-marker-alt', 'Location', details.location),
                info('phone', 'Phone', details.phone)
            ]
        };
        if (record.type === 'order') return {
            description: `Customer reference ${details.customer_reference || 'unavailable'}`,
            items: [
                info('coins', 'Order value', details.total ? `KES ${Number(details.total).toLocaleString('en-KE', {minimumFractionDigits: 2})}` : 'Not recorded'),
                info('clipboard-list', 'Stage', details.stage, `status-${details.stage || ''}`),
                info('circle-info', 'Status', details.status)
            ]
        };
        return {
            description: 'Cashier account',
            items: [
                info('id-card', 'ID number', details.id_number),
                info('phone', 'Phone', details.phone),
                info('shield', 'Previous access', details.previous_status)
            ]
        };
    }

    function pagerState(state) {
        if (!pager) return;
        pager.className = `list-pagination-status${state === 'end' ? ' is-end' : ''}`;
        pager.innerHTML = state === 'loading'
            ? '<span class="ui-spinner"></span><span>Loading more deleted records…</span>'
            : state === 'end' ? '<span>End of Trash</span>' : '';
    }

    async function load(reset = false) {
        if (reset) { offset = 0; hasMore = true; requestId += 1; loading = false; }
        if (loading || !hasMore) return;
        const activeRequest = requestId;
        loading = true;
        if (offset > 0) pagerState('loading');
        root.setAttribute('aria-busy', 'true');
        try {
            const response = await fetch(`/api/v1/trash?limit=${pageSize}&offset=${offset}`);
            if (!response.ok) {
                hasMore = false;
                count.textContent = 'Unavailable';
                state('lock', 'Protected session expired', 'Return to the dashboard and reopen Trash with your administrator password.', 'error');
                return;
            }
            const records = await response.json();
            if (activeRequest !== requestId) return;
            if (!records.length && !offset) {
                count.textContent = '0 records';
                if (clearButton) clearButton.disabled = true;
                state('trash', 'Trash is empty', 'Deleted products, orders, customers, and cashiers will appear here.');
                pagerState('end');
                return;
            }
            const markup = records.map(record => {
                const summary = recordDetails(record);
                return `<article class="trash-record type-${record.type}">
                    <header class="trash-record-header">
                        <div class="trash-record-main">
                            <span class="trash-record-icon"><i class="fas fa-${typeIcons[record.type] || 'file'}"></i></span>
                            <div class="trash-record-copy">
                                <span class="trash-type">${typeLabels[record.type] || escapeHtml(record.type)}</span>
                                <h3>${escapeHtml(record.name)}</h3>
                                <p>${escapeHtml(summary.description)}</p>
                            </div>
                        </div>
                        <span class="trash-deleted-at"><i class="fas fa-trash"></i><span><small>Deleted</small><strong>${formatDate(record.deleted_at)}</strong></span></span>
                    </header>
                    <div class="trash-record-details" aria-label="Record details">${summary.items.filter(Boolean).join('')}</div>
                    <footer class="trash-record-footer">
                        <div class="trash-record-meta">
                            <span><i class="fas fa-user"></i><span>Deleted by <strong>${escapeHtml(record.deleted_by_name)}</strong></span></span>
                            <span><i class="fas fa-clock"></i><span>Created <strong>${formatDate(record.created_at)}</strong></span></span>
                        </div>
                        <div class="trash-record-actions">
                            <button class="trash-action restore" data-action="restore" data-type="${record.type}" data-id="${record.uuid}"><i class="fas fa-rotate-left"></i><span>Restore</span></button>
                            <button class="trash-action permanent" data-action="delete" data-type="${record.type}" data-id="${record.uuid}" aria-label="Delete ${escapeHtml(record.name)} permanently"><i class="fas fa-trash"></i><span>Delete permanently</span></button>
                        </div>
                    </footer>
                </article>`;
            }).join('');
            if (offset > 0) root.insertAdjacentHTML('beforeend', markup);
            else root.innerHTML = markup;
            offset += records.length;
            if (clearButton) clearButton.disabled = false;
            count.textContent = `${offset} ${offset === 1 ? 'record' : 'records'} loaded`;
            hasMore = records.length === pageSize;
            pagerState(hasMore ? '' : 'end');
        } catch (_) {
            hasMore = false;
            count.textContent = 'Unavailable';
            state('circle-exclamation', 'Trash could not be loaded', 'Check your connection and try opening this page again.', 'error');
        } finally {
            if (activeRequest !== requestId) return;
            loading = false;
            root.setAttribute('aria-busy', 'false');
            if (hasMore && pager?.getBoundingClientRect().top < window.innerHeight + 240) setTimeout(() => load(false), 0);
        }
    }

    root.addEventListener('click', async event => {
        const button = event.target.closest('[data-id]');
        if (!button) return;
        const restoring = button.dataset.action === 'restore';
        const confirmed = await window.appConfirm(restoring ? {
            title: 'Restore this record?',
            message: 'This record will return to its normal active list and can be used again.',
            confirmLabel: 'Restore record',
            tone: 'primary'
        } : {
            title: 'Delete permanently?',
            message: 'This record will be removed forever. This action cannot be undone.',
            confirmLabel: 'Delete permanently',
            tone: 'danger',
            requirePassword: true
        });
        if (!confirmed) return;

        button.disabled = true;
        button.innerHTML = '<span class="ui-spinner"></span><span>Working…</span>';
        const suffix = restoring ? '/restore' : '';
        const response = await fetch(`/api/v1/trash/${button.dataset.type}/${button.dataset.id}${suffix}`, {method: restoring ? 'POST' : 'DELETE'});
        if (response.ok) {
            window.showToast(restoring ? 'Record restored.' : 'Record permanently deleted.', 'success');
            await load(true);
        } else {
            const data = await response.json();
            window.showToast(data.detail || `Could not ${restoring ? 'restore' : 'delete'} this record.`, 'error');
            await load(true);
        }
    });

    clearButton?.addEventListener('click', async () => {
        const confirmed = await window.appConfirm({
            title: 'Clear all Trash?',
            message: 'Every deleted product, order, customer, and cashier will be permanently removed. This cannot be undone.',
            confirmLabel: 'Clear trash permanently',
            tone: 'danger',
            requirePassword: true
        });
        if (!confirmed) return;
        clearButton.disabled = true;
        clearButton.innerHTML = '<span class="ui-spinner"></span><span>Clearing…</span>';
        try {
            const response = await fetch('/api/v1/trash', {method: 'DELETE'});
            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.detail || 'Trash could not be cleared.');
            }
            window.showToast('Trash cleared permanently.', 'success');
            await load(true);
        } catch (error) {
            window.showToast(error.message || 'Trash could not be cleared.', 'error');
        } finally {
            clearButton.disabled = false;
            clearButton.innerHTML = '<i class="fas fa-trash"></i><span>Clear trash</span>';
            window.refreshIcons?.();
        }
    });

    const observer = new IntersectionObserver(entries => {
        if (entries[0]?.isIntersecting) load(false);
    }, {rootMargin: '240px 0px'});
    if (pager) observer.observe(pager);
    load(true);
})();
