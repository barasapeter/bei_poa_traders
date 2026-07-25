(function () {
    function enhance(select) {
        if (select.dataset.modernSelect === 'true') return;
        select.dataset.modernSelect = 'true';
        select.classList.add('native-select-accessible');

        const control = document.createElement('div');
        control.className = 'modern-select';
        control.innerHTML = `
            <button type="button" class="modern-select-trigger" aria-haspopup="listbox" aria-expanded="false">
                <span class="modern-select-value"></span>
                <svg class="modern-select-chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="m8 9 4-4 4 4M16 15l-4 4-4-4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </button>
            <div class="modern-select-popover" hidden>
                <label class="modern-select-search">
                    <span class="modern-select-search-icon" aria-hidden="true"></span>
                    <input type="search" placeholder="Search options" aria-label="Search options">
                </label>
                <div class="modern-select-options" role="listbox"></div>
                <div class="modern-select-empty" hidden>
                    <span>No matching options</span>
                    <a class="modern-select-empty-action" hidden></a>
                </div>
            </div>`;
        select.insertAdjacentElement('afterend', control);

        const trigger = control.querySelector('.modern-select-trigger');
        const valueLabel = control.querySelector('.modern-select-value');
        const popover = control.querySelector('.modern-select-popover');
        const optionsBox = control.querySelector('.modern-select-options');
        const search = control.querySelector('.modern-select-search input');
        const emptyState = control.querySelector('.modern-select-empty');
        const emptyAction = control.querySelector('.modern-select-empty-action');
        let renderQueued = false;

        if (select.dataset.emptyAction) {
            emptyAction.href = select.dataset.emptyAction;
            emptyAction.textContent = select.dataset.emptyActionLabel || 'Add new';
            emptyAction.hidden = false;
        }

        function options() {
            return Array.from(select.options);
        }
        function close() {
            popover.hidden = true;
            trigger.setAttribute('aria-expanded', 'false');
            control.classList.remove('open');
        }
        function updateState() {
            const choices = options();
            const selected = choices.find(option => option.value === select.value);
            valueLabel.textContent =
                selected?.textContent || choices[0]?.textContent || 'Choose an option';
            trigger.disabled = select.disabled;
            control.hidden = select.classList.contains('single-option-hidden');
            control.classList.toggle('disabled', select.disabled);
            control.classList.toggle('has-value', Boolean(select.value));
            control.querySelector('.modern-select-search').hidden = choices.length <= 1;
            optionsBox.querySelectorAll('.modern-select-option').forEach(option => {
                option.setAttribute(
                    'aria-selected',
                    String(option.dataset.value === select.value)
                );
            });
        }
        function renderOptions() {
            renderQueued = false;
            optionsBox.innerHTML = '';
            options().forEach(option => {
                const item = document.createElement('button');
                item.type = 'button';
                item.className = 'modern-select-option';
                item.dataset.value = option.value;
                item.setAttribute('role', 'option');
                item.disabled = option.disabled;
                const label = document.createElement('span');
                label.textContent = option.textContent;
                const check = document.createElement('span');
                check.className = 'modern-select-check';
                check.textContent = '✓';
                check.setAttribute('aria-hidden', 'true');
                item.append(label, check);
                optionsBox.appendChild(item);
            });
            updateState();
        }
        function queueRender() {
            if (renderQueued) return;
            renderQueued = true;
            queueMicrotask(renderOptions);
        }
        function open() {
            if (trigger.disabled) return;
            document.querySelectorAll('.modern-select.open').forEach(other => {
                if (other !== control) {
                    other.classList.remove('open');
                    other.querySelector('.modern-select-popover').hidden = true;
                    other.querySelector('.modern-select-trigger')
                        .setAttribute('aria-expanded', 'false');
                }
            });
            popover.hidden = false;
            trigger.setAttribute('aria-expanded', 'true');
            control.classList.add('open');
            search.value = '';
            optionsBox.classList.remove('no-results');
            emptyState.hidden = true;
            optionsBox.querySelectorAll('.modern-select-option').forEach(
                option => { option.classList.remove('is-filtered-out'); }
            );
            const availableCount = optionsBox.querySelectorAll(
                '.modern-select-option[data-value]:not([data-value=""])'
            ).length;
            emptyState.hidden = availableCount !== 0;
            if (!control.querySelector('.modern-select-search').hidden) search.focus();
        }

        trigger.addEventListener('click', event => {
            event.preventDefault();
            popover.hidden ? open() : close();
        });
        optionsBox.addEventListener('click', event => {
            const item = event.target.closest('.modern-select-option');
            if (!item || item.disabled) return;
            event.preventDefault();
            const previousValue = select.value;
            select.value = item.dataset.value;
            updateState();
            close();
            trigger.focus();
            if (select.value !== previousValue) {
                select.dispatchEvent(new Event('change', {bubbles: true}));
            }
        });
        search.addEventListener('input', () => {
            const query = search.value.trim().toLocaleLowerCase();
            let visibleCount = 0;
            optionsBox.querySelectorAll('.modern-select-option').forEach(option => {
                const matches = Boolean(option.dataset.value) &&
                    option.textContent.toLocaleLowerCase().includes(query);
                option.classList.toggle('is-filtered-out', !matches);
                if (matches && option.dataset.value) visibleCount += 1;
            });
            optionsBox.classList.toggle('no-results', visibleCount === 0);
            emptyState.hidden = visibleCount !== 0;
        });
        select.addEventListener('change', updateState);
        new MutationObserver(queueRender).observe(select, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['disabled', 'class', 'selected']
        });
        document.addEventListener('pointerdown', event => {
            if (!control.contains(event.target)) close();
        });
        control.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                close();
                trigger.focus();
            }
        });
        renderOptions();
    }

    window.enhanceModernSelects = root => {
        (root || document).querySelectorAll('select').forEach(enhance);
    };
    window.enhanceModernSelects();
})();
