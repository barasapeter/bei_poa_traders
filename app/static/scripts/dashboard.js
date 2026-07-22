// /static/scripts/dashboard.js
(function() {
    console.log('Bei Poa Traders Dashboard loaded');

    const sidebar = document.getElementById('sidebar');
    const sidebarToggle = document.getElementById('sidebarToggle');
    const mobileToggle = document.getElementById('mobileToggle');
    const logoutBtn = document.getElementById('logoutBtn');
    const overlay = document.getElementById('sidebarOverlay');

    const STORAGE_KEY = 'sidebarCollapsed';
    const ACTIVE_LINK_KEY = 'activeNavLink';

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

    function getStoredActiveLink() {
        return localStorage.getItem(ACTIVE_LINK_KEY);
    }

    function setStoredActiveLink(href) {
        localStorage.setItem(ACTIVE_LINK_KEY, href);
    }

    function setActiveLink(linkElement) {
        const allNavLinks = document.querySelectorAll('.sidebar-nav a');
        allNavLinks.forEach(l => l.classList.remove('active'));
        linkElement.classList.add('active');
        const href = linkElement.getAttribute('href');
        if (href && href !== '#') {
            setStoredActiveLink(href);
        }
    }

    function restoreActiveLink() {
        const storedHref = getStoredActiveLink();
        if (!storedHref) {
            const firstLink = document.querySelector('.sidebar-nav a');
            if (firstLink) {
                setActiveLink(firstLink);
            }
            return;
        }

        const navLinks = document.querySelectorAll('.sidebar-nav a');
        let found = false;
        
        navLinks.forEach(link => {
            const href = link.getAttribute('href');
            if (href === storedHref) {
                setActiveLink(link);
                found = true;
            }
        });

        if (!found) {
            const firstLink = document.querySelector('.sidebar-nav a');
            if (firstLink) {
                setActiveLink(firstLink);
            }
        }
    }

    const navLinks = document.querySelectorAll('.sidebar-nav a');
    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            const href = this.getAttribute('href');
            setActiveLink(this);
            if (href && href !== '#') {
                return;
            }
            e.preventDefault();
        });
    });

    restoreActiveLink();

    if (logoutBtn) {
        logoutBtn.addEventListener('click', function() {
            setStoredState(true);
            localStorage.removeItem(ACTIVE_LINK_KEY);
            window.location.href = '/logout';
        });
    }

    const quickActions = document.querySelectorAll('.quick-action-btn');
    quickActions.forEach(btn => {
        btn.addEventListener('click', function() {
            const text = this.querySelector('span')?.textContent || 'Action';
            const href = this.getAttribute('data-href');
            if (href) {
                window.location.href = href;
                return;
            }
            alert(`Action: ${text}`);
        });
    });

    const viewAllLinks = document.querySelectorAll('.view-all');
    viewAllLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            const href = this.getAttribute('href');
            if (href && href !== '#') {
                return;
            }
            e.preventDefault();
            alert('View all items');
        });
    });

    const adminLinks = document.querySelectorAll('.admin-link');
    adminLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            const href = this.getAttribute('href');
            if (href && href !== '#') {
                return;
            }
            e.preventDefault();
            alert(`Admin action: ${this.textContent.trim()}`);
        });
    });

    const iconBtns = document.querySelectorAll('.icon-btn');
    iconBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const label = this.getAttribute('aria-label') || 'Button';
            const href = this.getAttribute('data-href');
            if (href) {
                window.location.href = href;
                return;
            }
            alert(`${label} clicked`);
        });
    });

    const searchInput = document.querySelector('.search-wrapper input');
    if (searchInput) {
        searchInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                const searchValue = this.value.trim();
                if (searchValue) {
                    window.location.href = `/search?q=${encodeURIComponent(searchValue)}`;
                }
            }
        });
    }

    const primaryBtns = document.querySelectorAll('.btn-primary');
    primaryBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const text = this.textContent.trim();
            const href = this.getAttribute('data-href');
            if (href) {
                window.location.href = href;
                return;
            }
            const parentLink = this.closest('a');
            if (parentLink && parentLink.getAttribute('href') && parentLink.getAttribute('href') !== '#') {
                return;
            }
            alert(`Action: ${text}`);
        });
    });

    const cards = document.querySelectorAll('.card');
    cards.forEach(card => {
        card.addEventListener('click', function(e) {
            if (e.target.closest('a') || e.target.closest('button')) {
                return;
            }
            const href = this.getAttribute('data-href');
            if (href) {
                window.location.href = href;
            }
        });
    });

    document.addEventListener('keydown', function(e) {
        if (e.ctrlKey && e.shiftKey && e.key === 'D') {
            e.preventDefault();
            window.location.href = '/dashboard';
        }
        if (e.ctrlKey && e.shiftKey && e.key === 'C') {
            e.preventDefault();
            const cashiersLink = document.querySelector('.sidebar-nav a[href="/cashiers"]');
            if (cashiersLink) {
                window.location.href = '/cashiers';
            }
        }
    });

    function updateActiveLinkFromPath() {
        const currentPath = window.location.pathname;
        const navLinks = document.querySelectorAll('.sidebar-nav a');
        let found = false;
        
        navLinks.forEach(link => {
            const href = link.getAttribute('href');
            if (href && href !== '#' && currentPath.startsWith(href)) {
                setActiveLink(link);
                found = true;
            }
        });
        
        if (!found && !getStoredActiveLink()) {
            const firstLink = document.querySelector('.sidebar-nav a');
            if (firstLink) {
                setActiveLink(firstLink);
            }
        }
    }

    if (document.referrer === '' || !document.referrer.includes(window.location.origin)) {
        const currentPath = window.location.pathname;
        const navLinks = document.querySelectorAll('.sidebar-nav a');
        let pathMatch = false;
        
        navLinks.forEach(link => {
            const href = link.getAttribute('href');
            if (href && href !== '#' && currentPath.startsWith(href)) {
                pathMatch = true;
            }
        });
        
        if (pathMatch) {
            updateActiveLinkFromPath();
        } else {
            restoreActiveLink();
        }
    }

    console.log('Dashboard initialized');
})();