// /static/scripts/create_cashier.js
(function() {
    const form = document.getElementById('createCashierForm');
    const idInput = document.getElementById('idNumber');
    const nameInput = document.getElementById('name');
    const mainPhoneInput = document.getElementById('mainPhone');
    const otherPhoneInput = document.getElementById('otherPhone');
    const tempPasswordInput = document.getElementById('tempPassword');
    const submitBtn = document.getElementById('submitBtn');
    const errorBox = document.getElementById('errorBox');
    const errorMsg = document.getElementById('errorMessage');
    const successBox = document.getElementById('successBox');
    const successMsg = document.getElementById('successMessage');
    const copyBtn = document.getElementById('copyBtn');
    const regenerateBtn = document.getElementById('regenerateBtn');

    // Get admin_uid from window object (injected from template)
    const adminUid = window.ADMIN_UID || '';

    function generateTempPassword() {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
        let password = '';
        for (let i = 0; i < 12; i++) {
            password += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return password;
    }

    let currentPassword = generateTempPassword();
    tempPasswordInput.value = currentPassword;

    function regeneratePassword() {
        currentPassword = generateTempPassword();
        tempPasswordInput.value = currentPassword;
    }

    regenerateBtn.addEventListener('click', function() {
        regeneratePassword();
    });

    copyBtn.addEventListener('click', function() {
        const password = tempPasswordInput.value;
        if (password && password !== 'Loading...') {
            navigator.clipboard.writeText(password).then(() => {
                const originalIcon = this.querySelector('i').className;
                this.querySelector('i').className = 'fas fa-check';
                this.style.color = '#0B6E3B';
                setTimeout(() => {
                    this.querySelector('i').className = originalIcon;
                    this.style.color = '';
                }, 2000);
            }).catch(() => {
                tempPasswordInput.select();
                document.execCommand('copy');
                const originalIcon = this.querySelector('i').className;
                this.querySelector('i').className = 'fas fa-check';
                this.style.color = '#0B6E3B';
                setTimeout(() => {
                    this.querySelector('i').className = originalIcon;
                    this.style.color = '';
                }, 2000);
            });
        }
    });

    function showError(message) {
        successBox.classList.remove('show');
        errorMsg.textContent = message || 'An error occurred.';
        errorBox.classList.add('show');
    }

    function showSuccess(message) {
        errorBox.classList.remove('show');
        successMsg.textContent = message || 'Cashier created successfully!';
        successBox.classList.add('show');
        setTimeout(() => {
            successBox.classList.remove('show');
        }, 5000);
    }

    function hideMessages() {
        errorBox.classList.remove('show');
        successBox.classList.remove('show');
    }

    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        hideMessages();

        const idNumber = idInput.value.trim();
        const name = nameInput.value.trim();
        const mainPhone = mainPhoneInput.value.trim();
        const otherPhone = otherPhoneInput.value.trim();

        if (!idNumber || !name) {
            showError('Please fill in ID Number and Full Name.');
            return;
        }

        const payload = {
            id_number: idNumber,
            name: name,
            password: currentPassword,
            role: 'cashier',
            properties: {
                contacts: {},
                account: 'inactive',
                temporary_password: currentPassword,
                created_by: adminUid
            }
        };

        if (mainPhone) payload.properties.contacts.main_phone = mainPhone;
        if (otherPhone) payload.properties.contacts.other_phone = otherPhone;

        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="ui-spinner"></span><span>Creating…</span>';

        try {
            const response = await fetch('/api/v1/attendants', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (!response.ok) {
                if (data && data.detail) {
                    showError(data.detail);
                } else {
                    showError('Failed to create cashier. Please try again.');
                }
                return;
            }

            showSuccess('Cashier account created successfully!');
            form.reset();
            regeneratePassword();
            tempPasswordInput.value = currentPassword;
            window.location.href = "/cashiers";

        } catch (err) {
            showError('Network error. Please check your connection.');
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="fas fa-user-plus"></i> Create Cashier Account';
        }
    });

    idInput.addEventListener('input', hideMessages);
    nameInput.addEventListener('input', hideMessages);
    mainPhoneInput.addEventListener('input', hideMessages);
    otherPhoneInput.addEventListener('input', hideMessages);
})();
