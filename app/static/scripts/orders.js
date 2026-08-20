(function () {
    const list = document.getElementById('ordersList');
    const filters = document.querySelectorAll('.order-filter');
    const pager = document.getElementById('ordersPager');
    const currentAttendant = list?.dataset.currentAttendant;
    let orders = [];
    let selectedStage = '';
    const pageSize = 20;
    let offset = 0;
    let loading = false;
    let hasMore = true;
    let requestId = 0;
    let focusResolved = !window.requestedRecordId;

    function money(value) {
        return `KES ${Number(value).toLocaleString('en-KE', {minimumFractionDigits: 2})}`;
    }
    function escapeHtml(value) {
        const node = document.createElement('span');
        node.textContent = value ?? '';
        return node.innerHTML;
    }
    function collectPayment(order) {
        return new Promise(resolve => {
            const previousDialog = document.querySelector('.payment-entry-dialog');
            if (previousDialog) {
                previousDialog.remove();
                window.setDialogScrollLock?.(false);
            }
            const dialog = document.createElement('dialog');
            dialog.className = 'action-dialog payment-entry-dialog';
            dialog.tabIndex = -1;
            dialog.innerHTML = `
                <form method="dialog" class="payment-dialog-card">
                    <div class="payment-dialog-head">
                        <span>Record payment</span>
                        <h2>${escapeHtml(order.customer_name)}</h2>
                        <p>The calculated order total is shown below. Edit the received amount for a discount, tip, or other agreed adjustment.</p>
                    </div>
                    <div class="calculated-payment"><span>Calculated total</span><strong>${money(order.total)}</strong></div>
                    <label class="payment-field">
                        <span>Amount received (KES)</span>
                        <input class="payment-amount-input" type="number" min="0" step="0.01" value="${Number(order.total).toFixed(2)}" required />
                    </label>
                    <div class="payment-difference exact" aria-live="polite">Matches the calculated total</div>
                    <label class="payment-field">
                        <span>Adjustment note <small>Optional</small></span>
                        <input class="payment-note-input" maxlength="255" placeholder="e.g. Loyalty discount or delivery tip" />
                    </label>
                    <div class="dialog-actions">
                        <button type="button" class="dialog-cancel">Cancel</button>
                        <button type="submit" class="dialog-confirm">Continue</button>
                    </div>
                </form>`;
            const amountInput = dialog.querySelector('.payment-amount-input');
            const noteInput = dialog.querySelector('.payment-note-input');
            const difference = dialog.querySelector('.payment-difference');
            let settled = false;
            function updateDifference() {
                const amount = Number(amountInput.value);
                const adjustment = amount - Number(order.total);
                difference.className = 'payment-difference';
                if (!Number.isFinite(amount) || amount < 0) {
                    difference.classList.add('invalid');
                    difference.textContent = 'Enter a valid payment amount.';
                } else if (Math.abs(adjustment) < 0.005) {
                    difference.classList.add('exact');
                    difference.textContent = 'Matches the calculated total';
                } else if (adjustment < 0) {
                    difference.classList.add('discount');
                    difference.textContent = `Discount: ${money(Math.abs(adjustment))}`;
                } else {
                    difference.classList.add('tip');
                    difference.textContent = `Tip / overpayment: ${money(adjustment)}`;
                }
            }
            function finish(value) {
                if (settled) return;
                settled = true;
                dialog.close();
                dialog.remove();
                window.setDialogScrollLock?.(false);
                resolve(value);
            }
            amountInput.addEventListener('input', updateDifference);
            dialog.querySelector('.dialog-cancel').addEventListener('click', () => finish(null));
            dialog.addEventListener('cancel', event => {
                event.preventDefault();
                finish(null);
            });
            dialog.addEventListener('click', event => {
                if (event.target === dialog) finish(null);
            });
            dialog.querySelector('form').addEventListener('submit', event => {
                event.preventDefault();
                const amount = Number(amountInput.value);
                if (!Number.isFinite(amount) || amount < 0) {
                    updateDifference();
                    return;
                }
                finish({amount: amount.toFixed(2), note: noteInput.value.trim() || null});
            });
            document.body.appendChild(dialog);
            window.setDialogScrollLock?.(true);
            dialog.showModal();
            dialog.focus();
        });
    }
    function render() {
        const visible = selectedStage ? orders.filter(order => order.stage === selectedStage) : orders;
        if (!visible.length) {
            list.innerHTML = '<div class="orders-empty app-empty"><span class="app-empty-icon"><i class="fas fa-receipt"></i></span><strong>No orders in this view</strong><p>Orders matching this status will appear here.</p><a class="app-empty-action" href="/orders/create"><i class="fas fa-plus"></i> Create order</a></div>';
            return;
        }
        list.innerHTML = visible.map(order => {
            const creator = order.attendant_uuid === currentAttendant
                ? 'You'
                : order.attendant_name;
            const next = order.stage === 'placed' ? 'paid' : order.stage === 'paid' ? 'shipped' : '';
            const action = next === 'paid' ? 'Record Payment' : next === 'shipped' ? 'Check Out Goods' : '';
            const lines = order.lines.map(line =>
                `<li><span class="order-line-copy"><strong>${escapeHtml(line.item_name)}</strong><small>${line.quantity} ${escapeHtml(line.unit)} · ${money(line.price_at_order)} each</small></span><strong class="order-line-total">${money(line.total_cost)}</strong></li>`
            ).join('');
            const stageStrip = next ? `<div class="order-stage-strip">
                <span class="stage-dot"></span>
                <span><strong>${order.stage === 'placed' ? 'Awaiting payment' : 'Ready for checkout'}</strong> · Next: ${next === 'paid' ? 'record payment' : 'hand over goods'}</span>
            </div>` : '';
            const recordedPayment = order.properties?.recorded_payment_amount;
            const adjustment = Number(order.properties?.payment_adjustment || 0);
            const paid = recordedPayment !== undefined && recordedPayment !== null;
            const paymentContext = paid
                ? `${money(order.total)} order total${Math.abs(adjustment) >= .005 ? ` · ${adjustment < 0 ? 'Discount' : 'Tip'} ${money(Math.abs(adjustment))}` : ''}`
                : '';
            return `<article class="order-card${next ? ' order-in-progress' : ''}" data-id="${order.uuid}">
                <div class="order-card-head"><div class="order-customer-avatar" aria-hidden="true">${escapeHtml(order.customer_name.trim().charAt(0).toUpperCase() || 'O')}</div><div class="order-card-identity"><span class="order-reference">Order ${order.uuid.slice(0, 8).toUpperCase()}</span><h3>${escapeHtml(order.customer_name)}</h3><p>${new Date(order.created_at).toLocaleString('en-KE', {timeZone: 'Africa/Nairobi'})}</p></div><span class="status-badge ${order.stage}">${order.stage}</span></div>
                ${stageStrip}
                <div class="order-items-head"><span>Order items</span><strong>${order.lines.length} ${order.lines.length === 1 ? 'item' : 'items'}</strong></div><ul class="order-card-lines">${lines}</ul>
                <div class="order-card-foot"><div><span>${paid ? 'Payment recorded' : 'Order total'}</span><strong>${money(paid ? recordedPayment : order.total)}</strong>${paymentContext ? `<small>${paymentContext}</small>` : ''}<small class="record-owner">Created by <strong>${escapeHtml(creator)}</strong></small></div>${next ? `<button class="btn-primary stage-action ${next === 'shipped' ? 'elevated-action' : ''}" data-stage="${next}">${action}</button>` : ''}</div>
                <div class="order-receipt-bar"><div class="order-document-links"><a class="receipt-button" href="/orders/${order.uuid}/receipt"><span class="receipt-button-icon"><i class="fas fa-receipt"></i></span><span class="receipt-button-copy"><strong>Receipt</strong><small>Print or save</small></span></a><a class="order-details-link" href="/orders/${order.uuid}/details"><i class="fas fa-file"></i><span>Details</span></a></div>${list.dataset.role === 'admin' ? `<button class="delete-order" aria-label="Move order ${order.uuid.slice(0, 8)} to Trash" title="Move to Trash"><i class="fas fa-trash"></i></button>` : ''}</div>
            </article>`;
        }).join('');
    }
    function pagerState(state) {
        if (!pager) return;
        pager.className = `list-pagination-status${state === 'end' ? ' is-end' : ''}`;
        pager.innerHTML = state === 'loading'
            ? '<span class="ui-spinner"></span><span>Loading more orders…</span>'
            : state === 'end' ? '<span>End of orders</span>' : '';
    }
    async function load(reset = false) {
        if (reset) {
            orders = [];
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
            const stage = selectedStage ? `&stage=${encodeURIComponent(selectedStage)}` : '';
            const response = await fetch(`/api/v1/orders?limit=${pageSize}&offset=${offset}${stage}`);
            if (response.status === 401) { hasMore = false; return window.location.href = '/'; }
            if (!response.ok) throw new Error();
            const page = await response.json();
            if (activeRequest !== requestId) return;
            orders.push(...page);
            offset += page.length;
            hasMore = page.length === pageSize;
            render();
            if (!focusResolved) focusResolved = window.focusRequestedRecord?.(list) === true;
            pagerState(hasMore ? '' : 'end');
        } catch (_) {
            hasMore = false;
            if (!offset) list.innerHTML = '<div class="orders-empty app-empty error"><span class="app-empty-icon"><i class="fas fa-circle-exclamation"></i></span><strong>Orders could not be loaded</strong><p>Check your connection, then refresh the page.</p></div>';
            pagerState('');
        } finally {
            if (activeRequest === requestId) {
                loading = false;
                if (hasMore && (!focusResolved || pager?.getBoundingClientRect().top < window.innerHeight + 240)) setTimeout(() => load(false), 0);
            }
        }
    }
    filters.forEach(button => button.addEventListener('click', function () {
        filters.forEach(item => item.classList.remove('active'));
        this.classList.add('active');
        selectedStage = this.dataset.stage;
        load(true);
    }));
    list.addEventListener('click', async function (event) {
        const deleteButton = event.target.closest('.delete-order');
        if (deleteButton) {
            const card = deleteButton.closest('.order-card');
            const confirmed = await window.appConfirm({title:'Move order to Trash?', message:'Enter your administrator password to continue.', confirmLabel:'Move to Trash', tone:'danger', requirePassword:true});
            if (!confirmed) return;
            const response = await fetch(`/api/v1/orders/${card.dataset.id}`, {method:'DELETE'});
            if (response.ok) {
                orders = orders.filter(item => item.uuid !== card.dataset.id);
                load(true);
                window.showToast?.('Order moved to Trash.', 'success');
            } else {
                const data = await response.json();
                window.showToast?.(data.detail || 'Order could not be deleted.', 'error');
            }
            return;
        }
        const button = event.target.closest('.stage-action');
        if (!button) return;
        const card = button.closest('.order-card');
        const checkingOut = button.dataset.stage === 'shipped';
        const order = orders.find(item => item.uuid === card.dataset.id);
        if (!order) return;
        const payment = checkingOut ? null : await collectPayment(order);
        if (!checkingOut && !payment) return;
        const adjustment = payment
            ? Number(payment.amount) - Number(order.total)
            : 0;
        const confirmed = await window.appConfirm({
            title: checkingOut ? 'Check out this order?' : 'Record this payment?',
            message: checkingOut
                ? 'This permanently deducts every order item from stock and marks the goods as handed over.'
                : `${money(payment.amount)} will be recorded${Math.abs(adjustment) >= .005 ? `, including a ${adjustment < 0 ? 'discount' : 'tip'} of ${money(Math.abs(adjustment))}` : ''}.`,
            confirmLabel: checkingOut ? 'Confirm checkout' : 'Record payment',
            tone: checkingOut ? 'danger' : 'primary',
            requirePassword: true
        });
        if (!confirmed) return;
        button.disabled = true;
        try {
            const response = await fetch(`/api/v1/orders/${card.dataset.id}/stage`, {
                method: 'PATCH',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                    stage: button.dataset.stage,
                    recorded_amount: payment?.amount,
                    payment_note: payment?.note
                })
            });
            const data = await response.json();
            if (!response.ok) {
                window.showToast?.(data.detail || 'The order could not be updated.', 'error');
                button.disabled = false;
                return;
            }
            orders = orders.map(order => order.uuid === data.uuid ? data : order);
            window.showToast?.(
                data.stage === 'paid' ? 'Payment recorded.' : 'Goods checked out and stock updated.',
                'success'
            );
            load(true);
        } catch (_) {
            window.showToast?.('Network error. Please try again.', 'error');
            button.disabled = false;
        }
    });
    const observer = new IntersectionObserver(entries => {
        if (entries[0]?.isIntersecting) load(false);
    }, {rootMargin: '240px 0px'});
    if (pager) observer.observe(pager);
    load(true);
})();
