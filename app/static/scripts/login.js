// /static/scripts/login.js
(function() {
    const form = document.getElementById('loginForm');
    const idInput = document.getElementById('idNumber');
    const passInput = document.getElementById('password');
    const loginBtn = document.getElementById('loginBtn');
    const errorBox = document.getElementById('errorBox');
    const errorMsg = document.getElementById('errorMessage');
    const toggleBtn = document.getElementById('togglePassword');

    toggleBtn.addEventListener('click', function() {
        const type = passInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passInput.setAttribute('type', type);
        this.setAttribute('aria-label', type === 'password' ? 'Show password' : 'Hide password');
        this.innerHTML = type === 'password'
            ? '<i class="fas fa-eye"></i>'
            : '<i class="fas fa-eye-slash"></i>';
    });

    function showError(message) {
        errorMsg.textContent = message || 'Authentication failed.';
        errorBox.classList.add('show');
    }

    function hideError() {
        errorBox.classList.remove('show');
    }

    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        hideError();

        const idNumber = idInput.value.trim();
        const password = passInput.value.trim();

        if (!idNumber || !password) {
            showError('Please fill in both ID and password.');
            return;
        }

        loginBtn.disabled = true;
        loginBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i><span>Signing in…</span>';

        try {
            const response = await fetch('/api/v1/auth', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    id_number: idNumber,
                    password: password
                })
            });

            const data = await response.json();

            if (!response.ok) {
                if (data && data.detail) {
                    showError(data.detail);
                } else {
                    showError('Login failed. Please try again.');
                }
                return;
            }

            if (data && data.attendant) {
                window.location.href = '/dashboard';
            } else {
                showError('Unexpected response from server.');
            }

        } catch (err) {
            showError('Network error. Please check your connection.');
        } finally {
            loginBtn.disabled = false;
            loginBtn.innerHTML = '<span>Sign in</span><i class="fas fa-arrow-right"></i>';
        }
    });

    idInput.addEventListener('input', hideError);
    passInput.addEventListener('input', hideError);
})();
