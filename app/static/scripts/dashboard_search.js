(function () {
    const root = document.getElementById('globalSearch');
    const input = document.getElementById('globalSearchInput');
    const panel = document.getElementById('globalSearchPanel');
    if (!root || !input || !panel) return;

    const isAdmin = root.dataset.role === 'admin';
    let index = null;
    let loading = null;
    let activeIndex = -1;
    let debounce;
    let suppressOutsideClick = false;
    const mobileSearch = window.matchMedia('(max-width: 680px)');

    const sources = [
        {type: 'Orders', url: '/api/v1/orders?limit=100', href: item => `/orders?focus=${encodeURIComponent(item.uuid)}`, icon: 'receipt-text',
            map: item => ({title: item.customer_name, detail: `${item.uuid.slice(0, 8).toUpperCase()} · ${item.stage} · KES ${Number(item.total).toLocaleString('en-KE')}`, terms: `${item.customer_name} ${item.uuid} ${item.attendant_name} ${item.stage} ${item.lines?.map(line => line.item_name).join(' ')}`})},
        {type: 'Customers', url: '/api/v1/customers?limit=100', href: item => `/customers?focus=${encodeURIComponent(item.uuid)}`, icon: 'contact-round',
            map: item => ({title: item.name, detail: [item.business_name, item.id_number, item.location].filter(Boolean).join(' · ') || 'Customer', terms: `${item.name} ${item.business_name || ''} ${item.id_number || ''} ${item.location || ''} ${item.phone || ''}`})},
        {type: 'Products', url: '/api/v1/items?limit=100', href: item => `/products?focus=${encodeURIComponent(item.uuid)}`, icon: 'package',
            map: item => ({title: item.name, detail: `${item.stock} ${item.unit} · KES ${Number(item.price).toLocaleString('en-KE')}`, terms: `${item.name} ${item.description || ''} ${item.unit} ${item.stock}`})},
        {type: 'Shops', url: '/api/v1/shops?limit=100', href: item => `/shops?focus=${encodeURIComponent(item.uuid)}`, icon: 'store',
            map: item => ({title: item.name, detail: item.location || 'Shop', terms: `${item.name} ${item.location || ''}`})}
    ];
    if (isAdmin) {
        sources.push({
            type: 'Cashiers', url: '/api/v1/cashiers?limit=100', href: item => `/cashiers?focus=${encodeURIComponent(item.uuid)}`, icon: 'users-round',
            map: item => ({title: item.name, detail: `${item.status || item.properties?.account || 'cashier'} · ID ${item.id_number}`, terms: `${item.name} ${item.id_number} ${item.status || ''} ${item.properties?.account || ''}`})
        });
    }

    function escapeHtml(value) {
        const node = document.createElement('span');
        node.textContent = value ?? '';
        return node.innerHTML;
    }
    function setOpen(open) {
        panel.hidden = !open;
        input.setAttribute('aria-expanded', String(open));
        root.classList.toggle('is-open', open);
        document.body.classList.toggle('search-open', open);
        syncMobilePanel(open);
        if (open) requestAnimationFrame(positionMobilePanel);
        if (!open) activeIndex = -1;
    }
    function syncMobilePanel(open) {
        const portalled = open && mobileSearch.matches;
        if (portalled && panel.parentElement !== document.body) {
            document.body.appendChild(panel);
            panel.classList.add('mobile-search-panel');
        } else if (!portalled && panel.parentElement !== root) {
            root.appendChild(panel);
            panel.classList.remove('mobile-search-panel');
        }
    }
    function positionMobilePanel() {
        if (!mobileSearch.matches || panel.hidden) return;
        const bounds = root.getBoundingClientRect();
        panel.style.setProperty('--mobile-search-top', `${Math.round(bounds.bottom + 6)}px`);
        panel.style.setProperty('--mobile-search-left', `${Math.round(bounds.left)}px`);
        panel.style.setProperty('--mobile-search-width', `${Math.round(bounds.width)}px`);
    }
    function state(message, spinner = false) {
        panel.innerHTML = `<div class="search-state">${spinner ? '<span class="ui-spinner"></span>' : ''}<span>${escapeHtml(message)}</span></div>`;
    }
    async function buildIndex() {
        if (index) return index;
        if (loading) return loading;
        state('Searching your workspace…', true);
        loading = Promise.all(sources.map(async source => {
            try {
                const response = await fetch(source.url);
                if (!response.ok) return [];
                const rows = await response.json();
                return rows.map(row => ({...source.map(row), type: source.type, href: source.href(row), icon: source.icon}));
            } catch (_) {
                return [];
            }
        })).then(groups => {
            index = groups.flat();
            loading = null;
            return index;
        });
        return loading;
    }
    function renderResults(results) {
        if (!results.length) {
            state('No results found. Try a name, order number, product, or ID.');
            return;
        }
        const groups = Object.groupBy
            ? Object.groupBy(results, result => result.type)
            : results.reduce((all, result) => {
                (all[result.type] ||= []).push(result);
                return all;
            }, {});
        panel.innerHTML = Object.entries(groups).map(([type, entries]) => `
            <section class="global-result-group">
                <span class="global-result-label">${escapeHtml(type)}</span>
                ${entries.slice(0, 5).map(entry => `
                    <a class="global-result" href="${escapeHtml(entry.href)}">
                        <span class="global-result-icon"><i data-lucide="${entry.icon}"></i></span>
                        <span class="global-result-copy"><strong>${escapeHtml(entry.title)}</strong><small>${escapeHtml(entry.detail)}</small></span>
                        <small>Open</small>
                    </a>`).join('')}
            </section>`).join('');
        window.lucide?.createIcons({attrs: {'aria-hidden': 'true', 'stroke-width': 1.9}});
        activeIndex = -1;
    }
    async function search() {
        const query = input.value.trim().toLowerCase();
        setOpen(true);
        if (query.length < 2) {
            state('Type at least 2 characters to search.');
            return;
        }
        const records = await buildIndex();
        const terms = query.split(/\s+/).filter(Boolean);
        const results = records.filter(record => {
            const haystack = `${record.title} ${record.detail} ${record.terms}`.toLowerCase();
            return terms.every(term => haystack.includes(term));
        }).slice(0, 25);
        renderResults(results);
    }
    input.addEventListener('input', () => {
        clearTimeout(debounce);
        debounce = setTimeout(search, 140);
    });
    input.addEventListener('focus', search);
    input.addEventListener('keydown', event => {
        const results = Array.from(panel.querySelectorAll('.global-result'));
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!results.length) return;
            activeIndex = event.key === 'ArrowDown'
                ? (activeIndex + 1) % results.length
                : (activeIndex - 1 + results.length) % results.length;
            results.forEach((result, index) => result.classList.toggle('active', index === activeIndex));
            results[activeIndex].scrollIntoView({block: 'nearest'});
        } else if (event.key === 'Enter' && activeIndex >= 0) {
            event.preventDefault();
            results[activeIndex].click();
        } else if (event.key === 'Escape') {
            setOpen(false);
            input.blur();
        }
    });
    document.addEventListener('keydown', event => {
        if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
            event.preventDefault();
            input.focus();
        }
    });
    document.addEventListener('pointerdown', event => {
        if (!root.classList.contains('is-open')) return;
        if (root.contains(event.target) || panel.contains(event.target)) return;
        suppressOutsideClick = true;
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
    }, true);
    document.addEventListener('click', event => {
        if (suppressOutsideClick) {
            suppressOutsideClick = false;
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (!root.contains(event.target) && !panel.contains(event.target)) setOpen(false);
    }, true);
    function lockBackgroundScroll(event) {
        if (document.body.classList.contains('search-open') && !panel.contains(event.target)) event.preventDefault();
    }
    document.addEventListener('wheel', lockBackgroundScroll, {passive: false});
    document.addEventListener('touchmove', lockBackgroundScroll, {passive: false});
    function handleViewportChange() {
        const open = root.classList.contains('is-open');
        syncMobilePanel(open);
        positionMobilePanel();
    }
    window.addEventListener('resize', handleViewportChange);
    window.visualViewport?.addEventListener('resize', handleViewportChange);
    window.addEventListener('pagehide', () => document.body.classList.remove('search-open'));
})();
