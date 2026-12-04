/* Inicio: lectura horizontal; indicadores históricos y financieros no se mezclan. */
(() => {
    const G = G32416, { $, esc, n, fmt, mm, money, pct, yes, info, result, status, group, summary, animate, updateBar, kpi, animateAll } = G;
    const C = G.palette;
    // Financial composition: proportional area, not a table or text-based KPI panel.
    function renderCost(s) {
        const parts = [
            {label: 'Monto cubierto', value: s.funded, color: C.green, title: 'Cartera con recursos registrados'},
            {label: 'Déficit', value: s.deficit, color: C.wine, title: 'Cartera que requiere recursos'}
        ];
        const total = parts.reduce((a, x) => a + Math.max(0, x.value), 0);
        const root = $('#cost-chart');
        root.innerHTML = `<div class="cost-total"><small>Costo actualizado</small><b>${mm(s.cost)}</b></div>
          <div class="cost-plot" role="img" aria-label="Composición del costo: ${parts.map(x => esc(x.label) + ' ' + mm(x.value)).join(', ')}">
            ${parts.map((x,i) => { const share = total ? 100 * Math.max(0,x.value) / total : 0; return `<div class="cost-block" style="--share:${share}%;--fill:${x.color}" title="${esc(x.label)}: ${money(x.value)} (${pct(share)})"><span>${share >= 15 ? pct(share) : ''}</span></div>`; }).join('')}
            ${!total ? '<div class="cost-empty">Sin monto registrado</div>' : ''}
          </div>
          <div class="cost-key">${parts.map(x => `<div><span><i style="background:${x.color}"></i>${x.label}</span><b>${mm(x.value)}</b></div>`).join('')}</div>`;
    }
    function renderCanon(rs) {
        const groups = G.canonGroups(rs), total = groups.reduce((a,x) => a + x.value,0);
        const top = groups.filter(x => x.value > 0).slice(0,5);
        const rest = groups.filter(x => x.value > 0).slice(5);
        const root = $('#canon-chart');
        root.innerHTML = `<div class="canon-total"><small>Canon referencial · ${fmt(groups.length)} pliegos</small><b>${mm(total)}</b></div><div class="canon-plot"></div>${rest.length ? `<button type="button" class="canon-remainder"><span>Otros ${fmt(rest.length)} pliegos</span><b>${mm(rest.reduce((a,x)=>a+x.value,0))}</b></button>` : ''}`;
        G.bars($('.canon-plot',root), top.map(x => ({...x,label:x.label.replace(/^MUNICIPALIDAD (DISTRITAL|PROVINCIAL) DE /i,''),color:'#315f78',action:()=>G.portfolio(x.rows,x.label+' · canon referencial')})),mm);
        const other = $('.canon-remainder',root);
        if(other) other.onclick=()=>G.portfolio(G.uniq(rest.flatMap(x=>x.rows)),'Otros pliegos · canon referencial');
    }
    function renderAssociation(rs) {
        const root = $('#association-detail');
        const label = {ALCALDESAS:'Asociación de Alcaldesas', REMURPE:'REMURPE'}[G.state.territorio];
        root.hidden = !label;
        if (!label) { root.replaceChildren(); return; }
        const assignments = new Map();
        for (const a of G.selectedAssignments.filter(a=>a.en_ley_32416)) {
            if (!assignments.has(String(a.cui))) assignments.set(String(a.cui),[]);
            assignments.get(String(a.cui)).push(a);
        }
        const records = [...rs].sort((a,b)=>String(a.pliego||'').localeCompare(String(b.pliego||''),'es') || String(a.cui).localeCompare(String(b.cui))).map(r=>{
            const a = assignments.get(String(r.cui)) || [];
            const norms = [...new Set([r.dispositivo_legal_2026,...a.map(x=>x.dispositivo_legal)].filter(Boolean))];
            return {row:r,CUI:String(r.cui),Pliego:r.pliego||'',Departamento:r.REGION||'', 'Estado situacional':r.estado_situacional||'', 'Norma de financiamiento':norms.join(' / '), 'Nuevo monto aprobado':a.length?G.sum(a,'monto_aprobado'):null, 'Déficit vigente':n(r.deficit)};
        });
        const funded = records.filter(r=>r['Norma de financiamiento']).length;
        root.innerHTML = '<div class="panel-head"><h3>'+esc(label)+' · Relación nominal</h3><span class="association-count">'+fmt(records.length)+' CUI · '+fmt(funded)+' con norma · '+fmt(records.length-funded)+' sin norma registrada</span><button type="button" class="btn association-export">Exportar CSV</button></div>'
        + '<div class="table-wrap"><table class="table"><thead><tr><th>CUI</th><th>Pliego</th><th>Departamento</th><th>Estado situacional</th><th>Norma de financiamiento</th><th>Nuevo monto aprobado</th><th>Déficit vigente</th></tr></thead><tbody>'
        + (records.length?records.map((r,i)=>'<tr><td><button class="link association-cui" type="button" data-row="'+i+'">'+esc(r.CUI)+'</button></td><td>'+esc(r.Pliego)+'</td><td>'+esc(r.Departamento)+'</td><td>'+esc(r['Estado situacional'])+'</td><td>'+esc(r['Norma de financiamiento']||'Sin norma registrada')+'</td><td class="association-amount">'+(r['Nuevo monto aprobado']==null?'—':money(r['Nuevo monto aprobado']))+'</td><td class="association-amount">'+money(r['Déficit vigente'])+'</td></tr>').join(''):'<tr><td colspan="7">Sin inversiones en la selección</td></tr>')+'</tbody></table></div>';
        root.querySelector('.association-export').onclick=()=>G.csv('detalle_'+G.state.territorio.toLowerCase()+'.csv',records.map(({row,...r})=>r));
        root.querySelectorAll('.association-cui').forEach(b=>b.onclick=()=>G.portfolio([records[+b.dataset.row].row], 'CUI '+records[+b.dataset.row].CUI));
    }
    function render(rs) {
        renderAssociation(rs);
        const s = summary(rs), need = rs.filter(G.gap), covered = rs.filter(r => !G.gap(r));
        $('#main-kpis').innerHTML = [kpi('Inversiones IOARR', s.count, '', 'layers', 'wine'), kpi('Puentes físicos', s.bridges, '', 'bridge', 'blue'), kpi('Recursos completos', covered.length, '', 'check', 'green'), kpi('Requieren recursos', need.length, '', 'wallet', 'wine'), kpi('Déficit estimado', s.deficit, '', 'coins', 'wine', mm)].join('');
        animateAll($('#main-kpis'));
        G.ring('#coverage-chart', [{ label: 'Recursos completos', value: covered.length, color: C.green, action: () => G.portfolio(covered, 'Con totalidad de recursos') }, { label: 'Requieren recursos', value: need.length, color: C.wine, action: () => G.portfolio(need, 'Requieren recursos') }], fmt(s.count), 'IOARR');
        renderCost(s);
        const scale = Math.max(1, ...G.gest.filter(g => g.linea_gestion === 'DEMANDA ADICIONAL').map(g => info(g).law));
        $('#routes').innerHTML = ['P1', 'P2', 'P3'].map(id => { const gs = group(id), last = gs.at(-1); return `<div class="route-line"><div class="route-name"><b>${esc(G.labels[id])}</b><span class="dest">${esc(last.ubicacion_actual || '')}</span></div>${G.flow(gs, scale)}</div>`; }).join('');
        G.mountCharts($('#routes'));
        const sc = Math.max(1, ...G.gest.filter(g => g.linea_gestion === 'COMPROMISO DEL SECTOR').map(g => info(g).total));
        $('#sector').innerHTML = ['ALC-01', 'ALC-02', 'REM-01'].map(id => { const gs = group(id), last = gs.at(-1); return `<div class="sector-row"><div class="sector-name"><b>${esc(G.labels[id].replace(' · compromiso ', ' · '))}</b><small>${esc(result(last))}${info(last).external.length ? ` · ${info(last).law} Ley + ${info(last).external.length} ext.` : ""}</small></div>${G.flow(gs, sc, { total: true })}</div>`; }).join('');
        G.mountCharts($('#sector'));
        const assign = G.selectedAssignments.filter(a => a.en_ley_32416), ext = G.selectedAssignments.filter(a => !a.en_ley_32416), initial = rs.filter(r => r.dispositivo_legal_2026), alc = assign.filter(a => G.norm(a.dispositivo_legal).includes('272')), rem = assign.filter(a => G.norm(a.dispositivo_legal).includes('258') || G.norm(a.dispositivo_legal).includes('32744')), other = assign.filter(a => !alc.includes(a) && !rem.includes(a));
        const cnt = a => new Set(a.map(x => x.cui)).size, initIds = new Set(initial.map(r => String(r.cui))), overlap = rs.filter(r => initIds.has(String(r.cui)) && assign.some(a => a.cui === String(r.cui))), union = G.uniq([...initial, ...rs.filter(r => assign.some(a => a.cui === String(r.cui)))]);
        $('#sources').innerHTML = `<div class="funding-summary"><div class="source-counts"><button id="src-initial"><b>${fmt(initial.length)}</b><small>Asignación inicial</small></button><button id="src-union"><b>${fmt(union.length)}</b><small>IOARR únicas con norma</small></button>${overlap.length ? `<button id="src-overlap"><b>${fmt(overlap.length)}</b><small>En ambas</small></button>` : ''}</div></div><div id="source-mix"></div>`;
        $('#src-initial').onclick = () => G.portfolio(initial, 'Asignación inicial identificada');
        $('#src-union').onclick = () => G.portfolio(union, 'IOARR únicas con asignaciones identificadas');
        if ($('#src-overlap'))
            $('#src-overlap').onclick = () => G.portfolio(overlap, 'Asignación inicial y nueva');
        // Financiamiento nuevo: columnas comparables en soles, no otro anillo.
        const sources = [
            {label:'Alcaldesas', items:alc, color:'#0c8a60', action:()=>G.openAssignments([...alc,...ext.filter(a=>G.norm(a.dispositivo_legal).includes('272'))],'Alcaldesas')},
            {label:'REMURPE', items:rem, color:'#147359', action:()=>G.openAssignments(rem,'REMURPE')},
            ...(other.length ? [{label:'Otras',items:other,color:'#4f7d6e',action:()=>G.openAssignments(other,'Otras asignaciones')}] : [])
        ].map(x=>({...x,value:G.sum(x.items,'monto_aprobado')}));
        const approvedTotal = G.sum(assign,'monto_aprobado'), maxApproved = Math.max(1,...sources.map(x=>x.value));
        $('#source-mix').innerHTML = `<div class="approval-total"><b>${mm(approvedTotal)}</b><small>${fmt(cnt(assign))} IOARR de la Ley · nuevas asignaciones</small></div>
          <div class="approval-columns" role="group" aria-label="Monto nuevo aprobado por compromiso del sector">${sources.map((x,i)=>`<button type="button" class="approval-col" data-source="${i}" title="${esc(x.label)}: ${money(x.value)} · ${fmt(cnt(x.items))} IOARR"><span class="approval-track"><i style="--approval-color:${x.color};--approval-height:${100*x.value/maxApproved}%"></i></span><span class="approval-value">${mm(x.value)}</span><span class="approval-label">${esc(x.label)} · ${fmt(cnt(x.items))} IOARR</span></button>`).join('')}</div>`;
        G.$$('[data-source]', $('#source-mix')).forEach(b=>b.onclick=sources[+b.dataset.source].action);
        const active = G.activeModel(G.gest.map(g => info(g))), needed = active.rows.filter(G.gap);
        $('#actions').innerHTML = `<div id="proposal-reconcile"></div><div class="proposal-sub"><button id="proposal-gap"><b>${fmt(needed.length)}</b> con déficit</button><small>${mm(G.sum(active.rows, 'deficit'))} de déficit sin duplicar</small></div><div id="action-bars"></div>`;
        G.reconciliation('#proposal-reconcile', active);
        $('#proposal-gap').onclick = () => G.portfolio(needed, 'Propuestas vigentes con déficit');
        G.dots('#action-bars', ['MTC', 'MEF', 'OPP'].map(loc => { const list = active.byLoc(loc); return { label: loc, value: active.byLocCount(loc), color: loc === 'OPP' ? C.ochre : C.blue, action: () => location.href = 'gestion_financiamiento.html?' + G.query({ ubicacion: loc.toLowerCase() }) }; }), fmt);
        const signed = rs.filter(G.signed), none = rs.filter(r => !G.signed(r));
        G.ring('#a-chart', [{ label: 'Convenio suscrito', value: signed.length, color: '#153f5b', action: () => G.portfolio(signed, 'Convenios suscritos') }, { label: 'Sin Convenio', value: none.length, color: '#c27b16', action: () => G.portfolio(none, 'Sin Convenio') }], pct(s.count ? 100 * signed.length / s.count : 0), 'Suscritos');
        $('#a-chart').title = 'Base nominal: ' + signed.length + ' suscritos; corte general reportado: ' + G.meta.indicadores_reportados?.convenios_suscritos;
        G.radialBudget('#budget-chart', rs, s.pim, true);
        renderCanon(rs);
        const stageGroups = [['EETT', r => G.norm(r.estado_situacional).startsWith('A.')], ['Selección', r => G.norm(r.estado_situacional).startsWith('B.2')], ['Contrato', r => G.norm(r.estado_situacional).startsWith('B.3')], ['Ejecución', r => G.norm(r.estado_situacional).startsWith('B.4')], ['Culminado / cerrado', r => /^B\.[78]/.test(G.norm(r.estado_situacional))]];
        const entries = stageGroups.map(([label, f], i) => { const list = rs.filter(f); return { label, value: list.length, color: ['#315f78', '#c27b16', '#80508e', '#126d9d', '#173a56'][i], action: () => G.portfolio(list, label) }; });
        const otherRows = rs.filter(r => !stageGroups.some(([, f]) => f(r)));
        if (otherRows.length)
            entries.push({ label: 'Otros', value: otherRows.length, color: C.gray, action: () => G.portfolio(otherRows, 'Otros estados') });
        G.waffle('#stage-chart', entries);
        $('#method').onclick = () => G.dialog('Criterios de lectura', 'Información de respaldo', `<div class="detail-fields">${G.field('Convenios nominales', fmt(signed.length))}${G.field('Convenios reportados (corte general)', fmt(G.meta.indicadores_reportados?.convenios_suscritos))}${G.field('Asignación inicial identificada', fmt(initial.length))}${G.field('Asignación inicial reportada (corte general)', fmt(G.meta.indicadores_reportados?.financiamiento_inicial))}</div><p class="dialog-note">El déficit se lee del JSON. El canon es referencial y se cuenta una vez por pliego. Los CUI externos se consultan en el detalle de cada gestión; no se agregan al universo de la Ley. Las propuestas sucesivas no son acumulativas.</p>`);
    }
    G.init(render);
})();
