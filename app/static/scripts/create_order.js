(function () {
    const $ = id => document.getElementById(id);
    const shopSelect = $('orderShop');
    const customerSelect = $('orderCustomer');
    const itemSelect = $('orderItem');
    const quantityInput = $('orderQuantity');
    const addButton = $('addOrderLine');
    const linesContainer = $('orderLines');
    const submitButton = $('createOrderButton');
    const message = $('orderMessage');
    const lines = new Map();
    let customers = [];
    let items = [];
    let loadingShop = false;

    function money(value) {
        return `KES ${Number(value).toLocaleString('en-KE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    }

    function option(value, label) {
        const element = document.createElement('option');
        element.value = value;
        element.textContent = label;
        return element;
    }

    function showMessage(text, error = false) {
        message.textContent = text;
        message.className = `order-notice show ${error ? 'error' : 'success'}`;
    }

    function clearMessage() {
        message.textContent = '';
        message.className = 'order-notice';
    }

    function setLoading(isLoading) {
        loadingShop = isLoading;
        customerSelect.disabled = isLoading;
        itemSelect.disabled = isLoading;
        addButton.disabled = isLoading || !itemSelect.value;
    }

    function renderCart() {
        let total = 0;
        let units = 0;
        linesContainer.innerHTML = '';

        if (!lines.size) {
            linesContainer.innerHTML = '<div class="cart-empty"><span><i class="fas fa-shopping-basket"></i></span><strong>Your cart is empty</strong><p>Select a product above to start this order.</p></div>';
        } else {
            lines.forEach(line => {
                const lineTotal = Number(line.item.price) * line.quantity;
                total += lineTotal;
                units += line.quantity;
                const row = document.createElement('article');
                row.className = 'cart-line';
                row.innerHTML = `
                    <div class="cart-line-icon"><i class="fas fa-box"></i></div>
                    <div class="cart-line-copy"><strong></strong><small></small><span></span></div>
                    <div class="cart-line-actions">
                        <div class="cart-quantity">
                            <button type="button" data-action="down" aria-label="Decrease quantity">−</button>
                            <input type="number" min="1" step="1" inputmode="numeric" aria-label="Quantity" />
                            <button type="button" data-action="up" aria-label="Increase quantity">+</button>
                        </div>
                        <button type="button" class="remove-line" aria-label="Remove product"><i class="fas fa-trash-alt"></i></button>
                    </div>`;
                row.querySelector('.cart-line-copy strong').textContent = line.item.name;
                row.querySelector('.cart-line-copy small').textContent = `${money(line.item.price)} per ${line.item.unit}`;
                row.querySelector('.cart-line-copy span').textContent = money(lineTotal);
                const input = row.querySelector('input');
                input.value = line.quantity;
                const updateQuantity = value => {
                    const quantity = Math.max(1, Math.min(Number(line.item.stock), Number(value) || 1));
                    line.quantity = Math.trunc(quantity);
                    renderCart();
                };
                row.querySelector('[data-action="down"]').addEventListener('click', () => updateQuantity(line.quantity - 1));
                row.querySelector('[data-action="up"]').addEventListener('click', () => updateQuantity(line.quantity + 1));
                input.addEventListener('change', () => updateQuantity(input.value));
                row.querySelector('.remove-line').addEventListener('click', () => {
                    lines.delete(line.item.uuid);
                    renderCart();
                });
                linesContainer.appendChild(row);
            });
        }

        $('orderTotal').textContent = money(total);
        $('summaryProducts').textContent = String(lines.size);
        $('summaryUnits').textContent = String(units);
        $('cartCountBadge').textContent = `${units} ${units === 1 ? 'item' : 'items'}`;
        submitButton.disabled = loadingShop || !customerSelect.value || !lines.size;
        if (window.lucide) window.lucide.createIcons();
    }

    function updateProductHint() {
        const item = items.find(candidate => candidate.uuid === itemSelect.value);
        const hint = $('selectedProductHint');
        if (!item) {
            hint.textContent = '';
            addButton.disabled = true;
            return;
        }
        hint.textContent = `${money(item.price)} per ${item.unit} · ${item.stock} ${item.unit} available`;
        addButton.disabled = false;
        quantityInput.max = item.stock;
    }

    async function loadCustomers() {
        const response = await fetch('/api/v1/customers?limit=100', {headers: {'Accept': 'application/json'}});
        if (!response.ok) throw new Error('Customers could not be loaded.');
        customers = await response.json();
    }

    async function loadItems(shopId) {
        const response = await fetch(`/api/v1/items?shop_id=${encodeURIComponent(shopId)}`, {headers: {'Accept': 'application/json'}});
        if (!response.ok) throw new Error('Products could not be loaded.');
        items = await response.json();
    }

    async function handleShopChange() {
        lines.clear();
        renderCart();
        clearMessage();
        customerSelect.innerHTML = '<option value="">Loading customers…</option>';
        itemSelect.innerHTML = '<option value="">Loading products…</option>';
        $('noProductsAction').hidden = true;
        $('selectedProductHint').textContent = '';

        if (!shopSelect.value) {
            customerSelect.innerHTML = '<option value="">Select a shop first</option>';
            itemSelect.innerHTML = '<option value="">Select a shop first</option>';
            setLoading(false);
            customerSelect.disabled = true;
            itemSelect.disabled = true;
            return;
        }

        setLoading(true);
        try {
            if (!customers.length) await loadCustomers();
            await loadItems(shopSelect.value);
            const matchingCustomers = customers.filter(customer => customer.business_id === shopSelect.value);
            customerSelect.innerHTML = '';
            customerSelect.appendChild(option('', matchingCustomers.length ? 'Choose a customer' : 'No customers in this shop'));
            matchingCustomers.forEach(customer => customerSelect.appendChild(option(customer.uuid, customer.name)));
            itemSelect.innerHTML = '';
            itemSelect.appendChild(option('', items.length ? 'Search or choose a product' : 'No products available'));
            items.forEach(item => itemSelect.appendChild(option(item.uuid, `${item.name} · ${money(item.price)} · ${item.stock} ${item.unit} in stock`)));
            customerSelect.disabled = !matchingCustomers.length;
            itemSelect.disabled = !items.length;
            $('noProductsAction').hidden = Boolean(items.length);
        } catch (error) {
            customerSelect.innerHTML = '<option value="">Unable to load</option>';
            itemSelect.innerHTML = '<option value="">Unable to load</option>';
            showMessage(error.message || 'Order data could not be loaded.', true);
        } finally {
            loadingShop = false;
            updateProductHint();
            renderCart();
        }
    }

    shopSelect?.addEventListener('change', handleShopChange);
    customerSelect?.addEventListener('change', () => { clearMessage(); renderCart(); });
    itemSelect?.addEventListener('change', updateProductHint);
    $('quantityDown')?.addEventListener('click', () => { quantityInput.value = Math.max(1, Number(quantityInput.value) - 1); });
    $('quantityUp')?.addEventListener('click', () => {
        const max = Number(quantityInput.max) || Infinity;
        quantityInput.value = Math.min(max, Number(quantityInput.value) + 1);
    });
    $('orderNotes')?.addEventListener('input', event => { $('notesCounter').textContent = `${event.target.value.length} / 1000`; });

    addButton?.addEventListener('click', function () {
        const item = items.find(candidate => candidate.uuid === itemSelect.value);
        const quantity = Number(quantityInput.value);
        if (!item || !Number.isInteger(quantity) || quantity <= 0) {
            showMessage('Choose a product and enter a whole-number quantity.', true);
            return;
        }
        const existing = lines.get(item.uuid);
        const combinedQuantity = quantity + (existing?.quantity || 0);
        if (combinedQuantity > Number(item.stock)) {
            showMessage(`Only ${item.stock} ${item.unit} of ${item.name} is available.`, true);
            return;
        }
        lines.set(item.uuid, {item, quantity: combinedQuantity});
        quantityInput.value = '1';
        itemSelect.value = '';
        itemSelect.dispatchEvent(new Event('change', {bubbles: true}));
        clearMessage();
        renderCart();
    });

    $('orderForm')?.addEventListener('submit', async function (event) {
        event.preventDefault();
        if (!customerSelect.value) {
            showMessage('Choose a customer before placing the order.', true);
            customerSelect.focus();
            return;
        }
        if (!lines.size) {
            showMessage('Add at least one product to the cart.', true);
            return;
        }
        const confirmed = await window.appConfirm({
            title: 'Place this order?',
            message: `Confirm this order for ${$('orderTotal').textContent}. Your password is required to continue.`,
            confirmLabel: 'Place order',
            tone: 'primary',
            requirePassword: true
        });
        if (!confirmed) return;

        submitButton.disabled = true;
        submitButton.innerHTML = '<span class="ui-spinner"></span><span>Placing order…</span>';
        const payload = {
            customer_uuid: customerSelect.value,
            notes: $('orderNotes').value.trim() || null,
            lines: Array.from(lines.values()).map(line => ({item_uuid: line.item.uuid, quantity: line.quantity}))
        };
        try {
            const response = await fetch('/api/v1/orders', {
                method: 'POST',
                headers: {'Content-Type': 'application/json', 'Accept': 'application/json'},
                body: JSON.stringify(payload)
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.detail || 'The order could not be placed.');
            showMessage('Order placed successfully. Returning to orders…');
            window.setTimeout(() => { window.location.href = '/orders'; }, 500);
        } catch (error) {
            showMessage(error.message || 'Network error. Please try again.', true);
            submitButton.innerHTML = '<i class="fas fa-lock"></i><span>Place order</span>';
            renderCart();
        }
    });

    if (shopSelect?.value) handleShopChange();
})();
