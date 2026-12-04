/* Datos y componentes compartidos exclusivamente por Inicio, Gestión y Detalle financiero. */
window.G32416 = (() => {
    const $ = (s, root = document) => root.querySelector(s), $$ = (s, root = document) => [...root.querySelectorAll(s)];
    const norm = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const n = v => Number.isFinite(Number(v)) ? Number(v) : 0, fmt = v => n(v).toLocaleString('es-PE', { maximumFractionDigits: 0 }), money = v => v == null ? '—' : 'S/ ' + n(v).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), mm = v => 'S/ ' + (n(v) / 1e6).toLocaleString('es-PE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' M', pct = v => n(v).toLocaleString('es-PE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
    const date = v => v ? String(v).slice(0, 10).split('-').reverse().join('/') : '—', sum = (rs, k) => rs.reduce((a, r) => a + n(r[k]), 0), yes = v => ['1', 'SI', 'TRUE'].includes(norm(v)), gap = r => n(r.deficit) > 0, signed = r => norm(r.estado_convenio) === 'CONVENIO SUSCRITO';
    const icon = id => `<svg aria-hidden="true"><use href="#${id}"></use></svg>`, uniq = rs => [...new Map(rs.map(r => [String(r.cui), r])).values()], distinct = (rs, k) => new Set(rs.map(r => r[k]).filter(Boolean)).size;
    const labels = { P1: 'Paquete 1', P2: 'Paquete 2', P3: 'Paquete 3', 'ALC-01': 'Alcaldesas · compromiso 1', 'ALC-02': 'Alcaldesas · compromiso 2', 'REM-01': 'REMURPE' };
    const territories = { GENERAL: ['Cartera general', []], VRAEM: ['VRAEM', ['es_vraem']], NORVRAEM: ['NORVRAEM', ['es_norvraem']], AMUVRAEM: ['AMUVRAE', ['es_amuvraem']], ALCALDESAS: ['Asociación de Alcaldesas', ['ES ASOCIACION DE ALCALDESAS']], AMUDIP: ['AMUDIP', ['ES AMUDIP']], REMURPE: ['REMURPE', ['ES REMURPE']] };
    let rows = [], meta = {}, gest = [], externals = [], extDetail = [], allAssignments = [], baseMeta = {}, state = {}, selected = [], callback = () => { };
    const getJSON = async (path) => { const r = await fetch(path, { cache: 'no-store' }); if (!r.ok)
        throw Error(`${path}: HTTP ${r.status}`); return r.json(); };
    // 01 · Carga y validación de los tres JSON; asignaciones por CUI/norma.
    async function init(render) {
        try {
            [rows, meta, baseMeta] = await Promise.all([getJSON('data/puentes.json'), getJSON('data/gestiones_metadatos_32416_simplificado.json'), getJSON('data/metadata.json')]);
            if (!Array.isArray(rows) || !rows.length || !Array.isArray(meta.gestiones))
                throw Error('Formato de datos incorrecto');
            if (new Set(rows.map(r => String(r.cui))).size !== rows.length)
                throw Error('CUI duplicados en puentes.json');
            gest = meta.gestiones;
            externals = meta.fuera_de_ley || [];
            extDetail = meta.detalle_externo || [];
            const missing = gest.filter(g => !rows.some(r => Object.hasOwn(r, g.campo_participacion)));
            if (missing.length)
                throw Error('Faltan columnas: ' + missing.map(g => g.campo_participacion).join(', '));
            // Extensible a varias asignaciones por CUI: si se incorpora meta.asignaciones, esta es la fuente canónica por CUI y norma; las columnas actuales son el respaldo para normas no registradas allí.
            const normKey = a => norm(a.dispositivo_legal).replace(/[^A-Z0-9]/g, '');
            const keys = new Set();
            const candidates = [...(meta.asignaciones || []), ...(meta.asignaciones_externas || []), ...rows.filter(r => r.dispositivo_nuevo_aprobado && n(r.monto_nuevo_aprobado) > 0).map(r => ({ cui: r.cui, dispositivo_legal: r.dispositivo_nuevo_aprobado, monto_aprobado: r.monto_nuevo_aprobado, en_ley_32416: 1 }))];
            allAssignments = candidates.filter(a => { const key = String(a.cui) + '|' + normKey(a) + '|' + String(a.id_asignacion || ''); const basic = String(a.cui) + '|' + normKey(a); if (keys.has(key) || (!a.id_asignacion && keys.has(basic)))
                return false; keys.add(key); keys.add(basic); return true; }).map(a => ({ ...a, cui: String(a.cui), en_ley_32416: rows.some(r => String(r.cui) === String(a.cui)) ? 1 : 0 }));
            const logo = $('#logo');
            if (logo) {
                const show = () => { logo.style.display = 'block'; $('#wordmark').style.display = 'none'; };
                if (logo.complete && logo.naturalWidth)
                    show();
                else
                    logo.addEventListener('load', show, { once: true });
            }
            callback = render;
            setupFilters();
            $('#cut-date').textContent = date(baseMeta.fecha_generacion || meta.corte);
            $('#scope-cut').textContent = 'Base ' + date(baseMeta.fecha_generacion) + ' · gestiones ' + date(meta.corte);
            apply();
        }
        catch (e) {
            console.error(e);
            $('#load-error').classList.remove('hidden');
            $('#load-error').textContent = 'No se pudo cargar el tablero: ' + e.message + '. Verifique los archivos de data y abra el proyecto desde un servidor local o GitHub Pages.';
        }
    }
    // 02 · Filtros territoriales y de búsqueda.
    function setupFilters() {
        const q = new URLSearchParams(location.search);
        let stored = {};
        try {
            stored = JSON.parse(localStorage.getItem('dashboard_filter_state') || '{}');
        }
        catch { }
        const t = q.get('territorio') || stored.territorio || 'GENERAL';
        const same = t === stored.territorio;
        state = { territorio: territories[t] ? t : 'GENERAL', departamento: q.get('departamento') ?? (same ? stored.departamento || '' : ''), provincia: q.get('provincia') ?? (same ? stored.provincia || '' : ''), distrito: q.get('distrito') ?? (same ? stored.distrito || '' : ''), buscar: q.get('buscar') ?? (same ? stored.buscar || '' : '') };
        $('#territorio').innerHTML = Object.entries(territories).map(([v, [label]]) => `<option value="${v}">${esc(label)}</option>`).join('');
        $('#territorio').value = state.territorio;
        $('#buscar').value = state.buscar;
        const search = $('#buscar');
        const datalist = document.createElement('datalist');
        datalist.id = 'g32416-cui-suggestions';
        search.setAttribute('list', datalist.id);
        search.setAttribute('autocomplete', 'off');
        search.after(datalist);
        for (const k of ['territorio', 'departamento', 'provincia', 'distrito'])
            $('#' + k).addEventListener('change', e => { state[k] = e.target.value; const ks = ['territorio', 'departamento', 'provincia', 'distrito']; for (const next of ks.slice(ks.indexOf(k) + 1))
                state[next] = ''; apply(); });
        $('#buscar').addEventListener('input', e => { state.buscar = e.target.value; apply(); });
        $('#reset-filters').onclick = () => { state = { territorio: 'GENERAL', departamento: '', provincia: '', distrito: '', buscar: '' }; $('#territorio').value = 'GENERAL'; $('#buscar').value = ''; apply(); };
    }
    const management = () => document.body.classList.contains('management-page');
    const sectorScope = () => management() && ({ REMURPE: 'REM', ALCALDESAS: 'ALC' })[state.territorio] || '';
    const groupInScope = g => !sectorScope() || g.id_grupo.startsWith(sectorScope() + '-');
    const inTerr = (r, t) => { const prefix = management() && ({ REMURPE: 'REM', ALCALDESAS: 'ALC' })[t]; return prefix ? gest.some(g => g.id_grupo.startsWith(prefix + '-') && yes(r[g.campo_participacion])) : t === 'GENERAL' || territories[t]?.[1].some(k => yes(r[k])); };
    const match = (r, s) => inTerr(r, s.territorio) && (!s.departamento || norm(r.REGION ?? r.region) === norm(s.departamento)) && (!s.provincia || norm(r.provincia) === norm(s.provincia)) && (!s.distrito || norm(r.distrito) === norm(s.distrito)) && (!s.buscar || norm([r.cui, r.pliego, r.distrito, r.provincia, r['DENOMINACION DE LA INVERSION'], r.denominacion].join(' ')).includes(norm(s.buscar)));
    function optionList(id, rs, k) { const el = $('#' + id), vals = [...new Set(rs.map(r => r[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')); el.innerHTML = '<option value="">Todos</option>' + vals.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join(''); const found = vals.find(v => norm(v) === norm(state[id])); state[id] = found || ''; el.value = state[id]; }
    function query(extra = {}) { const p = new URLSearchParams(); Object.entries({ ...state, ...extra }).forEach(([k, v]) => { if (v !== '' && v != null)
        p.set(k, v); }); return p.toString(); }
    function apply() { const rr = rows.filter(r => inTerr(r, state.territorio)); optionList('departamento', rr, 'REGION'); optionList('provincia', rr.filter(r => !state.departamento || r.REGION === state.departamento), 'provincia'); optionList('distrito', rr.filter(r => (!state.departamento || r.REGION === state.departamento) && (!state.provincia || r.provincia === state.provincia)), 'distrito'); selected = rr.filter(r => match(r, state));
        const suggestions = $('#g32416-cui-suggestions');
        if (suggestions) {
            const key = JSON.stringify([state.territorio,state.departamento,state.provincia,state.distrito]);
            if (suggestions.dataset.scope !== key) {
                const eligible = rr.filter(r => match(r, {...state,buscar:''}));
                suggestions.innerHTML = eligible.map(r => '<option value="' + esc(r.cui) + '" label="' + esc(r.pliego) + '"></option>').join('');
                suggestions.dataset.scope = key;
            }
        }
        try {
        localStorage.setItem('dashboard_filter_state', JSON.stringify(state));
        localStorage.setItem('territorio_dashboard', state.territorio);
        const old = new URLSearchParams(location.search);
        const extra = {};
        for (const k of ['ruta', 'gestion', 'ubicacion'])
            if (old.has(k))
                extra[k] = old.get(k);
        history.replaceState({}, '', location.pathname + '?' + query(extra));
    }
    catch { } $$('[data-nav-page]').forEach(a => { const extra = a.dataset.navExtra ? { ruta: a.dataset.navExtra } : {}; a.href = a.dataset.navPage + '?' + query(extra); }); $('#scope-title').textContent = territories[state.territorio][0] + (sectorScope() ? ' · Compromisos del sector' : '') + (state.departamento ? ' · ' + state.departamento : '') + (state.provincia ? ' · ' + state.provincia : '') + (state.distrito ? ' · ' + state.distrito : ''); if ($('#geo'))
        $('#geo').textContent = ` · ${distinct(selected, 'REGION')} departamentos · ${fmt(sum(selected, 'n_puentes'))} puentes`; callback(selected); }
    const national = () => state.territorio === 'GENERAL' && !state.departamento && !state.provincia && !state.distrito && !state.buscar;
    function externalRows(g) { return extDetail.filter(d => d.id_gestion === g.id_gestion).map(d => ({ ...externals.find(e => String(e.cui) === String(d.cui)), ...d, external: true })).filter(r => !rows.some(a => String(a.cui) === String(r.cui))).filter(r => { if (sectorScope()) {
        if (!groupInScope(g))
            return false;
        return match(r, { ...state, territorio: 'GENERAL' });
    } if (state.territorio !== 'GENERAL')
        return false; return match(r, state); }); }
    // 03 · Participación en la gestión y sus importes históricos.
    function info(g, rs = selected) { if (!groupInScope(g))
        rs = []; const local = rs.filter(r => yes(r[g.campo_participacion])); const external = externalRows(g); const historic = g.montos_historicos_por_cui || {}; const historicLocal = local.filter(r => historic[String(r.cui)] != null); const historicalValues = [...historicLocal.map(r => historic[String(r.cui)]), ...external.map(r => r.monto_solicitado ?? r.monto_referencial_deficit).filter(x => x != null)]; const ass = allAssignments.filter(a => [...local, ...external].some(r => String(r.cui) === a.cui) && (a.id_gestion_origen === g.id_gestion || (!a.id_gestion_origen && g.estado_gestion === 'FINANCIADO' && norm(g.dispositivo_resultado).replace(/[^A-Z0-9]/g, '').includes(norm(a.dispositivo_legal).replace(/[^A-Z0-9]/g, ''))))); const historical = historicalValues.length ? historicalValues.reduce((a, v) => a + n(v), 0) : null; return { g, local, external, total: local.length + external.length, law: local.length, historical, historicType: g.monto_solicitado_documentado != null ? 'Monto solicitado' : 'Brecha al momento de la gestión', currentGap: sum(local, 'deficit'), gapCount: local.filter(gap).length, ass, approved: sum(ass, 'monto_aprobado') }; }
    function result(g) { if (g.estado_gestion === 'FINANCIADO')
        return 'Financiado'; if (yes(g.es_vigente))
        return 'En ' + (g.ubicacion_actual || 'trámite'); return g.estado_gestion === 'REFORMULADO' ? 'Reformulado' : 'Devuelto'; }
    const status = g => g.estado_gestion === 'FINANCIADO' ? 'funded' : yes(g.es_vigente) ? (g.ubicacion_actual === 'OPP' ? 'sent' : 'mtc') : 'returned';
    const tag = (text, type) => `<span class="tag ${esc(type)}"><i></i>${esc(text)}</span>`;
    const name = g => labels[g.id_grupo] || g.id_grupo;
    const group = id => gest.filter(g => g.id_grupo === id).sort((a, b) => n(a.version_gestion) - n(b.version_gestion));
    function phase(g) { if (g.version_gestion === 1)
        return g.estado_gestion === 'FINANCIADO' ? 'Solicitud' : 'Inicial'; return g.id_grupo === 'ALC-02' ? 'Corregida' : g.version_gestion === 2 ? '2.ª propuesta' : '3.ª propuesta'; }
    // 04 · Canon: agrupación por pliego, sin duplicar sus IOARR.
    function canonGroups(rs) { const map = new Map(); for (const r of rs) {
        const k = String(r['UBIGEO UE'] || norm(r.pliego) || r.cui);
        if (!map.has(k))
            map.set(k, { label: r.pliego || 'Sin pliego', value: 0, rows: [], values: new Set() });
        const b = map.get(k);
        b.value = Math.max(b.value, n(r.CANON));
        if (n(r.CANON) > 0)
            b.values.add(n(r.CANON));
        b.rows.push(r);
    } return [...map.values()].sort((a, b) => b.value - a.value); }
    function canonChart(target, rs, limit = 4) { const groups = canonGroups(rs), total = groups.reduce((s, x) => s + x.value, 0); const root = typeof target === 'string' ? $(target) : target; root.innerHTML = `<div class="mini-total"><strong>${mm(total)}</strong><small>${fmt(groups.length)} pliegos · canon referencial</small></div><div class="canon-bars"></div>`; bars($('.canon-bars', root), groups.filter(x => x.value > 0).slice(0, limit).map(x => ({ ...x, label: x.label.replace(/^MUNICIPALIDAD (DISTRITAL|PROVINCIAL) DE /i, ''), color: palette.blue, action: () => portfolio(x.rows, x.label + ' · canon referencial') })), mm); }
    function flow(gs, scale, { total = false, amount = false } = {}) { return `<div class="bi-flow">${gs.map((g, i) => { const x = info(g), v = total ? x.total : x.law; const c = status(g) === 'funded' ? palette.green : yes(g.es_vigente) ? (g.ubicacion_actual === 'OPP' ? palette.ochre : palette.blue) : palette.wine; return `<button class="flow-node" data-gesture="${esc(g.id_gestion)}" title="${esc([phase(g), date(g.fecha_documento), g.documento, g.criterio, x.external.length ? x.external.length + ' fuera de Ley' : ''].filter(Boolean).join(' · '))}" style="--step-color:${c}"><span class="flow-top"><b data-animate="${v}">${fmt(v)}</b><small>${esc(phase(g))}</small></span><span class="flow-track"><i data-bar-width="${100 * v / Math.max(1, scale)}" style="background:${c}"></i></span><span class="flow-caption">${esc(amount ? mm(x.approved || x.historical || 0) : result(g))}</span>${amount ? `<span class="flow-date">${esc(date(g.fecha_documento))}</span>` : ''}</button>${i < gs.length - 1 ? '<span class="flow-arrow" aria-hidden="true">›</span>' : ''}`; }).join('')}</div>`; }
    // 05 · Indicadores financieros: el déficit se lee del JSON, no se recalcula.
    function summary(rs) { const deficit = sum(rs, 'deficit'), cost = sum(rs, 'costo_actualizado'); return { count: rs.length, bridges: sum(rs, 'n_puentes'), cost, deficit, funded: Math.max(0, cost - deficit), need: rs.filter(gap).length, signed: rs.filter(signed).length, pim: sum(rs, 'pim') }; }
    // 06 · Animación de cifras y barras.
    function animate(el, to, formatter = fmt) { if (!el)
        return; const from = Number(el.dataset.num) || 0; el.dataset.num = String(to); const ticket = (Number(el.dataset.ticket) || 0) + 1; el.dataset.ticket = ticket; const start = performance.now(); if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.textContent = formatter(to);
        return;
    } function tick(t) { if (+el.dataset.ticket !== ticket)
        return; const p = Math.min(1, (t - start) / 540); el.textContent = formatter(from + (to - from) * (1 - Math.pow(1 - p, 3))); if (p < 1)
        requestAnimationFrame(tick); } requestAnimationFrame(tick); }
    function updateBar(el, value) { if (!el)
        return; requestAnimationFrame(() => { el.style.width = Math.max(0, Math.min(100, value)) + '%'; }); }
    function kpi(label, value, sub, ic, color, formatter = fmt) { return `<article class="kpi ${color}"><span class="ki">${icon(ic)}</span><div><small>${esc(label)}</small><strong ${formatter === mm ? 'class="money"' : ''} data-animate="${value}" data-format="${formatter === mm ? 'mm' : 'num'}">${formatter(value)}</strong><em>${esc(sub)}</em></div></article>`; }
    function detailKpi(label, value, sub = '') { return `<article class="card detail-kpi"><small>${esc(label)}</small><b>${esc(value)}</b><p>${esc(sub)}</p></article>`; }
    function animateAll(root = document) { $$('[data-animate]', root).forEach(e => animate(e, n(e.dataset.animate), e.dataset.format === 'mm' ? mm : fmt)); }
    function csv(filename, records) { if (!records.length) {
        toast('No hay registros para exportar');
        return;
    } const keys = [...new Set(records.flatMap(Object.keys))], q = v => '"' + String(v ?? '').replaceAll('"', '""') + '"'; const text = '\ufeff' + [keys.map(q).join(';'), ...records.map(r => keys.map(k => q(r[k])).join(';'))].join('\r\n'); const u = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })); const a = document.createElement('a'); a.href = u; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); }
    let timer;
    function toast(t) { $('#toast').textContent = t; $('#toast').classList.remove('hidden'); clearTimeout(timer); timer = setTimeout(() => $('#toast').classList.add('hidden'), 2400); }
    function field(k, v) { return `<div class="detail-field"><small>${esc(k)}</small><b>${esc(v ?? '—')}</b></div>`; }
    function dialog(title, sub, html) { $('#d-title').textContent = title; $('#d-sub').textContent = sub; $('#d-body').innerHTML = html; if (!$('#dialog').open)
        $('#dialog').showModal(); $('#d-body').scrollTop = 0; }
    const present = v => v !== null && v !== undefined && String(v).trim() !== '' && !['—', '-', 'N/D', 'NO INFORMADO'].includes(norm(v));
    let modalRows = [];
    function tableModalRows(rs, title) { modalRows = rs; const cols = [['Monto de referencia', 'Monto histórico'], ['Déficit actual', 'Déficit vigente'], ['Monto aprobado', 'Monto aprobado']].filter(([, k]) => rs.some(r => present(r[k]))); const hasProposals = rs.some(r => present(r.Propuestas)); $('#modal-head').innerHTML = '<th>CUI</th><th>Pliego / ubicación</th>' + (hasProposals ? '<th>Propuestas</th>' : '') + cols.map(([label]) => `<th>${esc(label)}</th>`).join(''); const render = () => { const q = norm($('#modal-search').value); const list = modalRows.filter(r => !q || norm(Object.values(r).join(' ')).includes(q)); $('#modal-count').textContent = `${list.length} registros`; $('#modal-rows').innerHTML = list.map(r => `<tr><td><b>${esc(r.CUI)}</b>${r.Alcance === 'Fuera de Ley' ? '<small class="external-mark">Fuera de Ley 32416</small>' : ''}</td><td>${esc(r.Pliego || '')}<small>${esc(r.Departamento || '')}</small></td>${hasProposals ? `<td>${esc(r.Propuestas || '')}</td>` : ''}${cols.map(([, k]) => `<td>${present(r[k]) ? money(r[k]) : ''}${k === 'Monto aprobado' && present(r.Norma) ? `<small>${esc(r.Norma)}</small>` : ''}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${2 + cols.length + (hasProposals ? 1 : 0)}">Sin coincidencias</td></tr>`; $('#modal-export').onclick = () => csv(title + '.csv', list); }; $('#modal-search').oninput = render; render(); }
    const modalTable = () => `<div class="modal-list"><div class="panel-head"><h3>Relación nominal</h3></div><div class="filterbar"><div class="field"><label for="modal-search">CUI / pliego</label><input id="modal-search" type="search" placeholder="Buscar"></div><button class="btn" id="modal-export">${icon('download')} Exportar selección</button></div><div class="table-wrap" style="max-height:340px"><table class="table"><thead><tr id="modal-head"></tr></thead><tbody id="modal-rows"></tbody></table></div><div class="table-footer" id="modal-count"></div></div>`;
    // 07 · Detalle de cada gestión y relación nominal.
    function openGesture(id) {
        const g = gest.find(x => x.id_gestion === id);
        if (!g)
            return;
        const x = info(g), hist = g.montos_historicos_por_cui || {}, funded = g.estado_gestion === 'FINANCIADO', seq = group(g.id_grupo).filter(t => info(t).total > 0);
        const rel = [...x.local, ...x.external].map(r => { const a = x.ass.filter(a => a.cui === String(r.cui)); return { CUI: r.cui, Alcance: r.external ? 'Fuera de Ley' : 'Ley 32416', Pliego: r.pliego, Departamento: r.REGION ?? r.region, 'Monto histórico': funded ? null : r.external ? (r.monto_solicitado ?? r.monto_referencial_deficit ?? null) : hist[r.cui] ?? null, 'Déficit vigente': r.external || funded ? null : n(r.deficit), 'Monto aprobado': a.length ? sum(a, 'monto_aprobado') : null, Norma: a.map(z => z.dispositivo_legal).join(' / ') }; });
        const docs = [['Fecha', g.fecha_documento ? date(g.fecha_documento) : null], ['Documento', g.documento], ['Oficio', g.oficio_derivacion]].filter(([, v]) => present(v));
        const color = funded ? palette.green : yes(g.es_vigente) ? palette.blue : palette.wine;
        const norms = [...new Set(x.ass.map(a => a.dispositivo_legal))];
        const normLines = norms.map(k => { const a = x.ass.filter(z => z.dispositivo_legal === k); const pub = meta.fechas_publicacion_por_dispositivo?.[norm(k)]; return `<div class="gesture-norm"><i></i><div><b>${esc(k)}</b><small>${fmt(new Set(a.map(z => z.cui)).size)} inversiones${pub ? ' · ' + date(pub) : ''}</small></div><strong>${mm(sum(a, 'monto_aprobado'))}</strong></div>`; }).join('');
        const heroAmount = funded && x.ass.length ? money(x.approved) : !funded && x.historical != null ? money(x.historical) : null;
        const heroLabel = funded ? 'Monto aprobado' : x.historicType;
        const stats = [['IOARR de la Ley', fmt(x.law)], ...(x.external.length ? [['Fuera de la Ley', fmt(x.external.length)]] : []), ...(!funded && x.local.length ? [['Déficit actual · Ley', mm(x.currentGap)]] : [])];
        dialog(name(g), `${phase(g)} · ${result(g)}`, `<div class="gesture-detail" style="--gesture-color:${color}"><div class="gesture-hero"><div class="gesture-count"><small>${esc(g.linea_gestion)}</small><strong>${fmt(x.total)}</strong><span>Inversiones de la propuesta</span></div><div class="gesture-hero-right">${tag(result(g), status(g))}${heroAmount ? `<small>${esc(heroLabel)}</small><strong>${esc(heroAmount)}</strong>` : ''}</div></div><div class="gesture-stats">${stats.map(([k, v]) => `<div><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}</div>${seq.length > 1 ? `<div class="gesture-timeline" aria-label="Evolución de la gestión">${seq.map(t => { const a = info(t); return `<button type="button" data-gesture="${esc(t.id_gestion)}" class="${t.id_gestion === id ? 'current' : ''}" style="--phase-color:${status(t) === 'funded' ? palette.green : yes(t.es_vigente) ? palette.blue : palette.wine}"><i></i><span>${esc(phase(t))}</span><b>${fmt(a.total)}</b>${t.fecha_documento ? `<small>${date(t.fecha_documento)}</small>` : ''}</button>`; }).join('')}</div>` : ''}<div class="gesture-context">${docs.length || present(g.criterio) ? `<div class="gesture-doc"><h3>Documento y criterio</h3>${docs.map(([k, v]) => `<div><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}${present(g.criterio) ? `<p>${esc(g.criterio)}</p>` : ''}</div>` : ''}${funded && normLines ? `<div class="gesture-doc"><h3>Financiamiento por norma</h3>${normLines}</div>` : x.local.length ? `<div class="gesture-doc"><h3>Situación actual · Ley</h3><div id="gesture-coverage"></div></div>` : ''}</div>${modalTable()}</div>`);
        if ($('#gesture-coverage'))
            ring('#gesture-coverage', [{ label: 'Con déficit', value: x.gapCount, color: palette.wine }, { label: 'Sin déficit', value: x.law - x.gapCount, color: palette.green }], fmt(x.law), 'IOARR');
        tableModalRows(rel, 'gestion_' + id);
    }
    function openAssignments(list, title) { const byCui = new Map([...rows, ...externals].map(r => [String(r.cui), r])); const rs = list.map(a => { const r = byCui.get(a.cui) || {}; return { CUI: a.cui, Alcance: a.en_ley_32416 ? 'Ley 32416' : 'Fuera de Ley', Pliego: r.pliego, Departamento: r.REGION ?? r.region, 'Monto histórico': null, 'Déficit vigente': a.en_ley_32416 ? n(r.deficit) : null, 'Monto aprobado': n(a.monto_aprobado), Norma: a.dispositivo_legal }; }); dialog(title, `${new Set(list.map(a => a.cui)).size} CUI únicos · ${money(sum(list, 'monto_aprobado'))}`, modalTable()); tableModalRows(rs, 'asignaciones_32416'); }
    document.addEventListener('click', e => { const b = e.target.closest('[data-gesture]'); if (b)
        openGesture(b.dataset.gesture); });
    $('#d-close').onclick = () => $('#dialog').close();
    $('#dialog').addEventListener('click', e => { if (e.target === $('#dialog'))
        $('#dialog').close(); });
    const palette = { wine: '#8f1733', green: '#15835e', blue: '#315d7e', ochre: '#c19140', gray: '#a9b5c1', light: '#79a8c4' };
    function mountCharts(root) { requestAnimationFrame(() => requestAnimationFrame(() => { $$('[data-bar-width]', root).forEach(e => e.style.width = e.dataset.barWidth + '%'); $$('[data-col-height]', root).forEach(e => e.style.height = e.dataset.colHeight + '%'); $$('[data-ring-len]', root).forEach(e => { e.style.strokeDasharray = e.dataset.ringLen + ' 251.327'; e.style.strokeDashoffset = e.dataset.ringOffset; }); })); animateAll(root); }
    // 08 · Visualizaciones SVG/HTML interactivas.
    function ring(target, segments, center, label, formatter = fmt) { const root = typeof target === 'string' ? $(target) : target; if (!root)
        return; const total = segments.reduce((a, s) => a + Math.max(0, n(s.value)), 0); let off = 0; root.innerHTML = `<div class="viz-ring-layout"><div class="viz-ring"><svg viewBox="0 0 100 100" aria-label="${esc(label)}"><circle class="ring-bg" cx="50" cy="50" r="40"/>${segments.map((s, i) => { const len = total ? 251.327 * Math.max(0, n(s.value)) / total : 0; const seg = `<circle class="ring-seg" cx="50" cy="50" r="40" stroke="${s.color}" data-ring-len="${len}" data-ring-offset="${-off}" ${s.action ? `data-chart-index="${i}" tabindex="0" role="button"` : ''}><title>${esc(s.label)}: ${esc(formatter(s.value))}</title></circle>`; off += len; return seg; }).join('')}</svg><div class="viz-ring-center"><b>${esc(center)}</b><small>${esc(label)}</small></div></div><div class="viz-legend">${segments.map((s, i) => { const tag = s.action ? 'button' : 'div'; return `<${tag} class="legend-entry" ${s.action ? `data-chart-index="${i}"` : ''}><i class="viz-key" style="background:${s.color}"></i><span>${esc(s.label)}<small style="display:block;color:var(--muted)">${pct(total ? 100 * n(s.value) / total : 0)}</small></span><b>${esc(formatter(s.value))}</b></${tag}>`; }).join('')}</div></div>`; $$('[data-chart-index]', root).forEach(el => { const fn = segments[+el.dataset.chartIndex].action; el.onclick = fn; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fn();
    } }; }); mountCharts(root); }
    function bars(target, items, formatter = fmt, maxVal = null) { const root = typeof target === 'string' ? $(target) : target; if (!root)
        return; const max = Math.max(1, maxVal ?? Math.max(0, ...items.map(s => n(s.value)))); root.innerHTML = items.length ? `<div class="viz-bars">${items.map((s, i) => `<${s.action ? 'button' : 'div'} class="viz-bar" ${s.action ? `data-bar-index="${i}"` : ''}><span class="viz-bar-label">${esc(s.label)}${s.sub ? `<small class="viz-bar-sub">${esc(s.sub)}</small>` : ''}</span><span class="viz-bar-track"><i class="viz-bar-fill" style="background:${s.color || palette.blue}" data-bar-width="${Math.max(0, Math.min(100, n(s.value) * 100 / max))}"></i></span><span class="viz-bar-value">${esc(formatter(s.value))}</span></${s.action ? 'button' : 'div'}>`).join('')}</div>` : '<p class="viz-empty">Sin datos para la selección.</p>'; $$('[data-bar-index]', root).forEach(el => el.onclick = items[+el.dataset.barIndex].action); mountCharts(root); }
    function columns(items, max) { max = Math.max(1, max); return `<div class="viz-column-chart">${items.map(s => `<button class="viz-column" ${s.id ? `data-gesture="${esc(s.id)}"` : ''} title="${esc(s.title || s.label)}"><span class="viz-col-plot"><b class="viz-col-value" data-animate="${n(s.value)}">${fmt(s.value)}</b><i class="viz-col-fill" data-col-height="${Math.min(75, 75 * n(s.value) / max)}" style="background:${s.color || palette.blue}"></i></span><span class="viz-col-caption">${esc(s.label)}</span><span class="viz-col-sub">${esc(s.sub || '')}</span></button>`).join('')}</div>`; }
    // All proposal aggregates are built from the same filtered nominal membership.
    // 09 · Propuestas vigentes: deduplicación por CUI y conciliación de cruces.
    function activeModel(infos) { const live = infos.filter(x => yes(x.g.es_vigente)); const index = new Map(); for (const x of live)
        for (const r of x.local) {
            const k = String(r.cui);
            if (!index.has(k))
                index.set(k, { row: r, groups: [] });
            index.get(k).groups.push(x.g);
        } const entries = [...index.values()]; return { live, entries, rows: entries.map(x => x.row), repeat: entries.filter(x => x.groups.length > 1), memberships: entries.reduce((s, x) => s + x.groups.length, 0), external: uniq(live.flatMap(x => x.external)), byLoc: loc => entries.filter(x => x.groups.some(g => g.ubicacion_actual === loc)).map(x => x.row), byLocCount: loc => entries.filter(x => x.groups.some(g => g.ubicacion_actual === loc)).length }; }
    function proposalDetail(model, onlyRepeat = false) { const entries = onlyRepeat ? model.repeat : model.entries; const records = entries.map(({ row: r, groups: gs }) => ({ CUI: r.cui, Alcance: 'Ley 32416', Pliego: r.pliego, Departamento: r.REGION, Propuestas: gs.map(g => name(g) + ' · ' + g.ubicacion_actual).join(' / '), 'Déficit vigente': n(r.deficit) })); dialog(onlyRepeat ? 'CUI en más de una propuesta' : 'Cartera de propuestas vigentes', `${fmt(entries.length)} CUI únicos`, modalTable()); tableModalRows(records, 'propuestas_vigentes_32416'); }
    function reconciliation(target, m) {
        const root = typeof target === 'string' ? $(target) : target;
        const duplicateCount = m.repeat.length;
        const repeatedRecords = m.memberships - m.rows.length;
        root.innerHTML = `<div class="proposal-unique">
          <button type="button" class="proposal-main" data-rec="all" title="Ver inversiones sin repetir"><b>${fmt(m.rows.length)}</b><span>IOARR en propuestas vigentes</span></button>
          <div class="proposal-context"><button type="button" data-rec="all" title="Suma de las cantidades de cada propuesta, antes de eliminar repeticiones"><b>${fmt(m.memberships)}</b><span>Suma por propuesta</span></button><button type="button" data-rec="repeat" title="${fmt(repeatedRecords)} registros repetidos al sumar las propuestas. Ver CUI y propuestas correspondientes."><b>${fmt(duplicateCount)}</b><span>En más de una propuesta</span></button></div>
        </div>${m.external.length ? `<small class="rec-external">${fmt(m.external.length)} IOARR fuera de la Ley · ver detalle</small>` : ''}`;
        $$('[data-rec]', root).forEach(b => b.onclick = () => proposalDetail(m, b.dataset.rec === 'repeat'));
    }
    // 10 · Visualizaciones financieras y de concentración.
    function radialBudget(target, rs, pim, compact = false) { const root = typeof target === 'string' ? $(target) : target; const metrics = [['CERTIFICACION', 'Certificación', '#315f78'], ['COMPROMISO ANUAL', 'Compromiso', '#c27b16'], ['DEVENGADO', 'Devengado', '#126d9d'], ['GIRADO', 'Girado', '#80508e']].map(([k, label, color]) => ({ label, color, amount: sum(rs, k), value: pim ? 100 * sum(rs, k) / pim : 0 })); root.innerHTML = `<div class="radial-budget ${compact ? 'compact' : ''}"><div class="radial-gauge"><svg viewBox="0 0 144 144" role="img" aria-label="Ejecución presupuestal respecto del PIM">${metrics.map((m, i) => { const r = 62 - i * 12; return `<circle cx="72" cy="72" r="${r}" class="radial-bg"/><circle cx="72" cy="72" r="${r}" class="radial-arc ${i === 2 ? 'radial-primary' : ''}" pathLength="100" stroke="${m.color}" stroke-dasharray="0 100" data-radial="${Math.max(0, Math.min(100, m.value))}" transform="rotate(-90 72 72)"><title>${esc(m.label)}: ${money(m.amount)} (${pct(m.value)})</title></circle>`; }).join('')}</svg><div class="radial-center"><b>${pct(metrics[2].value)}</b><small>Devengado</small></div></div><div class="radial-data"><div class="radial-pim"><small>PIM 2026</small><b title="${money(pim)}">${mm(pim)}</b></div>${metrics.map(m => `<div class="radial-item" title="${money(m.amount)}"><i style="background:${m.color}"></i><span>${esc(m.label)}</span><b>${pct(m.value)}</b>${compact ? '' : `<small>${mm(m.amount)}</small>`}</div>`).join('')}</div></div>`; requestAnimationFrame(() => requestAnimationFrame(() => $$('[data-radial]', root).forEach(e => e.setAttribute('stroke-dasharray', e.dataset.radial + ' 100')))); }
    function treemap(target, items, formatter = mm) { const root = typeof target === 'string' ? $(target) : target; const positive = items.filter(i => n(i.value) > 0); const total = positive.reduce((a, b) => a + n(b.value), 0); if (!total) {
        root.innerHTML = '<div class="viz-empty">Sin montos en la selección</div>';
        return;
    } const tiles = []; function split(a, x, y, w, h) { if (a.length === 1) {
        tiles.push({ item: a[0], x, y, w, h });
        return;
    } const t = a.reduce((v, z) => v + z.value, 0); let k = 1, acc = a[0].value; while (k < a.length - 1 && Math.abs(acc + a[k].value - t / 2) < Math.abs(acc - t / 2)) {
        acc += a[k++].value;
    } const f = acc / t; if (w >= h) {
        split(a.slice(0, k), x, y, w * f, h);
        split(a.slice(k), x + w * f, y, w * (1 - f), h);
    }
    else {
        split(a.slice(0, k), x, y, w, h * f);
        split(a.slice(k), x, y + h * f, w, h * (1 - f));
    } } split(positive, 0, 0, 100, 100); const colors = ['#8f1733', '#a03b52', '#ad5369', '#b9687d', '#c57f8e', '#d29aa7', '#a9b5c1']; root.innerHTML = `<div class="tree-map">${tiles.map((t, i) => `<button type="button" class="tree-tile ${t.w * t.h < 650 ? 'tiny' : ''}" data-tile="${i}" style="left:${t.x}%;top:${t.y}%;width:${t.w}%;height:${t.h}%;--tile:${t.item.color || colors[i % colors.length]}" title="${esc(t.item.label)} · ${formatter(t.item.value)} · ${pct(100 * t.item.value / total)}"><span>${esc(t.item.label)}</span><b>${esc(formatter(t.item.value))}</b></button>`).join('')}</div><div class="tree-key">${tiles.map((t, i) => `<button type="button" data-tile="${i}" title="${esc(t.item.label)}"><i style="background:${t.item.color || colors[i % colors.length]}"></i><span>${esc(t.item.label)}</span><b>${esc(formatter(t.item.value))}</b></button>`).join('')}</div>`; $$('[data-tile]', root).forEach(e => { const action = tiles[+e.dataset.tile].item.action; if (action)
        e.onclick = action;
    else
        e.tabIndex = -1; }); }
    function dots(target, items, formatter = fmt) { const root = typeof target === 'string' ? $(target) : target; const max = Math.max(1, ...items.map(x => n(x.value))); root.innerHTML = items.length ? `<div class="dotplot">${items.map((x, i) => `<button class="dotplot-row" data-dot="${i}" type="button" title="${esc(x.label)}: ${formatter(x.value)}"><span>${esc(x.label)}${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span><i class="dotplot-axis"><i style="--point:${x.color || palette.blue}" data-point="${100 * n(x.value) / max}"></i></i><b>${formatter(x.value)}</b></button>`).join('')}</div>` : '<div class="viz-empty">Sin datos en la selección</div>'; $$('[data-dot]', root).forEach(e => { const f = items[+e.dataset.dot].action; if (f)
        e.onclick = f;
    else
        e.tabIndex = -1; }); requestAnimationFrame(() => requestAnimationFrame(() => $$('[data-point]', root).forEach(e => e.style.left = e.dataset.point + '%'))); }
    function waffle(target, items) { const root = typeof target === 'string' ? $(target) : target; const total = items.reduce((s, x) => s + n(x.value), 0); if (!total) {
        root.innerHTML = '<div class="viz-empty">Sin inversiones en la selección</div>';
        return;
    } const raw = items.map(x => 100 * x.value / total), counts = raw.map(Math.floor); let left = 100 - counts.reduce((a, b) => a + b, 0); const order = raw.map((x, i) => [x - counts[i], i]).sort((a, b) => b[0] - a[0]); for (let k = 0; k < left; k++)
        counts[order[k][1]]++; root.innerHTML = `<div class="waffle-layout"><div class="waffle" aria-label="Distribución proporcional de la cartera">${items.map((x, i) => Array.from({ length: counts[i] }, (_, j) => `<button type="button" data-waffle="${i}" style="--cell:${x.color};--delay:${Math.min(j, 12) * 14}ms" title="${esc(x.label)}: ${fmt(x.value)}" aria-label="${esc(x.label)}" tabindex="-1"></button>`).join('')).join('')}</div><div class="waffle-key">${items.filter(x => x.value > 0).map(x => `<button type="button" data-waffle="${items.indexOf(x)}"><i style="background:${x.color}"></i><span>${esc(x.label)}</span><b>${fmt(x.value)}</b></button>`).join('')}</div></div>`; $$('[data-waffle]', root).forEach(e => { const f = items[+e.dataset.waffle].action; if (f)
        e.onclick = f; }); }
    function canonTree(target, rs, limit = 4) {
        const groups = canonGroups(rs), total = groups.reduce((sum, x) => sum + x.value, 0);
        const root = typeof target === 'string' ? $(target) : target;
        const positive = groups.filter(x => x.value > 0), top = positive.slice(0, limit), rest = positive.slice(limit);
        const topTotal = top.reduce((sum, x) => sum + x.value, 0);
        root.innerHTML = `<div class="canon-heading"><div><strong>${mm(total)}</strong><small>${fmt(groups.length)} pliegos</small></div><span>Top ${top.length} · ${pct(total ? 100 * topTotal / total : 0)}</span></div><div class="canon-ranking"></div>${rest.length ? `<button class="canon-remainder" type="button"><span>Otros ${fmt(rest.length)} pliegos</span><b>${mm(total - topTotal)}</b></button>` : ''}`;
        dots($('.canon-ranking', root), top.map(x => ({ ...x, label: x.label.replace(/^MUNICIPALIDAD (DISTRITAL|PROVINCIAL) DE /i, ''), color: '#173a56', action: () => portfolio(x.rows, x.label + ' · canon referencial') })), mm);
        if (rest.length)
            $('.canon-remainder', root).onclick = () => portfolio(uniq(rest.flatMap(x => x.rows)), 'Otros pliegos · canon referencial');
    }
    // 11 · Consulta y exportación de la cartera seleccionada.
    function portfolio(rs, title) { dialog(title, `${fmt(rs.length)} CUI · ${money(sum(rs, 'deficit'))} de déficit registrado`, modalTable()); tableModalRows(rs.map(r => ({ CUI: r.cui, Alcance: 'Ley 32416', Pliego: r.pliego, Departamento: r.REGION, 'Monto histórico': null, 'Déficit vigente': n(r.deficit), 'Monto aprobado': n(r.monto_nuevo_aprobado) || null, Norma: r.dispositivo_nuevo_aprobado || '' })), 'cartera_32416'); }
    return { activeModel, reconciliation, proposalDetail, radialBudget, treemap, dots, waffle, canonTree, sectorScope, groupInScope, phase, canonGroups, canonChart, flow, palette, mountCharts, ring, bars, columns, portfolio, $, $$, norm, esc, n, fmt, money, mm, pct, date, sum, yes, gap, signed, icon, uniq, distinct, labels, init, query, national, info, result, status, tag, name, group, summary, animate, animateAll, updateBar, kpi, detailKpi, csv, dialog, field, openGesture, openAssignments, toast, get rows() { return rows; }, get selected() { return selected; }, get gest() { return gest; }, get meta() { return meta; }, get baseMeta() { return baseMeta; }, get assignments() { return allAssignments; }, get selectedAssignments() { const ids = new Set(selected.map(r => String(r.cui))); return allAssignments.filter(a => a.en_ley_32416 ? ids.has(a.cui) : national()); }, get state() { return state; } };
})();
