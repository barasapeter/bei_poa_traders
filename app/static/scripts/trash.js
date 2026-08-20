(function () {
    const root = document.getElementById('trashList');
    const count = document.getElementById('trashCount');
    const pager = document.getElementById('trashPager');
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
        return `<div class="trash-info ${className}"><span class="trash-info-icon"><i class="fas fa-${icon}"></i></span><span><small>${label}</small><strong>${escapeHtml(value)}</strong></span></div>`;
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
                state('trash', 'Trash is empty', 'Deleted products, orders, customers, and cashiers will appear here.');
                pagerState('end');
                return;
            }
            const markup = records.map(record => {
                const summary = recordDetails(record);
                return `<article class="trash-record type-${record.type}">
                    <div class="trash-record-main">
                    <span class="trash-record-icon"><i class="fas fa-${typeIcons[record.type] || 'file'}"></i></span>
                    <div class="trash-record-copy">
                        <div class="trash-record-title"><span class="trash-type">${typeLabels[record.type] || escapeHtml(record.type)}</span><strong>${escapeHtml(record.name)}</strong></div>
                        <p>${escapeHtml(summary.description)}</p>
                    </div>
                    </div>
                    <div class="trash-record-details">${summary.items.filter(Boolean).join('')}</div>
                    <div class="trash-record-meta"><span><i class="fas fa-trash"></i> Deleted ${formatDate(record.deleted_at)}</span><span><i class="fas fa-user"></i> By ${escapeHtml(record.deleted_by_name)}</span><span><i class="fas fa-clock"></i> Created ${formatDate(record.created_at)}</span></div>
                    <div class="trash-record-actions">
                        <button class="trash-action restore" data-action="restore" data-type="${record.type}" data-id="${record.uuid}"><i class="fas fa-rotate-left"></i><span>Restore</span></button>
                        <button class="trash-action permanent" data-action="delete" data-type="${record.type}" data-id="${record.uuid}"><i class="fas fa-trash"></i><span>Delete permanently</span></button>
                    </div>
                </article>`;
            }).join('');
            if (offset > 0) root.insertAdjacentHTML('beforeend', markup);
            else root.innerHTML = markup;
            offset += records.length;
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

    const observer = new IntersectionObserver(entries => {
        if (entries[0]?.isIntersecting) load(false);
    }, {rootMargin: '240px 0px'});
    if (pager) observer.observe(pager);
    load(true);
})();
