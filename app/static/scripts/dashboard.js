// /static/scripts/dashboard.js
(function() {
    console.log('Bei Poa Traders Dashboard loaded');

    const sidebar = document.getElementById('sidebar');
    const sidebarToggle = document.getElementById('sidebarToggle');
    const mobileToggle = document.getElementById('mobileToggle');
    const logoutBtn = document.getElementById('logoutBtn');
    const overlay = document.getElementById('sidebarOverlay');

    const STORAGE_KEY = 'sidebarCollapsed';

    function getStoredState() {
        const saved = localStorage.getItem(STORAGE_KEY);
        return saved === 'true';
    }

    function setStoredState(collapsed) {
        localStorage.setItem(STORAGE_KEY, String(collapsed));
    }

    function applySidebarState(collapsed) {
        if (window.innerWidth <= 820) {
            if (collapsed) {
                sidebar.classList.remove('open');
                sidebar.classList.add('collapsed');
                overlay.classList.remove('active');
            } else {
                sidebar.classList.remove('collapsed');
                sidebar.classList.add('open');
                overlay.classList.add('active');
            }
        } else {
            if (collapsed) {
                sidebar.classList.add('collapsed');
                overlay.classList.remove('active');
            } else {
                sidebar.classList.remove('collapsed');
                overlay.classList.remove('active');
            }
        }
    }

    const initialCollapsed = getStoredState();
    applySidebarState(initialCollapsed);

    function toggleSidebar() {
        if (window.innerWidth <= 820) {
            const isOpen = sidebar.classList.contains('open');
            if (isOpen) {
                sidebar.classList.remove('open');
                sidebar.classList.add('collapsed');
                overlay.classList.remove('active');
                setStoredState(true);
            } else {
                sidebar.classList.remove('collapsed');
                sidebar.classList.add('open');
                overlay.classList.add('active');
                setStoredState(false);
            }
        } else {
            const isCollapsed = sidebar.classList.toggle('collapsed');
            setStoredState(isCollapsed);
            if (!isCollapsed) {
                overlay.classList.remove('active');
            }
        }
    }

    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', toggleSidebar);
    }

    if (mobileToggle) {
        mobileToggle.addEventListener('click', function(e) {
            e.stopPropagation();
            toggleSidebar();
        });
    }

    if (overlay) {
        overlay.addEventListener('click', function() {
            if (window.innerWidth <= 820) {
                sidebar.classList.remove('open');
                sidebar.classList.add('collapsed');
                overlay.classList.remove('active');
                setStoredState(true);
            }
        });
    }

    window.addEventListener('resize', function() {
        const saved = getStoredState();
        applySidebarState(saved);
    });

    if (logoutBtn) {
        logoutBtn.addEventListener('click', function() {
            if (confirm('Are you sure you want to logout?')) {
                window.location.href = '/logout';
            }
        });
    }

    const quickActions = document.querySelectorAll('.quick-action-btn');
    quickActions.forEach(btn => {
        btn.addEventListener('click', function() {
            const text = this.querySelector('span')?.textContent || 'Action';
            alert(`Action: ${text}`);
        });
    });

    const navLinks = document.querySelectorAll('.sidebar-nav a');
    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            navLinks.forEach(l => l.classList.remove('active'));
            this.classList.add('active');
            if (window.innerWidth <= 820) {
                sidebar.classList.remove('open');
                sidebar.classList.add('collapsed');
                overlay.classList.remove('active');
                setStoredState(true);
            }
        });
    });

    const viewAllLinks = document.querySelectorAll('.view-all');
    viewAllLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            alert('View all items');
        });
    });

    const adminLinks = document.querySelectorAll('.admin-link');
    adminLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            alert(`Admin action: ${this.textContent.trim()}`);
        });
    });

    const iconBtns = document.querySelectorAll('.icon-btn');
    iconBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const label = this.getAttribute('aria-label') || 'Button';
            alert(`${label} clicked`);
        });
    });

    const searchInput = document.querySelector('.search-wrapper input');
    if (searchInput) {
        searchInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                alert(`Searching for: ${this.value}`);
            }
        });
    }

    const primaryBtns = document.querySelectorAll('.btn-primary');
    primaryBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const text = this.textContent.trim();
            alert(`Action: ${text}`);
        });
    });
})();