/* Detalle financiero: usa solo déficit y presupuesto registrados, sin reglas adicionales. */
(() => {
    const G = G32416, { $, esc, n, fmt, mm, money, pct, sum, summary, detailKpi, yes } = G;
    let list = [], page = 1;
    const size = 15;
    function render() {
        let rs = G.selected, resource = $('#resource-filter').value, id = $('#finance-group').value;
        const g = G.gest.find(g => g.id_gestion === id);
        list = rs.filter(r => (resource === 'all' || (resource === 'gap' ? G.gap(r) : !G.gap(r))) && (!g || yes(r[g.campo_participacion]))).sort((a, b) => $('#sort-fin').value === 'cui' ? String(a.cui).localeCompare(String(b.cui)) : n(b.deficit) - n(a.deficit));
        const s = summary(list), total = Math.max(1, Math.ceil(list.length / size));
        page = Math.min(page, total);
        $('#finance-kpis').innerHTML = [detailKpi('IOARR seleccionadas', fmt(s.count), ''), detailKpi('Requieren recursos', fmt(s.need), ''), detailKpi('Costo actualizado', mm(s.cost), ''), detailKpi('Déficit estimado', mm(s.deficit), 'Incluye PIA 2027')].join('');
        G.radialBudget('#budget-bars', list, s.pim, false);
        const C = G.palette;
        const covered = list.filter(r => !G.gap(r)), need = list.filter(G.gap);
        G.ring('#fin-coverage', [{ label: 'Sin déficit', value: covered.length, color: C.green, action: () => G.portfolio(covered, 'IOARR sin déficit') }, { label: 'Con déficit', value: need.length, color: C.wine, action: () => G.portfolio(need, 'IOARR con déficit') }], fmt(list.length), 'IOARR');
        G.treemap('#fin-cost-chart', [{ label: 'Monto cubierto', value: s.funded, color: C.green, action: () => G.portfolio(list, 'Composición del costo · cartera') }, { label: 'Déficit', value: s.deficit, color: C.wine, action: () => G.portfolio(need, 'Cartera con déficit') }], mm);
        G.canonTree('#fin-canon', list, 7);
        const dim = G.state.distrito ? 'pliego' : G.state.provincia ? 'distrito' : G.state.departamento ? 'provincia' : 'REGION';
        const rank = (key, limit) => { const buckets = new Map(); for (const r of need) {
            const k = r[key] || 'Sin información';
            if (!buckets.has(k))
                buckets.set(k, []);
            buckets.get(k).push(r);
        } const all = [...buckets].map(([label, rows]) => ({ label, value: sum(rows, 'deficit'), rows })).sort((a, b) => b.value - a.value); const top = all.slice(0, limit), rest = all.slice(limit); if (rest.length)
            top.push({ label: 'Otros territorios', value: rest.reduce((a, x) => a + x.value, 0), rows: rest.flatMap(x => x.rows), color: '#a9b5c1' }); return top.map(x => ({ ...x, sub: x.rows.length + ' IOARR', action: () => G.portfolio(x.rows, x.label + ' · déficit vigente') })); };
        G.treemap('#regional-chart', rank(dim, 6), mm);
        G.dots('#stage-chart', rank('estado_situacional', 99).map(x => ({ ...x, label: x.label.replace(/^[AB]\.\d+\s*/, ''), color: C.wine })), mm);
        $('#rank-reset').onclick = () => { $('#resource-filter').value = 'all'; $('#finance-group').value = 'all'; page = 1; render(); };
        $('#finance-rows').innerHTML = list.slice((page - 1) * size, page * size).map(r => `<tr><td><a class="link" href="puentes.html?${G.query({ buscar: r.cui, cui: r.cui })}">${esc(r.cui)}</a></td><td><b>${esc(r.pliego)}</b><small>${esc(r.REGION)} · ${esc(r.provincia)} · ${esc(r.distrito)}</small></td>${['costo_actualizado', 'devengado_acumulado', 'pim', 'deficit', 'PIA 2027'].map(k => `<td class="right ${k === 'deficit' && G.gap(r) ? 'gap-value' : ''}">${money(r[k])}</td>`).join('')}<td>${n(r.monto_nuevo_aprobado) > 0 ? money(r.monto_nuevo_aprobado) : '—'}<small>${esc(r.dispositivo_nuevo_aprobado || '')}</small></td></tr>`).join('') || '<tr><td colspan="8" class="empty-state">Sin coincidencias</td></tr>';
        $('#finance-footer').innerHTML = `<span>${list.length ? (page - 1) * size + 1 : 0}–${Math.min(page * size, list.length)} de ${list.length} CUI</span><div><button class="btn" id="prev" ${page === 1 ? 'disabled' : ''}>‹ Anterior</button> <span>${page} / ${total}</span> <button class="btn" id="next" ${page === total ? 'disabled' : ''}>Siguiente ›</button></div>`;
        $('#prev').onclick = () => { page--; render(); };
        $('#next').onclick = () => { page++; render(); };
    }
    ['resource-filter', 'finance-group', 'sort-fin'].forEach(k => $('#' + k).onchange = () => { page = 1; render(); });
    $('[data-action="export-portfolio"]').onclick = () => G.csv('detalle_financiero_32416.csv', list.map(r => ({ CUI: r.cui, Pliego: r.pliego, Departamento: r.REGION, Provincia: r.provincia, Distrito: r.distrito, Costo: r.costo_actualizado, Devengado_acumulado: r.devengado_acumulado, PIM: r.pim, PIA_2027: r['PIA 2027'], Deficit: r.deficit, Monto_nuevo_aprobado: r.monto_nuevo_aprobado, Norma: r.dispositivo_nuevo_aprobado })));
    let loaded = false;
    G.init(() => { if (!loaded) {
        $('#finance-group').innerHTML = '<option value="all">Todas</option>' + G.gest.map(g => `<option value="${esc(g.id_gestion)}">${esc(G.name(g))} · ${G.phase(g)}</option>`).join('');
        loaded = true;
    } page = 1; render(); });
})();
