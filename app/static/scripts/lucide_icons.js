(function () {
    const names = {
        'arrow-right-to-bracket': 'log-in',
        'arrow-right-from-bracket': 'log-out',
        'bars': 'menu',
        'bolt': 'zap',
        'arrow-right': 'arrow-right',
        'address-book': 'contact-round',
        'boxes': 'package-open',
        'box': 'package',
        'box-open': 'package-open',
        'cash-register': 'badge-dollar-sign',
        'chart-line': 'chart-no-axes-combined',
        'chart-pie': 'chart-pie',
        'check-circle': 'circle-check',
        'circle-check': 'circle-check',
        'circle-exclamation': 'circle-alert',
        'circle-info': 'info',
        'circle-xmark': 'circle-x',
        'clipboard-list': 'clipboard-list',
        'cloud': 'cloud',
        'cloud-upload-alt': 'cloud-upload',
        'coins': 'coins',
        'cube': 'box',
        'cubes': 'boxes',
        'envelope': 'mail',
        'exchange-alt': 'arrow-left-right',
        'exclamation-circle': 'circle-alert',
        'exclamation-triangle': 'triangle-alert',
        'eye': 'eye',
        'eye-slash': 'eye-off',
        'file': 'file',
        'file-invoice': 'file-text',
        'id-card': 'badge-check',
        'map-marker-alt': 'map-pin',
        'location-dot': 'map-pin',
        'lock': 'lock-keyhole',
        'magnifying-glass': 'search',
        'note-sticky': 'sticky-note',
        'pen': 'pencil',
        'phone-alt': 'phone',
        'plus': 'plus',
        'receipt': 'receipt-text',
        'rotate-left': 'rotate-ccw',
        'rotate-right': 'refresh-cw',
        'save': 'save',
        'search': 'search',
        'shield': 'shield-check',
        'shield-alt': 'shield-check',
        'shield-halved': 'shield-check',
        'shop': 'store',
        'spinner': 'loader-circle',
        'store': 'store',
        'store-slash': 'store',
        'sync-alt': 'refresh-cw',
        'times': 'x',
        'trash': 'trash-2',
        'trash-alt': 'trash-2',
        'trash-can': 'trash-2',
        'triangle-exclamation': 'triangle-alert',
        'truck-fast': 'truck',
        'user': 'user-round',
        'user-check': 'user-round-check',
        'user-cog': 'settings',
        'user-edit': 'user-round-pen',
        'user-group': 'users-round',
        'user-lock': 'lock-keyhole',
        'user-plus': 'user-round-plus',
        'user-shield': 'shield-check',
        'user-tie': 'user-round',
        'users': 'users-round',
        'wand-magic-sparkles': 'sparkles'
    };
    let scheduled = false;

    function supportedIcon(name) {
        const icons = window.lucide?.icons;
        if (!icons) return name;
        const pascalName = name.split('-').map(
            part => part.charAt(0).toUpperCase() + part.slice(1)
        ).join('');
        return icons[name] || icons[pascalName] ? name : 'info';
    }

    function replaceIcons(root) {
        if (!window.lucide) return;
        const scope = root?.querySelectorAll ? root : document;
        let converted = 0;
        scope.querySelectorAll('i[class*="fa-"]').forEach(icon => {
            if (icon.classList.contains('fa-spin')) {
                const spinner = document.createElement('span');
                spinner.className = 'ui-spinner';
                spinner.setAttribute('role', 'status');
                spinner.setAttribute('aria-label', 'Loading');
                icon.replaceWith(spinner);
                return;
            }
            const iconClass = Array.from(icon.classList).find(
                className => className.startsWith('fa-') &&
                    !['fa-spin', 'fa-fw'].includes(className)
            );
            if (!iconClass) return;
            const legacyName = iconClass.slice(3);
            icon.dataset.lucide = supportedIcon(names[legacyName] || legacyName);
            icon.className = [
                ...Array.from(icon.classList).filter(
                    className => !className.startsWith('fa') && className !== 'fas'
                )
            ].filter(Boolean).join(' ');
            converted += 1;
        });
        // Calling createIcons when there is nothing new makes Lucide replace its
        // existing SVGs again. That mutation can otherwise keep this observer
        // running continuously and interfere with interactive controls.
        if (!converted) return;
        window.lucide.createIcons({
            attrs: {'aria-hidden': 'true', 'stroke-width': 1.9}
        });
    }

    function schedule() {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
            scheduled = false;
            replaceIcons(document);
        });
    }

    document.addEventListener('DOMContentLoaded', schedule);
    new MutationObserver(schedule).observe(document.documentElement, {
        childList: true,
        subtree: true
    });
})();
