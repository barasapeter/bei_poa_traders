(function () {
    const form = document.getElementById('productForm');
    const button = document.getElementById('productSubmit');
    const message = document.getElementById('productMessage');
    function value(id) { return document.getElementById(id).value.trim(); }
    function show(text, error) {
        message.textContent = text;
        message.className = `product-message show ${error ? 'error' : 'success'}`;
    }
    form?.addEventListener('submit', async function (event) {
        event.preventDefault();
        const payload = {
            shop_uuid: value('productShop'),
            name: value('productName'),
            description: value('productDescription') || null,
            unit: value('productUnit'),
            price: Number(value('productPrice')),
            stock: Number(value('productStock')),
            properties: {low_stock_level: Number(value('lowStockLevel') || 10)}
        };
        if (!Number.isInteger(payload.stock) || payload.stock < 0 ||
            !Number.isInteger(payload.properties.low_stock_level) ||
            payload.properties.low_stock_level < 0) {
            show('Stock values must be whole numbers.', true);
            return;
        }
        button.disabled = true;
        try {
            const response = await fetch('/api/v1/items', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify(payload)
            });
            const data = await response.json();
            if (!response.ok) {
                show(data.detail || 'The product could not be saved.', true);
                button.disabled = false;
                return;
            }
            show('Product saved successfully.', false);
            setTimeout(() => window.location.href = '/products', 600);
        } catch (_) {
            show('Network error. Please try again.', true);
            button.disabled = false;
        }
    });
})();
