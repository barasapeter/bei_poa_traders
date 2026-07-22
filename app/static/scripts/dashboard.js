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

    function getCurrentPathMatch() {
        const currentPath = window.location.pathname;
        const navLinks = document.querySelectorAll('.sidebar-nav a');
        let bestMatch = null;
        let bestMatchLength = 0;
        
        navLinks.forEach(link => {
            const href = link.getAttribute('href');
            if (href && href !== '#') {
                // Exact match
                if (currentPath === href) {
                    bestMatch = link;
                    bestMatchLength = href.length;
                    return;
                }
                // Partial match (for nested routes)
                if (currentPath.startsWith(href) && href.length > bestMatchLength) {
                    bestMatch = link;
                    bestMatchLength = href.length;
                }
            }
        });
        
        return bestMatch;
    }

    function restoreActiveLink() {
        // First try to match by current URL path
        const pathMatch = getCurrentPathMatch();
        
        if (pathMatch) {
            setActiveLink(pathMatch);
            return;
        }

        // Then try stored link
        const storedHref = getStoredActiveLink();
        if (storedHref) {
            const navLinks = document.querySelectorAll('.sidebar-nav a');
            let found = false;
            navLinks.forEach(link => {
                const href = link.getAttribute('href');
                if (href === storedHref) {
                    setActiveLink(link);
                    found = true;
                }
            });
            if (found) return;
        }

        // Fallback to first link
        const firstLink = document.querySelector('.sidebar-nav a');
        if (firstLink) {
            setActiveLink(firstLink);
        }
    }

    // Clear any default active classes from HTML
    function clearDefaultActive() {
        const navLinks = document.querySelectorAll('.sidebar-nav a');
        navLinks.forEach(link => {
            link.classList.remove('active');
        });
    }

    // Initialize active link
    function initializeActiveLink() {
        clearDefaultActive();
        
        // Wait for DOM to be fully ready
        if (document.readyState === 'complete') {
            restoreActiveLink();
        } else {
            window.addEventListener('load', function() {
                restoreActiveLink();
            });
            // Also try on DOMContentLoaded as fallback
            document.addEventListener('DOMContentLoaded', function() {
                if (!document.querySelector('.sidebar-nav a.active')) {
                    restoreActiveLink();
                }
            });
        }
    }

    // Run initialization
    initializeActiveLink();

    const navLinks = document.querySelectorAll('.sidebar-nav a');
    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            const href = this.getAttribute('href');
            // Remove active from all, set on this
            navLinks.forEach(l => l.classList.remove('active'));
            this.classList.add('active');
            
            if (href && href !== '#') {
                setStoredActiveLink(href);
                // Close sidebar on mobile when navigating
                if (window.innerWidth <= 820) {
                    sidebar.classList.remove('open');
                    sidebar.classList.add('collapsed');
                    overlay.classList.remove('active');
                    setStoredState(true);
                }
                return;
            }
            e.preventDefault();
            // Close sidebar on mobile for non-navigation clicks
            if (window.innerWidth <= 820) {
                sidebar.classList.remove('open');
                sidebar.classList.add('collapsed');
                overlay.classList.remove('active');
                setStoredState(true);
            }
        });
    });

    // Close sidebar when clicking on the main content area (desktop)
    document.addEventListener('click', function(e) {
        if (window.innerWidth > 820) {
            const isClickInsideSidebar = sidebar.contains(e.target);
            const isClickOnToggle = sidebarToggle && sidebarToggle.contains(e.target);
            const isClickOnMobileToggle = mobileToggle && mobileToggle.contains(e.target);
            
            if (!isClickInsideSidebar && !isClickOnToggle && !isClickOnMobileToggle) {
                if (!sidebar.classList.contains('collapsed')) {
                    sidebar.classList.add('collapsed');
                    setStoredState(true);
                    overlay.classList.remove('active');
                }
            }
        }
    });

    // Click on main content to close sidebar on mobile
    document.addEventListener('click', function(e) {
        if (window.innerWidth <= 820) {
            const isClickInsideSidebar = sidebar.contains(e.target);
            const isClickOnMobileToggle = mobileToggle && mobileToggle.contains(e.target);
            const isClickOnOverlay = overlay && overlay.contains(e.target);
            
            if (!isClickInsideSidebar && !isClickOnMobileToggle && !isClickOnOverlay) {
                if (sidebar.classList.contains('open')) {
                    sidebar.classList.remove('open');
                    sidebar.classList.add('collapsed');
                    overlay.classList.remove('active');
                    setStoredState(true);
                }
            }
        }
    });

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
        if (e.ctrlKey && e.shiftKey && e.key === 'S') {
            e.preventDefault();
            toggleSidebar();
        }
    });

    console.log('Dashboard initialized');
})();