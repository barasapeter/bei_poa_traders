(function () {
    const form = document.getElementById('createCustomerForm');
    if (!form) return;
    const submit = document.getElementById('submitBtn');
    const errorBox = document.getElementById('errorBox');
    const errorMessage = document.getElementById('errorMessage');
    const successBox = document.getElementById('successBox');

    function value(id) { return document.getElementById(id).value.trim(); }
    function showError(message) {
        successBox.classList.remove('show');
        errorMessage.textContent = message;
        errorBox.classList.add('show');
    }

    form.addEventListener('submit', async function (event) {
        event.preventDefault();
        errorBox.classList.remove('show');
        const payload = {
            business_id: value('shop'),
            name: value('name'),
            id_number: value('idNumber') || null,
            business_name: value('businessName') || null,
            location: value('location') || null,
            properties: { contacts: {}, notes: value('notes') || null }
        };
        const phone = value('phone');
        if (phone) payload.properties.contacts.main_phone = phone;
        if (!payload.business_id || !payload.name) {
            showError('Shop and full name are required.');
            return;
        }
        submit.disabled = true;
        submit.innerHTML = '<span class="ui-spinner"></span><span>Saving…</span>';
        try {
            const response = await fetch('/api/v1/customers', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify(payload)
            });
            const data = await response.json();
            if (!response.ok) {
                showError(data.detail || 'Could not save the customer.');
                return;
            }
            successBox.classList.add('show');
            setTimeout(() => { window.location.href = '/customers'; }, 700);
        } catch (_) {
            showError('Network error. Please try again.');
        } finally {
            submit.disabled = false;
            submit.innerHTML = '<i class="fas fa-user-plus"></i> Save Customer';
        }
    });
})();
