(function () {
    const form = document.getElementById('shopForm');
    const list = document.getElementById('shopList');
    const message = document.getElementById('shopMessage');
    function showMessage(text, error) {
        if (!message) return;
        message.textContent = text;
        message.className = `shop-message show ${error ? 'error' : 'success'}`;
    }
    if (form) {
        form.addEventListener('submit', async function (event) {
            event.preventDefault();
            const button = document.getElementById('shopSubmit');
            const payload = {
                name: document.getElementById('shopName').value.trim(),
                location: document.getElementById('shopLocation').value.trim() || null
            };
            if (!payload.name) return;
            button.disabled = true;
            try {
                const response = await fetch('/api/v1/shops', {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify(payload)
                });
                const data = await response.json();
                if (!response.ok) {
                    showMessage(data.detail || 'The shop could not be created.', true);
                    return;
                }
                showMessage('Shop created successfully.', false);
                setTimeout(() => window.location.reload(), 500);
            } catch (_) {
                showMessage('Network error. Please try again.', true);
            } finally {
                button.disabled = false;
            }
        });
    }
    if (list) {
        window.focusRequestedRecord?.(list);
        list.addEventListener('click', async function (event) {
            const button = event.target.closest('.shop-delete');
            if (!button) return;
            const card = button.closest('.shop-card');
            const confirmed = await window.appConfirm({
                title: 'Delete this shop?',
                message: 'This is only possible when the shop has no customers, products, or operational history.',
                confirmLabel: 'Delete shop',
                tone: 'danger',
                requirePassword: true
            });
            if (!confirmed) return;
            button.disabled = true;
            const response = await fetch(`/api/v1/shops/${card.dataset.id}`, {method: 'DELETE'});
            if (response.ok) {
                card.remove();
                window.showToast?.('Shop removed.', 'success');
            }
            else {
                button.disabled = false;
                const data = await response.json();
                const error = data.detail || 'The shop cannot be deleted while it has related records.';
                showMessage(error, true);
                window.showToast?.(error, 'error');
            }
        });
    }
})();
