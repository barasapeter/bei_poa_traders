(function () {
    const grid = document.getElementById('productGrid');
    const search = document.getElementById('productSearch');
    const pager = document.getElementById('productsPager');
    const currentAttendant = grid?.dataset.currentAttendant;
    const pageSize = 24;
    let offset = 0;
    let loading = false;
    let hasMore = true;
    let requestId = 0;
    let focusResolved = !window.requestedRecordId;
    let timer;
    function escapeHtml(value) {
        const node = document.createElement('span');
        node.textContent = value ?? '';
        return node.innerHTML;
    }
    function money(value) {
        return `KES ${Number(value).toLocaleString('en-KE', {minimumFractionDigits: 2})}`;
    }
    function render(items, append = false) {
        if (!items.length) {
            if (!append) grid.innerHTML = '<div class="product-empty app-empty"><span class="app-empty-icon"><i class="fas fa-box-open"></i></span><strong>No products found</strong><p>Try another search or add a product to inventory.</p><a class="app-empty-action" href="/products/create"><i class="fas fa-plus"></i> Add product</a></div>';
            return;
        }
        const markup = items.map(item => `<article class="product-card" data-id="${item.uuid}" data-stock="${item.stock}">
            <div class="product-card-head"><div class="product-icon"><i class="fas fa-box"></i></div><div><h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.description || 'No description')}</p><small class="record-owner">Created by <strong>${escapeHtml(item.attendant_uuid === currentAttendant ? 'You' : item.attendant_name)}</strong></small></div></div>
            <div class="product-numbers"><div><span>Price</span><strong>${money(item.price)}</strong></div><div><span>Stock</span><strong class="${Number(item.stock) <= Number(item.properties?.low_stock_level ?? 10) ? 'stock-low' : ''}">${item.stock} ${escapeHtml(item.unit)}</strong></div></div>
            <section class="product-editor" aria-label="Edit ${escapeHtml(item.name)}">
                <button class="product-editor-toggle" type="button" aria-expanded="false"><span class="editor-toggle-copy"><span class="editor-toggle-icon"><i class="fas fa-pen"></i></span><span><span class="editor-eyebrow">Product details</span><strong>Edit product</strong></span></span><i class="fas fa-chevron-down editor-chevron"></i></button>
                <div class="product-editor-body"><div class="product-editor-content">
                <div class="product-editor-head"><h4>Edit information</h4><span class="edit-status"><i class="fas fa-check-circle"></i> Up to date</span></div>
                <div class="product-edit">
                    <label class="edit-name-label"><span>Product name</span><span class="edit-control"><i class="fas fa-box"></i><input class="edit-name" type="text" maxlength="255" required value="${escapeHtml(item.name)}" /></span></label>
                    <label class="edit-unit-label"><span>Unit of measure</span><span class="edit-control"><i class="fas fa-ruler"></i><input class="edit-unit" type="text" maxlength="64" required value="${escapeHtml(item.unit)}" /></span></label>
                    <label><span>Selling price</span><span class="edit-control has-prefix"><span class="field-prefix">KES</span><input class="edit-price" type="number" min="0" step="0.01" value="${item.price}" /></span></label>
                    <label><span>Stock on hand</span><span class="edit-control"><i class="fas fa-boxes"></i><input class="edit-stock" type="number" min="0" step="1" inputmode="numeric" value="${item.stock}" /></span></label>
                </div>
                <div class="product-actions">${grid.dataset.role === 'admin' ? `<button class="delete-product" aria-label="Move ${escapeHtml(item.name)} to Trash" title="Move to Trash"><i class="fas fa-trash"></i><span>Move to trash</span></button>` : '<span></span>'}<button class="save-product" disabled><i class="fas fa-check"></i><span>Save changes</span></button></div>
                </div></div>
            </section>
        </article>`).join('');
        if (append) grid.insertAdjacentHTML('beforeend', markup);
        else grid.innerHTML = markup;
    }
    function pagerState(state) {
        if (!pager) return;
        pager.className = `list-pagination-status${state === 'end' ? ' is-end' : ''}`;
        pager.innerHTML = state === 'loading'
            ? '<span class="ui-spinner"></span><span>Loading more products…</span>'
            : state === 'end' ? '<span>End of products</span>' : '';
    }
    async function load(reset = false) {
        if (reset) {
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
            const response = await fetch(`/api/v1/items?search=${encodeURIComponent(search.value.trim())}&limit=${pageSize}&offset=${offset}`);
            if (!response.ok) throw new Error();
            const items = await response.json();
            if (activeRequest !== requestId) return;
            render(items, offset > 0);
            if (!focusResolved) focusResolved = window.focusRequestedRecord?.(grid) === true;
            offset += items.length;
            hasMore = items.length === pageSize;
            pagerState(hasMore ? '' : 'end');
        } catch (_) {
            hasMore = false;
            if (!offset) grid.innerHTML = '<div class="product-empty app-empty error"><span class="app-empty-icon"><i class="fas fa-circle-exclamation"></i></span><strong>Products could not be loaded</strong><p>Check your connection, then refresh the page.</p></div>';
            pagerState('');
        } finally {
            if (activeRequest === requestId) {
                loading = false;
                if (hasMore && (!focusResolved || pager?.getBoundingClientRect().top < window.innerHeight + 240)) setTimeout(() => load(false), 0);
            }
        }
    }
    search?.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(() => load(true), 250);
    });
    grid?.addEventListener('input', function (event) {
        const input = event.target.closest('.product-edit input');
        if (!input) return;
        const card = input.closest('.product-card');
        const editor = card.querySelector('.product-editor');
        const changed = Array.from(card.querySelectorAll('.product-edit input')).some(field => field.value !== field.defaultValue);
        editor.classList.toggle('is-dirty', changed);
        const save = card.querySelector('.save-product');
        save.disabled = !changed;
        const status = card.querySelector('.edit-status');
        status.innerHTML = changed ? '<i class="fas fa-pen"></i> Unsaved changes' : '<i class="fas fa-check-circle"></i> Up to date';
    });
    grid?.addEventListener('click', async function (event) {
        const card = event.target.closest('.product-card');
        if (!card) return;
        const toggle = event.target.closest('.product-editor-toggle');
        if (toggle) {
            const expanded = toggle.getAttribute('aria-expanded') === 'true';
            toggle.setAttribute('aria-expanded', String(!expanded));
            card.querySelector('.product-editor').classList.toggle('is-open', !expanded);
            return;
        }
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
                load(true);
            } else {
                save.disabled = false;
                const data = await response.json();
                window.showToast?.(data.detail || 'Product could not be updated.', 'error');
            }
        }
        if (remove) {
            const confirmed = await window.appConfirm({
                title: 'Move product to Trash?',
                message: 'This moves the product to Trash. Enter your administrator password to continue.',
                confirmLabel: 'Move to Trash',
                tone: 'danger',
                requirePassword: true
            });
            if (!confirmed) return;
            remove.disabled = true;
            const response = await fetch(`/api/v1/items/${card.dataset.id}`, {method: 'DELETE'});
            if (response.ok) {
                load(true);
                window.showToast?.('Product moved to Trash.', 'success');
            } else {
                remove.disabled = false;
                const data = await response.json();
                window.showToast?.(data.detail || 'Product could not be moved to Trash.', 'error');
            }
        }
    });
    const observer = new IntersectionObserver(entries => {
        if (entries[0]?.isIntersecting) load(false);
    }, {rootMargin: '240px 0px'});
    if (pager) observer.observe(pager);
    load(true);
})();
