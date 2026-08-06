// /static/scripts/create_admin.js
(function() {
    const form = document.getElementById('createAdminForm');
    const idInput = document.getElementById('idNumber');
    const nameInput = document.getElementById('name');
    const passInput = document.getElementById('password');
    const confirmInput = document.getElementById('confirmPassword');
    const mainPhoneInput = document.getElementById('mainPhone');
    const otherPhoneInput = document.getElementById('otherPhone');
    const submitBtn = document.getElementById('submitBtn');
    const errorBox = document.getElementById('errorBox');
    const errorMsg = document.getElementById('errorMessage');
    const successBox = document.getElementById('successBox');
    const successMsg = document.getElementById('successMessage');
    const toggleBtn = document.getElementById('togglePassword');
    const propertiesToggle = document.getElementById('propertiesToggle');
    const propertiesContent = document.getElementById('propertiesContent');
    const toggleIcon = document.getElementById('toggleIcon');

    let propertiesOpen = false;

    propertiesToggle.addEventListener('click', function() {
        propertiesOpen = !propertiesOpen;
        if (propertiesOpen) {
            propertiesContent.classList.add('open');
            toggleIcon.classList.remove('fa-chevron-right');
            toggleIcon.classList.add('fa-chevron-down');
        } else {
            propertiesContent.classList.remove('open');
            toggleIcon.classList.remove('fa-chevron-down');
            toggleIcon.classList.add('fa-chevron-right');
        }
    });

    toggleBtn.addEventListener('click', function() {
        const type = passInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passInput.setAttribute('type', type);
        this.querySelector('i').classList.toggle('fa-eye');
        this.querySelector('i').classList.toggle('fa-eye-slash');
    });

    function showError(message) {
        successBox.classList.remove('show');
        errorMsg.textContent = message || 'An error occurred.';
        errorBox.classList.add('show');
    }

    function showSuccess(message) {
        errorBox.classList.remove('show');
        successMsg.textContent = message || 'Admin created successfully!';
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
        const password = passInput.value.trim();
        const confirmPassword = confirmInput.value.trim();

        if (!idNumber || !name || !password || !confirmPassword) {
            showError('Please fill in all required fields.');
            return;
        }

        if (password !== confirmPassword) {
            showError('Passwords do not match.');
            return;
        }

        if (password.length < 6) {
            showError('Password must be at least 6 characters.');
            return;
        }

        const payload = {
            id_number: idNumber,
            name: name,
            password: password,
            role: 'admin'
        };

        const mainPhone = mainPhoneInput.value.trim();
        const otherPhone = otherPhoneInput.value.trim();

        if (mainPhone || otherPhone) {
            payload.properties = {
                contacts: {}
            };
            if (mainPhone) payload.properties.contacts.main_phone = mainPhone;
            if (otherPhone) payload.properties.contacts.other_phone = otherPhone;
        }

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
                    showError('Failed to create admin. Please try again.');
                }
                return;
            }

            showSuccess('Admin account created successfully!');
            form.reset();
            if (propertiesContent.classList.contains('open')) {
                propertiesContent.classList.remove('open');
                propertiesOpen = false;
                toggleIcon.classList.remove('fa-chevron-down');
                toggleIcon.classList.add('fa-chevron-right');
            }
            window.location.href="/";

        } catch (err) {
            showError('Network error. Please check your connection.');
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="fas fa-user-plus"></i> Create Admin Account';
        }
    });

    idInput.addEventListener('input', hideMessages);
    nameInput.addEventListener('input', hideMessages);
    passInput.addEventListener('input', hideMessages);
    confirmInput.addEventListener('input', hideMessages);
    mainPhoneInput.addEventListener('input', hideMessages);
    otherPhoneInput.addEventListener('input', hideMessages);
})();
