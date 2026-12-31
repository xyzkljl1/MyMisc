'use strict';
(() => {
  const one = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const el = (tag, text) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const theme = one('.theme');
  const root = document.documentElement;
  const article = one('article');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  function spinning() {
    return root.classList.contains('rainbow') && motion.matches;
  }
  function centerSpin() {
    if (spinning()) {
      const center = scrollY + (innerHeight - article.offsetTop) / 2;
      article.style.transformOrigin = '50% ' + center + 'px';
    } else {
      article.style.removeProperty('transform-origin');
    }
  }
  motion.addEventListener('change', centerSpin);
  // Read document positions without rotating the anchor or interrupting the animation clock.
  function upright(action) {
    if (!spinning()) return action();
    article.style.setProperty('rotate', 'none', 'important');
    try { return action(); }
    finally { article.style.removeProperty('rotate'); }
  }
  function updateThemeButton() {
    theme.title = root.classList.contains('light') ? '切换为彩虹'
      : root.classList.contains('rainbow') ? '切换为深色' : '切换为浅色';
    theme.setAttribute('aria-label', theme.title);
  }
  updateThemeButton();
  theme.onclick = () => {
    const light = root.classList.contains('light');
    root.classList.toggle('light', !light && !root.classList.contains('rainbow'));
    root.classList.toggle('rainbow', light);
    centerSpin();
    updateThemeButton();
  };

  const sidebar = one('.chapters'), menu = one('.menu');
  function drawer(open) {
    sidebar.classList.toggle('show',open);
    menu.setAttribute('aria-expanded',open);
    if (open) focusBranch(active);
  }
  menu.onclick = () => drawer(!sidebar.classList.contains('show'));
  document.addEventListener('click', event => {
    if (!menu.contains(event.target) && (!sidebar.contains(event.target) || event.target.closest('a'))) drawer(false);
  });
  const links = all('.chapters nav a[href^="#"]');
  const targets = links.map(link => document.getElementById(decodeURIComponent(link.hash.slice(1))));
  const pageLink = one('.chapters a[aria-current="page"]');
  let active, frame;
  // Keep expanded branches when following links between pages in this tab.
  for (const branch of sidebar.querySelectorAll('details')) {
    const a = branch.querySelector('summary a');
    const key = 'chapters:' + (a.pathname.endsWith('/') ? one('.brand').pathname + a.hash : a.pathname + a.hash);
    try { if (sessionStorage.getItem(key) === 'open') branch.open = true; } catch {}
    branch.addEventListener('toggle', () => {
      try {
        if (branch.open) sessionStorage.setItem(key, 'open');
        else sessionStorage.removeItem(key);
      } catch {}
    });
  }
  function focusBranch(link) {
    if (!link) return;
    for (let branch = link.closest('details'); branch; branch = branch.parentElement.closest('details')) {
      if (!branch.open) branch.open = true;
    }
    const bounds = link.getBoundingClientRect(), box = sidebar.getBoundingClientRect();
    if (bounds.bottom > box.bottom || bounds.top < box.top) sidebar.scrollTop += bounds.top - box.top - box.height / 2;
  }
  function update() {
    frame = null;
    if (spinning()) centerSpin();
    const limit = one('header').offsetHeight + 32;
    let index = targets.length - 1;
    upright(() => {
      while (index >= 0 && targets[index].getBoundingClientRect().top > limit) index--;
    });
    const link = links[index] || pageLink || links[0];
    if (link === active) return;
    if (active && active !== pageLink) active.removeAttribute('aria-current');
    if (link && link !== pageLink) link.setAttribute('aria-current','location');
    active = link;
    focusBranch(link);
  }
  const refresh = () => { if (!frame) frame = requestAnimationFrame(update); };
  addEventListener('scroll',refresh,{passive:true});
  addEventListener('resize',refresh);
  document.addEventListener('toggle',refresh,true);
  const filters = one('.move-filters');
  if (filters) {
    const source = filters.querySelector('select');
    const query = filters.querySelector('input');
    const normalize = s => s.normalize('NFKC').toLowerCase().replace(/\s/g,'');
    const entries = all('.moves tbody').map(body => {
      const {source, weapon} = body.dataset;
      const text = source ? body.textContent : body.rows[0].cells[0].textContent;
      return [body, normalize(text), source || weapon];
    });
    function filter() {
      const terms = query.value.trim().split(/\s+/).map(normalize);
      let matched = false;
      for (const [body, text, category] of entries) {
        body.hidden = (source.value && source.value !== category) ||
          !terms.every(term => text.includes(term));
        if (!body.hidden) matched = true;
      }
      one('.moves p').hidden = matched;
      one('.moves').scrollTop = 0;
    }
    filters.oninput = filter;
    filters.querySelector('button').onclick = () => {
      source.value = query.value = '';
      filter();
    };
    filter();
  }
  function reveal() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const node = document.getElementById(id);
    if (!node) return;
    if (filters && node.hidden) filters.querySelector('button').click();
    const chart = node.closest('[data-curve]');
    if (chart && chart.hidden) {
      const panel = chart.previousElementSibling;
      panel.querySelector('.curve-toggle[aria-expanded="false"]')?.click();
      upright(() => panel.scrollIntoView({block:'start'}));
      refresh();
      return;
    }
    const fold = node.closest('details');
    if (fold) fold.open = true;
    upright(() => node.scrollIntoView({block:node.tagName === 'TR' || node.tagName === 'TBODY' ? 'center' : 'start'}));
    refresh();
  }
  addEventListener('hashchange',reveal);
  document.addEventListener('click',event => {
    const a = event.target.closest('a');
    if (a && a.hash && a.href === location.href) requestAnimationFrame(reveal);
  });
  all('.rating tbody').forEach(tbody => {
    tbody.onclick = event => {
      const chosen = event.target.closest('tr');
      for (const row of tbody.rows) row.classList.toggle('chosen',row === chosen && !row.classList.contains('chosen'));
    };
  });

  const dialog = one('dialog'), input = one('dialog input'), results = one('.results');
  const shots = all('.trial-images button');
  if (shots.length) {
    const viewer = el('dialog'), picture = el('img'), caption = el('span');
    const bar = el('div'), close = el('button', '关闭'), viewport = el('div');
    viewer.className = 'trial-viewer';
    caption.id = 'trial-caption';
    viewer.setAttribute('aria-labelledby', caption.id);
    viewport.className = 'trial-viewport';
    bar.append(caption, close);
    viewport.append(picture);
    viewer.append(bar, viewport);
    document.body.append(viewer);
    close.onclick = () => viewer.close();
    viewer.onclick = event => {
      if (event.target === viewer || event.target === viewport) viewer.close();
    };
    picture.onclick = event => {
      const x = event.offsetX / picture.width, y = event.offsetY / picture.height;
      if (picture.classList.toggle('original')) {
        viewport.scrollLeft = x * picture.width - viewport.clientWidth / 2;
        viewport.scrollTop = y * picture.height - viewport.clientHeight / 2;
      }
    };
    for (const shot of shots) shot.onclick = () => {
      const image = shot.querySelector('img');
      picture.classList.remove('original');
      picture.src = image.src;
      caption.textContent = picture.alt = image.alt;
      viewer.showModal();
    };
  }
  let cursor = -1;
  function search() {
    const q = input.value.trim().toLowerCase();
    results.replaceChildren();
    cursor = -1;
    if (!q) return;
    for (const [page,label,chapter,id,text] of window.readerIndex) {
      const at = text.toLowerCase().indexOf(q);
      if (at < 0) continue;
      const item = el('a');
      item.href = (location.pathname.endsWith('/' + page) ? '' : page) + '#' + id;
      item.append(el('small',label + '　/　' + chapter));
      const start = Math.max(0,at-26), end = at+q.length;
      item.append((start ? '…' : '') + text.slice(start,at),el('mark',text.slice(at,end)),
        text.slice(end,end+55) + (end+55 < text.length ? '…' : ''));
      item.onclick = () => dialog.close();
      results.append(item);
    }
    if (!results.childElementCount) results.append(el('p','未找到匹配内容'));
    results.scrollTop = 0;
  }
  one('.search').onclick = () => {
    drawer(false);
    dialog.showModal();
    input.focus();
    input.select();
  };
  one('.close').onclick = () => dialog.close();
  dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
  input.oninput = search;
  input.onkeydown = event => {
    if (event.isComposing) return;
    const items = results.querySelectorAll('a');
    if (event.key === 'Enter') {
      event.preventDefault();
      if (items.length) items[Math.max(0,cursor)].click();
    } else if (items.length && ['ArrowUp','ArrowDown'].includes(event.key)) {
      event.preventDefault();
      if (cursor >= 0) items[cursor].classList.remove('selected');
      cursor = event.key === 'ArrowDown' ? (cursor+1)%items.length : (cursor <= 0 ? items.length-1 : cursor-1);
      items[cursor].classList.add('selected');
      items[cursor].scrollIntoView({block:'nearest'});
    }
  };
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (!dialog.open) one('.search').click();
    }
    if (event.key === 'Escape') drawer(false);
  });

  function curve(source) {
    const {title,xLabel,x,series,grades,tail,initialEnd,initialGrade} = JSON.parse(source.dataset.curve);
    const xs = x.map(parseFloat), last = x.length-1;
    const unit = text => text.endsWith('%') ? '%' : '';
    const number = n => String(+n.toFixed(8));
    const panel = el('section'), bar = el('div'), modes = el('div');
    panel.className = 'curve';
    panel.setAttribute('aria-label',title);
    bar.className = 'curve-bar';
    modes.className = 'curve-modes';
    const toggle = el('button'), body = el('div');
    toggle.type = 'button';
    toggle.className = 'curve-toggle';
    toggle.append(el('strong',title));
    toggle.setAttribute('aria-expanded','true');
    toggle.onclick = () => {
      body.hidden = !body.hidden;
      toggle.setAttribute('aria-expanded',String(!body.hidden));
      if (!body.hidden) draw();
      refresh();
    };
    bar.append(toggle,modes);
    const plot = el('div'), values = el('div'), intervals = el('div');
    values.className = 'curve-values';
    intervals.className = 'table-wrap';
    intervals.tabIndex = 0;
    body.append(plot,intervals);
    panel.append(bar,body);
    source.before(panel);
    source.hidden = true;
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('role','img');
    svg.setAttribute('aria-label',xLabel+'与'+title);
    plot.append(svg,values);

    function picker(parent,label,options) {
      const item = el('label',label), control = el('select');
      options.forEach(s => control.append(el('option',s)));
      item.append(control);
      parent.append(item);
      return control;
    }
    const field = el('input'), positions = el('datalist');
    positions.id = 'points-'+source.querySelector('tr').id;
    field.type = 'number';
    field.inputMode = 'numeric';
    field.min = xs[0];
    field.setAttribute('list',positions.id);
    field.value = xs[0];
    const inputLabel = el('label',xLabel);
    inputLabel.append(field,unit(x[0]),positions);
    values.append(inputLabel);
    const outputs = series.map((s,i) => {
      const node = el('span',series.length > 1 ? s.label : '→'), out = el('output');
      node.className = 'series-'+i;
      node.append(out);
      values.append(node);
      return out;
    });
    let end = initialEnd ?? last, move;
    const zoom = picker(values,'横轴',x.slice(1).reverse().map(limit => x[0]+'～'+limit));
    zoom.selectedIndex = last-end;
    zoom.onchange = () => {
      end = last-zoom.selectedIndex;
      draw();
    };
    function makeTable() {
      const table = el('table');
      const header = table.createTHead().insertRow();
      const per = unit(x[0]) ? '每 1 个百分点变化量' : '每点变化量';
      const labels = [xLabel+'区间', ...series.flatMap(s => [s.label+'区间',per])];
      for (const label of labels) header.append(el('th',label));
      const body = table.createTBody();
      for (let i=0;i<last;i++) {
        const row = body.insertRow();
        row.insertCell().textContent = x[i]+'～'+x[i+1];
        for (const {values:v,slopes,formulas} of series) {
          const cell = row.insertCell();
          cell.textContent = v[i]+'～'+v[i+1];
          if (formulas) {
            const note = el('small'), expression = el('code');
            expression.className = 'expression';
            const text = formulas[i]+' → '+formulas[i+1];
            text.split(/([×÷+=−])/).forEach((part,j) => expression.append(j % 2 ? el('i',part) : part));
            note.append(expression);
            cell.append(note);
          }
          const k = (parseFloat(v[i+1])-parseFloat(v[i])) / (xs[i+1]-xs[i]);
          const shown = number(k);
          const approx = Math.abs(+shown-k) > Number.EPSILON ? '约 ' : '';
          row.insertCell().textContent = slopes ? slopes[i] : approx+shown+unit(v[i]);
        }
      }
      if (tail) {
        const row = body.insertRow();
        for (const value of tail) row.insertCell().textContent = value;
      }
      intervals.replaceChildren(table);
    }

    function draw() {
      if (body.hidden || plot.hidden) return;
      const w = Math.max(svg.clientWidth,260), h = svg.clientHeight || 240;
      const ys = series.map(s => s.values.slice(0,end+1).map(parseFloat));
      const lo = Math.min(...ys.flat()), hi = Math.max(...ys.flat());
      const suffix = unit(series[0].values[0]);
      const ticks = Array.from({length:5},(_,i) => lo+(hi-lo)*i/4);
      const tickText = n => String(+n.toFixed(4))+suffix;
      const left = 18+Math.max(...ticks.map(n => tickText(n).length))*7;
      const right = w-12-x[end].length*4, bottom = h-32;
      const span = xs[end]-xs[0];
      const X = v => left+(v-xs[0])/span*(right-left);
      const Y = v => bottom-(v-lo)/(hi-lo || 1)*(bottom-18);
      svg.replaceChildren();
      svg.setAttribute('viewBox',[0,0,w,h].join(' '));
      function shape(tag,attrs,text) {
        const node = document.createElementNS(svg.namespaceURI,tag);
        for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
        if (text !== undefined) node.textContent = text;
        svg.append(node);
        return node;
      }
      for (const v of ticks) {
        shape('line',{x1:left,x2:right,y1:Y(v),y2:Y(v)});
        shape('text',{x:left-10,y:Y(v)+4,'text-anchor':'end'},tickText(v));
      }
      let prev = -Infinity;
      for (let i=0;i<=end;i++) {
        const cx = X(xs[i]), label = x[i]+(tail && i===last ? '+' : '');
        if (i!==end && (cx-prev < 12+label.length*4 || right-cx < 12+(label.length+x[end].length)*4)) continue;
        shape('text',{x:cx,y:h-9,'text-anchor':'middle'},label);
        prev = cx+label.length*4;
      }
      const guide = shape('line',{class:'guide',y1:18,y2:bottom});
      const markers = ys.map((line,j) => {
        const cls = 'series-'+j;
        const points = line.map((v,i) => X(xs[i])+','+Y(v)).join(' ');
        shape('polyline',{class:cls,points});
        line.forEach((v,i) => shape('circle',{class:cls,cx:X(xs[i]),cy:Y(v),r:3.2,'data-x':xs[i]}));
        return shape('circle',{class:cls+' marker',r:5,'pointer-events':'none'});
      });
      move = value => {
        const v = Math.max(xs[0], Math.min(xs[end], Math.round(value)));
        if (field.value === '' || +field.value !== v) field.value = v;
        const i = xs.findIndex((a,j) => j && a>=v);
        const fraction = (v-xs[i-1])/(xs[i]-xs[i-1]);
        guide.setAttribute('x1',X(v));
        guide.setAttribute('x2',X(v));
        ys.forEach((line,j) => {
          const y = line[i-1]+fraction*(line[i]-line[i-1]);
          markers[j].setAttribute('cx',X(v));
          markers[j].setAttribute('cy',Y(y));
          const exact = xs.indexOf(v);
          outputs[j].textContent = exact<0 ? number(y)+suffix : series[j].values[exact];
        });
      };
      field.max = xs[end];
      positions.replaceChildren(...x.slice(0,end+1).map(v => el('option',String(parseFloat(v)))));
      move(+field.value);
      function point(event) {
        const px = spinning()
          ? new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse()).x
          : event.clientX-svg.getBoundingClientRect().left;
        const pos = Math.min(1,Math.max(0,(px-left)/(right-left)));
        move(event.target.dataset.x ?? xs[0]+span*pos);
      }
      svg.onpointerdown = point;
      svg.onpointermove = event => { if (event.pointerType==='mouse' || event.buttons) point(event); };
    }
    field.oninput = () => {
      if (!field.value) return;
      if (field.validity.stepMismatch) field.value = Math.round(+field.value);
      if (field.validity.valid) move(+field.value);
    };
    field.onchange = () => move(+field.value);
    if (grades) {
      const select = picker(bar,'评级',grades.map(g => g.name+'  (c = '+g.c+')'));
      if (initialGrade !== undefined) select.selectedIndex = initialGrade;
      select.onchange = () => {
        const {values,formulas} = grades[select.selectedIndex];
        Object.assign(series[0],{values,formulas});
        makeTable();
        draw();
      };
      Object.assign(series[0],grades[select.selectedIndex]);
    }
    const buttons = ['图像','区间表'].map((text,i) => {
      const button = el('button',text);
      button.type = 'button';
      button.onclick = () => show(i);
      modes.append(button);
      return button;
    });
    function show(i) {
      plot.hidden = i!==0;
      intervals.hidden = i!==1;
      buttons.forEach((b,j) => b.setAttribute('aria-pressed',i===j));
      draw();
      refresh();
    }
    makeTable();
    show(0);
    new ResizeObserver(draw).observe(svg);
  }
  all('[data-curve]').forEach(curve);
  update();
  if (location.hash) reveal();
})();
