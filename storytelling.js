/* — Hotel cancellation storytelling — */
(async function(){
  const data = window.__DATA;
  if (!data) { console.error('__DATA not found. Embed data.json as <script>window.__DATA = ...;</script> before storytelling.js'); return; }

  const COL = {
    city: '#1B4965',
    resort: '#E76F51',
    cancel: '#E63946',
    kept: '#2A9D8F',
    pale: '#E9ECEF',
    ink: '#1a1614',
    inkSoft: '#4a423d',
    muted: '#8a807a',
    rule: '#d6cec3',
    paper: '#fbf8f3',
    bgAlt: '#ece7df',
  };

  const months = data.months;
  const monthShort = months.map(m=>m.slice(0,3));

  /* — Tooltip — */
  const tt = document.getElementById('tt');
  function showTip(x,y,html){ tt.innerHTML = html; tt.style.left = x+'px'; tt.style.top = y+'px'; tt.style.opacity = 1; }
  function hideTip(){ tt.style.opacity = 0; }

  /* — Top progress rail — */
  const railFill = document.getElementById('railFill');
  function onScroll(){
    const h = document.documentElement.scrollHeight - innerHeight;
    railFill.style.width = (scrollY/h*100)+'%';
  }
  addEventListener('scroll', onScroll, {passive:true});

  /* — Helpers — */
  function makeSvg(sel, margin){
    const node = document.querySelector(sel);
    const rect = node.getBoundingClientRect();
    const w = rect.width, h = rect.height;
    node.innerHTML = '';
    const svg = d3.select(node).append('svg').attr('viewBox',`0 0 ${w} ${h}`).attr('preserveAspectRatio','xMidYMid meet');
    const g = svg.append('g').attr('transform',`translate(${margin.l},${margin.t})`);
    return {svg, g, W:w-margin.l-margin.r, H:h-margin.t-margin.b, ow:w, oh:h};
  }

  function intersectObs(target, cb, opts={}){
    const o = new IntersectionObserver(entries=>{
      entries.forEach(e=>{ if (e.isIntersecting) cb(e); });
    }, {threshold: 0.12, ...opts});
    o.observe(target);
    return o;
  }

  /* ====================================================
   * SCENE 1 — stacked bars (months × year) by hotel
   * ==================================================== */
  let scene1Filter = 'all';
  function renderScene1(){
    const target = document.querySelector('#viz1');
    if (!target) return;
    const margin = {t:30,r:24,b:36,l:48};
    const {g, W, H, svg} = makeSvg('#viz1', margin);

    // build monthly aggregated across years, stacked by hotel
    // x = month, y = total bookings, stacks = City + Resort
    const stack = months.map((m, mi)=>{
      let city = 0, resort = 0;
      Object.entries(data.monthYear['City Hotel']||{}).forEach(([k,v])=>{
        const [yr,mo] = k.split('-').map(Number); if (mo===mi) city += v.bookings;
      });
      Object.entries(data.monthYear['Resort Hotel']||{}).forEach(([k,v])=>{
        const [yr,mo] = k.split('-').map(Number); if (mo===mi) resort += v.bookings;
      });
      return {month:m, mi, city, resort};
    });

    const maxY = d3.max(stack, d => {
      if (scene1Filter === 'all') return d.city + d.resort;
      if (scene1Filter === 'City Hotel') return d.city;
      return d.resort;
    });

    const x = d3.scaleBand().domain(months).range([0,W]).padding(0.2);
    const y = d3.scaleLinear().domain([0, maxY*1.08]).nice().range([H,0]);

    // grid
    g.append('g').attr('class','grid').call(d3.axisLeft(y).ticks(5).tickSize(-W).tickFormat(''));

    // axes
    g.append('g').attr('class','axis').attr('transform',`translate(0,${H})`).call(d3.axisBottom(x).tickFormat(d=>monthShort[months.indexOf(d)]));
    g.append('g').attr('class','axis').call(d3.axisLeft(y).ticks(5).tickFormat(d=>d>=1000?(d/1000).toFixed(0)+'k':d));

    // bars
    const bw = x.bandwidth();
    const groups = g.selectAll('g.bar').data(stack).join('g')
      .attr('class','bar')
      .attr('transform', d => `translate(${x(d.month)},0)`);

    function drawBars(){
      groups.each(function(d){
        const sel = d3.select(this);
        sel.selectAll('rect').remove();
        const showCity = scene1Filter === 'all' || scene1Filter === 'City Hotel';
        const showResort = scene1Filter === 'all' || scene1Filter === 'Resort Hotel';
        let cur = H;
        if (showResort){
          const hR = H - y(d.resort);
          sel.append('rect')
            .attr('x', 0).attr('width', bw)
            .attr('y', cur).attr('height', 0)
            .attr('fill', COL.resort)
            .transition().duration(700).delay(d.mi*30)
            .attr('y', cur - hR).attr('height', hR);
          cur -= hR;
        }
        if (showCity){
          const hC = H - y(d.city);
          sel.append('rect')
            .attr('x', 0).attr('width', bw)
            .attr('y', cur).attr('height', 0)
            .attr('fill', COL.city)
            .transition().duration(700).delay(d.mi*30 + 150)
            .attr('y', cur - hC).attr('height', hC);
          cur -= hC;
        }
        // hover
        sel.append('rect')
          .attr('x',0).attr('width',bw).attr('y',0).attr('height',H)
          .attr('fill','transparent').attr('pointer-events','all')
          .on('mousemove', (event)=>{
            showTip(event.clientX, event.clientY,
              `<b>${d.month}</b>City: ${d.city.toLocaleString('ca')} reserves<br/>Resort: ${d.resort.toLocaleString('ca')} reserves<br/>Total: <b style="color:#E63946">${(d.city+d.resort).toLocaleString('ca')}</b>`
            );
          })
          .on('mouseleave', hideTip);
      });
    }
    drawBars();

    // annotation — Aug peak
    const peakMonth = stack.reduce((a,b)=>(a.city+a.resort)>(b.city+b.resort)?a:b);
    g.append('text')
      .attr('class','annot annot--strong')
      .attr('x', x(peakMonth.month) + bw/2)
      .attr('y', y(peakMonth.city + peakMonth.resort) - 28)
      .attr('text-anchor','middle')
      .text('Pic absolut');
    g.append('text')
      .attr('class','annot')
      .attr('x', x(peakMonth.month) + bw/2)
      .attr('y', y(peakMonth.city + peakMonth.resort) - 16)
      .attr('text-anchor','middle')
      .text(`${(peakMonth.city + peakMonth.resort).toLocaleString('ca')}`);

    // pill listener
    document.querySelectorAll('[data-target="s1"] .pill').forEach(p=>{
      p.addEventListener('click', ()=>{
        document.querySelectorAll('[data-target="s1"] .pill').forEach(q=>q.classList.remove('is-active','is-city','is-resort'));
        p.classList.add('is-active');
        scene1Filter = p.dataset.filter;
        if (scene1Filter === 'City Hotel') p.classList.add('is-city');
        if (scene1Filter === 'Resort Hotel') p.classList.add('is-resort');
        // redraw with new scale
        const newMax = d3.max(stack, d => scene1Filter==='all' ? d.city+d.resort : scene1Filter==='City Hotel' ? d.city : d.resort);
        y.domain([0, newMax*1.08]).nice();
        g.select('.grid').transition().duration(500).call(d3.axisLeft(y).ticks(5).tickSize(-W).tickFormat(''));
        g.selectAll('.axis').filter((_,i,n)=>n[i].getAttribute('transform')===null).transition().duration(500).call(d3.axisLeft(y).ticks(5).tickFormat(d=>d>=1000?(d/1000).toFixed(0)+'k':d));
        drawBars();
      });
    });
  }

  /* ====================================================
   * SCENE 2 — top countries: single horizontal stacked bar chart
   * ==================================================== */
  function renderScene2(){
    const target = document.querySelector('#viz2');
    if (!target) return;
    const margin = {t:24,r:96,b:36,l:56};
    const {g, W, H} = makeSvg('#viz2', margin);

    const sel = data.topCountries.slice(0, 12);
    const maxB = sel[0].bookings;

    const y = d3.scaleBand().domain(sel.map(d=>d.country)).range([0,H]).padding(0.22);
    const x = d3.scaleLinear().domain([0, maxB * 1.08]).range([0,W]);

    g.append('g').attr('class','grid').call(
      d3.axisBottom(x).ticks(5).tickSize(H).tickFormat('')
    ).attr('transform','translate(0,0)');
    g.append('g').attr('class','axis').attr('transform',`translate(0,${H})`).call(
      d3.axisBottom(x).ticks(5).tickFormat(d=>d>=1000?(d/1000)+'k':d)
    );
    g.append('g').attr('class','axis').call(d3.axisLeft(y).tickSize(0)).select('.domain').remove();
    g.selectAll('.axis text').style('font-weight','600');

    const rows = g.selectAll('g.crow').data(sel).join('g')
      .attr('class','crow')
      .attr('transform',d=>`translate(0,${y(d.country)})`)
      .style('cursor','pointer');

    rows.append('rect')
      .attr('x',0).attr('y',0).attr('height',y.bandwidth())
      .attr('fill',COL.city)
      .attr('width', d=>x(d.city));

    rows.append('rect')
      .attr('y',0).attr('height',y.bandwidth())
      .attr('fill',COL.resort)
      .attr('x', d=>x(d.city))
      .attr('width', d=>x(d.resort));

    rows.append('text')
      .attr('class','annot annot--strong')
      .attr('x', d=>x(d.bookings) + 8)
      .attr('y', y.bandwidth()/2 + 4)
      .style('font-size','11px')
      .text(d=> d.bookings.toLocaleString('ca'));

    // PRT callout
    g.append('text')
      .attr('class','annot annot--cancel')
      .attr('x', x(maxB) + 8)
      .attr('y', y('PRT') - 8)
      .style('font-size','10px')
      .text('40% del total');

    // hover catch
    rows.append('rect')
      .attr('x',0).attr('y',0).attr('width',W).attr('height',y.bandwidth())
      .attr('fill','transparent')
      .on('mousemove', (e,d)=>{
        showTip(e.clientX, e.clientY,
          `<b>${d.country}</b>${d.bookings.toLocaleString('ca')} reserves<br/>ADR mitjà: €${d.adrAvg.toFixed(0)}<br/>Antelació: ${d.leadAvg.toFixed(0)} dies<br/>City: ${d.city.toLocaleString('ca')} · Resort: ${d.resort.toLocaleString('ca')}<br/>Cancel·lació: <b style="color:#E63946">${(d.cancelRate*100).toFixed(1)}%</b>`
        );
        selectCountry(d.country);
      })
      .on('mouseleave', hideTip);

    function selectCountry(code){
      const c = data.topCountries.find(t=>t.country===code);
      if (c){
        const el = document.getElementById('s2insight');
        if (el) el.innerHTML = `${code} · <b>${c.bookings.toLocaleString('ca')} reserves</b> · €${c.adrAvg.toFixed(0)} ADR · ${c.leadAvg.toFixed(0)} dies d'antelació · <b style="color:#E63946">${(c.cancelRate*100).toFixed(1)}%</b> cancel·lació`;
      }
    }
    selectCountry('PRT');
  }

  /* ====================================================
   * SCENE 3 — counter animation
   * ==================================================== */
  function animateScene3(){
    const big = document.getElementById('bignum');
    const target = 37.5;
    const dur = 1500;
    const start = Date.now();
    const tick = ()=>{
      const k = Math.min(1, (Date.now()-start)/dur);
      const e = 1 - Math.pow(1-k, 3);
      const v = e * target;
      big.textContent = v.toFixed(1).replace('.', ',');
      if (k>=1) clearInterval(iv);
    };
    const iv = setInterval(tick, 30);
    tick();
    // bars
    document.querySelectorAll('#s3 .stat3bar__fill').forEach(b=>{
      const p = parseFloat(b.dataset.pct);
      b.style.width = p + '%';
    });
  }

  /* ====================================================
   * SCENE 4 — top 10 cancellation rates
   * ==================================================== */
  function renderScene4(){
    const target = document.querySelector('#viz4');
    if (!target) return;
    const margin = {t:30,r:80,b:36,l:60};
    const {g, W, H} = makeSvg('#viz4', margin);

    const top = data.topCancelRate.slice(0,10);
    const y = d3.scaleBand().domain(top.map(d=>d.country)).range([0,H]).padding(0.22);
    const x = d3.scaleLinear().domain([0, 0.7]).range([0,W]);

    g.append('g').attr('class','axis').attr('transform',`translate(0,${H})`).call(d3.axisBottom(x).ticks(6).tickFormat(d=>(d*100).toFixed(0)+'%'));
    g.append('g').attr('class','axis').call(d3.axisLeft(y).tickSize(0)).select('.domain').remove();
    g.selectAll('.axis text').style('font-weight','600');

    // global average ref line at 37.5%
    g.append('line')
      .attr('x1', x(0.375)).attr('x2', x(0.375))
      .attr('y1', -8).attr('y2', H+18)
      .attr('stroke', COL.muted).attr('stroke-dasharray','3 4').attr('stroke-width', 1);
    g.append('text')
      .attr('class','annot')
      .attr('x', x(0.375))
      .attr('y', -12)
      .attr('text-anchor','middle')
      .text('Mitjana global 37,5%');

    const rows = g.selectAll('g.crow').data(top).join('g').attr('class','crow').attr('transform',d=>`translate(0,${y(d.country)})`);
    rows.append('rect')
      .attr('x', 0).attr('y', 0)
      .attr('height', y.bandwidth())
      .attr('width', 0)
      .attr('fill', d => d.country==='PRT' ? COL.cancel : COL.muted)
      .attr('opacity', d => d.country==='PRT' ? 1 : 0.55)
      .transition().duration(900).delay((d,i)=>i*70)
      .attr('width', d=>x(d.cancelRate));

    rows.append('text')
      .attr('class','annot annot--strong')
      .attr('x', d=>x(d.cancelRate) + 8)
      .attr('y', y.bandwidth()/2 + 3)
      .style('fill', d=>d.country==='PRT' ? COL.cancel : COL.ink)
      .text(d=> (d.cancelRate*100).toFixed(1).replace('.', ',') + ' %');

    // PRT callout
    const prt = top.find(d=>d.country==='PRT');
    if (prt){
      g.append('text')
        .attr('class','annot annot--cancel')
        .attr('x', x(prt.cancelRate) + 80)
        .attr('y', y('PRT') + y.bandwidth()/2 - 12)
        .style('font-size','11px')
        .text('PORTUGAL');
      g.append('text')
        .attr('class','annot annot--cancel')
        .attr('x', x(prt.cancelRate) + 80)
        .attr('y', y('PRT') + y.bandwidth()/2 + 2)
        .style('font-size','11px')
        .text(' +20,6 pp');
      g.append('text')
        .attr('class','annot annot--cancel')
        .attr('x', x(prt.cancelRate) + 80)
        .attr('y', y('PRT') + y.bandwidth()/2 + 14)
        .style('font-size','11px')
        .text(' sobre la mitjana');
    }
  }

  /* ====================================================
   * SCENE 5 — Sankey: channel → hotel → deposit → result
   * ==================================================== */
  function renderScene5(){
    const target = document.querySelector('#viz5');
    if (!target) return;
    const margin = {t:24,r:140,b:24,l:120};
    const {g, W, H, svg, ow, oh} = makeSvg('#viz5', margin);

    // 3 columns: hotel → deposit → status
    const links = data.sankeyLinks.filter(l=>{
      const sPref = l.source.split(':')[0] + ':';
      const tPref = l.target.split(':')[0] + ':';
      return (sPref==='hotel:'   && tPref==='deposit:') ||
             (sPref==='deposit:' && tPref==='status:');
    });

    // nodes
    const nodeNames = Array.from(new Set(links.flatMap(l=>[l.source,l.target])));
    const nodes = nodeNames.map(n=>({name:n}));
    const idMap = Object.fromEntries(nodeNames.map((n,i)=>[n,i]));
    const linksByIdx = links.map(l=>({source:idMap[l.source], target:idMap[l.target], value:l.value}));

    const sankey = d3.sankey()
      .nodeId(d=>d.name)
      .nodeWidth(16)
      .nodePadding(28)
      .extent([[0,10],[W,H-10]]);

    const graph = sankey({
      nodes: nodes.map(d=>Object.assign({},d)),
      links: links.map(d=>Object.assign({},d))
    });

    // color
    function colorFor(name){
      if (name.startsWith('status:Canceled')) return COL.cancel;
      if (name.startsWith('status:Stayed')) return COL.kept;
      if (name.startsWith('hotel:City')) return COL.city;
      if (name.startsWith('hotel:Resort')) return COL.resort;
      if (name.startsWith('deposit:Non Refund')) return COL.cancel;
      if (name.startsWith('deposit:No Deposit')) return COL.city;
      if (name.startsWith('deposit:Refundable')) return COL.gold || '#c9a85c';
      return COL.muted;
    }
    function linkColor(l){
      const tgt = l.target.name;
      if (tgt.startsWith('status:Canceled')) return COL.cancel;
      if (tgt.startsWith('status:Stayed')) return COL.kept;
      if (tgt.startsWith('deposit:Non Refund')) return COL.cancel;
      if (tgt.startsWith('hotel:City')) return COL.city;
      if (tgt.startsWith('hotel:Resort')) return COL.resort;
      return COL.muted;
    }

    // links
    g.append('g')
      .attr('fill','none')
      .selectAll('path')
      .data(graph.links)
      .join('path')
      .attr('d', d3.sankeyLinkHorizontal())
      .attr('stroke', d=>linkColor(d))
      .attr('stroke-opacity', 0.32)
      .attr('stroke-width', d=>Math.max(1,d.width))
      .on('mousemove', (e,d)=>{
        showTip(e.clientX, e.clientY,
          `<b>${d.source.name.split(':')[1]} → ${d.target.name.split(':')[1]}</b>${d.value.toLocaleString('ca')} reserves`
        );
      })
      .on('mouseleave', hideTip);

    // nodes
    const nsel = g.append('g').selectAll('g').data(graph.nodes).join('g');
    nsel.append('rect')
      .attr('x', d=>d.x0).attr('y', d=>d.y0)
      .attr('width', d=>d.x1-d.x0).attr('height', d=>Math.max(1,d.y1-d.y0))
      .attr('fill', d=>colorFor(d.name))
      .attr('opacity', 0.9);
    nsel.append('text')
      .attr('class','annot annot--strong')
      .attr('x', d=> d.x0 < W/2 ? d.x1 + 8 : d.x0 - 8)
      .attr('y', d=> (d.y0+d.y1)/2 + 3)
      .attr('text-anchor', d=> d.x0 < W/2 ? 'start' : 'end')
      .text(d=> d.name.split(':')[1])
      .style('font-size','11px');
    nsel.append('text')
      .attr('class','annot')
      .attr('x', d=> d.x0 < W/2 ? d.x1 + 8 : d.x0 - 8)
      .attr('y', d=> (d.y0+d.y1)/2 + 16)
      .attr('text-anchor', d=> d.x0 < W/2 ? 'start' : 'end')
      .text(d=> d.value.toLocaleString('ca'))
      .style('font-size','9px');

    // remove column titles to avoid label collisions in narrow viewport
    // (the viz title already says "hotel → dipòsit → resultat")
  }

  /* ====================================================
   * SCENE 6 — heatmap (year × month) with mode toggle
   * ==================================================== */
  let scene6Mode = 'bookings';
  function renderScene6(){
    const target = document.querySelector('#viz6');
    if (!target) return;
    const margin = {t:30,r:30,b:40,l:60};
    const {g, W, H} = makeSvg('#viz6', margin);

    const years = [2015,2016,2017];
    const cells = [];
    years.forEach(yr=>{
      months.forEach((m,mi)=>{
        const k = `${yr}-${mi}`;
        const v = data.heatmap[k];
        if (v && v.bookings > 0){
          cells.push({yr, mi, bookings:v.bookings, canceled:v.canceled, rate:v.canceled/v.bookings});
        } else {
          cells.push({yr, mi, bookings:0, canceled:0, rate:0, empty:true});
        }
      });
    });

    const x = d3.scaleBand().domain(months).range([0,W]).padding(0.06);
    const y = d3.scaleBand().domain(years).range([0,H]).padding(0.1);

    g.append('g').attr('class','axis').attr('transform',`translate(0,${H})`).call(d3.axisBottom(x).tickFormat(d=>monthShort[months.indexOf(d)])).select('.domain').remove();
    g.append('g').attr('class','axis').call(d3.axisLeft(y).tickFormat(d=>d).tickSize(0)).select('.domain').remove();
    g.selectAll('.axis text').style('font-weight','600');

    function getVal(d){
      if (d.empty) return null;
      if (scene6Mode === 'bookings') return d.bookings;
      if (scene6Mode === 'canceled') return d.canceled;
      return d.rate;
    }
    function getColor(){
      const vals = cells.filter(c=>!c.empty).map(getVal);
      const max = d3.max(vals);
      if (scene6Mode === 'rate'){
        return d3.scaleSequential().domain([0,0.7]).interpolator(d3.interpolateLab('#f4f1ec', COL.cancel));
      }
      if (scene6Mode === 'canceled'){
        return d3.scaleSequential().domain([0,max]).interpolator(d3.interpolateLab('#f4f1ec', COL.cancel));
      }
      return d3.scaleSequential().domain([0,max]).interpolator(d3.interpolateLab('#f4f1ec', COL.city));
    }
    let color = getColor();

    function fmt(d){
      if (d.empty) return '—';
      if (scene6Mode === 'rate') return (d.rate*100).toFixed(0)+'%';
      const v = getVal(d);
      if (v >= 1000) return (v/1000).toFixed(1).replace('.',',') + 'k';
      return v.toString();
    }

    const cellSel = g.selectAll('g.hc').data(cells).join('g').attr('class','hc').attr('transform', d=>`translate(${x(months[d.mi])},${y(d.yr)})`);

    cellSel.append('rect')
      .attr('width', x.bandwidth()).attr('height', y.bandwidth())
      .attr('rx', 2)
      .attr('fill', d => d.empty ? 'transparent' : color(getVal(d)))
      .attr('stroke', d => d.empty ? COL.rule : 'none')
      .attr('stroke-dasharray', d => d.empty ? '2 3' : null)
      .on('mousemove',(e,d)=>{
        if (d.empty) return;
        showTip(e.clientX, e.clientY,
          `<b>${months[d.mi]} ${d.yr}</b>Reserves: ${d.bookings.toLocaleString('ca')}<br/>Cancel·lades: ${d.canceled.toLocaleString('ca')}<br/>Taxa: <b style="color:#E63946">${(d.rate*100).toFixed(1)}%</b>`
        );
      })
      .on('mouseleave', hideTip);

    cellSel.append('text')
      .attr('x', x.bandwidth()/2)
      .attr('y', y.bandwidth()/2 + 4)
      .attr('text-anchor','middle')
      .style('font-family','JetBrains Mono, monospace')
      .style('font-size','11px')
      .style('font-weight', 600)
      .style('fill', d => {
        if (d.empty) return COL.muted;
        const v = getVal(d);
        const max = d3.max(cells.filter(c=>!c.empty), getVal);
        return v/max > 0.55 ? '#fff' : COL.ink;
      })
      .text(fmt);

    // highlight aug 2016 (peak)
    const peak = cells.filter(c=>!c.empty).reduce((a,b)=>b.bookings>a.bookings?b:a);
    g.append('rect')
      .attr('x', x(months[peak.mi]) - 3).attr('y', y(peak.yr) - 3)
      .attr('width', x.bandwidth() + 6).attr('height', y.bandwidth() + 6)
      .attr('fill','none').attr('stroke', COL.cancel).attr('stroke-width', 2)
      .attr('rx', 4);

    function update(){
      color = getColor();
      cellSel.selectAll('rect')
        .transition().duration(500)
        .attr('fill', d => d.empty ? 'transparent' : color(getVal(d)));
      cellSel.selectAll('text')
        .text(fmt)
        .style('fill', d => {
          if (d.empty) return COL.muted;
          const v = getVal(d);
          const max = d3.max(cells.filter(c=>!c.empty), getVal);
          return v/max > 0.55 ? '#fff' : COL.ink;
        });

      // update insight + legend
      const lbl = scene6Mode==='bookings'?'Reserves totals':scene6Mode==='canceled'?'Cancel·lacions':'Taxa de cancel·lació';
      const col = scene6Mode==='bookings'?COL.city:COL.cancel;
      const leg = document.getElementById('s6legend');
      if (leg) leg.innerHTML = `<span class="sw" style="background:${col}"></span>${lbl}`;
      const ins = document.getElementById('s6insight');
      if (ins){
        if (scene6Mode==='bookings') ins.innerHTML = `Pic absolut · ${months[peak.mi]} ${peak.yr} · <b>${peak.bookings.toLocaleString('ca')} reserves</b>`;
        else if (scene6Mode==='canceled') ins.innerHTML = `Mes amb més cancel·lacions: <b>${peak.canceled.toLocaleString('ca')}</b> · ${months[peak.mi]} ${peak.yr}`;
        else {
          const hi = cells.filter(c=>!c.empty).reduce((a,b)=>b.rate>a.rate?b:a);
          ins.innerHTML = `Mes amb taxa més alta: <b>${(hi.rate*100).toFixed(1)}%</b> · ${months[hi.mi]} ${hi.yr}`;
        }
      }
    }

    document.querySelectorAll('[data-target="s6"] .pill').forEach(p=>{
      p.addEventListener('click', ()=>{
        document.querySelectorAll('[data-target="s6"] .pill').forEach(q=>q.classList.remove('is-active'));
        p.classList.add('is-active');
        scene6Mode = p.dataset.filter;
        update();
      });
    });
  }

  /* — render all scenes — */
  renderScene1();
  renderScene2();
  renderScene4();
  renderScene5();
  renderScene6();

  // animate scene 3 only when entering viewport
  let s3played = false;
  function maybePlayS3(){
    if (s3played) return;
    const r = document.querySelector('#s3').getBoundingClientRect();
    if (r.top < innerHeight*0.85 && r.bottom > 0){
      s3played = true;
      animateScene3();
    }
  }
  addEventListener('scroll', maybePlayS3, {passive:true});
  maybePlayS3();

  // re-render scene1 / scene2 on resize (debounced)
  let rt;
  addEventListener('resize', ()=>{
    clearTimeout(rt);
    rt = setTimeout(()=>{
      renderScene1();
      renderScene2();
      renderScene4();
      renderScene5();
      renderScene6();
    }, 240);
  });
})();
