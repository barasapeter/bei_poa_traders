(function () {
    const list = document.getElementById('ordersList');
    const filters = document.querySelectorAll('.order-filter');
    const currentAttendant = list?.dataset.currentAttendant;
    let orders = [];
    let selectedStage = '';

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
                    amountInput.focus();
                    return;
                }
                finish({amount: amount.toFixed(2), note: noteInput.value.trim() || null});
            });
            document.body.appendChild(dialog);
            window.setDialogScrollLock?.(true);
            dialog.showModal();
            amountInput.focus();
            amountInput.select();
        });
    }
    function render() {
        const visible = selectedStage ? orders.filter(order => order.stage === selectedStage) : orders;
        if (!visible.length) {
            list.innerHTML = '<div class="orders-empty"><i class="fas fa-receipt"></i><p>No orders in this view.</p><a href="/orders/create">Place an order</a></div>';
            return;
        }
        list.innerHTML = visible.map(order => {
            const creator = order.attendant_uuid === currentAttendant
                ? 'You'
                : order.attendant_name;
            const next = order.stage === 'placed' ? 'paid' : order.stage === 'paid' ? 'shipped' : '';
            const action = next === 'paid' ? 'Record Payment' : next === 'shipped' ? 'Check Out Goods' : '';
            const lines = order.lines.map(line =>
                `<li><span>${escapeHtml(line.item_name)} · ${line.quantity} ${escapeHtml(line.unit)}</span><strong>${money(line.total_cost)}</strong></li>`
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
                <div class="order-card-head"><div><small>${order.uuid.slice(0, 8).toUpperCase()}</small><h3>${escapeHtml(order.customer_name)}</h3><p>${new Date(order.created_at).toLocaleString()}</p></div><span class="status-badge ${order.stage}">${order.stage}</span></div>
                ${stageStrip}
                <ul class="order-card-lines">${lines}</ul>
                <div class="order-card-foot"><div><span>${paid ? 'Payment recorded' : 'Order total'}</span><strong>${money(paid ? recordedPayment : order.total)}</strong>${paymentContext ? `<small>${paymentContext}</small>` : ''}<small class="record-owner">Created by <strong>${escapeHtml(creator)}</strong></small></div>${next ? `<button class="btn-primary stage-action ${next === 'shipped' ? 'elevated-action' : ''}" data-stage="${next}">${action}</button>` : ''}</div>
                <div class="order-receipt-bar"><a class="receipt-button" href="/orders/${order.uuid}/receipt" target="_blank" rel="noopener"><span class="receipt-button-icon"><i class="fas fa-receipt"></i></span><span class="receipt-button-copy"><strong>View receipt</strong><small>Print or save PDF</small></span><i class="fas fa-arrow-up-right-from-square receipt-button-arrow"></i></a></div>
            </article>`;
        }).join('');
    }
    async function load() {
        try {
            const response = await fetch('/api/v1/orders?limit=100');
            if (response.status === 401) return window.location.href = '/';
            if (!response.ok) throw new Error();
            orders = await response.json();
            render();
        } catch (_) {
            list.innerHTML = '<div class="orders-empty error"><i class="fas fa-circle-exclamation"></i><p>Orders could not be loaded.</p></div>';
        }
    }
    filters.forEach(button => button.addEventListener('click', function () {
        filters.forEach(item => item.classList.remove('active'));
        this.classList.add('active');
        selectedStage = this.dataset.stage;
        render();
    }));
    list.addEventListener('click', async function (event) {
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
            render();
        } catch (_) {
            window.showToast?.('Network error. Please try again.', 'error');
            button.disabled = false;
        }
    });
    load();
})();
