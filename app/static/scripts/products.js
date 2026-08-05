(function () {
    const grid = document.getElementById('productGrid');
    const search = document.getElementById('productSearch');
    const currentAttendant = grid?.dataset.currentAttendant;
    let timer;
    function escapeHtml(value) {
        const node = document.createElement('span');
        node.textContent = value ?? '';
        return node.innerHTML;
    }
    function money(value) {
        return `KES ${Number(value).toLocaleString('en-KE', {minimumFractionDigits: 2})}`;
    }
    function render(items) {
        if (!items.length) {
            grid.innerHTML = '<div class="product-empty"><i class="fas fa-box-open"></i><p>No products found.</p><a href="/products/create">Add the first product</a></div>';
            return;
        }
        grid.innerHTML = items.map(item => `<article class="product-card" data-id="${item.uuid}" data-stock="${item.stock}">
            <div class="product-card-head"><div class="product-icon"><i class="fas fa-box"></i></div><div><h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.description || 'No description')}</p><small class="record-owner">Created by <strong>${escapeHtml(item.attendant_uuid === currentAttendant ? 'You' : item.attendant_name)}</strong></small></div></div>
            <div class="product-numbers"><div><span>Price</span><strong>${money(item.price)}</strong></div><div><span>Stock</span><strong class="${Number(item.stock) <= Number(item.properties?.low_stock_level ?? 10) ? 'stock-low' : ''}">${item.stock} ${escapeHtml(item.unit)}</strong></div></div>
            <div class="product-edit"><label class="edit-name-label">Product name<input class="edit-name" type="text" maxlength="255" required value="${escapeHtml(item.name)}" /></label><label class="edit-unit-label">Unit<input class="edit-unit" type="text" maxlength="64" required value="${escapeHtml(item.unit)}" /></label><label>Price<input class="edit-price" type="number" min="0" step="0.01" value="${item.price}" /></label><label>Stock<input class="edit-stock" type="number" min="0" step="1" inputmode="numeric" value="${item.stock}" /></label></div>
            <div class="product-actions"><button class="delete-product" aria-label="Delete ${escapeHtml(item.name)}"><i class="fas fa-trash"></i></button><button class="save-product"><i class="fas fa-check"></i><span>Apply changes</span></button></div>
        </article>`).join('');
    }
    async function load() {
        try {
            const response = await fetch(`/api/v1/items?search=${encodeURIComponent(search.value.trim())}`);
            if (!response.ok) throw new Error();
            render(await response.json());
        } catch (_) {
            grid.innerHTML = '<div class="product-empty error"><i class="fas fa-circle-exclamation"></i><p>Products could not be loaded.</p></div>';
        }
    }
    search?.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(load, 250);
    });
    grid?.addEventListener('click', async function (event) {
        const card = event.target.closest('.product-card');
        if (!card) return;
        const save = event.target.closest('.save-product');
        const remove = event.target.closest('.delete-product');
        if (save) {
            const newName = card.querySelector('.edit-name').value.trim();
            const newUnit = card.querySelector('.edit-unit').value.trim();
            const newStock = Number(card.querySelector('.edit-stock').value);
            const oldStock = Number(card.dataset.stock);
            if (!newName) {
                window.showToast?.('Product name is required.', 'error');
                card.querySelector('.edit-name').focus();
                return;
            }
            if (!newUnit) {
                window.showToast?.('Product unit is required.', 'error');
                card.querySelector('.edit-unit').focus();
                return;
            }
            if (!Number.isInteger(newStock) || newStock < 0) {
                window.showToast?.('Stock must be a whole number.', 'error');
                return;
            }
            if (newStock < oldStock) {
                const confirmed = await window.appConfirm({
                    title: 'Reduce recorded stock?',
                    message: `Stock will decrease from ${oldStock} to ${newStock}. Use checkout for customer collections.`,
                    confirmLabel: 'Update stock',
                    tone: 'primary'
                });
                if (!confirmed) return;
            }
            save.disabled = true;
            const response = await fetch(`/api/v1/items/${card.dataset.id}`, {
                method: 'PATCH',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({name: newName, unit: newUnit, price: Number(card.querySelector('.edit-price').value), stock: Number(card.querySelector('.edit-stock').value)})
            });
            if (response.ok) {
                window.showToast?.('Product updated.', 'success');
                load();
            } else {
                save.disabled = false;
                const data = await response.json();
                window.showToast?.(data.detail || 'Product could not be updated.', 'error');
            }
        }
        if (remove) {
            const confirmed = await window.appConfirm({
                title: 'Delete this product?',
                message: 'This permanently removes the product. Products already used in orders cannot be deleted.',
                confirmLabel: 'Delete product',
                tone: 'danger',
                requirePassword: true
            });
            if (!confirmed) return;
            remove.disabled = true;
            const response = await fetch(`/api/v1/items/${card.dataset.id}`, {method: 'DELETE'});
            if (response.ok) {
                card.remove();
                window.showToast?.('Product removed.', 'success');
            } else {
                remove.disabled = false;
                const data = await response.json();
                window.showToast?.(data.detail || 'Products with order history cannot be deleted.', 'error');
            }
        }
    });
    load();
})();
