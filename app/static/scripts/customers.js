(function () {
    const list = document.getElementById('customerList');
    const search = document.getElementById('customerSearch');
    const pager = document.getElementById('customersPager');
    if (!list || !search) return;
    let timer;
    const pageSize = 24;
    let offset = 0;
    let loading = false;
    let hasMore = true;
    let requestId = 0;
    let focusResolved = !window.requestedRecordId;

    function escapeHtml(value) {
        const node = document.createElement('span');
        node.textContent = value || '';
        return node.innerHTML;
    }
    function phone(customer) {
        return customer.properties?.contacts?.main_phone || '';
    }
    function initials(name) {
        return String(name || 'Customer').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
    }
    function detail(className, label, icon, value, fallback) {
        const display = value && String(value).trim() ? escapeHtml(value) : fallback;
        return `<div class="customer-detail ${className}"><span class="customer-detail-icon"><i class="fas fa-${icon}"></i></span><span><small>${label}</small><strong class="${display === fallback ? 'is-empty' : ''}">${display}</strong></span></div>`;
    }
    function render(customers, append = false) {
        if (!customers.length) {
            if (!append) list.innerHTML = '<div class="empty-state app-empty"><span class="app-empty-icon"><i class="fas fa-user-group"></i></span><strong>No customers found</strong><p>Try another search or add a customer record.</p><a class="app-empty-action" href="/customers/create"><i class="fas fa-plus"></i> Add customer</a></div>';
            return;
        }
        const markup = customers.map(customer => {
            const idNumber = customer.id_number && String(customer.id_number).trim()
                ? `<small>${escapeHtml(customer.id_number)}</small>`
                : '';
            return `
            <article class="customer-row" data-id="${customer.uuid}">
                <div class="customer-identity"><span class="customer-avatar" aria-hidden="true">${escapeHtml(initials(customer.name))}</span><span class="customer-name"><small>Customer</small><strong>${escapeHtml(customer.name)}</strong>${idNumber}</span></div>
                <div class="customer-details">
                    ${detail('customer-business', 'Business', 'store', customer.business_name, 'Not provided')}
                    ${detail('customer-location', 'Location', 'map-marker-alt', customer.location, 'Not provided')}
                    ${detail('customer-contact', 'Phone', 'phone', phone(customer), 'Not provided')}
                </div>
                <div class="row-actions">${list.dataset.role === 'admin' ? `<button class="delete-customer" aria-label="Move ${escapeHtml(customer.name)} to Trash" title="Move to Trash"><i class="fas fa-trash"></i></button>` : ''}</div>
            </article>`;
        }).join('');
        if (append) list.insertAdjacentHTML('beforeend', markup);
        else list.innerHTML = markup;
    }
    function pagerState(state) {
        if (!pager) return;
        pager.className = `list-pagination-status${state === 'end' ? ' is-end' : ''}`;
        pager.innerHTML = state === 'loading'
            ? '<span class="ui-spinner"></span><span>Loading more customers…</span>'
            : state === 'end' ? '<span>End of customers</span>' : '';
    }
    async function loadCustomers(reset = false) {
        if (reset) { offset = 0; hasMore = true; requestId += 1; loading = false; }
        if (loading || !hasMore) return;
        const activeRequest = requestId;
        loading = true;
        if (offset > 0) pagerState('loading');
        list.setAttribute('aria-busy', 'true');
        try {
            const query = search.value.trim();
            const response = await fetch(`/api/v1/customers?limit=${pageSize}&offset=${offset}&search=${encodeURIComponent(query)}`);
            if (response.status === 401) {
                hasMore = false;
                window.location.href = '/';
                return;
            }
            if (!response.ok) throw new Error();
            const customers = await response.json();
            if (activeRequest !== requestId) return;
            render(customers, offset > 0);
            if (!focusResolved) focusResolved = window.focusRequestedRecord?.(list) === true;
            offset += customers.length;
            hasMore = customers.length === pageSize;
            pagerState(hasMore ? '' : 'end');
        } catch (_) {
            hasMore = false;
            if (!offset) list.innerHTML = '<div class="empty-state app-empty error"><span class="app-empty-icon"><i class="fas fa-circle-exclamation"></i></span><strong>Customers could not be loaded</strong><p>Check your connection, then refresh the page.</p></div>';
            pagerState('');
        } finally {
            if (activeRequest === requestId) {
                loading = false;
                if (hasMore && (!focusResolved || pager?.getBoundingClientRect().top < window.innerHeight + 240)) setTimeout(() => loadCustomers(false), 0);
            }
            list.removeAttribute('aria-busy');
        }
    }
    search.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(() => loadCustomers(true), 250);
    });
    list.addEventListener('click', async function (event) {
        const button = event.target.closest('.delete-customer');
        if (!button) return;
        const row = button.closest('.customer-row');
        const confirmed = await window.appConfirm({
            title: 'Move customer to Trash?',
            message: 'This moves the customer to Trash. Enter your administrator password to continue.',
            confirmLabel: 'Move to Trash',
            tone: 'danger',
            requirePassword: true
        });
        if (!confirmed) return;
        button.disabled = true;
        const response = await fetch(`/api/v1/customers/${row.dataset.id}`, {method: 'DELETE'});
        if (response.ok) {
            loadCustomers(true);
            window.showToast?.('Customer moved to Trash.', 'success');
        }
        else {
            button.disabled = false;
            window.showToast?.(
                'Customer could not be moved to Trash.',
                'error'
            );
        }
    });
    const observer = new IntersectionObserver(entries => {
        if (entries[0]?.isIntersecting) loadCustomers(false);
    }, {rootMargin: '240px 0px'});
    if (pager) observer.observe(pager);
    loadCustomers(true);
})();
