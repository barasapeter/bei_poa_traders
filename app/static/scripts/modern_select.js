(function () {
    function enhance(select) {
        if (select.dataset.modernSelect === 'true') return;
        select.dataset.modernSelect = 'true';
        select.classList.add('native-select-accessible');

        const control = document.createElement('div');
        control.className = 'modern-select';
        control.innerHTML = `
            <button type="button" class="modern-select-trigger" aria-haspopup="listbox" aria-expanded="false">
                <span></span><i class="fas fa-chevron-down" aria-hidden="true"></i>
            </button>
            <div class="modern-select-popover" hidden>
                <div class="modern-select-search"><i class="fas fa-magnifying-glass"></i><input type="search" placeholder="Search options" aria-label="Search options"></div>
                <div class="modern-select-options" role="listbox"></div>
            </div>`;
        select.insertAdjacentElement('afterend', control);

        const trigger = control.querySelector('.modern-select-trigger');
        const popover = control.querySelector('.modern-select-popover');
        const optionsBox = control.querySelector('.modern-select-options');
        const search = control.querySelector('input');

        function close() {
            popover.hidden = true;
            trigger.setAttribute('aria-expanded', 'false');
            control.classList.remove('open');
        }
        function sync() {
            const options = Array.from(select.options);
            const selected = options.find(option => option.value === select.value);
            trigger.querySelector('span').textContent =
                selected?.textContent || options[0]?.textContent || 'Choose an option';
            trigger.disabled = select.disabled;
            control.hidden = select.classList.contains('single-option-hidden');
            control.classList.toggle('disabled', select.disabled);
            control.classList.toggle('has-value', Boolean(select.value));
            control.querySelector('.modern-select-search').hidden = options.length <= 1;
            optionsBox.innerHTML = '';
            options.forEach(option => {
                const item = document.createElement('button');
                item.type = 'button';
                item.className = 'modern-select-option';
                item.dataset.value = option.value;
                item.setAttribute('role', 'option');
                item.setAttribute('aria-selected', String(option.value === select.value));
                item.disabled = option.disabled;
                item.innerHTML = '<span></span><i class="fas fa-check"></i>';
                item.querySelector('span').textContent = option.textContent;
                item.addEventListener('click', event => {
                    event.preventDefault();
                    event.stopPropagation();
                    select.value = option.value;
                    sync();
                    close();
                    trigger.focus();
                    select.dispatchEvent(new Event('change', {bubbles: true}));
                });
                optionsBox.appendChild(item);
            });
        }
        trigger.addEventListener('click', () => {
            if (trigger.disabled) return;
            const opening = popover.hidden;
            document.querySelectorAll('.modern-select.open').forEach(other => {
                if (other !== control) {
                    other.classList.remove('open');
                    other.querySelector('.modern-select-popover').hidden = true;
                    other.querySelector('.modern-select-trigger').setAttribute('aria-expanded', 'false');
                }
            });
            popover.hidden = !opening;
            trigger.setAttribute('aria-expanded', String(opening));
            control.classList.toggle('open', opening);
            if (opening && !control.querySelector('.modern-select-search').hidden) {
                search.value = '';
                optionsBox.classList.remove('no-results');
                control.querySelectorAll('.modern-select-option').forEach(
                    option => { option.hidden = false; }
                );
                search.focus();
            }
        });
        search.addEventListener('input', () => {
            const query = search.value.trim().toLowerCase();
            let visibleCount = 0;
            control.querySelectorAll('.modern-select-option').forEach(option => {
                const matches = option.textContent.toLowerCase().includes(query);
                option.hidden = !matches;
                if (matches) visibleCount += 1;
            });
            optionsBox.classList.toggle('no-results', visibleCount === 0);
        });
        select.addEventListener('change', sync);
        new MutationObserver(sync).observe(select, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['disabled', 'class', 'selected']
        });
        document.addEventListener('click', event => {
            if (!control.contains(event.target)) close();
        });
        control.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                close();
                trigger.focus();
            }
        });
        sync();
    }

    window.enhanceModernSelects = root => {
        (root || document).querySelectorAll('select').forEach(enhance);
    };
    window.enhanceModernSelects();
})();
