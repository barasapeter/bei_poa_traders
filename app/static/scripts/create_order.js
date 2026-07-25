(function () {
    const shopSelect = document.getElementById('orderShop');
    const customerSelect = document.getElementById('orderCustomer');
    const itemSelect = document.getElementById('orderItem');
    const quantityInput = document.getElementById('orderQuantity');
    const addButton = document.getElementById('addOrderLine');
    const noProductsAction = document.getElementById('noProductsAction');
    const linesContainer = document.getElementById('orderLines');
    const totalElement = document.getElementById('orderTotal');
    const submitButton = document.getElementById('createOrderButton');
    const message = document.getElementById('orderMessage');
    const lines = new Map();
    let customers = [];
    let items = [];

    function money(value) {
        return `KES ${Number(value).toLocaleString('en-KE', {minimumFractionDigits: 2})}`;
    }
    function showMessage(text, error = false) {
        message.textContent = text;
        message.className = `order-notice show ${error ? 'error' : 'success'}`;
    }
    function option(value, label) {
        const element = document.createElement('option');
        element.value = value;
        element.textContent = label;
        return element;
    }
    function applySingleOption(select, choices, label) {
        const existing = select.parentElement.querySelector(
            `[data-auto-selection="${select.id}"]`
        );
        existing?.remove();
        select.classList.remove('single-option-hidden');
        const fieldLabel = document.querySelector(`label[for="${select.id}"]`);
        fieldLabel?.classList.remove('single-option-hidden');
        if (choices.length !== 1) return;
        select.value = choices[0].uuid;
        select.classList.add('single-option-hidden');
        fieldLabel?.classList.add('single-option-hidden');
        const summary = document.createElement('div');
        summary.className = 'auto-selection';
        summary.dataset.autoSelection = select.id;
        summary.innerHTML = '<i class="fas fa-wand-magic-sparkles"></i><span></span>';
        summary.querySelector('span').textContent = `${label}: ${choices[0].name}`;
        select.insertAdjacentElement('afterend', summary);
    }
    function renderLines() {
        if (!lines.size) {
            linesContainer.innerHTML = '<div class="line-empty">No products added.</div>';
            totalElement.textContent = money(0);
            submitButton.disabled = true;
            return;
        }
        let total = 0;
        linesContainer.innerHTML = '';
        lines.forEach(line => {
            total += Number(line.item.price) * Number(line.quantity);
            const row = document.createElement('div');
            row.className = 'order-line';
            row.innerHTML = '<div><strong></strong><small></small></div><span></span><button type="button" aria-label="Remove product"><i class="fas fa-times"></i></button>';
            row.querySelector('strong').textContent = line.item.name;
            row.querySelector('small').textContent = `${money(line.item.price)} / ${line.item.unit}`;
            row.querySelector('span').textContent = `${line.quantity} ${line.item.unit}`;
            row.querySelector('button').addEventListener('click', () => {
                lines.delete(line.item.uuid);
                renderLines();
            });
            linesContainer.appendChild(row);
        });
        totalElement.textContent = money(total);
        submitButton.disabled = !customerSelect.value;
    }
    async function loadCustomers() {
        const response = await fetch('/api/v1/customers?limit=100');
        if (!response.ok) throw new Error();
        customers = await response.json();
    }
    async function loadItems(shopId) {
        const response = await fetch(`/api/v1/items?shop_id=${encodeURIComponent(shopId)}`);
        if (!response.ok) throw new Error();
        items = await response.json();
    }
    shopSelect?.addEventListener('change', async function () {
        lines.clear();
        renderLines();
        customerSelect.innerHTML = '';
        itemSelect.innerHTML = '';
        if (!this.value) {
            customerSelect.appendChild(option('', 'Select a shop first'));
            itemSelect.appendChild(option('', 'Select a shop first'));
            customerSelect.disabled = true;
            itemSelect.disabled = true;
            addButton.disabled = true;
            noProductsAction.hidden = true;
            return;
        }
        try {
            if (!customers.length) await loadCustomers();
            await loadItems(this.value);
            customerSelect.appendChild(option('', 'Select customer'));
            const matchingCustomers = customers.filter(customer => customer.business_id === this.value);
            matchingCustomers.forEach(customer => customerSelect.appendChild(option(customer.uuid, customer.name)));
            itemSelect.appendChild(option('', items.length ? 'Select product' : 'No products available'));
            items.forEach(item => itemSelect.appendChild(option(item.uuid, `${item.name} · ${item.stock} ${item.unit} · ${money(item.price)}`)));
            customerSelect.disabled = false;
            itemSelect.disabled = !items.length;
            addButton.disabled = !items.length;
            noProductsAction.hidden = Boolean(items.length);
            applySingleOption(customerSelect, matchingCustomers, 'Customer');
            applySingleOption(itemSelect, items, 'Product');
            renderLines();
        } catch (_) {
            showMessage('Customers or products could not be loaded.', true);
        }
    });
    customerSelect?.addEventListener('change', renderLines);
    addButton?.addEventListener('click', function () {
        const item = items.find(candidate => candidate.uuid === itemSelect.value);
        const quantity = Number(quantityInput.value);
        if (!item || !Number.isInteger(quantity) || quantity <= 0) {
            showMessage('Select a product and enter a whole-number quantity.', true);
            return;
        }
        if (quantity > Number(item.stock)) {
            showMessage(`Only ${item.stock} ${item.unit} of ${item.name} is available.`, true);
            return;
        }
        lines.set(item.uuid, {item, quantity});
        renderLines();
        message.className = 'order-notice';
    });
    document.getElementById('orderForm')?.addEventListener('submit', async function (event) {
        event.preventDefault();
        if (!customerSelect.value || !lines.size) return;
        const confirmed = await window.appConfirm({
            title: 'Place this order?',
            message: `Confirm the customer order for ${totalElement.textContent}. Your password is required to continue.`,
            confirmLabel: 'Place order',
            tone: 'primary',
            requirePassword: true
        });
        if (!confirmed) return;
        submitButton.disabled = true;
        const payload = {
            customer_uuid: customerSelect.value,
            notes: document.getElementById('orderNotes').value.trim() || null,
            lines: Array.from(lines.values()).map(line => ({item_uuid: line.item.uuid, quantity: line.quantity}))
        };
        try {
            const response = await fetch('/api/v1/orders', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify(payload)
            });
            const data = await response.json();
            if (!response.ok) {
                showMessage(data.detail || 'The order could not be placed.', true);
                submitButton.disabled = false;
                return;
            }
            showMessage('Order placed successfully.', false);
            setTimeout(() => window.location.href = '/orders', 600);
        } catch (_) {
            showMessage('Network error. Please try again.', true);
            submitButton.disabled = false;
        }
    });
    if (shopSelect?.value) shopSelect.dispatchEvent(new Event('change'));
})();
