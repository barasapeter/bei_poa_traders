(function () {
    const list = document.getElementById('customerList');
    const search = document.getElementById('customerSearch');
    if (!list || !search) return;
    let timer;

    function escapeHtml(value) {
        const node = document.createElement('span');
        node.textContent = value || '';
        return node.innerHTML;
    }
    function phone(customer) {
        return customer.properties?.contacts?.main_phone || '';
    }
    function detail(className, value) {
        if (!value || !String(value).trim()) return '';
        return `<div class="${className}">${escapeHtml(value)}</div>`;
    }
    function render(customers) {
        if (!customers.length) {
            list.innerHTML = '<div class="empty-state"><i class="fas fa-user-group"></i><p>No customers found.</p><a href="/customers/create">Add the first customer</a></div>';
            return;
        }
        list.innerHTML = customers.map(customer => {
            const idNumber = customer.id_number && String(customer.id_number).trim()
                ? `<small>${escapeHtml(customer.id_number)}</small>`
                : '';
            return `
            <article class="customer-row" data-id="${customer.uuid}">
                <div class="customer-identity"><strong>${escapeHtml(customer.name)}</strong>${idNumber}</div>
                ${detail('customer-business', customer.business_name)}
                ${detail('customer-location', customer.location)}
                ${detail('customer-contact', phone(customer))}
                <div class="row-actions"><button class="delete-customer" aria-label="Delete ${escapeHtml(customer.name)}"><i class="fas fa-trash"></i></button></div>
            </article>`;
        }).join('');
    }
    async function loadCustomers() {
        list.setAttribute('aria-busy', 'true');
        try {
            const query = search.value.trim();
            const response = await fetch(`/api/v1/customers?limit=100&search=${encodeURIComponent(query)}`);
            if (response.status === 401) {
                window.location.href = '/';
                return;
            }
            if (!response.ok) throw new Error();
            render(await response.json());
        } catch (_) {
            list.innerHTML = '<div class="empty-state error"><i class="fas fa-circle-exclamation"></i><p>Customers could not be loaded.</p></div>';
        } finally {
            list.removeAttribute('aria-busy');
        }
    }
    search.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(loadCustomers, 250);
    });
    list.addEventListener('click', async function (event) {
        const button = event.target.closest('.delete-customer');
        if (!button) return;
        const row = button.closest('.customer-row');
        const confirmed = await window.appConfirm({
            title: 'Delete this customer?',
            message: 'This removes the customer record. Customers with order history cannot be deleted.',
            confirmLabel: 'Delete customer',
            tone: 'danger',
            requirePassword: true
        });
        if (!confirmed) return;
        button.disabled = true;
        const response = await fetch(`/api/v1/customers/${row.dataset.id}`, {method: 'DELETE'});
        if (response.ok) {
            row.remove();
            window.showToast?.('Customer removed.', 'success');
        }
        else {
            button.disabled = false;
            window.showToast?.(
                'The customer could not be deleted. They may have existing orders.',
                'error'
            );
        }
    });
    loadCustomers();
})();
