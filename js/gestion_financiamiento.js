/* Gestión del financiamiento: módulo de propuestas y compromisos. */
(() => {
    const G = G32416, { $, $$, esc, n, fmt, mm, money, yes, tag, info, result, status, detailKpi } = G;
    let tab = 'all', filtered = [];
    const qp = new URLSearchParams(location.search);
    tab = qp.get('ruta') || 'all';
    if (qp.get('ubicacion'))
        $('#g-status').value = qp.get('ubicacion').toLowerCase();
    if (tab === 'mef') {
        tab = 'all';
        $('#g-status').value = 'mef';
    }
    function tabMatch(g) { return tab === 'all' || tab === 'packages' && g.linea_gestion === 'DEMANDA ADICIONAL' || tab === 'sector' && g.linea_gestion === 'COMPROMISO DEL SECTOR' || g.id_grupo === tab || g.id_grupo.startsWith(tab + '-'); }
    function render() {
        const q = G.norm($('#g-search').value), st = $('#g-status').value;
        filtered = G.gest.map(g => info(g)).filter(x => x.total > 0 && tabMatch(x.g) && (st === 'all' || st === 'returned' && ['DEVUELTO', 'REFORMULADO'].includes(x.g.estado_gestion) || st === 'funded' && x.g.estado_gestion === 'FINANCIADO' || yes(x.g.es_vigente) && G.norm(x.g.ubicacion_actual) === st.toUpperCase()) && (!q || G.norm([G.name(x.g), x.g.id_gestion, x.g.documento, x.g.oficio_derivacion, x.g.criterio, x.g.observacion, x.g.dispositivo_resultado, ...x.local.map(r => r.cui), ...x.external.map(r => r.cui)].join(' ')).includes(q)));
        // Every indicator is calculated from the same visible set of gestures, not the territorial affiliation or hidden groups.
        const active = filtered.filter(x => yes(x.g.es_vigente)), byLoc = loc => G.uniq(active.filter(x => x.g.ubicacion_actual === loc).flatMap(x => x.local));
        const mtc = byLoc('MTC'), mef = byLoc('MEF'), opp = byLoc('OPP');
        const funded = filtered.filter(x => x.g.estado_gestion === 'FINANCIADO'), approved = [...new Map(funded.flatMap(x => x.ass).map(a => [a.cui + '|' + G.norm(a.dispositivo_legal) + '|' + (a.id_asignacion || ''), a])).values()], law = approved.filter(a => a.en_ley_32416), fundedCuis = new Set(law.map(a => a.cui));
        const liveModel = G.activeModel(filtered), liveCuis = liveModel.rows;
        $('#management-kpis').innerHTML = [detailKpi('Gestiones registradas', fmt(filtered.length)), detailKpi('IOARR financiadas', fmt(fundedCuis.size), approved.length - law.length ? `${approved.length - law.length} fuera de Ley` : ''), detailKpi('IOARR en propuestas vigentes', fmt(liveCuis.length)), detailKpi('IOARR por entidad · MTC / MEF / OPP', `${liveModel.byLocCount('MTC')} / ${liveModel.byLocCount('MEF')} / ${liveModel.byLocCount('OPP')}`), detailKpi('Monto aprobado · Ley', mm(G.sum(law, 'monto_aprobado')))].join('');
        const rec = $('#mg-reconcile');
        if (rec) {
            rec.hidden = !liveModel.memberships;
            if (!rec.hidden)
                G.reconciliation(rec, liveModel);
        }
        const C = G.palette, counts = [{ label: 'Devueltas / reformuladas', value: filtered.filter(x => ['DEVUELTO', 'REFORMULADO'].includes(x.g.estado_gestion)).length, color: C.wine }, { label: 'Vigentes', value: filtered.filter(x => yes(x.g.es_vigente)).length, color: C.blue }, { label: 'Financiadas', value: filtered.filter(x => x.g.estado_gestion === 'FINANCIADO').length, color: C.green }];
        G.ring('#status-chart', counts, fmt(filtered.length), 'versiones');
        const live = filtered.filter(x => yes(x.g.es_vigente));
        G.bars('#destination-chart', ['MTC', 'MEF', 'OPP'].map(loc => { const list = G.uniq(live.filter(x => x.g.ubicacion_actual === loc).flatMap(x => x.local)); return { label: loc, value: liveModel.byLocCount(loc), sub: list.filter(G.gap).length + ' CUI con déficit', color: loc === 'OPP' ? C.ochre : C.blue, action: () => G.portfolio(list, 'Propuestas vigentes · ' + loc) }; }), fmt);
        const groups = [...new Set(filtered.map(x => x.g.id_grupo))];
        const drawLane = (label, ids, num) => `<div class="mg-lane"><div class="lane-label"><b>${num}</b> ${label}</div>${ids.map(id => { const xs = filtered.filter(x => x.g.id_grupo === id), last = xs.at(-1), gs = xs.map(x => x.g), scale = Math.max(1, ...filtered.filter(x => x.g.linea_gestion === last.g.linea_gestion).map(x => x.total)); return `<article class="card mg-card"><div class="panel-head"><span class="icon">${G.icon(last.g.linea_gestion === 'DEMANDA ADICIONAL' ? 'diagram' : 'building')}</span><h3>${esc(G.labels[id])}</h3><span class="push">${tag(result(last.g), status(last.g))}</span></div><div class="chart-content">${G.columns(gs.map(g => { const x = info(g); return { id: g.id_gestion, value: x.total, label: G.phase(g), sub: [g.fecha_documento ? G.date(g.fecha_documento) : '', x.approved ? mm(x.approved) : x.historical != null ? mm(x.historical) : ''].filter(Boolean).join(' · '), color: status(g) === 'funded' ? C.green : yes(g.es_vigente) ? (g.ubicacion_actual === 'OPP' ? C.ochre : C.blue) : C.wine, title: [g.documento, g.criterio, x.law + ' Ley 32416', x.external.length + ' externos'].join(' · ') }; }), scale)}</div></article>`; }).join('') || '<div class="card viz-empty">Sin coincidencias</div>'}</div>`;
        const demand = groups.filter(x => x.startsWith('P')), sector = groups.filter(x => !x.startsWith('P'));
        $('#management-visual').innerHTML = (demand.length ? drawLane('DEMANDA ADICIONAL', demand, '01') : '') + (sector.length ? drawLane('COMPROMISOS DEL SECTOR', sector, '02') : '') || '<div class="card viz-empty">Sin coincidencias</div>';
        $('#management-visual').classList.toggle('single-lane', !demand.length || !sector.length);
        $('.mg-workspace').classList.toggle('single-group', groups.length === 1);
        G.mountCharts($('#management-visual'));
        const fundedOnly = live.length === 0 && approved.length > 0;
        $('#destination-chart').closest('article').querySelector('h3').textContent = fundedOnly ? 'IOARR por dispositivo' : 'Destino de propuestas vigentes';
        $('#amount-chart').closest('article').querySelector('h3').textContent = fundedOnly ? 'Monto aprobado por dispositivo' : 'Déficit por propuesta · no acumulable';
        if (fundedOnly) {
            const norms = [...new Set(approved.map(a => G.norm(a.dispositivo_legal)))];
            G.bars('#destination-chart', norms.map(k => { const list = approved.filter(a => G.norm(a.dispositivo_legal) === k); return { label: k, value: new Set(list.map(a => a.cui)).size, color: C.green, action: () => G.openAssignments(list, k) }; }), fmt);
            G.bars('#amount-chart', norms.map(k => { const list = approved.filter(a => G.norm(a.dispositivo_legal) === k); return { label: k, value: G.sum(list, 'monto_aprobado'), color: C.green, action: () => G.openAssignments(list, k) }; }), mm);
        }
        else {
            G.bars('#amount-chart', live.map(x => ({ label: G.labels[x.g.id_grupo], value: x.currentGap, color: C.wine, action: () => G.openGesture(x.g.id_gestion) })), mm);
        }
        $('#g-rows').innerHTML = filtered.map(x => { const g = x.g; return `<tr><td><b>${esc(G.name(g))}</b><small>${esc(G.phase(g))} · ${esc(g.linea_gestion)}</small></td><td><b class="count">${fmt(x.law)}</b><small>IOARR Ley · ${fmt(x.total)} total${x.external.length ? ` · ${x.external.length} externa(s)` : ''}</small></td><td>${esc(G.date(g.fecha_documento))}</td><td>${esc(g.documento || '')}${g.oficio_derivacion ? `<small>${esc(g.oficio_derivacion)}</small>` : ''}</td><td>${x.approved || x.historical != null ? `<b>${money(x.approved || x.historical)}</b><small>${x.approved ? 'Aprobado' : 'Monto de referencia'}</small>` : ''}</td><td>${tag(result(g), status(g))}<small>${esc(g.criterio || '')}</small></td><td><button class="link" data-gesture="${esc(g.id_gestion)}">Ver detalle ›</button></td></tr>`; }).join('') || '<tr><td colspan="7" class="empty-state">No se encontraron gestiones con los filtros seleccionados.</td></tr>';
        $('#g-count').textContent = `${filtered.length} gestiones`;
        $$('[data-gfilter]').forEach(b => b.classList.toggle('active', b.dataset.gfilter === tab));
    }
    $$('[data-gfilter]').forEach(b => b.onclick = () => { tab = b.dataset.gfilter; render(); });
    $('#g-search').oninput = render;
    $('#g-status').onchange = render;
    $('[data-action="clear-g"]').onclick = () => { tab = 'all'; $('#g-search').value = ''; $('#g-status').value = 'all'; render(); };
    $('[data-action="export-gestures"]').onclick = () => G.csv('historial_gestiones_32416.csv', filtered.map(x => ({ ID: x.g.id_gestion, Linea: x.g.linea_gestion, Grupo: x.g.id_grupo, Version: x.g.version_gestion, Fecha: x.g.fecha_documento, Documento: x.g.documento, Oficio: x.g.oficio_derivacion, IOARR_Ley: x.law, Total: x.total, Externas: x.external.length, Monto_historico: x.historical, Tipo_monto: x.historicType, Monto_aprobado: x.approved, Deficit_vigente_Ley: x.currentGap, Estado: x.g.estado_gestion, Ubicacion: x.g.ubicacion_actual, Criterio: x.g.criterio, Observacion: x.g.observacion })));
    let prevTerr = null;
    G.init(() => { if (prevTerr !== G.state.territorio) {
        if (G.sectorScope())
            tab = G.sectorScope();
        else if (prevTerr && ['ALCALDESAS', 'REMURPE'].includes(prevTerr))
            tab = 'all';
        prevTerr = G.state.territorio;
    } render(); const id = qp.get('gestion'); if (id) {
        G.openGesture(id);
        qp.delete('gestion');
    } });
})();
