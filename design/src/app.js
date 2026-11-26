(() => {
  const $ = (id) => document.getElementById(id);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const theme = document.documentElement.dataset.theme;
  const key = `note-design/v1/${theme}`;
  const day = (n) => new Date(2026, 10, n, 12).toISOString();
  const defaults = [
    ['n1','城市散步地图','我喜欢在周末绕路回家。把几处会让人慢下来的地方记下来。\n\n## 第一站 · 沿河向北\n- 老书店的窗台上有一排手写卡片。\n- 河堤东侧有一段被梧桐遮住的石阶。\n- 过桥前，从栏杆往回看一次。\n\n## 第二站 · 拐入小巷\n- 推开街角咖啡窗，点一杯热饮。\n- 找一张朝西的长椅，等光线变软。\n- 拍下修鞋铺的招牌，不必拍到行人。\n\n## 第三站 · 天黑之前\n沿北岸慢走，听一会儿自行车经过的铃声。\n回来时在街角买一束花，带给自己。\n\n> 路线不必最短，记得抬头。',['生活','灵感'],25,true],
    ['n2','写给下一个迭代','## 上线前检查\n核对首页的入口。\n读一遍空状态。\n缩窄窗口再试试。\n用键盘走完流程。\n看看搜索的结果。\n新建一条长笔记。\n滚到正文的末尾。\n记下一个待改项。\n给下次留个计划。',['项目'],24,true],
    ['n3','我的 Markdown 小抄','一篇能读也能编辑的笔记。这里可以写 **粗体**、*斜体* 和 `行内代码`。\n\n```js\nconst thought = "记录是思考的开始";\n```\n\n> 先写出来，再慢慢整理。',['学习','项目'],23,false],
    ['n4','十一月阅读清单','《长日将尽》、《江城》和一本还未读完的诗集。\n\n- 每天睡前读十五分钟\n- 留一页记下喜欢的句子',['阅读'],22,false],
    ['n5','一次十分钟复盘','有什么值得保留？有什么本周可以停止做？\n\n**保留**：晨间先写一条想法。\n**停止**：给每个小任务都开一个新清单。',['项目','生活'],20,false],
    ['n6','咖啡馆里的三个想法','做一个周末书单。整理搁置的照片。寄出那张一直没写的明信片。',['灵感'],19,false],
  ].map(([id,title,body,tags,date,star]) => ({id,title,body,tags,date:day(date),star}));
  const valid = (n) => n && typeof n.id === 'string' && typeof n.title === 'string' && typeof n.body === 'string' && typeof n.date === 'string' && Number.isFinite(Date.parse(n.date)) && Array.isArray(n.tags) && n.tags.every(t => typeof t === 'string');
  let data = {notes:defaults, name:''};
  try { const saved = JSON.parse(localStorage.getItem(key)); if (saved && Array.isArray(saved.notes) && saved.notes.every(valid)) data = {notes:saved.notes, name:typeof saved.name === 'string' ? saved.name : ''}; } catch {}
  let view = 'all', tag = '', search = '', sort = 'recent', editing = '', viewing = '', toastTimer, mode = 'edit';
  const esc = (text) => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const find = (id) => data.notes.find(n => n.id === id);
  const persist = () => { try { localStorage.setItem(key, JSON.stringify(data)); return true; } catch { return false; } };
  const notify = (text) => { clearTimeout(toastTimer); $('status').textContent = text; $('status').hidden = false; toastTimer = setTimeout(() => $('status').hidden = true, 2600); };
  const saveNotice = (text) => notify(persist() ? text : text + '（当前浏览器未允许持久保存）');
  const svg = (name) => $('icon-' + name).innerHTML;
  const fmt = new Intl.DateTimeFormat('zh-CN',{month:'2-digit',day:'2-digit'});
  const dateText = (n) => fmt.format(new Date(n.date));
  const inline = (line) => esc(line).split(/(`[^`]+`)/).map((part, i) => i % 2 ? `<code>${part.slice(1,-1)}</code>` : part.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\*([^*]+)\*/g,'<em>$1</em>')).join('');
  function markdown(text) {
    const lines = text.replace(/\r\n?/g,'\n').split('\n');
    let out = '', i = 0;
    while (i < lines.length) {
      const line = lines[i++];
      if (!line.trim()) continue;
      if (/^\s*```/.test(line)) { const code = []; while (i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i++]); if (i < lines.length) i++; out += `<pre><code>${esc(code.join('\n'))}</code></pre>`; continue; }
      const heading = /^(#{1,3})\s+(.*)$/.exec(line);
      if (heading) { const h = heading[1].length; out += `<h${h}>${inline(heading[2])}</h${h}>`; continue; }
      if (/^\s*---\s*$/.test(line)) { out += '<hr>'; continue; }
      const type = /^\s*[-*]\s+/.test(line) ? 'ul' : /^\s*\d+\.\s+/.test(line) ? 'ol' : '';
      if (type) { const re = type === 'ul' ? /^\s*[-*]\s+/ : /^\s*\d+\.\s+/; const items = [line]; while (i < lines.length && re.test(lines[i])) items.push(lines[i++]); out += `<${type}>${items.map(l => `<li>${inline(l.replace(re,''))}</li>`).join('')}</${type}>`; continue; }
      if (/^>\s?/.test(line)) { const quote = [line]; while (i < lines.length && /^>\s?/.test(lines[i])) quote.push(lines[i++]); out += `<blockquote><p>${inline(quote.map(l=>l.replace(/^>\s?/, '')).join('\n'))}</p></blockquote>`; continue; }
      const paragraph = [line]; while (i < lines.length && lines[i].trim() && !/^\s*(?:```|#{1,3}\s+|[-*]\s+|---\s*$|\d+\.\s+|>)/.test(lines[i])) paragraph.push(lines[i++]); out += `<p>${inline(paragraph.join('\n'))}</p>`;
    }
    return out || '<p>暂无正文。</p>';
  }
  function readMarkup(note, prefix) {
    $(prefix+'-title').textContent = note.title;
    $(prefix+'-meta').textContent = `${dateText(note)}${note.tags.length ? '  /  ' + note.tags.join(' · ') : ''}`;
    $(prefix+'-body').innerHTML = markdown(note.body);
  }
  function subset() {
    const q = search.trim().toLocaleLowerCase();
    return data.notes.filter(n => (view !== 'star' || n.star) && (!tag || n.tags.includes(tag)) && (!q || [n.title,n.body,...n.tags].some(s=>s.toLocaleLowerCase().includes(q)))).sort((a,b)=>sort==='title' ? a.title.localeCompare(b.title,'zh-CN') : sort==='old' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date));
  }
  const isOverflowing = (body) => body.scrollHeight > body.clientHeight;
  function setScrollState(body, overflow) {
    const note = body.closest('.note');
    const hint = note.querySelector('.scroll-hint');
    hint.hidden = !overflow;
    if (overflow) {
      body.tabIndex = 0;
      body.setAttribute('role', 'region');
      body.setAttribute('aria-labelledby', note.getAttribute('aria-labelledby'));
      body.setAttribute('aria-describedby', hint.id);
    } else {
      for (const attr of ['tabindex', 'role', 'aria-labelledby', 'aria-describedby']) body.removeAttribute(attr);
    }
  }
  // The content may resize without the ten-line viewport changing size (e.g. wrapping).
  const bodyObserver = new ResizeObserver(entries => {
    const bodies = [...new Set(entries.map(({target}) => target.closest('.note-body')))];
    const measured = bodies.map(body => [body, isOverflowing(body)]);
    for (const [body, overflow] of measured) setScrollState(body, overflow);
  });
  function render(focusId = '', focusAction = 'open') {
    if (!data.notes.some(n => n.tags.includes(tag))) tag = '';
    const list = subset();
    const tags = [...new Set(data.notes.flatMap(n=>n.tags))];
    const starCount = data.notes.filter(n=>n.star).length;
    $('all-count').textContent = $('metric-all').textContent = data.notes.length;
    $('star-count').textContent = $('metric-star').textContent = starCount;
    $('metric-tags').textContent = tags.length;
    $('hero-total').textContent = String(data.notes.length).padStart(2,'0');
    $('profile-name').textContent = data.name || '访客';
    all('[data-view]').forEach(b=>b.setAttribute('aria-current', String(view===b.dataset.view && !tag)));
    $('tags').innerHTML = tags.map(t=>`<button type="button" class="tag-filter" data-tag="${esc(t)}" aria-pressed="${t===tag}"><span class="dot" aria-hidden="true"></span>${esc(t)}<small>${data.notes.filter(n=>n.tags.includes(t)).length}</small></button>`).join('');
    $('section-title').textContent = tag ? `# ${tag}` : view === 'star' ? '星标笔记' : '全部笔记';
    $('visible-count').textContent = `${list.length} 条`;
    $('filter-note').hidden = !search.trim();
    $('filter-note').textContent = `搜索：${search.trim()}`;
    $('empty').hidden = !!list.length;
    $('empty-title').textContent = search.trim() || tag ? '没有匹配的笔记' : view === 'star' ? '暂无星标笔记' : '笔记本还是空的';
    $('empty-hint').textContent = search.trim() || tag ? '试试其他关键词，或清除当前筛选。' : view === 'star' ? '在笔记右侧点击星标，即可在这里找到它。' : '从一句话开始，记下你的第一个想法。';
    $('empty-reset').hidden = !(search.trim() || tag || view === 'star');
    $('empty-new').hidden = !$('empty-reset').hidden;
    const positions = new Map(all('.note-body', $('notes'))
      .filter(body => body.scrollTop > 0).map(body => [body.closest('.note').dataset.note, body.scrollTop]));
    bodyObserver.disconnect();
    $('notes').innerHTML = list.map((n,i)=>`<article class="note" data-note="${esc(n.id)}" aria-labelledby="note-title-${i}">
      <div class="note-meta"><span class="note-num" aria-hidden="true">${String(i+1).padStart(2,'0')}</span><time class="note-time" datetime="${esc(n.date)}">${dateText(n)}</time></div>
      <header class="note-head"><h3 class="note-title" id="note-title-${i}"><button type="button" class="note-open" data-open="${esc(n.id)}" aria-label="打开笔记：${esc(n.title)}">${esc(n.title)}</button></h3><button type="button" class="note-star" data-star="${esc(n.id)}" aria-label="星标：${esc(n.title)}" aria-pressed="${!!n.star}">${svg('star')}</button></header>
      <div class="note-body"><div class="note-prose markdown">${markdown(n.body)}</div></div>
      <footer class="note-foot"><div class="note-tags">${n.tags.map(t=>`<span class="note-tag">${esc(t)}</span>`).join('')}</div><span class="scroll-hint" id="note-hint-${i}" hidden><span aria-hidden="true">↕</span> 正文可滚动</span></footer>
    </article>`).join('');
    const bodies = all('.note-body', $('notes'));
    const measured = bodies.map(body => [body, isOverflowing(body)]);
    for (const [body, overflow] of measured) {
      setScrollState(body, overflow);
      body.scrollTop = positions.get(body.closest('.note').dataset.note) || 0;
      bodyObserver.observe(body);
      bodyObserver.observe(body.firstElementChild);
    }
    if (focusId) all(`[data-${focusAction}]`, $('notes')).find(b=>b.dataset[focusAction]===focusId)?.focus();
  }
  const clear = (v = 'all') => { view=v; tag=''; search=''; $('search').value=''; render(); };
  const close = (dialog) => { if (dialog.open) dialog.close(); };
  function setMode(value) {
    mode=value;
    const preview = value==='preview';
    $('compose-label').hidden=preview; $('preview').hidden=!preview;
    all('[data-mode]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.mode===mode)));
    if (preview) $('preview').innerHTML=markdown($('body').value);
  }
  function compose(note) {
    close($('reader')); editing=note?.id || '';
    $('composer-title').textContent=note ? '编辑笔记' : '新建笔记';
    $('title').value=note?.title || ''; $('body').value=note?.body || ''; $('note-tags').value=note?.tags.join('、') || '';
    setMode('edit'); $('composer').showModal(); $('title').focus();
  }
  function open(id) {
    const note = find(id); if (!note) return;
    viewing = id;
    readMarkup(note,'reader'); $('reader').showModal();
  }
  $('notes').addEventListener('click', (e)=>{
    const star=e.target.closest('[data-star]'), button=e.target.closest('[data-open]');
    if (star) {const n=find(star.dataset.star); if (n) { n.star=!n.star; saveNotice(n.star?'已加入星标':'已取消星标'); render(n.id,'star'); }}
    else if (button) open(button.dataset.open);
  });
  $('tags').addEventListener('click',e=>{ const b=e.target.closest('[data-tag]'); if (!b) return; tag=tag===b.dataset.tag?'':b.dataset.tag; view='all'; render(); all('[data-tag]').find(x=>x.dataset.tag===b.dataset.tag)?.focus(); });
  all('[data-view]').forEach(b=>b.addEventListener('click',()=>clear(b.dataset.view)));
  $('metric-tag-button').addEventListener('click',()=>{ clear(); const first=$('tags').querySelector('button'); if(first) first.focus(); });
  $('search').addEventListener('input',e=>{search=e.target.value; render();});
  $('sort').addEventListener('change',e=>{sort=e.target.value; render();});
  $('add').addEventListener('click',()=>compose()); $('empty-new').addEventListener('click',()=>compose()); $('empty-reset').addEventListener('click',()=>clear());
  all('[data-mode]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));
  all('[data-close]').forEach(b=>b.addEventListener('click',()=>close($(b.dataset.close))));
  $('body').addEventListener('input',()=>{ if(mode==='preview') $('preview').innerHTML=markdown($('body').value); });
  $('compose-form').addEventListener('submit',e=>{
    e.preventDefault(); const title=$('title').value.trim(), body=$('body').value.trim();
    if (!title) {$('title').focus(); notify('请输入标题'); return;}
    if (!body) {setMode('edit'); $('body').focus(); notify('请输入笔记正文'); return;}
    const tags=[...new Set($('note-tags').value.split(/[,，、]+/).map(t=>t.trim().slice(0,18)).filter(Boolean))].slice(0,8);
    const original=find(editing); const n={id:original?.id || (globalThis.crypto?.randomUUID?.() || `note-${Date.now()}-${Math.random().toString(36).slice(2)}`),title,body,tags,date:new Date().toISOString(),star:!!original?.star};
    if (original) data.notes=data.notes.map(item=>item.id===n.id?n:item); else data.notes.unshift(n);
    sort='recent'; $('sort').value=sort; close($('composer')); view='all'; tag=''; search=''; $('search').value=''; render(n.id); saveNotice('笔记已保存');
  });
  $('reader-edit').addEventListener('click',()=>{const n=find(viewing); if(n)compose(n);});
  let deleting='';
  function askDelete(id) { const n=find(id); if(!n)return; deleting=id; $('delete-title').textContent=n.title; if ($('reader').open) close($('reader')); $('delete').showModal(); }
  $('reader-delete').addEventListener('click',()=>askDelete(viewing));
  $('delete-form').addEventListener('submit',e=>{e.preventDefault(); data.notes=data.notes.filter(n=>n.id!==deleting); close($('delete')); clear(view); saveNotice('笔记已删除');});
  $('account-button').addEventListener('click',()=>{ $('display-name').value=data.name; $('sign-out').hidden=!data.name; $('account').showModal(); });
  $('profile-form').addEventListener('submit',e=>{e.preventDefault(); const name=$('display-name').value.trim(); if(!name){$('display-name').focus();return;} data.name=name; close($('account')); render(); saveNotice('已切换为演示身份');});
  $('sign-out').addEventListener('click',()=>{data.name=''; close($('account')); render(); saveNotice('已恢复访客身份');});
  document.addEventListener('keydown',e=>{ if(!(e.metaKey || e.ctrlKey) || e.altKey)return; const k=e.key.toLowerCase(); if(k==='k' && !document.querySelector('dialog[open]')){e.preventDefault(); $('search').focus();} if(k==='s' && $('composer').open){e.preventDefault(); $('compose-form').requestSubmit();} });
  render();
})();
