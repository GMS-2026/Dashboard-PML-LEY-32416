/* Menú único de la Ley 32416. No contiene cálculos de cartera. */
(() => {
    const sidebar = document.getElementById('nav32416');
    if (!sidebar) return;
    const items = [
        ['inicio.html', 'Inicio', 'M3 11 12 3l9 8M5 10v10h5v-6h4v6h5V10'],
        ['gestion_financiamiento.html', 'Gestión del financiamiento', 'M9 3h6v5H9zM2 16h6v5H2zM16 16h6v5h-6zM12 8v4H5v4m7-4h7v4'],
        ['detalle_financiero.html', 'Detalle financiero', 'M3 6c0-4 14-4 14 0s-14 4-14 0zM3 6v8c0 4 14 4 14 0V6M3 10c0 4 14 4 14 0M15 17c0-4 7-4 7 0s-7 4-7 0zM15 17v3c0 4 7 4 7 0v-3'],
        ['convenios.html', 'Convenios', 'M6 3h9l4 4v14H6zM15 3v5h4M9 12h7m-7 4h7'],
        ['mapa.html', 'Mapa', 'm3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16'],
        ['puentes.html', 'Lista de puentes', 'M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1'],
        ['escenarios.html', 'Escenarios de atención', 'm12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5'],
        ['descargas.html', 'Descargar datos', 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5']
    ];
    const icon = path => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
    const current = sidebar.dataset.page || location.pathname.split('/').pop();
    sidebar.innerHTML = `<div class="nav32416-inner">
      <div class="sidebar__brand"><img id="logo" class="sidebar__logo" src="img/logos/logo-pvdes.png" alt="Provías Descentralizado"><div id="wordmark" class="nav32416-wordmark">PROVÍAS<br>DESCENTRALIZADO</div></div>
      <nav class="menu" aria-label="Navegación principal">${items.map(([page,label,path]) => `<a class="menu__item${page === current ? ' active menu__item--active' : ''}" href="${page}" data-nav-page="${page}" data-preserve-territory title="${label}"${page === current ? ' aria-current="page"' : ''}>${icon(path)}<span>${label}</span></a>`).join('')}</nav>
      <div class="sidebar__footer"><small class="sidebar__footer-label">Unidad responsable</small><b class="sidebar__footer-title">Gerencia de Monitoreo y Seguimiento</b></div>
    </div>`;
    const top = document.querySelector('.page-accent, .esc-top-accent');
    if (top) {
        const back = document.createElement('a');
        back.className = 'nav32416-return';
        back.href = 'https://gms-2026.github.io/Dashboard-PML-Historico/gestion.html';
        back.innerHTML = icon('M19 12H5m6-6-6 6 6 6') + '<span>Volver a Gestión</span>';
        top.append(back);
    }
    const logo = sidebar.querySelector('#logo');
    const fallback = sidebar.querySelector('#wordmark');
    const displayLogo = () => { logo.style.display = 'block'; fallback.style.display = 'none'; };
    const displayFallback = () => { logo.style.display = 'none'; fallback.style.display = 'block'; };
    logo.addEventListener('load', displayLogo);
    logo.addEventListener('error', displayFallback);
    if (logo.complete) (logo.naturalWidth ? displayLogo : displayFallback)();
    // Los módulos existentes actualizan estos enlaces con sus propios filtros.
    // En los que no lo hacen, se conservan los filtros compartidos al navegar.
    sidebar.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
        const url = new URL(a.href, location.href);
        const actual = new URLSearchParams(location.search);
        let saved = {};
        try { saved = JSON.parse(localStorage.getItem('dashboard_filter_state') || '{}'); } catch (_) {}
        if (!url.searchParams.has('territorio')) {
            for (const key of ['territorio','departamento','provincia','distrito','buscar']) {
                const value = actual.get(key) ?? saved[key];
                if (value) url.searchParams.set(key, value);
            }
            a.href = url.href;
        }
    }));
})();
