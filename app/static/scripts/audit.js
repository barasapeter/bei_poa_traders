(function () {
    const list = document.getElementById('auditList');
    const count = document.getElementById('auditCount');
    const search = document.getElementById('auditSearch');
    const entity = document.getElementById('auditEntity');
    const refresh = document.getElementById('auditRefresh');
    const more = document.getElementById('auditMore');
    const fromInput = document.getElementById('auditFrom');
    const toInput = document.getElementById('auditTo');
    const clear = document.getElementById('auditClear');
    const print = document.getElementById('auditPrint');
    const metricTotal = document.getElementById('auditMetricTotal');
    const metricActors = document.getElementById('auditMetricActors');
    const metricEntities = document.getElementById('auditMetricEntities');
    const pageSize = 50;
    let offset = 0;
    let timer;
    let visibleEvents = [];
    const escapeHtml = value => String(value ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
    const icons = {order:'receipt', customer:'address-book', product:'box', cashier:'user', business:'shop'};
    const date = value => new Date(value).toLocaleString('en-KE', {dateStyle:'medium', timeStyle:'short', timeZone:'Africa/Nairobi'});
    const actionLabel = value => value.split('.').map(part => part.replaceAll('_', ' ')).join(' · ');
    const toIso = (value, endOfMinute = false) => value
        ? new Date(`${value}:${endOfMinute ? '59' : '00'}+03:00`).toISOString()
        : '';

    function queryParams(limit = pageSize, currentOffset = offset) {
        const params = new URLSearchParams({limit, offset: currentOffset});
        if (search.value.trim()) params.set('search', search.value.trim());
        if (entity.value) params.set('entity_type', entity.value);
        if (fromInput.value) params.set('date_from', toIso(fromInput.value));
        if (toInput.value) params.set('date_to', toIso(toInput.value, true));
        return params;
    }

    function updateMetrics() {
        metricTotal.textContent = visibleEvents.length.toLocaleString('en-KE');
        metricActors.textContent = new Set(visibleEvents.map(event => event.actor_uuid)).size.toLocaleString('en-KE');
        metricEntities.textContent = new Set(visibleEvents.map(event => event.entity_type)).size.toLocaleString('en-KE');
    }

    function detailChips(details) {
        return Object.entries(details || {}).filter(([, value]) => value !== null && value !== '' && !Array.isArray(value)).slice(0, 4).map(([key, value]) => `<span><small>${escapeHtml(key.replaceAll('_', ' '))}</small><strong>${escapeHtml(value)}</strong></span>`).join('');
    }

    async function load(reset = true) {
        if (reset) offset = 0;
        list.setAttribute('aria-busy', 'true');
        const params = queryParams();
        try {
            const response = await fetch(`/api/v1/audit?${params}`);
            if (!response.ok) throw new Error();
            const events = await response.json();
            visibleEvents = reset ? events : visibleEvents.concat(events);
            updateMetrics();
            if (!events.length && !offset) {
                list.innerHTML = '<div class="audit-state"><i class="fas fa-clock-rotate-left"></i><strong>No activity found</strong><p>Try changing your filters. New business actions will appear here automatically.</p></div>';
                count.textContent = 'No matching events';
            } else {
                let previousDay = reset ? '' : (visibleEvents[offset - 1]?.created_at || '').slice(0, 10);
                const html = events.map(event => {
                    const eventDay = event.created_at.slice(0, 10);
                    const divider = eventDay !== previousDay ? `<div class="audit-day"><span>${new Date(event.created_at).toLocaleDateString('en-KE', {weekday:'long', day:'numeric', month:'long', year:'numeric', timeZone:'Africa/Nairobi'})}</span></div>` : '';
                    previousDay = eventDay;
                    return `${divider}<article class="audit-event entity-${event.entity_type}">
                    <span class="audit-event-icon"><i class="fas fa-${icons[event.entity_type] || 'circle-info'}"></i></span>
                    <div class="audit-event-body"><div class="audit-event-top"><span class="audit-action">${escapeHtml(actionLabel(event.action))}</span><time datetime="${escapeHtml(event.created_at)}">${date(event.created_at)} EAT</time></div><h3>${escapeHtml(event.description)}</h3><p><strong>${escapeHtml(event.actor_name)}</strong> · ${escapeHtml(event.actor_role)}${event.entity_name ? ` · ${escapeHtml(event.entity_name)}` : ''}</p><div class="audit-details">${detailChips(event.details)}</div></div>
                </article>`;
                }).join('');
                if (reset) list.innerHTML = html; else list.insertAdjacentHTML('beforeend', html);
                offset += events.length;
                count.textContent = `${offset} event${offset === 1 ? '' : 's'} shown`;
            }
            more.hidden = events.length < pageSize;
            window.refreshIcons?.();
        } catch (_) {
            list.innerHTML = '<div class="audit-state error"><i class="fas fa-circle-exclamation"></i><strong>Could not load activity</strong><p>Please refresh and try again.</p></div>';
            more.hidden = true;
        } finally { list.setAttribute('aria-busy', 'false'); }
    }
    search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => load(true), 300); });
    entity.addEventListener('change', () => load(true));
    fromInput.addEventListener('change', () => load(true));
    toInput.addEventListener('change', () => load(true));
    refresh.addEventListener('click', () => load(true));
    more.addEventListener('click', () => load(false));
    document.querySelectorAll('[data-range]').forEach(button => button.addEventListener('click', () => {
        const end = new Date();
        const start = new Date();
        if (button.dataset.range === 'today') start.setHours(0, 0, 0, 0);
        else start.setDate(start.getDate() - Number(button.dataset.range));
        const local = value => new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        fromInput.value = local(start); toInput.value = local(end); load(true);
    }));
    clear.addEventListener('click', () => { fromInput.value = ''; toInput.value = ''; load(true); });
    print.addEventListener('click', () => {
        const params = queryParams(5000, 0);
        params.delete('limit'); params.delete('offset');
        window.open(`/audit/print?${params}`, '_blank', 'noopener');
    });
    load(true);
})();
