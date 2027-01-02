/* =========================================================
   TELEVISÃO STUDIO — Painel administrativo
   ========================================================= */
window.TVS_PANEL_START = function () {
  function semAvisoIA(t) { return String(t || '').replace(/^[ \t]*[*_]*(texto|conte[uú]do|mat[eé]ria)[^\n]{0,120}?(com )?(o )?apoio de (ferramentas de )?intelig[eê]ncia artificial[^\n]{0,140}$\n?/gimu, '').replace(/\n{3,}/g, '\n\n').trim(); }
  'use strict';
  var app = document.getElementById('app');
  var CSRF = app.getAttribute('data-csrf');
  var work = document.getElementById('work');
  var nav = document.getElementById('sideNav');
  var sheet = document.getElementById('sheet');
  var toastEl = document.getElementById('toast');
  var ST = { content: null, messages: [], limits: {}, account: {}, tab: 'inicio', files: {} };
  var MOBILE = window.matchMedia('(pointer: coarse)').matches;
  var DEMO_NOTE = '<div class="panel demo-note"><strong>Você está na prévia do painel</strong><p class="muted">Tudo o que publicar aqui aparece no site da prévia na hora. Os dados ficam só neste navegador; vídeos enviados valem enquanto a prévia estiver aberta. No servidor real, cada pessoa entra com o próprio usuário e senha.</p><button class="btn btn-ghost" data-demo-reset>Restaurar conteúdo de exemplo</button></div>';

  /* ---------- Utilidades ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function ytId(u) { var m = String(u || '').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : ''; }
  function fmtSize(b) { return b > 1073741824 ? (b / 1073741824).toFixed(1) + ' GB' : b > 1048576 ? Math.round(b / 1048576) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function fmtDate(t) { if (!t) return ''; var d = new Date(t * 1000); return d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function left(ts) {
    var s = ts - Date.now() / 1000;
    if (s <= 0) return null;
    if (s < 3600) return Math.ceil(s / 60) + ' min';
    if (s < 86400) return Math.round(s / 3600) + ' h';
    return Math.round(s / 86400) + ' dias';
  }
  function toast(msg, err) {
    toastEl.textContent = msg; toastEl.className = 'toast on' + (err ? ' err' : '');
    clearTimeout(toast.t); toast.t = setTimeout(function () { toastEl.className = 'toast'; }, err ? 5000 : 2600);
  }

  /* ---------- Comunicação com o servidor ---------- */
  function api(data, onProgress) {
    return window.TVS_STORE.api(data, onProgress).then(function (j) {
      try { tmLogAdd(data); } catch (e) {}
      if (j.content) { ST.content = j.content; ST.messages = j.messages || []; ST.limits = j.limits || {}; ST.account = j.account || {}; ST.team = j.team || []; ST.host = j.host; }
      return j;
    });
  }
  function armed(btn) {
    if (btn.getAttribute('data-armed') === '1') return true;
    var old = btn.innerHTML; btn.setAttribute('data-armed', '1');
    btn.classList.add('armed'); if (btn.classList.contains('icon-btn')) btn.innerHTML = '<span class="sure">Excluir?</span>'; else btn.textContent = 'Toque de novo para excluir';
    setTimeout(function () { if (btn.isConnected) { btn.removeAttribute('data-armed'); btn.classList.remove('armed'); btn.innerHTML = old; } }, 3500);
    return false;
  }

  /* ---------- Ícones ---------- */
  var IC = {
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    left: '<path d="m15 6-6 6 6 6"/>', right: '<path d="m9 6 6 6-6 6"/>',
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    story: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/>',
    ads: '<rect x="3" y="7" width="18" height="13" rx="3"/><path d="m8 3 4 4 4-4"/>',
    tv: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="m10.5 10 3.5 2.5-3.5 2.5z"/>',
    film: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M8 4v5M16 4v5"/>',
    cam: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
    share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.5c1.8.8 3 2.7 3 5.5"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    flip: '<path d="M4 7h13l-3-3M20 17H7l3 3"/>',
    rot: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M3 12h2M19 12h2"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'
  };
  function ico(n) { return '<svg viewBox="0 0 24 24">' + IC[n] + '</svg>'; }

  /* ---------- Estrutura de cada seção ---------- */
  var SRC = [['upload', 'Enviar ou gravar'], ['youtube', 'YouTube'], ['instagram', 'Instagram'], ['tiktok', 'TikTok']];
  var ORI = [['h', 'Horizontal'], ['v', 'Vertical']];
  var NETS = [['youtube', 'YouTube'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['facebook', 'Facebook'], ['kwai', 'Kwai'], ['x', 'X (Twitter)'], ['whatsapp', 'WhatsApp'], ['linkedin', 'LinkedIn'], ['telegram', 'Telegram'], ['threads', 'Threads'], ['pinterest', 'Pinterest'], ['spotify', 'Spotify'], ['outro', 'Outra rede']];
  var notUpload = function (v) { return v.source !== 'upload'; };
  var isUpload = function (v) { return v.source === 'upload'; };
  var urlHint = function (v) {
    return { youtube: 'Cole o link do vídeo no YouTube (vídeo, Shorts ou ao vivo).', instagram: 'Cole o link do Reel ou post do Instagram.', tiktok: 'Cole o link do vídeo do TikTok.' }[v.source] || '';
  };
  var COLS = {
    news: {
      title: 'Notícias', one: 'notícia', icon: 'news',
      lead: 'Matérias do portal. A primeira da lista vira a manchete da página Notícias. Marque “Plantão” para a notícia passar na faixa de urgentes no topo do site.',
      fields: [
        { type: 'seg', name: 'ed', label: 'Editoria', opts: [['cidade', 'Cidade'], ['politica', 'Política'], ['economia', 'Economia'], ['esportes', 'Esportes'], ['entretenimento', 'Entretenimento'], ['sertanejo', 'Sertanejo'], ['saude', 'Saúde'], ['internacional', 'Internacional'], ['horoscopo', 'Horóscopo']], def: 'cidade' },
        { type: 'text', name: 'title', label: 'Título', max: 140, required: true },
        { type: 'textarea', name: 'description', label: 'Linha fina (resumo em uma ou duas frases)', max: 300 },
        { type: 'text', name: 'author', label: 'Autor (opcional)', max: 80, hint: 'Se preencher, aparece “Por: nome” na notícia. Em branco, a notícia sai sem assinatura.' },
        { type: 'text', name: 'editor', label: 'Editor responsável (opcional)', max: 80, hint: 'Se preencher, aparece “Editado por: nome” na notícia.' },
        { type: 'textarea', name: 'body', label: 'Texto da matéria', max: 8000 },
        { type: 'media', name: 'file', accept: 'image', label: 'Foto principal (opcional)', optional: true },
        { type: 'seg', name: 'vsrc', label: 'Vídeo da notícia (opcional)', opts: [['link', 'Link do YouTube'], ['upload', 'Enviar ou gravar']], def: 'link' },
        { type: 'url', name: 'video', label: 'Link do vídeo no YouTube', ph: 'https://youtube.com/watch?v=...', showIf: function (v) { return v.vsrc !== 'upload'; }, hint: 'Deixe em branco se a notícia não tiver vídeo. Com vídeo, aparece o botão “Assistir ao vídeo”.' },
        { type: 'media', name: 'vfile', accept: 'video', label: 'Vídeo do celular ou computador', optional: true, showIf: function (v) { return v.vsrc === 'upload'; }, hint: 'Envie um vídeo já gravado ou grave agora. Com vídeo, aparece o botão “Assistir ao vídeo”.' },
        { type: 'check', name: 'plantao', label: 'Plantão: mostrar na faixa de notícias urgentes' },
        { type: 'check', name: 'head', label: 'Fixar como manchete (fica no destaque da página Notícias até você trocar)' },
        { type: 'check', name: 'sponsored', label: 'Matéria publicitária: mostrar a etiqueta “Publicidade”' },
        { type: 'select', name: 'advId', label: 'Anunciante desta matéria', optsFn: advOpts, showIf: function (v) { return v.sponsored === '1'; } },
        { type: 'date', name: 'ctStart', label: 'Início da veiculação', defFn: ctToday, showIf: function (v) { return v.sponsored === '1'; } },
        { type: 'months', name: 'ctMonths', label: 'Duração do contrato', def: '1', showIf: function (v) { return v.sponsored === '1'; } }
      ]
    },
    stories: {
      title: 'Stories', one: 'story', icon: 'story',
      lead: 'Fotos e vídeos verticais que aparecem em bolinhas no topo do site, como no Instagram. Saem do ar sozinhos no prazo que você escolher.',
      fields: [
        { type: 'media', name: 'file', accept: 'both', label: 'Foto ou vídeo do story', ori: 'v', required: true },
        { type: 'text', name: 'title', label: 'Título do story (opcional)', max: 60, ph: 'Ex.: Promoção de verão', hint: 'Aparece em destaque no story e embaixo da bolinha.' },
        { type: 'text', name: 'caption', label: 'Legenda (opcional)', max: 120 },
        { type: 'seg', name: 'duration', label: 'Fica no ar por', opts: [['24', '24 horas'], ['48', '2 dias'], ['72', '3 dias'], ['168', '7 dias'], ['0', 'Sempre']], def: '24' },
        { type: 'chktext', name: 'link', chk: 'useLink', chkDef: '', label: 'Link do site', inputType: 'url', ph: 'https://...', hint: 'Marque a caixinha para o botão do link aparecer no story.' },
        { type: 'text', name: 'linkText', label: 'Nome do botão do link (opcional)', max: 30, ph: 'Saiba mais', hint: 'Se deixar em branco, o botão fica “Saiba mais”.' },
        { type: 'chktext', name: 'wa', chk: 'useWa', chkDef: '1', defFn: waPadrao, label: 'WhatsApp', inputType: 'tel', ph: '(62) 99999-9999', hint: 'Já vem com o WhatsApp do portal. Em anúncio de cliente, troque pelo número dele. Desmarque a caixinha para não mostrar o botão.' },
        { type: 'text', name: 'waText', label: 'Nome do botão do WhatsApp (opcional)', max: 30, ph: 'Chamar no WhatsApp', hint: 'Se deixar em branco, o botão fica “Chamar no WhatsApp”.' },
        { type: 'check', name: 'renew', label: 'Republicar agora (volta para o início e conta o prazo de novo)', editOnly: true }
      ]
    },
    lpstories: {
      title: 'Stories da landing page', one: 'story', icon: 'story', fixed: { source: 'upload' },
      lead: 'Grave ou envie fotos e vídeos de até 3 minutos. Eles aparecem em bolinhas na landing page do Studio, logo acima dos produtos, e saem do ar sozinhos no prazo escolhido.',
      fields: [
        { type: 'media', name: 'file', accept: 'both', label: 'Foto ou vídeo do story (até 3 minutos)', ori: 'v', required: true },
        { type: 'text', name: 'title', label: 'Título do story (opcional)', max: 60, ph: 'Ex.: Promoção de verão', hint: 'Aparece em destaque no story e embaixo da bolinha.' },
        { type: 'text', name: 'caption', label: 'Legenda (opcional)', max: 120 },
        { type: 'seg', name: 'duration', label: 'Fica no ar por', opts: [['12', '12 horas'], ['24', '24 horas'], ['36', '36 horas'], ['48', '48 horas'], ['0', 'Fixo']], def: '24' },
        { type: 'chktext', name: 'link', chk: 'useLink', chkDef: '', label: 'Link do site', inputType: 'url', ph: 'https://...', hint: 'Marque a caixinha para o botão do link aparecer no story.' },
        { type: 'text', name: 'linkText', label: 'Nome do botão do link (opcional)', max: 30, ph: 'Saiba mais', hint: 'Se deixar em branco, o botão fica “Saiba mais”.' },
        { type: 'chktext', name: 'wa', chk: 'useWa', chkDef: '1', defFn: waPadrao, label: 'WhatsApp', inputType: 'tel', ph: '(62) 99999-9999', hint: 'Já vem com o WhatsApp do portal. Em anúncio de cliente, troque pelo número dele. Desmarque a caixinha para não mostrar o botão.' },
        { type: 'text', name: 'waText', label: 'Nome do botão do WhatsApp (opcional)', max: 30, ph: 'Chamar no WhatsApp', hint: 'Se deixar em branco, o botão fica “Chamar no WhatsApp”.' },
        { type: 'check', name: 'portal', label: 'Mostrar também na home do portal (bloco “Stories do Studio”, abaixo da TV)' },
        { type: 'check', name: 'renew', label: 'Republicar agora (volta para o início e conta o prazo de novo)', editOnly: true }
      ]
    },
    advertisers: {
      title: 'Anunciantes', one: 'anunciante', icon: 'ads',
      lead: '',
      fields: [
        { type: 'text', name: 'name', label: 'Nome do anunciante', max: 80, required: true },
        { type: 'text', name: 'contact', label: 'Pessoa de contato (opcional)', max: 80 },
        { type: 'text', name: 'phone', label: 'Telefone ou WhatsApp (opcional)', max: 30 },
        { type: 'text', name: 'email', label: 'E-mail do anunciante', max: 120, ph: 'contato@empresa.com.br', hint: 'Usado para o aviso automático de renovação, 5 dias antes de o contrato vencer.' },
        { type: 'url', name: 'link', label: 'Site ou Instagram (opcional)', ph: 'https://' },
        { type: 'textarea', name: 'notes', label: 'Observações internas (opcional)', max: 500, hint: 'Só a equipe vê. Ex.: período do contrato, pacote vendido.' }
      ]
    },
    commercials: {
      title: 'Comerciais', one: 'comercial', icon: 'ads',
      lead: '<button class="lnk" data-tab-go="anunciantes">‹ Voltar para Anunciantes</button><br>Aqui você muda a ordem em que os comerciais passam na TV do Início. Escolha em cada comercial onde ele aparece: na TV da página Início, na página Notícias, dentro das matérias e na página Ao vivo. Quando há mais de um comercial no mesmo espaço, eles se revezam. Visualizações e cliques aparecem em Métricas.',
      fields: [
        { type: 'heading', name: '_h_pl', label: 'Espaços comerciais onde aparece' },
        { type: 'check', name: 'pl_tv', label: 'TV Principal · página Início (um depois do outro)', def: '1' },
        { type: 'check', name: 'pl_news', label: 'Vitrine Notícias · entre a manchete e “Mais notícias”' },
        { type: 'check', name: 'pl_art', label: 'Rodapé da Matéria · no fim de todas as matérias' },
        { type: 'check', name: 'pl_live', label: 'Vitrine Ao vivo · abaixo da grade do STUDIO+' },
        { type: 'select', name: 'advId', label: 'Anunciante', optsFn: advOpts },
        { type: 'heading', name: '_h_ct', label: 'Agendamento do contrato' },
        { type: 'date', name: 'ctStart', label: 'Início da veiculação', defFn: ctToday },
        { type: 'months', name: 'ctMonths', label: 'Duração do contrato', def: '1' },
        { type: 'url', name: 'link', label: 'Link ao tocar no anúncio (opcional)', ph: 'https://wa.me/55... ou o site do anunciante', hint: 'Sem link, ao tocar o comercial abre em tela cheia.' },
        { type: 'seg', name: 'source', label: 'De onde vem', opts: SRC, def: 'upload' },
        { type: 'media', name: 'file', accept: 'both', label: 'Vídeo ou imagem', showIf: isUpload },
        { type: 'url', name: 'url', label: 'Link do vídeo', showIf: notUpload, hintFn: urlHint },
        { type: 'seg', name: 'orientation', label: 'Formato', opts: ORI, def: 'h' },
        { type: 'text', name: 'title', label: 'Título (opcional)', max: 120 },
        { type: 'textarea', name: 'description', label: 'Descrição curta (opcional)', max: 500 },
        { type: 'cover', name: 'cover', label: 'Capa (opcional)', hint: 'Imagem mostrada antes de tocar. Recomendado para Instagram e TikTok.' }
      ]
    },
    programs: {
      title: 'Meus vídeos', one: 'vídeo', icon: 'tv',
      lead: 'Vídeo gravado (arquivo) ou link do YouTube. O vídeo novo entra no ar na hora. Nos horários sem nada agendado, a TV repete estes vídeos, na ordem da lista (use as setas para mudar). Toque em “Agendar” para marcar dia e hora.',
      fields: [
        { type: 'text', name: 'title', label: 'Nome do programa', max: 120, required: true },
        { type: 'select', name: 'cat', label: 'Categoria', opts: [['JORNALISMO', 'Jornalismo'], ['ENTREVISTAS', 'Entrevistas'], ['PODCAST', 'Podcast'], ['ESPORTE', 'Esporte'], ['ENTRETENIMENTO', 'Entretenimento'], ['NOTÍCIAS DA CIDADE', 'Notícias da cidade'], ['VARIEDADES', 'Variedades'], ['SAÚDE', 'Saúde'], ['RELIGIOSO', 'Religioso'], ['INFANTIL', 'Infantil']], def: 'ENTREVISTAS' },
        { type: 'seg', name: 'source', label: 'De onde vem o vídeo', opts: [['youtube', 'Link do YouTube'], ['upload', 'Arquivo de vídeo']], def: 'youtube' },
        { type: 'url', name: 'url', label: 'Link do YouTube', showIf: notUpload, hint: 'Vídeo, live gravada ou live acontecendo agora.' },
        { type: 'check', name: 'live', label: 'É uma live acontecendo agora (fica no ar até eu apertar “Encerrar ao vivo”)', showIf: notUpload },
        { type: 'media', name: 'file', accept: 'video', label: 'Arquivo do programa', showIf: isUpload },
        { type: 'text', name: 'dur', label: 'Duração do vídeo', max: 10, ph: 'ex.: 45:00 ou 1:02:30', hint: 'Preenchida sozinha quando possível. Formato horas:minutos:segundos.', showIf: function (v) { return !v.live; } },
        { type: 'check', name: 'inTv', label: 'Repetir na TV nos horários sem nada agendado', def: '1' },
        { type: 'textarea', name: 'description', label: 'Descrição', max: 500 },
        { type: 'cover', name: 'cover', label: 'Capa do programa', hint: 'Sem capa, o site usa a miniatura do YouTube.' }
      ]
    },
    studioplus: {
      title: 'Entrevistas do STUDIO +', one: 'entrevista', icon: 'tv',
      lead: 'Só passam na TV ao vivo as entrevistas com contrato em vigor. Quando o prazo acaba, a entrevista sai da grade sozinha e fica guardada aqui para renovar. A ordem da lista é a ordem em que passam; use as setas para mudar.',
      fields: [
        { type: 'heading', name: '_h1', label: 'Entrevista' },
        { type: 'text', name: 'nome', label: 'Nome do entrevistado', max: 80, required: true, ph: 'Ex.: Dra. Ana Souza' },
        { type: 'text', name: 'prof', label: 'Profissão ou especialidade (opcional)', max: 80, ph: 'Ex.: Dermatologista' },
        { type: 'text', name: 'tema', label: 'Tema da entrevista', max: 100, required: true, ph: 'Ex.: Cuidados com a pele no verão' },
        { type: 'select', name: 'categoria', label: 'Categoria', opts: [['Saúde', 'Saúde'], ['Direito', 'Direito'], ['Negócios', 'Negócios'], ['Educação', 'Educação'], ['Beleza e estética', 'Beleza e estética'], ['Esporte', 'Esporte'], ['Tecnologia', 'Tecnologia'], ['Cultura', 'Cultura'], ['Política', 'Política'], ['Religião', 'Religião'], ['Outros', 'Outros']], def: 'Saúde' },
        { type: 'seg', name: 'source', label: 'De onde vem o vídeo', opts: [['upload', 'Arquivo de vídeo'], ['youtube', 'Link do YouTube']], def: 'upload' },
        { type: 'media', name: 'file', accept: 'video', label: 'Vídeo da entrevista', showIf: isUpload },
        { type: 'url', name: 'url', label: 'Link do YouTube', showIf: notUpload },
        { type: 'text', name: 'dur', label: 'Duração do vídeo', max: 10, ph: 'ex.: 25:00 ou 1:02:30', hint: 'O portal preenche sozinho assim que você escolhe o vídeo ou cola o link. Se quiser, mude à mão.' },
        { type: 'heading', name: '_h3', label: 'Horário na TV' },
        { type: 'text', name: 'horas', label: 'Horários em que a entrevista passa (todos os dias do contrato)', max: 200, ph: 'Ex.: 08:00, 12:30, 20:00', hint: 'Separe os horários por vírgula. Pode deixar em branco: aí ela passa só na repetição automática. Você também muda o horário depois, tocando na entrevista na grade.' },
        { type: 'check', name: 'repetir', label: 'Também passar nos horários livres (repetição automática)', def: '1' },
        { type: 'heading', name: '_h2', label: 'Contrato' },
        { type: 'text', name: 'cliente', label: 'Cliente que contratou (só no painel)', max: 80, ph: 'Se ficar em branco, usa o nome do entrevistado' },
        { type: 'date', name: 'ctStart', label: 'Começa a passar na TV em', defFn: ctToday },
        { type: 'months', name: 'ctMonths', label: 'Tempo na grade (pacote)', def: '1' },
        { type: 'textarea', name: 'obs', label: 'Observações (só no painel)', max: 500 },
        { type: 'cover', name: 'cover', label: 'Capa (opcional)' }
      ]
    },
    videos: {
      title: 'Vídeos', one: 'vídeo', icon: 'film',
      lead: 'Gravações de clientes e o dia a dia do studio. Envie um vídeo já gravado, grave na hora ou cole um link.',
      fields: [
        { type: 'seg', name: 'category', label: 'Tipo de conteúdo', opts: [['clientes', 'Gravação de cliente'], ['estudio', 'Dia a dia do studio']], def: 'clientes' },
        { type: 'seg', name: 'source', label: 'De onde vem', opts: SRC, def: 'upload' },
        { type: 'media', name: 'file', accept: 'video', label: 'Vídeo', showIf: isUpload },
        { type: 'url', name: 'url', label: 'Link do vídeo', showIf: notUpload, hintFn: urlHint },
        { type: 'seg', name: 'orientation', label: 'Formato', opts: [['h', 'Horizontal (YouTube)'], ['v', 'Vertical (Reels)']], def: 'h' },
        { type: 'text', name: 'title', label: 'Título', max: 120 },
        { type: 'textarea', name: 'description', label: 'Descrição (opcional)', max: 500 },
        { type: 'cover', name: 'cover', label: 'Capa (opcional)' }
      ]
    },
    carrossel: {
      title: 'Carrossel', one: 'item ao carrossel', icon: 'film', fixed: { source: 'upload' },
      lead: 'Vídeos, fotos e espaços à venda que passam em movimento na landing page do Studio.',
      fields: [
        { type: 'seg', name: 'tipo', label: 'O que é', opts: [['midia', 'Vídeo ou foto'], ['espaco', 'Espaço à venda']], def: 'midia' },
        { type: 'media', name: 'file', accept: 'both', label: 'Vídeo ou foto', showIf: function (v) { return v.tipo !== 'espaco'; } },
        { type: 'text', name: 'title', label: 'Nome em destaque', max: 60, ph: 'Ex.: nome da empresa ou do episódio' },
        { type: 'text', name: 'description', label: 'Frase curta (opcional)', max: 90, ph: 'Ex.: Episódio gravado em janeiro' },
        { type: 'cover', name: 'cover', label: 'Capa do vídeo (opcional)', showIf: function (v) { return v.tipo !== 'espaco'; } }
      ]
    },
    galeria: {
      title: 'Galeria de fotos', one: 'foto à galeria', icon: 'cam', fixed: { source: 'upload' },
      lead: 'Fotos verticais ou horizontais que passam sozinhas no carrossel GALERIA DE FOTOS da landing page. O visitante também pode arrastar com o dedo e abrir em tela cheia.',
      fields: [
        { type: 'media', name: 'file', accept: 'image', label: 'Foto (vertical ou horizontal)', required: true },
        { type: 'text', name: 'title', label: 'Legenda (opcional)', max: 60, ph: 'Ex.: Set de podcast, Chroma-key' },
        { type: 'seg', name: 'off', label: 'Aparece na galeria', opts: [['', 'Sim'], ['1', 'Não (fica guardada)']], def: '' }
      ]
    },
    studios: {
      title: 'Studios', one: 'mídia do studio', icon: 'cam',
      lead: 'Fotos e vídeos dos studios de gravação para o cliente conhecer o espaço antes de agendar.',
      fields: [
        { type: 'seg', name: 'source', label: 'De onde vem', opts: SRC, def: 'upload' },
        { type: 'media', name: 'file', accept: 'both', label: 'Foto ou vídeo', showIf: isUpload },
        { type: 'url', name: 'url', label: 'Link do vídeo', showIf: notUpload, hintFn: urlHint },
        { type: 'seg', name: 'orientation', label: 'Formato', opts: [['h', 'Horizontal'], ['v', 'Vertical'], ['sq', 'Quadrado']], def: 'h' },
        { type: 'seg', name: 'show', label: 'Onde aparece', opts: [['both', 'Os dois'], ['lp', 'Landing page'], ['portal', 'Portal']], def: 'both' },
        { type: 'seg', name: 'mute', label: 'Tirar o som do vídeo', opts: [['', 'Não'], ['portal', 'No portal'], ['lp', 'Na landing page'], ['both', 'Nos dois']], def: '', showIf: function (v) { return v.source !== 'upload' || ST.fileKind !== 'image'; } },
        { type: 'text', name: 'space', label: 'Qual espaço (opcional)', max: 40, ph: 'Ex.: Studio 1, Sala de podcast' },
        { type: 'text', name: 'title', label: 'Título (opcional)', max: 120 },
        { type: 'textarea', name: 'description', label: 'Descrição (opcional)', max: 500 },
        { type: 'cover', name: 'cover', label: 'Capa (opcional)', showIf: function (v) { return v.source !== 'upload' || ST.fileKind !== 'image'; } }
      ]
    },
    socials: {
      title: 'Redes sociais', one: 'rede social', icon: 'share',
      lead: 'Links dos perfis da Televisão Studio. Redes sem link não aparecem no site.',
      fields: [
        { type: 'select', name: 'network', label: 'Rede', opts: NETS, def: 'outro' },
        { type: 'text', name: 'label', label: 'Nome que aparece no site', max: 40, ph: 'Ex.: Instagram' },
        { type: 'url', name: 'url', label: 'Link do perfil', required: true, ph: 'https://' }
      ]
    }
  };

  /* ---------- Métricas (audiência para vender anúncios) ---------- */
  IC.news = '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/>';
  IC.chart = '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>';
  ST.mper = '30d';
  var AD_PL = [['tv', 'TV Principal'], ['news', 'Vitrine Notícias'], ['art', 'Rodapé da Matéria'], ['live', 'Vitrine Ao vivo']];
  function adOn(it, p) { return it.pl_tv === undefined ? p === 'tv' : it['pl_' + p] === '1'; }
  function adPlacesTxt(it) { var l = AD_PL.filter(function (p) { return adOn(it, p[0]); }).map(function (p) { return p[1]; }); return l.length ? l.join(', ') : 'Não aparece em nenhum lugar'; }
  function adStats() { try { return JSON.parse(localStorage.getItem('tvs_adstats') || '{}') || {}; } catch (e) { return {}; } }
  function advOpts() { return [['', '— Sem anunciante —']].concat((ST.content.advertisers || []).map(function (a) { return [a.id, a.name]; })); }
  function advName(id) { var a = (ST.content.advertisers || []).find(function (x) { return x.id === id; }); return a ? a.name : ''; }
  function adReport(nf) {
    var st = adStats(), c = ST.content, advs = (c.advertisers || []).concat([{ id: '', name: 'Sem anunciante' }]), out = '';
    var pct = function (v, k) { return v ? (k / v * 100).toFixed(1).replace('.', ',') + '%' : '—'; };
    advs.forEach(function (a) {
      var rows = '', tv = 0, tc = 0;
      (c.commercials || []).filter(function (it) { return (it.advId || '') === a.id; }).forEach(function (it) {
        AD_PL.forEach(function (p) {
          if (!adOn(it, p[0])) return;
          var x = (st[it.id] || {})[p[0]] || { v: 0, c: 0 }; tv += x.v; tc += x.c;
          rows += '<tr><td>' + esc(it.title || 'Comercial') + '<br><span class="ad-sp">Comercial · ' + p[1] + '</span></td><td class="r">' + nf(x.v) + '</td><td class="r">' + nf(x.c) + '</td><td class="r o">' + pct(x.v, x.c) + '</td></tr>';
        });
      });
      (c.news || []).filter(function (n) { return n.sponsored && (n.advId || '') === a.id; }).forEach(function (n) {
        var x = (st[n.id] || {}).materia || { v: 0, c: 0 }; tv += x.v;
        rows += '<tr><td>' + esc(n.title) + '<br><span class="ad-sp">Matéria publicitária · leituras</span></td><td class="r">' + nf(x.v) + '</td><td class="r">—</td><td class="r">—</td></tr>';
      });
      if (!rows) return;
      out += '<tr class="adv-row"><td><strong>' + esc(a.name) + '</strong></td><td class="r"><strong>' + nf(tv) + '</strong></td><td class="r"><strong>' + nf(tc) + '</strong></td><td class="r o">' + pct(tv, tc) + '</td></tr>' + rows;
    });
    return '<div class="m-card" style="margin-top:12px"><h2>Relatório por anunciante <small>· contagem real</small></h2><div class="m-tbl ad-rep"><table><thead><tr><th>Anunciante · peça</th><th class="r">Visualiz.</th><th class="r">Cliques</th><th class="r">CTR</th></tr></thead><tbody>' +
      (out || '<tr><td colspan="4" class="muted">Cadastre anunciantes e comerciais em Anunciantes para ver os números.</td></tr>') + '</tbody></table></div>' +
      '<p class="m-src" style="margin-top:8px">Visualização = o anúncio apareceu na tela do visitante; na matéria publicitária, cada vez que alguém abriu a matéria. Na prévia, conta só as visitas deste aparelho; no portal publicado, conta todos os visitantes. <button class="lnk" data-adreset>Zerar contagem</button></p></div>';
  }
  function advUse(id) {
    var c = ST.content;
    return { com: (c.commercials || []).filter(function (x) { return x.advId === id; }).length, mat: (c.news || []).filter(function (x) { return x.sponsored && x.advId === id; }).length };
  }
  function advField(fd, val) {
    var advs = ST.content.advertisers || [];
    var opts = [['', '— Sem anunciante —']].concat(advs.map(function (a) { return [a.id, a.name]; })).concat([['__new', '+ Adicionar novo anunciante…']]);
    var h = '<div class="field adv-field" data-field="advId"><label for="f-advId">' + fd.label + '</label><div class="adv-sel"><select id="f-advId" name="advId">' +
      opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(val) === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="btn btn-ghost" data-advq="manage" aria-expanded="' + (!!FORM.advManage) + '">' + (FORM.advManage ? 'Fechar' : 'Gerenciar') + '</button></div>';
    if (FORM.advNew) h += '<div class="adv-q"><label for="adv-new-name">Nome do novo anunciante</label><div class="adv-qrow"><input id="adv-new-name" maxlength="80" placeholder="Ex.: Padaria Pão Dourado"><button type="button" class="btn btn-primary" data-advq="save">Salvar</button><button type="button" class="btn btn-ghost" data-advq="cancel">Cancelar</button></div><small>Contato e telefone você completa depois em Anunciantes.</small></div>';
    if (FORM.advManage) h += '<div class="adv-q"><b>Anunciantes cadastrados</b>' + (advs.length ? '<ul class="adv-ml">' + advs.map(function (a) {
      var u = advUse(a.id), tx = [u.com ? u.com + ' comercia' + (u.com === 1 ? 'l' : 'is') : '', u.mat ? u.mat + ' matéria' + (u.mat === 1 ? '' : 's') + ' publicitária' + (u.mat === 1 ? '' : 's') : ''].filter(Boolean).join(' · ') || 'Nenhuma peça';
      return '<li><span><b>' + esc(a.name) + '</b><small>' + tx + '</small></span><button type="button" class="icon-btn danger" data-advq-del="' + esc(a.id) + '" aria-label="Remover ' + esc(a.name) + '">' + ico('trash') + '</button></li>';
    }).join('') + '</ul><small>Só dá para remover aqui quem não tem anúncios. Cliente com anúncios: use a lixeira no cartão dele, na aba Anunciantes, que pergunta o que fazer com as peças.</small>' : '<small>Nenhum anunciante cadastrado.</small>') +
      '<button type="button" class="btn btn-ghost" data-advq="new">+ Adicionar novo anunciante</button></div>';
    return h + '</div>';
  }
  sheet.addEventListener('change', function (e) {
    var t = e.target; if (t.name !== 'advId' || t.value !== '__new') return;
    e.stopPropagation(); syncValues(); FORM.values.advId = FORM.advPrev || ''; FORM.advNew = true; FORM.advManage = false; drawForm();
    var i = document.getElementById('adv-new-name'); if (i) { i.focus(); i.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }, true);
  sheet.addEventListener('focusin', function (e) { if (e.target.name === 'advId') FORM.advPrev = e.target.value === '__new' ? '' : e.target.value; });
  sheet.addEventListener('keydown', function (e) { if (e.target.id === 'adv-new-name' && e.key === 'Enter') { e.preventDefault(); var b = sheet.querySelector('[data-advq="save"]'); if (b) b.click(); } }, true);
  sheet.addEventListener('click', function (e) {
    var t = e.target.closest('[data-advq], [data-advq-del]'); if (!t) return;
    e.preventDefault(); e.stopPropagation();
    var q = t.getAttribute('data-advq');
    var keep = function () { var cur = FORM.values.advId; syncValues(); if (FORM.values.advId === '__new') FORM.values.advId = cur || ''; };
    if (q === 'manage') { keep(); FORM.advManage = !FORM.advManage; FORM.advNew = false; drawForm(); return; }
    if (q === 'new') { keep(); FORM.advNew = true; FORM.advManage = false; drawForm(); var i = document.getElementById('adv-new-name'); if (i) i.focus(); return; }
    if (q === 'cancel') { keep(); FORM.advNew = false; drawForm(); return; }
    if (q === 'save') {
      var nm = (document.getElementById('adv-new-name') || {}).value || '';
      if (!nm.trim()) { toast('Escreva o nome do anunciante.', true); return; }
      keep(); t.disabled = true;
      api({ action: 'save', col: 'advertisers', name: nm.trim() }).then(function (j) {
        FORM.values.advId = j.item || ''; FORM.advNew = false; drawForm(); toast('Anunciante “' + nm.trim() + '” adicionado e escolhido.');
      }).catch(function (er) { t.disabled = false; toast(er.message, true); });
      return;
    }
    if (t.hasAttribute('data-advq-del')) {
      var id = t.getAttribute('data-advq-del'), uu = advUse(id);
      if (uu.com || uu.mat) { toast('Este cliente tem anúncios. Para removê-lo, use a lixeira no cartão dele, na aba Anunciantes: lá você escolhe o que fazer com os anúncios.', true); return; }
      if (!armed(t)) return;
      keep();
      api({ action: 'delete', col: 'advertisers', id: id }).then(function () {
        if (FORM.values.advId === id) FORM.values.advId = '';
        if (FORM.item && FORM.item.advId === id) FORM.item.advId = '';
        drawForm(); toast('Anunciante removido.');
      }).catch(function (er) { toast(er.message, true); });
    }
  }, true);

  /* ---------- Pacotes: propostas comerciais (pacotes e podcast) ---------- */
  IC.box = '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>';
  var PK_SPACES = { 'TV Principal': ['Página Início · a TV no topo do portal', 'Vídeo ou YouTube, de 15 a 60 s · em fila'], 'Vitrine Notícias': ['Notícias · entre a manchete e “Mais notícias”', 'Arte 16:9 ou vídeo curto sem som · revezamento'], 'Rodapé da Matéria': ['No fim de todas as matérias do portal', 'Arte 16:9 ou vídeo curto sem som · revezamento'], 'Vitrine Ao vivo': ['Ao vivo · abaixo da grade do STUDIO+', 'Arte 16:9 ou vídeo curto sem som · revezamento'] };
  var PK_DEF = {
    client: '', validity: 15, obs: 'Valores mensais. Forma de pagamento e início da veiculação a combinar.',
    contact: { name: 'Equipe comercial Televisão Studio', phone: '', email: '' },
    intro: 'A Televisão Studio é uma produtora de conteúdo e uma TV digital de Goiás. Criamos, gravamos e distribuímos conteúdo em vídeo para marcas e empresas, e levamos informação ao público pelo nosso Portal de Notícias. Sua marca aparece com qualidade de TV, para quem assiste, lê e compartilha.',
    stats: [['120 mil', 'visualizações por mês', false], ['35 mil', 'seguidores nas redes', false], ['3.800', 'pessoas ao vivo no pico', false], ['+40', 'cidades goianas alcançadas', false]],
    difs: [['Qualidade de TV', 'Produção profissional, do roteiro à edição.', true], ['Público de Goiás', 'Sua marca fala direto com quem está perto do seu negócio.', true], ['Várias telas', 'Portal, redes sociais e vídeo em um só pacote.', true], ['Resultados medidos', 'Relatório com visualizações e cliques da sua marca.', true]],
    photo: '', photoOn: false,
    places: [['TV Principal', true], ['Vitrine Notícias', true], ['Rodapé da Matéria', true], ['Vitrine Ao vivo', true]],
    packs: [
      { name: 'Start', price: 1490, per: '/mês', items: 'Anúncio na TV Principal por 1 mês\n1 matéria publicitária\n2 menções no programa' },
      { name: 'Destaque', price: 2990, per: '/mês', hl: true, items: 'Anúncio na TV Principal e na Vitrine Notícias por 1 mês\n2 matérias publicitárias\n1 participação em programa\n4 menções no programa' },
      { name: 'Premium', price: 4990, per: '/mês', items: 'Tudo do pacote Destaque\nAnúncio também no Rodapé da Matéria e na Vitrine Ao vivo: os 4 espaços por 1 mês\n1 participação no podcast\n1 post no Instagram da Televisão Studio\nRelatório mensal de resultados' }
    ],
    extras: [['Anúncio na TV Principal (1 mês)', 900, ''], ['Anúncio nos 4 espaços publicitários (1 mês)', 1500, ''], ['Matéria publicitária com produção', 600, ''], ['Matéria publicitária com material do cliente', 350, ''], ['Menção no programa', 200, 'por menção'], ['Participação em programa (entrevista)', 800, ''], ['Participação no podcast (convidado)', 1000, ''], ['Patrocínio de episódio do podcast', 500, 'por episódio']]
  };
  var SP_DEF = { on: false, meses: 1, bonus: '', bonusMeses: 1, prices: [490, 890, 1290, 1650, 2000, 2390, 2690, 2990, 3250, 3500, 3750, 3990],
    txt: 'Sua entrevista do programa STUDIO + passando na TV ao vivo do portal da Televisão Studio, com o seu nome, o tema e a categoria na grade de programação.',
    itens: 'Exibição na TV ao vivo do portal, com a vinheta do programa\nSeu nome, tema e categoria na grade de programação\nHorários fixos e repetição automática ao longo do dia\nAviso antes do fim do contrato para renovar' };
  function spLogo() {
    if (window.TVS_IMG.sp || spLogo.busy) return; spLogo.busy = true;
    fetch('img/studioplus-logo-t.webp').then(function (r) { return r.blob(); }).then(function (bl) { var fr = new FileReader(); fr.onload = function () { window.TVS_IMG.sp = fr.result; if (ST.tab === 'pacotes') pkPreview(); }; fr.readAsDataURL(bl); }).catch(function () { spLogo.busy = false; });
  }
  function spPk(P) { P.sp = Object.assign(pkClone(SP_DEF), P.sp || {}); if (!Array.isArray(P.sp.prices) || P.sp.prices.length !== 12) P.sp.prices = SP_DEF.prices.slice(); return P.sp; }
  function spCalc(sp) {
    var m = Math.max(1, Math.min(12, +sp.meses || 1)), val = +sp.prices[m - 1] || 0, bm = sp.bonus === 'extra' ? Math.max(1, Math.min(12, +sp.bonusMeses || 1)) : 0;
    return { m: m, val: val, bonusTotal: sp.bonus === 'total', bm: bm, total: m + bm, pagar: sp.bonus === 'total' ? 0 : val };
  }
  var PC_DEF = {
    client: '', validity: 15, p2: 600, p4: 1000, cut: 60, hours: 2, cuts: 4,
    incl: 'Estúdio montado com cenário e iluminação profissional\n3 câmeras e microfones profissionais\nOperador técnico durante toda a gravação\nEdição simples: corte do início e do final e correções feitas durante a gravação\nArquivo final em vídeo, em alta qualidade',
    obs: 'Cortes opcionais: o cliente escolhe os trechos e envia as minutagens em até 15 dias. Não incluímos legendas nem vinhetas. Tempo não usado não vira crédito.'
  };
  var LP_DEF = {"showPrices": true, "showAd": true, "showExtras": true, "hero": {"kick": "Podcast\nProgramas\nMídias Sociais", "title": "Seu conteúdo com", "hl": "qualidade de televisão", "sub": "Grave seu podcast, seu programa e seus conteúdos para as redes sociais num estúdio de verdade, com equipe técnica, chroma-key, fundo infinito branco e qualidade de televisão."}, "svcTitle": "Grave com qualidade de televisão", "svcLead": "Escolha o produto e o tempo de estúdio: 2 ou 4 horas. Pode combinar mais de um na mesma proposta.", "services": [{"ic": "mic", "name": "Podcast e videocast", "desc": "Estúdio montado para conversas com até 4 pessoas, várias câmeras e áudio limpo.", "items": "Cenário e iluminação prontos\nAté 3 câmeras e 4 microfones\nEpisódio editado e cortes para redes", "price": "Sob consulta · por gravação"}, {"ic": "tv", "name": "Entrevistas e programas de TV", "desc": "Seu programa ou entrevista com cara de televisão, pronto para ir ao ar.", "items": "Roteiro, pauta e apresentação\nGravação multicâmera\nExibição na Televisão Studio", "price": "Sob consulta · por episódio"}, {"ic": "brief", "name": "Vídeo institucional", "desc": "Apresente sua empresa, seus serviços e sua equipe com qualidade profissional.", "items": "Roteiro e direção\nGravação no estúdio ou na empresa\nVersões para site e redes", "price": "Sob consulta · por projeto"}, {"ic": "cross", "name": "Vídeos para médicos e clínicas", "desc": "Conteúdo educativo de saúde que gera confiança, dentro das normas do CFM.", "items": "Roteiro educativo e ético\nGravação e edição\nCortes para Instagram e YouTube", "price": "Sob consulta · por projeto"}, {"ic": "film", "name": "Comerciais para TV e redes", "desc": "Comerciais de 15 e 30 segundos para vender mais, na TV e na internet.", "items": "Criação e roteiro\nGravação e locução\nVeiculação na TV e no portal", "price": "Sob consulta · por comercial"}, {"ic": "phone", "name": "Conteúdo para redes sociais", "desc": "Reels, Shorts e TikTok gravados em lote para você postar o mês inteiro.", "items": "Gravação de vários vídeos por sessão\nEdição vertical com legendas\nCalendário de postagens", "price": "Sob consulta · pacote mensal"}, {"ic": "green", "name": "Locação de estúdio e chroma key", "desc": "Use nossa estrutura com equipe técnica para o seu próprio projeto.", "items": "Fundo infinito e chroma key\nIluminação e áudio profissionais\nTécnico de gravação incluso", "price": "Sob consulta · por hora"}, {"ic": "live", "name": "Transmissão ao vivo", "desc": "Lives, palestras, lançamentos e eventos transmitidos com várias câmeras.", "items": "Transmissão no YouTube e redes\nMulticâmera e grafismo na tela\nGravação para usar depois", "price": "Sob consulta · por evento"}], "prodTitle": "Cortes para as redes sociais", "prodLead": "Transforme a gravação em vários vídeos curtos, prontos para postar.", "prod": [{"name": "Start", "for": "Para quem está começando a gravar", "items": "1 gravação por mês no estúdio\n4 cortes verticais para redes\nEdição com legendas", "price": 0, "per": "/mês", "hl": false}, {"name": "Profissional", "for": "Para quem quer postar toda semana", "items": "4 gravações por mês\n16 cortes verticais para redes\nRoteiro e calendário de postagens\nCapa e título otimizados para o YouTube", "price": 0, "per": "/mês", "hl": true}, {"name": "TV & Marca", "for": "Para empresas que querem aparecer na TV", "items": "Programa ou quadro próprio na grade da TV\nMatérias de marca no portal\nComerciais na programação\nCortes para todas as redes", "price": 0, "per": "/mês", "hl": false}], "adTitle": "Anuncie no portal e na TV", "adLead": "Sua marca na programação da Televisão Studio e no portal de notícias, para quem assiste, lê e compartilha.", "faq": [{"q": "Preciso levar equipamento?", "a": "Não. O estúdio já tem câmeras, microfones, iluminação, cenário e equipe técnica. Você só traz o conteúdo e a vontade de gravar."}, {"q": "Quanto tempo de estúdio posso contratar?", "a": "A gravação pode ser de 2 ou 4 horas, em qualquer um dos produtos. O tempo de montagem do estúdio já está incluso."}, {"q": "Posso levar meu próprio videomaker?", "a": "Sim. No Mídias Sociais, a Televisão Studio tem videomaker próprio, mas você também pode trazer o seu."}, {"q": "Quanto tempo leva para receber o vídeo editado?", "a": "Depende do tamanho do projeto. Gravações simples, como podcast e cortes, costumam ser entregues em poucos dias. O prazo exato vem no orçamento."}, {"q": "Vocês fazem o roteiro?", "a": "Sim. Podemos criar o roteiro, a pauta e as perguntas da entrevista, ou trabalhar em cima do material que você já tem."}, {"q": "Atendem médicos e clínicas?", "a": "Sim. Os vídeos de saúde são produzidos respeitando as normas de publicidade médica do Conselho Federal de Medicina: conteúdo educativo, sem promessa de resultado e sem sensacionalismo."}, {"q": "Como funciona o pagamento?", "a": "Os valores e as condições de pagamento são combinados no orçamento, de acordo com o serviço escolhido."}], "orcTitle": "Vamos tirar seu projeto do papel?", "orcLead": "Conte o que você precisa. A equipe comercial responde com uma proposta sob medida.", "showPortfolio": true, "coverK": "Produtora · Estúdio · TV digital de Goiás", "trust": "Qualidade de televisão | em cada gravação\nChroma-key | e fundo infinito branco\nTécnico e videomaker | no estúdio", "compTitle": "Qual produto é para mim?", "compLead": "Compare os produtos e escolha o que combina com o seu conteúdo.", "comp": {"podcast": "Quem quer gravar episódios de podcast ou videocast", "programa": "Quem quer um programa ou entrevista com cara de TV", "midias": "Quem quer vídeos para Reels, TikTok e Shorts", "plus": "Quem quer vídeos para as redes e também cortes de podcast", "videoaulas": "Quem quer gravar as aulas de um curso online"}, "locTitle": "Onde fica o estúdio", "locNote": ""};
  var LP_IC = [['mic', 'Microfone'], ['tv', 'TV'], ['brief', 'Empresa'], ['cross', 'Saúde'], ['film', 'Filme'], ['phone', 'Celular'], ['green', 'Estúdio'], ['live', 'Ao vivo'], ['news', 'Notícia']];
  ST.pk = 'pacotes';
  /* Encaixa os 4 espaços publicitários (TV Principal, Vitrine Notícias, Rodapé da Matéria, Vitrine Ao vivo) nos pacotes Start, Destaque e Premium e nos avulsos */
  function pkSpaces(P) {
    if (!Array.isArray(P.packs) || !P.packs.length) P.packs = pkClone(PK_DEF.packs);
    var sw = [['Comercial por 1 mês na TV do Início', 'Anúncio na TV Principal por 1 mês'], ['Comercial em todos os espaços do portal por 1 mês', 'Anúncio na TV Principal e na Vitrine Notícias por 1 mês'], ['Comercial por 1 mês em todos os espaços do portal', 'Anúncio na TV Principal e na Vitrine Notícias por 1 mês'], ['Comercial por 1 mês na TV do início', 'Anúncio na TV Principal por 1 mês']];
    P.packs.forEach(function (k) {
      var t = String(k.items || ''); sw.forEach(function (s) { t = t.split(s[0]).join(s[1]); });
      if (/premium/i.test(k.name || '') && /tudo do pacote destaque/i.test(t) && t.indexOf('Rodapé da Matéria') < 0) t = t.replace(/(Tudo do pacote Destaque)/i, '$1\nAnúncio também no Rodapé da Matéria e na Vitrine Ao vivo: os 4 espaços por 1 mês');
      k.items = t;
    });
    (P.extras || []).forEach(function (x) { if (x[0] === 'Comercial na TV do Início (1 mês)') x[0] = 'Anúncio na TV Principal (1 mês)'; if (x[0] === 'Comercial em todos os espaços (1 mês)') x[0] = 'Anúncio nos 4 espaços publicitários (1 mês)'; });
  }
  var LP_OLD = {"svcTitle": "Tudo o que sua marca precisa para aparecer bem em vídeo", "svcLead": "Escolha um serviço ou combine vários. Cada projeto recebe um orçamento sob medida.", "prodTitle": "Presença constante em vídeo, sem dor de cabeça", "prodLead": "Para quem quer publicar toda semana. A gente grava, edita e entrega pronto para postar.", "faq": [{"q": "Preciso levar equipamento?", "a": "Não. O estúdio já tem câmeras, microfones, iluminação, cenário e equipe técnica. Você só traz o conteúdo e a vontade de gravar."}, {"q": "Quanto tempo leva para receber o vídeo editado?", "a": "Depende do tamanho do projeto. Gravações simples, como podcast e cortes, costumam ser entregues em poucos dias. O prazo exato vem no orçamento."}, {"q": "Vocês fazem o roteiro?", "a": "Sim. Podemos criar o roteiro, a pauta e as perguntas da entrevista, ou trabalhar em cima do material que você já tem."}, {"q": "Atendem médicos e clínicas?", "a": "Sim. Os vídeos de saúde são produzidos respeitando as normas de publicidade médica do Conselho Federal de Medicina: conteúdo educativo, sem promessa de resultado e sem sensacionalismo."}, {"q": "Meu vídeo pode passar na TV?", "a": "Sim, nos pacotes que incluem exibição. O conteúdo entra na programação da Televisão Studio e pode ganhar matéria no portal de notícias."}, {"q": "Como funciona o pagamento?", "a": "Os valores e as condições de pagamento são combinados no orçamento, de acordo com o serviço escolhido."}], "hero.kick": "Produtora\nEstúdio de gravação\nCanal de TV", "hero.sub": "Podcast, entrevistas, comerciais e vídeos para redes sociais gravados num estúdio de verdade, com equipe de TV, e com a força de um portal de notícias e de um canal de televisão para divulgar."};
  function lpUp(L, N) { Object.keys(LP_OLD).forEach(function (k) { var ks = k.split('.'), o = L, n = N; if (ks.length > 1) { o = L[ks[0]] || {}; n = N[ks[0]]; k = ks[1]; } if (o && JSON.stringify(o[k]) === JSON.stringify(LP_OLD[ks.join('.')])) o[k] = JSON.parse(JSON.stringify(n[k])); }); return L; }
  function pkClone(o) { return JSON.parse(JSON.stringify(o)); }
  function pkDraft() {
    if (!ST.pkD) {
      var c = ST.content;
      ST.pkD = { pacotes: pkClone(c.propPacotes || PK_DEF), podcast: pkClone(c.propPodcast || PC_DEF) };
      ST.pkD.podcast.contact = ST.pkD.pacotes.contact;
      pcProds(ST.pkD.podcast); pcPlanos(ST.pkD.podcast);
      ST.pkD.studio = Object.assign(pkClone(LP_DEF), pkClone(c.studioLp || {})); ST.pkD.studio.hero = Object.assign(pkClone(LP_DEF.hero), ST.pkD.studio.hero || {}); lpUp(ST.pkD.studio, LP_DEF); ST.pkD.studio.comp = Object.assign({}, LP_DEF.comp, ST.pkD.studio.comp || {});
      pkSpaces(ST.pkD.pacotes);
      if (!ST.pkD.pacotes.places || ST.pkD.pacotes.places.some(function (x) { return ['TV Principal', 'Vitrine Notícias', 'Rodapé da Matéria', 'Vitrine Ao vivo'].indexOf(x[0]) < 0; })) ST.pkD.pacotes.places = pkClone(PK_DEF.places);
      spPk(ST.pkD.pacotes);
      if (String(ST.pkD.podcast.incl || '').indexOf('com abertura e encerramento') > -1) ST.pkD.podcast.incl = PC_DEF.incl;
      if (String(ST.pkD.podcast.obs || '').indexOf('com legenda') > -1) ST.pkD.podcast.obs = PC_DEF.obs;
      if (!ST.pkD.pacotes.difs) ST.pkD.pacotes.difs = pkClone(PK_DEF.difs);
      if (ST.pkD.pacotes.photo == null) { ST.pkD.pacotes.photo = ''; ST.pkD.pacotes.photoOn = false; }
      if (!ST.pkD.pacotes.intro || ST.pkD.pacotes.intro.indexOf('telejornal, programas, podcast') > -1) ST.pkD.pacotes.intro = PK_DEF.intro;
    }
    return ST.pkD;
  }
  function brl(n) { return 'R$ ' + Math.round(Number(n) || 0).toLocaleString('pt-BR'); }
  /* Produtos do estúdio na proposta do CRIATIVO STUDIO: o cliente recebe um ou vários na mesma proposta */
  var PC_INCL_TV = 'Estúdio montado com cenário e iluminação profissional\n3 câmeras e microfones profissionais\nOperador técnico durante toda a gravação\nEdição simples: corte do início e do final e correções feitas durante a gravação\nArquivo final em vídeo, em alta qualidade';
  var PCP_DEF = [
    { id: 'podcast', on: true, name: 'Grave seu Podcast', k: 'PODCAST', sub: 'Grave os episódios no estúdio da Televisão Studio' },
    { id: 'programa', on: false, name: 'Grave seu Programa', k: 'PROGRAMA', sub: 'Seu programa gravado com estrutura e qualidade de televisão', p2: 800, p4: 1400,
      incl: 'Cenário de TV montado com iluminação profissional\n3 câmeras e microfones profissionais\nOperador técnico durante toda a gravação\nEdição simples: corte do início e do final e correções feitas durante a gravação\nPrograma entregue em vídeo, em alta qualidade' },
    { id: 'midias', on: false, name: 'Mídias Sociais', k: 'MÍDIAS SOCIAIS', sub: 'Conteúdos para Reels, TikTok e Shorts com qualidade de televisão', p2: 500, p4: 900,
      incl: 'Espaço com chroma-key\nFundo infinito branco\nVideomaker da Televisão Studio durante a gravação\nIluminação e microfones profissionais\nVídeos na vertical (9:16), prontos para as redes sociais' },
    { id: 'plus', on: false, name: 'Mídias Sociais Plus', k: 'MÍDIAS SOCIAIS PLUS', sub: 'Conteúdos para as redes sociais + gravação de cortes de podcast', p2: 750, p4: 1300,
      incl: 'Tudo do Mídias Sociais: chroma-key, fundo infinito branco e videomaker\nGravação de cortes de podcast\nTécnico de gravação durante toda a gravação, como no podcast e no programa\nIluminação e microfones profissionais\nVídeos na vertical (9:16), prontos para as redes sociais' },
    { id: 'videoaulas', on: false, name: 'Videoaulas', k: 'VIDEOAULAS · CURSOS', sub: 'Grave as aulas do seu curso online com qualidade de televisão', p1: 450, p2: 790, p4: 1390,
      incl: 'Estúdio com técnico de gravação durante toda a gravação\nTeleprompter\nGravação de tela ou slides junto com a aula\nEdição com corte por aula\nVinheta de abertura e encerramento\nArquivos entregues prontos para plataformas como a Hotmart' }
  ];
  var PL_VA = { name: 'Videoaulas Mensal', svc: 'videoaulas', eps: 4, h: 2, cuts: 0, desc: 18, fixo: 2590, items: '4 gravações de 2 horas por mês\nTeleprompter e técnico de gravação\nEdição com corte por aula\nHorário fixo reservado na agenda do estúdio', prop: true, lp: true };
  function pcProds(d) { if (!Array.isArray(d.prods) || !d.prods.length) d.prods = pkClone(PCP_DEF); PCP_DEF.forEach(function (x) { if (!d.prods.some(function (y) { return y.id === x.id; })) d.prods.push(pkClone(x)); }); return d.prods; }
  function pcVaOn(d, svc) { if (svc !== 'videoaulas') return true; var v = pcProds(d).filter(function (x) { return x.id === 'videoaulas'; })[0]; return !!(v && v.on); }
  function pcH(h) { h = +h; return h === 1 || h === 4 ? h : 2; }
  function pcPv(d, p, h) { var k = 'p' + pcH(h); return p.id === 'podcast' ? (+d[k] || 0) : (+p[k] || 0); }
  function pcIncl(d, p) { return p.id === 'podcast' ? (d.incl || '') : (p.incl || ''); }
  function pcOn(d) { var all = pcProds(d), a = all.filter(function (p) { return p.on; }); return a.length ? a : [all[0]]; }
  function pcTit(p) { var w = String(p.name || '').trim().split(/\s+/); if (w.length === 1 && p.id === 'videoaulas') return ['Grave suas', w[0]]; return w.length > 1 ? [w.slice(0, -1).join(' '), w[w.length - 1]] : ['', w[0] || '']; }
  /* Planos mensais do CRIATIVO STUDIO: editáveis, com chave para a proposta e para a landing page */
  var PL_DEF = { name: 'Studio Mensal', svc: 'podcast', eps: 4, h: 2, cuts: 16, desc: 15, fixo: 0, items: '4 gravações por mês\n16 cortes para as redes sociais\nHorário fixo reservado na agenda do estúdio\nDesconto sobre a tabela avulsa', prop: false, lp: false };
  function pcPlanos(d) { if (!Array.isArray(d.planos)) d.planos = [pkClone(PL_DEF)]; if (!d.plVa) { d.plVa = 1; if (!d.planos.some(function (x) { return x.svc === 'videoaulas'; })) d.planos.push(pkClone(PL_VA)); } return d.planos; }
  function pcPlanCalc(d, pl) {
    var prod = pcProds(d).find(function (x) { return x.id === pl.svc; }) || pcProds(d)[0], h = pcH(pl.h), eps = Math.max(1, +pl.eps || 1);
    var base = pcPv(d, prod, h) * eps + Math.max(0, +pl.cuts || 0) * (+d.cut || 0), desc = Math.max(0, Math.min(90, +pl.desc || 0));
    var val = +pl.fixo > 0 ? +pl.fixo : Math.round(base * (1 - desc / 100));
    return { prod: prod, h: h, eps: eps, base: base, val: val, econ: Math.max(0, base - val) };
  }
  function pcPlanTxt(d, pl) { var r = pcPlanCalc(d, pl); return 'Tabela avulsa: ' + brl(r.base) + ' · <b>Valor do plano: ' + brl(r.val) + '/mês</b>' + (r.econ ? ' · economia de ' + brl(r.econ) : '') + (+pl.fixo > 0 ? ' (valor fechado)' : ''); }
  function pcPlanBox(D) {
    var d = D.podcast, P = pcProds(d);
    return '<div class="pk-box pc-pl"><h3>Plano mensal</h3><p class="pk-sub">Planos para o cliente gravar todo mês. O valor é calculado sozinho pela tabela de 2h/4h dos produtos, mais os cortes, menos o desconto. Se preferir, coloque um valor fechado. Use as chaves para escolher onde cada plano aparece. Um plano de Videoaulas só aparece com o produto Videoaulas ativado.</p>' +
      pcPlanos(d).map(function (pl, i) {
        return '<div class="pc-it on"><div class="pc-bd" style="padding-top:12px">' +
          '<div class="pc-tg"><label class="pk-sw2"><input type="checkbox" role="switch" data-pl-tog="' + i + '.prop"' + (pl.prop ? ' checked' : '') + '><i></i><em>' + (pl.prop ? 'Na proposta' : 'Fora da proposta') + '</em></label>' +
          '<label class="pk-sw2"><input type="checkbox" role="switch" data-pl-tog="' + i + '.lp"' + (pl.lp ? ' checked' : '') + '><i></i><em>' + (pl.lp ? 'Na landing page' : 'Fora da landing page') + '</em></label></div>' +
          (pl.svc === 'videoaulas' && !P.some(function (x) { return x.id === 'videoaulas' && x.on; }) ? '<p class="pk-warn" style="margin-top:10px">⚠️ O produto Videoaulas está desligado: este plano não aparece em lugar nenhum (nem na proposta, nem na landing page). Para mostrar, ligue Videoaulas em "Produtos do Studio" (logo acima) e toque em "Salvar alterações".<br><button type="button" class="pc-goprod" data-pc-goprod>Ir para Produtos do Studio ↑</button></p>' : '') +
          pkIn('planos.' + i + '.name', 'Nome do plano') +
          '<div class="pk-row"><label class="pk-f md"><span>Produto</span><select data-pk-k="planos.' + i + '.svc">' + P.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === pl.svc ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label>' +
          '<label class="pk-f sm"><span>Horas</span><select data-pk-k="planos.' + i + '.h" data-num><option value="1"' + (+pl.h === 1 ? ' selected' : '') + '>1 hora</option><option value="2"' + (pcH(pl.h) === 2 ? ' selected' : '') + '>2 horas</option><option value="4"' + (+pl.h === 4 ? ' selected' : '') + '>4 horas</option></select></label></div>' +
          '<div class="pk-row">' + pkIn('planos.' + i + '.eps', 'Gravações por mês', { num: 1, step: 1, cls: 'sm' }) + pkIn('planos.' + i + '.cuts', 'Cortes por mês', { num: 1, step: 1, cls: 'sm' }) + pkIn('planos.' + i + '.desc', 'Desconto %', { num: 1, step: 5, cls: 'sm' }) + pkIn('planos.' + i + '.fixo', 'Valor fechado (0 = automático)', { money: 1, cls: 'md' }) + '</div>' +
          '<p class="pc-pv" data-pl-v="' + i + '">' + pcPlanTxt(d, pl) + '</p>' +
          pkIn('planos.' + i + '.items', 'O que inclui (um item por linha)', { ta: 1, rows: 4 }) +
          '<button type="button" class="btn btn-ghost" data-pl-del="' + i + '">Remover este plano</button></div></div>';
      }).join('') + '<button type="button" class="btn btn-ghost" data-pl-add style="margin-top:10px">+ Adicionar plano</button></div>';
  }
  /* Tabela sugerida de preços do Studio (referência de mercado, Goiânia, dez/2026) */
  function tabelaPanel() {
    var row = function (c, b) { return '<tr>' + c.map(function (x, i) { return (i ? '<td>' : '<th scope="row">') + x + (i ? '</td>' : '</th>'); }).join('') + '</tr>'; };
    var tb = function (hd, rows) { return '<div class="ts-w"><table class="ts"><thead><tr>' + hd.map(function (x) { return '<th scope="col">' + x + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return row(r); }).join('') + '</tbody></table></div>'; };
    var src = [['Studio See You (Goiânia): R$ 397 a hora, com operador e câmeras 4K', 'https://studioseeyougoiania.com.br/'], ['Videocast completo: R$ 200 a R$ 450 a hora (média de mercado)', 'https://grupodpg.com.br/locacao-de-estudio-de-podcast-na-zona-oeste-guia-de-precos-para-criadores-de-conteudo/'], ['Faixa geral: R$ 200 a R$ 800 a hora, conforme localização e estrutura', 'https://younik.com.br/quanto-custa-produzir-um-podcast-corporativo/'], ['Estúdio chroma-key de 70 m²: R$ 480 a hora, R$ 1.000 até 4 horas', 'https://talktv.com.br/'], ['Cortes: R$ 89,90 por 1 corte; R$ 699 por 16 cortes', 'https://pt.scribd.com/document/866281452/Studio'], ['Plano mensal com desconto: R$ 720 por 4 episódios de 1 hora (estúdio simples)', 'https://topproducoes.com.br/estudio-de-podcast/'], ['Estúdio de videoaulas: R$ 450 por 1 hora de gravação, com edição básica', 'https://unieducar.org.br/catalogo/aluguel-de-estudio-de-gravacao-de-videoaulas']];
    return '<style>.ts-w{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line-2);border-radius:16px;margin-top:10px}.ts{border-collapse:collapse;width:100%;font-size:13px}.ts th,.ts td{padding:10px 8px;border-bottom:1px solid var(--line);text-align:right}.ts td{white-space:nowrap}.ts tr:last-child th,.ts tr:last-child td{border-bottom:0}.ts thead th{background:rgba(255,122,0,.1);color:var(--o1);font-size:11px;letter-spacing:.03em;text-transform:uppercase}.ts td:nth-child(2):not(:last-child){white-space:normal}.ts thead th:first-child,.ts tbody th{text-align:left}.ts tbody th{font-weight:700;color:var(--text);white-space:normal}.ts td b{color:var(--o1)}.ts-n{font-size:13px;color:var(--muted);line-height:1.55;margin:10px 0 0}.ts-s{margin:8px 0 0;padding-left:18px;font-size:13px;color:var(--muted);line-height:1.6}.ts-s a{color:var(--o1)}</style>' +
      '<div class="pk-box"><h3>Tabela sugerida</h3><p class="pk-sub">Referência de preços para o Studio, pensada para a localização nobre e o padrão de TV: um degrau acima da média de Goiânia. É só consulta: os valores que valem na proposta e na landing page são os do CRIATIVO STUDIO.</p></div>' +
      '<div class="pk-box"><h3>Locação avulsa</h3>' + tb(['Produto', '1 hora', '2 horas', '4 horas'], [
        ['Grave seu Podcast', 'R$ 450', 'R$ 790', 'R$ 1.390'], ['Grave seu Programa', 'R$ 550', 'R$ 990', 'R$ 1.790'], ['Mídias Sociais', 'R$ 350', 'R$ 620', 'R$ 1.090'], ['Mídias Sociais Plus', 'R$ 520', 'R$ 920', 'R$ 1.650'], ['Videoaulas', 'R$ 450', 'R$ 790', 'R$ 1.390']]) +
      '<p class="ts-n">2h e 4h saem mais baratas por hora, para incentivar locações maiores. O Programa custa mais por usar cenário de TV e mais produção; o Mídias Sociais custa menos por não ter técnico de gravação; o Plus soma o técnico e a gravação de cortes de podcast. Videoaulas fica no nível do Podcast: técnico, teleprompter e edição com corte por aula.</p></div>' +
      '<div class="pk-box"><h3>Cortes para redes sociais</h3>' + tb(['Quantidade', 'Valor', 'Por corte'], [['1 corte', 'R$ 70', 'R$ 70'], ['8 cortes', 'R$ 490', 'R$ 61'], ['16 cortes', 'R$ 890', 'R$ 56']]) + '</div>' +
      '<div class="pk-box"><h3>Planos mensais <small>(4 gravações de 2 horas por mês)</small></h3>' + tb(['Plano', 'Inclui', 'Avulso', 'Plano/mês'], [
        ['Podcast Mensal', '4 × 2h + 16 cortes', 'R$ 4.280', '<b>R$ 3.490</b>'], ['Programa Mensal', '4 × 2h + 8 cortes', 'R$ 4.520', '<b>R$ 3.690</b>'], ['Mídias Sociais Mensal', '4 × 2h', 'R$ 2.480', '<b>R$ 1.990</b>'], ['Mídias Sociais Plus Mensal', '4 × 2h', 'R$ 3.680', '<b>R$ 2.990</b>'], ['Videoaulas Mensal', '4 × 2h', 'R$ 3.160', '<b>R$ 2.590</b>']]) +
      '<p class="ts-n">Desconto de 18% a 20% sobre o avulso: vale a pena para o cliente fechar o mês sem desvalorizar a hora avulsa.</p></div>' +
      '<div class="pk-box"><h3>De onde vêm os números</h3><p class="pk-sub">Poucos estúdios de Goiânia publicam preço; a maioria passa pelo WhatsApp. Vale confirmar com 2 ou 3 concorrentes e testar com os primeiros clientes antes de fixar.</p><ul class="ts-s">' + src.map(function (s) { return '<li><a href="' + s[1] + '" target="_blank" rel="noopener">' + esc(s[0]) + '</a></li>'; }).join('') + '</ul><p class="ts-n">Pesquisa feita em 27/12/2026; Videoaulas em 28/12/2026.</p></div>';
  }
  function pcProdBox(D) {
    var d = D.podcast;
    return '<div class="pk-box pc-pr" id="pc-prod"><h3><span class="pc-pr-ic">✓</span>Produtos do Studio<small class="pc-pr-tag">Ligue aqui cada produto</small></h3><p class="pk-sub">Ligue os produtos que vão nesta proposta. Pode ser um só ou vários: cada produto ligado entra na proposta com o que está incluso e os valores, e o total soma todos. A chave de Videoaulas vale também para a landing page: desligada, o produto e o plano Videoaulas Mensal saem da proposta e da página.</p>' +
      pcProds(d).map(function (p, i) {
        var on = !!p.on, pod = p.id === 'podcast';
        return '<div class="pc-it' + (on ? ' on' : '') + '"><label class="pc-hd"><span class="pk-sw2"><input type="checkbox" role="switch" data-pc-on="' + i + '"' + (on ? ' checked' : '') + '><i></i></span><b>' + esc(p.name) + '</b><em>' + (on ? (p.id === 'videoaulas' ? 'Ativado · proposta e landing page' : 'Na proposta') : (p.id === 'videoaulas' ? 'Desativado' : 'Fora')) + '</em></label>' +
          (on ? '<div class="pc-bd">' + pkIn('prods.' + i + '.name', 'Nome do produto (título da capa)') + pkIn('prods.' + i + '.sub', 'Frase da capa') +
            '<div class="pk-row">' + pkIn(pod ? 'p1' : 'prods.' + i + '.p1', 'Gravação de 1 hora', { money: 1 }) + pkIn(pod ? 'p2' : 'prods.' + i + '.p2', 'Gravação de 2 horas', { money: 1 }) + pkIn(pod ? 'p4' : 'prods.' + i + '.p4', 'Gravação de 4 horas', { money: 1 }) + '</div>' +
            pkIn(pod ? 'incl' : 'prods.' + i + '.incl', 'O que está incluso (um item por linha)', { ta: 1, rows: 5 }) + '</div>' : '') + '</div>';
      }).join('') + '</div>';
  }
  var PC_CSS = '<style>.pc-pl .pk-f select{width:100%;min-height:46px;border-radius:12px;background:#000;color:inherit;border:1px solid #2e2e34;padding:0 12px;font:inherit;-webkit-appearance:none;appearance:none}.pc-tg{display:flex;flex-wrap:wrap;gap:8px 18px;margin-bottom:10px}.pc-pv{margin:6px 0 12px;font-size:13px;color:var(--muted);line-height:1.5}.pc-pv b{color:var(--o1)}.pc-it{border:1px solid var(--line-2);border-radius:16px;margin-top:10px;background:var(--surface)}.pc-it.on{border-color:rgba(255,122,0,.55);background:linear-gradient(135deg,rgba(255,122,0,.10),rgba(255,61,0,.02))}.pc-hd{display:flex;align-items:center;gap:12px;padding:12px 14px;cursor:pointer}.pc-hd b{flex:1;font-size:16px}.pc-hd em{font-style:normal;font-size:12px;font-weight:700;color:var(--muted)}.pc-it.on .pc-hd em{color:var(--o1)}.pc-bd{padding:0 14px 14px}.pk-box.pc-pr{position:relative;border:1.5px solid rgba(52,211,153,.6);background:linear-gradient(160deg,rgba(16,185,129,.16),rgba(6,78,59,.10) 45%,var(--surface-2));box-shadow:0 0 0 4px rgba(16,185,129,.08),0 10px 30px rgba(16,185,129,.12)}.pc-pr h3{display:flex;align-items:center;flex-wrap:wrap;gap:8px;font-size:18px;color:#a7f3d0}.pc-pr-ic{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;background:linear-gradient(135deg,#34d399,#059669);color:#04130d;font-size:14px;font-weight:900}.pc-pr h3 .pc-pr-tag{margin-left:auto;padding:4px 10px;border-radius:99px;background:rgba(52,211,153,.15);border:1px solid rgba(52,211,153,.45);color:#6ee7b7;font-size:11.5px;font-weight:700}.pc-pr>.pk-sub{color:#b7d9cb}.pc-pr .pc-it.on{border-color:rgba(52,211,153,.65);background:linear-gradient(135deg,rgba(16,185,129,.16),rgba(16,185,129,.03))}.pc-pr .pc-it.on .pc-hd em{color:#6ee7b7}.pc-pr .pk-sw2 input:checked+i{background:linear-gradient(90deg,#34d399,#059669)}.pc-pr .pk-sw2 input:focus-visible+i{outline-color:#34d399}.pc-goprod{margin-top:8px;padding:8px 14px;border-radius:99px;border:1px solid rgba(52,211,153,.6);background:rgba(16,185,129,.14);color:#a7f3d0;font:inherit;font-size:13px;font-weight:700;cursor:pointer}</style>';
  function pcCalc(d) { var n = Math.max(4, Math.min(20, parseInt(d.cuts, 10) || 4)), h = pcH(d.hours), on = pcOn(d), g = on.reduce(function (s, x) { return s + pcPv(d, x, h); }, 0), ct = n * (Number(d.cut) || 0); return { n: n, g: g, ct: ct, tot: g + ct, h: h, on: on }; }
  function xe(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function wrapT(t, max) {
    var out = []; String(t || '').split('\n').forEach(function (para) {
      var line = ''; para.split(/[ \t]+/).filter(Boolean).forEach(function (w) { if ((line + ' ' + w).trim().length > max && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); });
      if (line) out.push(line);
    }); return out;
  }
  var PW = 1240, PH = 1754, FT = "Arial Black, 'Helvetica Neue', Arial, sans-serif", FB = "'Helvetica Neue', Helvetica, Arial, sans-serif";
  function T(x, y, str, sz, o) { o = o || {}; return '<text x="' + x + '" y="' + y + '" font-family="' + (o.f || FB) + '" font-size="' + sz + '" font-weight="' + (o.w || 400) + '" fill="' + (o.c || '#fff') + '"' + (o.a ? ' text-anchor="' + o.a + '"' : '') + (o.ls ? ' letter-spacing="' + o.ls + '"' : '') + (o.op ? ' opacity="' + o.op + '"' : '') + '>' + xe(str) + '</text>'; }
  function TL(x, y, lines, sz, lh, o) { return lines.map(function (l, i) { return T(x, y + i * lh, l, sz, o); }).join(''); }
  function pDefs() {
    return '<defs><linearGradient id="og" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffb300"/><stop offset=".55" stop-color="#ff7a00"/><stop offset="1" stop-color="#ff3d00"/></linearGradient>' +
      '<linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f4f6"/><stop offset=".6" stop-color="#c3c5cb"/><stop offset="1" stop-color="#8f9198"/></linearGradient>' +
      '<linearGradient id="tvg" x1="0" y1=".2" x2="1" y2=".8"><stop offset="0" stop-color="#ffb300"/><stop offset=".26" stop-color="#ff7a00"/><stop offset=".44" stop-color="#ff3d00"/><stop offset=".44" stop-color="#000" stop-opacity="0"/><stop offset=".468" stop-color="#000" stop-opacity="0"/><stop offset=".468" stop-color="#f4f4f6"/><stop offset=".72" stop-color="#c3c5cb"/><stop offset="1" stop-color="#8f9198"/></linearGradient>' +
      '<radialGradient id="gl" cx=".85" cy=".08" r=".7"><stop offset="0" stop-color="#ff7a00" stop-opacity=".34"/><stop offset=".55" stop-color="#ff3d00" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="gl2" cx=".5" cy=".3" r=".55"><stop offset="0" stop-color="#ff7a00" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="kb" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#a7a9b0"/><stop offset="1" stop-color="#5c5e64"/></radialGradient></defs>';
  }
  function pTV(cx, top, w, inner) {
    var h = Math.round(w * 9 / 16) + 26, x = cx - w / 2, y = top + 64, sym = window.TVS_IMG.symbol, sw = Math.round(w * 0.34);
    return '<g>' +
      '<line x1="' + cx + '" y1="' + (y - 8) + '" x2="' + (cx - 64) + '" y2="' + (top + 6) + '" stroke="url(#sg)" stroke-width="6" stroke-linecap="round"/><line x1="' + cx + '" y1="' + (y - 8) + '" x2="' + (cx + 64) + '" y2="' + (top + 6) + '" stroke="url(#sg)" stroke-width="6" stroke-linecap="round"/>' +
      '<circle cx="' + (cx - 66) + '" cy="' + (top + 4) + '" r="10" fill="url(#kb)"/><circle cx="' + (cx + 66) + '" cy="' + (top + 4) + '" r="10" fill="url(#kb)"/>' +
      '<path d="M' + (cx - 34) + ' ' + (y + 2) + 'v-12a22 22 0 0 1 22 -14h24a22 22 0 0 1 22 14v12z" fill="url(#sg)"/>' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="46" fill="url(#tvg)"/>' +
      '<rect x="' + (x + 18) + '" y="' + (y + 14) + '" width="' + (w - 32) + '" height="' + (h - 28) + '" rx="30" fill="#050505"/>' +
      (inner ? '<rect x="' + (x + 18) + '" y="' + (y + 14) + '" width="' + (w - 32) + '" height="' + (h - 28) + '" rx="30" fill="url(#gl2)"/>' : '') +
      (inner || '<image href="' + sym + '" x="' + (cx - sw / 2 + 8) + '" y="' + (y + h / 2 - sw / 2) + '" width="' + sw + '" height="' + sw + '"/>') +
      '<path d="M' + (cx - w * 0.36) + ' ' + (y + h + 30) + 'q' + (w * 0.36) + ' -18 ' + (w * 0.72) + ' 0" fill="none" stroke="#ff7a00" stroke-width="5" opacity=".9"/></g>';
  }
  function pFrame(n, total, label, body) {
    var sym = window.TVS_IMG.symbol;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + PW + ' ' + PH + '" width="' + PW + '" height="' + PH + '">' + pDefs() +
      '<rect width="' + PW + '" height="' + PH + '" fill="#050506"/><rect width="' + PW + '" height="' + PH + '" fill="url(#gl)"/>' + body +
      (n > 1 ? '<image href="' + sym + '" x="90" y="70" width="64" height="64"/>' + T(168, 98, 'Televisão', 20, { c: '#c9cbd1', ls: 6 }) + T(168, 128, 'Studio', 30, { f: FT, w: 900 }) + T(PW - 90, 112, label, 18, { c: '#ff7a00', w: 700, a: 'end', ls: 4 }) : '') +
      '<rect x="90" y="' + (PH - 96) + '" width="' + (PW - 180) + '" height="2" fill="url(#og)" opacity=".6"/>' +
      T(90, PH - 56, 'Televisão Studio · TV digital de Goiás', 18, { c: '#8f9198' }) + T(PW - 90, PH - 56, n + ' / ' + total, 18, { c: '#8f9198', a: 'end' }) + '</svg>';
  }
  function pDate(add) { var d = new Date(Date.now() + (add || 0) * 86400000); return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }); }
  function pContact(d, y) {
    var c = d.contact || {}, rows = [c.name, c.phone, c.email].filter(Boolean);
    return '<rect x="90" y="' + y + '" width="' + (PW - 180) + '" height="' + (130 + rows.length * 40) + '" rx="28" fill="#0f0f12" stroke="#2a2a30"/>' +
      T(130, y + 62, 'FALE COM A GENTE', 20, { c: '#ff7a00', w: 700, ls: 4 }) + rows.map(function (r, i) { return T(130, y + 110 + i * 40, r, i ? 26 : 30, { w: i ? 400 : 700, c: i ? '#c9cbd1' : '#fff' }); }).join('') +
      T(PW - 130, y + 62, 'VALIDADE', 20, { c: '#ff7a00', w: 700, ls: 4, a: 'end' }) + T(PW - 130, y + 110, 'Até ' + pDate(Number(d.validity) || 15), 26, { a: 'end', c: '#fff', w: 700 }) + T(PW - 130, y + 148, (Number(d.validity) || 15) + ' dias a partir de hoje', 22, { a: 'end', c: '#8f9198' });
  }
  var DIF_IC = ['<rect x="1" y="5" width="16" height="13" rx="2"/><path d="M17 9l6-3v12l-6-3"/>', '<path d="M12 23s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="11" r="2.5"/>', '<rect x="1" y="3" width="15" height="11" rx="2"/><rect x="13" y="10" width="10" height="13" rx="2"/>', '<path d="M2 22h20"/><path d="M5 18v-5M10 18V8M15 18v-8M20 18V4"/>'];
  function pacotesSVG(d) {
    var pages = [], pFr = function (l, x) { return [l, x]; };
    // 1. capa
    pages.push(pFr('', pTV(PW / 2, 210, 860) +
      T(PW / 2, 1010, 'PROPOSTA COMERCIAL', 28, { c: '#ff7a00', w: 700, a: 'middle', ls: 10 }) +
      T(PW / 2, 1110, 'Sua marca na', 82, { f: FT, w: 900, a: 'middle' }) + T(PW / 2, 1210, 'TV digital de Goiás', 82, { f: FT, w: 900, a: 'middle', c: 'url(#og)' }) +
      T(PW / 2, 1310, 'Preparada para', 26, { c: '#8f9198', a: 'middle' }) + T(PW / 2, 1360, d.client || 'sua empresa', 40, { w: 700, a: 'middle', c: '#f4f4f6' }) +
      T(PW / 2, 1420, 'Goiânia, ' + pDate(0), 24, { c: '#8f9198', a: 'middle' }) +
      '<image href="' + window.TVS_IMG.symbol + '" x="' + (PW / 2 - 150) + '" y="1500" width="70" height="70"/>' + T(PW / 2 - 66, 1530, 'Televisão', 22, { c: '#c9cbd1', ls: 7 }) + T(PW / 2 - 66, 1564, 'Studio', 34, { f: FT, w: 900 })));
    // 2. quem somos
    var b = T(90, 300, 'QUEM SOMOS', 22, { c: '#ff7a00', w: 700, ls: 6 }) + TL(90, 380, ['A TV digital', 'de Goiás'], 72, 86, { f: FT, w: 900 }) +
      TL(90, 580, wrapT(d.intro, 58), 30, 46, { c: '#c9cbd1' });
    var st = (d.stats || []).filter(function (x) { return x && x[2] === true && String(x[0] || '').trim(); }).slice(0, 4);
    var introEnd = 580 + wrapT(d.intro, 58).length * 46, sy = Math.max(860, introEnd + 90), n = st.length;
    var cols = n === 4 ? 2 : n, cwid = cols ? (PW - 180 - (cols - 1) * 20) / cols : 0, rows = n === 4 ? 2 : (n ? 1 : 0), big = cols >= 3 ? 52 : 64;
    st.forEach(function (x, i) {
      var cx = 90 + (i % cols) * (cwid + 20), cy = sy + Math.floor(i / cols) * 230;
      b += '<rect x="' + cx + '" y="' + cy + '" width="' + cwid + '" height="200" rx="28" fill="#0f0f12" stroke="#2a2a30"/><rect x="' + (cx + 22) + '" y="' + (cy + 44) + '" width="6" height="112" rx="3" fill="url(#og)"/>' +
        T(cx + 46, cy + 104, x[0], big, { f: FT, w: 900, c: 'url(#og)' }) + TL(cx + 46, cy + 148, wrapT(x[1], cols >= 3 ? 18 : 30).slice(0, 2), 24, 30, { c: '#c9cbd1' });
    });
    var pl = (d.places || PK_DEF.places).filter(function (p) { return p[1]; }), py = rows ? sy + rows * 230 + 70 : sy;
    if (pl.length) {
      b += T(90, py, 'ONDE SUA MARCA APARECE', 22, { c: '#ff7a00', w: 700, ls: 6 });
      pl.forEach(function (p, i) {
        var cx = 90 + (i % 2) * 540, cy = py + 36 + Math.floor(i / 2) * 170, sp = PK_SPACES[p[0]] || ['', ''];
        b += '<rect x="' + cx + '" y="' + cy + '" width="520" height="150" rx="26" fill="#0f0f12" stroke="#ff7a00" stroke-opacity=".55" stroke-width="2"/><rect x="' + (cx + 22) + '" y="' + (cy + 30) + '" width="6" height="90" rx="3" fill="url(#og)"/>' +
          T(cx + 46, cy + 58, p[0], 30, { w: 800 }) + T(cx + 46, cy + 94, sp[0], 21, { c: '#c9cbd1' }) + T(cx + 46, cy + 124, sp[1], 19, { c: '#8f9198' });
      });
    }
    var cur = pl.length ? py + 36 + Math.ceil(pl.length / 2) * 170 + 50 : (rows ? sy + rows * 230 + 40 : sy), LIM = 1620, extra = '';
    var photoOn = d.photoOn && d.photo, difs = (d.difs || []).filter(function (x) { return x[2] && String(x[0] || '').trim(); }).slice(0, 4);
    var difH = difs.length ? 60 + Math.ceil(difs.length / 2) * 200 : 0, phH = 440;
    var photoAt = function (y) { return '<clipPath id="phc"><rect x="90" y="' + y + '" width="' + (PW - 180) + '" height="400" rx="28"/></clipPath><image href="' + d.photo + '" x="90" y="' + y + '" width="' + (PW - 180) + '" height="400" preserveAspectRatio="xMidYMid slice" clip-path="url(#phc)"/><rect x="90" y="' + y + '" width="' + (PW - 180) + '" height="400" rx="28" fill="none" stroke="#2a2a30" stroke-width="2"/>'; };
    var difAt = function (y) {
      var o = T(90, y, 'POR QUE ANUNCIAR COM A TELEVISÃO STUDIO', 22, { c: '#ff7a00', w: 700, ls: 5 });
      difs.forEach(function (x, i) {
        var cx = 90 + (i % 2) * 540, cy = y + 36 + Math.floor(i / 2) * 200;
        o += '<rect x="' + cx + '" y="' + cy + '" width="520" height="180" rx="26" fill="#0f0f12" stroke="#2a2a30"/>' +
          '<circle cx="' + (cx + 62) + '" cy="' + (cy + 62) + '" r="32" fill="url(#og)"/><g transform="translate(' + (cx + 50) + ',' + (cy + 50) + ')" fill="none" stroke="#111" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' + DIF_IC[i % 4] + '</g>' +
          T(cx + 112, cy + 60, x[0], 28, { w: 800 }) + TL(cx + 112, cy + 98, wrapT(x[1], 30).slice(0, 3), 21, 28, { c: '#c9cbd1' });
      });
      return o;
    };
    if (photoOn && cur + phH <= LIM) { b += photoAt(cur); cur += phH; photoOn = false; }
    if (difs.length && cur + difH <= LIM) { b += difAt(cur); cur += difH; difs = []; }
    if (photoOn || difs.length) {
      var y2 = 300; extra = T(90, y2, 'NOSSOS DIFERENCIAIS', 22, { c: '#ff7a00', w: 700, ls: 6 }) + TL(90, y2 + 80, ['Por que anunciar', 'com a gente'], 64, 78, { f: FT, w: 900 }); y2 += 230;
      if (photoOn) { extra += photoAt(y2); y2 += phH; }
      if (difs.length) extra += difAt(y2 + 20);
    }
    pages.push(pFr('PROPOSTA COMERCIAL', b));
    if (extra) pages.push(pFr('PROPOSTA COMERCIAL', extra));
    // 3. pacotes
    b = T(90, 300, 'PACOTES', 22, { c: '#ff7a00', w: 700, ls: 6 }) + TL(90, 380, ['Escolha o pacote', 'ideal para sua marca'], 64, 78, { f: FT, w: 900 });
    var pk = (d.packs || []).slice(0, 3), cw = 340, gap = 30;
    pk.forEach(function (p, i) {
      var x = 90 + i * (cw + gap), y = 560, h = 1020, hl = !!p.hl;
      b += '<rect x="' + x + '" y="' + y + '" width="' + cw + '" height="' + h + '" rx="32" fill="' + (hl ? '#1a0f06' : '#0f0f12') + '" stroke="' + (hl ? 'url(#og)' : '#2a2a30') + '" stroke-width="' + (hl ? 4 : 2) + '"/>';
      if (hl) b += '<rect x="' + (x + 50) + '" y="' + (y - 24) + '" width="' + (cw - 100) + '" height="48" rx="24" fill="url(#og)"/>' + T(x + cw / 2, y + 8, 'MAIS VENDIDO', 20, { a: 'middle', w: 900, c: '#111', ls: 3 });
      b += T(x + 36, y + 100, (p.name || '').toUpperCase(), 34, { f: FT, w: 900, ls: 2 }) +
        T(x + 36, y + 190, brl(p.price), 54, { f: FT, w: 900, c: hl ? 'url(#og)' : '#fff' }) + T(x + 36, y + 232, p.per || '', 24, { c: '#8f9198' }) +
        '<rect x="' + (x + 36) + '" y="' + (y + 266) + '" width="' + (cw - 72) + '" height="2" fill="#2a2a30"/>';
      var yy = y + 330;
      String(p.items || '').split('\n').filter(Boolean).forEach(function (it) {
        var ls = wrapT(it, 18);
        b += '<circle cx="' + (x + 50) + '" cy="' + (yy - 8) + '" r="13" fill="url(#og)"/><path d="M' + (x + 44) + ' ' + (yy - 8) + 'l5 5 9-10" fill="none" stroke="#111" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>' +
          TL(x + 76, yy, ls, 24, 32, { c: '#e6e6ea' });
        yy += ls.length * 32 + 24;
      });
    });
    pages.push(pFr('PROPOSTA COMERCIAL', b));
    // 3b. STUDIO + (só quando ligado nesta proposta)
    var sp = d.sp;
    if (sp && sp.on) {
      var sk = spCalc(Object.assign(pkClone(SP_DEF), sp)), lg = window.TVS_IMG.sp;
      b = (lg ? '<image href="' + lg + '" x="' + (PW / 2 - 190) + '" y="190" width="380" height="310"/>' : T(PW / 2, 400, 'STUDIO +', 110, { f: FT, w: 900, a: 'middle', c: 'url(#og)' })) +
        T(PW / 2, 570, 'PROGRAMA STUDIO +', 22, { c: '#ff7a00', w: 700, ls: 6, a: 'middle' }) +
        T(PW / 2, 645, 'Sua entrevista na TV do portal', 58, { f: FT, w: 900, a: 'middle' }) +
        TL(PW / 2, 710, wrapT(sp.txt || SP_DEF.txt, 66).slice(0, 4), 26, 38, { c: '#c9cbd1', a: 'middle' });
      var cy = 710 + Math.min(4, wrapT(sp.txt || SP_DEF.txt, 66).length) * 38 + 40, cx = 90, cwd = PW - 180;
      b += '<rect x="' + cx + '" y="' + cy + '" width="' + cwd + '" height="300" rx="32" fill="#1a0f06" stroke="url(#og)" stroke-width="4"/>';
      b += T(cx + 50, cy + 80, sk.m + (sk.m === 1 ? ' MÊS' : ' MESES') + ' NA TV AO VIVO' + (sk.bm ? ' + ' + sk.bm + ' DE BÔNUS' : ''), 28, { w: 800, ls: 2 });
      if (sk.bonusTotal) {
        b += T(cx + 50, cy + 190, brl(sk.val), 60, { f: FT, w: 900, c: '#8f9198' }) + '<rect x="' + (cx + 46) + '" y="' + (cy + 166) + '" width="' + (brl(sk.val).length * 34) + '" height="5" fill="#ff5a1f"/>' +
          T(cx + 50 + brl(sk.val).length * 34 + 40, cy + 190, 'BÔNUS: R$ 0', 60, { f: FT, w: 900, c: 'url(#og)' }) +
          T(cx + 50, cy + 250, 'Cortesia da Televisão Studio para a sua entrevista.', 26, { c: '#c9cbd1' });
      } else {
        b += T(cx + 50, cy + 190, brl(sk.val), 72, { f: FT, w: 900, c: 'url(#og)' }) +
          T(cx + 50, cy + 250, sk.bm ? 'Valor de ' + sk.m + (sk.m === 1 ? ' mês' : ' meses') + '. Bônus: +' + sk.bm + (sk.bm === 1 ? ' mês grátis' : ' meses grátis') + ', total de ' + sk.total + ' meses na TV.' : 'Valor total por ' + sk.m + (sk.m === 1 ? ' mês' : ' meses') + ' na TV ao vivo do portal.', 26, { c: '#c9cbd1' });
      }
      var iy = cy + 370;
      b += T(90, iy, 'O QUE INCLUI', 22, { c: '#ff7a00', w: 700, ls: 6 }); iy += 56;
      String(sp.itens || SP_DEF.itens).split('\n').filter(Boolean).slice(0, 6).forEach(function (it) {
        if (iy > 1560) return;
        var ls = wrapT(it, 70);
        b += '<circle cx="104" cy="' + (iy - 8) + '" r="13" fill="url(#og)"/><path d="M98 ' + (iy - 8) + 'l5 5 9-10" fill="none" stroke="#111" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>' + TL(132, iy, ls, 26, 34, { c: '#e6e6ea' });
        iy += ls.length * 34 + 22;
      });
      pages.push(pFr('PROPOSTA COMERCIAL', b));
    }
    // 4. avulsos + contato
    b = T(90, 300, 'SERVIÇOS AVULSOS', 22, { c: '#ff7a00', w: 700, ls: 6 }) + TL(90, 380, ['Monte do seu jeito'], 64, 78, { f: FT, w: 900 }) +
      T(90, 440, 'Inclui participação em programas e no podcast da Televisão Studio.', 26, { c: '#c9cbd1' });
    var ex = (d.extras || []).slice(0, 12), ty = 520, rh = Math.min(74, Math.floor(700 / Math.max(1, ex.length)));
    ex.forEach(function (r, i) {
      var y = ty + i * rh;
      if (i % 2 === 0) b += '<rect x="90" y="' + y + '" width="' + (PW - 180) + '" height="' + rh + '" rx="14" fill="#0f0f12"/>';
      b += T(120, y + rh / 2 + 9, wrapT(r[0], 46)[0] || '', 26, { w: 700 }) + (r[2] ? T(PW - 400, y + rh / 2 + 9, r[2], 22, { c: '#8f9198', a: 'end' }) : '') +
        T(PW - 120, y + rh / 2 + 10, brl(r[1]), 28, { f: FT, w: 900, a: 'end', c: '#ffb300' });
    });
    var oy = ty + ex.length * rh + 40;
    b += TL(90, oy + 10, wrapT(d.obs, 70), 22, 32, { c: '#8f9198' });
    b += pContact(d, Math.max(oy + 80, 1330));
    pages.push(pFr('PROPOSTA COMERCIAL', b));
    return pages.map(function (p, i, a) { return pFrame(i + 1, a.length, p[0], p[1]); });
  }
  function podcastSVG(d) {
    var k = pcCalc(d), on = k.on, one = on.length === 1, P0 = on[0], pages = [], LIM = PH - 120;
    var icon = function (id) {
      var g = '<g transform="translate(' + (PW / 2) + ',520)">';
      if (id === 'programa') return g + '<rect x="-150" y="-80" width="210" height="160" rx="28" fill="url(#sg)"/><path d="M70 -40l90 -46v172l-90 -46z" fill="url(#og)"/><circle cx="-45" cy="0" r="42" fill="#1d1d22" stroke="url(#og)" stroke-width="10"/><circle cx="-45" cy="0" r="14" fill="#ff7a00"/><circle cx="20" cy="-48" r="9" fill="#ff3d00"/><line x1="-40" y1="80" x2="-40" y2="140" stroke="#ff7a00" stroke-width="12"/><line x1="-100" y1="146" x2="20" y2="146" stroke="#ff7a00" stroke-width="12" stroke-linecap="round"/></g>';
      if (id === 'videoaulas') return g + '<rect x="-160" y="-70" width="320" height="200" rx="26" fill="url(#sg)"/><rect x="-142" y="-52" width="284" height="164" rx="14" fill="#111"/><path d="M-26 -6v80l66 -40z" fill="url(#og)"/><path d="M0 -170l150 52 -150 52 -150 -52z" fill="url(#og)"/><path d="M-84 -96v40c40 26 128 26 168 0v-40l-84 29z" fill="#ff7a00"/><path d="M130 -110v70" stroke="#ffb300" stroke-width="8" stroke-linecap="round"/><circle cx="130" cy="-34" r="12" fill="#ffb300"/><line x1="0" y1="130" x2="0" y2="146" stroke="#ff7a00" stroke-width="12"/><line x1="-80" y1="150" x2="80" y2="150" stroke="#ff7a00" stroke-width="12" stroke-linecap="round"/></g>';
      if (id === 'midias' || id === 'plus') return g + '<rect x="-80" y="-150" width="160" height="290" rx="30" fill="url(#sg)"/><rect x="-66" y="-130" width="132" height="246" rx="18" fill="#111"/><path d="M-18 -34v68l58 -34z" fill="url(#og)"/><rect x="-26" y="122" width="52" height="8" rx="4" fill="#5c5e64"/><circle cx="-130" cy="-60" r="16" fill="none" stroke="#ff7a00" stroke-width="8"/><circle cx="130" cy="40" r="12" fill="#ff3d00"/><path d="M118 -110l14 -30 14 30" fill="none" stroke="#ffb300" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g>';
      return g + '<rect x="-54" y="-130" width="108" height="190" rx="54" fill="url(#sg)"/><g stroke="#5c5e64" stroke-width="4" opacity=".55"><line x1="-40" y1="-80" x2="40" y2="-80"/><line x1="-46" y1="-50" x2="46" y2="-50"/><line x1="-48" y1="-20" x2="48" y2="-20"/><line x1="-46" y1="10" x2="46" y2="10"/></g>' +
        '<path d="M-90 -10v20a90 90 0 0 0 180 0v-20" fill="none" stroke="url(#og)" stroke-width="12" stroke-linecap="round"/><line x1="0" y1="100" x2="0" y2="140" stroke="#ff7a00" stroke-width="12"/><line x1="-56" y1="146" x2="56" y2="146" stroke="#ff7a00" stroke-width="12" stroke-linecap="round"/></g>';
    };
    var tt = one ? pcTit(P0) : ['Grave com a', 'Televisão Studio'], kick = one ? 'PROPOSTA · ' + (P0.k || 'PODCAST') : 'PROPOSTA COMERCIAL', LB = kick;
    var sub = one ? (P0.sub || '') : on.map(function (p) { return p.name; }).join(' · ');
    pages.push(['', pTV(PW / 2, 210, 860, one ? icon(P0.id) : null) +
      T(PW / 2, 1010, kick, 28, { c: '#ff7a00', w: 700, a: 'middle', ls: 10 }) +
      T(PW / 2, 1110, tt[0], 82, { f: FT, w: 900, a: 'middle' }) + T(PW / 2, 1210, tt[1], tt[1].length > 12 ? 78 : 96, { f: FT, w: 900, a: 'middle', c: 'url(#og)' }) +
      TL(PW / 2, 1290, wrapT(sub, 62).slice(0, 2), 30, 40, { c: '#c9cbd1', a: 'middle' }) +
      T(PW / 2, 1390, 'Preparada para', 26, { c: '#8f9198', a: 'middle' }) + T(PW / 2, 1440, d.client || 'sua empresa', 40, { w: 700, a: 'middle', c: '#f4f4f6' }) +
      '<image href="' + window.TVS_IMG.symbol + '" x="' + (PW / 2 - 150) + '" y="1520" width="70" height="70"/>' + T(PW / 2 - 66, 1550, 'Televisão', 22, { c: '#c9cbd1', ls: 7 }) + T(PW / 2 - 66, 1584, 'Studio', 34, { f: FT, w: 900 })]);
    var b = '', y = 250;
    var flush = function () { pages.push([LB, b]); b = ''; y = 250; };
    var block = function (p) {
      var o = '', yy = 0, its = String(pcIncl(d, p) || '').split('\n').filter(Boolean).slice(0, 7);
      if (!one) { o += T(90, yy + 40, p.name, 48, { f: FT, w: 900, c: 'url(#og)' }); yy += 90; }
      var IS = one ? 52 : 44, CH = one ? 190 : 150;
      o += T(90, yy, 'O QUE ESTÁ INCLUSO', 22, { c: '#ff7a00', w: 700, ls: 6 }); yy += 60;
      its.forEach(function (it) {
        wrapT(it, 62).forEach(function (l, i) { if (!i) o += '<circle cx="106" cy="' + (yy - 9) + '" r="15" fill="url(#og)"/><path d="M99 ' + (yy - 9) + 'l6 6 10-11" fill="none" stroke="#111" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'; else yy += 36; o += T(140, yy, l, 27, { c: '#e6e6ea' }); });
        yy += IS;
      });
      yy += one ? 30 : 16; o += T(90, yy, 'TEMPO DE GRAVAÇÃO', 22, { c: '#ff7a00', w: 700, ls: 6 }); yy += 30;
      var HS = [1, 2, 4].filter(function (h) { return h !== 1 || k.h === 1 || pcPv(d, p, 1) > 0; }), CW = (PW - 180 - (HS.length - 1) * 20) / HS.length, wide = CW > 400;
      HS.forEach(function (h, i) {
        var x = 90 + i * (CW + 20), sel = k.h === h;
        o += '<rect x="' + x + '" y="' + yy + '" width="' + CW + '" height="' + CH + '" rx="28" fill="' + (sel ? '#1a0f06' : '#0f0f12') + '" stroke="' + (sel ? 'url(#og)' : '#2a2a30') + '" stroke-width="' + (sel ? 4 : 2) + '"/>' +
          T(x + (wide ? 40 : 30), yy + (one ? 80 : 64), h + (h === 1 ? ' hora' : ' horas'), wide ? (one ? 48 : 40) : (one ? 40 : 34), { f: FT, w: 900 }) + T(x + (wide ? 40 : 30), yy + (one ? 140 : 118), brl(pcPv(d, p, h)), wide ? (one ? 40 : 34) : (one ? 36 : 30), { f: FT, w: 900, c: sel ? 'url(#og)' : '#c9cbd1' }) +
          (sel ? (wide ? '<rect x="' + (x + CW - 190) + '" y="' + (yy + 30) + '" width="160" height="44" rx="22" fill="url(#og)"/>' + T(x + CW - 110, yy + 60, 'ESCOLHIDO', 18, { a: 'middle', w: 900, c: '#111', ls: 2 }) : '<rect x="' + (x + CW / 2 - 80) + '" y="' + (yy - 20) + '" width="160" height="40" rx="20" fill="url(#og)"/>' + T(x + CW / 2, yy + 7, 'ESCOLHIDO', 17, { a: 'middle', w: 900, c: '#111', ls: 2 })) : '');
      });
      yy += one ? 250 : 200;
      return [o, yy];
    };
    var put = function (o, h) { if (y + h > LIM && y > 250) flush(); b += '<g transform="translate(0,' + y + ')">' + o + '</g>'; y += h; };
    on.forEach(function (p) { var r = block(p); put(r[0], r[1] + (one ? 0 : 20)); });
    // planos mensais (opção à parte, não entram no investimento total)
    (d.planos || []).filter(function (pl) { return pl.prop && pcVaOn(d, pl.svc); }).forEach(function (pl, n) {
      var r = pcPlanCalc(d, pl), its = String(pl.items || '').split('\n').filter(Boolean).slice(0, 5), o = '', yy = 0;
      if (!n) { o += T(90, 0, 'PLANO MENSAL', 22, { c: '#ff7a00', w: 700, ls: 6 }) + T(90, 40, 'Para gravar todo mês, com desconto. É uma opção à parte do investimento abaixo.', 22, { c: '#8f9198' }); yy = 70; }
      var hh = 170 + its.length * 40;
      o += '<rect x="90" y="' + yy + '" width="' + (PW - 180) + '" height="' + hh + '" rx="28" fill="#1a0f06" stroke="url(#og)" stroke-width="3"/>' +
        T(130, yy + 62, pl.name || 'Plano mensal', 40, { f: FT, w: 900 }) + T(130, yy + 102, r.eps + (r.eps > 1 ? ' gravações' : ' gravação') + ' de ' + r.h + 'h por mês (' + (r.prod.name || '') + ')' + (+pl.cuts ? ' + ' + pl.cuts + ' cortes' : ''), 23, { c: '#c9cbd1' }) +
        T(PW - 130, yy + 70, brl(r.val), 52, { f: FT, w: 900, c: 'url(#og)', a: 'end' }) + T(PW - 130, yy + 104, '/mês' + (r.econ ? ' · economia de ' + brl(r.econ) : ''), 21, { c: r.econ ? '#3ecf8e' : '#8f9198', a: 'end', w: 700 });
      its.forEach(function (it, j) { var iy = yy + 160 + j * 40; o += '<circle cx="138" cy="' + (iy - 8) + '" r="6" fill="#ff7a00"/>' + T(156, iy, wrapT(it, 64)[0], 24, { c: '#e6e6ea' }); });
      put(o, yy + hh + 40);
    });

    // cortes
    var c = T(90, 0, 'CORTES PARA REDES SOCIAIS', 22, { c: '#ff7a00', w: 700, ls: 6 }) + T(90, 70, k.n + ' cortes × ' + brl(d.cut) + ' = ' + brl(k.ct), 40, { f: FT, w: 900 });
    var bx = 90, bw = PW - 180, by = 120, fx = bx + bw * (k.n - 4) / 16, ob = wrapT(d.obs, 72);
    c += '<rect x="' + bx + '" y="' + by + '" width="' + bw + '" height="14" rx="7" fill="#1d1d22"/><rect x="' + bx + '" y="' + by + '" width="' + (fx - bx) + '" height="14" rx="7" fill="url(#og)"/><circle cx="' + fx + '" cy="' + (by + 7) + '" r="20" fill="#fff" stroke="#ff7a00" stroke-width="6"/>' +
      T(bx, by + 60, '4 cortes', 22, { c: '#8f9198' }) + T(bx + bw, by + 60, '20 cortes', 22, { c: '#8f9198', a: 'end' }) + TL(90, by + 110, ob, 22, 32, { c: '#8f9198' });
    put(c, Math.max(by + 190, by + 110 + ob.length * 32 + 16));
    // investimento
    var sl = wrapT(on.map(function (p) { return (one ? 'Gravação de ' + k.h + 'h' : p.name.replace(/^Grave seu /, '') + ' ' + k.h + 'h') + ' (' + brl(pcPv(d, p, k.h)) + ')'; }).concat([k.n + ' cortes (' + brl(k.ct) + ')']).join(' + '), 44).slice(0, 3), ih = 140 + sl.length * 32;
    put('<rect x="90" y="0" width="' + (PW - 180) + '" height="' + ih + '" rx="32" fill="url(#og)"/>' + T(140, 70, 'INVESTIMENTO TOTAL', 22, { c: '#111', w: 900, ls: 5 }) + TL(140, 116, sl, 24, 32, { c: '#2a1200' }) +
      T(PW - 140, ih / 2 + 40, brl(k.tot), 84, { f: FT, w: 900, c: '#111', a: 'end' }), ih + 40);
    var ct = d.contact || {}, ch = 130 + [ct.name, ct.phone, ct.email].filter(Boolean).length * 40;
    if (y + ch > PH - 110) flush();
    b += pContact(d, y);
    flush();
    return pages.map(function (p, i, a) { return pFrame(i + 1, a.length, p[0], p[1]); });
  }
  function pkPages(which) { var D = pkDraft(); if (which === 'studio' || which === 'tabela') return []; return which === 'contrato' ? ctrPages(ctrD()) : which === 'podcast' ? podcastSVG(D.podcast) : pacotesSVG(D.pacotes); }
  function pkGet(o, path) { return path.split('.').reduce(function (a, k) { return a == null ? a : a[k]; }, o); }
  function pkSet(o, path, v) { var ks = path.split('.'), last = ks.pop(), t = ks.reduce(function (a, k) { return a[k]; }, o); t[last] = v; }
  function pkIn(path, label, o) {
    o = o || {}; var D = pkDraft()[ST.pk], v = pkGet(D, path); if (v == null) v = '';
    var id = 'pk-' + path.replace(/\./g, '-');
    if (o.ta) return '<label class="pk-f' + (o.cls ? ' ' + o.cls : '') + '" for="' + id + '"><span>' + label + '</span><textarea id="' + id + '" data-pk-k="' + path + '" rows="' + (o.rows || 4) + '">' + esc(v) + '</textarea>' + (o.hint ? '<small>' + o.hint + '</small>' : '') + '</label>';
    return '<label class="pk-f' + (o.cls ? ' ' + o.cls : '') + '" for="' + id + '"><span>' + label + '</span>' + (o.money ? '<div class="pk-money"><b>R$</b>' : '') + '<input id="' + id + '" data-pk-k="' + path + '"' + (o.num || o.money ? ' data-num inputmode="numeric" type="number" min="0" step="' + (o.step || 10) + '"' : '') + ' value="' + esc(v) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>' + (o.money ? '</div>' : '') + (o.hint ? '<small>' + o.hint + '</small>' : '') + '</label>';
  }
  function pkTog(path, on, bare) {
    var inp = '<input type="checkbox" role="switch" data-pk-tog="' + path + '"' + (on ? ' checked' : '') + ' aria-label="Mostrar na proposta"><i></i>';
    return bare ? '<span class="pk-sw2">' + inp + '</span>' : '<label class="pk-sw2" title="Mostrar na proposta">' + inp + '<em>' + (on ? 'Aparece' : 'Oculto') + '</em></label>';
  }
  function lpPanel() {
    var L = pkDraft().studio, f = '';
    var tools = function (g, i, n) { return '<div class="lp-tools">' + (i > 0 ? '<button type="button" class="btn btn-ghost" data-lp-up="' + g + '.' + i + '" aria-label="Subir">↑ Subir</button>' : '') + '<button type="button" class="btn btn-ghost" data-lp-del="' + g + '.' + i + '">Remover</button></div>'; };
    var icSel = function (i) { var v = (L.services[i] || {}).ic || 'film'; return '<label class="pk-f sm"><span>Ícone</span><select data-pk-k="services.' + i + '.ic">' + LP_IC.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === v ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>'; };
    f += '<div class="pk-box"><h3>Página</h3><p class="pk-sub">Tudo aqui é editável. Mude só o que quiser: o que você não mexer continua como está. Depois toque em “Salvar alterações” e a página <b>portaltelevisaostudio.com.br/studio</b> atualiza na hora.</p>' +
      '<div class="pk-row pk-tr">' + pkTog('showPortfolio', L.showPortfolio !== false) + '<span class="pk-sub" style="margin:0">Mostrar o portfólio (“Produções que já estão no ar”), com os vídeos de clientes e programas.</span></div>' +
      '<div class="pk-row pk-tr">' + pkTog('showPrices', L.showPrices !== false) + '<span class="pk-sub" style="margin:0">Mostrar os valores na página (desligado: tudo aparece como “Sob consulta”). Pacote com valor 0 aparece como “Sob consulta”.</span></div>' +
      '</div>';
    f += '<div class="pk-box"><h3>Abertura</h3>' + pkIn('coverK', 'Frase acima do título (em laranja)') + pkIn('hero.kick', 'Etiquetas no topo (uma por linha)', { ta: 1, rows: 3 }) + '<div class="pk-row">' + pkIn('hero.title', 'Título (parte branca)') + pkIn('hero.hl', 'Título (parte laranja)') + '</div>' + pkIn('hero.sub', 'Texto de apresentação', { ta: 1, rows: 4 }) + pkIn('trust', 'Destaques abaixo dos botões (um por linha; a parte antes da barra | sai em negrito)', { ta: 1, rows: 3 }) + '</div>';
    f += '<div class="pk-box"><h3>Produtos</h3>' + pkIn('svcTitle', 'Título da seção') + pkIn('svcLead', 'Texto da seção', { ta: 1, rows: 2 }) + '<p class="pk-sub">Os produtos (Grave seu Podcast, Grave seu Programa, Mídias Sociais, Mídias Sociais Plus e Videoaulas, quando ativado), o que está incluso e os valores de 1, 2 e 4 horas vêm do <b>CRIATIVO STUDIO</b>. Edite lá e toque em “Salvar alterações”: a página atualiza junto.</p></div>';
    f += '<div class="pk-box"><h3>Qual produto é para mim?</h3>' + pkIn('compTitle', 'Título da seção') + pkIn('compLead', 'Texto da seção', { ta: 1, rows: 2 }) + pkIn('comp.podcast', 'Para quem é o Grave seu Podcast') + pkIn('comp.programa', 'Para quem é o Grave seu Programa') + pkIn('comp.midias', 'Para quem é o Mídias Sociais') + pkIn('comp.plus', 'Para quem é o Mídias Sociais Plus') + pkIn('comp.videoaulas', 'Para quem é o Videoaulas') + '<p class="pk-sub">O comparativo mostra também técnico de gravação, videomaker, chroma-key e fundo infinito, cenário e cortes de cada produto, e os valores de 2 e 4 horas do CRIATIVO STUDIO.</p></div>';
    f += '<div class="pk-box"><h3>Localização</h3>' + pkIn('locTitle', 'Título da seção') + pkIn('locNote', 'Informações para chegar (opcional)', { ta: 1, rows: 2, ph: 'Ex.: estacionamento no prédio, acesso por elevador' }) + '<p class="pk-sub">O endereço e o horário vêm de Informações do site. A página mostra o mapa e os botões do Google Maps e do Waze.</p></div>';
    f += '<div class="pk-box"><h3>Cortes</h3>' + pkIn('prodTitle', 'Título da seção') + pkIn('prodLead', 'Texto da seção', { ta: 1, rows: 2 }) + '<p class="pk-sub">O valor de cada corte também vem do CRIATIVO STUDIO.</p></div>';
    f += '<div class="pk-box"><h3>Perguntas frequentes</h3>' + (L.faq || []).map(function (x, i) { return '<div class="pk-pack">' + pkIn('faq.' + i + '.q', 'Pergunta') + pkIn('faq.' + i + '.a', 'Resposta', { ta: 1, rows: 3 }) + tools('faq', i) + '</div>'; }).join('') + '<button type="button" class="btn btn-ghost" data-lp-add="faq">+ Adicionar pergunta</button></div>';
    f += '<div class="pk-box"><h3>Formulário de orçamento</h3>' + pkIn('orcTitle', 'Título') + pkIn('orcLead', 'Texto', { ta: 1, rows: 2 }) + '<p class="pk-sub">Os pedidos chegam na aba Mensagens. O botão de WhatsApp, o endereço e o horário vêm de Configurações; as fotos do estúdio, da aba Studios; o portfólio, da aba Programas.</p></div>';
    return '<div class="pk-acts"><button class="btn btn-primary" data-pk-save>Salvar alterações</button><a class="btn btn-ghost" href="/studio/" target="_blank" rel="noopener">Ver a página</a><span class="pk-dirty"' + (ST.pkDirty ? '' : ' hidden') + '>Alterações não salvas</span></div>' +
      '<style>.pk-f select{width:100%;min-height:46px;border-radius:12px;background:#000;color:inherit;border:1px solid #2e2e34;padding:0 12px;font:inherit;-webkit-appearance:none;appearance:none}.lp-tools{display:flex;gap:8px;justify-content:flex-end;margin-top:8px}.lp-tools .btn{min-height:36px;padding:0 12px;font-size:13px}</style><form class="pk-form" onsubmit="return false" style="max-width:760px">' + f + '</form>';
  }
  /* ---------- CARROSSEL da landing page (depois de "Conheça o estúdio") ---------- */
  function carCfg() { return Object.assign({ on: false, titulo: 'GRAVE SEUS SONHOS E FORTALEÇA SUA MARCA!' }, (ST.content && ST.content.carrosselCfg) || {}); }
  function carPanel() {
    var cf = carCfg(), n = (ST.content.carrossel || []).length;
    return '<div class="pk-box car-cfg"><h3>CARROSSEL na landing page</h3>' +
      '<label class="car-sw"><input type="checkbox" data-car-on' + (cf.on ? ' checked' : '') + '><span class="car-tg" aria-hidden="true"></span><span><b>' + (cf.on ? 'Ligado' : 'Desligado') + '</b><small>' + (cf.on ? 'Aparece na landing page, logo depois dos vídeos do Studio.' : 'Não aparece na landing page.') + '</small></span></label>' +
      '<div class="pk-row"><label class="pk-f" style="flex:1"><span>Título que aparece na página</span><input data-car-tit maxlength="90" value="' + esc(cf.titulo) + '"></label></div>' +
      '<button class="btn btn-primary" data-car-save>Salvar título</button>' +
      (cf.on && !n ? '<p class="hint" style="margin-top:10px">Ligado, mas ainda sem itens: adicione vídeos, fotos ou espaços à venda abaixo para ele aparecer.</p>' : '') +
      '<p class="hint" style="margin-top:10px">“Espaço à venda” mostra o cartão laranja “Sua marca aqui”: quem toca nele abre o WhatsApp comercial com a mensagem pronta.</p></div>' +
      renderList('carrossel').replace(/<div class="work-head"><h1>Carrossel<\/h1>/, '<div class="work-head car-head"><h2>Itens do carrossel</h2>');
  }
  function carSalvar(on) {
    var cf = carCfg(), t = document.querySelector('[data-car-tit]');
    return api({ action: 'car_cfg', on: (on == null ? cf.on : on) ? '1' : '0', titulo: t ? t.value : cf.titulo }).then(function (j) { toast(j.msg || 'Salvo.'); render(); }).catch(function (er) { toast(er.message, true); });
  }
  document.addEventListener('change', function (e) { if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-car-on')) carSalvar(e.target.checked); });
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-car-save]')) carSalvar(null); });
  /* ---------- GALERIA DE FOTOS da landing page (logo depois do topo da página) ---------- */
  function galPanel() {
    var L = ST.content.galeria || [], on = L.filter(function (x) { return !x.off; }).length;
    return '<div class="pk-box car-cfg"><h3>GALERIA DE FOTOS na landing page</h3>' +
      '<p class="pk-sub">' + (on ? on + (on === 1 ? ' foto aparece' : ' fotos aparecem') + ' no carrossel, logo depois do topo da landing page. Elas passam sozinhas a cada 4 segundos; o visitante pode arrastar com o dedo, usar as setas e tocar para ver em tela cheia.' : 'Nenhuma foto aparecendo: a GALERIA DE FOTOS fica fora da landing page até você adicionar ou ligar uma foto.') + '</p>' +
      '<p class="hint" style="margin-top:8px">Vale foto vertical ou horizontal: ela aparece inteira, sem cortes, com a própria foto desfocada preenchendo o fundo. Use as setas para mudar a ordem. Para tirar uma foto sem apagar, edite e marque “Não (fica guardada)”.</p>' +
      '<div class="pk-acts" style="margin-top:12px"><a class="btn btn-ghost" href="/studio/#galeria" target="_blank" rel="noopener">Ver na landing page</a></div></div>' +
      renderList('galeria').replace(/<div class="work-head"><h1>Galeria de fotos<\/h1>/, '<div class="work-head car-head"><h2>Fotos da galeria</h2>');
  }
  /* ---------- PARTICIPAÇÃO: "Sua marca na nossa programação" na landing page ---------- */
  var PART_DEF = { on: false, showPrice: false, titulo: 'SUA MARCA NA NOSSA PROGRAMAÇÃO!', lead: 'Escolha como a sua marca entra na programação da Televisão Studio. Todos os formatos geram conteúdo para a TV e para as redes.', pacotes: [
    { id: 'p1', estilo: 'destaque', selo: 'Mais procurado', nome: 'Convidado', desc: 'Você grava com a gente, conta como a sua empresa funciona e sai com o conteúdo do mês pronto.', itens: 'Entrevista exibida na programação da TV\nCortes verticais para as redes sociais\nFotos do dia da gravação', preco: '', periodo: '' },
    { id: 'p2', estilo: 'escuro', selo: '', nome: 'Patrocinador do programa', desc: 'A sua marca apresenta um programa da Televisão Studio, com menção durante a conversa.', itens: 'Menção da marca durante o programa\nMarca na abertura e no encerramento\nMarca nos cortes do programa', preco: '', periodo: '' },
    { id: 'p3', estilo: 'prata', selo: 'Exclusivo', nome: 'Patrocinador da temporada', desc: 'A sua marca acompanha todos os programas da temporada e é a única do seu segmento.', itens: 'Exclusividade de segmento\nPresença em todos os programas da temporada\nPresença nos posts de divulgação', preco: '', periodo: '' }] };
  function partData() {
    if (!ST.partD) { var c0 = ST.content && ST.content.participacao; ST.partD = JSON.parse(JSON.stringify(c0 && c0.pacotes ? c0 : PART_DEF)); }
    return ST.partD;
  }
  function partPanel() {
    var D = partData(), ES = [['destaque', 'Destaque (laranja)'], ['escuro', 'Escuro'], ['prata', 'Prateado']];
    var sw = function (k, on, t1, t0, d1, d0) { return '<label class="car-sw"><input type="checkbox" data-part-k="' + k + '"' + (on ? ' checked' : '') + '><span class="car-tg" aria-hidden="true"></span><span><b>' + (on ? t1 : t0) + '</b><small>' + (on ? d1 : d0) + '</small></span></label>'; };
    var f = function (i, k, lab, v, o) { o = o || {}; return '<label class="pk-f"' + (o.full ? ' style="flex:1 1 100%"' : '') + '><span>' + lab + '</span>' + (o.area ? '<textarea data-part-i="' + i + '" data-part-f="' + k + '" rows="' + (o.rows || 3) + '" maxlength="' + (o.max || 600) + '">' + esc(v || '') + '</textarea>' : '<input data-part-i="' + i + '" data-part-f="' + k + '" maxlength="' + (o.max || 60) + '" value="' + esc(v || '') + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>') + '</label>'; };
    var h = '<div class="pk-box car-cfg"><h3>PARTICIPAÇÃO na landing page</h3>' +
      sw('on', D.on, 'Ligado', 'Desligado', 'O botão “' + esc(D.titulo) + '” aparece na landing page, logo depois do carrossel.', 'Não aparece na landing page.') +
      sw('showPrice', D.showPrice, 'Mostrando preços', 'Sem preços', 'Cada formato mostra o preço que estiver preenchido.', 'Os formatos aparecem com “Valores sob consulta pelo WhatsApp”.') +
      '<div class="pk-row">' + f(-1, 'titulo', 'Texto do botão na landing page', D.titulo, { full: 1, max: 90 }) + f(-1, 'lead', 'Frase de apresentação (opcional)', D.lead, { full: 1, area: 1, rows: 2, max: 240 }) + '</div>' +
      '<p class="hint">Ao tocar em “Quero este formato”, o cliente vai para o WhatsApp com a mensagem “Tenho interesse em divulgar minha marca na programação” e o nome do formato.</p></div>';
    h += D.pacotes.map(function (x, i) {
      return '<div class="pk-box part-ed part-' + esc(x.estilo) + '"><div class="part-ed-h"><h3>' + (i + 1) + '. ' + esc(x.nome || 'Novo formato') + '</h3><div class="acts">' +
        '<button class="icon-btn" data-part-mv="-1" data-i="' + i + '" aria-label="Subir"' + (i === 0 ? ' disabled' : '') + '>' + ico('up') + '</button>' +
        '<button class="icon-btn" data-part-mv="1" data-i="' + i + '" aria-label="Descer"' + (i === D.pacotes.length - 1 ? ' disabled' : '') + '>' + ico('down') + '</button>' +
        '<button class="icon-btn danger" data-part-del="' + i + '" aria-label="Apagar formato">' + ico('trash') + '</button></div></div>' +
        '<div class="pk-row"><label class="pk-f"><span>Estilo do cartão</span><select data-part-i="' + i + '" data-part-f="estilo">' + ES.map(function (e) { return '<option value="' + e[0] + '"' + (x.estilo === e[0] ? ' selected' : '') + '>' + e[1] + '</option>'; }).join('') + '</select></label>' +
        f(i, 'selo', 'Selo (opcional)', x.selo, { max: 30, ph: 'Ex.: Mais procurado, Exclusivo' }) + '</div>' +
        '<div class="pk-row">' + f(i, 'nome', 'Nome do formato', x.nome, { full: 1, max: 60 }) + f(i, 'desc', 'Descrição', x.desc, { full: 1, area: 1, rows: 3, max: 240 }) + f(i, 'itens', 'O que inclui (um por linha)', x.itens, { full: 1, area: 1, rows: 4, max: 600 }) + '</div>' +
        '<div class="pk-row">' + f(i, 'preco', 'Preço (opcional)', x.preco, { max: 30, ph: 'Ex.: R$ 1.500' }) + f(i, 'periodo', 'Complemento do preço', x.periodo, { max: 40, ph: 'Ex.: por programa, por mês' }) + '</div></div>';
    }).join('');
    return h + '<div class="part-bar"><button class="btn btn-ghost" data-part-add>+ Adicionar formato</button><button class="btn btn-primary" data-part-save>Salvar participação</button></div>';
  }
  function partLer() {
    var D = partData();
    document.querySelectorAll('[data-part-f]').forEach(function (el) { var i = +el.getAttribute('data-part-i'), k = el.getAttribute('data-part-f'); if (i < 0) D[k] = el.value; else if (D.pacotes[i]) D.pacotes[i][k] = el.value; });
    document.querySelectorAll('[data-part-k]').forEach(function (el) { D[el.getAttribute('data-part-k')] = el.checked; });
    return D;
  }
  function partSalvar() {
    var D = partLer();
    return api({ action: 'part_save', data: JSON.stringify(D) }).then(function (j) { ST.partD = null; toast(j.msg || 'Salvo.'); render(); }).catch(function (er) { toast(er.message, true); });
  }
  document.addEventListener('change', function (e) { if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-part-k')) partSalvar(); });
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var b;
    if (e.target.closest('[data-part-save]')) { partSalvar(); return; }
    if (e.target.closest('[data-part-add]')) { var D = partLer(); D.pacotes.push({ id: 'p' + Date.now().toString(36), estilo: 'escuro', selo: '', nome: 'Novo formato', desc: '', itens: '', preco: '', periodo: '' }); render(); return; }
    if ((b = e.target.closest('[data-part-del]'))) { if (!armed(b)) return; var D2 = partLer(); D2.pacotes.splice(+b.getAttribute('data-part-del'), 1); render(); toast('Formato removido. Toque em “Salvar participação” para confirmar.'); return; }
    if ((b = e.target.closest('[data-part-mv]'))) { var D3 = partLer(), i = +b.getAttribute('data-i'), j = i + +b.getAttribute('data-part-mv'); if (j < 0 || j >= D3.pacotes.length) return; var t = D3.pacotes[i]; D3.pacotes[i] = D3.pacotes[j]; D3.pacotes[j] = t; render(); }
  });
  function waPadrao() { var d = String((ST.content && ST.content.settings && ST.content.settings.whatsapp) || '').replace(/\D/g, ''); if (d.length < 10 || /^(55)?11999990000$/.test(d)) d = '62994678645'; d = d.replace(/^55(?=\d{10,11}$)/, ''); return d.length === 11 ? '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7) : d.length === 10 ? '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6) : d; }
  /* ---------- STORIES da landing page (com colaboradores que só veem esta página) ---------- */
  function lpsPage() {
    var L = ST.content.lpstories || [], t = Math.floor(Date.now() / 1000), noAr = L.filter(function (x) { return !x.expires || x.expires > t; }).length;
    var h = renderList('lpstories').replace('<div class="work-head">', '<div class="lps-top"><span class="lps-dot' + (noAr ? ' on' : '') + '"></span><b>' + (noAr ? noAr + ' stor' + (noAr === 1 ? 'y' : 'ies') + ' no ar na landing page' : 'Nenhum story no ar: o espaço não aparece na landing page') + '</b></div><div class="work-head">');
    if (!isOwner() || ST.viewAs) return h;
    var c = ST.cred, eq = (ST.team || []).filter(function (u) { return u.role !== 'owner' && tmPerms(u).indexOf('lpstories') > -1 && tmPerms(u).length === 1; });
    h += '<div class="panel lps-team"><strong>Colaboradores dos Stories</strong><p class="hint">Pessoas que entram no painel e só veem esta página: gravam e publicam stories, mais nada.</p>';
    if (c) h += '<div class="panel cred"><strong>' + (c.kind === 'new' ? 'Envie estes dados para ' : 'Nova senha provisória de ') + esc(c.name) + '</strong><pre id="credText">' + esc(credText(c)) + '</pre>' +
      '<div class="acts"><button class="btn btn-primary" data-copycred>Copiar dados</button><a class="btn btn-ghost" href="https://wa.me/?text=' + encodeURIComponent(credText(c)) + '" target="_blank" rel="noopener">Enviar pelo WhatsApp</a><button class="btn btn-ghost" data-credok>Já enviei</button></div>' +
      '<p class="hint">Esta senha aparece só agora. A pessoa cria a senha dela no primeiro acesso.</p></div>';
    h += eq.length ? '<ul class="lps-eq">' + eq.map(function (u) { return '<li><span class="avatar">' + esc(initials(u.name)) + '</span><span><b>' + esc(u.name) + '</b><small>@' + esc(u.user) + (u.active === false ? ' · pausado' : u.mustChange ? ' · ainda não entrou' : '') + '</small></span><button class="btn btn-ghost danger-btn" data-tdel="' + esc(u.id) + '">Remover</button></li>'; }).join('') + '</ul>' : '<p class="muted" style="margin:8px 0 4px">Nenhum colaborador ainda.</p>';
    h += '<form class="form tm-form" id="lpsTeamForm" autocomplete="off"><strong>Adicionar colaborador</strong>' +
      '<div class="two"><div class="field"><label for="lps-name">Nome</label><input id="lps-name" name="name" maxlength="60" required placeholder="Ex.: Ana Souza"></div>' +
      '<div class="field"><label for="lps-user">Usuário para entrar</label><input id="lps-user" name="user" maxlength="40" required spellcheck="false" autocapitalize="off" placeholder="ana.souza"></div></div>' +
      '<div class="field"><label for="tm-pass">Senha provisória</label><div class="passrow"><input id="tm-pass" name="pass" value="' + genPass() + '" minlength="10" required spellcheck="false" autocapitalize="off"><button type="button" class="btn btn-ghost" data-genpass>Gerar outra</button></div><p class="hint">A pessoa troca por uma senha dela no primeiro acesso.</p></div>' +
      '<input type="hidden" name="perfil" value="stories"><button class="btn btn-primary" type="submit">Adicionar colaborador</button></form></div>';
    return h;
  }
  ['input', 'change'].forEach(function (ev) { document.addEventListener(ev, function (e) { if (document.getElementById('cmCtrEst')) setTimeout(cmCtrEstado, 0); var f2 = e.target && e.target.closest && e.target.closest('#cmCliForm2'), tt = document.getElementById('cmfTot'); if (f2 && tt) tt.innerHTML = cmfTotTxt(cmfLer(f2)); }); });
  document.addEventListener('input', function (e) {
    if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-cm-busca')) { var q = e.target.value.trim().toLowerCase(); document.querySelectorAll('.cm-pick[data-nome], .cm-cl[data-nome], .cm-clc[data-nome]').forEach(function (x) { x.style.display = !q || x.getAttribute('data-nome').indexOf(q) > -1 ? '' : 'none'; }); return; } if (e.target && e.target.id === 'lps-name') { var u = document.getElementById('lps-user'); if (u && !u.dataset.touched) u.value = suggestUser(e.target.value); } if (e.target && e.target.id === 'lps-user') e.target.dataset.touched = '1'; });
  document.addEventListener('submit', function (e) {
    var f = e.target; if (!f || f.id !== 'lpsTeamForm') return; e.preventDefault();
    var cred = { name: f.name.value.trim(), user: f.user.value.trim(), pass: f.pass.value };
    var fd = new FormData(f); fd.append('action', 'team_add');
    submitBtn(f, api(fd).then(function (j) { ST.cred = cred; ST.cred.kind = 'new'; return j; }));
  });
  /* =================== CENTRAL DE MÍDIA: conteúdo dos clientes nos espaços comprados =================== */
  var CM_ESP = [
    ['tv', 'Comercial na TV', 'Página Início, dentro da TV grande do topo', 'h'],
    ['news', 'Vitrine Notícias', 'Página Notícias, entre a manchete e “Mais notícias”', 'h'],
    ['art', 'Rodapé da Matéria', 'No fim de todas as matérias do portal', 'h'],
    ['live', 'Vitrine Ao vivo', 'Página Ao vivo, abaixo da grade do STUDIO+', 'h'],
    ['materia', 'Matéria publicitária', 'Matéria do cliente com a etiqueta “Publicidade”', 'h'],
    ['st_portal', 'Stories do portal', 'Bolinhas no topo da página Início', 'v'],
    ['st_studio', 'Stories do Studio', 'Cartões logo abaixo da TV da página Início', 'v'],
    ['st_lp', 'Stories da landing page', 'Bolinhas acima de Produtos, na landing page', 'v'],
    ['carrossel', 'Carrossel', 'Landing page, depois de “Conheça o estúdio”', 'q'],
    ['prog', 'Participação na programação', 'Marca nos programas da TV (só registra o contrato e o período)', 'p']
  ];
  var CM_DUR = [['7d', '1 semana'], ['15d', '15 dias'], ['1m', '1 mês'], ['2m', '2 meses'], ['3m', '3 meses'], ['6m', '6 meses'], ['12m', '1 ano']];
  var CM_ED = [['cidade', 'Cidade'], ['economia', 'Economia'], ['saude', 'Saúde'], ['entretenimento', 'Entretenimento'], ['esportes', 'Esportes'], ['politica', 'Política']];
  ST.cm = ST.cm || { v: 'inicio', adv: '', d: null };
  function cmEspNome(k) { var i = -1; CM_ESP.forEach(function (x, j) { if (x[0] === k) i = j; }); return i > -1 ? (i + 1) + ' · ' + CM_ESP[i][1] : k; }
  function cmHoje() { return Math.floor(Date.now() / 1000); }
  function cmSt(cp) { /* situação da publicação */
    var t = cmHoje();
    if (cp.status === 'pendente') return ['pend', 'Esperando aprovação'];
    if (cp.status === 'recusada') return ['off', 'Recusada'];
    if (cp.status === 'pausada') return ['pause', 'Pausada'];
    if (cp.status === 'encerrada') return ['off', 'Tirada do ar'];
    if (cp.fimTs && cp.fimTs < t) return ['off', 'Encerrada em ' + ctBR(cp.fim)];
    if (cp.iniTs && cp.iniTs > t) return ['agen', 'Agendada para ' + ctBR(cp.ini)];
    var l = Math.ceil((cp.fimTs - t) / 86400);
    return l <= 5 ? ['soon', l <= 1 ? 'Vence ' + (l === 1 ? 'amanhã' : 'hoje') : 'Vence em ' + l + ' dias'] : ['ok', 'No ar até ' + ctBR(cp.fim)];
  }
  function cmAdv(id) { return (ST.content.advertisers || []).filter(function (x) { return x.id === id; })[0]; }
  function cmCamps() { return ST.content.campanhas || []; }
  function cmCtrPer(x) { /* período atual do contrato (com renovação automática) */
    if (!x || !/^\d{4}-\d{2}-\d{2}$/.test(x.inicio || '')) return null;
    var m = Math.max(1, +x.meses || 1), ini = x.inicio, fim = ctEnd(ini, m), n = 0, h = ctToday();
    if (x.autoRenova !== false) while (fim < h && n < 240) { ini = ctAdd(fim, 1); fim = ctEnd(ini, m); n++; }
    return { ini: ini, fim: fim, renov: n, parado: fim < h, fut: ini > h };
  }
  function cmCtrsDe(id) { return (ST.content.contratos || []).filter(function (x) { return x.advId === id && x.tipo !== 'podcast'; }); }
  function cmCtrAtivo(id) { return cmCtrsDe(id).filter(function (x) { var p = cmCtrPer(x); return p && !p.parado; })[0]; }
  function cmCtrUsado(num) { return cmCamps().some(function (x) { return x.ctrNum === num; }); }
  function cmCtrLivre(id) { return cmCtrsDe(id).filter(function (x) { var p = cmCtrPer(x); return p && !p.parado && !cmCtrUsado(x.numero); })[0]; } /* contrato ativo que ainda não tem publicação */
  function cmCliSt(a) {
    var ct = cmCtrAtivo(a.id), cts = cmCtrsDe(a.id), pub = cmCamps().some(function (x) { return x.advId === a.id && ['ok', 'soon'].indexOf(cmSt(x)[0]) > -1; });
    return '<div class="cm-flow"><span class="ok">Cadastro ✓</span><span class="' + (ct ? 'ok' : cts.length ? 'warn' : 'no') + '">' + (ct ? 'Contrato ✓' : cts.length ? 'Contrato parado' : 'Falta contrato') + '</span><span class="' + (pub ? 'ok' : 'no') + '">' + (pub ? 'Publicado ✓' : 'Não publicado') + '</span></div>';
  }
  function cmMidia(cp, cls) {
    var f = cp.fileTmp || (cp.file ? fileUrl(cp.file) : '');
    if (!f) return '<span class="cm-noimg">Sem mídia</span>';
    return (cp.fileKindTmp || cp.fileKind) === 'video' ? '<video class="' + (cls || '') + '" src="' + esc(f) + '#t=0.5" muted playsinline preload="metadata"></video>' : '<img class="' + (cls || '') + '" src="' + esc(f) + '" alt="">';
  }
  function fileUrl(p) { return /^(https?:|blob:|data:|\/)/.test(p) ? p : '/' + p; }
  function cmStats(cp) { /* exibições e cliques de cada espaço da publicação */
    var S = adStats(), it = cp.items || {}, r = {}, add = function (k, o) { if (!o) return; r[k] = r[k] || cmZ(); ['v', 'o', 'l', 'w', 'c'].forEach(function (q) { r[k][q] += +o[q] || 0; }); };
    if (it.mat && S[it.mat]) add('materia', S[it.mat].materia);
    if (it.com && S[it.com]) ['tv', 'news', 'art', 'live'].forEach(function (k) { add(k, S[it.com][k]); });
    if (it.stp && S[it.stp]) add('st_portal', S[it.stp].st);
    if (it.lps && S[it.lps]) { add('st_studio', S[it.lps].st); add('st_lp', S[it.lps].lp); }
    if (it.car && S[it.car]) add('carrossel', S[it.car].car);
    return r;
  }
  function cmZ() { return { v: 0, o: 0, l: 0, w: 0, c: 0 }; }
  function cmSoma(lst) { var t = cmZ(); lst.forEach(function (x) { ['v', 'o', 'l', 'w', 'c'].forEach(function (q) { t[q] += x[q] || 0; }); }); return t; }
  function cmPct(a, b) { return b ? (a / b * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%' : '—'; }
  function cmMetBox(t, tit) { /* quadro de métricas */
    var cl = t.c || (t.l + t.w);
    return '<div class="cm-met">' + (tit ? '<b class="cm-met-t">' + tit + '</b>' : '') + '<div class="cm-met-g">' +
      '<div><b>' + t.v + '</b><small>Exibições<br>(apareceu na tela)</small></div><div><b>' + t.o + '</b><small>Visualizações<br>(abriu ou assistiu)</small></div>' +
      '<div><b>' + t.l + '</b><small>Cliques no<br>link do site</small></div><div><b>' + t.w + '</b><small>Cliques no<br>WhatsApp</small></div>' +
      '<div><b>' + cl + '</b><small>Cliques<br>no total</small></div><div><b>' + cmPct(cl, t.v) + '</b><small>Taxa de cliques<br>(cliques ÷ exibições)</small></div></div></div>';
  }
  function cmDias(cp) { var h = ctToday(), ini = cp.ini || h, fim = cp.fim || h, d = function (a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000); }; return { no: Math.max(0, Math.min(d(ini, h), d(ini, fim)) + 1), faltam: Math.max(0, d(h, fim)) }; }
  function cmMetricas() {
    var A = (ST.content.advertisers || []).slice().sort(function (x, y) { return String(x.name).localeCompare(String(y.name)); });
    var linhas = A.map(function (a) { var cs = cmCamps().filter(function (x) { return x.advId === a.id; }); var per = []; cs.forEach(function (cp) { var S = cmStats(cp); Object.keys(S).forEach(function (k) { per.push(S[k]); }); }); return { a: a, t: cmSoma(per), n: cs.length }; }).filter(function (x) { return x.n; });
    var geral = cmSoma(linhas.map(function (x) { return x.t; }));
    return '<p class="hint" style="margin:0 0 10px">Números desde o início de cada publicação feita pela Central. Toque no cliente para ver por espaço e enviar o relatório pelo WhatsApp.</p>' + cmMetBox(geral, 'Todos os clientes') +
      (linhas.length ? linhas.sort(function (x, y) { return y.t.v - x.t.v; }).map(function (x) { var cl = x.t.c || (x.t.l + x.t.w); return '<button type="button" class="cm-metcli" data-cm-cli="' + esc(x.a.id) + '" data-cm-rel="1"><span class="avatar">' + esc(initials(x.a.name)) + '</span><span class="cm-cl-n"><b>' + esc(x.a.name) + '</b><small>' + x.t.v + ' exibições · ' + x.t.o + ' visualizações · ' + cl + ' cliques (site ' + x.t.l + ', WhatsApp ' + x.t.w + ') · taxa ' + cmPct(cl, x.t.v) + '</small></span><span class="cm-cl-go">›</span></button>'; }).join('') : '<p class="muted">Ainda não há publicações feitas pela Central.</p>');
  }
  function cmHomeBtn() { /* botão em destaque na Visão geral */
    var C0 = cmCamps(), no = C0.filter(function (x) { return cmSt(x)[0] === 'ok' || cmSt(x)[0] === 'soon'; }).length, ve = C0.filter(function (x) { return cmSt(x)[0] === 'soon'; }).length, pe = C0.filter(function (x) { return x.status === 'pendente'; }).length;
    return '<button type="button" class="cm-homebtn" data-tab-go="central"><span class="cm-hb-ic">' + ico('ads') + '</span><span style="flex:1"><b>CENTRAL DE MÍDIA</b><small>Publique o conteúdo dos clientes nos espaços que eles compraram</small></span>' +
      '<span class="cm-hb-n">' + no + '<small>no ar</small></span>' + (ve ? '<span class="cm-hb-n warn">' + ve + '<small>vencendo</small></span>' : '') + (pe ? '<span class="cm-hb-n warn">' + pe + '<small>aprovar</small></span>' : '') + '</button>';
  }
  function renderCentral() {
    var v = ST.cm.v, C0 = cmCamps(), cfg = ST.content.centralCfg || {};
    var nav = [['clientes', '1 · Clientes'], ['contrato', '2 · Contrato'], ['novo', '3 · Publicar'], ['mapa', '🗺 Mapa'], ['inicio', 'Resumo'], ['metricas', '📊 Métricas'], ['agenda', 'Agenda']];
    if (!ST.cmSync) { ST.cmSync = 1; api({ action: 'cm_sync' }).then(function (j) { if (j && j.n) { toast(j.msg); render(); } }).catch(function () {}); }
    var h = '<section class="cm-hero"><span class="cm-kick">' + ico('ads') + 'Espaços comerciais</span><h1>CENTRAL DE MÍDIA</h1><p>Siga as etapas: <b>1 · Clientes</b> (cadastro e espaços escolhidos), <b>2 · Contrato</b> e <b>3 · Publicar</b>. A publicação sai do ar sozinha no fim do período.</p></section>' +
      '<div class="cm-tabs">' + nav.map(function (n) { return '<button type="button" data-cm-v="' + n[0] + '"' + (v === n[0] || (v === 'cliente' && n[0] === 'clientes') ? ' aria-pressed="true"' : '') + '>' + n[1] + '</button>'; }).join('') + '</div>';
    if (v === 'novo') return h + cmForm();
    if (v === 'contrato') return h + cmContrato();
    if (v === 'clientes') return h + cmClientes();
    if (v === 'cliente') return h + cmCliente(ST.cm.adv);
    if (v === 'agenda') return h + cmAgenda();
    if (v === 'lixeira') return h + cmLixeira();
    if (v === 'metricas') return h + cmMetricas();
    if (v === 'mapa') return h + cmMapa();
    /* início */
    var s = { ok: 0, agen: 0, soon: 0, pend: 0 }; C0.forEach(function (x) { var k = cmSt(x)[0]; if (k in s) s[k]++; });
    h += '<div class="cm-stats"><div><b>' + (s.ok + s.soon) + '</b><span>no ar</span></div><div><b>' + s.agen + '</b><span>agendadas</span></div><div' + (s.soon ? ' class="warn"' : '') + '><b>' + s.soon + '</b><span>vencendo em até 5 dias</span></div><div' + (s.pend ? ' class="warn"' : '') + '><b>' + s.pend + '</b><span>esperando aprovação</span></div></div>';
    var pend = C0.filter(function (x) { return x.status === 'pendente'; });
    if (pend.length) h += '<section class="cm-sec"><h2>Esperando aprovação</h2>' + pend.map(function (x) { return cmCard(x, true); }).join('') + '</section>';
    var venc = C0.filter(function (x) { return cmSt(x)[0] === 'soon'; });
    if (venc.length) h += '<section class="cm-sec"><h2>Vencendo nos próximos dias</h2>' + venc.map(function (x) { return cmCard(x); }).join('') + '</section>';
    var ativos = C0.filter(function (x) { var k = cmSt(x)[0]; return k === 'ok' || k === 'agen' || k === 'pause'; });
    h += '<section class="cm-sec"><h2>No ar e agendadas</h2>' + (ativos.length ? ativos.map(function (x) { return cmCard(x); }).join('') : '<p class="muted">Nenhuma publicação ainda. Toque em <b>+ Nova publicação</b> para começar.</p>') + '</section>';
    h += cmAntigos();
    var nLx = (ST.content.lixeira || []).length; h += '<button type="button" class="cm-trocar" data-cm-v="lixeira">🗑 Lixeira' + (nLx ? ' (' + nLx + ')' : '') + ' · itens excluídos ficam 30 dias</button>';
    if (isOwner() && !ST.viewAs) h += '<section class="cm-sec"><h2>Configurações</h2><label class="car-sw"><input type="checkbox" data-cm-aprov' + (cfg.aprovacao ? ' checked' : '') + '><span class="car-tg" aria-hidden="true"></span><span><b>Aprovação do dono ' + (cfg.aprovacao ? 'ligada' : 'desligada') + '</b><small>' + (cfg.aprovacao ? 'O que os colaboradores publicarem espera a sua aprovação antes de ir ao ar.' : 'O que os colaboradores publicarem vai direto ao ar.') + '</small></span></label>' +
      '<p class="hint">Para dar acesso só à Central a um colaborador: Equipe → Adicionar pessoa → perfil <b>Central de Mídia</b>.</p>' +
      '<div class="cm-precos"><h3>Tabela de preços dos espaços</h3><p class="hint">Aparece no site, no modo apresentação, quando o senhor toca em “Mostrar valores”. Deixe em branco o que não quiser mostrar.</p>' +
      CM_ESP.map(function (e, i) { var pv = ((cfg.precos || {})[e[0]]) || 0; return '<div class="cm-preco"><span><b>' + (i + 1) + '</b>' + e[1] + '</span><div class="pk-money"><b>R$</b><input data-cm-preco="' + e[0] + '" type="text" inputmode="decimal" placeholder="0,00" value="' + esc(cmNumTxt(pv)) + '"></div></div>'; }).join('') +
      '<button type="button" class="btn btn-primary" data-cm-precosave>Salvar tabela de preços</button></div></section>';
    return h;
  }
  function cmCard(cp, aprovar) {
    var a = cmAdv(cp.advId), st = cmSt(cp), S = cmStats(cp), T = cmSoma(Object.keys(S).map(function (k) { return S[k]; })), tv = T.v, tc = T.c || (T.l + T.w), dd = cmDias(cp);
    var acts = '';
    if (aprovar && isOwner() && !ST.viewAs) acts = '<button class="btn btn-primary" data-cm-op="aprovar" data-id="' + esc(cp.id) + '">Aprovar e publicar</button><button class="btn btn-ghost danger-btn" data-cm-op="recusar" data-id="' + esc(cp.id) + '">Recusar</button>';
    else {
      acts = '<button class="btn btn-ghost" data-cm-edit="' + esc(cp.id) + '">' + ico('edit') + ' Editar</button>';
      if (st[0] === 'ok' || st[0] === 'soon' || st[0] === 'agen') acts += '<button class="btn btn-ghost" data-cm-op="pausar" data-id="' + esc(cp.id) + '">Pausar</button>';
      if (st[0] === 'pause') acts += '<button class="btn btn-ghost" data-cm-op="retomar" data-id="' + esc(cp.id) + '">Voltar ao ar</button>';
      if (st[0] === 'soon' || st[0] === 'off' && cp.status !== 'recusada') acts += '<span class="cm-ren"><b>Renovar:</b>' + [['1m', '+1 mês'], ['3m', '+3 meses'], ['6m', '+6 meses']].map(function (r) { return '<button class="btn btn-primary" data-cm-op="renovar" data-mais="' + r[0] + '" data-id="' + esc(cp.id) + '">' + r[1] + '</button>'; }).join('') + '</span>';
      if (st[0] === 'soon' && !cp.naoRenovar) acts += '<button class="btn btn-ghost" data-cm-op="nao_renovar" data-id="' + esc(cp.id) + '">Tirar do ar no vencimento</button>';
      if (st[0] !== 'off') acts += '<button class="btn btn-ghost danger-btn" data-cm-op="tirar" data-id="' + esc(cp.id) + '">Tirar do ar</button>';
      acts += '<button class="btn btn-ghost danger-btn" data-cm-op="excluir" data-id="' + esc(cp.id) + '">Excluir</button>';
    }
    return '<article class="cm-card cm-' + st[0] + '"><div class="cm-th">' + cmMidia(cp) + '</div><div class="cm-bd">' +
      '<div class="cm-top"><button type="button" class="cm-cli" data-cm-cli="' + esc(cp.advId) + '">' + esc(a ? a.name : 'Cliente') + '</button><span class="cm-st">' + esc(st[1]) + '</span></div>' +
      '<b class="cm-tt">' + esc(cp.title || cp.mtTitle || 'Sem título') + '</b>' +
      '<div class="cm-esp">' + (cp.spaces || []).map(function (k) { return '<span>' + esc(cmEspNome(k)) + '</span>'; }).join('') + '</div>' +
      '<small class="cm-per">' + ctBR(cp.ini) + ' a ' + ctBR(cp.fim) + (cp.naoRenovar ? ' · sai do ar no vencimento' : '') + '</small>' +
      '<details class="cm-metd"><summary>📊 ' + tv + ' exibições · ' + T.o + ' visualizações · ' + tc + ' cliques</summary>' + cmMetBox(T) + '<p class="hint">No ar há ' + dd.no + (dd.no === 1 ? ' dia' : ' dias') + ' · faltam ' + dd.faltam + (dd.faltam === 1 ? ' dia' : ' dias') + ' · média de ' + (dd.no ? Math.round(tv / dd.no) : 0) + ' exibições por dia</p>' +
      (Object.keys(S).length > 1 ? Object.keys(S).map(function (k) { var q = S[k]; return '<div class="cm-met-esp"><span>' + esc(cmEspNome(k)) + '</span><small>' + q.v + ' exib. · ' + q.o + ' visual. · ' + q.l + ' site · ' + q.w + ' WhatsApp</small></div>'; }).join('') : '') + '</details>' +
      '<div class="cm-acts">' + acts + '</div></div></article>';
  }
  function cmAntigos() { /* anúncios publicados antes da Central, organizados por cliente */
    var c = ST.content, lista = [];
    (c.commercials || []).filter(function (x) { return !x.camp; }).forEach(function (x) { lista.push([x, 'Comercial', 'commercials']); });
    (c.stories || []).filter(function (x) { return !x.camp && !x.newsId && (!x.expires || x.expires > cmHoje()); }).forEach(function (x) { lista.push([x, 'Story do portal', 'stories']); });
    (c.lpstories || []).filter(function (x) { return !x.camp && (!x.expires || x.expires > cmHoje()); }).forEach(function (x) { lista.push([x, x.portal ? 'Stories do Studio e landing page' : 'Story da landing page', 'lpstories']); });
    (c.carrossel || []).filter(function (x) { return !x.camp; }).forEach(function (x) { lista.push([x, 'Carrossel', 'carrossel']); });
    (c.news || []).filter(function (x) { return x.sponsored && !x.camp; }).forEach(function (x) { lista.push([x, 'Matéria publicitária', 'news']); });
    if (!lista.length) return '';
    var grupos = {}; lista.forEach(function (l) { var a = cmAdv(l[0].advId); var k = a ? a.name : 'Sem cliente definido'; (grupos[k] = grupos[k] || []).push(l); });
    var aba = { commercials: 'commercials', stories: 'stories', lpstories: 'lpstories', carrossel: 'pacotes', news: 'news' };
    return '<section class="cm-sec"><h2>Anúncios publicados antes da Central</h2><p class="hint">Continuam no ar como estão. Toque para abrir na aba de origem.</p>' + Object.keys(grupos).sort().map(function (g) {
      return '<details class="cm-old"><summary><b>' + esc(g) + '</b><span>' + grupos[g].length + '</span></summary>' + grupos[g].map(function (l) { return '<button type="button" class="cm-old-it" data-tab-go="' + aba[l[2]] + '"><span>' + esc(l[1]) + '</span><b>' + esc(l[0].title || l[0].caption || 'Sem título') + '</b></button>'; }).join('') + '</details>';
    }).join('') + '</section>';
  }
  function cmCtrKey(D) { var x = pkClone(D); delete x.q; delete x.criado; return JSON.stringify(x); }
  function cmCtrSalvo() { return !!ST.ctrSnap && ST.ctrSnap === cmCtrKey(ctrD()); }
  function cmCtrFalta(D) { /* o que falta para salvar */
    var f = [], v = D.modo === 'pacote' ? +D.valor || 0 : ctrSomaEsp(D);
    if (!D.advId) f.push('escolha o cliente (bloco 1)');
    if (!ctrEspOk(D).length) f.push('marque pelo menos um espaço (bloco 3)');
    if (D.modo !== 'pacote' && ctrEspOk(D).some(function (k) { return !(+(D.espV || {})[k] > 0); })) f.push('coloque o valor de cada espaço marcado');
    else if (!(v > 0)) f.push('coloque o valor');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(D.inicio || '')) f.push('escolha a data de início');
    if (!(+D.meses >= 1)) f.push('escolha a duração');
    return f;
  }
  function cmCtrEstado() { /* área de salvar: muda na hora enquanto o senhor preenche */
    var D = ctrD(), ok = cmCtrSalvo(), falta = cmCtrFalta(D), cli = cmAdv(D.advId);
    var h = ok ? '<div class="cm-ctr-ok"><b>✓ Contrato Nº ' + esc(D.numero) + ' salvo</b><small>Já está na ficha de ' + esc(cli ? cli.name : (D.cli || {}).nome || 'cliente') + ', em Clientes → Contratos.</small></div>' +
        '<div class="cm-acts"><button type="button" class="btn btn-primary" data-cm-ctrpdf>Baixar contrato (PDF)</button><button type="button" class="btn btn-wa" data-ctr-wa>Enviar pelo WhatsApp</button><button type="button" class="btn btn-ghost" data-cmc-ver>Ver contrato</button></div>' +
        '<button type="button" class="cm-novocli" data-cm-ctrnovo="">+ Preencher um novo contrato</button><button type="button" class="cm-trocar" data-cmc-go="lista">Ver todos os contratos</button>'
      : (ST.ctrSnap ? '<p class="cm-ctr-mod">Há alterações ainda não salvas neste contrato.</p>' : '') +
        (falta.length ? '<ul class="cm-warn"><li>Para salvar, falta: ' + esc(falta.join('; ')) + '.</li></ul>' : '') +
        '<button type="button" class="cm-novocli cm-salvar" data-cm-ctrsave' + (falta.length ? ' aria-disabled="true"' : '') + '>Salvar contrato</button>' +
        '<p class="hint" style="text-align:center">Depois de salvar, aparecem os botões Baixar PDF e Enviar pelo WhatsApp, e o botão para preencher um novo contrato.</p>';
    var el = document.getElementById('cmCtrEst'); if (el) el.innerHTML = h;
    var tp = document.getElementById('cmCtrTop'); if (tp) tp.innerHTML = cmCtrTop(ok);
    return h;
  }
  function cmCtrTop(ok) {
    var D = ctrD();
    return ok || !D.advId ? '<button type="button" class="btn btn-ghost" data-cm-ctrnovo="">+ Começar contrato novo</button>' : '<button type="button" class="btn btn-ghost" disabled>+ Começar contrato novo</button><small class="cm-lock">Salve o contrato atual primeiro (botão “Salvar contrato”, no fim da página).</small>';
  }
  /* ----- Contrato em passos (assistente) ----- */
  var CMC_P = ['Cliente', 'Espaços e valores', 'Período e pagamento', 'Dados do cliente', 'Revisar e salvar'];
  function cmcValor(D) { return D.modo === 'pacote' ? +D.valor || 0 : ctrSomaEsp(D); }
  function cmcFaltaPasso(D, p) {
    if (p === 1 && !D.advId) return 'Escolha o cliente.';
    if (p === 2) { if (!ctrEspOk(D).length) return 'Marque pelo menos um espaço.'; if (D.modo !== 'pacote' && ctrEspOk(D).some(function (k) { return !(+(D.espV || {})[k] > 0); })) return 'Coloque o valor de cada espaço marcado.'; if (!(cmcValor(D) > 0)) return 'Coloque o valor mensal.'; }
    if (p === 3) { if (!/^\d{4}-\d{2}-\d{2}$/.test(D.inicio || '')) return 'Escolha a data de início.'; if (!(+D.meses >= 1)) return 'Escolha a duração.'; }
    return '';
  }
  function cmcBar(p) {
    return '<div class="cmc-bar"><div class="cmc-prog"><i style="width:' + (p / 5 * 100) + '%"></i></div><div class="cmc-steps">' + CMC_P.map(function (n, k) { var q = k + 1; return '<button type="button" data-cmc-go="' + q + '"' + (q === p ? ' aria-current="step"' : '') + (q < p ? ' class="ok"' : '') + '><span>' + (q < p ? '✓' : q) + '</span><small>' + n + '</small></button>'; }).join('') + '</div><p class="cmc-tit">Passo ' + p + ' de 5 · <b>' + CMC_P[p - 1] + '</b></p></div>';
  }
  function cmcNav(p) {
    return '<div class="cmc-nav">' + (p > 1 ? '<button type="button" class="btn btn-ghost" data-cmc-back>← Voltar</button>' : '<button type="button" class="btn btn-ghost" data-cmc-go="lista">← Contratos</button>') + (p < 5 ? '<button type="button" class="btn btn-primary" data-cmc-next>Continuar →</button>' : '') + '</div>' +
      (cmCtrSalvo() ? '' : '<button type="button" class="cmc-cancel" data-cmc-cancel>' + (ST.ctrSnap ? '✕ Cancelar as alterações' : '✕ Cancelar este contrato') + '</button>');
  }
  function cmcCard(x) { /* card do contrato: situação, renovação e ações */
    var a = cmAdv(x.advId), p = cmCtrPer(x) || { ini: x.inicio, fim: x.inicio }, auto = x.autoRenova !== false;
    var st = p.parado ? ['off', 'Parado · venceu em ' + ctBR(p.fim)] : p.fut ? ['agen', 'Começa em ' + ctBR(p.ini)] : ['ok', 'Vigente até ' + ctBR(p.fim)];
    return '<article class="cm-ctr"><div class="cmc-li-h"><b>' + esc(a ? a.name : (x.cli || {}).nome || 'Cliente') + '</b><span class="cm-st ' + st[0] + '">' + st[1] + '</span></div>' +
      '<small>Nº ' + esc(x.numero) + ' · ' + ctrMoney(cmcValor(x)) + ' por mês · ' + (+x.meses || 1) + (+x.meses === 1 ? ' mês' : ' meses') + (p.parado ? '' : auto ? ' · renova automaticamente' : ' · não renova') + (p.renov ? ' · renovado ' + p.renov + 'x' : '') + '</small>' +
      (ctrEspOk(x).length ? '<div class="cm-esp">' + ctrEspOk(x).map(function (k) { return '<span>' + esc(cmEspNome(k)) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="cm-acts"><button class="btn btn-ghost" data-cm-ctrab="' + esc(x.numero) + '">Editar</button><button class="btn btn-primary" data-cm-ctrdl="' + esc(x.numero) + '">PDF</button><button class="btn btn-wa" data-cm-ctrwa="' + esc(x.numero) + '">WhatsApp</button>' +
      (p.parado ? '<button class="btn btn-primary" data-cmc-reat="' + esc(x.numero) + '">Reativar contrato</button>' : auto ? '<button class="btn btn-ghost" data-cmc-autooff="' + esc(x.numero) + '">Não renovar</button>' : '<button class="btn btn-ghost" data-cmc-autoon="' + esc(x.numero) + '">Renovar automaticamente</button>') +
      '<button class="btn btn-ghost danger-btn" data-cmc-del="' + esc(x.numero) + '">Excluir</button></div></article>';
  }
  function cmcLista() {
    var L = (ST.content.contratos || []).filter(function (x) { return x.tipo !== 'podcast'; }).slice().sort(function (a, b) { return (b.criado || 0) - (a.criado || 0); });
    var h = '<button type="button" class="cm-novocli" data-cm-ctrnovo="">+ Preencher contrato</button>' +
      '<div class="cmc-top2"><h2>Contratos</h2><button type="button" class="btn btn-ghost" data-cmc-go="cfg">⚙ Configurações do contrato</button></div>';
    if (!L.length) return h + '<p class="muted">Nenhum contrato salvo ainda. Toque em <b>+ Preencher contrato</b>.</p>';
    return h + '<p class="hint">Para renovar o mesmo contrato não precisa fazer outro: ele renova sozinho ou é reativado aqui. Para espaços diferentes, faça um contrato novo.</p>' + L.slice(0, 40).map(cmcCard).join('');
  }
  function cmcCfg() {
    var D = ctrD();
    return '<div class="cmc-nav" style="margin-top:0"><button type="button" class="btn btn-ghost" data-cmc-go="lista">← Contratos</button></div><form class="pk-form cmc-form" onsubmit="return false">' +
      '<div class="pk-box"><h3>Dados da Televisão Studio</h3><p class="pk-sub">Preencha uma vez. Valem para todos os contratos.</p>' +
      pkIn('contratada.razao', 'Razão social') + pkIn('contratada.doc', 'CNPJ') + pkIn('contratada.end', 'Endereço') + '<div class="pk-row">' + pkIn('contratada.cidade', 'Cidade') + pkIn('contratada.uf', 'UF', { cls: 'sm' }) + '</div>' + pkIn('contratada.rep', 'Representante legal') + pkIn('contratada.email', 'E-mail') + pkIn('contratada.tel', 'Telefone') + '</div>' +
      '<div class="pk-box"><h3>Regras padrão</h3><div class="pk-row">' + pkIn('multa', 'Multa por atraso (%)', { num: 1, step: 1, cls: 'sm' }) + pkIn('juros', 'Juros ao mês (%)', { num: 1, step: 1, cls: 'sm' }) + pkIn('aviso', 'Aviso para cancelar (dias)', { num: 1, step: 5, cls: 'sm' }) + '</div>' +
      '<label class="pk-hl">' + pkTog('test', !!D.test, true) + ' Incluir espaço para 2 testemunhas</label></div>' +
      '<button type="button" class="cm-novocli" data-cmc-cfgsave>Salvar configurações</button></form>';
  }
  function cmcPasso(p) {
    var D = ctrD(), f = '';
    if (p === 1) {
      var A = (ST.content.advertisers || []).slice().sort(function (x, y) { return String(x.name).localeCompare(String(y.name)); });
      f = (A.length ? '<p class="hint" style="margin:0 0 10px">Toque no cliente. Os dados, os espaços escolhidos e os valores do cadastro entram sozinhos no contrato.</p>' : '<p class="muted">Nenhum cliente cadastrado ainda.</p>') + (A.length > 6 ? '<input class="cm-busca" data-cm-busca placeholder="Buscar cliente pelo nome…" inputmode="search">' : '') +
        '<div class="cm-picks">' + A.map(function (a) { var on = a.id === D.advId; return '<button type="button" class="cm-pick' + (on ? ' on' : '') + '" data-cmc-cli="' + esc(a.id) + '" data-nome="' + esc(String(a.name || '').toLowerCase()) + '"><span class="avatar">' + esc(initials(a.name)) + '</span><span><b>' + esc(a.name) + '</b><small>' + esc((a.espacos || []).length ? (a.espacos || []).map(cmEspNome).join(', ') : 'Sem espaços comprados informados') + '</small></span>' + (on ? '<i>✓</i>' : '') + '</button>'; }).join('') + '</div>' +
        '<button type="button" class="cm-trocar" data-cmc-cadastrar>Cliente não está aqui? <b>+ Novo cadastro na aba 1 · Clientes</b></button>';
    } else if (p === 2) {
      var pac = D.modo === 'pacote';
      f = '<div class="cm-chips cmc-modo"><button type="button" data-cmc-modo="espacos"' + (!pac ? ' aria-pressed="true"' : '') + '>Valor por espaço</button><button type="button" data-cmc-modo="pacote"' + (pac ? ' aria-pressed="true"' : '') + '>Valor único do pacote</button></div>' +
        '<div class="cmc-esps">' + CM_ESP.map(function (e, iN) { var on = D.esp.indexOf(e[0]) > -1; return '<div class="cmc-esp' + (on ? ' on' : '') + '"><label class="cm-chk"><input type="checkbox" data-ctr-esp="' + e[0] + '"' + (on ? ' checked' : '') + '><span class="cm-box"></span><span><b><em class="cm-n">' + (iN + 1) + '</em>' + e[1] + '</b><small>' + e[2] + '</small></span></label>' + (on && !pac ? pkIn('espV.' + e[0], 'Valor por mês', { money: 1 }) : '') + '</div>'; }).join('') + '</div>' +
        (pac ? pkIn('valor', 'Valor mensal do pacote (todos os espaços marcados)', { money: 1 }) : '') +
        '<p class="ctr-sum" id="ctr-sum">' + ctrSumTxt(D) + '</p>';
    } else if (p === 3) {
      var PG = ['Pix', 'Boleto', 'Transferência', 'Cartão'];
      f = pkIn('inicio', 'Data de início').replace('<input ', '<input type="date" ') +
        '<label class="pk-f"><span>Duração</span><div class="cm-chips">' + [1, 3, 6, 12].map(function (n) { return '<button type="button" data-ctr-m="' + n + '" aria-pressed="' + (+D.meses === n) + '">' + n + (n === 1 ? ' mês' : ' meses') + '</button>'; }).join('') + '</div><span class="ct-n cmc-outro">Outro: <input data-pk-k="meses" data-num type="number" min="1" step="1" value="' + (+D.meses || 1) + '" aria-label="Meses"> meses</span></label>' +
        '<label class="pk-f"><span>Ao vencer o prazo</span><div class="cm-chips"><button type="button" data-cmc-ren="1"' + (D.autoRenova !== false ? ' aria-pressed="true"' : '') + '>Renova automaticamente</button><button type="button" data-cmc-ren="0"' + (D.autoRenova === false ? ' aria-pressed="true"' : '') + '>Não renova (para no fim)</button></div></label>' +
        '<label class="pk-f"><span>Forma de pagamento</span><div class="cm-chips">' + PG.map(function (x) { return '<button type="button" data-cmc-pg="' + x + '"' + (D.pagto === x ? ' aria-pressed="true"' : '') + '>' + x + '</button>'; }).join('') + '</div></label>' +
        pkIn('diaVenc', 'Dia do vencimento (todo mês)', { num: 1, step: 1, cls: 'sm' }) +
        '<p class="ctr-sum" id="ctr-sum">' + ctrSumTxt(D) + '</p>' +
        '<details class="cmc-adv"><summary>Ajustes avançados (opcional)</summary><div class="pk-row">' + pkIn('multa', 'Multa por atraso (%)', { num: 1, step: 1, cls: 'sm' }) + pkIn('juros', 'Juros ao mês (%)', { num: 1, step: 1, cls: 'sm' }) + pkIn('aviso', 'Aviso para cancelar (dias)', { num: 1, step: 5, cls: 'sm' }) + '</div>' +
        '<label class="pk-hl">' + pkTog('estudio', ctrStudioOn(D), true) + ' Inclui gravação no estúdio (regras de danos, atrasos e horas extras)</label>' +
        (ctrStudioOn(D) ? '<div class="pk-row">' + pkIn('horaExtra', 'Hora excedente', { money: 1, step: 10, cls: 'md' }) + pkIn('tolerancia', 'Tolerância (min)', { num: 1, step: 1, cls: 'sm' }) + '</div>' : '') +
        pkIn('extras', 'Itens adicionais no contrato (um por linha)', { ta: 1, rows: 2 }) + '</details>';
    } else if (p === 4) {
      f = '<p class="hint" style="margin:0 0 10px">O que veio do cadastro já está preenchido. Complete o que faltar. O que ficar em branco sai como linha para preencher à mão.</p>' +
        pkIn('cli.nome', 'Nome ou razão social') + pkIn('cli.doc', 'CNPJ ou CPF') + pkIn('cli.rep', 'Representante legal') + pkIn('cli.repDoc', 'CPF do representante') +
        pkIn('cli.end', 'Endereço (rua e número)') + pkIn('cli.bairro', 'Bairro') + '<div class="pk-row">' + pkIn('cli.cidade', 'Cidade') + pkIn('cli.uf', 'UF', { cls: 'sm' }) + '</div>' + pkIn('cli.cep', 'CEP') + pkIn('cli.email', 'E-mail') + pkIn('cli.tel', 'Telefone / WhatsApp');
    } else {
      var v = cmcValor(D), a = cmAdv(D.advId), fim = ctEnd(D.inicio, +D.meses || 1);
      f = '<div class="cmc-res"><div class="cmc-res-h"><span>Contrato Nº ' + esc(D.numero) + '</span><b>' + esc(a ? a.name : D.cli.nome || 'Cliente') + '</b></div>' +
        '<dl><div><dt>Espaços</dt><dd>' + (ctrEspOk(D).map(function (k) { return esc(cmEspNome(k)) + (D.modo !== 'pacote' ? ' · ' + ctrMoney(D.espV[k]) : ''); }).join('<br>') || '—') + '</dd></div>' +
        '<div><dt>Valor mensal</dt><dd><b>' + ctrMoney(v) + '</b>' + (D.modo === 'pacote' ? ' (pacote)' : '') + '</dd></div><div><dt>Período</dt><dd>' + ctBR(D.inicio) + ' a ' + ctBR(fim) + ' (' + (+D.meses || 1) + (+D.meses === 1 ? ' mês' : ' meses') + ')</dd></div>' +
        '<div><dt>Total</dt><dd><b>' + ctrMoney(v * (+D.meses || 1)) + '</b></dd></div><div><dt>Ao vencer</dt><dd>' + (D.autoRenova !== false ? 'Renova automaticamente, nas mesmas condições' : 'Para no fim do prazo') + '</dd></div><div><dt>Pagamento</dt><dd>' + esc(D.pagto || 'Pix') + ', todo dia ' + (+D.diaVenc || 10) + '</dd></div></dl>' +
        '<button type="button" class="btn btn-ghost cmc-ver" data-cmc-ver>Ver o contrato completo</button></div>' +
        '<div class="cm-ctr-est" id="cmCtrEst">' + cmCtrEstado() + '</div>';
    }
    return cmcBar(p) + '<form class="pk-form cmc-form" onsubmit="return false"><div class="pk-box">' + f + '</div></form>' + cmcNav(p);
  }
  function cmContrato() {
    ST.pk = 'contrato'; var D = ctrD(); if (D.tipo === 'podcast') ctrNovo('');
    var cs = ST.cm.cs || 'lista';
    if (cs === 'lista') return cmcLista();
    if (cs === 'cfg') return cmcCfg();
    return cmcPasso(+cs);
  }
  function cmcVer() {
    var pv = pkPages('contrato').map(function (svg, i) { return '<img src="' + svgUrl(svg) + '" alt="Página ' + (i + 1) + '">'; }).join('');
    sheet.innerHTML = '<div class="sheet-box wide pk-sheet"><div class="sheet-head"><h2>Contrato Nº ' + esc(ctrD().numero) + '</h2><button class="icon-btn" data-sheetclose aria-label="Fechar">' + ico('close') + '</button></div><div class="pk-full">' + pv + '</div></div>';
    sheet.hidden = false; document.body.style.overflow = 'hidden';
  }
  function cmContratosCli(id) {
    var L = (ST.content.contratos || []).filter(function (x) { return x.advId === id && x.tipo !== 'podcast'; });
    return '<section class="cm-sec"><h2>Contratos</h2><button type="button" class="cm-novocli" data-cm-ctrnovo="' + esc(id) + '">+ Novo contrato para este cliente</button>' + (L.length ? L.map(cmcCard).join('') : '<p class="muted">Nenhum contrato salvo ainda.</p>') + '</section>';
  }
  function cmClientes() {
    var A = (ST.content.advertisers || []).slice().sort(function (x, y) { return String(x.name).localeCompare(String(y.name)); });
    if (ST.cm.cliEd) return cmCliForm(ST.cm.cliEd === 'novo' ? null : cmAdv(ST.cm.cliEd));
    var h = '<button type="button" class="cm-novocli" data-cm-clinovo>+ Novo cadastro</button>';
    if (!A.length) return h + '<p class="muted">Nenhum cliente cadastrado ainda. Toque em <b>+ Novo cadastro</b>.</p>';
    return h + (A.length > 6 ? '<input class="cm-busca" data-cm-busca placeholder="Buscar cliente pelo nome…" inputmode="search">' : '') + '<div class="cm-cls">' + A.map(function (a) {
      return '<article class="cm-clc" data-nome="' + esc(String(a.name || '').toLowerCase()) + '"><button type="button" class="cm-cl" data-cm-cli="' + esc(a.id) + '"><span class="avatar">' + esc(initials(a.name)) + '</span><span class="cm-cl-n"><b>' + esc(a.name) + '</b><small>' + ((a.espacos || []).length ? (a.espacos || []).map(cmEspNome).join(', ') : 'Espaços: não informados') + '</small></span><span class="cm-cl-go">›</span></button>' +
        cmCliSt(a) + '<div class="cm-acts"><button type="button" class="btn btn-ghost" data-cm-cliedit="' + esc(a.id) + '">Editar</button><button type="button" class="btn btn-ghost danger-btn" data-cm-clidel="' + esc(a.id) + '">Excluir</button></div></article>';
    }).join('') + '</div>';
  }
  function cmCliForm(a) {
    var e = a || {}, modo = e.modoValor === 'mensal' ? 'mensal' : 'espacos', V = e.valores || {}, E = e.espacos || [];
    var f = function (n, l, v, o) { o = o || ''; return '<div class="field"><label>' + l + '</label><input name="' + n + '" value="' + esc(v || '') + '" ' + o + '></div>'; };
    return '<form class="cm-step cm-form cmf ' + (modo === 'mensal' ? 'm-mensal' : 'm-espacos') + '" id="cmCliForm2" autocomplete="off"><h2><span>' + (a ? '✎' : '+') + '</span>' + (a ? 'Editar cadastro' : 'Novo cadastro') + '</h2>' +
      f('name', 'Nome do cliente ou da empresa', e.name, 'maxlength="80" placeholder="Ex.: Loja Bela Vista"') + f('phone', 'WhatsApp', e.phone, 'type="tel" inputmode="tel" maxlength="30" placeholder="(62) 99999-9999"') +
      f('contact', 'Pessoa de contato (opcional)', e.contact, 'maxlength="60"') + f('email', 'E-mail (opcional)', e.email, 'type="email" inputmode="email" maxlength="80" placeholder="cliente@email.com"') + f('address', 'Endereço (opcional)', e.address, 'maxlength="160" placeholder="Rua, número, bairro, cidade"') +
      '<h3 class="cmf-h">Espaços publicitários escolhidos</h3><p class="hint">Marque os espaços e coloque o valor de cada um, ou use um valor mensal único.</p>' +
      '<div class="cm-chips cmc-modo"><button type="button" data-cmf-modo="espacos"' + (modo !== 'mensal' ? ' aria-pressed="true"' : '') + '>Valor por espaço</button><button type="button" data-cmf-modo="mensal"' + (modo === 'mensal' ? ' aria-pressed="true"' : '') + '>Valor mensal único</button></div><input type="hidden" name="modoValor" value="' + modo + '">' +
      '<div class="field cmf-mensal"><label>Valor mensal (todos os espaços marcados)</label><div class="pk-money"><b>R$</b><input name="valorMensal" type="text" inputmode="decimal" placeholder="0,00" value="' + esc(cmNumTxt(e.valorMensal)) + '"></div></div>' +
      '<div class="cmc-esps">' + CM_ESP.map(function (x, iN) { return '<div class="cmf-esp"><label class="cm-chk"><input type="checkbox" name="esp" value="' + x[0] + '"' + (E.indexOf(x[0]) > -1 ? ' checked' : '') + '><span class="cm-box"></span><span><b><em class="cm-n">' + (iN + 1) + '</em>' + x[1] + '</b><small>' + x[2] + '</small></span></label><div class="field cmf-v"><label>Valor por mês</label><div class="pk-money"><b>R$</b><input name="v_' + x[0] + '" type="text" inputmode="decimal" placeholder="0,00" value="' + esc(cmNumTxt(V[x[0]])) + '"></div></div></div>'; }).join('') + '</div>' +
      '<p class="ctr-sum" id="cmfTot">' + cmfTotTxt(e) + '</p>' +
      '<div class="cm-acts cmf-acts"><button type="submit" class="btn btn-primary">Salvar cadastro</button><button type="button" class="btn btn-ghost" data-cm-clifecha>Cancelar</button></div>' +
      (a ? '<button type="button" class="cmc-cancel" style="margin-top:12px" data-cm-clidel="' + esc(a.id) + '">Excluir este cliente</button>' : '') + '</form>';
  }
  function cmfLer(f) {
    var esp = [].slice.call(f.querySelectorAll('[name=esp]:checked')).map(function (x) { return x.value; }), val = {};
    esp.forEach(function (k) { var i = f.querySelector('[name=v_' + k + ']'), n = i ? cmNum(i.value) : 0; if (n) val[k] = n; });
    return { name: f.name.value.trim(), phone: f.phone.value, contact: f.contact.value, email: f.email.value, address: f.address.value, espacos: esp, valores: val, modoValor: f.modoValor.value, valorMensal: cmNum(f.valorMensal.value) };
  }
  function cmNum(v) { /* aceita 1.200,50 / 1200,5 / 1200.50 */ v = String(v == null ? '' : v).replace(/[^\d.,]/g, ''); if (!v) return 0; if (v.indexOf(',') > -1) v = v.replace(/\./g, '').replace(',', '.'); else if (/\.\d{3}$/.test(v) && !/\.\d{1,2}$/.test(v)) v = v.replace(/\./g, ''); var n = Math.round(parseFloat(v) * 100) / 100; return isFinite(n) && n > 0 ? n : 0; }
  function cmNumTxt(n) { n = +n || 0; return n ? n.toLocaleString('pt-BR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) : ''; }
  function cmfTotTxt(e) {
    var E = e.espacos || []; if (!E.length) return 'Nenhum espaço marcado ainda.';
    var t = e.modoValor === 'mensal' ? +e.valorMensal || 0 : E.reduce(function (s, k) { return s + (+(e.valores || {})[k] || 0); }, 0);
    return E.length + (E.length > 1 ? ' espaços' : ' espaço') + ' · total por mês: <b>' + ctrMoney(t) + '</b>';
  }
  function cmCliente(id) {
    var a = cmAdv(id); if (!a) return '<p class="muted">Cliente não encontrado.</p>';
    var cs = cmCamps().filter(function (x) { return x.advId === id; }), at = cs.filter(function (x) { return cmSt(x)[0] !== 'off'; }), hi = cs.filter(function (x) { return cmSt(x)[0] === 'off'; });
    var esp = a.espacos || [];
    var ctA = cmCtrAtivo(id);
    var h = '<div class="cm-cli-h"><span class="avatar">' + esc(initials(a.name)) + '</span><div><h2>' + esc(a.name) + '</h2><small>' + esc([a.contact, a.phone, a.email, a.address].filter(Boolean).join(' · ') || 'Sem contato cadastrado') + '</small></div></div>' + cmCliSt(a) +
      (cmCtrLivre(id) ? '<button type="button" class="cm-novocli" data-cm-nova="' + esc(id) + '">3 · Publicar o contrato Nº ' + esc(cmCtrLivre(id).numero) + '</button>'
        : ctA ? '<p class="cm-ctr-mod" style="margin:6px 0 8px">O contrato Nº ' + esc(ctA.numero) + ' já tem publicação. Para publicar de novo ou em outros espaços, faça um contrato novo (o cadastro já está pronto).</p><button type="button" class="cm-novocli" data-cm-ctrnovo="' + esc(id) + '">2 · Fazer novo contrato</button>'
        : '<button type="button" class="cm-novocli" data-cm-ctrnovo="' + esc(id) + '">2 · Fazer o contrato deste cliente</button>');
    h += '<section class="cm-sec"><h2>Espaços escolhidos</h2>' + (esp.length ? '<div class="cmf-res">' + esp.map(function (k) { return '<div><span>' + esc(cmEspNome(k)) + '</span><b>' + (a.modoValor === 'mensal' ? '' : ctrMoney((a.valores || {})[k] || 0) + '/mês') + '</b></div>'; }).join('') + '<div class="tot"><span>' + (a.modoValor === 'mensal' ? 'Valor mensal único' : 'Total por mês') + '</span><b>' + ctrMoney(a.modoValor === 'mensal' ? a.valorMensal : esp.reduce(function (s0, k) { return s0 + (+(a.valores || {})[k] || 0); }, 0)) + '</b></div></div>' : '<p class="muted">Nenhum espaço informado.</p>') +
      '<div class="cm-acts"><button type="button" class="btn btn-primary" data-cm-cliedit="' + esc(id) + '">Editar cadastro</button><button type="button" class="btn btn-ghost danger-btn" data-cm-clidel="' + esc(id) + '">Excluir cliente</button></div></section>';
    /* relatório */
    var tot = {}; cs.forEach(function (cp) { var S = cmStats(cp); Object.keys(S).forEach(function (k) { tot[k] = cmSoma([tot[k] || cmZ(), S[k]]); }); });
    var TT = cmSoma(Object.keys(tot).map(function (k) { return tot[k]; })), tcl = TT.c || (TT.l + TT.w);
    var rel = 'Relatório de mídia · Televisão Studio\nCliente: ' + a.name + '\nAté ' + ctBR(ctToday()) + '\n\n' + (Object.keys(tot).length ? Object.keys(tot).map(function (k) { var q = tot[k], c1 = q.c || (q.l + q.w); return '• ' + cmEspNome(k) + ': ' + q.v + ' exibições, ' + q.o + ' visualizações, ' + c1 + ' cliques (' + q.l + ' no site, ' + q.w + ' no WhatsApp)'; }).join('\n') : 'Ainda sem exibições registradas.') +
      '\n\nTotal: ' + TT.v + ' exibições, ' + TT.o + ' visualizações e ' + tcl + ' cliques (' + TT.l + ' no site, ' + TT.w + ' no WhatsApp).\nTaxa de cliques: ' + cmPct(tcl, TT.v) + '.\nObrigado pela parceria!';
    var fone = String(a.phone || '').replace(/\D/g, ''); if (fone.length === 10 || fone.length === 11) fone = '55' + fone;
    h += cmContratosCli(id);
    h += '<section class="cm-sec" id="cmRel"><h2>📊 Relatório do cliente</h2>' + cmMetBox(TT, 'Total') + (Object.keys(tot).length ? Object.keys(tot).map(function (k) { return cmMetBox(tot[k], esc(cmEspNome(k))); }).join('') : '<p class="muted">Ainda sem exibições registradas.</p>') +
      '<p class="hint"><b>Exibições</b>: quantas vezes o anúncio apareceu na tela. <b>Visualizações</b>: quantas vezes alguém abriu o story, assistiu ao comercial ou abriu a matéria. <b>Cliques</b>: toques no link do site e no WhatsApp do cliente. Quem está logado no painel não entra na conta.</p>' +
      '<a class="btn btn-primary" href="https://wa.me/' + (fone.length >= 12 ? fone : '') + '?text=' + encodeURIComponent(rel) + '" target="_blank" rel="noopener">' + ico('share') + ' Enviar relatório pelo WhatsApp</a></section>';
    h += '<section class="cm-sec"><h2>Publicações ativas</h2>' + (at.length ? at.map(function (x) { return cmCard(x, x.status === 'pendente'); }).join('') : '<p class="muted">Nada no ar agora.</p>') + '</section>';
    h += '<section class="cm-sec"><h2>Histórico</h2>' + (hi.length ? hi.map(function (x) { return cmCard(x); }).join('') : '<p class="muted">Ainda sem publicações encerradas.</p>') + '</section>';
    return h;
  }
  /* ---------- MAPA de mídia: desenho das páginas com os espaços e os do cliente marcados ---------- */
  var MP_PAGS = [
    { t: 'Início', b: [['bar', 0, 34], ['g', 42, 20, 'Plantão'], ['st_portal', 70, 80], ['tv', 160, 170], ['st_studio', 340, 112], ['g', 462, 70, 'Notícias do dia'], ['g', 540, 38, ''], ['tab', 588, 32]] },
    { t: 'Notícias', b: [['bar', 0, 34], ['g', 42, 36, 'Título da página'], ['g', 86, 20, 'Plantão'], ['g', 114, 130, 'Manchete'], ['news', 254, 96], ['materia', 360, 112], ['g', 482, 96, 'Mais notícias'], ['tab', 588, 32]] },
    { t: 'Dentro da matéria', b: [['bar', 0, 34], ['g', 42, 120, 'Foto da matéria'], ['g', 170, 44, 'Título'], ['g', 222, 190, 'Texto da matéria'], ['art', 422, 110], ['g', 542, 38, ''], ['tab', 588, 32]] },
    { t: 'Ao vivo', b: [['bar', 0, 34], ['g', 42, 30, 'Título da página'], ['prog', 80, 188], ['g', 278, 150, 'Grade de programação'], ['live', 438, 104], ['g', 552, 28, ''], ['tab', 588, 32]] },
    { t: 'Landing page do Studio', b: [['bar', 0, 34], ['g', 42, 130, 'Capa do Studio'], ['g', 180, 30, 'Botões'], ['st_lp', 220, 80], ['g', 310, 86, 'Produtos'], ['g', 406, 60, 'Conheça o estúdio'], ['carrossel', 476, 112], ['g', 598, 22, '']] }
  ];
  function mpSVG(D) {
    var W = PW, H = PH, sel = D ? ctrEspOk(D) : [], a = D ? cmAdv(D.advId) : null, nome = D ? (a ? a.name : (D.cli || {}).nome || 'Cliente') : '', per = D ? cmCtrPer(D) : null;
    var o = [], T = function (x, y, t, sz, c, w, anc, f) { o.push('<text x="' + x + '" y="' + y + '" font-family="' + (f || FB) + '" font-size="' + sz + '" fill="' + c + '" font-weight="' + (w || 400) + '"' + (anc ? ' text-anchor="' + anc + '"' : '') + '>' + esc(t) + '</text>'); };
    var corte = function (t, n) { t = String(t || ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
    o.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '"><defs><linearGradient id="og" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb300"/><stop offset="1" stop-color="#ff3d00"/></linearGradient><radialGradient id="pin" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#ff8a80"/><stop offset=".45" stop-color="#e11d1d"/><stop offset="1" stop-color="#7a0000"/></radialGradient></defs>');
    o.push('<rect width="' + W + '" height="' + H + '" fill="#07070a"/><rect x="0" y="0" width="' + W + '" height="8" fill="url(#og)"/>');
    T(70, 86, 'MAPA DE MÍDIA', 46, '#ffffff', 900, '', FT); T(70, 122, 'Televisão Studio · portal e landing page', 22, '#ff9d3d', 700);
    if (D) {
      T(W - 70, 78, 'Cliente', 20, '#9aa0a6', 700, 'end'); T(W - 70, 118, corte(nome, 30), 36, '#c6ff3d', 900, 'end', FT);
      T(70, 168, 'Contrato Nº ' + D.numero + (per ? ' · ' + ctBR(per.ini) + ' a ' + ctBR(per.fim) : '') + ' · ' + sel.length + (sel.length === 1 ? ' espaço contratado' : ' espaços contratados'), 22, '#e8e8ea', 700);
      o.push('<g transform="translate(70,182)"><circle cx="10" cy="10" r="10" fill="url(#pin)"/><line x1="10" y1="20" x2="10" y2="34" stroke="#cfd2d6" stroke-width="3"/></g>'); T(98, 204, 'Alfinete vermelho = espaço contratado pelo cliente', 19, '#c6ff3d', 700);
    } else T(70, 168, 'Os 10 espaços publicitários e onde cada um aparece. Toque num contrato para marcar os espaços do cliente.', 20, '#c9ccd1', 400);
    var PHW = 340, PHH = 690, X0 = 70, GAP = 40, Y1 = 230, Y2 = 985, SW = 300, SH = 620;
    MP_PAGS.forEach(function (pg, i) {
      var col = i < 3 ? i : i - 3, px = X0 + col * (PHW + GAP), py = i < 3 ? Y1 : Y2, sx = px + 20, sy = py + 50;
      T(px + PHW / 2, py + 24, pg.t, 24, '#ffffff', 800, 'middle');
      o.push('<rect x="' + px + '" y="' + (py + 36) + '" width="' + PHW + '" height="' + (PHH - 36) + '" rx="40" fill="#16161a" stroke="#34343a" stroke-width="3"/><rect x="' + sx + '" y="' + sy + '" width="' + SW + '" height="' + SH + '" rx="22" fill="#0b0b0e"/>');
      pg.b.forEach(function (b) {
        var k = b[0], y = sy + b[1], h = b[2], x = sx + 10, w = SW - 20;
        if (k === 'bar') { o.push('<rect x="' + sx + '" y="' + y + '" width="' + SW + '" height="' + h + '" rx="16" fill="#121216"/><circle cx="' + (sx + 24) + '" cy="' + (y + 17) + '" r="9" fill="url(#og)"/>'); T(sx + 40, y + 23, i === 4 ? 'Studio' : 'Televisão Studio', 15, '#ffffff', 800); return; }
        if (k === 'tab') { o.push('<rect x="' + sx + '" y="' + y + '" width="' + SW + '" height="' + h + '" rx="14" fill="#121216"/>'); for (var q = 0; q < 6; q++) o.push('<circle cx="' + (sx + 25 + q * 50) + '" cy="' + (y + 16) + '" r="6" fill="' + (q === (i === 1 || i === 2 ? 1 : i === 3 ? 2 : 0) ? '#ff7a00' : '#3a3a40') + '"/>'); return; }
        if (k === 'g') { o.push('<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="10" fill="#1c1c21"/>'); if (b[3]) T(x + 12, y + Math.min(h - 8, 22), b[3], 14, '#6f737a', 600); return; }
        var idx = 0; CM_ESP.forEach(function (e, j) { if (e[0] === k) idx = j; });
        var dono = D && sel.indexOf(k) > -1, apag = D && !dono, cor = apag ? '#3a3a40' : '#ff7a00';
        o.push('<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="12" fill="' + (dono ? 'rgba(198,255,61,.13)' : apag ? '#141417' : 'rgba(255,122,0,.10)') + '" stroke="' + (dono ? '#c6ff3d' : cor) + '" stroke-width="' + (dono ? 4 : 2.5) + '"' + (dono ? '' : ' stroke-dasharray="9 6"') + '/>');
        if (!dono) if (k === 'st_portal' || k === 'st_lp') for (var c2 = 0; c2 < 5; c2++) o.push('<circle cx="' + (x + 32 + c2 * 56) + '" cy="' + (y + h - 24) + '" r="17" fill="none" stroke="' + (apag ? '#2c2c31' : '#ff9d3d') + '" stroke-width="3"/>');
        if (!dono) if (k === 'st_studio') for (var c3 = 0; c3 < 4; c3++) o.push('<rect x="' + (x + 12 + c3 * 68) + '" y="' + (y + 38) + '" width="58" height="' + (h - 48) + '" rx="8" fill="' + (apag ? '#1a1a1e' : '#2a1a0c') + '"/>');
        if (!dono) if (k === 'carrossel') for (var c4 = 0; c4 < 3; c4++) o.push('<rect x="' + (x + 14 + c4 * 88) + '" y="' + (y + 40) + '" width="76" height="' + (h - 50) + '" rx="8" fill="' + (apag ? '#1a1a1e' : '#2a1a0c') + '"/>');
        if (k === 'tv' || k === 'prog') o.push('<rect x="' + (x + 24) + '" y="' + (y + 44) + '" width="' + (w - 48) + '" height="' + (h - 64) + '" rx="16" fill="none" stroke="' + (apag ? '#2c2c31' : '#c9ccd1') + '" stroke-width="5"/>');
        o.push('<rect x="' + (x + 8) + '" y="' + (y + 8) + '" width="' + (idx + 1 > 9 ? 36 : 28) + '" height="24" rx="12" fill="' + (apag ? '#2c2c31' : 'url(#og)') + '"/>'); T(x + 8 + (idx + 1 > 9 ? 18 : 14), y + 26, String(idx + 1), 15, apag ? '#8a8e95' : '#160700', 900, 'middle');
        T(x + (idx + 1 > 9 ? 52 : 44), y + 26, corte(CM_ESP[idx][1], 31), 15, apag ? '#5e6168' : '#ffffff', 800);
        if (dono) {
          var ly = h < 100 ? y + h - 16 : y + Math.max(58, h / 2 + 10); o.push('<rect x="' + (x + 10) + '" y="' + (ly - 22) + '" width="' + (w - 20) + '" height="32" rx="10" fill="#0d1400" stroke="#c6ff3d" stroke-width="2"/>'); T(x + w / 2 + 12, ly, corte(nome, 24), 17, '#c6ff3d', 900, 'middle');
          var pxn = x + w - 30, pyn = y - 6; o.push('<g><line x1="' + pxn + '" y1="' + (pyn + 12) + '" x2="' + (pxn - 10) + '" y2="' + (pyn + 44) + '" stroke="#d9dce0" stroke-width="3.5" stroke-linecap="round"/><ellipse cx="' + (pxn - 11) + '" cy="' + (pyn + 46) + '" rx="6" ry="2.5" fill="rgba(0,0,0,.45)"/><circle cx="' + pxn + '" cy="' + pyn + '" r="14" fill="url(#pin)" stroke="#5a0000" stroke-width="1.5"/><circle cx="' + (pxn - 4) + '" cy="' + (pyn - 5) + '" r="4" fill="rgba(255,255,255,.75)"/></g>');
        }
      });
    });
    var lx = X0 + 2 * (PHW + GAP), ly0 = Y2 + 36;
    o.push('<rect x="' + lx + '" y="' + ly0 + '" width="' + PHW + '" height="' + (PHH - 36) + '" rx="28" fill="#111114" stroke="#2a2a30" stroke-width="2"/>'); T(lx + 24, ly0 + 46, 'Os 10 espaços', 26, '#ffffff', 900, '', FT);
    CM_ESP.forEach(function (e, j) {
      var yy = ly0 + 92 + j * 52, dono = D && sel.indexOf(e[0]) > -1, apag = D && !dono;
      o.push('<rect x="' + (lx + 22) + '" y="' + (yy - 20) + '" width="' + (j + 1 > 9 ? 38 : 30) + '" height="26" rx="13" fill="' + (apag ? '#2c2c31' : 'url(#og)') + '"/>'); T(lx + 22 + (j + 1 > 9 ? 19 : 15), yy - 1, String(j + 1), 15, apag ? '#8a8e95' : '#160700', 900, 'middle');
      T(lx + 66, yy, corte(e[1], 28), 17, dono ? '#c6ff3d' : apag ? '#6f737a' : '#e8e8ea', dono ? 900 : 600);
      if (dono) o.push('<circle cx="' + (lx + PHW - 30) + '" cy="' + (yy - 7) + '" r="9" fill="url(#pin)"/>');
    });
    T(W / 2, H - 22, 'portaltelevisaostudio.com.br · Mapa gerado em ' + ctBR(ctToday()), 18, '#6f737a', 600, 'middle');
    o.push('</svg>'); return o.join('');
  }
  function mpAtual() { var n = ST.cm.mapa; return n ? (ST.content.contratos || []).filter(function (x) { return x.numero === n; })[0] : null; }
  function mpNome(D) { var a = D ? cmAdv(D.advId) : null; return 'mapa-de-midia-televisao-studio' + (D ? '-' + slugify((a ? a.name : (D.cli || {}).nome || 'cliente') + '-' + D.numero) : '') ; }
  function cmMapa() {
    var D = mpAtual(), L = (ST.content.contratos || []).filter(function (x) { return x.tipo !== 'podcast'; }).slice().sort(function (a, b) { return (b.criado || 0) - (a.criado || 0); });
    var a = D ? cmAdv(D.advId) : null;
    return '<div class="mp-top">' + (D ? '<p><b class="mp-cli">' + esc(a ? a.name : (D.cli || {}).nome || 'Cliente') + '</b> · Contrato Nº ' + esc(D.numero) + '</p>' : '<p class="hint" style="margin:0">Mapa geral com os 10 espaços. Toque num contrato abaixo para marcar os espaços do cliente com o alfinete vermelho.</p>') + '</div>' +
      '<div class="mp-img"><img src="' + svgUrl(mpSVG(D)) + '" alt="Mapa de mídia" data-mp-zoom></div><p class="hint" style="text-align:center;margin:6px 0 10px">Toque no mapa para ver em tela cheia.</p>' +
      '<div class="cm-acts mp-acts"><button type="button" class="btn btn-primary" data-mp-png>Baixar imagem</button><button type="button" class="btn btn-ghost" data-mp-pdf>Baixar PDF</button><button type="button" class="btn btn-wa" data-mp-wa>Enviar pelo WhatsApp</button>' + (D ? '<button type="button" class="btn btn-ghost" data-mp-sel="">Ver mapa geral</button>' : '') + '</div>' +
      '<h2 class="mp-h">Contratos</h2>' + (L.length ? L.map(function (x) { var ax = cmAdv(x.advId), on = D && D.numero === x.numero, p = cmCtrPer(x); return '<button type="button" class="mp-ct' + (on ? ' on' : '') + '" data-mp-sel="' + esc(x.numero) + '"><span class="mp-pin" aria-hidden="true"></span><span class="mp-ct-n"><b>' + esc(ax ? ax.name : (x.cli || {}).nome || 'Cliente') + '</b><small>Nº ' + esc(x.numero) + (p ? ' · ' + (p.parado ? 'parado' : 'até ' + ctBR(p.fim)) : '') + '</small><span class="mp-esp">' + ctrEspOk(x).map(function (k) { return '<i>' + esc(cmEspNome(k)) + '</i>'; }).join('') + '</span></span></button>'; }).join('') : '<p class="muted">Nenhum contrato salvo ainda. Faça um na aba 2 · Contrato.</p>');
  }
  var MP_WA = null;
  function mpPng(D) { return svgToPng(mpSVG(D), PW, PH); }
  function mpSalvar(blob, name) { return getDownloads().then(function (dl) { if (dl) return dl.save({ filename: name, data: blob }).then(function () { toast('Baixado: ' + name); }).catch(function (er) { if (er && (er.code === 'declined' || er.code === 'rate_limited')) return; pkFallback(blob, name); }); pkFallback(blob, name); }); }
  function cmLixeira() {
    var L = ST.content.lixeira || [], T = { cliente: 'Cliente', contrato: 'Contrato', publicacao: 'Publicação' };
    var h = '<button type="button" class="cm-trocar" data-cm-v="inicio" style="margin:0 0 12px">← Voltar ao Resumo</button><h2 style="margin:0 0 6px">Lixeira</h2><p class="hint">O que foi excluído fica aqui por 30 dias. Depois some de vez.</p>';
    if (!L.length) return h + '<p class="muted">A lixeira está vazia.</p>';
    return h + L.map(function (x) { var dl = Math.max(0, 30 - Math.floor((cmHoje() - x.quando) / 86400)); return '<article class="cm-ctr"><div class="cmc-li-h"><b>' + esc(x.nome || '') + '</b><span class="cm-st off">' + T[x.tipo] + '</span></div><small>Excluído em ' + fmtDate(x.quando) + ' · some em ' + dl + (dl === 1 ? ' dia' : ' dias') + '</small><div class="cm-acts"><button class="btn btn-primary" data-cm-lix="' + esc(x.id) + '" data-op="restaurar">Restaurar</button><button class="btn btn-ghost danger-btn" data-cm-lix="' + esc(x.id) + '" data-op="apagar">Apagar de vez</button></div></article>'; }).join('');
  }
  function cmAgenda() {
    var t = cmHoje();
    return '<p class="hint" style="margin-bottom:12px">Quem está em cada espaço e até quando. “Livre” é espaço disponível para vender. <b>Ver no site</b> abre o site no modo apresentação, já no espaço.</p>' + CM_ESP.map(function (e) {
      var cs = cmCamps().filter(function (x) { var k = cmSt(x)[0]; return (x.spaces || []).indexOf(e[0]) > -1 && (k === 'ok' || k === 'soon' || k === 'agen' || k === 'pause'); }).sort(function (x, y) { return (x.iniTs || 0) - (y.iniTs || 0); });
      return '<section class="cm-ag"><div class="cm-ag-h"><b>Espaço ' + (CM_ESP.indexOf(e) + 1) + ' · ' + e[1] + '</b><small>' + e[2] + '</small>' + '<button type="button" class="btn btn-ghost cm-versite" data-cm-versite="' + e[0] + '">Ver no site</button>' + (cs.filter(function (x) { return x.iniTs <= t; }).length ? '' : '<span class="cm-livre">Livre agora</span>') + '</div>' +
        (cs.length ? cs.map(function (x) { var a = cmAdv(x.advId), st = cmSt(x); return '<div class="cm-ag-it cm-' + st[0] + '"><b>' + esc(a ? a.name : 'Cliente') + '</b><span>' + ctBR(x.ini) + ' a ' + ctBR(x.fim) + '</span><small>' + esc(st[1]) + '</small></div>'; }).join('') : '<p class="muted" style="margin:6px 0 0">Nenhum cliente neste espaço.</p>') + '</section>';
    }).join('');
  }
  /* ---------- formulário: nova publicação / editar ---------- */
  function cmForm() {
    var d = ST.cm.d || (ST.cm.d = { advId: '', spaces: [], title: '', caption: '', ini: ctToday(), dur: '1m', useLink: false, link: '', linkText: '', useWa: true, wa: waPadrao(), waText: '', mtTitle: '', mtDesc: '', mtBody: '', mtEd: 'cidade', ori: '' });
    var A = (ST.content.advertisers || []).filter(function (x) { return cmCtrLivre(x.id) || (d.id && x.id === d.advId); }).sort(function (x, y) { return String(x.name).localeCompare(String(y.name)); });
    var temMat = d.spaces.indexOf('materia') > -1, ctd = d.ctrNum ? (ST.content.contratos || []).filter(function (x) { return x.numero === d.ctrNum; })[0] : null, pcd = ctd ? cmCtrPer(ctd) : null, DUR = (pcd ? [['ate:' + pcd.fim, 'Até o fim do contrato (' + ctBR(pcd.fim) + ')']] : []).concat(CM_DUR);
    var h = '<form class="cm-form" id="cmForm" autocomplete="off">' + (d.id ? '<p class="cm-editing">Editando a publicação de <b>' + esc((cmAdv(d.advId) || {}).name || '') + '</b>. <button type="button" class="lnk" data-cm-cancel>Cancelar edição</button></p>' : '') +
      '<section class="cm-step"><h2><span>1</span>Cliente</h2>' + cmCliPick(d, A) + '</section>' +
      '<section class="cm-step"><h2><span>2</span>Onde vai aparecer</h2><p class="hint">' + (ctd ? 'Só aparecem os espaços do <b>contrato Nº ' + esc(ctd.numero) + '</b>. Para outros espaços, faça um contrato novo.' : d.id ? 'Publicação feita antes dos contratos.' : 'Escolha o cliente primeiro.') + '</p><div class="cm-espgrid">' + CM_ESP.map(function (e, iN) { if (ctd ? (ctd.esp || []).indexOf(e[0]) < 0 : !d.id) return ''; return '<label class="cm-chk"><input type="checkbox" data-cm-esp="' + e[0] + '"' + (d.spaces.indexOf(e[0]) > -1 ? ' checked' : '') + '><span class="cm-box"></span><span><b><em class="cm-n">' + (iN + 1) + '</em>' + e[1] + '</b><small>' + e[2] + (e[3] === 'v' ? ' · vídeo em pé' : e[3] === 'h' ? ' · vídeo deitado' : e[3] === 'q' ? ' · quadrado' : '') + '</small></span></label>'; }).join('') + '</div>' +
      '<div class="cm-sel-b"><button type="button" class="lnk" data-cm-todos>Marcar todos</button> · <button type="button" class="lnk" data-cm-nenhum>Desmarcar todos</button></div></section>' +
      '<section class="cm-step"><h2><span>3</span>Conteúdo do cliente</h2>' +
      '<div class="cm-up"><div class="cm-up-prev">' + cmMidia(d) + '</div><div><label class="btn btn-primary cm-up-btn">' + ico('plus') + (d.file || d.fileTmp ? ' Trocar vídeo ou foto' : ' Escolher vídeo ou foto') + '<input type="file" accept="image/*,video/*" data-cmx-file hidden></label><p class="hint">' + (d.fileName ? esc(d.fileName) + ' · ' + d.fileMB + ' MB' + (d.durS ? ' · ' + Math.floor(d.durS / 60) + ' min ' + Math.round(d.durS % 60) + ' s' : '') + (d.ori ? ' · ' + (d.ori === 'v' ? 'em pé' : 'deitado') : '') : 'Vídeo (MP4 ou MOV) ou foto (JPG ou PNG).') + '</p></div></div>' +
      '<div class="field"><label>Título (aparece em destaque)</label><input data-cmx-f="title" maxlength="80" value="' + esc(d.title) + '" placeholder="Ex.: Promoção de verão da Loja Bela Vista"></div>' +
      '<div class="field"><label>Frase curta / legenda (opcional)</label><input data-cmx-f="caption" maxlength="160" value="' + esc(d.caption) + '"></div>' +
      '<div class="field ck-field"><label>Link do site</label><div class="ck-row"><label class="ck-box"><input type="checkbox" data-cmx-f="useLink"' + (d.useLink ? ' checked' : '') + '><span></span></label><input data-cmx-f="link" inputmode="url" value="' + esc(d.link) + '" placeholder="https://..."></div></div>' +
      '<div class="field"><label>Nome do botão do link (opcional)</label><input data-cmx-f="linkText" maxlength="30" value="' + esc(d.linkText) + '" placeholder="Saiba mais"></div>' +
      '<div class="field ck-field"><label>WhatsApp do cliente</label><div class="ck-row"><label class="ck-box"><input type="checkbox" data-cmx-f="useWa"' + (d.useWa ? ' checked' : '') + '><span></span></label><input data-cmx-f="wa" inputmode="tel" value="' + esc(d.wa) + '" placeholder="(62) 99999-9999"></div><p class="hint">Já vem com o WhatsApp do cliente (ou do portal). Desmarque para não ter botão de WhatsApp.</p></div>' +
      '<div class="field"><label>Nome do botão do WhatsApp (opcional)</label><input data-cmx-f="waText" maxlength="30" value="' + esc(d.waText) + '" placeholder="Chamar no WhatsApp"></div>' +
      (temMat ? '<div class="cm-mat"><b>Matéria publicitária</b><div class="field"><label>Título da matéria</label><input data-cmx-f="mtTitle" maxlength="140" value="' + esc(d.mtTitle) + '"></div><div class="field"><label>Linha fina</label><input data-cmx-f="mtDesc" maxlength="300" value="' + esc(d.mtDesc) + '"></div><div class="field"><label>Texto da matéria</label><textarea data-cmx-f="mtBody" rows="8">' + esc(d.mtBody) + '</textarea></div><div class="field"><label>Editoria</label><div class="cm-chips">' + CM_ED.map(function (x) { return '<button type="button" data-cm-ed="' + x[0] + '"' + (d.mtEd === x[0] ? ' aria-pressed="true"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div></div></div>' : '') +
      '</section>' +
      '<section class="cm-step"><h2><span>4</span>Período contratado</h2><div class="two"><div class="field"><label>Começa em</label><input type="date" data-cmx-f="ini" value="' + esc(d.ini) + '"></div></div><div class="field"><label>Duração</label><div class="cm-chips">' + DUR.map(function (x) { return '<button type="button" data-cm-dur="' + x[0] + '"' + (d.dur === x[0] ? ' aria-pressed="true"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div></div><p class="hint" id="cmFim">' + cmFimTxt(d) + '</p></section>' +
      '<section class="cm-step"><h2><span>5</span>Conferência e prévia</h2><div id="cmCheck">' + cmCheckHtml(d) + '</div><div class="cm-prevs" id="cmPrev">' + cmPrevHtml(d) + '</div></section>' +
      '<button type="submit" class="btn btn-primary cm-pub">' + (cmPrecisaAprov() ? 'Enviar para a aprovação do dono' : d.id ? 'Salvar e publicar' : 'Publicar nos espaços marcados') + '</button><button type="button" class="cmc-cancel" data-cm-pubcancel>✕ ' + (d.id ? 'Cancelar a edição' : 'Cancelar esta publicação') + '</button></form>';
    return h;
  }
  function cmCliPick(d, A) { /* só clientes com contrato ativo */
    var card = function (a, on) { var ct = on && ST.cm.d && ST.cm.d.ctrNum ? (ST.content.contratos || []).filter(function (x) { return x.numero === ST.cm.d.ctrNum; })[0] : cmCtrLivre(a.id), p = ct ? cmCtrPer(ct) : null; return '<button type="button" class="cm-pick' + (on ? ' on' : '') + '" data-cm-pick="' + esc(a.id) + '" data-nome="' + esc(String(a.name || '').toLowerCase()) + '"><span class="avatar">' + esc(initials(a.name)) + '</span><span><b>' + esc(a.name) + '</b><small>' + (ct ? 'Contrato Nº ' + esc(ct.numero) + ' · até ' + ctBR(p.fim) : 'Sem contrato ativo') + '</small></span>' + (on ? '<i>✓</i>' : '') + '</button>'; };
    if (!A.length) return '<p class="muted">Nenhum contrato esperando publicação. Cada contrato vale para uma publicação: para publicar, faça um contrato na aba 2.</p><button type="button" class="cm-novocli" data-cm-v="contrato">Ir para 2 · Contrato</button>';
    var sel = A.filter(function (a) { return a.id === d.advId; })[0];
    if (sel && !d.trocar) return '<div class="cm-picks">' + card(sel, true) + '</div>' + (d.id ? '' : '<button type="button" class="cm-trocar" data-cm-trocar>Trocar cliente</button>');
    return '<p class="hint" style="margin:0 0 8px">Só aparecem contratos que ainda não foram publicados. Toque no cliente: os espaços e o período do contrato já vêm marcados.</p>' + (A.length > 6 ? '<input class="cm-busca" data-cm-busca placeholder="Buscar cliente pelo nome…" inputmode="search">' : '') +
      '<div class="cm-picks">' + A.map(function (a) { return card(a, false); }).join('') + '</div>';
  }
  function cmNovoCliForm() {
    return '<form class="cm-step" id="cmCliForm" autocomplete="off"><h2><span>+</span>Cadastrar cliente</h2>' +
      '<div class="field"><label>Nome do cliente ou da empresa</label><input name="name" maxlength="80" required placeholder="Ex.: Loja Bela Vista"></div>' +
      '<div class="field"><label>WhatsApp</label><input name="phone" type="tel" inputmode="tel" maxlength="30" placeholder="(62) 99999-9999"></div>' +
      '<div class="field"><label>Pessoa de contato (opcional)</label><input name="contact" maxlength="60"></div>' +
      '<div class="field"><label>E-mail (opcional)</label><input name="email" type="email" inputmode="email" maxlength="80" placeholder="cliente@email.com"></div>' +
      '<div class="field"><label>Endereço (opcional)</label><input name="address" maxlength="160" placeholder="Rua, número, bairro, cidade"></div>' +
      '<p class="hint" style="margin-top:6px">Espaços que este cliente comprou (pode deixar para depois):</p><div class="cm-espgrid">' + CM_ESP.map(function (e, iN) { return '<label class="cm-chk"><input type="checkbox" data-cm-cliesp="' + e[0] + '"><span class="cm-box"></span><span><b><em class="cm-n">' + (iN + 1) + '</em>' + e[1] + '</b><small>' + e[2] + '</small></span></label>'; }).join('') + '</div>' +
      '<div class="cm-acts"><button type="submit" class="btn btn-primary">Salvar cliente</button><button type="button" class="btn btn-ghost" data-cm-clifecha>Cancelar</button></div></form>';
  }
  function cmPrecisaAprov() { return !!(ST.content.centralCfg && ST.content.centralCfg.aprovacao) && !isOwner(); }
  function cmFimCalc(ini, dur) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ini || '')) return '';
    if (/^ate:\d{4}-\d{2}-\d{2}$/.test(dur || '')) return dur.slice(4);
    var q = /^(\d+)([dm])$/.exec(dur || '1m') || [0, 1, 'm'];
    return q[2] === 'd' ? ctAdd(ini, +q[1] - 1) : ctEnd(ini, +q[1]);
  }
  function cmFimTxt(d) { var f = cmFimCalc(d.ini, d.dur); return f ? 'No ar de <b>' + ctBR(d.ini) + '</b> até <b>' + ctBR(f) + '</b>. ' + (/^ate:/.test(d.dur || '') && (cmCtrAtivo(d.advId) || {}).autoRenova !== false ? 'Como o contrato renova automaticamente, a publicação renova junto.' : 'Depois sai sozinho. Você recebe o aviso aqui 5 dias antes, com o botão Renovar.') : 'Escolha a data de início.'; }
  function cmChecks(d) { /* conferência automática do material */
    var e = [], w = [], E = d.spaces, tem = function (k) { return E.indexOf(k) > -1; }, vert = ['st_portal', 'st_studio', 'st_lp'].some(tem), hor = ['tv', 'news', 'art', 'live'].some(tem);
    if (!d.advId) e.push('Escolha o cliente.');
    else if (!d.id && d.advId !== '__novo' && !d.ctrNum) e.push('Este cliente não tem contrato esperando publicação. Faça um contrato novo na aba 2 · Contrato.');
    if (d.advId === '__novo' && !String(d.novoNome || '').trim()) e.push('Escreva o nome do cliente novo.');
    if (!E.length) e.push('Marque pelo menos um espaço.');
    var soMat = E.every(function (k) { return k === 'materia' || k === 'prog'; });
    if (!soMat && !d.file && !d.fileTmp) e.push('Envie o vídeo ou a foto do cliente.');
    if (d.useLink && !/^(https?:\/\/)?[^\s/]+\.[^\s]+/.test(d.link || '')) e.push('Escreva o link do site ou desmarque a caixinha do link.');
    var wd = String(d.wa || '').replace(/\D/g, ''); if (d.useWa && !(wd.length >= 10 && wd.length <= 13)) e.push('Escreva o WhatsApp com DDD ou desmarque a caixinha do WhatsApp.');
    if (tem('materia') && (!String(d.mtTitle || '').trim() || String(d.mtBody || '').trim().length < 80)) e.push('Matéria publicitária: escreva o título e o texto (pelo menos algumas linhas).');
    if (d.durS && (tem('st_studio') || tem('st_lp')) && d.durS > 182) e.push('O vídeo tem mais de 3 minutos: nos stories da landing page o máximo é 3 minutos.');
    if (d.ori === 'h' && vert) w.push('O vídeo está deitado. Nos stories ele aparece melhor em pé (como no celular).');
    if (d.ori === 'v' && hor) w.push('O vídeo está em pé. Na TV e nas vitrines ele aparece melhor deitado.');
    if (d.ori === 'v' && hor && vert) w.push('Dica: para TV e stories ao mesmo tempo, o ideal é ter uma versão deitada e outra em pé.');
    if (d.fileMB > 100) w.push('Arquivo grande (' + d.fileMB + ' MB): o envio pode demorar. Depois a Equipe de vídeo deixa ele leve sozinha.');
    if (tem('tv') && d.durS > 90) w.push('Comercial na TV com mais de 1 min 30 s. O comum é de 15 a 60 segundos.');
    if (!String(d.title || '').trim()) w.push('Sem título: o título aparece em destaque nos stories e no carrossel.');
    return { e: e, w: w };
  }
  function cmCheckHtml(d) {
    var r = cmChecks(d);
    if (!r.e.length && !r.w.length) return '<p class="cm-okc">✓ Tudo certo para publicar.</p>';
    return (r.e.length ? '<ul class="cm-err">' + r.e.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + (r.w.length ? '<ul class="cm-warn">' + r.w.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '');
  }
  function cmPrevHtml(d) { /* prévia de cada espaço marcado */
    if (!d.spaces.length) return '<p class="muted">Marque os espaços para ver a prévia.</p>';
    var m = cmMidia(d), tt = esc(d.title || 'Título do anúncio'), bt = (d.useLink ? '<i class="pv-b">' + esc(d.linkText || 'Saiba mais') + '</i>' : '') + (d.useWa ? '<i class="pv-b wa">' + esc(d.waText || 'Chamar no WhatsApp') + '</i>' : '');
    return d.spaces.map(function (k) {
      var n = esc(cmEspNome(k)), inner;
      if (k === 'tv') inner = '<div class="pv-tv"><div>' + m + '</div></div>';
      else if (k === 'news' || k === 'art' || k === 'live') inner = '<div class="pv-ad"><div class="pv-ad-m">' + m + '</div><span>Publicidade · ' + tt + '</span></div>';
      else if (k === 'materia') inner = '<div class="pv-mat"><div class="pv-ad-m">' + m + '</div><em>Publicidade</em><b>' + esc(d.mtTitle || d.title || 'Título da matéria') + '</b></div>';
      else if (k === 'prog') inner = '<div class="pv-prog">Participação nos programas da TV. Fica registrada na agenda, com aviso de vencimento.</div>';
      else if (k === 'carrossel') inner = '<div class="pv-car"><div>' + m + '</div><b>' + tt + '</b></div>';
      else inner = '<div class="pv-st"><div class="pv-st-m">' + m + '<span class="pv-st-c"><b>' + tt + '</b>' + bt + '</span></div></div>';
      return '<figure class="cm-pv"><figcaption>' + n + '</figcaption>' + inner + '</figure>';
    }).join('');
  }
  function cmLer() { /* lê o formulário para o rascunho */
    var d = ST.cm.d, f = document.getElementById('cmForm'); if (!f || !d) return d;
    f.querySelectorAll('[data-cmx-f]').forEach(function (el) { var k = el.getAttribute('data-cmx-f'); d[k] = el.type === 'checkbox' ? el.checked : el.value; });
    d.spaces = [].slice.call(f.querySelectorAll('[data-cm-esp]:checked')).map(function (x) { return x.getAttribute('data-cm-esp'); });
    return d;
  }
  function cmAtualiza() { var d = cmLer(); if (!d) return; var c1 = document.getElementById('cmCheck'), p1 = document.getElementById('cmPrev'), f1 = document.getElementById('cmFim'); if (c1) c1.innerHTML = cmCheckHtml(d); if (p1) p1.innerHTML = cmPrevHtml(d); if (f1) f1.innerHTML = cmFimTxt(d); }
  function cmAdvPadrao(d) { /* ao escolher o cliente: espaços comprados e WhatsApp dele */
    var a = cmAdv(d.advId); if (!a) return;
    var ct = d.id ? null : cmCtrLivre(d.advId), pc = ct ? cmCtrPer(ct) : null;
    if (!d.id) d.ctrNum = ct ? ct.numero : '';
    if (!d.id && ct) { d.spaces = ctrEspOk(ct).slice(); d.ini = pc.ini > ctToday() ? pc.ini : ctToday(); d.dur = 'ate:' + pc.fim; }
    else if (!d.id && (a.espacos || []).length) d.spaces = a.espacos.slice();
    var fn = String(a.phone || '').replace(/\D/g, ''); if (fn.length >= 10) d.wa = a.phone;
  }
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    if (t.hasAttribute('data-cm-aprov')) { api({ action: 'central_cfg', aprovacao: t.checked ? '1' : '0' }).then(function (j) { toast(j.msg); render(); }).catch(function (er) { toast(er.message, true); }); return; }
    if (!t.closest('#cmForm')) return;
    if (t.hasAttribute('data-cmx-file')) {
      var fl = t.files && t.files[0]; if (!fl) return; var d = cmLer();
      if (d.fileTmp) try { URL.revokeObjectURL(d.fileTmp); } catch (er) {}
      d.fileObj = fl; d.fileTmp = URL.createObjectURL(fl); d.fileKindTmp = /^video\//.test(fl.type) ? 'video' : 'image'; d.fileName = fl.name; d.fileMB = Math.round(fl.size / 1048576 * 10) / 10; d.durS = 0; d.ori = '';
      if (d.fileKindTmp === 'video') { var v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.onloadedmetadata = function () { d.durS = isFinite(v.duration) ? v.duration : 0; d.ori = v.videoHeight > v.videoWidth ? 'v' : 'h'; render(); }; v.src = d.fileTmp; }
      else { var im = new Image(); im.onload = function () { d.ori = im.naturalHeight > im.naturalWidth * 1.05 ? 'v' : 'h'; render(); }; im.src = d.fileTmp; }
      render(); return;
    }
    if (t.getAttribute('data-cmx-f') === 'advId') { var d2 = cmLer(); cmAdvPadrao(d2); render(); return; }
    if (t.hasAttribute('data-cm-esp')) { var d3 = cmLer(); var tinha = !!document.querySelector('.cm-mat'); if ((d3.spaces.indexOf('materia') > -1) !== tinha) { render(); return; } }
    cmAtualiza();
  });
  document.addEventListener('input', function (e) { if (e.target && e.target.closest && e.target.closest('#cmForm') && e.target.hasAttribute('data-cmx-f')) cmAtualiza(); });
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f && f.id === 'cmCliForm2') {
      e.preventDefault(); var v = cmfLer(f); if (!v.name) { toast('Escreva o nome do cliente.', true); return; }
      var eid = ST.cm.cliEd !== 'novo' ? ST.cm.cliEd : '', antes = eid ? (cmAdv(eid) || {}).espacos || [] : [];
      var mudou = eid && JSON.stringify(antes.slice().sort()) !== JSON.stringify(v.espacos.slice().sort());
      var noAr = eid ? cmCamps().filter(function (x) { return x.advId === eid && ['ok', 'soon', 'agen', 'pause', 'pend'].indexOf(cmSt(x)[0]) > -1; }).length : 0;
      var apl = mudou && noAr && v.espacos.length ? window.confirm('Este cliente tem ' + noAr + ' publicação(ões) no ar. Aplicar também os novos espaços nelas?\n\nOK = sim, muda agora no site.\nCancelar = só muda o cadastro.') : false;
      submitBtn(f, api({ action: 'cm_cli_save', id: eid, name: v.name, phone: v.phone, contact: v.contact, email: v.email, address: v.address, espacos: JSON.stringify(v.espacos), valores: JSON.stringify(v.valores), modoValor: v.modoValor, valorMensal: v.valorMensal }).then(function (j) {
        var fim = function (m2) { ST.cm.cliEd = null; ST.cm.v = 'clientes'; toast(m2 || (eid ? 'Cadastro atualizado.' : 'Cliente cadastrado. Próxima etapa: 2 · Contrato.')); render(); window.scrollTo(0, 0); };
        if (apl) return api({ action: 'adv_espacos', advId: j.id, espacos: JSON.stringify(v.espacos), aplicar: '1' }).then(function (j2) { fim(j2.msg); return j; });
        fim(); return j;
      }));
      return;
    }
    if (f && f.id === 'cmCliForm') {
      e.preventDefault(); var nm = f.name.value.trim(); if (!nm) { toast('Escreva o nome do cliente.', true); return; }
      var le = [].slice.call(f.querySelectorAll('[data-cm-cliesp]:checked')).map(function (x) { return x.getAttribute('data-cm-cliesp'); });
      submitBtn(f, api({ action: 'cm_cli_add', name: nm, phone: f.phone.value, contact: f.contact.value, email: f.email.value, address: f.address.value, espacos: JSON.stringify(le) }).then(function (j) { ST.cm.novoCli = false; ST.cm.adv = j.id; ST.cm.v = 'cliente'; toast('Cliente cadastrado. Agora toque em “Fazer publicação para este cliente”.'); render(); window.scrollTo(0, 0); return j; }));
      return;
    }
    if (!f || f.id !== 'cmForm') return; e.preventDefault();
    var d = cmLer(), r = cmChecks(d);
    if (r.e.length) { toast(r.e[0], true); var c1 = document.getElementById('cmCheck'); if (c1) c1.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    var fd = new FormData(); fd.append('action', 'camp_save');
    ['id', 'advId', 'ctrNum', 'novoNome', 'novoFone', 'novoEmail', 'novoEnd', 'title', 'caption', 'link', 'linkText', 'wa', 'waText', 'ini', 'dur', 'mtTitle', 'mtDesc', 'mtBody', 'mtEd', 'ori'].forEach(function (k) { if (d[k] != null) fd.append(k, d[k]); });
    if (d.useLink) fd.append('useLink', '1'); if (d.useWa) fd.append('useWa', '1');
    fd.append('spaces', JSON.stringify(d.spaces)); if (d.fileObj) fd.append('file', d.fileObj);
    if (cmPrecisaAprov()) fd.append('pend', '1');
    fd.append('autor', String(ST.account.name || ST.account.user || ''));
    submitBtn(f, api(fd).then(function (j) { if (d.fileTmp) try { URL.revokeObjectURL(d.fileTmp); } catch (er) {} ST.cm.d = null; ST.cm.v = 'inicio'; toast(j.msg || 'Publicado.'); render(); window.scrollTo(0, 0); return j; }));
  });
  document.addEventListener('click', function (e) {
    var mp = e.target.closest && e.target.closest('[data-mp-sel],[data-mp-png],[data-mp-pdf],[data-mp-wa],[data-mp-zoom]');
    if (mp) {
      var Dm = mpAtual(), nm = mpNome(Dm);
      if (mp.hasAttribute('data-mp-sel')) { ST.cm.mapa = mp.getAttribute('data-mp-sel'); MP_WA = null; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      if (mp.hasAttribute('data-mp-zoom')) { sheet.innerHTML = '<div class="sheet-box wide pk-sheet"><div class="sheet-head"><h2>Mapa de mídia</h2><button class="icon-btn" data-sheetclose aria-label="Fechar">' + ico('close') + '</button></div><div class="pk-full mp-full"><img src="' + mp.getAttribute('src') + '" alt="Mapa de mídia"></div></div>'; sheet.hidden = false; document.body.style.overflow = 'hidden'; return; }
      var old = mp.textContent, fim = function () { mp.disabled = false; mp.textContent = old; };
      if (mp.hasAttribute('data-mp-png')) { mp.disabled = true; mp.textContent = 'Gerando…'; mpPng(Dm).then(function (b) { return mpSalvar(b, nm + '.png'); }).catch(function () { toast('Não consegui gerar a imagem neste aparelho.', true); }).then(fim, fim); return; }
      if (mp.hasAttribute('data-mp-pdf')) { mp.disabled = true; mp.textContent = 'Gerando…'; svgJpeg(mpSVG(Dm)).then(function (by) { return mpSalvar(pdfFromJpegs([by]), nm + '.pdf'); }).catch(function () { toast('Não consegui gerar o PDF neste aparelho.', true); }).then(fim, fim); return; }
      if (mp.hasAttribute('data-mp-wa')) {
        var ax = Dm ? cmAdv(Dm.advId) : null, fone = String((ax && ax.phone) || (Dm && Dm.cli && Dm.cli.tel) || '').replace(/\D/g, ''); if (fone.length === 10 || fone.length === 11) fone = '55' + fone;
        var msg = 'Olá' + (ax ? ', ' + ax.name : '') + '! Segue o mapa de mídia da Televisão Studio' + (Dm ? ' com os espaços do seu contrato (Nº ' + Dm.numero + '), marcados com o alfinete vermelho' : ' com os nossos espaços publicitários') + '.';
        var key = (Dm ? Dm.numero : 'geral') + '|' + mpSVG(Dm).length;
        if (MP_WA && MP_WA.key === key) {
          var file = null; try { file = new File([MP_WA.blob], nm + '.png', { type: 'image/png' }); } catch (x) {}
          var semShare = function () { pkFallback(MP_WA.blob, nm + '.png'); window.open('https://wa.me/' + (fone.length >= 12 ? fone : '') + '?text=' + encodeURIComponent(msg + '\n\n(O mapa vai anexo.)'), '_blank'); toast('A imagem foi baixada. Na conversa do WhatsApp, toque no clipe e anexe o arquivo.'); };
          var bl = MP_WA.blob; MP_WA = null; mp.classList.remove('pronto'); mp.textContent = 'Enviar pelo WhatsApp';
          if (file && navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], text: msg, title: 'Mapa de mídia' }).catch(function (er) { if (er && er.name === 'AbortError') return; MP_WA = { blob: bl }; semShare(); MP_WA = null; });
          else { MP_WA = { blob: bl }; semShare(); MP_WA = null; }
          return;
        }
        mp.disabled = true; mp.textContent = 'Preparando…';
        mpPng(Dm).then(function (b) { MP_WA = { key: key, blob: b }; mp.disabled = false; mp.classList.add('pronto'); mp.textContent = 'Pronto! Toque de novo para enviar'; toast('Mapa pronto. Toque de novo em “Enviar pelo WhatsApp”.'); }).catch(function () { fim(); toast('Não consegui gerar a imagem neste aparelho.', true); });
        return;
      }
    }
    var vs = e.target.closest && e.target.closest('[data-cm-versite],[data-cm-precosave]');
    if (vs) {
      if (vs.hasAttribute('data-cm-precosave')) { var pj = {}; document.querySelectorAll('[data-cm-preco]').forEach(function (i) { var n = cmNum(i.value); if (n) pj[i.getAttribute('data-cm-preco')] = n; }); api({ action: 'central_cfg', precos: JSON.stringify(pj) }).then(function (j) { toast(j.msg); render(); }).catch(function (x) { toast(x.message, true); }); return; }
      var ke = vs.getAttribute('data-cm-versite');
      try { localStorage.setItem('tvs_esp', '1'); localStorage.setItem('tvs_esp_go', ke); if (window.TVS_STORE && window.TVS_STORE.espInfo) localStorage.setItem('tvs_espinfo', JSON.stringify({ t: Date.now(), r: window.TVS_STORE.espInfo() })); } catch (x) {}
      if (ke === 'st_lp' || ke === 'carrossel') { location.href = '/studio/'; return; }
      var hs = { tv: 'inicio', st_portal: 'inicio', st_studio: 'inicio', news: 'noticias', materia: 'noticias', art: 'noticias', live: 'aovivo', prog: 'aovivo' }[ke] || 'inicio';
      try { history.replaceState(null, '', location.pathname + location.search + '#' + hs); } catch (x) {}
      if (window.TVS_SW_UPDATE) window.TVS_SW_UPDATE(); window.TVS_SHOW('site'); return;
    }
    var ce = e.target.closest && e.target.closest('[data-cm-clinovo],[data-cm-cliedit],[data-cm-clidel],[data-cmf-modo],[data-cmc-ren],[data-cmc-del],[data-cmc-autoon],[data-cmc-autooff],[data-cmc-reat],[data-cm-lix],[data-cm-pubcancel]');
    if (ce) {
      var att = function (n) { return ce.getAttribute(n); }, ok = function (j) { toast(j.msg); render(); }, er = function (x) { toast(x.message, true); };
      var limpaDraft = function (num) { var dr = pkDraft().contrato; if (dr && dr.numero === num) { pkDraft().contrato = null; ST.ctrSnap = ''; CTR_WA = null; } };
      if (ce.hasAttribute('data-cm-clinovo')) { ST.cm.cliEd = 'novo'; ST.cm.v = 'clientes'; render(); window.scrollTo(0, 0); return; }
      if (ce.hasAttribute('data-cm-cliedit')) { ST.cm.cliEd = att('data-cm-cliedit'); ST.cm.v = 'clientes'; render(); window.scrollTo(0, 0); return; }
      if (ce.hasAttribute('data-cm-clidel')) {
        var dA = cmAdv(att('data-cm-clidel')); if (!dA) return;
        var nC = cmCtrsDe(dA.id).length, nP = cmCamps().filter(function (x) { return x.advId === dA.id && cmSt(x)[0] !== 'off'; }).length;
        if (!window.confirm('Excluir o cliente ' + dA.name + '?' + (nC || nP ? '\n\nEle tem ' + nC + ' contrato(s) e ' + nP + ' publicação(ões) ativa(s). As publicações saem do ar e tudo vai junto para a lixeira.' : '') + '\n\nFica 30 dias na lixeira, dá para restaurar.')) return;
        api({ action: 'cm_cli_del', id: dA.id }).then(function (j) { ST.cm.cliEd = null; ST.cm.v = 'clientes'; if (pkDraft().contrato && pkDraft().contrato.advId === dA.id) { pkDraft().contrato = null; ST.ctrSnap = ''; } ok(j); }).catch(er); return;
      }
      if (ce.hasAttribute('data-cmf-modo')) { var fm = ce.closest('form'), mo = att('data-cmf-modo'); fm.modoValor.value = mo; fm.classList.toggle('m-mensal', mo === 'mensal'); fm.classList.toggle('m-espacos', mo !== 'mensal'); fm.querySelectorAll('[data-cmf-modo]').forEach(function (x) { x.setAttribute('aria-pressed', x === ce ? 'true' : 'false'); }); var tt = document.getElementById('cmfTot'); if (tt) tt.innerHTML = cmfTotTxt(cmfLer(fm)); return; }
      if (ce.hasAttribute('data-cmc-ren')) { ctrD().autoRenova = att('data-cmc-ren') === '1'; ST.pkDirty = true; var yR = window.scrollY; render(); window.scrollTo(0, yR); return; }
      if (ce.hasAttribute('data-cmc-del')) { var nd = att('data-cmc-del'); if (!window.confirm('Excluir o contrato Nº ' + nd + '? Ele fica 30 dias na lixeira e dá para restaurar.')) return; api({ action: 'ctr_acao', numero: nd, op: 'excluir' }).then(function (j) { limpaDraft(nd); ok(j); }).catch(er); return; }
      if (ce.hasAttribute('data-cmc-autoon') || ce.hasAttribute('data-cmc-autooff')) { var na = att('data-cmc-autoon') || att('data-cmc-autooff'), on = ce.hasAttribute('data-cmc-autoon'); if (!on && !window.confirm('Este contrato não será renovado: ele para no fim do período atual. Confirmar?')) return; api({ action: 'ctr_acao', numero: na, op: on ? 'auto_on' : 'auto_off' }).then(function (j) { limpaDraft(na); ok(j); }).catch(er); return; }
      if (ce.hasAttribute('data-cmc-reat')) { var nr = att('data-cmc-reat'), xr = (ST.content.contratos || []).filter(function (x) { return x.numero === nr; })[0]; if (!xr) return; if (!window.confirm('Reativar o contrato Nº ' + nr + ' a partir de hoje, nas mesmas condições (' + (+xr.meses || 1) + ' mês(es), ' + ctrMoney(cmcValor(xr)) + ' por mês), com renovação automática?')) return; api({ action: 'ctr_acao', numero: nr, op: 'reativar', ini: ctToday() }).then(function (j) { limpaDraft(nr); ok(j); }).catch(er); return; }
      if (ce.hasAttribute('data-cm-lix')) { var lop = att('data-op'); if (lop === 'apagar' && !window.confirm('Apagar de vez? Não dá para desfazer.')) return; api({ action: 'lix_acao', id: att('data-cm-lix'), op: lop }).then(ok).catch(er); return; }
      if (ce.hasAttribute('data-cm-pubcancel')) { var dp = ST.cm.d; if (dp && (dp.advId || dp.fileTmp || dp.title) && !window.confirm(dp.id ? 'Cancelar a edição? A publicação continua como estava.' : 'Cancelar esta publicação? O que foi preenchido será apagado.')) return; ST.cm.d = null; ST.cm.v = 'inicio'; render(); window.scrollTo(0, 0); return; }
    }
    var cx = e.target.closest && e.target.closest('[data-cmc-cancel]');
    if (cx) {
      var ed = !!ST.ctrSnap;
      if (!window.confirm(ed ? 'Cancelar as alterações? O contrato salvo continua como estava.' : 'Cancelar este contrato? O que foi preenchido será apagado e o senhor pode começar de novo quando quiser.')) return;
      pkDraft().contrato = null; ST.ctrSnap = ''; CTR_WA = null; ST.pkDirty = false; ST.cm.cs = 'lista'; render(); window.scrollTo(0, 0);
      toast(ed ? 'Alterações canceladas.' : 'Contrato cancelado. Quando quiser, toque em “+ Novo contrato”.'); return;
    }
    var cd = e.target.closest && e.target.closest('[data-cmc-cadabre],[data-cmc-cadfecha],[data-cmc-cadsave]');
    if (cd) {
      if (!cd.hasAttribute('data-cmc-cadsave')) { ST.cm.cadCtr = cd.hasAttribute('data-cmc-cadabre'); render(); var bx = document.getElementById('cmcCad'); if (bx) { bx.scrollIntoView({ block: 'center' }); } return; }
      var q = function (n) { var el = document.querySelector('#cmcCad [name=' + n + ']'); return el ? el.value.trim() : ''; }, nm = q('cmcNome');
      if (!nm) { toast('Escreva o nome do cliente.', true); return; }
      cd.disabled = true;
      api({ action: 'cm_cli_add', name: nm, phone: q('cmcFone'), email: q('cmcEmail'), address: q('cmcEnd'), espacos: '[]' }).then(function (j) {
        ST.cm.cadCtr = false; ctrPick(j.id); CTR_WA = null; ST.cm.cs = 2; toast('Cliente cadastrado. Agora marque os espaços que ele comprou.'); render(); window.scrollTo(0, 0);
      }).catch(function (er) { cd.disabled = false; toast(er.message, true); });
      return;
    }
    var cc = e.target.closest && e.target.closest('[data-cmc-go],[data-cmc-next],[data-cmc-back],[data-cmc-cli],[data-cmc-modo],[data-cmc-pg],[data-cmc-ver],[data-cmc-cfgsave],[data-cmc-cadastrar]');
    if (cc) {
      var Dc = ctrD(), cur = +ST.cm.cs || 0, vai = function (x) { ST.cm.cs = x; render(); window.scrollTo(0, 0); };
      if (cc.hasAttribute('data-cmc-go')) {
        var g = cc.getAttribute('data-cmc-go');
        if ((g === 'lista' || g === 'cfg') && cur && Dc.advId && !cmCtrSalvo() && !window.confirm('Este contrato ainda não foi salvo. Sair mesmo assim? (o que foi preenchido fica guardado como rascunho)')) return;
        if (g !== 'lista' && g !== 'cfg') { g = +g; for (var q = 1; q < g; q++) { var fq = cmcFaltaPasso(Dc, q); if (fq) { toast('Passo ' + q + ': ' + fq, true); return vai(q); } } }
        return vai(g);
      }
      if (cc.hasAttribute('data-cmc-next')) { var fa = cmcFaltaPasso(Dc, cur); if (fa) { toast(fa, true); return; } return vai(Math.min(5, cur + 1)); }
      if (cc.hasAttribute('data-cmc-back')) return vai(Math.max(1, cur - 1));
      if (cc.hasAttribute('data-cmc-cli')) { ctrPick(cc.getAttribute('data-cmc-cli')); CTR_WA = null; return vai(2); }
      if (cc.hasAttribute('data-cmc-modo')) { Dc.modo = cc.getAttribute('data-cmc-modo'); if (Dc.modo === 'pacote') { Dc.pacote = 'Personalizado'; if (!(+Dc.valor)) Dc.valor = ctrSomaEsp(Dc); } else Dc.valor = ctrSomaEsp(Dc); ST.pkDirty = true; var y0 = window.scrollY; render(); window.scrollTo(0, y0); return; }
      if (cc.hasAttribute('data-cmc-pg')) { Dc.pagto = cc.getAttribute('data-cmc-pg'); ST.pkDirty = true; var y1 = window.scrollY; render(); window.scrollTo(0, y1); return; }
      if (cc.hasAttribute('data-cmc-ver')) { cmcVer(); return; }
      if (cc.hasAttribute('data-cmc-cadastrar')) { ST.cm.cliEd = 'novo'; ST.cm.v = 'clientes'; render(); window.scrollTo(0, 0); return; }
      if (cc.hasAttribute('data-cmc-cfgsave')) { pkSave(true).then(function () { toast('Configurações do contrato salvas.'); ST.cm.cs = 'lista'; render(); }).catch(function (er) { toast(er.message, true); }); return; }
    }
    var sv = e.target.closest && e.target.closest('[data-cm-ctrsave],[data-cm-ctrpdf]');
    if (sv) {
      var Ds = ctrD();
      if (sv.hasAttribute('data-cm-ctrpdf')) { ctrBaixar(pkClone(Ds), sv); return; }
      var fal = cmCtrFalta(Ds); if (fal.length) { toast('Para salvar, falta: ' + fal[0] + '.', true); return; }
      if (Ds.modo !== 'pacote') Ds.valor = ctrSomaEsp(Ds);
      var old = sv.textContent; sv.disabled = true; sv.textContent = 'Salvando…';
      var hc = pkClone(Ds); hc.criado = Math.floor(Date.now() / 1000); delete hc.q;
      api({ action: 'contrato_hist', data: JSON.stringify(hc) }).then(function () {
        ST.ctrSnap = cmCtrKey(ctrD()); pkSave(true).catch(function () {}); ST.pkDirty = false;
        var av0 = cmAdv(Ds.advId); if (av0 && !(av0.espacos || []).length && ctrEspOk(Ds).length) api({ action: 'adv_espacos', advId: Ds.advId, espacos: JSON.stringify(ctrEspOk(Ds)) }).catch(function () {});
        toast('Contrato Nº ' + Ds.numero + ' salvo na ficha do cliente.'); render();
        var es = document.getElementById('cmCtrEst'); if (es) es.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }).catch(function (er) { sv.disabled = false; sv.textContent = old; toast(er.message, true); });
      return;
    }
    var cq0 = e.target.closest && e.target.closest('[data-cm-ctrnovo],[data-cm-ctrdl],[data-cm-ctrwa],[data-cm-ctrab]');
    if (cq0) {
      if (cq0.hasAttribute('data-cm-ctrnovo')) {
        var ida = cq0.getAttribute('data-cm-ctrnovo');
        if (ST.cm.v === 'contrato' && +ST.cm.cs && ctrD().advId && !cmCtrSalvo() && !window.confirm('O contrato atual ainda não foi salvo. Descartar o que foi preenchido e começar outro?')) return;
        ST.pk = 'contrato'; ctrNovo(ida); ST.ctrSnap = ''; ST.cm.v = 'contrato'; ST.cm.cs = ida ? 2 : 1; render(); window.scrollTo(0, 0); return;
      }
      var nu = cq0.getAttribute('data-cm-ctrdl') || cq0.getAttribute('data-cm-ctrwa') || cq0.getAttribute('data-cm-ctrab'), hx = (ST.content.contratos || []).filter(function (x) { return x.numero === nu; })[0]; if (!hx) return;
      if (cq0.hasAttribute('data-cm-ctrdl')) { ctrBaixar(pkClone(hx), cq0); return; }
      if (cq0.hasAttribute('data-cm-ctrwa')) { ctrWa(hx, cq0); return; }
      if (ST.cm.v === 'contrato' && +ST.cm.cs && ctrD().advId && !cmCtrSalvo() && !window.confirm('O contrato atual ainda não foi salvo. Descartar e abrir o contrato Nº ' + nu + '?')) return;
      ST.pk = 'contrato'; pkDraft().contrato = pkClone(hx); delete pkDraft().contrato.criado; ST.ctrSnap = cmCtrKey(ctrD()); CTR_WA = null; ST.cm.v = 'contrato'; ST.cm.cs = 5; render(); window.scrollTo(0, 0); toast('Contrato Nº ' + nu + ' aberto.'); return;
    }
    var tq = e.target.closest && e.target.closest('[data-cm-trocar]');
    if (tq) { var dq = cmLer(); if (dq) { if (dq.advId === '__novo') dq.advId = ''; dq.trocar = true; } render(); return; }
    var pk = e.target.closest && e.target.closest('[data-cm-pick],[data-cm-dur],[data-cm-ed],[data-cm-cliabre],[data-cm-clifecha]');
    if (pk) {
      if (pk.hasAttribute('data-cm-cliabre') || pk.hasAttribute('data-cm-clifecha')) { ST.cm.novoCli = pk.hasAttribute('data-cm-cliabre'); ST.cm.cliEd = null; render(); window.scrollTo(0, 0); return; }
      var dk = cmLer(); if (!dk) return;
      if (pk.hasAttribute('data-cm-dur')) { dk.dur = pk.getAttribute('data-cm-dur'); render(); return; }
      if (pk.hasAttribute('data-cm-ed')) { dk.mtEd = pk.getAttribute('data-cm-ed'); render(); return; }
      dk.advId = pk.getAttribute('data-cm-pick'); dk.trocar = false; cmAdvPadrao(dk); render(); return;
    }
    var b = e.target.closest && e.target.closest('[data-cm-v],[data-cm-cli],[data-cm-nova],[data-cm-edit],[data-cm-op],[data-cm-todos],[data-cm-nenhum],[data-cm-cancel],[data-cm-advsave]'); if (!b) return;
    if (b.hasAttribute('data-cm-v')) { var nv = b.getAttribute('data-cm-v'); if (nv === 'novo') ST.cm.d = null; if (nv === 'contrato' && (ST.cm.v !== 'contrato' || ST.cm.cs === 'cfg')) { if (!(+ST.cm.cs && ctrD().advId && !cmCtrSalvo())) ST.cm.cs = 'lista'; } ST.cm.v = nv; render(); window.scrollTo(0, 0); return; }
    if (b.hasAttribute('data-cm-cli')) { ST.cm.adv = b.getAttribute('data-cm-cli'); ST.cm.v = 'cliente'; render(); window.scrollTo(0, 0); if (b.hasAttribute('data-cm-rel')) setTimeout(function () { var rl = document.getElementById('cmRel'); if (rl) rl.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 200); return; }
    if (b.hasAttribute('data-cm-nova')) { ST.cm.d = null; ST.cm.v = 'novo'; render(); var d0 = ST.cm.d; d0.advId = b.getAttribute('data-cm-nova'); d0.trocar = false; cmAdvPadrao(d0); render(); window.scrollTo(0, 0); return; }
    if (b.hasAttribute('data-cm-cancel')) { ST.cm.d = null; ST.cm.v = 'inicio'; render(); return; }
    if (b.hasAttribute('data-cm-todos') || b.hasAttribute('data-cm-nenhum')) { var on = b.hasAttribute('data-cm-todos'); document.querySelectorAll('#cmForm [data-cm-esp]').forEach(function (x) { x.checked = on; }); var dd = cmLer(); if ((dd.spaces.indexOf('materia') > -1) !== !!document.querySelector('.cm-mat')) render(); else cmAtualiza(); return; }
    if (b.hasAttribute('data-cm-edit')) {
      var cp = cmCamps().filter(function (x) { return x.id === b.getAttribute('data-cm-edit'); })[0]; if (!cp) return;
      ST.cm.d = { id: cp.id, advId: cp.advId, ctrNum: cp.ctrNum || '', spaces: (cp.spaces || []).slice(), title: cp.title || '', caption: cp.caption || '', ini: cp.ini, dur: cp.dur || '1m', useLink: !!cp.useLink, link: cp.link || '', linkText: cp.linkText || '', useWa: !!cp.useWa, wa: cp.wa ? String(cp.wa).replace(/^55/, '') : '', waText: cp.waText || '', mtTitle: cp.mtTitle || '', mtDesc: cp.mtDesc || '', mtBody: cp.mtBody || '', mtEd: cp.mtEd || 'cidade', file: cp.file, fileKind: cp.fileKind, ori: cp.ori || '' };
      ST.cm.v = 'novo'; render(); window.scrollTo(0, 0); return;
    }
    if (b.hasAttribute('data-cm-advsave')) {
      var le = [].slice.call(document.querySelectorAll('[data-cm-advesp]:checked')).map(function (x) { return x.getAttribute('data-cm-advesp'); });
      var aid = b.getAttribute('data-cm-advsave'), noAr = cmCamps().filter(function (x) { return x.advId === aid && ['ok', 'soon', 'agen', 'pause', 'pend'].indexOf(cmSt(x)[0]) > -1; }).length;
      var apl = noAr && le.length ? window.confirm('Este cliente tem ' + noAr + (noAr > 1 ? ' publicações' : ' publicação') + ' no ar ou agendada' + (noAr > 1 ? 's' : '') + '. Aplicar também os novos espaços nelas?\n\nOK = sim, muda agora no site.\nCancelar = só muda o contrato (vale para as próximas).') : false;
      api({ action: 'adv_espacos', advId: aid, espacos: JSON.stringify(le), aplicar: apl ? '1' : '' }).then(function (j) { toast(j.msg); render(); }).catch(function (er) { toast(er.message, true); }); return;
    }
    if (b.hasAttribute('data-cm-op')) {
      var op = b.getAttribute('data-cm-op'), idc = b.getAttribute('data-id'), extra = {};
      if ((op === 'tirar' || op === 'recusar' || op === 'excluir') && !armed(b)) return;
      if (op === 'recusar') { var mo = window.prompt('Motivo da recusa (opcional):', ''); if (mo === null) return; extra.motivo = mo; }
      if (op === 'renovar') extra.mais = b.getAttribute('data-mais') || '1m';
      api(Object.assign({ action: 'camp_acao', id: idc, op: op }, extra)).then(function (j) { toast(j.msg); render(); }).catch(function (er) { toast(er.message, true); });
    }
  });
  function renderPacotes() {
    var D = pkDraft(), w = ST.pk, h = ''; if (D.pacotes && D.pacotes.sp && D.pacotes.sp.on) spLogo();
    h += '<div class="work-head"><h1>Pacotes</h1></div><p class="work-lead">Monte e baixe as propostas comerciais da Televisão Studio. Todos os valores e textos são editáveis, e a prévia da proposta muda na hora. Toque em “Salvar alterações” para guardar.</p>' +
      '<div class="pk-sw"><button data-pk-w="pacotes" aria-pressed="' + (w === 'pacotes') + '"><b>Espaço Publicitário</b><small>Start, Destaque e Premium + programas, podcast e serviços avulsos</small></button>' +
      '<button data-pk-w="podcast" aria-pressed="' + (w === 'podcast') + '"><b>CRIATIVO STUDIO</b><small>Gravação de 1h, 2h ou 4h + cortes para redes sociais</small></button>' +
      '<button data-pk-w="contrato" aria-pressed="' + (w === 'contrato') + '"><b>Contrato</b><small>Contrato de veiculação com os dados do anunciante</small></button>' +
      '<button data-pk-w="studio" aria-pressed="' + (w === 'studio') + '"><b>Landing page do Studio</b><small>Textos, serviços, pacotes e valores da página /studio</small></button><button data-pk-w="galeria" aria-pressed="' + (w === 'galeria') + '"><b>GALERIA DE FOTOS</b><small>Fotos que passam em carrossel na landing page</small></button><button data-pk-w="tabela" aria-pressed="' + (w === 'tabela') + '"><b>Tabela sugerida</b><small>Preços de referência do mercado de Goiânia para o Studio</small></button><button data-pk-w="carrossel" aria-pressed="' + (w === 'carrossel') + '"><b>CARROSSEL</b><small>Vídeos e espaços à venda em movimento na landing page</small></button><button data-pk-w="participacao" aria-pressed="' + (w === 'participacao') + '"><b>PARTICIPAÇÃO</b><small>Formatos para a marca do cliente entrar na programação</small></button><button data-tab="lpstories"><b>STORIES</b><small>Grave stories para a landing page (e para o portal, se quiser)</small></button></div>';
    if (w === 'studio') return h + '<div class="pk-box car-cfg" style="max-width:760px"><h3>GALERIA DE FOTOS</h3><p class="pk-sub">As fotos do carrossel GALERIA DE FOTOS (logo depois do topo da página) ficam na aba própria.</p><button type="button" class="btn btn-primary" data-pk-w="galeria">Abrir GALERIA DE FOTOS</button></div>' + lpPanel();
    if (w === 'carrossel') return h + carPanel();
    if (w === 'galeria') return h + galPanel();
    if (w === 'participacao') return h + partPanel();
    if (w === 'tabela') return h + tabelaPanel();
    var f = '';
    if (w === 'contrato') f = ctrPanel(); else {
    f += '<div class="pk-box"><h3>Cliente e validade</h3><div class="pk-row">' + pkIn('client', 'Nome do cliente', { ph: 'Ex.: nome da empresa' }) + pkIn('validity', 'Validade (dias)', { num: 1, step: 1, cls: 'sm' }) + '</div></div>';
    if (w === 'pacotes') {
      f += '<div class="pk-box"><h3>Quem somos</h3>' + pkIn('intro', 'Texto de apresentação', { ta: 1, rows: 4 }) +
        '<p class="pk-warn">Os números abaixo são de exemplo e começam desligados. Troque pelos números reais do canal e ligue a chave dos que devem aparecer para o cliente.</p><div class="pk-grid2">' +
        [0, 1, 2, 3].map(function (i) { var on = (D.pacotes.stats[i] || [])[2] === true; return '<div class="pk-row pk-tr' + (on ? '' : ' off') + '">' + pkTog('stats.' + i + '.2', on) + pkIn('stats.' + i + '.0', 'Número', { cls: 'sm' }) + pkIn('stats.' + i + '.1', 'Descrição') + '</div>'; }).join('') + '</div></div>' +
        '<div class="pk-box"><h3>Onde sua marca aparece</h3><p class="pk-sub">Os 4 espaços publicitários do portal. Ligue só os que fazem parte do que você está oferecendo a este cliente.</p><div class="pk-pl">' +
        D.pacotes.places.map(function (p, i) { return '<label class="pk-plc' + (p[1] ? '' : ' off') + '">' + pkTog('places.' + i + '.1', p[1], true) + '<span>' + esc(p[0]) + '</span></label>'; }).join('') + '</div></div>' +
        '<div class="pk-box"><h3>Por que anunciar com a Televisão Studio</h3><p class="pk-sub">Diferenciais que aparecem logo abaixo, preenchendo a página. Se não couber, a proposta ganha uma página só para eles.</p><div class="pk-grid2">' +
        D.pacotes.difs.map(function (x, i) { var on = x[2] === true; return '<div class="pk-row pk-tr' + (on ? '' : ' off') + '">' + pkTog('difs.' + i + '.2', on) + pkIn('difs.' + i + '.0', 'Título', { cls: 'md' }) + pkIn('difs.' + i + '.1', 'Texto curto') + '</div>'; }).join('') + '</div></div>' +
        '<div class="pk-box"><h3>Foto do estúdio <small>(opcional)</small></h3><div class="pk-photo">' +
        (D.pacotes.photo ? '<img src="' + D.pacotes.photo + '" alt="Foto do estúdio">' : '<div class="pk-ph0">Nenhuma foto enviada</div>') +
        '<div class="pk-pha">' + (D.pacotes.photo ? pkTog('photoOn', !!D.pacotes.photoOn) : '') + '<label class="btn btn-ghost">' + (D.pacotes.photo ? 'Trocar foto' : 'Enviar foto do estúdio') + '<input type="file" hidden accept="image/jpeg,image/png,image/webp" data-pk-photo></label>' + (D.pacotes.photo ? '<button type="button" class="btn btn-ghost" data-pk-phdel>Remover foto</button>' : '') + '</div></div><small class="pk-sub">Use uma foto horizontal, bem iluminada. Ela aparece grande na página “Quem somos”.</small></div>';
      f += '<div class="pk-box"><h3>Pacotes</h3><div class="pk-packs">' + D.pacotes.packs.map(function (p, i) {
        return '<div class="pk-pack' + (p.hl ? ' hl' : '') + '"><div class="pk-row">' + pkIn('packs.' + i + '.name', 'Nome') + pkIn('packs.' + i + '.price', 'Valor', { money: 1 }) + pkIn('packs.' + i + '.per', 'Período', { cls: 'sm' }) + '</div>' +
          pkIn('packs.' + i + '.items', 'O que inclui (um item por linha)', { ta: 1, rows: 4 }) +
          '<label class="pk-hl"><input type="radio" name="pk-hl" data-pk-hl="' + i + '"' + (p.hl ? ' checked' : '') + '> Destacar como “Mais vendido”</label></div>';
      }).join('') + '</div></div>';
      var sp = spPk(D.pacotes), sk = spCalc(sp);
      f += '<div class="pk-box pk-sp"><h3><img src="img/studioplus-logo.webp" alt="" width="54" height="44" style="vertical-align:middle;margin-right:8px">STUDIO + <small>(espaço na TV ao vivo do portal)</small></h3>' +
        '<p class="pk-sub">Tabela de preços. Vale para todas as propostas. O cliente que participou do programa paga para a entrevista passar no portal, ou ganha como bônus.</p><div class="pk-spg">' +
        sp.prices.map(function (v, i) { return pkIn('sp.prices.' + i, (i + 1) + (i ? ' meses' : ' mês'), { money: 1, cls: 'sm' }); }).join('') + '</div>' +
        '<div class="pk-spon"><label class="pk-sw2">' + '<input type="checkbox" role="switch" data-pk-sp="on"' + (sp.on ? ' checked' : '') + '><i></i><em>' + (sp.on ? 'Nesta proposta' : 'Fora desta proposta') + '</em></label><b>Incluir o STUDIO + nesta proposta</b></div>' +
        (sp.on ? '<div class="pk-row"><label class="pk-f sm"><span>Meses contratados</span><select data-pk-sp="meses">' + sp.prices.map(function (v, i) { return '<option value="' + (i + 1) + '"' + (sk.m === i + 1 ? ' selected' : '') + '>' + (i + 1) + (i ? ' meses' : ' mês') + ' · ' + brl(v) + '</option>'; }).join('') + '</select></label></div>' +
          '<div class="pk-seg pk-spb"><span>Bônus</span><label><input type="radio" name="pk-spb" data-pk-sp="bonus" value=""' + (!sp.bonus ? ' checked' : '') + '> Sem bônus</label><label><input type="radio" name="pk-spb" data-pk-sp="bonus" value="total"' + (sp.bonus === 'total' ? ' checked' : '') + '> Cortesia total (sai de graça)</label><label><input type="radio" name="pk-spb" data-pk-sp="bonus" value="extra"' + (sp.bonus === 'extra' ? ' checked' : '') + '> Meses extras grátis</label></div>' +
          (sp.bonus === 'extra' ? '<div class="pk-row"><label class="pk-f sm"><span>Meses de bônus</span><select data-pk-sp="bonusMeses">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (n) { return '<option value="' + n + '"' + (sk.bm === n ? ' selected' : '') + '>+' + n + (n === 1 ? ' mês' : ' meses') + '</option>'; }).join('') + '</select></label></div>' : '') +
          '<div class="pk-tot"><span>' + (sk.bonusTotal ? sk.m + (sk.m === 1 ? ' mês' : ' meses') + ' · <s>' + brl(sk.val) + '</s> <b>Bônus: R$ 0</b>' : sk.bm ? sk.m + ' + ' + sk.bm + ' de bônus = <b>' + sk.total + ' meses na TV</b>' : sk.m + (sk.m === 1 ? ' mês' : ' meses') + ' na TV') + '</span><span>Valor do STUDIO +: <b>' + brl(sk.pagar) + '</b></span></div>' +
          pkIn('sp.txt', 'Texto do STUDIO + na proposta', { ta: 1, rows: 3 }) + pkIn('sp.itens', 'O que inclui (um item por linha)', { ta: 1, rows: 4 })
          : '<p class="pk-sub" style="margin:8px 0 0">Desligado: o STUDIO + não aparece no PDF desta proposta.</p>') + '</div>';
      f += '<div class="pk-box"><h3>Serviços avulsos</h3><div class="pk-ex">' + D.pacotes.extras.map(function (r, i) {
        return '<div class="pk-exr">' + pkIn('extras.' + i + '.0', i ? '' : 'Serviço') + pkIn('extras.' + i + '.1', i ? '' : 'Valor', { money: 1, cls: 'md' }) + pkIn('extras.' + i + '.2', i ? '' : 'Observação', { cls: 'md', ph: 'opcional' }) + '<button type="button" class="icon-btn danger" data-pk-exdel="' + i + '" aria-label="Remover serviço">' + ico('trash') + '</button></div>';
      }).join('') + '</div><button type="button" class="btn btn-ghost" data-pk-exadd>+ Adicionar serviço</button>' + pkIn('obs', 'Observação no fim da proposta', { ta: 1, rows: 2 }) + '</div>';
    } else {
      var k = pcCalc(D.podcast);
      f += PC_CSS + pcProdBox(D) + pcPlanBox(D);
      f += '<div class="pk-box"><h3>Tempo de gravação</h3><p class="pk-sub">Vale para todos os produtos ligados. Os valores de cada produto ficam na caixa “Produtos do Studio”.</p>' +
        '<div class="pk-seg"><span>Opção da proposta</span><label><input type="radio" name="pk-hours" data-pk-hours="1"' + (Number(D.podcast.hours) === 1 ? ' checked' : '') + '> 1 hora</label><label><input type="radio" name="pk-hours" data-pk-hours="2"' + (pcH(D.podcast.hours) === 2 ? ' checked' : '') + '> 2 horas</label><label><input type="radio" name="pk-hours" data-pk-hours="4"' + (Number(D.podcast.hours) === 4 ? ' checked' : '') + '> 4 horas</label></div></div>';
      f += '<div class="pk-box"><h3>Cortes para redes sociais</h3><div class="pk-row">' + pkIn('cut', 'Valor de cada corte', { money: 1, step: 5 }) +
        '<label class="pk-f sm" for="pk-cuts"><span>Nº de cortes</span><input id="pk-cuts" data-pk-k="cuts" data-num type="number" min="4" max="20" step="1" value="' + k.n + '"></label></div>' +
        '<input type="range" min="4" max="20" step="1" value="' + k.n + '" data-pk-range aria-label="Número de cortes" class="pk-range"><div class="pk-rl"><span>4</span><span>20</span></div>' +
        '<div class="pk-tot"><span>' + k.n + ' cortes × ' + brl(D.podcast.cut) + ' = <b>' + brl(k.ct) + '</b></span><span>Total da proposta: <b>' + brl(k.tot) + '</b></span></div>' +
        '<details class="pk-est"><summary>Estimativa: de 4 a 20 cortes</summary><table><tr><th>Cortes</th><th>Cortes</th><th>Total 2h</th><th>Total 4h</th></tr>' +
        [4, 6, 8, 10, 12, 16, 20].map(function (n) { var ct = n * (Number(D.podcast.cut) || 0); var on0 = pcOn(D.podcast), s2 = on0.reduce(function (s, x) { return s + pcPv(D.podcast, x, 2); }, 0), s4 = on0.reduce(function (s, x) { return s + pcPv(D.podcast, x, 4); }, 0); return '<tr><td>' + n + '</td><td>' + brl(ct) + '</td><td>' + brl(ct + s2) + '</td><td>' + brl(ct + s4) + '</td></tr>'; }).join('') + '</table></details></div>';
      f += '<div class="pk-box"><h3>Textos</h3>' + pkIn('obs', 'Observação sobre os cortes', { ta: 1, rows: 2 }) + '</div>';
    }
    f += '<div class="pk-box"><h3>Contato comercial <small>(vale para as duas propostas)</small></h3><div class="pk-row">' + pkIn('contact.name', 'Nome') + '</div><div class="pk-row">' + pkIn('contact.phone', 'Telefone / WhatsApp') + pkIn('contact.email', 'E-mail') + '</div></div>';
    }
    var pv = pkPages(w).map(function (svg, i) { return '<img src="' + svgUrl(svg) + '" alt="Página ' + (i + 1) + ' da proposta">'; }).join('');
    h += '<div class="pk-acts"><button class="btn btn-primary" data-pk-dl>' + (w === 'contrato' ? 'Baixar contrato (PDF)' : 'Baixar proposta (PDF)') + '</button>' + (w === 'contrato' ? '<button class="btn btn-wa" data-ctr-wa>Enviar pelo WhatsApp</button>' : '') + '<button class="btn btn-ghost" data-pk-view>' + (w === 'contrato' ? 'Ver contrato' : 'Ver proposta') + '</button><button class="btn btn-ghost" data-pk-save>Salvar alterações</button><span class="pk-dirty"' + (ST.pkDirty ? '' : ' hidden') + '>Alterações não salvas</span></div>' +
      '<div class="pk-wrap"><form class="pk-form" onsubmit="return false">' + f + '</form><div class="pk-prev" id="pk-prev">' + pv + '</div></div>';
    return h;
  }
  var pkT = 0;
  function pkPreview() {
    if (ST.pk === 'tabela') return;
    if (ST.pk === 'studio') { ST.pkDirty = true; var d0 = document.querySelector('.pk-dirty'); if (d0) d0.hidden = false; return; }
    clearTimeout(pkT); pkT = setTimeout(function () {
      var el = document.getElementById('pk-prev'); if (!el) return;
      el.innerHTML = pkPages(ST.pk).map(function (svg, i) { return '<img src="' + svgUrl(svg) + '" alt="Página ' + (i + 1) + ' da proposta">'; }).join('');
      var D = pkDraft().podcast, k = pcCalc(D), tt = document.querySelector('.pk-tot');
      if (ST.pk === 'podcast') Array.prototype.forEach.call(document.querySelectorAll('[data-pl-v]'), function (el) { var pl = pcPlanos(D)[+el.getAttribute('data-pl-v')]; if (pl) el.innerHTML = pcPlanTxt(D, pl); });
      if (tt && ST.pk === 'podcast') tt.innerHTML = '<span>' + k.n + ' cortes × ' + brl(D.cut) + ' = <b>' + brl(k.ct) + '</b></span><span>Total da proposta: <b>' + brl(k.tot) + '</b></span>';
    }, 250);
    ST.pkDirty = true; var dt = document.querySelector('.pk-dirty'); if (dt) dt.hidden = false;
  }
  function pkSave(quiet) {
    var D = pkDraft();
    var jobs = [api({ action: 'prop_save', which: 'pacotes', data: JSON.stringify(D.pacotes) }), api({ action: 'prop_save', which: 'podcast', data: JSON.stringify(D.podcast) })];
    if (D.studio) jobs.push(api({ action: 'prop_save', which: 'studio', data: JSON.stringify(D.studio) }));
    if (D.contrato) { var cc = pkClone(D.contrato); cc.q = ''; jobs.push(api({ action: 'prop_save', which: 'contrato', data: JSON.stringify(cc) })); }
    return Promise.all(jobs)
      .then(function () { ST.pkDirty = false; var dt = document.querySelector('.pk-dirty'); if (dt) dt.hidden = true; if (!quiet) toast('Propostas salvas.'); });
  }
  function svgJpeg(svg) {
    return new Promise(function (res, rej) {
      var img = new Image();
      img.onload = function () {
        try {
          var cv = document.createElement('canvas'); cv.width = PW; cv.height = PH; var x = cv.getContext('2d'); x.fillStyle = '#050506'; x.fillRect(0, 0, PW, PH); x.drawImage(img, 0, 0, PW, PH);
          cv.toBlob(function (b) { if (!b) return rej(new Error('jpg')); b.arrayBuffer().then(function (ab) { res(new Uint8Array(ab)); }, rej); }, 'image/jpeg', 0.9);
        } catch (e) { rej(e); }
      };
      img.onerror = function () { rej(new Error('img')); };
      img.src = svgUrl(svg);
    });
  }
  function pdfFromJpegs(list) {
    var enc = new TextEncoder(), parts = [], off = 0, xref = [], n = list.length;
    var add = function (x) { var b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); off += b.length; };
    var obj = function (num, fn) { xref[num] = off; add(num + ' 0 obj\n'); fn(); add('\nendobj\n'); };
    add('%PDF-1.4\n%âãÏÓ\n');
    obj(1, function () { add('<< /Type /Catalog /Pages 2 0 R >>'); });
    obj(2, function () { add('<< /Type /Pages /Kids [' + list.map(function (_, i) { return (3 + i * 3) + ' 0 R'; }).join(' ') + '] /Count ' + n + ' >>'); });
    list.forEach(function (bytes, i) {
      var pn = 3 + i * 3, cs = 'q 595.28 0 0 841.89 0 0 cm /Im' + i + ' Do Q';
      obj(pn, function () { add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im' + i + ' ' + (pn + 2) + ' 0 R >> >> /Contents ' + (pn + 1) + ' 0 R >>'); });
      obj(pn + 1, function () { add('<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream'); });
      obj(pn + 2, function () { add('<< /Type /XObject /Subtype /Image /Width ' + PW + ' /Hei' + 'ght ' + PH + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + bytes.length + ' >>\nstream\n'); add(bytes); add('\nendstream'); });
    });
    var xo = off, total = 3 + n * 3, pad = function (v) { return ('0000000000' + v).slice(-10); };
    add('xref\n0 ' + total + '\n0000000000 65535 f \n'); for (var k = 1; k < total; k++) add(pad(xref[k]) + ' 00000 n \n');
    add('trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xo + '\n%%EOF\n');
    return new Blob(parts, { type: 'application/pdf' });
  }
  function pkDownload(btn) {
    atvDl((ST.pk === 'contrato' ? 'contrato' : 'proposta comercial') + ' em PDF');
    var w = ST.pk, D = w === 'contrato' ? ctrD() : pkDraft()[w], name = w === 'contrato' ? 'contrato-' + (D.tipo === 'podcast' ? 'podcast-' : 'veiculacao-') + 'televisao-studio-' + slugify(D.numero + '-' + (D.cli.nome || 'cliente')) + '.pdf' : 'proposta-televisao-studio-' + (w === 'podcast' ? 'podcast-' : 'pacotes-') + slugify(D.client || 'cliente') + '.pdf';
    if (w === 'contrato') { var hc = pkClone(D); hc.criado = Math.floor(Date.now() / 1000); delete hc.q; api({ action: 'contrato_hist', data: JSON.stringify(hc) }).catch(function () {}); }
    var old = btn.textContent; btn.disabled = true; btn.textContent = 'Gerando PDF…';
    var done = function () { btn.disabled = false; btn.textContent = old; };
    var pages = pkPages(w), out = [];
    pages.reduce(function (p, svg) { return p.then(function () { return svgJpeg(svg).then(function (b) { out.push(b); }); }); }, Promise.resolve())
      .then(function () {
        var blob = pdfFromJpegs(out);
        pkSave(true).catch(function () {});
        return getDownloads().then(function (dl) {
          if (dl) return dl.save({ filename: name, data: blob }).then(function () { toast('Proposta baixada: ' + name); }).catch(function (er) { if (er && (er.code === 'declined' || er.code === 'rate_limited')) return; pkFallback(blob, name); });
          pkFallback(blob, name);
        });
      }).catch(function () { toast('Não consegui gerar o PDF neste aparelho. Tente pelo computador.', true); }).then(done, done);
  }
  function pkFallback(blob, name) {
    var u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    toast('Proposta gerada: ' + name);
  }
  function pkView() {
    var pv = pkPages(ST.pk).map(function (svg, i) { return '<img src="' + svgUrl(svg) + '" alt="Página ' + (i + 1) + '">'; }).join('');
    sheet.innerHTML = '<div class="sheet-box wide pk-sheet"><div class="sheet-head"><h2>' + (ST.pk === 'contrato' ? (ctrD().tipo === 'podcast' ? 'Contrato de gravação de podcast' : 'Contrato de veiculação') : ST.pk === 'podcast' ? 'Proposta · Criativo Studio' : 'Proposta · Espaço Publicitário') + '</h2><button class="icon-btn" data-sheetclose aria-label="Fechar">' + ico('close') + '</button></div><div class="pk-full">' + pv + '</div>' +
      '<div class="rv-acts"><button class="btn btn-primary" data-pk-dl>Baixar proposta (PDF)</button></div></div>';
    sheet.hidden = false; document.body.style.overflow = 'hidden';
  }
  function pkWork(e) {
    var t;
    if ((t = e.target.closest('[data-pk-w]'))) { ST.pk = t.getAttribute('data-pk-w'); render(); return; }
    if ((t = e.target.closest('[data-pk-dl]'))) { pkDownload(t); return; }
    if (e.target.closest('[data-pk-view]')) { pkView(); return; }
    if (e.target.closest('[data-pc-goprod]')) { var bx = document.getElementById('pc-prod'); if (bx) bx.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (e.target.closest('[data-pk-save]')) { pkSave().catch(function (er) { toast(er.message, true); }); return; }
    if (e.target.closest('[data-pk-phdel]')) { var D0 = pkDraft().pacotes; D0.photo = ''; D0.photoOn = false; ST.pkDirty = true; render(); return; }
    if ((t = e.target.closest('[data-lp-add]'))) { var L0 = pkDraft().studio, g = t.getAttribute('data-lp-add'); L0[g] = L0[g] || []; L0[g].push(g === 'services' ? { ic: 'film', name: 'Novo serviço', desc: '', items: '', price: 'Sob consulta' } : g === 'prod' ? { name: 'Novo pacote', for: '', items: '', price: 0, per: '/mês', hl: false } : { q: 'Nova pergunta', a: '' }); ST.pkDirty = true; render(); return; }
    if ((t = e.target.closest('[data-lp-del]'))) { if (!confirm('Remover este item da landing page?')) return; var pr = t.getAttribute('data-lp-del').split('.'); pkDraft().studio[pr[0]].splice(+pr[1], 1); ST.pkDirty = true; render(); return; }
    if ((t = e.target.closest('[data-lp-up]'))) { var pu = t.getAttribute('data-lp-up').split('.'), arr = pkDraft().studio[pu[0]], iu = +pu[1]; if (iu > 0) { var tmp = arr[iu - 1]; arr[iu - 1] = arr[iu]; arr[iu] = tmp; ST.pkDirty = true; render(); } return; }
    if (e.target.closest('[data-pl-add]')) { var dP = pkDraft().podcast; pcPlanos(dP).push(Object.assign(pkClone(PL_DEF), { name: 'Novo plano' })); ST.pkDirty = true; var yA = window.scrollY; render(); window.scrollTo(0, yA); return; }
    if ((t = e.target.closest('[data-pl-del]'))) { if (!confirm('Remover este plano mensal?')) return; pcPlanos(pkDraft().podcast).splice(+t.getAttribute('data-pl-del'), 1); ST.pkDirty = true; var yD = window.scrollY; render(); window.scrollTo(0, yD); return; }
    if (e.target.closest('[data-pk-exadd]')) { pkDraft().pacotes.extras.push(['Novo serviço', 0, '']); ST.pkDirty = true; render(); return; }
    if ((t = e.target.closest('[data-pk-exdel]'))) { pkDraft().pacotes.extras.splice(+t.getAttribute('data-pk-exdel'), 1); ST.pkDirty = true; render(); return; }
  }
  work.addEventListener('click', pkWork);
  sheet.addEventListener('click', function (e) { var t = e.target.closest('.pk-sheet [data-pk-dl]'); if (t) { e.stopPropagation(); pkDownload(t); } }, true);
  work.addEventListener('input', function (e) {
    var t = e.target, D = pkDraft()[ST.pk]; if (!D) return;
    if (t.hasAttribute('data-pk-k')) {
      var k = t.getAttribute('data-pk-k'), v = t.hasAttribute('data-num') ? (t.value === '' ? 0 : Number(t.value)) : t.value;
      if (k.indexOf('contact.') === 0) { pkDraft().pacotes.contact[k.slice(8)] = v; pkDraft().podcast.contact = pkDraft().pacotes.contact; }
      else pkSet(D, k, v);
      if (k === 'cuts') { var r = document.querySelector('[data-pk-range]'); if (r) r.value = Math.max(4, Math.min(20, v || 4)); }
      pkPreview();
    } else if (t.hasAttribute('data-pk-range')) {
      D.cuts = Number(t.value); var ci = document.getElementById('pk-cuts'); if (ci) ci.value = t.value; pkPreview();
    }
  });
  work.addEventListener('change', function (e) {
    var t = e.target;
    if (t.hasAttribute && t.hasAttribute('data-pk-sp')) {
      var spx = spPk(pkDraft().pacotes), kk = t.getAttribute('data-pk-sp');
      spx[kk] = kk === 'on' ? t.checked : kk === 'bonus' ? t.value : Number(t.value);
      if (kk === 'on' && t.checked) spLogo();
      ST.pkDirty = true; var y = window.scrollY; render(); window.scrollTo(0, y); return;
    }
    if (t.hasAttribute('data-lp-hl')) { pkDraft().studio.prod.forEach(function (p, i) { p.hl = String(i) === t.getAttribute('data-lp-hl'); }); pkPreview(); return; }
    if (t.hasAttribute('data-pk-hl')) { pkDraft().pacotes.packs.forEach(function (p, i) { p.hl = String(i) === t.getAttribute('data-pk-hl'); }); pkPreview(); document.querySelectorAll('.pk-pack').forEach(function (el, i) { el.classList.toggle('hl', String(i) === t.getAttribute('data-pk-hl')); }); }
    if (t.hasAttribute('data-pk-tog')) {
      pkSet(ST.pk === 'contrato' ? ctrD() : ST.pk === 'studio' ? pkDraft().studio : pkDraft().pacotes, t.getAttribute('data-pk-tog'), t.checked);
      if (ST.pk === 'contrato' && t.getAttribute('data-pk-tog') === 'estudio') { render(); return; }
      var row = t.closest('.pk-tr, .pk-plc'); if (row) row.classList.toggle('off', !t.checked);
      var em = t.parentNode.querySelector('em'); if (em) em.textContent = t.checked ? 'Aparece' : 'Oculto';
      pkPreview();
    }
    if (t.hasAttribute('data-pk-photo')) {
      var f = t.files && t.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        var im = new Image();
        im.onload = function () {
          var W = Math.min(1600, im.width), H = Math.round(im.height * W / im.width), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
          cv.getContext('2d').drawImage(im, 0, 0, W, H);
          var D = pkDraft().pacotes; D.photo = cv.toDataURL('image/jpeg', 0.78); D.photoOn = true; ST.pkDirty = true; render(); toast('Foto do estúdio adicionada à proposta.');
        };
        im.onerror = function () { toast('Não consegui abrir essa imagem.', true); };
        im.src = rd.result;
      };
      rd.readAsDataURL(f);
    }
    if (t.hasAttribute('data-pl-tog')) { var pq = t.getAttribute('data-pl-tog').split('.'), plx = pcPlanos(pkDraft().podcast)[+pq[0]]; plx[pq[1]] = t.checked; var emx = t.parentNode.querySelector('em'); if (emx) emx.textContent = pq[1] === 'prop' ? (t.checked ? 'Na proposta' : 'Fora da proposta') : (t.checked ? 'Na landing page' : 'Fora da landing page'); ST.pkDirty = true; pkPreview(); return; }
    if (t.hasAttribute('data-pc-on')) { var pp = pcProds(pkDraft().podcast); pp[+t.getAttribute('data-pc-on')].on = t.checked; if (!pp.some(function (x) { return x.on; })) { pp[+t.getAttribute('data-pc-on')].on = true; toast('Deixe pelo menos um produto na proposta.', true); } ST.pkDirty = true; var y0 = window.scrollY; render(); window.scrollTo(0, y0); return; }
    if (t.hasAttribute('data-pk-hours')) { pkDraft().podcast.hours = Number(t.getAttribute('data-pk-hours')); pkPreview(); }
    if (/^planos\.\d+\.svc$/.test(t.getAttribute('data-pk-k') || '')) { var y1 = window.scrollY; render(); window.scrollTo(0, y1); } // mostra/tira o aviso de Videoaulas desligado
    if (t.getAttribute('data-pk-k') === 'cuts') { var D = pkDraft().podcast; D.cuts = Math.max(4, Math.min(20, parseInt(D.cuts, 10) || 4)); t.value = D.cuts; pkPreview(); }
  });

  /* ---------- Produção: 5 roteiristas + 5 produtores ---------- */
  IC.clap = '<path d="M3 10h18v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="m3 10 2-5 15-2 1 4z"/><path d="m8 4.6 2 4.4M13 4 15 8.4"/>';
  var PR_AG = [
    ['Helena Duarte', 'Roteirista-chefe', 'Estrutura do programa, blocos e ritmo', 'r'],
    ['Otávio Rangel', 'Pesquisador de Conteúdo', 'Histórias e curiosidades documentadas', 'r'],
    ['Lúcia Ferraz', 'Roteirista de Mitos e Verdades', 'Confronta crenças populares com fontes', 'r'],
    ['Rogério Almeida', 'Roteirista de Entrevistas', 'Perguntas e condução do convidado', 'r'],
    ['Beatriz Monteiro', 'Revisora de Conteúdo', 'Checa fatos, fontes e regras do tema', 'r'],
    ['Sérgio Tavares', 'Diretor de Produção', 'Plano de gravação e cronograma', 'p'],
    ['Marta Siqueira', 'Produtora de Convidados', 'Perfil de convidados e autorizações', 'p'],
    ['Paulo Henrique Lins', 'Diretor de Fotografia e Cenário', 'Câmeras, luz e cenário', 'p'],
    ['Cláudia Rezende', 'Produtora de Pós e Cortes', 'Edição, vinhetas e cortes', 'p'],
    ['Renato Bastos', 'Produtor de Distribuição', 'Títulos, redes sociais e publicação', 'p']
  ];
  var PR_TEMAS = ['Medicina', 'Saúde', 'Moda', 'Educação', 'Advocacia', 'Pesquisa', 'Gastronomia', 'Beleza', 'Agro', 'Negócios'];
  var PR_FMT = [['programa', 'Programa de TV'], ['podcast', 'Podcast'], ['institucional', 'Vídeo institucional'], ['cortes', 'Série de cortes']];
  var PR_EX = [
    { id: 'ex1', ex: true, created: 0, tema: 'Medicina', sub: 'Cirurgia plástica de mama', fmt: 'podcast', dur: '40 min',
      titulo: 'Cirurgia plástica de mama: o que é mito e o que é verdade', angulo: 'Mitos e verdades em bate-bola',
      sinopse: 'Uma conversa franca sobre mamoplastia de aumento, mastopexia, redução e reconstrução: quem pode fazer, como é a recuperação, quais são os riscos e o que a ciência diz sobre os mitos mais comuns.',
      publico: 'Mulheres de 25 a 55 anos que pensam em fazer a cirurgia ou já fizeram e querem informação confiável.',
      abertura: 'Apresentador abre com uma pergunta ao público: "Prótese de silicone tem prazo de validade?". Apresenta o tema, o convidado e avisa que o episódio é informativo e não substitui a consulta médica.',
      blocos: [
        { nome: 'Abertura', dur: '3 min', roteiro: 'Apresentação do tema e do convidado. Chamada para os mitos que serão respondidos no episódio.', perguntas: [] },
        { nome: 'Tipos de cirurgia', dur: '10 min', roteiro: 'Diferenças entre aumento com implantes, mastopexia (elevação), mamoplastia redutora e reconstrução após tratamento de câncer.', perguntas: ['Qual a diferença entre colocar prótese e fazer a elevação da mama?', 'Quem é candidata a cada tipo de cirurgia?', 'Como checar se o profissional é especialista? (registro no CRM e RQE em Cirurgia Plástica)'] },
        { nome: 'Segurança e recuperação', dur: '12 min', roteiro: 'Avaliação antes da cirurgia, ambiente hospitalar, anestesia, cuidados no pós-operatório e acompanhamento ao longo dos anos.', perguntas: ['Quais exames são pedidos antes da cirurgia?', 'Como é a recuperação nas primeiras semanas?', 'Que acompanhamento a paciente precisa fazer depois?'] },
        { nome: 'Mitos e verdades', dur: '10 min', roteiro: 'Bate-bola com as afirmações da seção Mitos e verdades. O convidado responde e explica cada uma.', perguntas: [] },
        { nome: 'Encerramento', dur: '5 min', roteiro: 'Resumo dos principais cuidados, onde buscar informação oficial e convite para enviar dúvidas.', perguntas: [] }
      ],
      historias: [
        { texto: 'A primeira cirurgia de aumento de mama com implante de silicone foi feita em 1962, nos Estados Unidos, pelos cirurgiões Thomas Cronin e Frank Gerow.', fonte: 'Literatura de história da cirurgia plástica' },
        { texto: 'No Brasil, a Lei 9.797/1999 garante a cirurgia plástica reconstrutiva da mama pelo SUS para mulheres que passaram por mutilação no tratamento do câncer. A Lei 12.802/2013 prevê a reconstrução no mesmo tempo cirúrgico, quando houver condições clínicas.', fonte: 'Planalto — Leis 9.797/1999 e 12.802/2013' }
      ],
      curiosidades: [
        { texto: 'A FDA, agência de saúde dos Estados Unidos, informa que implantes mamários não são considerados dispositivos para a vida toda.', fonte: 'FDA — Breast Implants' },
        { texto: 'O Brasil aparece entre os países que mais realizam cirurgias plásticas no mundo nos levantamentos da ISAPS.', fonte: 'ISAPS — Global Survey' },
        { texto: 'Quem tem implante pode fazer mamografia; o exame usa incidências adicionais e a paciente deve avisar o técnico.', fonte: 'INCA / Sociedade Brasileira de Mastologia' }
      ],
      mitos: [
        { afirmacao: 'Prótese de silicone tem validade de 10 anos e precisa ser trocada.', veredito: 'MITO', explicacao: 'Não existe prazo fixo de troca. A troca é indicada quando há alteração ou complicação. O acompanhamento com o cirurgião e exames de imagem periódicos é o que define.', fonte: 'FDA / SBCP' },
        { afirmacao: 'Quem tem prótese não pode amamentar.', veredito: 'DEPENDE', explicacao: 'Muitas mulheres com implantes amamentam. O tipo de cirurgia e a via de acesso podem interferir, por isso o assunto deve ser conversado antes da cirurgia.', fonte: 'FDA — Breast Implants' },
        { afirmacao: 'A prótese pode estourar em viagens de avião.', veredito: 'MITO', explicacao: 'A variação de pressão da cabine não faz o implante estourar.', fonte: 'SBCP' },
        { afirmacao: 'Implante mamário causa câncer de mama.', veredito: 'MITO', explicacao: 'Implantes não causam câncer de mama. Existe, porém, um linfoma raro associado a implantes (BIA-ALCL), ligado principalmente a implantes de superfície texturizada, que deve ser explicado sem alarmismo.', fonte: 'FDA / ANVISA' },
        { afirmacao: 'Cirurgia plástica é um procedimento simples, sem riscos.', veredito: 'MITO', explicacao: 'Toda cirurgia tem riscos. A avaliação pré-operatória, o ambiente hospitalar adequado e um especialista habilitado reduzem esses riscos.', fonte: 'SBCP / CFM' }
      ],
      atualidades: ['Dados mais recentes da ISAPS sobre cirurgias de mama no Brasil', 'Comunicados atuais da ANVISA sobre implantes mamários', 'Oferta de reconstrução mamária pelo SUS em Goiás'],
      producao: { cenario: 'Estúdio de podcast com luz quente, dois microfones e mesa com a marca da Televisão Studio.', cameras: '3 câmeras: plano aberto, close do apresentador e close do convidado.', convidados: ['Cirurgião(ã) plástico(a) com RQE em Cirurgia Plástica, membro da SBCP (a confirmar)', 'Opcional: paciente que fez reconstrução mamária, com autorização de imagem por escrito'], materiais: ['Ilustrações próprias da anatomia da mama (sem fotos de pacientes)', 'Artes com os mitos e verdades para a tela'] },
      cortes: ['Prótese de silicone tem validade?', 'Quem tem prótese pode amamentar?', 'Prótese estoura no avião?', 'Como saber se o cirurgião é especialista', 'Reconstrução da mama pelo SUS é direito', 'O que é o linfoma associado ao implante'],
      cuidados: ['Seguir as regras de publicidade médica do CFM (Resolução CFM nº 2.336/2023): sem promessa de resultado e sem sensacionalismo.', 'Imagens de pacientes só dentro das regras do CFM e com autorização por escrito.', 'Deixar claro que o conteúdo é informativo e não substitui a consulta.'],
      fontes: ['FDA — Breast Implants (fda.gov)', 'ANVISA — implantes mamários (gov.br/anvisa)', 'Sociedade Brasileira de Cirurgia Plástica (cirurgiaplastica.org.br)', 'Leis 9.797/1999 e 12.802/2013 (planalto.gov.br)', 'ISAPS — Global Survey (isaps.org)', 'INCA (inca.gov.br)'],
      revisor: 'APROVADO — fatos conferidos com fontes oficiais; números atuais ficaram marcados como A VERIFICAR.' },
    { id: 'ex2', ex: true, created: 0, tema: 'Advocacia', sub: 'Direitos do consumidor nas compras pela internet', fmt: 'programa', dur: '25 min',
      titulo: 'Comprou pela internet? Conheça seus direitos', angulo: 'O que dizem as regras, leis e órgãos oficiais',
      sinopse: 'O programa explica, de forma simples, o direito de arrependimento, a garantia dos produtos e como se proteger de golpes nas compras on-line.',
      publico: 'Consumidores de Goiás que compram pela internet, especialmente em datas de grandes promoções.',
      abertura: 'Abertura com a situação mais comum: "O produto chegou e você se arrependeu. E agora?". Apresentação do convidado e dos três temas do programa.',
      blocos: [
        { nome: 'Abertura', dur: '2 min', roteiro: 'Situação do dia a dia e apresentação do convidado.', perguntas: [] },
        { nome: 'Direito de arrependimento', dur: '7 min', roteiro: 'Prazo de 7 dias para desistir de compras feitas fora da loja física e devolução dos valores pagos.', perguntas: ['O prazo de 7 dias conta a partir de quando?', 'A loja pode cobrar o frete de volta?', 'Vale para loja física?'] },
        { nome: 'Produto com defeito', dur: '7 min', roteiro: 'Prazos da garantia legal e o que fazer quando a loja não resolve.', perguntas: ['Qual o prazo para reclamar de um defeito?', 'Em quanto tempo a loja precisa consertar?', 'Produto em promoção tem garantia?'] },
        { nome: 'Golpes e cuidados', dur: '6 min', roteiro: 'Como identificar sites falsos e o que fazer se cair em um golpe.', perguntas: ['Quais sinais mostram que o site pode ser falso?', 'Onde registrar a reclamação?'] },
        { nome: 'Encerramento', dur: '3 min', roteiro: 'Resumo em 3 dicas e canais oficiais de reclamação.', perguntas: [] }
      ],
      historias: [
        { texto: 'O Código de Defesa do Consumidor (Lei 8.078) foi sancionado em 11 de setembro de 1990 e entrou em vigor em março de 1991.', fonte: 'Planalto — Lei 8.078/1990' },
        { texto: 'O Dia Mundial do Consumidor, 15 de março, lembra o discurso do presidente americano John F. Kennedy sobre os direitos do consumidor, em 1962.', fonte: 'Registros históricos sobre a data' }
      ],
      curiosidades: [
        { texto: 'O Decreto 7.962/2013 regulamenta o comércio eletrônico e exige, por exemplo, que o site informe com clareza os dados do fornecedor e ofereça atendimento facilitado.', fonte: 'Planalto — Decreto 7.962/2013' },
        { texto: 'A garantia legal é de 30 dias para produtos não duráveis e de 90 dias para produtos duráveis.', fonte: 'CDC, art. 26' }
      ],
      mitos: [
        { afirmacao: 'No arrependimento, a loja on-line pode descontar o frete.', veredito: 'MITO', explicacao: 'O CDC determina a devolução dos valores pagos a qualquer título, de imediato e atualizados.', fonte: 'CDC, art. 49, parágrafo único' },
        { afirmacao: 'Na loja física também tenho 7 dias para devolver por arrependimento.', veredito: 'MITO', explicacao: 'O direito de arrependimento vale para compras fora do estabelecimento comercial. Na loja física, a troca por gosto depende da política da loja.', fonte: 'CDC, art. 49' },
        { afirmacao: 'Produto em promoção não tem garantia.', veredito: 'MITO', explicacao: 'A garantia legal vale para qualquer produto, com ou sem desconto.', fonte: 'CDC, art. 26' },
        { afirmacao: 'A loja tem 30 dias para consertar o produto com defeito.', veredito: 'VERDADE', explicacao: 'Se o defeito não for resolvido em 30 dias, o consumidor pode escolher a troca, o dinheiro de volta ou o abatimento no preço.', fonte: 'CDC, art. 18, §1º' }
      ],
      atualidades: ['Golpes com sites falsos em datas de promoção', 'Dados recentes de reclamações no consumidor.gov.br e no Procon Goiás', 'Mudanças recentes nas regras do comércio eletrônico'],
      producao: { cenario: 'Bancada com tela ao fundo para mostrar os artigos do CDC em artes da marca.', cameras: '2 câmeras e 1 tela de apoio com gráficos.', convidados: ['Advogado(a) especialista em direito do consumidor ou representante do Procon Goiás (a confirmar)'], materiais: ['Artes com os artigos 18, 26 e 49 do CDC', 'Exemplo fictício de site falso, criado pela equipe, sem marcas reais'] },
      cortes: ['Arrependeu da compra on-line? Você tem 7 dias', 'A loja pode cobrar o frete de volta?', 'Promoção tem garantia?', 'Como identificar um site falso', 'Onde reclamar quando a loja não resolve'],
      cuidados: ['Seguir o Código de Ética e as regras de publicidade da advocacia (Provimento OAB 205/2021): caráter informativo, sem captação de clientes.', 'Não orientar casos individuais no ar; indicar os canais oficiais.'],
      fontes: ['Lei 8.078/1990 — Código de Defesa do Consumidor (planalto.gov.br)', 'Decreto 7.962/2013 (planalto.gov.br)', 'consumidor.gov.br', 'Procon Goiás (site oficial)'],
      revisor: 'APROVADO — artigos do CDC conferidos; dados de reclamações ficaram marcados como A VERIFICAR.' }
  ];
  ST.pr = { tema: 'Medicina', sub: '', fmt: 'programa', dur: '30 min', obs: '', must: '', busy: false, step: -1 };
  var PR_ANG = ['Perguntas que o público mais faz', 'Linha do tempo: como o assunto evoluiu', 'Guia prático, passo a passo', 'Erros comuns e como evitar', 'Bastidores da profissão', 'Tendências e o que vem por aí', 'Mitos e verdades em bate-bola', 'Jornada de quem passa por isso, do início ao fim', 'Dúvidas por faixa de idade ou fase da vida', 'O que dizem as regras, leis e órgãos oficiais'];
  function prNorm(x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(); }
  function prSame(tema, sub) { var D = prData(); return D.rots.concat(PR_EX).filter(function (r) { return prNorm(r.tema) === prNorm(tema) && prNorm(r.sub) === prNorm(sub); }); }
  function prData() {
    var c = ST.content;
    return { temas: c.prodTemas || PR_TEMAS.slice(), rots: c.prodRots || [] };
  }
  function prSave(d) { return api({ action: 'prod_save', data: JSON.stringify(d) }); }
  function prAv(i, on) {
    var a = PR_AG[i], ini = a[0].split(' ').map(function (w) { return w[0]; }).slice(0, 2).join('');
    return '<span class="pr-av ' + a[3] + (on ? ' on' : '') + '"><svg viewBox="0 0 48 48"><path d="M17 8l6 6M31 8l-6 6" stroke="#c9cbd1" stroke-width="2.5" stroke-linecap="round"/><rect x="6" y="13" width="36" height="28" rx="9" fill="url(#prg' + a[3] + ')"/><rect x="11" y="17" width="26" height="19" rx="5" fill="#0b0b0d"/><text x="24" y="31" text-anchor="middle" font-size="11" font-weight="800" fill="#fff" font-family="Arial">' + ini + '</text>' +
      '<defs><linearGradient id="prg' + a[3] + '" x1="0" x2="1"><stop offset="0" stop-color="' + (a[3] === 'r' ? '#ffb300' : '#f4f4f6') + '"/><stop offset="1" stop-color="' + (a[3] === 'r' ? '#ff3d00' : '#8f9198') + '"/></linearGradient></defs></svg></span>';
  }
  var PR_STEPS = [[0, 'Definindo a estrutura e os blocos'], [1, 'Separando histórias e curiosidades documentadas'], [2, 'Confrontando mitos com as fontes'], [3, 'Escrevendo as perguntas da entrevista'], [5, 'Montando o plano de gravação'], [6, 'Definindo o perfil dos convidados'], [7, 'Planejando câmeras, luz e cenário'], [8, 'Escolhendo os cortes para redes'], [9, 'Criando títulos para publicação'], [4, 'Revisando fatos, fontes e regras do tema']];
  function renderProducao() {
    var D = prData(), S = ST.pr, h = '';
    h += '<div class="work-head"><h1>Produção</h1></div>' + regraOuro() + '<p class="work-lead">Escolha o tema e o subtema: a equipe de roteiro e produção cria a pauta, o roteiro e o plano de gravação de programas, podcasts e vídeos institucionais, com histórias, curiosidades, mitos e verdades e atualidades.</p>';
//<fora>
    h += '<div class="pr-team"><div><h3>5 roteiristas</h3><div class="pr-ags">' + PR_AG.slice(0, 5).map(function (a, i) { return prCard(i); }).join('') + '</div></div><div><h3>5 de produção</h3><div class="pr-ags">' + PR_AG.slice(5).map(function (a, i) { return prCard(i + 5); }).join('') + '</div></div></div>' +
      '<p class="pr-note">Personagens fictícios, com experiência equivalente a mais de 30 anos em TV aberta e grandes produtoras. Regra da equipe: nada inventado. Cada informação tem fonte; o que não for certo fica marcado como <b>A VERIFICAR</b>.</p>';
//</fora>
    h += '<div class="pr-new"><h2>Novo roteiro</h2>' +
      '<div class="pr-lbl">1. Tema</div><div class="pr-temas">' + D.temas.map(function (t) { return '<span class="pr-tema' + (S.tema === t ? ' on' : '') + '"><button type="button" data-pr-tema="' + esc(t) + '">' + esc(t) + '</button><button type="button" class="x" data-pr-temadel="' + esc(t) + '" aria-label="Remover tema ' + esc(t) + '">×</button></span>'; }).join('') +
      '<span class="pr-add"><input id="pr-newtema" maxlength="40" placeholder="Novo tema"><button type="button" class="btn btn-ghost" data-pr-temaadd>+ Adicionar</button></span></div>' +
      '<label class="pr-lbl" for="pr-sub">2. Subtema (o foco do conteúdo)</label><input id="pr-sub" class="pr-in" maxlength="120" placeholder="Ex.: Cirurgia plástica de mama" value="' + esc(S.sub) + '">' +
      '<div class="pr-lbl">3. Formato e duração</div><div class="pr-row"><div class="pr-seg">' + PR_FMT.map(function (f) { return '<button type="button" data-pr-fmt="' + f[0] + '" aria-pressed="' + (S.fmt === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      '<select id="pr-dur" class="pr-in sm">' + ['1 min', '3 min', '5 min', '15 min', '25 min', '30 min', '40 min', '60 min'].map(function (x) { return '<option' + (S.dur === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div>' +
      '<label class="pr-lbl" for="pr-obs">4. Observações (opcional)</label><textarea id="pr-obs" class="pr-in" rows="2" maxlength="400" placeholder="Ex.: convidado já confirmado, público-alvo, enfoque desejado">' + esc(S.obs) + '</textarea>' +
      '<label class="pr-lbl" for="pr-must">5. Conteúdos que não podem faltar <span class="pr-opt">opcional</span></label><textarea id="pr-must" class="pr-in" rows="3" maxlength="800" placeholder="Um por linha. Ex.:&#10;Explicar a diferença entre prótese redonda e anatômica&#10;Falar sobre o tempo de volta ao trabalho&#10;Incluir pergunta sobre exercícios físicos">' + esc(S.must) + '</textarea><small class="pr-hint">Não é obrigatório. Se preencher, a equipe inclui cada item no roteiro e mostra onde ele entrou. O que não tiver base confiável fica marcado como A VERIFICAR.</small>' +
      '<div id="pr-same">' + prSameHTML() + '</div>' +
      '<div class="pr-go"><button class="btn btn-primary" data-pr-go' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'A equipe está trabalhando…' : 'Criar roteiro com a equipe') + '</button><small>Leva cerca de 1 minuto. Na primeira vez, o Claude pede sua permissão.</small></div>' +
      (S.busy ? '<div class="pr-busy"><span class="typing"><i></i><i></i><i></i></span><b id="pr-step">' + esc(PR_AG[PR_STEPS[Math.max(0, S.step)][0]][0] + ': ' + PR_STEPS[Math.max(0, S.step)][1]) + '</b></div>' : '') + '</div>';
    var all = D.rots.concat(PR_EX);
    h += '<h2 class="pr-h2">Roteiros</h2><div class="pr-list">' + all.map(function (r) {
      return '<div class="pr-rot"><div class="pr-rh">' + (r.ex ? '<span class="pr-ex">MODELO DE EXEMPLO</span>' : '<small>' + esc(fmtDate(r.created)) + '</small>') + '<span class="pr-fm">' + esc(prFmtName(r.fmt)) + ' · ' + esc(r.dur || '') + '</span></div>' +
        '<h3>' + esc(r.titulo) + '</h3><p><b>' + esc(r.tema) + '</b> · ' + esc(r.sub) + '</p>' + (r.angulo ? '<p class="pr-ang">Ângulo: ' + esc(r.angulo) + '</p>' : '') + '<div class="pr-ra"><button class="btn btn-primary" data-pr-view="' + esc(r.id) + '">Ver roteiro</button><button class="btn btn-ghost" data-pr-dl="' + esc(r.id) + '">Baixar (PDF)</button>' + (r.ex ? '' : '<button class="icon-btn danger" data-pr-del="' + esc(r.id) + '" aria-label="Excluir roteiro">' + ico('trash') + '</button>') + '</div></div>';
    }).join('') + '</div>';
    return h;
  }
  function prSameHTML() {
    var S = ST.pr, n = S.sub ? prSame(S.tema, S.sub).length : 0;
    return n ? '<p class="pr-same">Já existe' + (n > 1 ? 'm ' + n + ' roteiros' : ' 1 roteiro') + ' com <b>' + esc(S.tema) + ' · ' + esc(S.sub) + '</b>. A equipe vai criar um roteiro diferente: outro ângulo, outro título, outros blocos, mitos e cortes.</p>' : '';
  }
  function prCard(i) { var a = PR_AG[i], on = ST.pr.busy && PR_STEPS[Math.max(0, ST.pr.step)][0] === i; return '<div class="pr-ag' + (on ? ' on' : '') + '" data-pr-ag="' + i + '">' + prAv(i, on) + '<span><b>' + esc(a[0]) + '</b><em>' + esc(a[1]) + '</em><small>' + esc(a[2]) + '</small></span></div>'; }
  function prFmtName(k) { for (var i = 0; i < PR_FMT.length; i++) if (PR_FMT[i][0] === k) return PR_FMT[i][1]; return k || ''; }
  function prFind(id) { var D = prData(); return D.rots.concat(PR_EX).find(function (r) { return r.id === id; }); }
  function prPrompt(S) {
    return 'Você é a equipe de roteiro e produção da Televisão Studio, TV digital e produtora de conteúdo de Goiás. A equipe tem 10 profissionais com mais de 30 anos de experiência em TV e produção: Roteirista-chefe, Pesquisador de Conteúdo, Roteirista de Mitos e Verdades, Roteirista de Entrevistas, Revisora de Conteúdo, Diretor de Produção, Produtora de Convidados, Diretor de Fotografia e Cenário, Produtora de Pós e Cortes e Produtor de Distribuição.\n\n' +
      'Crie a pauta, o roteiro e o plano de produção para:\n- Tema: ' + S.tema + '\n- Subtema (foco): ' + S.sub + '\n- Formato: ' + prFmtName(S.fmt) + '\n- Duração: ' + S.dur + (S.obs ? '\n- Observações: ' + S.obs : '') + '\n- Ângulo deste roteiro: ' + S.angulo + '\n\n' +
      (S.prev && S.prev.length ? 'ROTEIROS JÁ CRIADOS PARA ESTE MESMO TEMA E SUBTEMA (o novo roteiro precisa ser DIFERENTE deles: outro título, outra abertura, outra estrutura de blocos, outras perguntas, outros mitos e outros cortes; não repita frases):\n' + S.prev.slice(0, 6).map(function (r, i) { return (i + 1) + '. Título: ' + r.titulo + ' | Blocos: ' + (r.blocos || []).map(function (b) { return b.nome; }).join(', ') + ' | Mitos: ' + (r.mitos || []).map(function (m) { return m.afirmacao; }).join(' / ') + ' | Cortes: ' + (r.cortes || []).join(' / '); }).join('\n') + '\n\n' : '') +
      (S.must ? 'CONTEÚDOS QUE NÃO PODEM FALTAR (pedidos pela equipe; inclua cada um no roteiro, respeitando as regras abaixo; se algum não tiver base confiável, inclua como pauta "A VERIFICAR" e explique no campo "atendidos"):\n' + S.must.split('\n').filter(function (x) { return x.trim(); }).map(function (x) { return '- ' + x.trim(); }).join('\n') + '\n\n' : '') +
      'REGRAS INEGOCIÁVEIS (a Revisora de Conteúdo confere tudo antes de entregar):\n' +
      'REGRA DE OURO DO PORTAL: (a) NÃO PLAGIE: nunca copie nem parafraseie de perto notícias, textos ou trechos de outros portais, jornais, jornalistas ou roteiros de terceiros; escreva tudo com palavras próprias. (b) SEMPRE DÊ CRÉDITO: toda informação leva o nome da fonte. (c) NÃO INVENTE E NÃO DELIRE: nenhuma informação sem base real; se não tiver certeza, deixe de fora ou marque como A VERIFICAR.\n' +
      '1. NADA INVENTADO. Use somente fatos bem estabelecidos e amplamente documentados. Não invente números, datas, nomes, estudos, citações, leis, casos ou pessoas. Se não tiver certeza absoluta de um fato, não o inclua. Prefira menos itens a um item duvidoso.\n' +
      '2. Toda história, curiosidade e mito deve ter "fonte": o nome de uma instituição, lei, órgão oficial ou entidade reconhecida (ex.: Ministério da Saúde, OMS, ANVISA, FDA, sociedade médica, Planalto — Lei nº, IBGE). Não invente links nem títulos de estudos.\n' +
      '3. Você não tem acesso à internet. Por isso, "atualidades" são apenas PAUTAS para a equipe pesquisar e confirmar, escritas como tema a checar, sem afirmar dados recentes.\n' +
      '4. Números que mudam com o tempo (estatísticas, rankings, preços) não entram como fato: vão para "atualidades".\n' +
      '5. Histórias: apenas fatos históricos documentados. Nunca invente personagens ou casos. Depoimentos de pessoas reais entram só como sugestão de entrevista a gravar.\n' +
      '6. Saúde e medicina: siga as regras de publicidade médica do CFM (Resolução CFM nº 2.336/2023), sem promessa de resultado, sem sensacionalismo, sem orientação individual; o conteúdo é informativo e não substitui a consulta. Advocacia: regras de publicidade da OAB (Provimento 205/2021), caráter informativo, sem captação de clientes. Outros temas: respeite as regras do conselho profissional da área, quando houver.\n' +
      '7. Nada de marcas, empresas ou pessoas reais como exemplo, a menos que sejam órgãos oficiais citados como fonte. Política: equilíbrio e sem opinião.\n' +
      '8. Português do Brasil, linguagem clara para TV, frases curtas.\n\n' +
      'Responda SOMENTE com um JSON válido, sem texto antes ou depois, neste formato:\n' +
      '{"titulo":"até 70 caracteres","sinopse":"2 a 3 frases","publico":"1 frase","abertura":"2 a 3 frases",' +
      '"blocos":[{"nome":"","dur":"x min","roteiro":"2 a 4 frases","perguntas":["..."]}],' +
      '"historias":[{"texto":"","fonte":""}],"curiosidades":[{"texto":"","fonte":""}],' +
      '"mitos":[{"afirmacao":"","veredito":"MITO|VERDADE|DEPENDE","explicacao":"1 a 2 frases","fonte":""}],' +
      '"atualidades":["pauta a checar"],' +
      '"producao":{"cenario":"","cameras":"","convidados":["perfil do convidado, sem nome de pessoa real"],"materiais":["..."]},' +
      '"cortes":["título de corte para redes"],"cuidados":["regras e cuidados do tema"],"fontes":["fontes gerais de consulta, só nomes de instituições/leis"],' +
      '"atendidos":[{"item":"conteúdo pedido","onde":"bloco ou seção onde entrou, ou A VERIFICAR + motivo"}],"revisor":"APROVADO ou AJUSTADO — motivo em uma frase"}\n' +
      'O campo "atendidos" lista cada conteúdo pedido (deixe [] se nenhum foi pedido).\n' +
      'Quantidades: 3 a 6 blocos somando a duração; 2 a 3 histórias; 3 a 4 curiosidades; 4 a 6 mitos; 2 a 3 atualidades; 4 a 8 cortes.';
  }
  function prRun() {
    var S = ST.pr;
    S.sub = ((document.getElementById('pr-sub') || {}).value || '').trim(); S.obs = ((document.getElementById('pr-obs') || {}).value || '').trim(); S.must = ((document.getElementById('pr-must') || {}).value || '').trim(); S.dur = (document.getElementById('pr-dur') || {}).value || S.dur;
    if (!S.tema) { toast('Escolha um tema.', true); return; }
    if (!S.sub) { toast('Escreva o subtema: o foco do conteúdo.', true); var i = document.getElementById('pr-sub'); if (i) i.focus(); return; }
    var smp = null;
    var tick = function () { S.step = (S.step + 1) % PR_STEPS.length; var el = document.getElementById('pr-step'); if (el) el.textContent = PR_AG[PR_STEPS[S.step][0]][0] + ': ' + PR_STEPS[S.step][1]; document.querySelectorAll('.pr-ag').forEach(function (c) { var on = +c.getAttribute('data-pr-ag') === PR_STEPS[S.step][0]; c.classList.toggle('on', on); var av = c.querySelector('.pr-av'); if (av) av.classList.toggle('on', on); }); };
    S.busy = true; S.step = 0; render(); var timer = setInterval(tick, 3200);
    var stop = function () { clearInterval(timer); S.busy = false; S.step = -1; };
    (window.claude && window.claude.use ? window.claude.use('sample') : Promise.resolve(null)).then(function (sample) {
      if (!sample) throw { code: 'unavailable' };
      var prev = prSame(S.tema, S.sub), used = prev.map(function (r) { return r.angulo; }).filter(Boolean);
      var free = PR_ANG.filter(function (a) { return used.indexOf(a) < 0; }); if (!free.length) free = PR_ANG.slice();
      S.angulo = free[Math.floor(Math.random() * free.length)]; S.prev = prev;
      return sample.json(prPrompt(S), { modelTier: 'complex', cache: false });
    }).then(function (v) {
      if (!v || !v.titulo || !Array.isArray(v.blocos)) throw { code: 'bad' };
      var r = Object.assign({ id: 'r' + Date.now().toString(36), created: Math.floor(Date.now() / 1000), tema: S.tema, sub: S.sub, fmt: S.fmt, dur: S.dur, angulo: S.angulo, must: S.must ? S.must.split('\n').map(function (x) { return x.trim(); }).filter(Boolean) : [] }, v);
      var D = prData(); D.rots.unshift(r); if (D.rots.length > 30) D.rots.length = 30;
      return prSave(D).then(function () { stop(); render(); toast('Roteiro pronto: “' + r.titulo + '”.'); prView(r.id); });
    }).catch(function (er) {
      stop(); render();
      var code = er && er.code;
      toast(code === 'not_granted' ? 'Sem permissão para usar o Claude nesta página. Toque de novo e permita.' : code === 'rate_limited' ? 'Muitos pedidos seguidos. Espere um pouco e tente de novo.' : code === 'unavailable' ? 'A criação com a equipe só funciona com a página aberta no Claude.' : 'A equipe não conseguiu concluir o roteiro. Tente de novo.', true);
    });
  }
  /* páginas do roteiro (SVG A4) */
  function prRows(r) {
    var rows = [], LH = 37;
    var sec = function (t) { rows.push({ h: 96, kwn: 2, d: function (y) { return '<rect x="90" y="' + (y + 22) + '" width="60" height="5" rx="2.5" fill="url(#og)"/>' + T(90, y + 72, t.toUpperCase(), 24, { c: '#ff7a00', w: 800, ls: 5 }); } }); };
    var para = function (t, o) { o = o || {}; wrapT(t, o.max || 70).forEach(function (l, i, a) { rows.push({ h: (o.lh || LH) + (i === a.length - 1 ? (o.after == null ? 14 : o.after) : 0), d: function (y) { return T(o.x || 90, y + (o.lh || LH) - 10, l, o.sz || 25, { c: o.c || '#d9d9de', w: o.w || 400 }); } }); }); };
    var head = function (t, sz) { wrapT(t, 48).forEach(function (l, i, a) { rows.push({ h: 46 + (i === a.length - 1 ? 6 : 0), kwn: 1, d: function (y) { return T(90, y + 36, l, sz || 30, { c: '#fff', w: 800 }); } }); }); };
    var li = function (t, fonte) {
      wrapT(t, 64).forEach(function (l, i) { rows.push({ h: LH, kwn: 0, d: function (y) { return (i === 0 ? '<circle cx="104" cy="' + (y + 19) + '" r="7" fill="url(#og)"/>' : '') + T(126, y + LH - 10, l, 25, { c: '#e6e6ea' }); } }); });
      if (fonte) rows.push({ h: 34, d: function (y) { return T(126, y + 26, 'Fonte: ' + fonte, 19, { c: '#8f9198' }); } });
      rows.push({ h: 14, d: function () { return ''; } });
    };
    var tag = function (txt, col, fg) { var w = txt.length * 13 + 34; rows.push({ h: 50, kwn: 1, d: function (y) { return '<rect x="90" y="' + (y + 8) + '" width="' + w + '" height="36" rx="10" fill="' + col + '"/>' + T(90 + w / 2, y + 33, txt, 18, { a: 'middle', w: 900, c: fg || '#111', ls: 2 }); } }); };
    sec('Sinopse'); para(r.sinopse);
    if (r.publico) { head('Público', 26); para(r.publico); }
    sec('Roteiro'); head('Abertura', 28); para(r.abertura);
    (r.blocos || []).forEach(function (b, i) {
      head('Bloco ' + (i + 1) + ' — ' + b.nome + (b.dur ? ' (' + b.dur + ')' : ''), 28); para(b.roteiro);
      (b.perguntas || []).forEach(function (q) { li(q); });
    });
    if ((r.historias || []).length) { sec('Histórias'); r.historias.forEach(function (x) { li(x.texto, x.fonte); }); }
    if ((r.curiosidades || []).length) { sec('Curiosidades'); r.curiosidades.forEach(function (x) { li(x.texto, x.fonte); }); }
    if ((r.mitos || []).length) {
      sec('Mitos e verdades');
      r.mitos.forEach(function (m) {
        var v = String(m.veredito || '').toUpperCase(); tag(v, v === 'VERDADE' ? '#2ecc71' : v === 'DEPENDE' ? '#ffb300' : '#ff3d00', v === 'MITO' ? '#fff' : '#111');
        wrapT('“' + m.afirmacao + '”', 54).forEach(function (l) { rows.push({ h: 40, kwn: 1, d: function (y) { return T(90, y + 31, l, 27, { w: 800 }); } }); });
        para(m.explicacao, { after: 4 }); if (m.fonte) rows.push({ h: 48, d: function (y) { return T(90, y + 26, 'Fonte: ' + m.fonte, 19, { c: '#8f9198' }); } });
      });
    }
    if ((r.atualidades || []).length) {
      sec('Atualidades');
      para('Pautas para a equipe pesquisar e confirmar antes da gravação.', { c: '#8f9198', sz: 22 });
      r.atualidades.forEach(function (x) { rows.push({ h: 48, kwn: 0, d: function (y) { return '<rect x="90" y="' + (y + 6) + '" width="160" height="34" rx="9" fill="none" stroke="#ffb300" stroke-width="2"/>' + T(170, y + 29, 'A VERIFICAR', 17, { a: 'middle', w: 900, c: '#ffb300', ls: 2 }) + T(270, y + 31, wrapT(x, 52)[0] || '', 24, { c: '#e6e6ea' }); } }); });
      rows.push({ h: 14, d: function () { return ''; } });
    }
    var P = r.producao || {};
    sec('Produção');
    if (P.cenario) { head('Cenário', 26); para(P.cenario); }
    if (P.cameras) { head('Câmeras', 26); para(P.cameras); }
    if ((P.convidados || []).length) { head('Convidados', 26); P.convidados.forEach(function (x) { li(x); }); }
    if ((P.materiais || []).length) { head('Materiais', 26); P.materiais.forEach(function (x) { li(x); }); }
    if ((r.cortes || []).length) { sec('Cortes para redes sociais'); r.cortes.forEach(function (x, i) { li((i + 1) + '. ' + x); }); }
    if ((r.cuidados || []).length) { sec('Cuidados e regras do tema'); r.cuidados.forEach(function (x) { li(x); }); }
    if ((r.fontes || []).length) { sec('Fontes de consulta'); r.fontes.forEach(function (x) { li(x); }); }
    if ((r.atendidos || []).length) { sec('Conteúdos pedidos pela equipe'); r.atendidos.forEach(function (x) { li(x.item, null); para('Onde entrou: ' + (x.onde || '—'), { x: 126, sz: 20, c: '#8f9198', max: 80, lh: 30 }); }); }
    else if ((r.must || []).length) { sec('Conteúdos pedidos pela equipe'); r.must.forEach(function (x) { li(x); }); }
    if (r.revisor) { sec('Parecer da Revisora de Conteúdo'); para(r.revisor, { w: 700, c: '#fff' }); }
    return rows;
  }
  function prPages(r) {
    var clap = '<g transform="translate(' + (PW / 2) + ',530)"><rect x="-150" y="-40" width="300" height="170" rx="16" fill="url(#sg)"/><rect x="-150" y="-40" width="300" height="40" fill="#1d1d22"/>' +
      '<g transform="rotate(-14 -150 -40)"><rect x="-150" y="-96" width="300" height="46" rx="8" fill="url(#og)"/><path d="M-110 -96l-26 46M-50 -96l-26 46M10 -96l-26 46M70 -96l-26 46M130 -96l-26 46" stroke="#111" stroke-width="16"/></g>' +
      '<path d="M-150 -40h300M-150 0h300" stroke="#0b0b0d" stroke-width="3"/><text x="0" y="78" text-anchor="middle" font-family="' + FT + '" font-size="40" font-weight="900" fill="#111">ROTEIRO</text></g>';
    var pages = [];
    pages.push(['', pTV(PW / 2, 210, 860, clap) +
      T(PW / 2, 1000, ('Roteiro · ' + prFmtName(r.fmt) + (r.dur ? ' · ' + r.dur : '')).toUpperCase(), 26, { c: '#ff7a00', w: 700, a: 'middle', ls: 7 }) +
      TL(PW / 2, 1096, wrapT(r.titulo, 26).slice(0, 3), 62, 76, { f: FT, w: 900, a: 'middle' }) +
      T(PW / 2, 1340, r.tema + ' · ' + r.sub, 28, { c: '#c9cbd1', a: 'middle' }) + (r.angulo ? T(PW / 2, 1382, 'Ângulo: ' + r.angulo, 22, { c: '#8f9198', a: 'middle' }) : '') +
      (r.ex ? '<rect x="' + (PW / 2 - 170) + '" y="1408" width="340" height="48" rx="24" fill="url(#og)"/>' + T(PW / 2, 1440, 'MODELO DE EXEMPLO', 20, { a: 'middle', w: 900, c: '#111', ls: 3 }) : T(PW / 2, 1430, 'Goiânia, ' + new Date((r.created || Date.now() / 1000) * 1000).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }), 24, { c: '#8f9198', a: 'middle' })) +
      '<image href="' + window.TVS_IMG.symbol + '" x="' + (PW / 2 - 150) + '" y="1500" width="70" height="70"/>' + T(PW / 2 - 66, 1530, 'Televisão', 22, { c: '#c9cbd1', ls: 7 }) + T(PW / 2 - 66, 1564, 'Studio', 34, { f: FT, w: 900 })]);
    var rows = prRows(r), top = 200, lim = 1610, y = top, body = '';
    for (var i = 0; i < rows.length; i++) {
      var need = rows[i].h; if (rows[i].kwn) { for (var k = 1; k <= rows[i].kwn && i + k < rows.length; k++) need += rows[i + k].h; }
      if (y + need > lim && y > top) { pages.push(['ROTEIRO · PRODUÇÃO', body]); body = ''; y = top; }
      body += rows[i].d(y); y += rows[i].h;
    }
    if (body) pages.push(['ROTEIRO · PRODUÇÃO', body]);
    return pages.map(function (p, i, a) { return pFrame(i + 1, a.length, p[0], p[1]); });
  }
  function prView(id) {
    var r = prFind(id); if (!r) return;
    var pv = prPages(r).map(function (svg, i) { return '<img src="' + svgUrl(svg) + '" alt="Página ' + (i + 1) + ' do roteiro">'; }).join('');
    sheet.innerHTML = '<div class="sheet-box wide pk-sheet"><div class="sheet-head"><h2>' + esc(r.titulo) + '</h2><button class="icon-btn" data-sheetclose aria-label="Fechar">' + ico('close') + '</button></div>' +
      (r.ex ? '<p class="pr-exn">Modelo de exemplo para você ver como a equipe entrega. Confira as fontes antes de gravar.</p>' : '<p class="pr-exn">Roteiro criado pela equipe com IA. Confira as fontes e os itens “A VERIFICAR” antes de gravar.</p>') +
      '<div class="pk-full">' + pv + '</div><div class="rv-acts"><button class="btn btn-primary" data-pr-dl="' + esc(r.id) + '">Baixar roteiro (PDF)</button></div></div>';
    sheet.hidden = false; document.body.style.overflow = 'hidden';
  }
  function prDownload(id, btn) {
    var r = prFind(id); if (!r) return;
    var name = 'roteiro-televisao-studio-' + slugify(r.tema + '-' + r.sub) + '.pdf', old = btn.textContent; btn.disabled = true; btn.textContent = 'Gerando PDF…';
    var done = function () { btn.disabled = false; btn.textContent = old; }, out = [];
    prPages(r).reduce(function (p, svg) { return p.then(function () { return svgJpeg(svg).then(function (b) { out.push(b); }); }); }, Promise.resolve())
      .then(function () {
        var blob = pdfFromJpegs(out);
        return getDownloads().then(function (dl) {
          if (dl) return dl.save({ filename: name, data: blob }).then(function () { toast('Roteiro baixado: ' + name); }).catch(function (er) { if (er && (er.code === 'declined' || er.code === 'rate_limited')) return; pkFallback(blob, name); });
          pkFallback(blob, name);
        });
      }).catch(function () { toast('Não consegui gerar o PDF neste aparelho. Tente pelo computador.', true); }).then(done, done);
  }
  work.addEventListener('click', function (e) {
    var t, S = ST.pr;
    if ((t = e.target.closest('[data-pr-tema]'))) { S.sub = (document.getElementById('pr-sub') || {}).value || S.sub; S.tema = t.getAttribute('data-pr-tema'); render(); return; }
    if ((t = e.target.closest('[data-pr-temadel]'))) {
      var nm = t.getAttribute('data-pr-temadel'), D = prData(); D.temas = D.temas.filter(function (x) { return x !== nm; }); if (S.tema === nm) S.tema = D.temas[0] || '';
      prSave({ temas: D.temas }).then(function () { toast('Tema “' + nm + '” removido.'); render(); }); return;
    }
    if (e.target.closest('[data-pr-temaadd]')) {
      var inp = document.getElementById('pr-newtema'), v = (inp && inp.value || '').trim(); if (!v) { toast('Escreva o nome do tema.', true); return; }
      var D2 = prData(); if (D2.temas.some(function (x) { return x.toLowerCase() === v.toLowerCase(); })) { toast('Esse tema já existe.', true); return; }
      D2.temas.push(v); S.tema = v; S.sub = (document.getElementById('pr-sub') || {}).value || S.sub;
      prSave({ temas: D2.temas }).then(function () { toast('Tema “' + v + '” adicionado.'); render(); }); return;
    }
    if ((t = e.target.closest('[data-pr-fmt]'))) { S.sub = (document.getElementById('pr-sub') || {}).value || S.sub; S.fmt = t.getAttribute('data-pr-fmt'); S.dur = (document.getElementById('pr-dur') || {}).value || S.dur; render(); return; }
    if (e.target.closest('[data-pr-go]')) { prRun(); return; }
    if ((t = e.target.closest('[data-pr-view]'))) { prView(t.getAttribute('data-pr-view')); return; }
    if ((t = e.target.closest('[data-pr-dl]'))) { prDownload(t.getAttribute('data-pr-dl'), t); return; }
    if ((t = e.target.closest('[data-pr-del]'))) {
      if (!armed(t)) return; var id = t.getAttribute('data-pr-del'), D3 = prData(); D3.rots = D3.rots.filter(function (x) { return x.id !== id; });
      prSave({ rots: D3.rots }).then(function () { toast('Roteiro excluído.'); render(); });
    }
  });
  work.addEventListener('keydown', function (e) { if (e.target.id === 'pr-newtema' && e.key === 'Enter') { e.preventDefault(); var b = document.querySelector('[data-pr-temaadd]'); if (b) b.click(); } });
  work.addEventListener('input', function (e) { if (e.target.id === 'pr-sub') { ST.pr.sub = e.target.value; var sm = document.getElementById('pr-same'); if (sm) sm.innerHTML = prSameHTML(); } if (e.target.id === 'pr-obs') ST.pr.obs = e.target.value; if (e.target.id === 'pr-must') ST.pr.must = e.target.value; });
  work.addEventListener('change', function (e) { if (e.target.id === 'pr-dur') ST.pr.dur = e.target.value; });
  sheet.addEventListener('click', function (e) { var t = e.target.closest('.pk-sheet [data-pr-dl]'); if (t) { e.stopPropagation(); prDownload(t.getAttribute('data-pr-dl'), t); } }, true);

  /* ---------- Equipe (pessoas) e Assistente IA ---------- */
  IC.spark = '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>';
  var TM_GROUPS = [
    ['Conteúdo do portal', ['news', 'stories', 'highlights', 'programs', 'videos', 'studios', 'socials']],
    ['Redação e ao vivo', ['redacao', 'brasilia', 'drpaulo', 'sertanejo', 'plantao', 'aovivo']],
    ['Comercial', ['central', 'anunciantes', 'pacotes', 'lpstories', 'metrics']],
    ['Produção', ['producao']],
    ['Gestão', ['administracao', 'messages', 'settings', 'assistente', 'resumo']],
    ['STUDIO NA MÍDIA', ['studiomidia']]
  ];
  var TM_ALL = [].concat.apply([], TM_GROUPS.map(function (g) { return g[1]; }));
  var TM_PROF = {
    admin: { n: 'Administrador', d: 'Acessa todas as áreas, menos a Equipe e o Resumo (o Resumo só com liberação do dono).', p: TM_ALL.filter(function (x) { return x !== 'resumo' && x !== 'studiomidia'; }), c: 'a' },
    editor: { n: 'Editor', d: 'Aprova matérias, publica notícias e cuida do Plantão e do Ao vivo.', p: ['redacao', 'brasilia', 'drpaulo', 'sertanejo', 'plantao', 'aovivo', 'news', 'stories', 'highlights', 'programs', 'videos', 'messages', 'assistente'], c: 'e' },
    comercial: { n: 'Comercial', d: 'Central de Mídia, anunciantes, propostas e pacotes, e Dashboard.', p: ['central', 'anunciantes', 'pacotes', 'metrics', 'assistente'], c: 'c' },
    producao: { n: 'Produção', d: 'Roteiros, programas, vídeos, stories e studios.', p: ['producao', 'programs', 'videos', 'stories', 'studios', 'assistente'], c: 'p' },
    midia: { n: 'Central de Mídia', d: 'Só a Central de Mídia: publica o conteúdo dos clientes nos espaços comprados.', p: ['central'], c: 'c' },
    stories: { n: 'Stories', d: 'Só a página de Stories da landing page: grava e publica stories.', p: ['lpstories'], c: 'p' },
    moderador: { n: 'Moderador', d: 'Comentários e enquete do Ao vivo, e mensagens do site.', p: ['aovivo', 'messages'], c: 'm' }
  };
  function tabName(k) { for (var i = 0; i < TABS.length; i++) if (TABS[i][0] === k) return TABS[i][1]; return k; }
  function tmPerms(u) { if (!u) return TM_ALL; if (u.role === 'owner') return TM_ALL.concat(['team']); return Array.isArray(u.perms) ? u.perms : (TM_PROF[u.perfil || 'admin'] || TM_PROF.admin).p; }
  function tmProfName(u) {
    if (u.role === 'owner') return 'Dono';
    var p = TM_PROF[u.perfil || 'admin'] || TM_PROF.admin, mine = tmPerms(u).slice().sort().join(), base = p.p.slice().sort().join();
    return p.n + (mine === base ? '' : ' · personalizado');
  }
  function tabAllowed(t) {
    if (['administracao', 'metrics', 'atividade'].indexOf(t[0]) > -1) return isOwner() && !ST.viewAs; // a estrutura do portal (agentes, regras, números) é só do dono
    if (t[0] === 'atividade') return isOwner() && !ST.viewAs;
    if (t[0] === 'shorts' || t[0] === 'prtv') return tabAllowed(['programs']);
    if (t[0] === 'dm2' || t[0] === 'saude') return tabAllowed(['drpaulo']);
    if (t[0] === 'famosos') return tabAllowed(['sertanejo']);
    if (t[0] === 'gastro') return tabAllowed(['anunciantes']);
    if (t[0] === 'cultura') return tabAllowed(['sertanejo']);
    if (t[0] === 'institucional') return tabAllowed(['settings']);
    if (t[0] === 'publico') return tabAllowed(['aovivo']);
    if (t[0] === 'sep') return !ST.viewAs;
    if (t[0] === 'inicio' || t[0] === 'security' || t[0] === 'postagens') return true;
    if (t[0] === 'expediente') return isOwner() && !ST.viewAs;
    if (ST.viewAs) return tmPerms(ST.viewAs).indexOf(t[0]) > -1;
    if (!isOwner() && ST.account && ST.account.user) { var meU = (ST.team || []).filter(function (u) { return String(u.user).toLowerCase() === String(ST.account.user).toLowerCase(); })[0]; if (meU) return tmPerms(meU).indexOf(t[0]) > -1; }
    if (t[0] === 'team') return isOwner();
    return true;
  }
  function canSee(k) { return tabAllowed([k]); }
  /* histórico de atividades */
  var LOG_TXT = { publish: 'publicou uma matéria da Redação', draft_reject: 'reprovou um rascunho da Redação', texto_ok: 'aprovou um texto da Redação', arte_ok: 'aprovou uma arte da Redação', img_pick: 'escolheu a imagem de uma matéria', save: 'salvou um item em ', delete: 'excluiu um item de ', news_plantao: 'mudou uma notícia do Plantão', cmt: 'moderou um comentário do Ao vivo', grade_save: 'editou a grade do Ao vivo', poll_new: 'criou uma enquete', prop_save: 'editou uma proposta comercial', prod_save: 'atualizou a Produção', team_add: 'adicionou uma pessoa à equipe', team_update: 'alterou o acesso de uma pessoa', team_remove: 'removeu uma pessoa da equipe', team_reset: 'gerou uma nova senha provisória', settings: 'editou as informações do site', msg_delete: 'excluiu uma mensagem' };
  function tmLog() { try { return JSON.parse(localStorage.getItem('tvs_teamlog') || '[]') || []; } catch (e) { return []; } }
  function tmLogAdd(data) {
    var a = data && (typeof data.get === 'function' ? data.get('action') : data.action); if (!a || !LOG_TXT[a]) return;
    var col = data && (typeof data.get === 'function' ? data.get('col') : data.col), txt = LOG_TXT[a] + ((a === 'save' || a === 'delete') && col ? tabName(col === 'commercials' ? 'anunciantes' : col === 'advertisers' ? 'anunciantes' : col) : '');
    var l = tmLog(); l.unshift({ t: Math.floor(Date.now() / 1000), who: ST.viewAs ? ST.viewAs.name : 'Você', what: txt });
    try { localStorage.setItem('tvs_teamlog', JSON.stringify(l.slice(0, 80))); } catch (e) {}
  }
  function tmEsc(x) { return esc(x == null ? '' : x); }
  function renderTeam() {
    var team = ST.team || [], c = ST.cred, log = tmLog();
    var html = '<div class="work-head"><h1>Equipe</h1><a class="btn btn-primary" href="#tm-add" data-tm-add>' + ico('plus') + 'Adicionar pessoa</a></div>' +
      '<p class="work-lead">Pessoas de verdade que ajudam você a gerenciar o portal. Cada uma entra com o próprio usuário e senha e só vê as áreas que você liberar. Só você, como dono, adiciona, altera e remove.</p>';
    if (c) html += '<div class="panel cred"><strong>' + (c.kind === 'new' ? 'Envie estes dados para ' : 'Nova senha provisória de ') + esc(c.name) + '</strong>' +
      '<pre id="credText">' + esc(credText(c)) + '</pre>' +
      '<div class="acts"><button class="btn btn-primary" data-copycred>Copiar dados</button>' +
      '<a class="btn btn-ghost" href="https://wa.me/?text=' + encodeURIComponent(credText(c)) + '" target="_blank" rel="noopener">Enviar pelo WhatsApp</a>' +
      '<button class="btn btn-ghost" data-credok>Já enviei</button></div>' +
      '<p class="hint">Esta senha aparece só agora. Depois que a pessoa entrar e criar a senha dela, nem você consegue ver.</p></div>';
    var act = team.filter(function (u) { return u.role !== 'owner' && u.active !== false; }).length, paused = team.filter(function (u) { return u.active === false; }).length, pend = team.filter(function (u) { return u.mustChange; }).length;
    html += '<div class="tm-stats"><div><b>' + team.length + '</b><span>pessoas</span></div><div><b>' + act + '</b><span>assistentes ativos</span></div><div><b>' + pend + '</b><span>ainda não entraram</span></div><div><b>' + paused + '</b><span>pausados</span></div></div>';
    html += '<div class="tm-list">' + team.map(function (u) {
      var owner = u.role === 'owner', prof = owner ? null : (TM_PROF[u.perfil || 'admin'] || TM_PROF.admin), n = tmPerms(u).length;
      var tags = '<span class="tm-role ' + (owner ? 'o' : prof.c) + '">' + esc(tmProfName(u)) + '</span>' + (u.active === false ? '<span class="tm-st off">Pausado</span>' : u.mustChange ? '<span class="tm-st wait">Ainda não entrou</span>' : '<span class="tm-st ok">Ativo</span>');
      return '<div class="tm-card' + (u.active === false ? ' paused' : '') + '"><div class="tm-top"><div class="avatar' + (owner ? ' own' : '') + '">' + esc(initials(u.name)) + '</div><div class="tm-who"><b>' + esc(u.name) + (u.me ? ' (você)' : '') + '</b><small>@' + esc(u.user) + ' · ' + (u.lastLogin ? 'último acesso ' + fmtDate(u.lastLogin) : 'nunca entrou') + '</small><div class="tm-tags">' + tags + '</div></div></div>' +
        '<p class="tm-areas">' + (owner ? 'Acesso total, incluindo Equipe e Segurança.' : 'Acessa ' + n + ' área' + (n === 1 ? '' : 's') + ': ' + esc(tmPerms(u).map(tabName).slice(0, 5).join(', ')) + (n > 5 ? ' e mais ' + (n - 5) : '')) + '</p>' +
        (owner ? '' : '<div class="tm-acts"><button class="btn btn-primary" data-tm-edit="' + esc(u.id) + '">Editar acesso</button><button class="btn btn-ghost" data-tm-view="' + esc(u.id) + '">Ver como</button>' +
          '<button class="btn btn-ghost" data-tm-pause="' + esc(u.id) + '">' + (u.active === false ? 'Reativar' : 'Pausar') + '</button><button class="btn btn-ghost" data-treset="' + esc(u.id) + '">Nova senha</button><button class="btn btn-ghost danger-btn" data-tdel="' + esc(u.id) + '">Remover</button></div>') + '</div>';
    }).join('') + '</div>';
    html += '<details class="tm-help"><summary>O que cada perfil pode fazer</summary><div class="tm-profs">' + Object.keys(TM_PROF).map(function (k) { var p = TM_PROF[k]; return '<div><span class="tm-role ' + p.c + '">' + p.n + '</span><p>' + p.d + '</p></div>'; }).join('') +
      '<div><span class="tm-role o">Dono</span><p>Tudo, incluindo a Equipe e o domínio oficial. É só você.</p></div></div><p class="hint">Depois de escolher o perfil, você pode ligar ou desligar cada área em “Editar acesso”.</p></details>';
    html += '<form class="panel form tm-form" id="teamForm" autocomplete="off"><strong id="tm-add">Adicionar pessoa</strong>' +
      '<div class="two"><div class="field"><label for="tm-name">Nome da pessoa</label><input id="tm-name" name="name" maxlength="60" required placeholder="Ex.: Ana Souza"></div>' +
      '<div class="field"><label for="tm-user">Usuário para entrar</label><input id="tm-user" name="user" maxlength="40" required spellcheck="false" autocapitalize="off" placeholder="ana.souza"></div></div>' +
      '<div class="two"><div class="field"><label for="tm-email">E-mail (opcional)</label><input id="tm-email" name="email" type="email" maxlength="120" placeholder="ana@email.com"></div>' +
      '<div class="field"><label for="tm-phone">WhatsApp (opcional)</label><input id="tm-phone" name="phone" inputmode="tel" maxlength="30" placeholder="(62) 9 0000-0000"></div></div>' +
      '<div class="field"><label>Perfil</label><div class="tm-pick">' + Object.keys(TM_PROF).map(function (k, i) { var p = TM_PROF[k]; return '<label class="tm-opt"><input type="radio" name="perfil" value="' + k + '"' + (k === 'editor' ? ' checked' : '') + '><span><b>' + p.n + '</b><small>' + p.d + '</small></span></label>'; }).join('') + '</div></div>' +
      '<div class="field"><label for="tm-pass">Senha provisória</label><div class="passrow"><input id="tm-pass" name="pass" value="' + genPass() + '" minlength="10" required spellcheck="false" autocapitalize="off"><button type="button" class="btn btn-ghost" data-genpass>Gerar outra</button></div>' +
      '<p class="hint">A pessoa troca por uma senha dela no primeiro acesso.</p></div>' +
      '<button class="btn btn-primary" type="submit">Adicionar à equipe</button></form>';
    html += '<div class="panel tm-log"><strong>Histórico de atividades</strong>' + (log.length ? '<ul>' + log.slice(0, 15).map(function (x) { return '<li><b>' + esc(x.who) + '</b> ' + esc(x.what) + '<small>' + fmtDate(x.t) + '</small></li>'; }).join('') + '</ul>' : '<p class="hint">As ações da equipe aparecem aqui: quem aprovou, publicou ou alterou o quê.</p>') +
      '<p class="hint">Na prévia, registra o que é feito neste aparelho (incluindo o modo “Ver como”). No portal publicado, registra as ações de cada pessoa da equipe.</p></div>';
    return html;
  }
  function tmEdit(id) {
    var u = (ST.team || []).find(function (x) { return x.id === id; }); if (!u) return;
    ST.tmEd = { id: id, perfil: u.perfil || 'admin', perms: tmPerms(u).slice(), name: u.name, email: u.email || '', phone: u.phone || '' };
    tmDraw();
  }
  function tmDraw() {
    var E = ST.tmEd;
    sheet.innerHTML = '<div class="sheet-box"><div class="sheet-head"><h2>Acesso de ' + esc(E.name) + '</h2><button class="icon-btn" data-sheetclose aria-label="Fechar">' + ico('close') + '</button></div><div class="form tm-ed">' +
      '<div class="two"><div class="field"><label for="te-name">Nome</label><input id="te-name" value="' + tmEsc(E.name) + '" maxlength="60"></div><div class="field"><label for="te-phone">WhatsApp</label><input id="te-phone" value="' + tmEsc(E.phone) + '" maxlength="30" inputmode="tel"></div></div>' +
      '<div class="field"><label for="te-email">E-mail</label><input id="te-email" type="email" value="' + tmEsc(E.email) + '" maxlength="120"></div>' +
      '<div class="field"><label>Perfil</label><div class="tm-seg">' + Object.keys(TM_PROF).map(function (k) { return '<button type="button" data-te-prof="' + k + '" aria-pressed="' + (E.perfil === k) + '">' + TM_PROF[k].n + '</button>'; }).join('') + '</div><p class="hint">' + esc(TM_PROF[E.perfil].d) + ' Trocar o perfil reinicia as áreas abaixo.</p></div>' +
      '<div class="field"><label>Áreas que pode acessar</label>' + TM_GROUPS.map(function (g) {
        return '<div class="tm-grp"><p>' + g[0] + '</p><div class="tm-ar">' + g[1].map(function (k) { var on = E.perms.indexOf(k) > -1; return '<label class="tm-arc' + (on ? '' : ' off') + '"><span class="pk-sw2"><input type="checkbox" role="switch" data-te-perm="' + k + '"' + (on ? ' checked' : '') + '><i></i></span><span>' + esc(tabName(k)) + '</span></label>'; }).join('') + '</div></div>';
      }).join('') + '<p class="hint">Visão geral e Segurança (trocar a própria senha) ficam sempre liberadas. Equipe e domínio oficial são só do dono.</p></div>' +
      '<button class="btn btn-primary btn-block" data-te-save>Salvar acesso</button></div></div>';
    sheet.hidden = false; document.body.style.overflow = 'hidden';
  }
  sheet.addEventListener('click', function (e) {
    var t = e.target.closest('[data-te-prof], [data-te-save]'); if (!t || !ST.tmEd) return;
    e.stopPropagation(); var E = ST.tmEd;
    E.name = ($('#te-name') || {}).value || E.name; E.email = ($('#te-email') || {}).value || ''; E.phone = ($('#te-phone') || {}).value || '';
    if (t.hasAttribute('data-te-prof')) { E.perfil = t.getAttribute('data-te-prof'); E.perms = TM_PROF[E.perfil].p.slice(); tmDraw(); return; }
    t.disabled = true;
    api({ action: 'team_update', id: E.id, name: E.name, email: E.email, phone: E.phone, perfil: E.perfil, perms: JSON.stringify(E.perms) }).then(function (j) { toast(j.msg); ST.tmEd = null; closeSheet(); render(); }).catch(function (er) { t.disabled = false; toast(er.message, true); });
  }, true);
  sheet.addEventListener('change', function (e) {
    var t = e.target; if (!t.hasAttribute('data-te-perm') || !ST.tmEd) return;
    e.stopPropagation(); var k = t.getAttribute('data-te-perm'), P = ST.tmEd.perms;
    if (t.checked && P.indexOf(k) < 0) P.push(k); if (!t.checked) ST.tmEd.perms = P.filter(function (x) { return x !== k; });
    t.closest('.tm-arc').classList.toggle('off', !t.checked);
  }, true);
  work.addEventListener('click', function (e) {
    var t;
    if ((t = e.target.closest('[data-tm-add]'))) { e.preventDefault(); var f = $('#teamForm'); if (f) { f.scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(function () { var n = $('#tm-name'); if (n) n.focus(); }, 400); } return; }
    if ((t = e.target.closest('[data-tm-edit]'))) { tmEdit(t.getAttribute('data-tm-edit')); return; }
    if ((t = e.target.closest('[data-tm-view]'))) {
      var u = (ST.team || []).find(function (x) { return x.id === t.getAttribute('data-tm-view'); }); if (!u) return;
      ST.viewAs = u; ST.tab = 'inicio'; render(); window.scrollTo(0, 0); toast('Agora você vê o painel como ' + u.name + '.'); return;
    }
    if ((t = e.target.closest('[data-tm-pause]'))) {
      var u2 = (ST.team || []).find(function (x) { return x.id === t.getAttribute('data-tm-pause'); }); if (!u2) return;
      api({ action: 'team_update', id: u2.id, active: u2.active === false ? '1' : '0' }).then(function (j) { toast(j.msg); render(); }).catch(function (er) { toast(er.message, true); }); return;
    }
    if (e.target.closest('[data-va-exit]')) { ST.viewAs = null; ST.tab = 'team'; render(); window.scrollTo(0, 0); }
  });

  /* ---------- Assistente IA ---------- */
  ST.ai = { tool: 'perguntar', q: '', ans: '', busy: false, com: null, comIn: { cli: '', seg: '', verba: '', obj: 'Ser conhecido na região' }, prodId: '', prodOut: '', prodKind: '', vs: null };
  var RO_TXT = 'REGRA DE OURO DO PORTAL (obrigatória): não plagie notícias, textos ou trechos de outros portais, jornais e jornalistas, escreva com palavras próprias; sempre dê crédito às fontes; não invente informações e não delire: se não tiver certeza ou o dado não existir, diga isso claramente.\n\n';
  function aiSample() { return (window.claude && window.claude.use ? window.claude.use('sample') : Promise.resolve(null)).then(function (s) { if (!s) throw { code: 'unavailable' }; var w = function (p, o) { return s(RO_TXT + p, o); }; w.json = function (p, o) { return s.json(RO_TXT + p, o); }; return w; }); }
  function aiErr(er) {
    var c = er && er.code;
    toast(c === 'not_granted' ? 'Sem permissão para usar o Claude nesta página. Toque de novo e permita.' : c === 'rate_limited' ? 'Muitos pedidos seguidos. Espere um pouco e tente de novo.' : c === 'unavailable' ? 'O assistente só funciona com a página aberta no Claude.' : 'O assistente não conseguiu responder agora. Tente de novo.', true);
  }
  function aiPend() {
    var c = ST.content, rows = [];
    var dr = pendDep('rd'), drb = pendDep('bm');
    var plv = (c.news || []).filter(function (n) { return n.plantao && !n.video && !n.vfile; }).length;
    var cm = typeof pendCount === 'function' ? pendCount() : 0, ms = (ST.messages || []).filter(function (m) { return !m.read; }).length;
    var vs = (ST.messages || []).filter(function (m) { return /Você no Studio/.test(m.subject || '') && !m.read; }).length;
    if (canSee('redacao')) rows.push([dr, 'matéria' + (dr === 1 ? '' : 's') + ' para aprovar na Redação', 'redacao', 'pen']);
    if (canSee('brasilia')) rows.push([drb, 'matéria' + (drb === 1 ? '' : 's') + ' para aprovar em Brasília e Mundo', 'brasilia', 'globe']);
    if (canSee('plantao')) rows.push([plv, 'notícia' + (plv === 1 ? '' : 's') + ' do Plantão sem vídeo', 'plantao', 'bolt']);
    if (canSee('aovivo')) rows.push([cm, 'comentário' + (cm === 1 ? '' : 's') + ' esperando aprovação no Ao vivo', 'aovivo', 'live']);
    if (canSee('aovivo')) { var spA = spAlerts(ST.content || {}).length; if (spA) rows.push([spA, 'contrato' + (spA === 1 ? '' : 's') + ' do STUDIO + vencendo ou vencido' + (spA === 1 ? '' : 's') + ' (TV ao vivo)', 'aovivo', 'live']); }
    if (canSee('messages')) rows.push([ms, 'mensage' + (ms === 1 ? 'm' : 'ns') + ' não lida' + (ms === 1 ? '' : 's') + (vs ? ' (' + vs + ' do Você no Studio)' : ''), 'messages', 'mail']);
    if (canSee('anunciantes')) { var ctv = ctList().filter(function (x) { return x.st === 'soon' || x.st === 'exp'; }); rows.unshift([ctv.length, ctv.length === 1 ? 'anúncio com contrato vencendo ou vencido: ' + ctv[0].adv + ' (' + ctv[0].label + ')' : 'anúncios com contrato vencendo em até 5 dias ou vencidos', 'anunciantes', 'ads']); }
    if (canSee('anunciantes')) { var na = (c.advertisers || []).length, nc = (c.commercials || []).length; rows.push([-1, na + ' anunciante' + (na === 1 ? '' : 's') + ' e ' + nc + ' comercia' + (nc === 1 ? 'l' : 'is') + ' cadastrados', 'anunciantes', 'ads']); }
    if (canSee('producao')) { var nr = (c.prodRots || []).length; rows.push([-1, nr + ' roteiro' + (nr === 1 ? '' : 's') + ' criados na Produção', 'producao', 'clap']); }
    return rows;
  }
  function aiTools() {
    return [['perguntar', 'Perguntar', 'Respostas com os dados do portal', true], ['comercial', 'Comercial', 'Pacote ideal e mensagem para o cliente', canSee('anunciantes') || canSee('pacotes')], ['producao', 'Produção', 'Ficha do convidado e perguntas extras', canSee('producao')], ['voce', 'Você no Studio', 'Organiza as mensagens do público', canSee('messages')]].filter(function (x) { return x[3]; });
  }
  function renderAssist() {
    var A = ST.ai, tools = aiTools(); if (!tools.some(function (x) { return x[0] === A.tool; })) A.tool = tools[0][0];
    var now = new Date(), hr = now.getHours(), hi = hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite';
    var rows = aiPend(), todo = rows.filter(function (r) { return r[0] > 0; });
    var h = '<div class="work-head"><h1>Assistente IA</h1></div><p class="work-lead">Ele prepara, resume e sugere. Nada é publicado, enviado ou aprovado sem você.</p>';
    h += '<div class="ai-sum"><div class="ai-sumh"><span class="ai-ic">' + ico('spark') + '</span><div><b>' + hi + (ST.viewAs ? ', ' + esc(String(ST.viewAs.name).split(' ')[0]) : '') + '!</b><small>Resumo de ' + now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) + '</small></div></div>' +
      (todo.length ? '<p class="ai-lead">Você tem <b>' + todo.length + ' ' + (todo.length === 1 ? 'coisa' : 'coisas') + '</b> para olhar hoje:</p>' : '<p class="ai-lead">Tudo em dia por aqui.</p>') +
      '<div class="ai-rows">' + rows.map(function (r) { var pend = r[0] > 0, info = r[0] < 0; return '<button class="ai-row' + (pend ? ' pend' : info ? ' info' : ' ok') + '" data-tab-go="' + r[2] + '">' + ico(r[3]) + '<span>' + (info ? '' : '<b>' + r[0] + '</b> ') + esc(r[1]) + '</span><i>' + (pend ? 'Resolver ›' : '›') + '</i></button>'; }).join('') + '</div>' + tkBlock() + tkEndBlock() + '</div>' + agMonitor();
    setTimeout(tkMarkSeen, 0);
    h += '<div class="ai-tools" role="tablist">' + tools.map(function (x) { return '<button role="tab" data-ai-tool="' + x[0] + '" aria-selected="' + (A.tool === x[0]) + '"><b>' + x[1] + '</b><small>' + x[2] + '</small></button>'; }).join('') + '</div>';
    h += '<div class="ai-panel">' + (A.tool === 'perguntar' ? aiAsk() : A.tool === 'comercial' ? aiCom() : A.tool === 'producao' ? aiProd() : aiVoce()) + '</div>';
    return h;
  }
  function aiBusy(txt) { return '<div class="pr-busy"><span class="typing"><i></i><i></i><i></i></span><b>' + esc(txt) + '</b></div>'; }
  function aiOut(txt) { return '<div class="ai-out"><div class="ai-txt">' + esc(txt) + '</div><div class="ai-oa"><button class="btn btn-ghost" data-ai-copy>Copiar</button></div></div>'; }
  /* perguntar */
  function aiAsk() {
    var A = ST.ai, chips = [];
    if (canSee('anunciantes')) chips.push('Qual comercial teve mais cliques?');
    if (canSee('news')) chips.push('Quais notícias de Saúde eu publiquei?');
    if (canSee('redacao')) chips.push('O que está parado na Redação?');
    if (canSee('anunciantes')) chips.push('Quais anunciantes estão com contrato ativo?');
    if (canSee('aovivo')) chips.push('Qual programa está no ar agora?');
    return '<h2>Pergunte em linguagem simples</h2><p class="hint">O assistente responde só com os dados do portal' + (ST.viewAs ? ' que esta pessoa pode ver' : '') + '. Se a informação não estiver aqui, ele avisa.</p>' +
      '<div class="ai-chips">' + chips.map(function (c) { return '<button data-ai-chip>' + esc(c) + '</button>'; }).join('') + '</div>' +
      '<div class="ai-ask"><textarea id="ai-q" rows="2" maxlength="400" placeholder="Ex.: Quantas matérias de Política publiquei esta semana?">' + esc(A.q) + '</textarea><button class="btn btn-primary" data-ai-ask' + (A.busy ? ' disabled' : '') + '>Perguntar</button></div>' +
      (A.busy && A.tool === 'perguntar' && !A.ans ? aiBusy('Consultando os dados do portal…') : '') + (A.ans ? aiOut(A.ans) : '');
  }
  function aiSnap() {
    var c = ST.content, o = { hoje: new Date().toLocaleString('pt-BR'), visualizando_como: ST.viewAs ? ST.viewAs.name : 'dono' };
    var st = {}; try { st = JSON.parse(localStorage.getItem('tvs_adstats') || '{}') || {}; } catch (e) {}
    var d = function (t) { return t ? new Date(t * 1000).toLocaleString('pt-BR') : ''; };
    if (canSee('news')) o.noticias = (c.news || []).slice(0, 60).map(function (n) { return { titulo: n.title, editoria: n.ed, publicada: d(n.created), plantao: !!n.plantao, publicidade: !!n.sponsored, video: !!(n.video || n.vfile) }; });
    if (canSee('redacao')) o.redacao_fila = (c.drafts || []).map(function (x) { return { departamento: bmOf(x) ? 'Brasília e Mundo' : 'Redação', titulo: x.title, editoria: x.ed, plantao: !!x.plantao, texto_aprovado: !!x.textoOk, imagem_escolhida: !!x.imgChoice, arte_aprovada: !!x.arteOk }; });
    if (canSee('anunciantes')) {
      o.anunciantes = (c.advertisers || []).map(function (a) { return { nome: a.name, id: a.id }; });
      o.comerciais = (c.commercials || []).map(function (it) { var s2 = st[it.id] || {}, v = 0, k = 0; Object.keys(s2).forEach(function (p) { v += s2[p].v || 0; k += s2[p].c || 0; }); return { titulo: it.title, anunciante: (c.advertisers || []).filter(function (a) { return a.id === it.advId; }).map(function (a) { return a.name; })[0] || 'sem anunciante', espacos: ['tv', 'news', 'art', 'live'].filter(function (p) { return it['pl_' + p] === '1' || (p === 'tv' && it.pl_tv === undefined); }), visualizacoes: v, cliques: k }; });
      o.materias_publicitarias = (c.news || []).filter(function (n) { return n.sponsored; }).map(function (n) { return { titulo: n.title, anunciante: (c.advertisers || []).filter(function (a) { return a.id === n.advId; }).map(function (a) { return a.name; })[0] || '', leituras: ((st[n.id] || {}).materia || {}).v || 0 }; });
    }
    if (canSee('aovivo')) { o.grade_hoje = (typeof gradeToday === 'function' ? [] : []); o.comentarios_pendentes = typeof pendCount === 'function' ? pendCount() : 0; o.grade_semana = c.gradeWeek || null; }
    if (canSee('programs')) o.programas = (c.programs || []).map(function (p) { return { nome: p.title, descricao: p.description }; });
    if (canSee('producao')) o.roteiros = (c.prodRots || []).map(function (r) { return { titulo: r.titulo, tema: r.tema, subtema: r.sub, formato: r.fmt }; });
    if (canSee('messages')) o.mensagens = (ST.messages || []).slice(0, 30).map(function (m) { return { de: m.name, assunto: m.subject, lida: !!m.read, data: d(m.date) }; });
    if (canSee('pacotes')) { var P = (ST.pkD && ST.pkD.pacotes) || c.propPacotes || PK_DEF; o.pacotes = (P.packs || []).map(function (p) { return { nome: p.name, valor: p.price, itens: p.items }; }); }
    return JSON.stringify(o);
  }
  function aiAskRun() {
    var A = ST.ai; A.q = (($('#ai-q') || {}).value || '').trim(); if (!A.q) { toast('Escreva sua pergunta.', true); return; }
    A.busy = true; A.ans = ''; render();
    var prompt = 'Você é o assistente do painel do portal da Televisão Studio (TV digital de Goiás). Responda em português do Brasil, de forma curta e direta (até 8 linhas), usando SOMENTE os dados abaixo. Não invente nada. Se a resposta não estiver nos dados, diga claramente que não encontrou essa informação no portal e sugira onde olhar no painel. Não use markdown com asteriscos; use frases e, se precisar, listas com hífen.\n\nDADOS DO PORTAL (JSON):\n' + aiSnap() + '\n\nPERGUNTA: ' + A.q;
    aiSample().then(function (s) {
      return s(prompt, { modelTier: 'default', cache: false, onText: function (p) { A.ans = p.text; var el = work.querySelector('.ai-txt'); if (el) el.textContent = p.text; else if (ST.tab === 'assistente') render(); } });
    }).then(function (r) { A.ans = (r && r.text) || A.ans; }).catch(aiErr).then(function () { A.busy = false; if (ST.tab === 'assistente') render(); });
  }
  /* comercial */
  function aiCom() {
    var A = ST.ai, I = A.comIn, R = A.com;
    var h = '<h2>Assistente comercial</h2><p class="hint">Descreva o cliente: ele sugere o pacote certo com os seus preços e escreve a mensagem de WhatsApp.</p>' +
      '<div class="ai-form"><div class="two"><div class="field"><label for="ai-cli">Nome do cliente</label><input id="ai-cli" maxlength="80" value="' + tmEsc(I.cli) + '" placeholder="Ex.: Clínica Bem Estar"></div>' +
      '<div class="field"><label for="ai-verba">Verba mensal (opcional)</label><input id="ai-verba" inputmode="numeric" maxlength="12" value="' + tmEsc(I.verba) + '" placeholder="Ex.: 2000"></div></div>' +
      '<div class="field"><label for="ai-seg">Sobre o cliente</label><textarea id="ai-seg" rows="2" maxlength="500" placeholder="Ex.: clínica de estética em Goiânia, público feminino, quer divulgar um tratamento novo">' + esc(I.seg) + '</textarea></div>' +
      '<div class="field"><label for="ai-obj">Objetivo principal</label><select id="ai-obj">' + ['Ser conhecido na região', 'Vender mais e divulgar promoções', 'Lançar um produto ou serviço', 'Fortalecer a marca e a confiança'].map(function (o) { return '<option' + (I.obj === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></div>' +
      '<button class="btn btn-primary" data-ai-com' + (A.busy ? ' disabled' : '') + '>Sugerir pacote</button></div>';
    if (A.busy && A.tool === 'comercial') h += aiBusy('Analisando o perfil do cliente e os seus pacotes…');
    if (R) {
      h += '<div class="ai-res"><div class="ai-pk"><small>Pacote sugerido</small><b>' + esc(R.pacote || '') + '</b>' + (R.total_mensal ? '<span>' + esc(R.total_mensal) + '</span>' : '') + '</div>' +
        (R.resumo ? '<p>' + esc(R.resumo) + '</p>' : '') + ((R.motivos || []).length ? '<ul class="ai-ul">' + R.motivos.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>' : '') +
        ((R.extras || []).length ? '<p class="ai-sub">Avulsos sugeridos</p><ul class="ai-ul">' + R.extras.map(function (x) { return '<li>' + esc(x.servico || x) + (x.valor ? ' · ' + esc(x.valor) : '') + '</li>'; }).join('') + '</ul>' : '') +
        (R.observacao ? '<p class="hint">' + esc(R.observacao) + '</p>' : '') +
        '<div class="ai-acts"><button class="btn btn-primary" data-ai-useprop>Usar na proposta</button></div>' +
        '<p class="ai-sub">Mensagem para enviar a proposta</p>' + aiMsg(R.whatsapp) + (R.followup ? '<p class="ai-sub">Follow-up (2 ou 3 dias depois)</p>' + aiMsg(R.followup) : '') + '</div>';
    }
    return h;
  }
  function aiMsg(t) { return '<div class="ai-out"><div class="ai-txt">' + esc(t || '') + '</div><div class="ai-oa"><button class="btn btn-ghost" data-ai-copy>Copiar</button><a class="btn btn-ghost" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(t || '') + '">Abrir no WhatsApp</a></div></div>'; }
  function aiComRun() {
    var A = ST.ai, I = A.comIn; I.cli = ($('#ai-cli') || {}).value || ''; I.verba = ($('#ai-verba') || {}).value || ''; I.seg = ($('#ai-seg') || {}).value || ''; I.obj = ($('#ai-obj') || {}).value || I.obj;
    if (!I.seg.trim() && !I.cli.trim()) { toast('Conte um pouco sobre o cliente.', true); return; }
    var P = pkDraft().pacotes;
    var prompt = 'Você é o consultor comercial da Televisão Studio, produtora de conteúdo e TV digital de Goiás. Sugira o melhor pacote para o cliente usando SOMENTE os pacotes e preços abaixo (não invente preços, serviços, números de audiência nem resultados garantidos).\n\nPACOTES: ' + JSON.stringify(P.packs.map(function (p) { return { nome: p.name, valor: p.price, periodo: p.per, itens: p.items }; })) + '\nSERVIÇOS AVULSOS: ' + JSON.stringify(P.extras.map(function (x) { return { servico: x[0], valor: x[1], obs: x[2] }; })) +
      '\n\nCLIENTE: ' + (I.cli || '(sem nome)') + '\nSOBRE: ' + I.seg + '\nVERBA MENSAL: ' + (I.verba ? 'R$ ' + I.verba : 'não informada') + '\nOBJETIVO: ' + I.obj +
      '\n\nRegras: respeite a verba quando informada (se nenhum pacote couber, sugira avulsos que caibam e diga isso); linguagem simples; para clientes da área da saúde ou advocacia, lembre na observação que o conteúdo segue as regras do conselho profissional (CFM ou OAB). A mensagem de WhatsApp é curta (até 6 linhas), cordial, em nome da equipe comercial da Televisão Studio, sem emojis em excesso, convidando para conversar e avisando que a proposta segue em PDF.\n' +
      'Responda SOMENTE com JSON válido: {"pacote":"nome do pacote ou Personalizado","total_mensal":"R$ ...","resumo":"1 frase","motivos":["até 3"],"extras":[{"servico":"","valor":"R$ ..."}],"observacao":"","whatsapp":"","followup":""}';
    A.busy = true; A.com = null; render();
    aiSample().then(function (s) { return s.json(prompt, { modelTier: 'default', cache: false }); }).then(function (v) { if (!v || !v.pacote) throw { code: 'bad' }; A.com = v; }).catch(aiErr).then(function () { A.busy = false; if (ST.tab === 'assistente') render(); });
  }
  /* produção */
  function aiProd() {
    var A = ST.ai, D = prData(), all = D.rots.concat(PR_EX);
    if (!A.prodId && all.length) A.prodId = all[0].id;
    return '<h2>Ajuda na produção</h2><p class="hint">Escolha um roteiro: o assistente prepara a ficha do convidado ou sugere perguntas que ainda não estão no roteiro.</p>' +
      '<div class="ai-form"><div class="field"><label for="ai-rot">Roteiro</label><select id="ai-rot">' + all.map(function (r) { return '<option value="' + esc(r.id) + '"' + (A.prodId === r.id ? ' selected' : '') + '>' + esc(r.titulo) + (r.ex ? ' (exemplo)' : '') + '</option>'; }).join('') + '</select></div>' +
      '<div class="ai-acts"><button class="btn btn-primary" data-ai-prod="ficha"' + (A.busy ? ' disabled' : '') + '>Ficha do convidado</button><button class="btn btn-ghost" data-ai-prod="perguntas"' + (A.busy ? ' disabled' : '') + '>Perguntas extras</button></div></div>' +
      (A.busy && A.tool === 'producao' && !A.prodOut ? aiBusy(A.prodKind === 'ficha' ? 'Montando a ficha do convidado…' : 'Pensando em perguntas novas…') : '') +
      (A.prodOut ? '<p class="ai-sub">' + (A.prodKind === 'ficha' ? 'Ficha do convidado' : 'Perguntas extras') + '</p>' + aiOut(A.prodOut) : '');
  }
  function aiProdRun(kind) {
    var A = ST.ai; A.prodId = ($('#ai-rot') || {}).value || A.prodId; var r = prFind(A.prodId); if (!r) return;
    A.prodKind = kind; A.prodOut = ''; A.busy = true; render();
    var base = 'Você é da equipe de produção da Televisão Studio. Use o roteiro abaixo. Não invente nomes de pessoas, dados, estudos nem fatos; o convidado é descrito só pelo perfil. Português do Brasil, texto simples, sem asteriscos de markdown; use títulos curtos em maiúsculas e listas com hífen.\n\nROTEIRO (JSON): ' + JSON.stringify({ titulo: r.titulo, tema: r.tema, subtema: r.sub, formato: r.fmt, duracao: r.dur, blocos: r.blocos, convidados: (r.producao || {}).convidados, mitos: (r.mitos || []).map(function (m) { return m.afirmacao; }), cuidados: r.cuidados }) + '\n\n';
    var ask = kind === 'ficha' ? 'Monte a FICHA DO CONVIDADO para a produção preencher: dados a coletar (nome, formação, registro profissional quando houver — ex.: CRM e RQE, OAB — para conferir), mini-bio de 3 linhas para o apresentador ler (com espaços em branco para preencher, sem inventar), temas que o convidado deve dominar neste roteiro, o que evitar dizer no ar (regras do conselho profissional da área), autorização de uso de imagem e checklist para o dia da gravação (horário, roupa, materiais, teste de microfone).' : 'Sugira 8 PERGUNTAS EXTRAS que ainda NÃO estão no roteiro, na ordem em que fariam sentido, cada uma com uma linha "Por que perguntar". Evite perguntas que peçam promessa de resultado ou orientação individual.';
    aiSample().then(function (s) { return s(base + ask, { modelTier: 'default', cache: false, onText: function (p) { A.prodOut = p.text; var el = work.querySelector('.ai-txt'); if (el) el.textContent = p.text; else if (ST.tab === 'assistente') render(); } }); })
      .then(function (x) { A.prodOut = (x && x.text) || A.prodOut; }).catch(aiErr).then(function () { A.busy = false; if (ST.tab === 'assistente') render(); });
  }
  /* você no studio */
  function aiVoce() {
    var A = ST.ai, msgs = (ST.messages || []), vs = msgs.filter(function (m) { return /Você no Studio/.test(m.subject || ''); });
    var list = vs.length ? vs : msgs;
    var h = '<h2>Você no Studio</h2><p class="hint">O assistente lê as mensagens que o público mandou pelo site, separa por tipo e destaca as que podem virar pauta. Você decide o que fazer.</p>' +
      '<div class="ai-acts"><button class="btn btn-primary" data-ai-vs' + (A.busy || !list.length ? ' disabled' : '') + '>Organizar ' + list.length + ' mensage' + (list.length === 1 ? 'm' : 'ns') + '</button><button class="btn btn-ghost" data-tab-go="messages">Ver todas as mensagens</button></div>';
    if (!list.length) return h + '<div class="empty"><strong>Nenhuma mensagem ainda</strong>As pautas enviadas pelo formulário “Você no Studio” aparecem aqui.</div>';
    if (A.busy && A.tool === 'voce') h += aiBusy('Lendo e organizando as mensagens…');
    if (A.vs) {
      var order = { 'Pauta': 0, 'Pedido ou dúvida': 1, 'Reclamação': 2, 'Elogio': 3, 'Spam': 4 }, res = A.vs.slice().sort(function (a, b) { return (order[a.categoria] || 9) - (order[b.categoria] || 9); });
      h += '<div class="vs-list">' + res.map(function (x) {
        var m = msgs.find(function (y) { return y.id === x.id; }) || {}, d = String(m.phone || '').replace(/\D/g, ''); if (d && d.length <= 11) d = '55' + d;
        var cat = x.categoria || '', cls = cat === 'Pauta' ? 'p' : cat === 'Spam' ? 's' : cat === 'Reclamação' ? 'r' : cat === 'Elogio' ? 'e' : 'd';
        return '<div class="vs-card ' + cls + '"><div class="vs-h"><span class="vs-cat ' + cls + '">' + esc(cat) + '</span>' + (x.prioridade ? '<span class="vs-pr">Prioridade ' + esc(String(x.prioridade).toLowerCase()) + '</span>' : '') + '<small>' + esc(m.name || '') + (m.date ? ' · ' + fmtDate(m.date) : '') + '</small></div>' +
          '<p class="vs-msg">“' + esc(String(m.message || '').slice(0, 220)) + (String(m.message || '').length > 220 ? '…' : '') + '”</p>' +
          (x.resumo ? '<p><b>Resumo:</b> ' + esc(x.resumo) + '</p>' : '') + (x.pauta ? '<p class="vs-pauta"><b>Pauta sugerida:</b> ' + esc(x.pauta) + '</p>' : '') + (x.proximo_passo ? '<p class="hint">Próximo passo: ' + esc(x.proximo_passo) + '</p>' : '') +
          '<div class="ai-acts">' + (d ? '<a class="btn btn-ghost" target="_blank" rel="noopener" href="https://wa.me/' + d + '?text=' + encodeURIComponent('Olá, ' + (m.name || '') + '! Aqui é da Televisão Studio. Recebemos sua mensagem pelo Você no Studio.') + '">Responder no WhatsApp</a>' : '') +
          (x.pauta && canSee('producao') ? '<button class="btn btn-ghost" data-ai-topauta="' + esc(x.id) + '">Levar para a Produção</button>' : '') + '</div></div>';
      }).join('') + '</div>';
    }
    return h;
  }
  function aiVoceRun() {
    var A = ST.ai, msgs = (ST.messages || []), vs = msgs.filter(function (m) { return /Você no Studio/.test(m.subject || ''); }), list = (vs.length ? vs : msgs).slice(0, 25);
    var prompt = 'Você ajuda a redação da Televisão Studio (TV digital de Goiás) a organizar mensagens do público enviadas pelo site. Para cada mensagem, classifique e resuma SEM inventar nada além do que está escrito. Não repita dados pessoais (telefone, e-mail) no resumo.\n' +
      'Categorias: "Pauta" (fato ou sugestão que pode virar reportagem), "Pedido ou dúvida", "Reclamação", "Elogio", "Spam". Prioridade: "Alta" (urgente, segurança, interesse de muita gente), "Média" ou "Baixa".\n' +
      'MENSAGENS (JSON): ' + JSON.stringify(list.map(function (m) { return { id: m.id, assunto: m.subject, mensagem: m.message }; })) +
      '\nResponda SOMENTE com JSON válido: [{"id":"","categoria":"","prioridade":"","resumo":"1 frase","pauta":"título de pauta, só quando a categoria for Pauta; senão vazio","proximo_passo":"1 frase"}]';
    A.busy = true; A.vs = null; render();
    aiSample().then(function (s) { return s.json(prompt, { modelTier: 'default', cache: false }); }).then(function (v) { if (!Array.isArray(v)) throw { code: 'bad' }; A.vs = v; }).catch(aiErr).then(function () { A.busy = false; if (ST.tab === 'assistente') render(); });
  }
  work.addEventListener('click', function (e) {
    var t, A = ST.ai;
    if ((t = e.target.closest('[data-ai-tool]'))) { A.tool = t.getAttribute('data-ai-tool'); render(); return; }
    if ((t = e.target.closest('[data-ai-chip]'))) { var q = $('#ai-q'); if (q) { q.value = t.textContent; } aiAskRun(); return; }
    if (e.target.closest('[data-ai-ask]')) { aiAskRun(); return; }
    if (e.target.closest('[data-ai-com]')) { aiComRun(); return; }
    if ((t = e.target.closest('[data-ai-prod]'))) { aiProdRun(t.getAttribute('data-ai-prod')); return; }
    if (e.target.closest('[data-ai-vs]')) { aiVoceRun(); return; }
    if ((t = e.target.closest('[data-ai-copy]'))) {
      var box = t.closest('.ai-out').querySelector('.ai-txt'), txt = box ? box.textContent : '';
      try { navigator.clipboard.writeText(txt).then(function () { toast('Texto copiado.'); }, function () { toast('Selecione o texto e copie pelo menu do aparelho.'); }); } catch (er) { toast('Selecione o texto e copie pelo menu do aparelho.'); }
      return;
    }
    if (e.target.closest('[data-ai-useprop]')) {
      var R = A.com, P = pkDraft().pacotes; if (!R) return;
      if (A.comIn.cli) P.client = A.comIn.cli;
      var nm = String(R.pacote || '').toLowerCase(); P.packs.forEach(function (p) { if (nm.indexOf(String(p.name).toLowerCase()) > -1) { P.packs.forEach(function (q2) { q2.hl = false; }); p.hl = true; } });
      ST.pkDirty = true; ST.pk = 'pacotes'; ST.tab = 'pacotes'; render(); window.scrollTo(0, 0); toast('Proposta preenchida para ' + (A.comIn.cli || 'o cliente') + '. Confira e baixe o PDF.'); return;
    }
    if ((t = e.target.closest('[data-ai-topauta]'))) {
      var x = (A.vs || []).find(function (y) { return y.id === t.getAttribute('data-ai-topauta'); }); if (!x) return;
      ST.pr.sub = x.pauta; ST.tab = 'producao'; render(); window.scrollTo(0, 0); toast('Pauta levada para a Produção. Escolha o tema e crie o roteiro.');
    }
  });

  /* ---------- Tarefas do dia, relatório do fim do dia e monitor dos agentes ---------- */
  var TK_DEF = [
    { id: 'tk1', t: 'Revisar e aprovar as matérias da Redação', who: 'editor', tab: 'redacao', ate: '10:00' },
    { id: 'tk2', t: 'Conferir o Plantão e colocar vídeo nas notícias urgentes', who: 'editor', tab: 'plantao', ate: '12:00' },
    { id: 'tk3', t: 'Conferir a grade do dia e a enquete do Ao vivo', who: 'moderador', tab: 'aovivo', ate: '09:00' },
    { id: 'tk4', t: 'Moderar os comentários do Ao vivo', who: 'moderador', tab: 'aovivo', ate: '18:00' },
    { id: 'tk5', t: 'Responder mensagens e pautas do Você no Studio', who: 'editor', tab: 'messages', ate: '17:00' },
    { id: 'tk6', t: 'Publicar os Stories do dia', who: 'producao', tab: 'stories', ate: '11:00' },
    { id: 'tk7', t: 'Revisar os roteiros da Produção', who: 'producao', tab: 'producao', ate: '16:00' },
    { id: 'tk8', t: 'Conferir os comerciais no ar e os anunciantes', who: 'comercial', tab: 'anunciantes', ate: '10:00' },
    { id: 'tk9', t: 'Enviar e acompanhar as propostas comerciais', who: 'comercial', tab: 'pacotes', ate: '17:00' },
    { id: 'tk10', t: 'Olhar o Dashboard e o resumo do dia', who: 'dono', tab: 'metrics', ate: '19:00' }
  ];
  function tkDay(off) { var d = new Date(Date.now() + (off || 0) * 86400000); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function tkData() { var c = ST.content; return { list: c.tasks || TK_DEF, done: c.tasksDone || {}, cfg: c.taskCfg || { hora: '20:00' } }; }
  function tkSave(d) { return api({ action: 'tasks_save', data: JSON.stringify(d) }); }
  function tkWhoName(k) {
    if (k === 'dono') return 'Dono';
    var u = (ST.team || []).find(function (x) { return x.id === k; }); if (u) return u.name;
    return (TM_PROF[k] || {}).n || k;
  }
  function tkPeople(k) {
    if (k === 'dono') return (ST.team || []).filter(function (u) { return u.role === 'owner'; });
    var u = (ST.team || []).find(function (x) { return x.id === k; }); if (u) return [u];
    return (ST.team || []).filter(function (x) { return x.role !== 'owner' && x.active !== false && (x.perfil || 'admin') === k; });
  }
  function tkMine(tk) {
    if (!ST.viewAs) return true;
    var v = ST.viewAs; return tk.who === v.id || tk.who === (v.perfil || 'admin');
  }
  function tkAfter(h) { var p = String(h || '20:00').split(':'), d = new Date(); return d.getHours() * 60 + d.getMinutes() >= (+p[0] || 0) * 60 + (+p[1] || 0); }
  function tkLate(tk) { return tk.ate && tkAfter(tk.ate); }
  function tkPendingOf(day) { var D = tkData(), dn = D.done[day] || {}; return D.list.filter(function (tk) { return !dn[tk.id]; }); }
  function tkBlock() {
    var D = tkData(), day = tkDay(0), dn = D.done[day] || {}, list = D.list.filter(tkMine), nd = list.filter(function (tk) { return dn[tk.id]; }).length, pct = list.length ? Math.round(nd / list.length * 100) : 0;
    var h = '<div class="tk"><div class="tk-h"><b>Tarefas do dia</b><span>' + nd + ' de ' + list.length + ' concluídas</span></div><div class="tk-bar"><i style="width:' + pct + '%"></i></div>';
    h += '<ul class="tk-list">' + list.map(function (tk) {
      var d = dn[tk.id], late = !d && tkLate(tk);
      return '<li class="tk-it' + (d ? ' done' : late ? ' late' : '') + '"><label class="tk-ck"><input type="checkbox" data-tk="' + esc(tk.id) + '"' + (d ? ' checked' : '') + ' aria-label="Marcar como concluída"><i></i></label>' +
        '<div class="tk-tx"><span class="tk-t">' + esc(tk.t) + '</span><span class="tk-m"><span class="tk-who">' + esc(tkWhoName(tk.who)) + '</span>' + (tk.ate ? '<span>até ' + esc(tk.ate) + '</span>' : '') +
        (d ? '<span class="tk-ok">✓ Concluída · ' + esc(d.by) + ' às ' + esc(d.h) + '</span>' : late ? '<span class="tk-late">Atrasada</span>' : '') + '</span></div>' +
        (tk.tab && canSee(tk.tab) ? '<button class="tk-go" data-tab-go="' + esc(tk.tab) + '" aria-label="Abrir ' + esc(tabName(tk.tab)) + '">›</button>' : '') + '</li>';
    }).join('') + '</ul>';
    if (!ST.viewAs && isOwner()) h += '<button class="lnk tk-edit" data-tk-manage>Editar tarefas e responsáveis</button>';
    return h + '</div>';
  }
  function tkReport(day, title) {
    var pend = tkPendingOf(day), byWho = {};
    pend.forEach(function (tk) { (byWho[tk.who] = byWho[tk.who] || []).push(tk); });
    var keys = Object.keys(byWho);
    var h = '<div class="tk-rep"><div class="tk-rh"><b>' + title + '</b><span>' + (pend.length ? pend.length + ' tarefa' + (pend.length === 1 ? '' : 's') + ' pendente' + (pend.length === 1 ? '' : 's') : 'Tudo concluído') + '</span></div>';
    if (!pend.length) return h + '<p class="tk-allok">✓ A equipe cumpriu todas as tarefas.</p></div>';
    h += keys.map(function (k) {
      var ppl = tkPeople(k), names = ppl.map(function (u) { return u.name; }).join(', ');
      var msg = 'Olá' + (ppl.length === 1 ? ', ' + String(ppl[0].name).split(' ')[0] : '') + '! Ficaram pendentes no painel da Televisão Studio (' + day.split('-').reverse().join('/') + '):\n' + byWho[k].map(function (tk) { return '- ' + tk.t; }).join('\n') + '\nConsegue resolver? Obrigado!';
      var ph = ppl.length === 1 ? String(ppl[0].phone || '').replace(/\D/g, '') : ''; if (ph && ph.length <= 11) ph = '55' + ph;
      return '<div class="tk-pp"><div class="tk-pph"><b>' + esc(tkWhoName(k)) + '</b>' + (names && k !== 'dono' && tkWhoName(k) !== names ? '<small>' + esc(names) + '</small>' : '') + (!ppl.length && k !== 'dono' ? '<small>Ninguém com esse perfil na equipe</small>' : '') + '</div>' +
        '<ul>' + byWho[k].map(function (tk) { return '<li>' + esc(tk.t) + '</li>'; }).join('') + '</ul>' +
        (k !== 'dono' && ppl.length ? '<div class="ai-acts"><a class="btn btn-ghost" target="_blank" rel="noopener" href="https://wa.me/' + ph + '?text=' + encodeURIComponent(msg) + '">Cobrar no WhatsApp</a></div>' : '') + '</div>';
    }).join('');
    return h + '</div>';
  }
  function tkEndBlock() {
    if (ST.viewAs) return '';
    var D = tkData(), day = tkDay(0), y = tkDay(-1), after = tkAfter(D.cfg.hora), h = '';
    if (D.done[y] && tkPendingOf(y).length) h += '<details class="tk-y"><summary>Ontem ficaram ' + tkPendingOf(y).length + ' tarefa(s) pendente(s)</summary>' + tkReport(y, 'Pendências de ontem') + '</details>';
    if (after) h += '<div class="tk-end">' + tkReport(day, 'Relatório do fim do dia') + '</div>';
    else h += '<div class="tk-endi"><span>O relatório do fim do dia aparece aqui às <b>' + esc(D.cfg.hora) + '</b>, com o que ficou pendente e quem cobrar.</span><button class="btn btn-ghost" data-tk-preview>Ver agora</button></div>';
    return h;
  }
  function tkManage() {
    var D = tkData(), list = D.list.map(function (x) { return Object.assign({}, x); });
    ST.tkEd = { list: list, hora: D.cfg.hora };
    tkDrawEd();
  }
  function tkWhoOpts(sel) {
    var o = [['dono', 'Dono']].concat(Object.keys(TM_PROF).map(function (k) { return [k, 'Perfil ' + TM_PROF[k].n]; })).concat((ST.team || []).filter(function (u) { return u.role !== 'owner'; }).map(function (u) { return [u.id, u.name]; }));
    return o.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === sel ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('');
  }
  function tkDrawEd() {
    var E = ST.tkEd, areas = TABS.filter(function (t) { return t[0] !== 'sep' && t[0] !== 'team' && t[0] !== 'security'; });
    sheet.innerHTML = '<div class="sheet-box wide"><div class="sheet-head"><h2>Tarefas do dia</h2><button class="icon-btn" data-sheetclose aria-label="Fechar">' + ico('close') + '</button></div>' +
      '<p class="hint">Essas tarefas se repetem todos os dias. Escolha o responsável: um perfil (vale para todos com aquele perfil) ou uma pessoa específica.</p>' +
      '<div class="tk-ed">' + E.list.map(function (tk, i) {
        return '<div class="tk-er"><input data-tke="' + i + ':t" value="' + esc(tk.t) + '" maxlength="120" aria-label="Tarefa">' +
          '<select data-tke="' + i + ':who" aria-label="Responsável">' + tkWhoOpts(tk.who) + '</select>' +
          '<select data-tke="' + i + ':tab" aria-label="Área">' + areas.map(function (a) { return '<option value="' + a[0] + '"' + (a[0] === tk.tab ? ' selected' : '') + '>' + esc(a[1]) + '</option>'; }).join('') + '</select>' +
          '<input data-tke="' + i + ':ate" type="time" value="' + esc(tk.ate || '') + '" aria-label="Até">' +
          '<button type="button" class="icon-btn danger" data-tke-del="' + i + '" aria-label="Remover tarefa">' + ico('trash') + '</button></div>';
      }).join('') + '</div><button type="button" class="btn btn-ghost" data-tke-add>+ Adicionar tarefa</button>' +
      '<div class="field" style="margin-top:14px"><label for="tk-hora">Horário do relatório do fim do dia</label><input id="tk-hora" type="time" value="' + esc(E.hora) + '" style="max-width:160px"></div>' +
      '<button class="btn btn-primary btn-block" data-tke-save>Salvar tarefas</button></div>';
    sheet.hidden = false; document.body.style.overflow = 'hidden';
  }
  sheet.addEventListener('input', function (e) {
    var t = e.target, k = t.getAttribute && t.getAttribute('data-tke'); if (k && ST.tkEd) { var p = k.split(':'); ST.tkEd.list[+p[0]][p[1]] = t.value; }
    if (t.id === 'tk-hora' && ST.tkEd) ST.tkEd.hora = t.value;
  }, true);
  sheet.addEventListener('change', function (e) { var t = e.target, k = t.getAttribute && t.getAttribute('data-tke'); if (k && ST.tkEd) { e.stopPropagation(); var p = k.split(':'); ST.tkEd.list[+p[0]][p[1]] = t.value; } }, true);
  sheet.addEventListener('click', function (e) {
    var t = e.target.closest('[data-tke-add], [data-tke-del], [data-tke-save]'); if (!t || !ST.tkEd) return;
    e.stopPropagation(); var E = ST.tkEd;
    if (t.hasAttribute('data-tke-add')) { E.list.push({ id: 'tk' + Date.now().toString(36), t: 'Nova tarefa', who: 'editor', tab: 'redacao', ate: '' }); tkDrawEd(); return; }
    if (t.hasAttribute('data-tke-del')) { E.list.splice(+t.getAttribute('data-tke-del'), 1); tkDrawEd(); return; }
    E.list = E.list.filter(function (x) { return String(x.t || '').trim(); });
    tkSave({ list: E.list, cfg: { hora: E.hora || '20:00' } }).then(function () { ST.tkEd = null; closeSheet(); toast('Tarefas salvas.'); render(); }).catch(function (er) { toast(er.message, true); });
  }, true);
  /* monitor dos agentes de IA */
//<fora>
  function agMonitor() {
    var c = ST.content, now = Math.floor(Date.now() / 1000), drafts = (c.drafts || []).filter(function (d) { return !bmOf(d); }), bmd = (c.drafts || []).filter(bmOf), rej = (c.draftsRejected || []), pub = (c.draftsPublished || []);
    var last = drafts.concat(rej).reduce(function (m, d) { return Math.max(m, d.created || 0); }, 0), nx = nextCycle(), mins = Math.max(0, Math.round((nx - Date.now()) / 60000));
    var pend = drafts.filter(function (d) { return !(d.textoOk && d.imgChoice && d.arteOk); }).length, artesP = drafts.filter(function (d) { return !d.arteOk; }).length;
    var rots = c.prodRots || [], lastR = rots.reduce(function (m, r) { return Math.max(m, r.created || 0); }, 0), verif = rots.reduce(function (n, r) { return n + (r.atualidades || []).length; }, 0);
    var groups = [
      { n: 'Redação · jornalismo', k: '10 agentes', tab: 'redacao', ok: !last || now - last < 6 * 3600, items: ['Último rascunho: ' + (last ? fmtDate(last) : 'nenhum ainda'), 'Próximo ciclo em ' + (mins >= 60 ? Math.floor(mins / 60) + 'h' + ('0' + mins % 60).slice(-2) : mins + ' min') + ' (a cada 3 horas)', pend + ' rascunho(s) aguardando a equipe', rej.length + ' reprovado(s) pelo Revisor Final'], warn: last && now - last >= 6 * 3600 ? 'Nenhum rascunho novo há mais de 6 horas. Confira o ciclo automático.' : pend > 8 ? 'A fila está acumulando: ' + pend + ' rascunhos esperando aprovação.' : '' },
      { n: 'Redação · design', k: '6 agentes', tab: 'redacao', ok: artesP <= 8, items: [artesP + ' arte(s) aguardando aprovação', pub.length + ' matéria(s) publicadas com arte'], warn: artesP > 8 ? 'Muitas artes esperando aprovação.' : '' },
      { n: 'Brasília e Mundo', k: '15 agentes', tab: 'brasilia', ok: bmd.length <= 8, items: [bmd.length + ' rascunho(s) aguardando a equipe', (c.draftsPublished || []).filter(bmOf).length + ' matéria(s) publicadas', 'Mesmo ciclo da Redação: a cada 3 horas'], warn: bmd.length > 8 ? 'A fila de Brasília e Mundo está acumulando.' : '' },
      { n: 'Produção', k: '10 agentes', tab: 'producao', ok: true, items: [rots.length + ' roteiro(s) criados' + (lastR ? ' · último em ' + fmtDate(lastR) : ''), verif + ' item(ns) marcados como A VERIFICAR nos roteiros'], warn: verif ? 'Há itens “A VERIFICAR” nos roteiros: confira antes de gravar.' : '' },
      { n: 'Assistente IA', k: '1 assistente', tab: 'assistente', ok: true, items: ['Funciona sob demanda, quando você usa', 'Só sugere: nada é publicado sem você'], warn: '' }
    ];
    var alerts = groups.filter(function (g) { return g.warn; }).length;
    var h = '<details class="agm"' + (alerts ? ' open' : '') + '><summary><span class="agm-dot ' + (alerts ? 'w' : 'ok') + '"></span><b>Agentes de IA</b><span>' + (alerts ? alerts + ' alerta' + (alerts === 1 ? '' : 's') : 'Tudo funcionando') + ' · 42 agentes</span></summary><div class="agm-grid">' +
      groups.filter(function (g) { return canSee(g.tab); }).map(function (g) {
        return '<button class="agm-c' + (g.warn ? ' w' : '') + '" data-tab-go="' + g.tab + '"><span class="agm-hd"><span class="agm-dot ' + (g.warn ? 'w' : 'ok') + '"></span><b>' + g.n + '</b><small>' + g.k + '</small></span><ul>' + g.items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' + (g.warn ? '<p class="agm-w">' + esc(g.warn) + '</p>' : '') + '</button>';
      }).join('') + '</div><p class="hint">O assistente acompanha o trabalho dos agentes pelos dados do painel. Na prévia, os números são os deste aparelho.</p></details>';
    return h;
  }
//</fora>
//=equipe:   function agMonitor() { return ''; }
  function tkMarkSeen() {
    var D = tkData(), day = tkDay(0); if (D.done[day]) return;
    var done = Object.assign({}, D.done); done[day] = {}; Object.keys(done).sort().slice(0, -14).forEach(function (k) { delete done[k]; });
    tkSave({ done: done }).catch(function () {});
  }
  work.addEventListener('change', function (e) {
    var t = e.target; if (!t.hasAttribute || !t.hasAttribute('data-tk')) return;
    var D = tkData(), day = tkDay(0), done = Object.assign({}, D.done), dn = Object.assign({}, done[day] || {}), id = t.getAttribute('data-tk'), now = new Date();
    if (t.checked) dn[id] = { by: ST.viewAs ? ST.viewAs.name : 'Dono', h: ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2) }; else delete dn[id];
    done[day] = dn;
    tkSave({ done: done }).then(function () { if (t.checked) toast('Tarefa concluída.'); render(); }).catch(function (er) { toast(er.message, true); });
  });
  work.addEventListener('click', function (e) {
    if (e.target.closest('[data-tk-manage]')) { tkManage(); return; }
    var p = e.target.closest('[data-tk-preview]'); if (p) { var box = p.closest('.tk-endi'); if (box) box.outerHTML = '<div class="tk-end">' + tkReport(tkDay(0), 'Relatório do fim do dia (prévia)') + '</div>'; }
  });

  /* ---------- Contratos dos anúncios ---------- */
  function ctP(s) { var p = String(s || '').split('-'); return new Date(+p[0], (+p[1] || 1) - 1, +p[2] || 1, 12); }
  function ctF(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function ctToday() { return ctF(new Date()); }
  function ctAdd(s, days) { var d = ctP(s); d.setDate(d.getDate() + days); return ctF(d); }
  function ctEnd(start, months) {
    if (!start || !(months >= 1)) return '';
    var d = ctP(start), day = d.getDate(), t = new Date(d.getFullYear(), d.getMonth() + (+months), 1, 12);
    t.setDate(Math.min(day, new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()));
    t.setDate(t.getDate() - 1); return ctF(t);
  }
  function ctHint(st, mo) {
    var sp = FORM && FORM.col === 'studioplus';
    if (!(mo >= 1)) return '<b>O mínimo é de 1 mês.</b>';
    var e = st ? ctEnd(st, mo) : '';
    if (!e) return 'Mínimo de 1 mês, sem limite máximo.';
    return sp ? 'Passa na TV até <b>' + ctBR(e) + '</b> e depois sai da grade sozinha. Você recebe o aviso aqui no painel 5 dias antes, em ' + ctBR(ctAdd(e, -5)) + '.'
      : 'Mínimo de 1 mês, sem limite máximo. Termina em <b>' + ctBR(e) + '</b>. O anunciante recebe o aviso de renovação por e-mail em ' + ctBR(ctAdd(e, -5)) + '.';
  }
  function ctBR(s) { if (!s) return ''; var p = s.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function ctLeft(end) { var a = ctP(end), b = ctP(ctToday()); return Math.round((a - b) / 86400000); }
  function ctList() {
    var c = ST.content || {}, advs = c.advertisers || [], out = [];
    var push = function (it, kind) {
      var a = advs.find(function (x) { return x.id === it.advId; }), e = it.ctStart ? ctEnd(it.ctStart, it.ctMonths) : '', l = e ? ctLeft(e) : null;
      var st = !e ? 'none' : l < 0 ? 'exp' : l <= 5 ? 'soon' : 'ok';
      var label = st === 'none' ? 'Sem prazo cadastrado' : st === 'exp' ? 'Vencido há ' + (-l) + ' dia' + (l === -1 ? '' : 's') : st === 'soon' ? (l === 0 ? 'Vence hoje' : l === 1 ? 'Vence amanhã' : 'Vence em ' + l + ' dias') : 'Ativo · faltam ' + l + ' dias';
      out.push({ it: it, kind: kind, advObj: a, adv: a ? a.name : 'Sem anunciante', end: e, left: l, st: st, label: label, mail: e ? ctAdd(e, -5) : '' });
    };
    (c.commercials || []).forEach(function (it) { push(it, 'com'); });
    (c.news || []).filter(function (n) { return n.sponsored; }).forEach(function (n) { push(n, 'pat'); });
    var ord = { exp: 0, soon: 1, ok: 2, none: 3 };
    return out.sort(function (x, y) { return ord[x.st] - ord[y.st] || (x.left || 0) - (y.left || 0); });
  }
  function ctAdvAlert(id) { return ctList().filter(function (x) { return x.advObj && x.advObj.id === id && (x.st === 'soon' || x.st === 'exp'); })[0]; }
  function ctAdvTag(id) { var x = ctAdvAlert(id); return x ? '<span class="ct-tag ' + x.st + '">' + (x.st === 'exp' ? '● ' : '⚠ ') + esc(x.label) + '</span>' : ''; }
  function ctMailText(x) {
    var a = x.advObj || {}, tipo = x.kind === 'com' ? 'comercial' : 'matéria publicitária';
    return { sub: 'Seu anúncio na Televisão Studio vence em ' + ctBR(x.end), body: 'Olá' + (a.contact ? ', ' + a.contact : '') + '!\n\nO contrato do seu ' + tipo + ' “' + (x.it.title || '') + '” no portal da Televisão Studio vai até ' + ctBR(x.end) + '.\n\nQue tal renovar e manter sua marca em destaque? Responda este e-mail ou fale com a nossa equipe comercial para receber as opções de renovação.\n\nObrigado pela parceria!\nEquipe comercial Televisão Studio' };
  }
  function ctPanelHTML() {
    var L = ctList(); if (!L.length) return '';
    var n = function (st) { return L.filter(function (x) { return x.st === st; }).length; };
    var al = (n('soon') ? '<span class="ct-tag soon">' + n('soon') + ' vencendo</span>' : '') + (n('exp') ? '<span class="ct-tag exp">' + n('exp') + ' vencido' + (n('exp') > 1 ? 's' : '') + '</span>' : '') + (!n('soon') && !n('exp') ? '<span class="ct-tag ok">Tudo em dia</span>' : '');
    var h = '<details class="ct-panel"' + (ST.ctOpen ? ' open' : '') + '><summary class="ct-ph"><span class="ct-pt"><h2>Contratos dos anúncios</h2><span>Data de término de cada comercial e matéria publicitária</span></span><span class="ct-al">' + al + '</span><i class="ct-tg" aria-hidden="true"></i></summary><div class="ct-body">' +
      '<div class="ct-cnt"><div class="soon"><b>' + n('soon') + '</b><span>vencendo em até 5 dias</span></div><div class="exp"><b>' + n('exp') + '</b><span>vencidos</span></div><div class="ok"><b>' + n('ok') + '</b><span>ativos</span></div><div class="none"><b>' + n('none') + '</b><span>sem prazo</span></div></div><div class="ct-list">';
    h += L.map(function (x, i) {
      var a = x.advObj || {}, ph = String(a.phone || '').replace(/\D/g, ''); if (ph && ph.length <= 11) ph = '55' + ph;
      var m = ctMailText(x), wa = 'Olá' + (a.contact ? ', ' + a.contact : '') + '! Aqui é da Televisão Studio. O contrato do seu anúncio “' + (x.it.title || '') + '” vai até ' + ctBR(x.end) + '. Podemos conversar sobre a renovação?';
      var mailSt = !x.end ? '' : !a.email ? '<span class="ct-warn">Sem e-mail cadastrado: o aviso automático não pode ser enviado.</span>' : '<span class="ct-mail">Aviso automático por e-mail para ' + esc(a.email) + ' em ' + ctBR(x.mail) + (ctLeft(x.mail) <= 0 ? ' (data já chegou)' : '') + '</span>';
      return '<div class="ct-row ' + x.st + '"><div class="ct-top"><span class="ct-tag ' + x.st + '">' + esc(x.label) + '</span><b class="ct-adv">' + esc(x.adv) + '</b></div>' +
        '<div class="ct-pc"><span class="adv-k ' + x.kind + '">' + (x.kind === 'com' ? 'Comercial' : 'Matéria publicitária') + '</span><span>' + esc(x.it.title || 'Sem título') + '</span></div>' +
        (x.end ? '<p class="ct-dt">Início ' + ctBR(x.it.ctStart) + ' · ' + x.it.ctMonths + (x.it.ctMonths == 1 ? ' mês' : ' meses') + ' · <b>termina em ' + ctBR(x.end) + '</b></p>' + mailSt : '<p class="ct-dt">Defina o início e a duração para acompanhar o vencimento.</p>') +
        '<div class="ct-acts"><button class="btn ' + (x.st === 'soon' || x.st === 'exp' ? 'btn-primary' : 'btn-ghost') + '" data-adv-edit="' + x.kind + ':' + esc(x.it.id) + '">' + (x.end ? 'Renovar ou editar prazo' : 'Definir prazo') + '</button>' +
        (x.end && ph ? '<a class="btn btn-ghost" target="_blank" rel="noopener" href="https://wa.me/' + ph + '?text=' + encodeURIComponent(wa) + '">WhatsApp</a>' : '') +
        (x.end ? '<button class="btn btn-ghost" data-ct-mail="' + i + '">Ver e-mail</button>' : '') + '</div>' +
        (x.end ? '<div class="ct-mbox" id="ct-m' + i + '" hidden><p><b>Assunto:</b> ' + esc(m.sub) + '</p><pre>' + esc(m.body) + '</pre>' + (a.email ? '<a class="btn btn-ghost" href="mailto:' + esc(a.email) + '?subject=' + encodeURIComponent(m.sub) + '&body=' + encodeURIComponent(m.body) + '">Enviar agora pelo meu e-mail</a>' : '') + '</div>' : '') + '</div>';
    }).join('');
    return h + '</div><p class="hint">O e-mail automático sai 5 dias antes do fim do contrato. Na prévia, ele aparece aqui como programado; no portal publicado, é enviado sozinho pelo servidor da Televisão Studio.</p></div></details>';
  }
  work.addEventListener('toggle', function (e) { if (e.target.classList && e.target.classList.contains('ct-panel')) ST.ctOpen = e.target.open; }, true);
  work.addEventListener('click', function (e) { var b = e.target.closest('[data-ct-mail]'); if (!b) return; var bx = document.getElementById('ct-m' + b.getAttribute('data-ct-mail')); if (bx) { bx.hidden = !bx.hidden; b.textContent = bx.hidden ? 'Ver e-mail' : 'Fechar e-mail'; } });

  /* ---------- Pacotes > Contrato ---------- */
  var CT_DEF = {
    numero: '', advId: '', q: '',
    cli: { nome: '', doc: '', rep: '', repDoc: '', end: '', bairro: '', cidade: '', uf: 'GO', cep: '', email: '', tel: '' },
    tipo: 'veiculacao', pc: null,
    horaExtra: 100, tolerancia: 10,
    pacote: 'Destaque', valor: 2990, meses: 1, inicio: '', pagto: 'Pix', diaVenc: 10, multa: 2, juros: 1, aviso: 30, extras: '', itens: [], test: true,
    contratada: { razao: 'Televisão Studio', doc: '', end: '', cidade: 'Goiânia', uf: 'GO', rep: '', email: '', tel: '' }
  };
  function ctrD() {
    var D = pkDraft();
    if (D.contrato && !D.contrato.pc) D.contrato.pc = ctrPcDef();
    if (D.contrato && D.contrato.horaExtra == null) D.contrato.horaExtra = 100;
    if (D.contrato && D.contrato.tolerancia == null) D.contrato.tolerancia = 10;
    if (!D.contrato) { D.contrato = pkClone(ST.content.propContrato || CT_DEF); if (!D.contrato.pc) D.contrato.pc = ctrPcDef(); if (!D.contrato.tipo) D.contrato.tipo = 'veiculacao'; if (D.contrato.horaExtra == null) D.contrato.horaExtra = 100; if (D.contrato.tolerancia == null) D.contrato.tolerancia = 10; if (!D.contrato.inicio) D.contrato.inicio = ctToday(); if (!D.contrato.numero) D.contrato.numero = new Date().getFullYear() + '-' + ('00' + (((ST.content.contratos || []).length) + 1)).slice(-3); }
    var C0 = D.contrato; if (!C0.espV || typeof C0.espV !== 'object') C0.espV = {}; if (!Array.isArray(C0.esp)) C0.esp = [];
    if (!C0.modo) C0.modo = C0.esp.length ? 'espacos' : 'pacote'; if (!C0.cli) C0.cli = pkClone(CT_DEF.cli);
    return D.contrato;
  }
  /* ---------- contrato de veiculação ligado aos espaços da Central de Mídia ---------- */
  var CT_ESPTXT = { tv: 'comercial exibido na TV da página inicial do portal', news: 'vitrine na página de Notícias, entre a manchete e “Mais notícias”', art: 'anúncio no rodapé de todas as matérias do portal', live: 'vitrine na página Ao vivo, abaixo da grade do STUDIO+', materia: 'matéria do Contratante publicada no portal com a etiqueta “Publicidade”', st_portal: 'story nas bolinhas do topo da página inicial do portal', st_studio: 'story nos cartões “Stories do Studio”, logo abaixo da TV da página inicial', st_lp: 'story nas bolinhas da landing page do Studio (/studio), acima de Produtos', carrossel: 'vídeo ou foto no carrossel da landing page do Studio', prog: 'participação da marca nos programas da TV Televisão Studio, no formato combinado entre as partes' };
  function ctrEspOk(D) { var ks = CM_ESP.map(function (e) { return e[0]; }); return (D.esp || []).filter(function (k) { return ks.indexOf(k) > -1; }); }
  function ctrSomaEsp(D) { return ctrEspOk(D).reduce(function (a, k) { return a + (+(D.espV || {})[k] || 0); }, 0); }
  function ctrNumNovo() { var y = new Date().getFullYear(), mx = 0; (ST.content.contratos || []).forEach(function (x) { var m = new RegExp('^' + y + '-(\\d+)$').exec(String(x.numero || '')); if (m) mx = Math.max(mx, +m[1]); }); return y + '-' + ('00' + (mx + 1)).slice(-3); }
  function ctrNovo(advId) {
    var D = pkDraft(); D.contrato = null; var C = ctrD();
    C.numero = ctrNumNovo(); C.autoRenova = true; delete C.historico; delete C.reativado; C.tipo = 'veiculacao'; C.advId = ''; C.cli = pkClone(CT_DEF.cli); C.esp = []; C.espV = {}; C.modo = 'espacos'; C.itens = []; C.extras = ''; C.inicio = ctToday(); C.meses = 1; C.valor = 0; C.estudio = null;
    if (advId) ctrPick(advId);
    ST.pkDirty = false; CTR_WA = null;
  }
  function ctrNomeArq(D) { return 'contrato-' + (D.tipo === 'podcast' ? 'podcast-' : 'veiculacao-') + 'televisao-studio-' + slugify(D.numero + '-' + ((D.cli || {}).nome || 'cliente')) + '.pdf'; }
  function ctrRegistra(D) { var hc = pkClone(D); hc.criado = Math.floor(Date.now() / 1000); delete hc.q; return api({ action: 'contrato_hist', data: JSON.stringify(hc) }).catch(function () {}); }
  function ctrPdf(D) { var out = []; return ctrPages(D).reduce(function (p, svg) { return p.then(function () { return svgJpeg(svg).then(function (b) { out.push(b); }); }); }, Promise.resolve()).then(function () { return pdfFromJpegs(out); }); }
  function ctrBaixar(D, btn) {
    var old = btn.textContent; btn.disabled = true; btn.textContent = 'Gerando PDF…'; var done = function () { btn.disabled = false; btn.textContent = old; }, name = ctrNomeArq(D);
    ctrPdf(D).then(function (blob) {
      return getDownloads().then(function (dl) {
        if (dl) return dl.save({ filename: name, data: blob }).then(function () { toast('Contrato baixado: ' + name); }).catch(function (er) { if (er && (er.code === 'declined' || er.code === 'rate_limited')) return; pkFallback(blob, name); });
        pkFallback(blob, name);
      });
    }).catch(function () { toast('Não consegui gerar o PDF neste aparelho. Tente pelo computador.', true); }).then(done, done);
  }
  var CTR_WA = null;
  function ctrWa(D, btn) { /* 1º toque: prepara o PDF e salva na ficha do cliente; 2º toque: envia (o iPhone exige o toque na hora de compartilhar) */
    var key = JSON.stringify(D), name = ctrNomeArq(D), C = D.cli || {};
    var fone = String(C.tel || '').replace(/\D/g, ''); if (fone.length === 10 || fone.length === 11) fone = '55' + fone;
    var msg = 'Olá' + (C.rep || C.nome ? ', ' + (C.rep || C.nome) : '') + '! Segue o contrato de veiculação publicitária Nº ' + D.numero + ' da Televisão Studio. Qualquer dúvida, estou à disposição.';
    if (CTR_WA && CTR_WA.key === key) {
      var blob = CTR_WA.blob, file = null; try { file = new File([blob], name, { type: 'application/pdf' }); } catch (e) {}
      var semShare = function () { pkFallback(blob, name); window.open('https://wa.me/' + (fone.length >= 12 ? fone : '') + '?text=' + encodeURIComponent(msg + '\n\n(O contrato em PDF vai anexo.)'), '_blank'); toast('O PDF foi baixado. Na conversa do WhatsApp, toque no clipe e anexe o arquivo ' + name + '.'); };
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], text: msg, title: 'Contrato Nº ' + D.numero }).then(function () { toast('Contrato enviado.'); }).catch(function (er) { if (er && er.name === 'AbortError') return; semShare(); });
      else semShare();
      CTR_WA = null; btn.classList.remove('pronto'); btn.textContent = 'Enviar pelo WhatsApp'; return;
    }
    var old = btn.textContent; btn.disabled = true; btn.textContent = 'Preparando o PDF…';
    ctrPdf(D).then(function (blob) {
      CTR_WA = { key: key, blob: blob }; ctrRegistra(D); btn.disabled = false; btn.classList.add('pronto'); btn.textContent = 'Pronto! Toque de novo para enviar';
      toast('Contrato pronto e salvo na ficha do cliente. Toque de novo em “Enviar pelo WhatsApp”.');
    }).catch(function () { btn.disabled = false; btn.textContent = old; toast('Não consegui gerar o PDF neste aparelho. Tente pelo computador.', true); });
  }
  var CT_UN = { podcast: ['episódio', 'episódios', ' de podcast', 'PODCAST'], programa: ['episódio', 'episódios', ' de programa', 'PROGRAMA'], midias: ['episódio', 'episódios', ' de conteúdo para redes sociais (neste contrato, cada episódio é uma sessão de gravação)', 'CONTEÚDO PARA REDES SOCIAIS'], plus: ['episódio', 'episódios', ' de conteúdo para redes sociais (neste contrato, cada episódio é uma sessão de gravação)', 'CONTEÚDO PARA REDES SOCIAIS'], videoaulas: ['episódio', 'episódios', ' de videoaulas (neste contrato, cada episódio é uma sessão de gravação de aulas)', 'VIDEOAULAS'] };
  function ctrProd(pc) { var P = pcProds(pkDraft().podcast), id = (pc && pc.prod) || 'podcast'; return P.filter(function (x) { return x.id === id; })[0] || P[0]; }
  function ctrUn(pc) { return CT_UN[(pc && pc.prod) || 'podcast'] || CT_UN.podcast; }
  function ctrPcDef() { var P = pkDraft().podcast || PC_DEF, h = pcH(P.hours); return { horas: h, valorG: +P['p' + h] || 0, eps: 1, cortes: 0, valorCorte: +P.cut || 0, entrega: 5, quando: 'Antes de cada gravação' }; }
  function ctrPcCalc(D) { var p = D.pc || ctrPcDef(), ep = (+p.valorG || 0) + (+p.cortes || 0) * (+p.valorCorte || 0); return { ep: ep, tot: ep * Math.max(1, +p.eps || 1), cortesV: (+p.cortes || 0) * (+p.valorCorte || 0) }; }
  function ctrMoney(n) { return 'R$\u00a0' + (Number(n) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function ctrBlank(v, w) { v = String(v == null ? '' : v).trim(); return v || '_'.repeat(w || 22); }
  function ctrPick(id) {
    var c = ST.content, a = (c.advertisers || []).find(function (x) { return x.id === id; }); if (!a) return;
    var D = ctrD(), troca = D.advId !== a.id;
    if (troca && D.advId && (c.contratos || []).some(function (x) { return x.numero === D.numero; })) D.numero = ctrNumNovo();
    D.advId = a.id; D.q = '';
    if (troca) D.cli = Object.assign(pkClone(CT_DEF.cli), { nome: a.name || '', email: a.email || '', tel: a.phone || '', rep: a.contact || '', end: a.address || '' });
    else { D.cli.nome = a.name || D.cli.nome; D.cli.email = a.email || D.cli.email; D.cli.tel = a.phone || D.cli.tel; if (a.address && !D.cli.end) D.cli.end = a.address; if (a.contact && !D.cli.rep) D.cli.rep = a.contact; }
    if (troca || !D.esp.length) { D.esp = (a.espacos || []).slice(); if (a.modoValor === 'mensal') { D.modo = 'pacote'; D.pacote = 'Personalizado'; D.valor = +a.valorMensal || 0; } else { D.modo = 'espacos'; D.espV = Object.assign({}, a.valores || {}); D.valor = ctrSomaEsp(D); } }
    var its = [];
    (c.commercials || []).filter(function (x) { return x.advId === a.id; }).forEach(function (x) { its.push({ tipo: 'Comercial', titulo: x.title || 'Comercial', inicio: x.ctStart || '', meses: x.ctMonths || '', locais: adPlacesTxt(x) }); });
    (c.news || []).filter(function (x) { return x.sponsored && x.advId === a.id; }).forEach(function (x) { its.push({ tipo: 'Matéria publicitária', titulo: x.title || 'Matéria', inicio: x.ctStart || '', meses: x.ctMonths || '', locais: 'Notícias' }); });
    D.itens = its;
    var withCt = its.filter(function (x) { return x.inicio; });
    if (withCt.length) { D.inicio = withCt.map(function (x) { return x.inicio; }).sort()[0]; D.meses = Math.max.apply(null, withCt.map(function (x) { return +x.meses || 1; })); }
    ST.pkDirty = true;
  }
  function ctrSumTxt(D) { var fim = ctEnd(D.inicio, +D.meses || 1), v = D.modo === 'pacote' ? +D.valor || 0 : ctrSomaEsp(D); return 'Valor mensal: <b>' + ctrMoney(v) + '</b>' + (D.modo !== 'pacote' && ctrEspOk(D).length > 1 ? ' (soma dos espaços)' : '') + ' · termina em <b>' + ctBR(fim) + '</b> · total do contrato: <b>' + ctrMoney(v * (+D.meses || 1)) + '</b>'; }
  function ctrPanel() {
    var D = ctrD(), c = ST.content, advs = c.advertisers || [], sel = advs.find(function (x) { return x.id === D.advId; });
    var P = pkDraft().pacotes, q = String(D.q || '').toLowerCase();
    var res = advs.filter(function (a) { return !q || String(a.name).toLowerCase().indexOf(q) > -1; });
    var pod = D.tipo === 'podcast';
    var f = '<div class="pk-seg ctr-tipo"><span>Tipo de contrato</span><label><input type="radio" name="ctr-tipo" data-ctr-tipo="veiculacao"' + (!pod ? ' checked' : '') + '> Veiculação publicitária</label><label><input type="radio" name="ctr-tipo" data-ctr-tipo="podcast"' + (pod ? ' checked' : '') + '> Gravação de podcast</label></div>' +
      '<p class="pk-warn">Modelo de contrato para facilitar o dia a dia. Antes de usar com clientes, peça para um advogado revisar e ajustar à realidade da Televisão Studio.</p>';
    f += '<div class="pk-box"><h3>1. Anunciante</h3>' + (sel ? '<div class="ctr-sel"><div><b>' + esc(sel.name) + '</b><small>' + esc([sel.contact, sel.phone, sel.email].filter(Boolean).join(' · ') || 'Sem contato cadastrado') + '</small><small>' + (pod ? D.itens.length + ' anúncio(s) vinculados ao contrato' : (ctrEspOk(D).length ? ctrEspOk(D).length + ' espaço(s) comprado(s)' : 'Nenhum espaço marcado ainda')) + '</small></div><button type="button" class="btn btn-ghost" data-ctr-clear>Trocar</button></div>' :
      '<label class="pk-f" for="ctr-q"><span>Buscar cliente cadastrado</span><input id="ctr-q" data-ctr-q placeholder="Digite o nome" value="' + esc(D.q || '') + '" autocomplete="off"></label><div class="ctr-res">' +
      (res.length ? res.map(function (a) { return '<button type="button" data-ctr-adv="' + esc(a.id) + '"><b>' + esc(a.name) + '</b><small>' + esc([a.contact, a.phone].filter(Boolean).join(' · ') || 'toque para usar') + '</small></button>'; }).join('') : '<p class="hint">Nenhum cliente encontrado. Cadastre na Central de Mídia → Clientes.</p>') + '</div>') + '</div>';
    f += '<div class="pk-box"><h3>2. Dados do contratante</h3><p class="pk-sub">Os dados básicos vêm do cadastro. Complete o restante à mão. O que ficar em branco sai como linha para preencher no papel.</p>' +
      '<div class="pk-row">' + pkIn('cli.nome', 'Nome ou razão social') + pkIn('cli.doc', 'CNPJ ou CPF', { cls: 'md' }) + '</div>' +
      '<div class="pk-row">' + pkIn('cli.rep', 'Representante legal') + pkIn('cli.repDoc', 'CPF do representante', { cls: 'md' }) + '</div>' +
      '<div class="pk-row">' + pkIn('cli.end', 'Endereço (rua e número)') + pkIn('cli.bairro', 'Bairro', { cls: 'md' }) + '</div>' +
      '<div class="pk-row">' + pkIn('cli.cidade', 'Cidade') + pkIn('cli.uf', 'UF', { cls: 'sm' }) + pkIn('cli.cep', 'CEP', { cls: 'md' }) + '</div>' +
      '<div class="pk-row">' + pkIn('cli.email', 'E-mail') + pkIn('cli.tel', 'Telefone / WhatsApp', { cls: 'md' }) + '</div></div>';
    var fim = ctEnd(D.inicio, +D.meses || 1);
    if (pod) {
      var pc = D.pc, kc = ctrPcCalc(D), PP = pkDraft().podcast;
      f += '<div class="pk-box"><h3>3. Gravação · ' + esc(ctrProd(pc).name) + '</h3>' +
        '<div class="pk-row"><label class="pk-f md"><span>Produto gravado</span><select data-ctr-prod>' + pcProds(PP).map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === (pc.prod || 'podcast') ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label></div>' +
        '<div class="pk-seg"><span>Pacote de gravação por episódio</span><label><input type="radio" name="ctr-h" data-ctr-h="1"' + (+pc.horas === 1 ? ' checked' : '') + '> 1 hora</label><label><input type="radio" name="ctr-h" data-ctr-h="2"' + (pcH(pc.horas) === 2 ? ' checked' : '') + '> 2 horas</label><label><input type="radio" name="ctr-h" data-ctr-h="4"' + (+pc.horas === 4 ? ' checked' : '') + '> 4 horas</label></div>' +
        '<div class="pk-row">' + pkIn('pc.valorG', 'Valor da gravação por episódio', { money: 1 }) + pkIn('pc.eps', 'Nº de episódios', { num: 1, step: 1, cls: 'sm' }) + pkIn('pc.entrega', 'Entrega do episódio (dias úteis)', { num: 1, step: 1, cls: 'sm' }) + '</div>' +
        '<label class="pk-f"><span>Cortes por episódio (opcional)</span><div class="ct-m">' + [0, 4, 6, 8, 10, 12, 16, 20].map(function (n) { return '<button type="button" data-ctr-c="' + n + '" aria-pressed="' + (+pc.cortes === n) + '">' + (n ? n + ' cortes' : 'Sem cortes') + '</button>'; }).join('') + '<span class="ct-n"><input data-pk-k="pc.cortes" data-num type="number" min="0" max="20" step="1" value="' + (+pc.cortes || 0) + '" aria-label="Cortes"> cortes</span></div></label>' +
        (+pc.cortes ? '<div class="pk-row">' + pkIn('pc.valorCorte', 'Valor de cada corte', { money: 1, step: 5 }) + '</div>' : '') +
        '<div class="pk-seg"><span>Quando o cliente paga</span>' + ['Antes de cada gravação', 'À vista, na assinatura'].map(function (x) { return '<label><input type="radio" name="ctr-q" data-ctr-quando="' + x + '"' + (pc.quando === x ? ' checked' : '') + '> ' + x + '</label>'; }).join('') + '</div>' +
        '<p class="ctr-sum">Por episódio: <b>' + ctrMoney(kc.ep) + '</b>' + (+pc.cortes ? ' (gravação ' + ctrMoney(pc.valorG) + ' + ' + pc.cortes + ' cortes ' + ctrMoney(kc.cortesV) + ')' : '') + ' · total de ' + Math.max(1, +pc.eps || 1) + ' episódio(s): <b>' + ctrMoney(kc.tot) + '</b></p>' +
        '<p class="hint">Regras que entram no contrato: danos no estúdio cobrados do cliente, atrasos e horas excedentes (valor no bloco 4), edição simples (sem legendas e sem vinhetas), cortes escolhidos pelo cliente com minutagens em até 15 dias e pagos junto com o episódio, tempo não usado não vira crédito, episódios pagos valem por 6 meses e desmarcação sem custo até 48 horas antes.</p>' +
        pkIn('extras', 'Observações adicionais (opcional, uma por linha)', { ta: 1, rows: 2 }) + '</div>';
    } else
    f += '<div class="pk-box"><h3>3. Espaços contratados</h3><p class="pk-sub">Vêm marcados os espaços que o cliente comprou (ficha dele na Central de Mídia). Marque ou desmarque aqui: muda só este contrato.</p><div class="cm-espgrid">' +
      CM_ESP.map(function (e, iN) { return '<label class="cm-chk"><input type="checkbox" data-ctr-esp="' + e[0] + '"' + (D.esp.indexOf(e[0]) > -1 ? ' checked' : '') + '><span class="cm-box"></span><span><b><em class="cm-n">' + (iN + 1) + '</em>' + e[1] + '</b><small>' + e[2] + '</small></span></label>'; }).join('') + '</div>' +
      '<div class="pk-seg"><span>Como cobrar</span><label><input type="radio" name="ctr-modo" data-ctr-modo="espacos"' + (D.modo !== 'pacote' ? ' checked' : '') + '> Valor por espaço</label><label><input type="radio" name="ctr-modo" data-ctr-modo="pacote"' + (D.modo === 'pacote' ? ' checked' : '') + '> Valor mensal do pacote</label></div>' +
      (D.modo === 'pacote' ? '<div class="pk-row"><label class="pk-f" for="ctr-pac"><span>Pacote</span><select id="ctr-pac" data-ctr-pac>' + P.packs.map(function (p) { return '<option' + (D.pacote === p.name ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '<option' + (D.pacote === 'Personalizado' ? ' selected' : '') + '>Personalizado</option></select></label>' + pkIn('valor', 'Valor mensal do pacote', { money: 1 }) + '</div>'
        : (ctrEspOk(D).length ? '<div class="ctr-espv">' + ctrEspOk(D).map(function (k) { return pkIn('espV.' + k, cmEspNome(k) + ' · por mês', { money: 1, cls: 'md' }); }).join('') + '</div>' : '<p class="hint">Marque os espaços acima para colocar o valor de cada um.</p>')) +
      '<div class="pk-row">' + pkIn('inicio', 'Início', { cls: 'md' }).replace('<input ', '<input type="date" ') + '<label class="pk-f"><span>Duração (mínimo 1 mês)</span><div class="ct-m">' + [1, 2, 3, 6, 12].map(function (n) { return '<button type="button" data-ctr-m="' + n + '" aria-pressed="' + (+D.meses === n) + '">' + n + (n === 1 ? ' mês' : ' meses') + '</button>'; }).join('') + '<span class="ct-n"><input data-pk-k="meses" data-num type="number" min="1" step="1" value="' + (+D.meses || 1) + '" aria-label="Meses"> meses</span></div></label></div>' +
      '<p class="ctr-sum" id="ctr-sum">' + ctrSumTxt(D) + '</p>' +
      (!ctrEspOk(D).length && D.itens.length ? '<div class="ctr-its"><span>Anúncios vinculados (vêm de Anunciantes)</span>' + D.itens.map(function (x) { return '<div><span class="adv-k ' + (x.tipo === 'Comercial' ? 'com' : 'pat') + '">' + esc(x.tipo) + '</span>' + esc(x.titulo) + '</div>'; }).join('') + '</div>' : '') +
      pkIn('extras', 'Itens adicionais (opcional, um por linha)', { ta: 1, rows: 2 }) +
      '<div class="ctr-st"><label class="pk-hl">' + pkTog('estudio', ctrStudioOn(D), true) + ' <b>Inclui gravação no estúdio</b></label><small>' + (D.estudio == null ? (ctrStudioAuto(D) ? 'Ligada automaticamente: o pacote inclui participação em programa ou podcast.' : 'Desligada: o pacote é só de veiculação.') : 'Você escolheu manualmente.') + ' Ligada, o contrato inclui as regras de danos no estúdio, desmarcação até 48 horas antes, atrasos e horas excedentes.</small></div></div>';
    f += '<div class="pk-box"><h3>4. Pagamento e regras</h3><div class="pk-seg"><span>Forma de pagamento</span>' + ['Pix', 'Boleto', 'Transferência', 'Cartão'].map(function (x) { return '<label><input type="radio" name="ctr-pg" data-ctr-pg="' + x + '"' + (D.pagto === x ? ' checked' : '') + '> ' + x + '</label>'; }).join('') + '</div>' +
      '<div class="pk-row">' + (pod ? '' : pkIn('diaVenc', 'Dia do vencimento', { num: 1, step: 1, cls: 'sm' })) + (ctrStudioOn(D) ? pkIn('horaExtra', 'Hora excedente no estúdio', { money: 1, step: 10, cls: 'md' }) + pkIn('tolerancia', 'Tolerância (minutos)', { num: 1, step: 1, cls: 'sm' }) : '') + pkIn('multa', 'Multa por atraso (%)', { num: 1, step: 1, cls: 'sm' }) + pkIn('juros', 'Juros ao mês (%)', { num: 1, step: 1, cls: 'sm' }) + (pod ? '' : pkIn('aviso', 'Aviso para cancelar (dias)', { num: 1, step: 5, cls: 'sm' })) + '</div>' +
      '<label class="pk-hl">' + pkTog('test', !!D.test, true) + ' Incluir espaço para 2 testemunhas</label></div>';
    f += '<div class="pk-box"><h3>5. Dados da Televisão Studio <small>(ficam salvos para os próximos contratos)</small></h3>' +
      '<div class="pk-row">' + pkIn('contratada.razao', 'Razão social') + pkIn('contratada.doc', 'CNPJ', { cls: 'md' }) + '</div>' +
      '<div class="pk-row">' + pkIn('contratada.end', 'Endereço') + pkIn('contratada.cidade', 'Cidade', { cls: 'md' }) + pkIn('contratada.uf', 'UF', { cls: 'sm' }) + '</div>' +
      '<div class="pk-row">' + pkIn('contratada.rep', 'Representante legal') + pkIn('contratada.email', 'E-mail', { cls: 'md' }) + pkIn('contratada.tel', 'Telefone', { cls: 'md' }) + '</div></div>';
    var hist = c.contratos || [];
    if (hist.length) f += '<div class="pk-box"><h3>Contratos gerados</h3><div class="ctr-hist">' + hist.map(function (h, i) { return '<div><span><b>Nº ' + esc(h.numero) + ' · ' + esc(h.cli.nome || 'Sem nome') + '</b><small>' + (h.tipo === 'podcast' ? 'Podcast · ' + ((h.pc || {}).eps || 1) + ' episódio(s) de ' + ((h.pc || {}).horas || 2) + 'h' : esc(h.pacote) + ' · ' + h.meses + ' mês(es)') + ' · gerado em ' + fmtDate(h.criado) + '</small></span><button type="button" class="btn btn-ghost" data-ctr-open="' + i + '">Abrir</button></div>'; }).join('') + '</div></div>';
    return f;
  }
  function ctrBlocks(D) {
    if (D.tipo === 'podcast') return ctrBlocksPod(D);
    var C = D.cli, K = D.contratada, fim = ctEnd(D.inicio, +D.meses || 1), B = [], P = function (t) { B.push({ k: 'p', t: t }); }, H = function (t) { B.push({ k: 'h', t: t }); }, L = function (t) { B.push({ k: 'li', t: t }); }, num = 0, HH = function (t) { num++; H(num + '. ' + t); };
    var pac = pkDraft().pacotes.packs.find(function (p) { return p.name === D.pacote; });
    HH('Quem são as partes');
    P('CONTRATADA: ' + ctrBlank(K.razao, 30) + ', CNPJ ' + ctrBlank(K.doc, 18) + ', com sede em ' + ctrBlank(K.end, 30) + ', ' + ctrBlank(K.cidade, 12) + '/' + ctrBlank(K.uf, 2) + ', representada por ' + ctrBlank(K.rep, 26) + '.');
    P('CONTRATANTE (anunciante): ' + ctrBlank(C.nome, 30) + ', CNPJ/CPF ' + ctrBlank(C.doc, 18) + ', com endereço em ' + ctrBlank(C.end, 30) + ', bairro ' + ctrBlank(C.bairro, 14) + ', ' + ctrBlank(C.cidade, 14) + '/' + ctrBlank(C.uf, 2) + ', CEP ' + ctrBlank(C.cep, 9) + ', representada por ' + ctrBlank(C.rep, 26) + ', CPF ' + ctrBlank(C.repDoc, 14) + '. E-mail: ' + ctrBlank(C.email, 24) + '. Telefone: ' + ctrBlank(C.tel, 16) + '.');
    HH('O que está sendo contratado');
    var ESP = ctrEspOk(D), porEsp = D.modo !== 'pacote', vMes = porEsp ? ctrSomaEsp(D) : +D.valor || 0;
    if (ESP.length) {
      P('A Contratada vai veicular a publicidade da Contratante nos seguintes espaços da Televisão Studio' + (!porEsp && D.pacote && D.pacote !== 'Personalizado' ? ', dentro do pacote ' + D.pacote : '') + ':');
      ESP.forEach(function (k) { L('Espaço ' + cmEspNome(k).replace(' · ', ' – ') + ': ' + (CT_ESPTXT[k] || '') + (porEsp ? ' · ' + ctrMoney((D.espV || {})[k]) + ' por mês' : '') + '.'); });
    } else {
      P('A Contratada vai veicular a publicidade da Contratante no portal e nos canais da Televisão Studio, conforme o pacote ' + D.pacote + (pac && pac.items ? ', que inclui:' : '.'));
      if (pac && pac.items && D.pacote !== 'Personalizado') String(pac.items).split('\n').filter(Boolean).forEach(L);
      D.itens.forEach(function (x) { L(x.tipo + ': “' + x.titulo + '”' + (x.locais ? ' (' + x.locais + ')' : '')); });
    }
    String(D.extras || '').split('\n').filter(function (x) { return x.trim(); }).forEach(L);
    HH('Prazo');
    P('O contrato começa em ' + ctBR(D.inicio) + ' e termina em ' + ctBR(fim) + ', com duração de ' + (+D.meses || 1) + (+D.meses === 1 ? ' mês' : ' meses') + '. O prazo mínimo de qualquer anúncio é de 1 mês.');
    if (D.tipo !== 'podcast' && D.autoRenova !== false) P('Ao fim do prazo, o contrato é renovado automaticamente por períodos iguais, nas mesmas condições, salvo aviso por escrito de qualquer das partes (e-mail ou WhatsApp valem) até ' + (+D.aviso || 30) + ' dias antes do vencimento.');
    else P('A Contratada avisa a Contratante por e-mail 5 dias antes do fim do prazo. A renovação depende de acordo entre as partes, por escrito (e-mail ou WhatsApp valem). Se o contrato parar, ele pode ser reativado depois nas mesmas condições.');
    HH('Valor e pagamento');
    P('A Contratante paga ' + ctrMoney(vMes) + ' por mês' + (ESP.length && porEsp && ESP.length > 1 ? ' (soma dos valores de cada espaço listados na cláusula 2)' : '') + ', somando ' + ctrMoney(vMes * (+D.meses || 1)) + ' no período, por ' + D.pagto + ', até o dia ' + (+D.diaVenc || 10) + ' de cada mês.');
    P('Em caso de atraso, há multa de ' + (+D.multa || 0) + '% e juros de ' + (+D.juros || 0) + '% ao mês sobre o valor em aberto. Com mais de 15 dias de atraso, a Contratada pode suspender a veiculação até a regularização.');
    HH('Material do anúncio');
    P('A Contratante envia o material (vídeo, imagem, texto, logotipo) ou aprova o material produzido pela Contratada antes da veiculação. A veiculação começa após o material aprovado.');
    var tem = function (k) { return ESP.indexOf(k) > -1; };
    if (ESP.length) {
      P('Formato do material em cada espaço:');
      if (tem('tv') || tem('news') || tem('art') || tem('live') || tem('materia')) L('Comercial na TV, vitrines, rodapé e matéria publicitária: vídeo ou imagem na horizontal (16:9). A matéria publicitária também precisa do texto aprovado pela Contratante.');
      if (tem('st_portal') || tem('st_studio') || tem('st_lp')) L('Stories: vídeo ou imagem na vertical (9:16), com link do site e/ou WhatsApp da Contratante, se ela quiser.' + (tem('st_lp') ? ' Nos stories da landing page, o vídeo tem no máximo 3 minutos.' : ''));
      if (tem('carrossel')) L('Carrossel: vídeo ou imagem quadrada (1:1).');
      if (tem('prog')) L('Participação na programação: formato, datas e horários combinados com a produção da Televisão Studio.');
      P('No fim do período contratado, os anúncios saem do ar automaticamente. Para continuar, as partes renovam o contrato.');
    }
    P('Todo conteúdo pago é identificado no portal com as etiquetas “Comercial” ou “Publicidade”, para o público saber que se trata de anúncio, conforme as regras do CONAR.');
    HH('Responsabilidades da Contratante');
    L('Garantir que as informações do anúncio são verdadeiras e que tem direito de usar as imagens, músicas e marcas enviadas.');
    L('Seguir as regras do seu conselho profissional, quando houver (por exemplo, CFM, CRO ou OAB).');
    L('Responder por reclamações relacionadas aos seus produtos ou serviços.');
    HH('Responsabilidades da Contratada');
    L('Veicular os anúncios nos espaços e no período contratados.');
    L('Enviar, quando solicitado, o relatório com visualizações e cliques dos anúncios.');
    L('Recusar ou retirar conteúdo ilegal, enganoso ou contrário à linha editorial, avisando a Contratante.');
    if (ctrStudioOn(D)) ctrStudio(D, HH, P, L, false);
    HH('Resultados');
    P('A Contratada entrega a veiculação e os relatórios de alcance. Ela não garante resultados de vendas, número de clientes ou faturamento da Contratante.');
    HH('Cancelamento');
    P('Qualquer uma das partes pode cancelar o contrato avisando por escrito com ' + (+D.aviso || 30) + ' dias de antecedência. Os meses já veiculados e o período do aviso são devidos.');
    HH('Dados pessoais');
    P('As partes usam os dados pessoais deste contrato apenas para executá-lo, de acordo com a Lei Geral de Proteção de Dados (Lei 13.709/2018).');
    HH('Foro');
    P('Fica escolhido o foro da Comarca de ' + ctrBlank(K.cidade || 'Goiânia', 12) + '/' + ctrBlank(K.uf || 'GO', 2) + ' para resolver qualquer questão sobre este contrato.');
    return B;
  }

  function ctrStudioAuto(D) {
    if (D.tipo !== 'podcast' && D.modo !== 'pacote' && (D.esp || []).length) return D.esp.indexOf('prog') > -1 || /participa|podcast|grava/i.test(D.extras || '');
    var pac = pkDraft().pacotes.packs.find(function (p) { return p.name === D.pacote; }), txt = (pac && D.pacote !== 'Personalizado' ? pac.items : '') + '\n' + (D.extras || '');
    if (/tudo do pacote destaque/i.test(txt)) { var de = pkDraft().pacotes.packs.find(function (p) { return /destaque/i.test(p.name); }); if (de) txt += '\n' + de.items; }
    return /participa|podcast|grava/i.test(txt);
  }
  function ctrStudioOn(D) { return D.tipo === 'podcast' ? true : (D.estudio == null ? ctrStudioAuto(D) : !!D.estudio); }
  function ctrStudio(D, HH, P, L, pod) {
    var hx = ctrMoney(+D.horaExtra || 100);
    HH('Uso do estúdio e danos');
    if (!pod) P('Esta cláusula vale para as gravações no estúdio da Televisão Studio previstas neste contrato (participação em programas, podcast ou gravação de comercial).');
    L('O Contratante, sua equipe e seus convidados devem zelar pelos equipamentos, pelo cenário e pelas instalações do estúdio, sem danificar nada.');
    L('Qualquer dano causado pelo Contratante, por sua equipe ou por seus convidados é de responsabilidade do Contratante, que pagará à Contratada o valor do conserto ou da reposição.');
    if (!pod) {
      HH('Agendamento, desmarcação e remarcação');
      P('As gravações no estúdio são agendadas conforme a disponibilidade da Contratada. O Contratante pode desmarcar ou remarcar sem custo até 48 horas antes do horário agendado.');
      P('Após esse prazo, se o Contratante não comparecer, a gravação é considerada utilizada e o valor contratado continua devido.');
    }
    HH('Atrasos e horas excedentes');
    L('A Contratada não se responsabiliza por atrasos do Contratante, seja na chegada ao estúdio ou no início da gravação. O tempo perdido com o atraso conta dentro do período contratado.');
    L('Se a gravação não for concluída dentro do período contratado, por atraso do Contratante ou porque o ' + (pod ? 'episódio' : 'programa ou a gravação') + ' passou do horário, cada hora excedente custa ' + hx + '.');
    var tol = Math.max(0, +D.tolerancia || 0), hv = +D.horaExtra || 100;
    L('Há uma tolerância de ' + tol + ' minutos: até ' + tol + ' minutos além do horário contratado não são cobrados.');
    L('Passando da tolerância, todo o tempo excedente é cobrado de forma proporcional ao valor da hora. Exemplo: 30 minutos excedentes = ' + ctrMoney(hv / 2) + '; 1 hora e 15 minutos = ' + ctrMoney(hv * 1.25) + '.');
    L('As horas excedentes só podem ser usadas se não houver outro cliente com horário reservado no estúdio naquele horário.');
  }
  function ctrBlocksPod(D) {
    var C = D.cli, K = D.contratada, p = D.pc, kc = ctrPcCalc(D), n = Math.max(1, +p.eps || 1), B = [], P = function (t) { B.push({ k: 'p', t: t }); }, H = function (t) { B.push({ k: 'h', t: t }); }, L = function (t) { B.push({ k: 'li', t: t }); }, num = 0, HH = function (t) { num++; H(num + '. ' + t); };
    HH('Quem são as partes');
    P('CONTRATADA: ' + ctrBlank(K.razao, 30) + ', CNPJ ' + ctrBlank(K.doc, 18) + ', com sede em ' + ctrBlank(K.end, 30) + ', ' + ctrBlank(K.cidade, 12) + '/' + ctrBlank(K.uf, 2) + ', representada por ' + ctrBlank(K.rep, 26) + '.');
    P('CONTRATANTE: ' + ctrBlank(C.nome, 30) + ', CNPJ/CPF ' + ctrBlank(C.doc, 18) + ', com endereço em ' + ctrBlank(C.end, 30) + ', bairro ' + ctrBlank(C.bairro, 14) + ', ' + ctrBlank(C.cidade, 14) + '/' + ctrBlank(C.uf, 2) + ', CEP ' + ctrBlank(C.cep, 9) + ', representada por ' + ctrBlank(C.rep, 26) + ', CPF ' + ctrBlank(C.repDoc, 14) + '. E-mail: ' + ctrBlank(C.email, 24) + '. Telefone: ' + ctrBlank(C.tel, 16) + '.');
    HH('O que está sendo contratado');
    var un = ctrUn(p); P('Gravação de ' + n + ' ' + (n === 1 ? un[0] : un[1]) + un[2] + ' no estúdio da Televisão Studio, com pacote de ' + p.horas + (+p.horas === 1 ? ' hora' : ' horas') + ' de gravação por episódio, incluindo estúdio, câmeras, microfones e operador técnico.');
    HH('O que entregamos');
    P('Cada episódio é entregue gravado em vídeo, com edição simples: corte do início e do final do vídeo e correções de trechos feitas durante a gravação.');
    P('Não estão incluídas legendas nem vinhetas (abertura, encerramento ou outras inserções).');
    P('O episódio editado é entregue em até ' + (+p.entrega || 5) + ' dias úteis após a gravação.');
    if (+p.cortes) {
      HH('Cortes para redes sociais');
      P('Estão contratados ' + p.cortes + ' cortes por episódio, no valor de ' + ctrMoney(p.valorCorte) + ' cada (' + ctrMoney(kc.cortesV) + ' por episódio).');
      L('Os trechos dos cortes são escolhidos pelo Contratante.');
      L('O Contratante envia à Contratada a minutagem de cada corte escolhido (início e fim de cada trecho).');
      L('O prazo para escolher e enviar as minutagens é de até 15 dias após o recebimento do episódio.');
      L('Os cortes são pagos junto com o pagamento do episódio.');
    } else { HH('Cortes para redes sociais'); P('Não foram contratados cortes. Se o Contratante quiser cortes depois, a quantidade e o valor serão combinados por escrito.'); }
    HH('Tempo de gravação');
    P('Cada episódio tem até ' + p.horas + (+p.horas === 1 ? ' hora' : ' horas') + ' de estúdio. Se o Contratante usar menos tempo, as horas que sobrarem não ficam como crédito para outra gravação. Se passar do tempo contratado, vale a cláusula de atrasos e horas excedentes.');
    HH('Validade do pacote');
    P('Os episódios pagos podem ser gravados em até 6 meses a partir da data do pagamento. Depois desse prazo, os episódios não gravados perdem a validade.');
    HH('Agendamento e desmarcação');
    P('As gravações são agendadas conforme a disponibilidade do estúdio. O Contratante pode desmarcar ou remarcar sem custo até 48 horas antes do horário agendado.');
    P('Após esse prazo, o valor do episódio é cobrado mesmo que o Contratante não compareça à gravação, e o episódio é considerado utilizado.');
    HH('Valor e pagamento');
    P('Valor por episódio: ' + ctrMoney(kc.ep) + (+p.cortes ? ' (gravação de ' + ctrMoney(p.valorG) + ' + cortes de ' + ctrMoney(kc.cortesV) + ')' : '') + '. Total deste contrato: ' + ctrMoney(kc.tot) + ' (' + n + (n === 1 ? ' episódio' : ' episódios') + ').');
    P('Forma de pagamento: ' + D.pagto + '. ' + (p.quando === 'À vista, na assinatura' ? 'O pagamento é feito à vista, na assinatura deste contrato.' : 'O pagamento de cada episódio é feito antes da sua gravação.') + ' Em caso de atraso, há multa de ' + (+D.multa || 0) + '% e juros de ' + (+D.juros || 0) + '% ao mês sobre o valor em aberto.');
    ctrStudio(D, HH, P, L, true);
    HH('Responsabilidades do Contratante');
    L('Responder pelo conteúdo falado no episódio e pelas informações apresentadas.');
    L('Obter a autorização de uso de imagem e voz dos seus convidados.');
    L('Ter direito de uso de músicas, imagens e marcas que pedir para incluir.');
    L('Seguir as regras do seu conselho profissional, quando houver (por exemplo, CFM, CRO ou OAB).');
    HH('Uso do episódio');
    P('O Contratante pode publicar o episódio e os cortes nos seus canais. A Televisão Studio só divulga trechos do episódio com autorização do Contratante.');
    String(D.extras || '').split('\n').filter(function (x) { return x.trim(); }).forEach(function (x, i) { if (i === 0) HH('Observações'); L(x); });
    HH('Dados pessoais');
    P('As partes usam os dados pessoais deste contrato apenas para executá-lo, de acordo com a Lei Geral de Proteção de Dados (Lei 13.709/2018).');
    HH('Foro');
    P('Fica escolhido o foro da Comarca de ' + ctrBlank(K.cidade || 'Goiânia', 12) + '/' + ctrBlank(K.uf || 'GO', 2) + ' para resolver qualquer questão sobre este contrato.');
    return B;
  }
  function pFrameL(n, total, label, body) {
    var sym = window.TVS_IMG.symbol;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + PW + ' ' + PH + '" width="' + PW + '" height="' + PH + '">' + pDefs() +
      '<rect width="' + PW + '" height="' + PH + '" fill="#ffffff"/><rect width="' + PW + '" height="12" fill="url(#og)"/>' +
      '<image href="' + sym + '" x="90" y="62" width="64" height="64"/>' + T(168, 90, 'Televisão', 20, { c: '#666', ls: 6 }) + T(168, 120, 'Studio', 30, { f: FT, w: 900, c: '#111' }) + T(PW - 90, 104, label, 18, { c: '#d35400', w: 700, a: 'end', ls: 4 }) +
      body + '<rect x="90" y="' + (PH - 96) + '" width="' + (PW - 180) + '" height="2" fill="url(#og)" opacity=".7"/>' +
      T(90, PH - 56, 'Televisão Studio · TV digital de Goiás', 18, { c: '#777' }) + T(PW - 90, PH - 56, 'Página ' + n + ' de ' + total + ' · rubricas: ______ / ______', 18, { c: '#777', a: 'end' }) + '</svg>';
  }
  function ctrPages(D) {
    var rows = [], fim = ctEnd(D.inicio, +D.meses || 1), TX = '#222', MU = '#666';
    var para = function (t, o) { o = o || {}; wrapT(t, o.max || 90).forEach(function (l, i, a) { rows.push({ h: (o.lh || 32) + (i === a.length - 1 ? (o.after == null ? 12 : o.after) : 0), d: function (y) { return T(o.x || 90, y + 24, l, o.sz || 22, { c: o.c || TX, w: o.w || 400 }); } }); }); };
    ctrBlocks(D).forEach(function (b) {
      if (b.k === 'h') rows.push({ h: 62, kwn: 2, d: function (y) { return '<rect x="90" y="' + (y + 22) + '" width="6" height="26" rx="3" fill="url(#og)"/>' + T(108, y + 44, b.t, 26, { w: 800, c: '#111' }); } });
      else if (b.k === 'li') { wrapT(b.t, 85).forEach(function (l, i) { rows.push({ h: 32, d: function (y) { return (i === 0 ? '<circle cx="104" cy="' + (y + 16) + '" r="5" fill="#ff7a00"/>' : '') + T(122, y + 24, l, 22, { c: TX }); } }); }); rows.push({ h: 8, d: function () { return ''; } }); }
      else para(b.t);
    });
    rows.push({ h: 40, d: function () { return ''; } });
    para(ctrBlank(D.contratada.cidade || 'Goiânia', 12) + ', ' + new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }) + '.', { c: MU });
    var sig = function (y, x, w, a, b2) { return '<line x1="' + x + '" y1="' + y + '" x2="' + (x + w) + '" y2="' + y + '" stroke="#999" stroke-width="1.5"/>' + T(x + w / 2, y + 32, a, 21, { a: 'middle', w: 700, c: '#111' }) + T(x + w / 2, y + 60, b2, 18, { a: 'middle', c: MU }); };
    rows.push({ h: 210, kwn: 1, d: function (y) { return sig(y + 130, 90, 500, ctrBlank(D.contratada.razao, 20), 'CONTRATADA') + sig(y + 130, 650, 500, ctrBlank(D.cli.nome, 20), 'CONTRATANTE'); } });
    if (D.test) rows.push({ h: 210, d: function (y) { return sig(y + 120, 90, 500, 'Testemunha 1', 'Nome e CPF') + sig(y + 120, 650, 500, 'Testemunha 2', 'Nome e CPF'); } });
    var pod = D.tipo === 'podcast', kc = ctrPcCalc(D);
    var head = T(90, 250, pod ? 'CONTRATO DE GRAVAÇÃO DE ' + ctrUn(D.pc)[3] : 'CONTRATO DE VEICULAÇÃO PUBLICITÁRIA', 22, { c: '#d35400', w: 800, ls: 4 }) + T(90, 320, 'Contrato Nº ' + (D.numero || '—'), 50, { f: FT, w: 900, c: '#111' }) +
      '<rect x="90" y="360" width="' + (PW - 180) + '" height="120" rx="20" fill="#f6f6f7" stroke="#e2e2e6"/>' +
      T(120, 405, pod ? 'Contratante' : 'Anunciante', 18, { c: MU }) + T(120, 440, ctrBlank(D.cli.nome, 20), 26, { w: 800, c: '#111' }) +
      (pod ? T(560, 405, 'Gravação', 18, { c: MU }) + T(560, 440, Math.max(1, +D.pc.eps || 1) + ' episódio(s) de ' + D.pc.horas + 'h' + (+D.pc.cortes ? ' + ' + D.pc.cortes + ' cortes' : ''), 24, { w: 700, c: '#111' }) +
        T(PW - 120, 405, 'Valor total', 18, { c: MU, a: 'end' }) + T(PW - 120, 440, ctrMoney(kc.tot), 26, { w: 900, a: 'end', c: '#d35400' })
      : T(560, 405, 'Período', 18, { c: MU }) + T(560, 440, ctBR(D.inicio) + ' a ' + ctBR(fim), 24, { w: 700, c: '#111' }) +
        T(PW - 120, 405, 'Valor mensal', 18, { c: MU, a: 'end' }) + T(PW - 120, 440, ctrMoney(D.modo !== 'pacote' && ctrEspOk(D).length ? ctrSomaEsp(D) : D.valor), 26, { w: 900, a: 'end', c: '#d35400' }));
    var pages = [], top = 520, lim = 1610, y = top, body = head;
    for (var i = 0; i < rows.length; i++) {
      var need = rows[i].h; if (rows[i].kwn) for (var k = 1; k <= rows[i].kwn && i + k < rows.length; k++) need += rows[i + k].h;
      if (y + need > lim && y > 220) { pages.push(body); body = ''; y = 190; }
      body += rows[i].d(y); y += rows[i].h;
    }
    if (body) pages.push(body);
    return pages.map(function (b, i, a) { return pFrameL(i + 1, a.length, 'CONTRATO Nº ' + (D.numero || ''), b); });
  }
  work.addEventListener('click', function (e) {
    var t;
    if ((t = e.target.closest('[data-ctr-adv]'))) { ctrPick(t.getAttribute('data-ctr-adv')); render(); return; }
    if ((t = e.target.closest('[data-ctr-wa]'))) { ctrWa(ctrD(), t); return; }
    if (e.target.closest('[data-ctr-clear]')) { var D = ctrD(); D.advId = ''; D.itens = []; render(); return; }
    if ((t = e.target.closest('[data-ctr-c]'))) { ctrD().pc.cortes = +t.getAttribute('data-ctr-c'); ST.pkDirty = true; render(); return; }
    if ((t = e.target.closest('[data-ctr-m]'))) { ctrD().meses = +t.getAttribute('data-ctr-m'); ST.pkDirty = true; render(); return; }
    if ((t = e.target.closest('[data-ctr-open]'))) { var h = (ST.content.contratos || [])[+t.getAttribute('data-ctr-open')]; if (h) { pkDraft().contrato = pkClone(h); render(); window.scrollTo(0, 0); toast('Contrato Nº ' + h.numero + ' aberto.'); } }
  });
  work.addEventListener('input', function (e) {
    var kq = e.target.getAttribute && e.target.getAttribute('data-pk-k') || '';
    if (ST.pk === 'contrato' && (/^espV\./.test(kq) || kq === 'valor' || kq === 'meses' || kq === 'inicio')) { var Dq = ctrD(); if (Dq.modo !== 'pacote') Dq.valor = ctrSomaEsp(Dq); var sm = document.getElementById('ctr-sum'); if (sm) sm.innerHTML = ctrSumTxt(Dq); }
    if (e.target.hasAttribute && e.target.hasAttribute('data-ctr-q')) {
      ctrD().q = e.target.value; var D = ctrD(), q = e.target.value.toLowerCase(), box = document.querySelector('.ctr-res');
      if (box) box.innerHTML = (ST.content.advertisers || []).filter(function (a) { return !q || String(a.name).toLowerCase().indexOf(q) > -1; }).map(function (a) { return '<button type="button" data-ctr-adv="' + esc(a.id) + '"><b>' + esc(a.name) + '</b><small>' + esc([a.contact, a.phone].filter(Boolean).join(' · ') || 'toque para usar') + '</small></button>'; }).join('') || '<p class="hint">Nenhum anunciante encontrado.</p>';
    }
  });
  work.addEventListener('change', function (e) {
    var t = e.target;
    if (t.hasAttribute && t.hasAttribute('data-ctr-pac')) { var D = ctrD(); D.pacote = t.value; D.estudio = null; var p = pkDraft().pacotes.packs.find(function (x) { return x.name === t.value; }); if (p) D.valor = p.price; ST.pkDirty = true; render(); }
    if (t.hasAttribute && t.hasAttribute('data-ctr-esp')) { var De0 = ctrD(), ke = t.getAttribute('data-ctr-esp'); De0.esp = CM_ESP.map(function (x) { return x[0]; }).filter(function (k) { return k === ke ? t.checked : De0.esp.indexOf(k) > -1; }); if (De0.modo !== 'pacote') De0.valor = ctrSomaEsp(De0); ST.pkDirty = true; var ye = window.scrollY; render(); window.scrollTo(0, ye); return; }
    if (t.hasAttribute && t.hasAttribute('data-ctr-modo')) { var Dm = ctrD(); Dm.modo = t.getAttribute('data-ctr-modo'); if (Dm.modo !== 'pacote') Dm.valor = ctrSomaEsp(Dm); else { var pp0 = pkDraft().pacotes.packs.find(function (x) { return x.name === Dm.pacote; }); if (pp0 && !(+Dm.valor)) Dm.valor = pp0.price; } ST.pkDirty = true; var ym = window.scrollY; render(); window.scrollTo(0, ym); return; }
    if (t.hasAttribute && t.hasAttribute('data-ctr-pg')) { ctrD().pagto = t.getAttribute('data-ctr-pg'); pkPreview(); }
    if (t.hasAttribute && t.hasAttribute('data-ctr-tipo')) { var Dt = ctrD(); Dt.tipo = t.getAttribute('data-ctr-tipo'); if (Dt.tipo === 'podcast' && !Dt.pc) Dt.pc = ctrPcDef(); ST.pkDirty = true; render(); }
    if (t.hasAttribute && t.hasAttribute('data-ctr-h')) { var Dh = ctrD(), PPd = pkDraft().podcast; Dh.pc.horas = +t.getAttribute('data-ctr-h'); Dh.pc.valorG = pcPv(PPd, ctrProd(Dh.pc), Dh.pc.horas); ST.pkDirty = true; render(); }
    if (t.hasAttribute && t.hasAttribute('data-ctr-prod')) { var Dp = ctrD(); Dp.pc.prod = t.value; Dp.pc.valorG = pcPv(pkDraft().podcast, ctrProd(Dp.pc), Dp.pc.horas); ST.pkDirty = true; render(); return; }
    if (t.hasAttribute && t.hasAttribute('data-ctr-quando')) { ctrD().pc.quando = t.getAttribute('data-ctr-quando'); pkPreview(); }
    if (t.getAttribute && t.getAttribute('data-pk-k') === 'pc.cortes') { var Dc = ctrD(); Dc.pc.cortes = Math.max(0, Math.min(20, parseInt(Dc.pc.cortes, 10) || 0)); render(); }
    if (t.getAttribute && t.getAttribute('data-pk-k') === 'pc.eps') { var De = ctrD(); De.pc.eps = Math.max(1, parseInt(De.pc.eps, 10) || 1); render(); }
  });
  var SELO_MIG = false;
  function seloMigrate() {
    if (SELO_MIG || !ST.content) return; SELO_MIG = true;
    var c = ST.content, pubs = c.draftsPublished || [], anyHead = (c.news || []).some(function (n) { return n.head; });
    (c.news || []).forEach(function (n) {
      var f = String(n.file || ''); if (f.indexOf('data:image/svg+xml;base64,') !== 0) return;
      var txt = ''; try { txt = decodeURIComponent(escape(atob(f.split(',')[1]))); } catch (e) { return; }
      if (txt.indexOf('>MANCHETE<') < 0) return;
      var p = pubs.find(function (x) { return x.snap && x.title === n.title; }); if (!p) return;
      var d = Object.assign({}, p.snap, { head: false }); if (d.img && d.img.canva) d.img = { canva: d.img.canva };
      var img = arteDataUrl(d), on = !anyHead; anyHead = true;
      api({ action: 'news_head', id: n.id, on: on ? '1' : '0', img: img }).catch(function () {});
    });
  }
  /* ---------- Anunciantes: espaços comerciais, clientes, patrocínios e conteúdo da casa ---------- */
  var AN_SP = [
    { k: 'tv', n: 'TV Principal', ic: 'tv', onde: 'Página Início · a TV no topo', modo: 'Fila: um depois do outro', fmt: 'vídeo ou YouTube, de 15 a 60 s' },
    { k: 'news', n: 'Vitrine Notícias', ic: 'news', onde: 'Notícias · entre a manchete e “Mais notícias”', modo: 'Revezamento: um por visita', fmt: 'arte 16:9 ou vídeo curto sem som' },
    { k: 'art', n: 'Rodapé da Matéria', ic: 'pen', onde: 'Fim de todas as matérias', modo: 'Revezamento: um por visita', fmt: 'arte 16:9 ou vídeo curto sem som' },
    { k: 'live', n: 'Vitrine Ao vivo', ic: 'live', onde: 'Ao vivo · abaixo da grade do STUDIO+', modo: 'Revezamento: um por visita', fmt: 'arte 16:9 ou vídeo curto sem som' }
  ];
  var AN = { f: 'todos', sp: null, w: null };
  function anSpName(k) { for (var i = 0; i < AN_SP.length; i++) if (AN_SP[i].k === k) return AN_SP[i].n; return k; }
  function anEnd(it) { return it.ctStart ? ctEnd(it.ctStart, it.ctMonths) : ''; }
  function anSt(it) { var e = anEnd(it), l = e ? ctLeft(e) : null; return { e: e, l: l, st: !e ? 'none' : l < 0 ? 'exp' : l <= 5 ? 'soon' : 'ok' }; }
  function anOnAir(it) { return !it.paused; }
  function anMatch(it) {
    var s = anSt(it).st;
    return AN.f === 'todos' || (AN.f === 'ar' && anOnAir(it)) || (AN.f === 'pausado' && !anOnAir(it)) || (AN.f === 'vencendo' && (s === 'soon' || s === 'exp'));
  }
  function anInSp(k) { return (ST.content.commercials || []).filter(function (it) { return anOnAir(it) && adOn(it, k); }); }
  function anWhen(it) {
    var s = anSt(it);
    if (s.st === 'none') return 'sem prazo';
    if (s.st === 'exp') return 'venceu em ' + ctBR(s.e);
    if (s.st === 'soon') return s.l === 0 ? 'vence hoje' : s.l === 1 ? 'vence amanhã' : 'vence em ' + s.l + ' dias';
    return 'até ' + ctBR(s.e);
  }
  function anPiece(it, kind) {
    var s = anSt(it), off = kind === 'com' && !anOnAir(it), warn = s.st === 'soon' || s.st === 'exp';
    var src = kind === 'com' ? ({ upload: (it.fileKind === 'image' ? 'Imagem' : 'Vídeo'), youtube: 'YouTube', instagram: 'Instagram', tiktok: 'TikTok' }[it.source] || 'Peça') + (it.link ? ' · com link' : '') : 'Em Notícias';
    var h = '<div class="an-pc' + (off ? ' off' : '') + '"><div class="an-pr"><span class="adv-k ' + kind + '">' + (kind === 'com' ? 'Comercial' : 'Publicidade') + '</span><div class="an-tx"><b>' + esc(it.title || 'Sem título') + '</b>' +
      '<small class="' + (warn ? 'w' : '') + '">' + (it.exCli ? 'Ex-cliente: ' + esc(it.exCli) + ' · ' : '') + (kind === 'com' ? (off ? 'Pausado' : 'No ar') + ' · ' : '') + esc(src) + ' · ' + esc(anWhen(it)) + '</small></div></div>';
    if (kind === 'com') h += '<div class="an-pl">' + AN_SP.map(function (s2) { var on = adOn(it, s2.k); return '<button type="button" class="an-chip' + (on ? ' on' : '') + '" data-an-pl="' + s2.k + '" data-id="' + esc(it.id) + '" aria-pressed="' + on + '">' + s2.n + '</button>'; }).join('') + '</div>';
    h += '<div class="an-acts"><button type="button" data-adv-edit="' + kind + ':' + esc(it.id) + '">' + ico('edit') + 'Editar</button>' +
      (kind === 'com' ? '<button type="button" data-an-pause="' + esc(it.id) + '">' + (off ? '▶ Retomar' : '❚❚ Pausar') + '</button>' : '') +
      '<button type="button" class="d" data-an-del="' + kind + ':' + esc(it.id) + '">' + ico('trash') + 'Apagar</button></div></div>';
    return h;
  }
  function anRows(list) {
    var st = adStats(), rows = '', tv = 0, tc = 0, nf = function (x) { return Math.round(x).toLocaleString('pt-BR'); };
    list.forEach(function (it) {
      AN_SP.forEach(function (s) { if (!adOn(it, s.k)) return; var x = (st[it.id] || {})[s.k] || { v: 0, c: 0 }; tv += x.v || 0; tc += x.c || 0; rows += '<tr><td>' + esc(it.title || 'Comercial') + '<br><small>' + s.n + '</small></td><td class="r">' + nf(x.v || 0) + '</td><td class="r">' + nf(x.c || 0) + '</td></tr>'; });
    });
    return { rows: rows, v: tv, c: tc, nf: nf };
  }
  function renderAnunciantes() {
    var c = ST.content, advs = c.advertisers || [];
    var advOk = function (id) { return !!id && advs.some(function (x) { return x.id === id; }); }; /* peça com anunciante que não existe mais conta como da casa */
    var coms = function (id) { return (c.commercials || []).filter(function (it) { return id ? it.advId === id : !advOk(it.advId); }); };
    var spons = function (id) { return (c.news || []).filter(function (n) { return n.sponsored && (id ? n.advId === id : !advOk(n.advId)); }); };
    var canPk = tabAllowed(['pacotes']);
    /* espaços comerciais */
    var spaces = '<div class="an-spaces">' + AN_SP.map(function (s) {
      var l = anInSp(s.k), pagos = l.filter(function (x) { return advOk(x.advId); }).length, casa = l.length - pagos;
      return '<button type="button" class="an-sp' + (AN.sp === s.k ? ' on' : '') + '" data-an-sp="' + s.k + '" aria-expanded="' + (AN.sp === s.k) + '"><span class="an-ic">' + ico(s.ic) + '</span><b>' + s.n + '</b><small>' + esc(s.onde) + '</small>' +
        (pagos ? '<span class="an-st sold">' + pagos + ' cliente' + (pagos > 1 ? 's' : '') + (casa ? ' + ' + casa + ' da casa' : '') + '</span>' : '<span class="an-st free">Livre para venda' + (casa ? ' · ' + casa + ' da casa' : '') + '</span>') + '</button>';
    }).join('') + '</div>';
    if (AN.sp) {
      var s0 = AN_SP.filter(function (x) { return x.k === AN.sp; })[0], l0 = anInSp(AN.sp);
      spaces += '<div class="an-panel"><h3>' + s0.n + '</h3><p>' + esc(s0.onde) + '<br><b>' + s0.modo + '</b> · formato ideal: ' + s0.fmt + '</p>' +
        (l0.length ? l0.map(function (it, i) { var a = advs.find(function (x) { return x.id === it.advId; }); return '<div class="an-q"><span class="n">' + (i + 1) + '</span><div class="an-tx"><b>' + esc(it.title || 'Comercial') + '</b><small>' + (a ? esc(a.name) + ' · ' + esc(anWhen(it)) : 'Conteúdo da casa') + '</small></div><button type="button" class="icon-btn" data-adv-edit="com:' + esc(it.id) + '" aria-label="Editar">' + ico('edit') + '</button></div>'; }).join('') : '<p class="an-empty">Nenhum anúncio aqui. Espaço livre para venda.</p>') +
        (AN.sp === 'tv' && l0.length > 1 ? '<button type="button" class="lnk" data-tab-go="commercials">Mudar a ordem de exibição na TV Principal ›</button>' : '') +
        '<button type="button" class="btn btn-primary an-full" data-an-new="' + s0.k + '">+ Anúncio neste espaço</button></div>';
    }
    /* clientes */
    var card = function (a) {
      var cl = coms(a.id), sl = spons(a.id), all = cl.concat(sl);
      var vis = cl.filter(anMatch).map(function (x) { return anPiece(x, 'com'); }).join('') + sl.filter(function (x) { return AN.f !== 'pausado' && anMatch(x); }).map(function (x) { return anPiece(x, 'pat'); }).join('');
      if (AN.f !== 'todos' && !vis) return '';
      var al = ctAdvAlert(a.id), ends = all.map(anEnd).filter(Boolean).sort(), last = ends[ends.length - 1];
      var tag = al ? '<span class="an-ct w">' + esc(al.label) + '</span>' : last ? '<span class="an-ct">Contrato até ' + ctBR(last) + '</span>' : '<span class="an-ct n">Sem prazo cadastrado</span>';
      var r = anRows(cl);
      return '<div class="an-card' + (al ? ' alert' : '') + '"><div class="an-ch"><div class="an-av">' + esc((a.name || '?').trim().charAt(0).toUpperCase()) + '</div><div class="an-tx"><h3>' + esc(a.name) + '</h3>' +
        (a.contact || a.phone ? '<small>' + esc([a.contact, a.phone].filter(Boolean).join(' · ')) + '</small>' : '') + tag + '</div>' +
        '<button type="button" class="icon-btn" data-adv-edit="adv:' + esc(a.id) + '" aria-label="Editar cliente">' + ico('edit') + '</button><button type="button" class="icon-btn danger" data-adv-del="' + esc(a.id) + '" aria-label="Excluir cliente">' + ico('trash') + '</button></div>' +
        (vis ? '<div class="an-pcs">' + vis + '</div>' : '<p class="an-empty">Nenhum anúncio ainda.</p>') +
        '<div class="an-add"><button type="button" data-an-new="" data-cli="' + esc(a.id) + '">+ Anúncio</button><button type="button" data-adv-new="pat:' + esc(a.id) + '">+ Matéria paga</button></div>' +
        (al ? '<button type="button" class="btn btn-ghost an-full an-renew" data-adv-edit="' + al.kind + ':' + esc(al.it.id) + '">Renovar contrato</button>' : '') +
        (canPk ? '<button type="button" class="btn btn-ghost an-full" data-an-ctr="' + esc(a.id) + '">Gerar contrato ›</button>' : '') +
        (cl.length ? '<details class="an-rep"><summary>Ver resultado do cliente ›</summary><table><tr><th>Peça · espaço</th><th class="r">Vistas</th><th class="r">Cliques</th></tr>' + r.rows +
          '<tr class="t"><td>Total</td><td class="r">' + r.nf(r.v) + '</td><td class="r">' + r.nf(r.c) + '</td></tr></table></details>' : '') + '</div>';
    };
    var cards = advs.map(card).join('');
    var orphanC = coms('').filter(function (x) { return !x.exCli; }), orphanS = spons(''), exC = coms('').filter(function (x) { return x.exCli; });
    var home = orphanC.filter(anMatch).map(function (x) { return anPiece(x, 'com'); }).join('') + orphanS.filter(function (x) { return AN.f !== 'pausado' && anMatch(x); }).map(function (x) { return anPiece(x, 'pat'); }).join('');
    /* resultado por espaço */
    var st = adStats(), rep = '<tr><th>Espaço</th><th class="r">Vistas</th><th class="r">Cliques</th><th class="r">Taxa</th></tr>';
    AN_SP.forEach(function (s) { var v = 0, k = 0; (c.commercials || []).forEach(function (it) { var x = (st[it.id] || {})[s.k]; if (x) { v += x.v || 0; k += x.c || 0; } }); rep += '<tr><td>' + s.n + '</td><td class="r">' + (v ? v.toLocaleString('pt-BR') : '—') + '</td><td class="r">' + (k ? k.toLocaleString('pt-BR') : '—') + '</td><td class="r">' + (v ? (k / v * 100).toFixed(1).replace('.', ',') + '%' : '—') + '</td></tr>'; });
    var fb = function (k, t) { return '<button type="button" class="chip" data-an-f="' + k + '" aria-pressed="' + (AN.f === k) + '">' + t + '</button>'; };
    return '<div class="work-head"><h1>Anunciantes</h1><button type="button" class="btn btn-primary" data-an-new="">' + ico('plus') + 'Novo anúncio</button></div>' +
      '<p class="work-lead">O que está livre para vender, o que cada cliente comprou e como está indo.</p>' +
      '<div class="an-links"><button type="button" class="lnk" data-adv-new="adv:">+ Novo cliente</button>' + (canPk ? '<button type="button" class="lnk" data-tab-go="pacotes">Montar proposta (Pacotes) ›</button>' : '') + '</div>' +
      '<h2 class="an-h">Espaços comerciais <span>toque para ver a fila</span></h2>' + spaces +
      '<h2 class="an-h">Clientes</h2><div class="chips an-f">' + fb('todos', 'Todos') + fb('ar', 'No ar') + fb('pausado', 'Pausados') + fb('vencendo', 'Vencendo') + '</div>' +
      (advs.length ? (cards || '<p class="an-empty">Nada neste filtro.</p>') : '<div class="empty"><strong>Nenhum cliente ainda</strong>Toque em “+ Novo cliente” para começar.</div>') +
      '<h2 class="an-h">Patrocínios</h2><div class="an-pat">' +
        '<button type="button" class="an-pa" data-adv-new="pat:">' + ico('news') + '<span><b>Matéria publicitária</b><small>Matéria paga em Notícias, com a etiqueta “Publicidade”</small></span><i>›</i></button>' +
        (tabAllowed(['gastro']) ? '<button type="button" class="an-pa" data-tab-go="gastro">' + ico('star') + '<span><b>TOP 10 do Guia Gastronômico</b><small>Restaurantes parceiros pagos · aba Guia</small></span><i>›</i></button>' : '') +
        (tabAllowed(['cultura']) ? '<button type="button" class="an-pa" data-tab-go="cultura">' + ico('star') + '<span><b>Agenda Cultural</b><small>Eventos patrocinados · aba Agenda Cultural</small></span><i>›</i></button>' : '') + '</div>' +
      '<h2 class="an-h">Conteúdo da casa</h2><div class="an-card home"><div class="an-ch"><div class="an-av casa">TV</div><div class="an-tx"><h3>Suas peças próprias</h3><small>Televisão Studio e Dr. Paulo Reis. Não entram em relatório de cliente. Para passar uma peça para um cliente, toque em Editar e escolha o anunciante.</small></div></div>' +
        (home ? '<div class="an-pcs">' + home + '</div>' : '<p class="an-empty">' + (orphanC.length || orphanS.length ? 'Nada neste filtro.' : 'Nenhuma peça própria.') + '</p>') +
        '<div class="an-add"><button type="button" data-an-new="" data-cli="casa">+ Peça própria</button></div></div>' +
      (exC.length ? '<h2 class="an-h">Anúncios de ex-clientes <span>pausados, fora do site</span></h2><div class="an-card home"><p class="an-sub" style="margin:0">Peças de clientes removidos. Para voltar ao ar, toque em Editar e escolha o cliente; depois em Retomar.</p><div class="an-pcs">' + exC.map(function (x) { return anPiece(x, 'com'); }).join('') + '</div></div>' : '') +
      ctPanelHTML() +
      '<h2 class="an-h">Resultado por espaço</h2><div class="an-card"><table class="an-tb">' + rep + '</table><p class="an-note">Visualizações e cliques reais dos comerciais. Ajuda a definir o preço de cada espaço.</p></div>' +
      '<details class="adv-help"><summary>Qual a diferença entre Comercial e Matéria publicitária?</summary><div class="adv-hg">' +
        '<div><span class="adv-k com">Comercial</span><p><b>É o anúncio pronto do cliente</b>: um vídeo ou uma imagem. Passa nos espaços comerciais que você marcar; quando há vários no mesmo espaço, eles se revezam.</p></div>' +
        '<div><span class="adv-k pat">Matéria publicitária</span><p><b>É um texto em formato de notícia</b>, pago pelo cliente. Aparece em Notícias, sempre com a etiqueta “Publicidade”.</p></div></div></details>';
  }
  /* remover cliente: o painel pergunta o que fazer com os anúncios dele (nada de cliente removido fica no ar como conteúdo da casa) */
  function anDelAsk(id, btn) {
    var c = ST.content, a = (c.advertisers || []).find(function (x) { return x.id === id; }); if (!a) return;
    var nc = (c.commercials || []).filter(function (x) { return x.advId === id; }).length, nm = (c.news || []).filter(function (x) { return x.sponsored && x.advId === id; }).length;
    if (!nc && !nm) { if (!armed(btn)) return; return anDelRun(id, 'apagar', ''); }
    var outros = (c.advertisers || []).filter(function (x) { return x.id !== id; });
    var pecas = [nc ? nc + ' comercia' + (nc === 1 ? 'l' : 'is') : '', nm ? nm + ' matéria' + (nm === 1 ? '' : 's') + ' publicitária' + (nm === 1 ? '' : 's') : ''].filter(Boolean).join(' e ');
    sheet.innerHTML = '<div class="sheet-box an-wiz"><div class="sheet-head"><h2>Remover ' + esc(a.name) + '</h2><button class="icon-btn" data-sheetclose aria-label="Fechar">' + ico('close') + '</button></div>' +
      '<p class="an-sub">Este cliente tem ' + pecas + '. O que fazer com eles?</p>' +
      '<button type="button" class="an-opt" data-an-rm="pausar">' + ico('close') + '<span><b>Pausar tudo (recomendado)</b><small>Os comerciais saem do site na hora e ficam guardados em “Anúncios de ex-clientes”. Se o cliente voltar, é só retomar.' + (nm ? ' As matérias publicitárias seguem a caixinha abaixo.' : '') + '</small></span></button>' +
      (nm ? '<label class="an-ck"><input type="checkbox" id="an-rm-mat"><span><b>Apagar também ' + (nm === 1 ? 'a matéria publicitária' : 'as ' + nm + ' matérias publicitárias') + '</b><small>Desmarcado: ' + (nm === 1 ? 'a matéria continua' : 'as matérias continuam') + ' no ar, com a etiqueta “Publicidade”.</small></span></label>' : '') +
      '<button type="button" class="an-opt" data-an-rm="apagar">' + ico('trash') + '<span><b>Apagar tudo</b><small>Remove o cliente e apaga de vez ' + pecas + '. Não dá para desfazer.</small></span></button>' +
      (outros.length ? '<div class="an-opt an-mv">' + ico('ads') + '<span><b>Passar para outro cliente</b><small>Para troca de nome ou de empresa. Os anúncios continuam no ar com o novo cliente.</small><select id="an-rm-para">' + outros.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.name) + '</option>'; }).join('') + '</select><button type="button" class="btn btn-ghost an-full" data-an-rm="mover">Passar e remover</button></span></div>' : '') +
      '</div>';
    sheet.hidden = false; document.body.style.overflow = 'hidden'; AN.rm = id;
  }
  function anDelRun(id, modo, para, mat) {
    api({ action: 'adv_remove', id: id, modo: modo, para: para || '', mat: mat ? '1' : '' }).then(function (j) { closeSheet(); AN.rm = null; toast(j.msg || 'Cliente removido.'); render(); }).catch(function (er) { toast(er.message, true); });
  }
  sheet.addEventListener('click', function (e) {
    if (!AN.rm) return; var t = e.target.closest('[data-an-rm]'); if (!t) { if (e.target.closest('[data-sheetclose]') || e.target === sheet) AN.rm = null; return; }
    var m = t.getAttribute('data-an-rm');
    var mat = m === 'pausar' && (document.getElementById('an-rm-mat') || {}).checked;
    if ((m === 'apagar' || mat) && !armed(t)) return;
    anDelRun(AN.rm, m, m === 'mover' ? (document.getElementById('an-rm-para') || {}).value : '', mat);
  });
  function anWizard() {
    var W = AN.w, c = ST.content, advs = c.advertisers || [];
    var bar = '<div class="an-steps">' + [1, 2].map(function (i) { return '<i class="' + (i <= W.step ? 'on' : '') + '"></i>'; }).join('') + '<i></i></div>';
    var opt = function (attr, v, on, ic, t, s) { return '<button type="button" class="an-opt' + (on ? ' on' : '') + '" ' + attr + '="' + esc(v) + '">' + ico(ic) + '<span><b>' + esc(t) + '</b><small>' + esc(s) + '</small></span><em>' + (on ? '✓' : '') + '</em></button>'; };
    var body;
    if (W.step === 1) body = '<h3>1. Para qual cliente?</h3><p class="an-sub">Escolha o cliente ou marque como conteúdo da casa.</p>' +
      advs.map(function (a) { var al = ctAdvAlert(a.id); return opt('data-an-wc', a.id, W.cli === a.id, 'ads', a.name, al ? al.label : (a.contact || 'Cliente')); }).join('') +
      opt('data-an-wc', 'casa', W.cli === 'casa', 'tv', 'Conteúdo da casa', 'Peça própria, sem cliente') +
      '<button type="button" class="an-opt" data-adv-new="adv:">' + ico('plus') + '<span><b>Novo cliente</b><small>Cadastre primeiro o cliente; depois volte em “+ Novo anúncio”.</small></span></button>' +
      '<button type="button" class="btn btn-primary an-full" data-an-wn' + (W.cli ? '' : ' disabled') + '>Continuar</button>';
    else body = '<h3>2. Onde vai aparecer?</h3><p class="an-sub">Pode marcar mais de um espaço. No próximo passo você envia o vídeo ou a arte, o link e o período do contrato.</p>' +
      AN_SP.map(function (s) { var n = anInSp(s.k).filter(function (x) { return advs.some(function (y) { return y.id === x.advId; }); }).length; return opt('data-an-wp', s.k, W.pl.indexOf(s.k) > -1, s.ic, s.n, s.onde + ' · ' + s.fmt + (n ? ' · ' + n + ' cliente(s) no revezamento' : ' · livre')); }).join('') +
      '<div class="an-add"><button type="button" data-an-wb>Voltar</button></div><button type="button" class="btn btn-primary an-full" data-an-wn' + (W.pl.length ? '' : ' disabled') + '>Continuar</button>';
    sheet.innerHTML = '<div class="sheet-box an-wiz"><div class="sheet-head"><h2>Novo anúncio</h2><button class="icon-btn" data-sheetclose aria-label="Fechar">' + ico('close') + '</button></div>' + bar + body + '</div>';
    sheet.hidden = false; document.body.style.overflow = 'hidden';
  }
  function anWizardEnd() {
    var W = AN.w; closeSheet(); AN.w = null;
    openForm('commercials', null);
    FORM.values.advId = W.cli === 'casa' ? '' : W.cli;
    AN_SP.forEach(function (s) { FORM.values['pl_' + s.k] = W.pl.indexOf(s.k) > -1 ? '1' : ''; });
    drawForm();
  }
  sheet.addEventListener('click', function (e) {
    if (!AN.w) return; var t;
    if ((t = e.target.closest('[data-an-wc]'))) { AN.w.cli = t.getAttribute('data-an-wc'); return anWizard(); }
    if ((t = e.target.closest('[data-an-wp]'))) { var k = t.getAttribute('data-an-wp'), i = AN.w.pl.indexOf(k); if (i > -1) AN.w.pl.splice(i, 1); else AN.w.pl.push(k); return anWizard(); }
    if (e.target.closest('[data-an-wb]')) { AN.w.step = 1; return anWizard(); }
    if ((t = e.target.closest('[data-an-wn]'))) { if (t.disabled) return; if (AN.w.step === 1) { AN.w.step = AN.w.pl.length ? 2 : 2; return anWizard(); } return anWizardEnd(); }
    if (e.target.closest('[data-adv-new="adv:"]')) { AN.w = null; closeSheet(); openForm('advertisers', null); }
  });
  work.addEventListener('click', function (e) {
    var t;
    if ((t = e.target.closest('[data-an-sp]'))) { var k = t.getAttribute('data-an-sp'); AN.sp = AN.sp === k ? null : k; render(); return; }
    if ((t = e.target.closest('[data-an-f]'))) { AN.f = t.getAttribute('data-an-f'); render(); return; }
    if ((t = e.target.closest('[data-an-new]'))) {
      var sp = t.getAttribute('data-an-new'), cli = t.getAttribute('data-cli') || null;
      AN.w = { step: cli ? 2 : 1, cli: cli, pl: sp ? [sp] : [] };
      if (cli && sp) return anWizardEnd();
      return anWizard();
    }
    if ((t = e.target.closest('[data-an-ctr]'))) { ctrPick(t.getAttribute('data-an-ctr')); ST.pk = 'contrato'; ST.tab = 'pacotes'; render(); window.scrollTo(0, 0); return; }
    if ((t = e.target.closest('[data-an-pl]'))) {
      var id = t.getAttribute('data-id'), it = (ST.content.commercials || []).find(function (x) { return x.id === id; }), pl = t.getAttribute('data-an-pl'), on = !adOn(it, pl);
      api({ action: 'com_patch', id: id, field: 'pl_' + pl, v: on ? '1' : '' }).then(function () { toast(on ? 'Passa a aparecer em ' + anSpName(pl) + '.' : 'Saiu de ' + anSpName(pl) + '.'); render(); }).catch(function (er) { toast(er.message, true); });
      return;
    }
    if ((t = e.target.closest('[data-an-pause]'))) {
      var pid = t.getAttribute('data-an-pause'), pit = (ST.content.commercials || []).find(function (x) { return x.id === pid; }), np = !pit.paused;
      api({ action: 'com_patch', id: pid, field: 'paused', v: np ? '1' : '' }).then(function () { toast(np ? 'Pausado: saiu do site, mas não foi apagado.' : 'Voltou ao ar.'); render(); }).catch(function (er) { toast(er.message, true); });
      return;
    }
    if ((t = e.target.closest('[data-an-del]'))) {
      if (!armed(t)) return;
      var pp = t.getAttribute('data-an-del').split(':');
      api({ action: 'delete', col: pp[0] === 'com' ? 'commercials' : 'news', id: pp[1] }).then(function (j) { toast(j.msg || 'Excluído.'); render(); }).catch(function (er) { toast(er.message, true); });
    }
  });
  work.addEventListener('click', function (e) {
    var t = e.target.closest('[data-adv-new], [data-adv-edit], [data-adv-del]'); if (!t) return;
    var c = ST.content;
    if (t.hasAttribute('data-adv-del')) { anDelAsk(t.getAttribute('data-adv-del'), t); return; }
    var p = (t.getAttribute('data-adv-new') || t.getAttribute('data-adv-edit')).split(':'), kind = p[0], id = p[1];
    var col = kind === 'adv' ? 'advertisers' : kind === 'com' ? 'commercials' : 'news';
    if (t.hasAttribute('data-adv-edit')) { var it = (c[col] || []).find(function (x) { return x.id === id; }); if (it) openForm(col, it); return; }
    openForm(col, null);
    if (kind === 'com') { FORM.values.advId = id; drawForm(); }
    if (kind === 'pat') { FORM.values.sponsored = '1'; FORM.values.advId = id; FORM.values.ed = 'cidade'; drawForm(); }
  });
  work.addEventListener('click', function (e) { if (e.target.closest('[data-adreset]')) { try { localStorage.removeItem('tvs_adstats'); } catch (er) {} if (window.TVS_SRV) window.TVS_SRV.adreset(); toast('Contagem dos comerciais zerada.'); render(); } });
  function renderMetrics() {
    var per = ST.mper, f = { hoje: 0.035, '7d': 0.24, '30d': 1, ano: 11.5 }[per];
    var nf = function (x) { return Math.round(x).toLocaleString('pt-BR'); };
    var msgs = ST.messages || [];
    var nl = msgs.filter(function (m) { return m.subject === 'Newsletter'; }).length;
    var pautas = msgs.filter(function (m) { return /Você no Studio/.test(m.subject || ''); }).length;
    var nnews = (ST.content.news || []).length;
    var chip = function (k, l) { return '<button class="chip" data-mper="' + k + '" aria-pressed="' + (per === k) + '">' + l + '</button>'; };
    var kp = function (n, v, d, real) { return '<div class="m-k' + (real ? ' real' : '') + '"><span>' + n + '</span><strong>' + v + '</strong><em>' + d + '</em></div>'; };
    var dv = { hoje: ['+4%', '+3%', '+6%', '+2%', '+5%'], '7d': ['+8%', '+6%', '+11%', '+4%', '+9%'], '30d': ['+12%', '+9%', '+18%', '+7%', '+15%'], ano: ['+64%', '+58%', '+81%', '+40%', '+72%'] }[per];
    // série do gráfico
    var n, lab, base;
    if (per === 'hoje') { n = 24; lab = function (i) { return i + 'h'; }; base = function (i) { return 120 + 260 * Math.max(0, Math.sin((i - 5) / 24 * Math.PI)) + (i >= 18 && i <= 21 ? 160 : 0); }; }
    else if (per === '7d') { var dd = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']; n = 7; lab = function (i) { return dd[i]; }; base = function (i) { return 5600 + i * 180 + (i > 4 ? -700 : 0); }; }
    else if (per === 'ano') { var mm = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']; n = 12; lab = function (i) { return mm[i]; }; base = function (i) { return 110000 + i * 9500 + (i % 3) * 4000; }; }
    else { n = 30; lab = function (i) { return String(i + 1); }; base = function (i) { return 4800 + i * 95 + ((i * 7) % 5) * 240 - (i % 7 > 4 ? 600 : 0); }; }
    var A = [], B = [], L = [];
    for (var i = 0; i < n; i++) { A.push(base(i)); B.push(base(i) * 0.42 + ((i * 3) % 4) * 30); L.push(lab(i)); }
    var W = 600, H = 200, P = 8, mx = Math.max.apply(null, A) * 1.1;
    var X = function (k) { return k * W / (n - 1); }, Y = function (val) { return H - P - (val / mx) * (H - 2 * P); };
    var pa = A.map(function (val, k) { return (k ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(val).toFixed(1); }).join(' ');
    var pb = B.map(function (val, k) { return (k ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(val).toFixed(1); }).join(' ');
    var grid = ''; for (var gq = 0; gq < 4; gq++) { var gy = P + gq * (H - 2 * P) / 3; grid += '<line x1="0" y1="' + gy + '" x2="' + W + '" y2="' + gy + '" stroke="rgba(255,255,255,.07)"/>'; }
    var step = Math.ceil(n / 6), ax = ''; L.forEach(function (l, k) { if (k % step === 0 || k === n - 1) ax += '<span>' + l + '</span>'; });
    var svg = '<svg class="m-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Pessoas por período no portal e no ao vivo">' + grid +
      '<path d="' + pa + ' L' + W + ' ' + (H - P) + ' L0 ' + (H - P) + ' Z" fill="#ff7a00" fill-opacity=".14"/><path d="' + pa + '" fill="none" stroke="#ff7a00" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="' + pb + '" fill="none" stroke="#c9cbd1" stroke-width="2" stroke-dasharray="6 5"/></svg>';
    var bar = function (l, p, s) { return '<div class="m-bar' + (s ? ' s' : '') + '"><div><span>' + l + '</span><strong>' + p + '%</strong></div><p><i style="width:' + p + '%"></i></p></div>'; };
    var adj = per === 'hoje' ? 0.81 : per === '7d' ? 0.91 : per === 'ano' ? 1.28 : 1;
    var pr = [['Bom Dia Studio', 1420], ['Jornal 1ª ed.', 2950], ['Studio Esporte', 2310], ['Jornal 2ª ed.', 3840], ['TV em Pauta', 1980], ['Papo de Estúdio', 1260]];
    var top = (ST.content.news || []).slice(0, 5);
    var tw = [48200, 36900, 28400, 21700, 19300];
    return '<div class="work-head"><h1>Métricas</h1><button class="btn btn-primary" data-mkit>Gerar mídia kit (PDF)</button></div>' +
      '<p class="work-lead">Quantas pessoas acessaram o portal e assistiram ao vivo. São estes números que você mostra para vender anúncios.</p>' +
      '<span class="m-flag">NÚMEROS DE AUDIÊNCIA FICTÍCIOS · os contornados em laranja são reais desta prévia</span>' +
      '<div class="chips m-per">' + chip('hoje', 'Hoje') + chip('7d', '7 dias') + chip('30d', '30 dias') + chip('ano', 'Ano') + '</div>' +
      '<div class="m-kpis">' +
        kp('Usuários únicos', nf(184500 * f), dv[0] + ' vs. período anterior') +
        kp('Páginas vistas', nf(612300 * f), dv[1] + ' vs. período anterior') +
        kp('Assistiram ao vivo', nf(96200 * f), dv[2] + ' vs. período anterior') +
        kp('Pico ao vivo ao mesmo tempo', nf(3840 * adj), dv[3] + ' vs. período anterior') +
        kp('Impressões de anúncios', nf(1450000 * f), dv[4] + ' vs. período anterior') +
        kp('Tempo médio no site', '3m 42s', 'por visita') +
        kp('Notícias publicadas', String(nnews), 'real · painel', 1) +
        kp('Inscritos na newsletter', String(nl), 'real · formulário do site', 1) +
        kp('Pautas do Você no Studio', String(pautas), 'real · formulário do site', 1) +
      '</div>' +
      '<div class="m-grid"><div class="m-card"><h2>Pessoas por ' + (per === 'hoje' ? 'hora' : per === 'ano' ? 'mês' : 'dia') + '</h2><div class="m-legend"><span><i></i>Portal</span><span><i class="b"></i>Ao vivo</span></div>' + svg + '<div class="m-axis">' + ax + '</div></div>' +
        '<div class="m-card"><h2>Aparelhos</h2>' + bar('Celular', 71) + bar('Computador', 21) + bar('iPad / tablet', 8) +
        '<h2 style="margin-top:16px">De onde vêm</h2>' + bar('Google', 38, 1) + bar('Instagram', 22, 1) + bar('WhatsApp', 17, 1) + bar('Acesso direto', 15, 1) + bar('Facebook e outros', 8, 1) + '</div></div>' +
      '<div class="m-grid"><div class="m-card"><h2>Audiência ao vivo por programa <small>· pico de pessoas ao mesmo tempo</small></h2><div class="m-cols">' +
        pr.map(function (p) { return '<div>' + nf(p[1] * adj) + '<i style="height:' + Math.round(p[1] / 3840 * 100) + '%"></i></div>'; }).join('') + '</div><div class="m-names">' + pr.map(function (p) { return '<span>' + p[0] + '</span>'; }).join('') + '</div></div>' +
        '<div class="m-card"><h2>Principais cidades</h2>' + bar('[Cidade 1]', 42) + bar('[Cidade 2]', 18) + bar('[Cidade 3]', 11) + bar('Outras', 29) + '</div></div>' +
      '<div class="m-card" style="margin-top:12px"><h2>Notícias mais lidas</h2><div class="m-tbl"><table><thead><tr><th>#</th><th>Título</th><th class="r">Leituras</th></tr></thead><tbody>' +
        (top.length ? top.map(function (it, k) { return '<tr><td class="o">' + (k + 1) + '</td><td>' + esc(it.title) + '</td><td class="r">' + nf(tw[k] * f) + '</td></tr>'; }).join('') : '<tr><td colspan="3" class="muted">Publique notícias para ver o ranking.</td></tr>') +
      '</tbody></table></div></div>' +
      adReport(nf) +
      '<div class="m-card" style="margin-top:12px"><h2>Projeção para o mídia kit <small>· exemplo, não são dados reais</small></h2><div class="m-tbl"><table><thead><tr><th>Formato</th><th>Anunciante</th><th class="r">Impressões</th><th class="r">Cliques</th><th class="r">CTR</th></tr></thead><tbody>' +
        [['Comercial na TV do site', '[Anunciante A]', 420000, 0.008], ['Publicidade nas notícias', '[Anunciante B]', 380000, 0.011], ['Vídeo antes do ao vivo', '[Anunciante C]', 260000, 0.024], ['Publicidade no Ao vivo', '[Anunciante D]', 310000, 0.009], ['Matéria publicitária', '[Anunciante E]', 80000, 0.019]].map(function (a) {
          var im = a[2] * f; return '<tr><td><strong>' + a[0] + '</strong></td><td class="muted">' + a[1] + '</td><td class="r">' + nf(im) + '</td><td class="r">' + nf(im * a[3]) + '</td><td class="r o">' + (a[3] * 100).toFixed(1).replace('.', ',') + '%</td></tr>';
        }).join('') + '</tbody></table></div></div>' +
      '<p class="m-src">Na versão publicada, os números vêm do Google Analytics 4, do player do ao vivo e do Google Ad Manager.</p>';
  }


  /* ---------- Ao vivo: grade, enquete e comentários ---------- */
  IC.live = '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="m8 2 4 4 4-4"/><circle cx="12" cy="12.5" r="2.2"/>';
  var DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], DIAS_L = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  var CATS = ['JORNALISMO', 'ESPORTE', 'ENTREVISTAS', 'PODCAST', 'ENTRETENIMENTO', 'NOTÍCIAS DA CIDADE', 'VARIEDADES', 'RELIGIOSO', 'INFANTIL'];
  ST.liveTab = 'tv'; ST.gDay = new Date().getDay(); ST.cmF = 'pendente';
  function liveData() { try { return window.TVS_STORE.publicContent(); } catch (e) { return ST.content; } }
  function pendCount() { var l = (liveData().comments || []); return l.filter(function (c) { return c.status === 'pendente'; }).length; }
  function gRow(r) {
    var progs = (ST.content.programs || []);
    var cats = CATS.indexOf(r.t) > -1 || !r.t ? CATS : [r.t].concat(CATS);
    return '<div class="g-ed" data-gid="' + esc(r.id || '') + '"><input type="time" class="h" value="' + esc(r.h || '') + '" aria-label="Horário">' +
      '<select class="prog" aria-label="Vídeo que vai passar"><option value="">' + (progs.length ? 'Escolha o vídeo da TV…' : 'Cadastre vídeos em “Vídeos da TV”') + '</option>' + progs.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === r.prog ? ' selected' : '') + '>' + esc(p.title) + '</option>'; }).join('') + '</select>' +
      '<button class="rm" data-g-rm aria-label="Remover horário">' + ico('trash') + '</button>' +
      '<input class="p" maxlength="80" value="' + esc(r.p || '') + '" placeholder="Nome que aparece na grade" aria-label="Nome na grade">' +
      '<select class="t cat" aria-label="Categoria">' + cats.map(function (c) { return '<option' + (c === r.t ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div>';
  }

  IC.bolt = '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>';
  function renderPlantao() {
    var c = ST.content, list = (c.news || []).filter(function (n) { return n.plantao; });
    var semV = list.filter(function (n) { return !n.video && !n.vfile; }).length;
    var fila = (c.drafts || []).filter(function (d) { return d.plantao; }).length;
    var card = function (n) {
      var v = n.vfile ? '<span class="pl-v ok">▶ Vídeo enviado</span>' : n.video ? '<span class="pl-v ok">▶ YouTube</span>' : '<span class="pl-v no">Sem vídeo</span>';
      return '<div class="pl-card"><div class="pl-info"><span class="pl-tag">PLANTÃO</span><small>' + esc(fmtDate(n.created)) + '</small>' + v + '<h3>' + esc(n.title) + '</h3></div>' +
        '<div class="pl-acts"><button class="btn btn-primary" data-pl-vid="' + esc(n.id) + '">' + (n.video || n.vfile ? 'Trocar vídeo' : '+ Adicionar vídeo') + '</button><button class="btn btn-ghost" data-pl-edit="' + esc(n.id) + '">Editar notícia</button><button class="btn btn-ghost" data-pl-off="' + esc(n.id) + '">Tirar do plantão</button></div></div>';
    };
    return '<div class="work-head"><h1>Plantão</h1><button class="btn btn-primary" data-pl-new>' + ico('plus') + 'Nova notícia de plantão</button></div>' +
      '<p class="work-lead">Notícias urgentes que passam na faixa vermelha no topo do site. Toque em “Adicionar vídeo” para colocar o link do YouTube ou enviar e gravar o vídeo: na matéria aparece o botão “Assistir ao vídeo”.</p>' +
      (fila ? '<button class="pl-fila" data-pl-fila><b>' + fila + '</b> plantão' + (fila > 1 ? 'ões esperando' : ' esperando') + ' aprovação na Redação<span>Abrir fila ›</span></button>' : '') +
      (semV && list.length ? '<p class="pl-warn">' + semV + ' de ' + list.length + ' sem vídeo.</p>' : '') +
      (list.length ? '<div class="pl-list">' + list.map(card).join('') + '</div>' : '<div class="empty">Nenhuma notícia no plantão agora. Toque em “Nova notícia de plantão” ou marque “Plantão” em uma notícia.</div>');
  }
  work.addEventListener('click', function (e) {
    var t, byId = function (id) { return (ST.content.news || []).find(function (n) { return n.id === id; }); };
    if ((t = e.target.closest('[data-pl-new]'))) { openForm('news', null); FORM.values.plantao = '1'; drawForm(); return; }
    if ((t = e.target.closest('[data-pl-edit]'))) { var n1 = byId(t.getAttribute('data-pl-edit')); if (n1) openForm('news', n1); return; }
    if ((t = e.target.closest('[data-pl-vid]'))) {
      var n2 = byId(t.getAttribute('data-pl-vid')); if (!n2) return;
      openForm('news', n2); if (!n2.video && !n2.vfile && MOBILE) { FORM.values.vsrc = 'upload'; drawForm(); }
      var fv = sheet.querySelector('[data-field="vsrc"]'); if (fv) setTimeout(function () { fv.scrollIntoView({ block: 'center', behavior: 'smooth' }); fv.classList.add('pl-hi'); }, 60);
      return;
    }
    if ((t = e.target.closest('[data-pl-off]'))) { api({ action: 'news_plantao', id: t.getAttribute('data-pl-off'), on: '0' }).then(function (j) { toast(j.msg); render(); }); return; }
    if ((t = e.target.closest('[data-pl-fila]'))) { ST.tab = 'redacao'; ST.fq = 'aprovar'; render(); var q = document.querySelector('.fq.pl, .fila'); if (q) q.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  });
  function renderAoVivo() {
    var L = liveData(), tab = ST.liveTab, pc = pendCount();
    var chip = function (k, l, n) { return '<button class="chip" data-lv-tab="' + k + '" aria-pressed="' + (tab === k) + '">' + l + (n ? ' <b style="margin-left:4px;padding:0 7px;border-radius:99px;background:#ff3d00;color:#fff;font-size:11px">' + n + '</b>' : '') + '</button>'; };
    if (tab !== 'enquete' && tab !== 'coment') tab = ST.liveTab = (pc ? 'coment' : 'enquete');
    var h = '<div class="work-head"><h1>Público</h1></div><p class="work-lead">A enquete e os comentários que o público faz na página Ao vivo do site.</p>' +
      '<div class="chips lv-tabs">' + chip('enquete', 'Enquete') + chip('coment', 'Comentários', pc) + '</div>';
    if (tab === 'grade') {
      ST.gDirty = false;
      var gw = L.gradeWeek || {}, day = ST.gDay, rows = (gw[day] || []).slice().sort(function (a, b) { return a.h < b.h ? -1 : 1; });
      h += '<div class="lv-days" role="group" aria-label="Dia da semana">' + DIAS.map(function (d, i) { return '<button data-g-day="' + i + '" aria-pressed="' + (i === day) + '">' + d + '<small>' + ((gw[i] || []).length) + ' prog.</small></button>'; }).join('') + '</div>' +
        '<div class="lv-card"><h3>Grade de ' + DIAS_L[day] + (day === new Date().getDay() ? ' <span class="lv-st on">hoje · no ar no site</span>' : '') + '</h3><div id="g-list">' + (rows.length ? rows.map(gRow).join('') : '<p class="muted">Nenhum programa neste dia. Toque em “Adicionar horário”.</p>') + '</div>' +
        '<div class="lv-acts"><button class="btn btn-ghost" data-g-add>+ Adicionar horário</button><button class="btn btn-primary" data-g-save>Salvar grade de ' + DIAS_L[day] + '</button></div>' +
        '<div class="lv-copy"><span>Copiar esta grade para:</span>' + DIAS.map(function (d, i) { return i === day ? '' : '<label><input type="checkbox" value="' + i + '" data-g-to> ' + d + '</label>'; }).join('') + '<button class="btn btn-ghost" data-g-copy style="min-height:36px">Copiar</button></div></div>' +
        '<p class="m-src">Escolha o horário e o <b>vídeo da TV</b>: ele entra no ar nesse horário, todo ' + DIAS_L[day].toLowerCase() + '. Nos horários sem nada marcado, a TV repete os vídeos da aba “Vídeos da TV”. Para cadastrar um vídeo novo (arquivo gravado ou link do YouTube), use a aba “Vídeos da TV”.</p>';
    } else if (tab === 'enquete') {
      var p = L.poll || {}, v = (L.pollVotes || {})[p.id] || [], tot = v.reduce(function (s, x) { return s + (x || 0); }, 0);
      h += p.q ? '<div class="lv-card"><h3>Enquete atual <span class="lv-st ' + (p.open ? 'on">Aberta para votos' : 'off">Encerrada') + '</span><span class="lv-st n">' + (p.show ? 'Resultado visível ao público' : 'Resultado escondido') + '</span></h3>' +
        '<p style="font-weight:800;font-size:16px;margin:0 0 4px">' + esc(p.q) + '</p><p class="muted" style="margin:0 0 12px">' + (p.prog ? 'Programa: ' + esc(p.prog) + ' · ' : '') + tot + ' voto' + (tot === 1 ? '' : 's') + '</p>' +
        p.opts.map(function (o, i) { var pc2 = tot ? Math.round((v[i] || 0) / tot * 100) : 0; return '<div class="pr-row"><div><span>' + esc(o) + '</span><b>' + (v[i] || 0) + ' · ' + pc2 + '%</b></div><p><i style="width:' + pc2 + '%"></i></p></div>'; }).join('') +
        '<div class="lv-acts"><button class="btn ' + (p.open ? 'btn-ghost' : 'btn-primary') + '" data-p-flag="open" data-v="' + (p.open ? '0' : '1') + '">' + (p.open ? 'Encerrar votação' : 'Reabrir votação') + '</button><button class="btn btn-ghost" data-p-flag="show" data-v="' + (p.show ? '0' : '1') + '">' + (p.show ? 'Esconder resultado do público' : 'Mostrar resultado ao público') + '</button></div></div>' : '<div class="lv-card"><p class="muted">Nenhuma enquete ainda.</p></div>';
      var progs = (ST.content.programs || []);
      h += '<div class="lv-card"><h3>Criar nova enquete</h3><p class="muted" style="margin:-4px 0 10px;font-size:13px">A enquete atual vai para o histórico com os votos.</p><div class="lv-form">' +
        '<label>Pergunta<input class="lv-in" id="pq" maxlength="140" placeholder="Ex.: Qual tema você quer ver no próximo programa?"></label>' +
        [1, 2, 3, 4, 5].map(function (n) { return '<label>Opção ' + n + (n > 2 ? ' (opcional)' : '') + '<input class="lv-in" data-po maxlength="60"></label>'; }).join('') +
        '<label>Programa<select class="lv-in" id="pp"><option value="">Sem programa</option>' + progs.map(function (x) { return '<option>' + esc(x.title) + '</option>'; }).join('') + ['Jornal Studio', 'TV em Pauta', 'Studio Esporte'].map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select></label>' +
        '<label class="lv-sw"><input type="checkbox" id="popen" checked><span>Abrir para votos agora<small>Desmarque para deixar pronta e abrir depois.</small></span></label>' +
        '<button class="btn btn-primary" data-p-new>Criar enquete</button></div></div>';
      var old = L.pollsOld || [];
      if (old.length) h += '<div class="lv-card"><h3>Histórico</h3>' + old.map(function (o) { var t2 = (o.votes || []).reduce(function (s, x) { return s + (x || 0); }, 0); var win = -1, best = -1; (o.votes || []).forEach(function (x, i) { if (x > best) { best = x; win = i; } }); return '<div class="cm-row"><div class="hd"><b>' + esc(o.q) + '</b><small>' + fmtDate(o.closedAt || o.created) + '</small></div><div class="tx muted" style="font-size:13.5px">' + t2 + ' votos' + (t2 ? ' · mais votada: ' + esc(o.opts[win]) : '') + '</div></div>'; }).join('') + '</div>';
    } else {
      var cms = L.comments || [], f = ST.cmF, cfg = L.liveCfg || { moderar: true };
      var cnt = function (s) { return cms.filter(function (c) { return c.status === s; }).length; };
      var fch = function (k, l) { return '<button class="chip" data-cm-f="' + k + '" aria-pressed="' + (f === k) + '">' + l + ' <b style="margin-left:4px">' + cnt(k) + '</b></button>'; };
      var list = cms.filter(function (c) { return c.status === f; }).sort(function (a, b) { return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.at - a.at; });
      h += '<label class="lv-sw" style="margin-bottom:12px"><input type="checkbox" id="cm-mod"' + (cfg.moderar ? ' checked' : '') + '><span>Aprovar antes de aparecer no site<small>Recomendado para uma TV. Comentários com links ou palavrões ficam sempre presos para revisão.</small></span></label>' +
        '<div class="chips lv-tabs">' + fch('pendente', 'Pendentes') + fch('aprovado', 'Aprovados') + fch('oculto', 'Ocultos') + '</div>' +
        '<div class="lv-card">' + (list.length ? list.map(function (c) {
          var a = [];
          if (c.status !== 'aprovado') a.push('<button class="btn btn-primary" data-cm="aprovar" data-id="' + esc(c.id) + '">Aprovar</button>');
          if (c.status === 'aprovado') a.push('<button class="btn btn-ghost" data-cm="' + (c.pinned ? 'desfixar' : 'fixar') + '" data-id="' + esc(c.id) + '">' + (c.pinned ? 'Desafixar' : 'Fixar no topo') + '</button>');
          if (c.status !== 'oculto') a.push('<button class="btn btn-ghost" data-cm="ocultar" data-id="' + esc(c.id) + '">Ocultar</button>');
          a.push('<button class="btn btn-ghost" data-cm="apagar" data-id="' + esc(c.id) + '">Apagar</button>');
          return '<div class="cm-row"><div class="hd"><b>' + esc(c.n) + '</b><small>' + fmtDate(c.at) + '</small>' + (c.flag === 'link' ? '<span class="fl">CONTÉM LINK</span>' : c.flag === 'palavrao' ? '<span class="fl">PALAVRÃO</span>' : '') + (c.pinned ? '<span class="pn">FIXADO</span>' : '') + '</div><div class="tx">' + esc(c.t) + '</div><div class="ac">' + a.join('') + '</div></div>';
        }).join('') : '<p class="muted">' + (f === 'pendente' ? 'Nenhum comentário esperando aprovação.' : 'Nada aqui.') + '</p>') + '</div>' +
        '<p class="m-src">Para testar: na página Ao vivo do site, aba Comentários, envie um comentário e volte aqui.</p>';
    }
    return h;
  }
  function gDirty() {
    ST.gDirty = true;
    var sb = work.querySelector('[data-g-save]');
    if (sb && !sb.classList.contains('g-dirty')) { sb.classList.add('g-dirty'); sb.textContent = 'Salvar alterações'; }
    var gl = work.querySelector('#g-list');
    if (gl && !work.querySelector('.g-warn')) gl.insertAdjacentHTML('afterend', '<p class="g-warn">Alterações ainda não salvas. Clique em “Salvar alterações” para valer no site.</p>');
  }
  work.addEventListener('input', function (e) { if (e.target.closest && e.target.closest('#g-list .g-ed')) gDirty(); });
  work.addEventListener('change', function (e) {
    var row = e.target.closest && e.target.closest('#g-list .g-ed'); if (!row) return;
    if (e.target.classList.contains('prog')) {
      var pv = (ST.content.programs || []).filter(function (x) { return x.id === e.target.value; })[0];
      if (pv) { row.querySelector('.p').value = pv.title || ''; var cs = row.querySelector('.cat'); if (pv.cat) { if (![].some.call(cs.options, function (o) { return o.value === pv.cat; })) cs.insertAdjacentHTML('afterbegin', '<option>' + esc(pv.cat) + '</option>'); cs.value = pv.cat; } }
    }
    gDirty();
  });
  function collectRows() { return Array.prototype.map.call(work.querySelectorAll('#g-list .g-ed'), function (r) { return { id: r.getAttribute('data-gid'), h: r.querySelector('.h').value, p: r.querySelector('.p').value, t: r.querySelector('.t').value, prog: r.querySelector('.prog').value }; }); }
  work.addEventListener('click', function (e) {
    var t;
    if ((t = e.target.closest('[data-lv-tab]'))) { ST.liveTab = t.getAttribute('data-lv-tab'); render(); return; }
    if ((t = e.target.closest('[data-g-day]'))) { if (ST.gDirty && !confirm('Você tem alterações não salvas nesta grade. Trocar de dia sem salvar?')) return; ST.gDirty = false; ST.gDay = +t.getAttribute('data-g-day'); render(); return; }
    if (e.target.closest('[data-g-add]')) { gDirty(); var gl = work.querySelector('#g-list'); var em = gl.querySelector('p.muted'); if (em) em.remove(); gl.insertAdjacentHTML('beforeend', gRow({ h: '', p: '', t: 'JORNALISMO', prog: '' })); gl.lastElementChild.querySelector('.h').focus(); return; }
    if ((t = e.target.closest('[data-g-rm]'))) { t.closest('.g-ed').remove(); gDirty(); return; }
    if (e.target.closest('[data-g-save]')) { var rows = collectRows(); var bad = rows.filter(function (r) { return !r.h || !r.p.trim(); }).length; if (bad) { toast('Preencha horário e nome em todas as linhas (ou remova as vazias).', true); return; } api({ action: 'grade_save', day: String(ST.gDay), rows: JSON.stringify(rows) }).then(function (j) { ST.gDirty = false; toast(j.msg); render(); }); return; }
    if (e.target.closest('[data-g-copy]')) { var to = Array.prototype.filter.call(work.querySelectorAll('[data-g-to]'), function (x) { return x.checked; }).map(function (x) { return x.value; }); api({ action: 'grade_copy', from: String(ST.gDay), to: to.join(',') }).then(function (j) { toast(j.msg); render(); }).catch(function (er) { toast(er.message, true); }); return; }
    if ((t = e.target.closest('[data-p-flag]'))) { api({ action: 'poll_flag', f: t.getAttribute('data-p-flag'), v: t.getAttribute('data-v') }).then(function (j) { toast(j.msg); render(); }); return; }
    if (e.target.closest('[data-p-new]')) { var ops = Array.prototype.map.call(work.querySelectorAll('[data-po]'), function (x) { return x.value.trim(); }).filter(Boolean); api({ action: 'poll_new', q: work.querySelector('#pq').value, opts: JSON.stringify(ops), prog: work.querySelector('#pp').value, open: work.querySelector('#popen').checked ? '1' : '0' }).then(function (j) { toast(j.msg); render(); }).catch(function (er) { toast(er.message, true); }); return; }
    if ((t = e.target.closest('[data-cm-f]'))) { ST.cmF = t.getAttribute('data-cm-f'); render(); return; }
    if ((t = e.target.closest('[data-cm]'))) {
      var op = t.getAttribute('data-cm');
      if (op === 'apagar' && !t.hasAttribute('data-sure')) { t.setAttribute('data-sure', '1'); t.textContent = 'Confirmar: apagar'; return; }
      api({ action: 'cmt', id: t.getAttribute('data-id'), op: op }).then(function (j) { toast(j.msg); render(); renderNav(); }); return;
    }
    if (e.target.id === 'cm-mod') { api({ action: 'live_cfg', moderar: e.target.checked ? '1' : '0' }).then(function (j) { toast(j.msg); }); }
  });
  /* ---------- Redação: equipe de agentes ---------- */
  IC.pen = '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/><path d="M14 20h6"/>';
  var EDN = { cidade: 'Cidade', politica: 'Política', economia: 'Economia', esportes: 'Esportes', entretenimento: 'Entretenimento', saude: 'Saúde', horoscopo: 'Horóscopo', internacional: 'Internacional' };
  // nome, função, cor A, cor B, ícone do crachá, frases de trabalho
//<fora>
  var AG = [
    ['Pauteiro', 'Monta a pauta do ciclo', '#ffb300', '#ff7a00', '<rect x="-5" y="-6" width="10" height="12" rx="1.5"/><path d="M-2.5 -2h5M-2.5 1h5M-2.5 4h3"/>', ['Varrendo fontes oficiais de Goiás', 'Lendo comunicados do gov.br', 'Separando o que é notícia de fato', 'Montando a pauta do ciclo', 'Enviou as pautas para os repórteres']],
    ['Repórter · Cidade', 'Goiânia e municípios', '#ff7a00', '#ff3d00', '<path d="M0 6s5-4.4 5-8.4a5 5 0 0 0-10 0C-5 1.6 0 6 0 6z"/><circle cx="0" cy="-2.5" r="1.7"/>', ['Pesquisando trânsito e obras em Goiânia', 'Confirmando dados com a prefeitura', 'Escrevendo a matéria', 'Ajustando o título para o Google', 'Entregou o rascunho ao Checador']],
    ['Repórter · Política', 'Goiás, Congresso e Planalto', '#ff5a1f', '#b81e00', '<path d="M-6 5h12M-5 -2h10M0 -6l6 3.5h-12z"/><path d="M-3.5 -2v6M0 -2v6M3.5 -2v6"/>', ['Acompanhando a Assembleia Legislativa', 'Lendo o Diário Oficial', 'Registrando as posições de cada lado', 'Escrevendo a matéria', 'Entregou o rascunho ao Checador']],
    ['Repórter · Economia', 'Emprego, agro e preços', '#ffb300', '#ff7a00', '<path d="M-6 5h12"/><path d="M-5 2l3.5-3.5 3 2.5L5 -5"/><path d="M2 -5h3v3"/>', ['Conferindo programas do governo federal', 'Buscando dados de emprego em Goiás', 'Calculando o impacto para o leitor', 'Escrevendo a matéria', 'Entregou o rascunho ao Checador']],
    ['Repórter · Esportes', 'Times goianos', '#ff7a00', '#ff3d00', '<circle cx="0" cy="0" r="5.5"/><path d="M0 -2.5l2.4 1.7-.9 2.8h-3l-.9-2.8z"/>', ['Confirmando o placar oficial', 'Checando a tabela do campeonato', 'Separando os melhores momentos', 'Escrevendo a matéria', 'Entregou o rascunho ao Checador']],
    ['Repórter · Entretenimento', 'Cultura, eventos e horóscopo', '#ffb300', '#ff5a1f', '<path d="M0 -6l1.8 3.7 4 .6-2.9 2.8.7 4L0 3.2-3.6 5.1l.7-4-2.9-2.8 4-.6z"/>', ['Olhando a agenda cultural de Goiás', 'Escrevendo o horóscopo do dia dos 12 signos', 'Confirmando datas com a produção', 'Descartando boatos sem fonte', 'Escrevendo a matéria', 'Entregou o rascunho ao Checador']],
    ['Repórter · Saúde', 'SUS e alertas sanitários', '#ff7a00', '#ff3d00', '<path d="M-1.8 -6h3.6v4.2H6v3.6H1.8V6h-3.6V1.8H-6v-3.6h4.2z"/>', ['Lendo boletins da Secretaria de Saúde', 'Conferindo a orientação oficial', 'Explicando de forma simples', 'Escrevendo a matéria', 'Entregou o rascunho ao Checador']],
    ['Editor de Plantão', 'Urgências e alertas', '#ff3d00', '#8a1400', '<path d="M1 -6.5L-4.5 1H0l-1 5.5L4.5 -1H0z"/>', ['Monitorando alertas da Defesa Civil', 'Verificando interdições e emergências', 'Avaliando se é caso de plantão', 'Marcou uma matéria como PLANTÃO', 'Sem urgências no momento']],
    ['Checador e Revisor', 'Fatos, datas e português', '#c9cbd1', '#6d6f77', '<circle cx="-1" cy="-1" r="4"/><path d="M2 2l4 4"/>', ['Abrindo os links das fontes', 'Conferindo nomes, cargos e datas', 'Corrigindo o português', 'Devolveu uma matéria para ajuste', 'Liberou rascunhos para o Revisor Final']],
    ['Revisor Final (IA)', 'Aprova ou reprova os rascunhos', '#ffd54a', '#ff7a00', '<path d="M0 -6.5l5.5 2v4C5.5 3 3 5.5 0 6.5-3 5.5-5.5 3-5.5-.5v-4z"/><path d="M-2.5 0l1.8 1.8L3 -2"/>', ['Lendo o rascunho do zero', 'Conferindo as fontes de novo', 'Checando risco jurídico', 'Avaliando título e relevância', 'Escolhendo a manchete do ciclo']],
    ['Diretor de Arte', 'Define o layout de cada arte', '#c9cbd1', '#ff7a00', '<circle cx="0" cy="0" r="5.5"/><circle cx="-2" cy="-1.5" r="1"/><circle cx="1.8" cy="-2.2" r="1"/><path d="M2.5 3a2 2 0 0 1-2-2"/>', ['Lendo os rascunhos aprovados', 'Definindo o layout por editoria', 'Escolhendo o destaque do plantão', 'Enviou os briefings aos designers', 'Acompanhando as entregas']],
    ['Designer · Capa do site', 'Imagem 16:9 da matéria', '#ff7a00', '#ff3d00', '<rect x="-6" y="-4" width="12" height="8" rx="1.5"/><path d="M-6 2l3.5-3 3 2.5 2-1.5L6 3"/>', ['Abrindo o modelo 1200x675', 'Ajustando o título em 3 linhas', 'Aplicando o degradê da marca', 'Exportando a capa', 'Entregou a capa ao Revisor de Arte']],
    ['Designer · Feed', 'Post 4:5 para Instagram', '#ffb300', '#ff5a1f', '<rect x="-5" y="-6" width="10" height="12" rx="2"/><circle cx="0" cy="0" r="2.4"/>', ['Abrindo o modelo 1080x1350', 'Aumentando o título para o celular', 'Posicionando a ilustração', 'Exportando o post', 'Entregou o post ao Revisor de Arte']],
    ['Designer · Stories', 'Capa 9:16 para stories e reels', '#ff5a1f', '#b81e00', '<rect x="-4" y="-6.5" width="8" height="13" rx="2"/><path d="M-1.2 -1.8v3.6L1.8 0z"/>', ['Abrindo o modelo 1080x1920', 'Centralizando o título', 'Deixando margem para os botões do app', 'Exportando o stories', 'Entregou o stories ao Revisor de Arte']],
    ['Ilustrador', 'Ícones e ilustrações', '#ffb300', '#ff7a00', '<path d="M-5 5l2.5-.6 7-7-1.9-1.9-7 7z"/><path d="M2.6 -5.4l1.9 1.9"/>', ['Buscando fotos no Adobe Stock', 'Separando opções gratuitas do Stock', 'Gerando imagem realista no Canva (manchete)', 'Aplicando as cores da marca', 'Entregou imagens e prompts']],
    ['Revisor de Arte (IA)', 'Aprova ou pede nova arte', '#ffd54a', '#ff3d00', '<path d="M-6 0s2.2-4.5 6-4.5S6 0 6 0 3.8 4.5 0 4.5-6 0-6 0z"/><circle cx="0" cy="0" r="1.8"/>', ['Conferindo o título com o texto aprovado', 'Testando a leitura no celular', 'Procurando texto cortado', 'Checando cores e marca', 'Verificando direitos de imagem']]
  ];

  /* ---------- Brasília e Mundo: departamento nacional e internacional (15 agentes) ---------- */
  IC.globe = '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>';
  IC.cross = '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>';
  var BM0 = AG.length; // índice do primeiro agente do departamento dentro de AG
  [
    ['Editor-chefe · Brasília e Mundo', 'Pauta, prioridades e equilíbrio', '#ffd54a', '#ff7a00', '<path d="M-6 5h12M-5 -2h10M0 -6l6 3.5h-12z"/>', ['Lendo as agendas oficiais do dia', 'Separando o que é fato do que é especulação', 'Definindo as prioridades do ciclo', 'Distribuiu as pautas para os repórteres', 'Conferindo se os dois lados foram ouvidos']],
    ['Repórter · Senado', 'Plenário, comissões e votações', '#ff7a00', '#ff3d00', '<path d="M-6 3a6 6 0 0 1 12 0z"/><path d="M-6 5h12"/>', ['Lendo a pauta do Plenário no site do Senado', 'Acompanhando as comissões', 'Conferindo o resultado oficial da votação', 'Escrevendo a matéria', 'Entregou o rascunho ao Checador']],
    ['Repórter · Câmara', 'Plenário, comissões e projetos', '#ff5a1f', '#b81e00', '<path d="M-6 -3a6 6 0 0 0 12 0z"/><path d="M-6 5h12"/>', ['Lendo a pauta da Câmara dos Deputados', 'Conferindo o texto do projeto', 'Registrando quem votou a favor e contra', 'Escrevendo a matéria', 'Entregou o rascunho ao Checador']],
    ['Repórter · STF', 'Julgamentos e decisões', '#c9cbd1', '#6d6f77', '<path d="M0 -6v12M-5 -3h10"/><path d="M-5 -3l-2 4h4zM5 -3l-2 4h4z"/>', ['Lendo a pauta de julgamentos do STF', 'Conferindo a decisão no site oficial', 'Explicando o caso em linguagem simples', 'Escrevendo a matéria', 'Entregou o rascunho ao Checador']],
    ['Repórter · Procuradorias', 'PGR e PGU (AGU)', '#ffb300', '#ff7a00', '<rect x="-5" y="-6" width="10" height="12" rx="1.5"/><path d="M-2.5 -2h5M-2.5 1h5"/>', ['Lendo os comunicados da PGR (MPF)', 'Lendo as notícias da AGU e da PGU', 'Conferindo o número do processo', 'Escrevendo a matéria', 'Entregou o rascunho ao Checador']],
    ['Repórter · Ministério da Saúde', 'Campanhas, SUS e alertas', '#ff7a00', '#ff3d00', '<path d="M-1.8 -6h3.6v4.2H6v3.6H1.8V6h-3.6V1.8H-6v-3.6h4.2z"/>', ['Lendo as notas do Ministério da Saúde', 'Conferindo a orientação oficial', 'Explicando o que muda para o cidadão', 'Escrevendo a matéria', 'Entregou o rascunho ao Checador']],
    ['Repórter · Área econômica', 'Fazenda, Planejamento e MDIC', '#ffb300', '#ff5a1f', '<path d="M-6 5h12"/><path d="M-5 2l3.5-3.5 3 2.5L5 -5"/>', ['Lendo as notas da Fazenda', 'Conferindo o Orçamento no Planejamento', 'Acompanhando o comércio exterior no MDIC', 'Escrevendo a matéria', 'Entregou o rascunho ao Checador']],
    ['Repórter · Agricultura', 'Ministério, safra e exportação', '#ff7a00', '#ff3d00', '<path d="M0 6V-2"/><path d="M0 1c-3 0-5-2-5-5 3 0 5 2 5 5zM0 -1c3 0 5-2 5-5-3 0-5 2-5 5z"/>', ['Lendo as notas do Ministério da Agricultura', 'Conferindo a estimativa de safra da Conab', 'Ligando o tema ao agro de Goiás', 'Escrevendo a matéria', 'Entregou o rascunho ao Checador']],
    ['Repórter · Economia nacional', 'Juros, inflação e emprego', '#ffd54a', '#ff7a00', '<circle cx="0" cy="0" r="5.5"/><path d="M1.8 -2.5c-.6-.8-3.6-1-3.6.7 0 1.9 3.6 1 3.6 3 0 1.6-3 1.6-3.8.6M0 -4.5v9"/>', ['Lendo o comunicado do Copom', 'Conferindo a inflação no IBGE', 'Conferindo os dados de emprego', 'Explicando o efeito no bolso', 'Entregou o rascunho ao Checador']],
    ['Repórter · Política nacional', 'Planalto e partidos', '#ff5a1f', '#b81e00', '<path d="M-6 5h12M-5 -1h10M-4 -1v6M4 -1v6M0 -6l5 3h-10z"/>', ['Lendo a agenda oficial do Planalto', 'Registrando a fala do governo e da oposição', 'Descartando boatos sem fonte', 'Escrevendo a matéria', 'Entregou o rascunho ao Checador']],
    ['Correspondente · EUA', 'Casa Branca e Congresso americano', '#c9cbd1', '#ff7a00', '<path d="M-6 -5v11"/><path d="M-6 -5h10l-2 3 2 3h-10"/>', ['Lendo os comunicados da Casa Branca', 'Acompanhando o Congresso dos EUA', 'Traduzindo com fidelidade', 'Escrevendo a matéria', 'Entregou o rascunho ao Checador']],
    ['Repórter · Brasil–EUA', 'Itamaraty, tarifas e acordos', '#ffb300', '#ff3d00', '<path d="M-6 0h4l2-3 2 3h4"/><path d="M-4 -4l-2 4 2 4M4 -4l2 4-2 4"/>', ['Lendo as notas do Itamaraty', 'Lendo os comunicados do governo dos EUA', 'Registrando a posição dos dois governos', 'Escrevendo a matéria', 'Entregou o rascunho ao Checador']],
    ['Checador de fatos', 'Abre cada link e confere tudo', '#c9cbd1', '#6d6f77', '<circle cx="-1" cy="-1" r="4"/><path d="M2 2l4 4"/>', ['Abrindo os links oficiais', 'Conferindo nomes, cargos e datas', 'Conferindo números com a fonte', 'Devolveu uma matéria para ajuste', 'Liberou rascunhos para o Revisor Final']],
    ['Analista de dados oficiais', 'IBGE, Banco Central e Tesouro', '#ffb300', '#ff7a00', '<path d="M-6 5V0M-2 5V-4M2 5V-1M6 5V-6"/>', ['Baixando a série oficial do IBGE', 'Conferindo o dado do Banco Central', 'Refazendo as contas da matéria', 'Confirmou os números do rascunho', 'Sem divergências nos dados']],
    ['Revisor Final · imparcialidade', 'Aprova ou reprova os rascunhos', '#ffd54a', '#ff7a00', '<path d="M0 -6.5l5.5 2v4C5.5 3 3 5.5 0 6.5-3 5.5-5.5 3-5.5-.5v-4z"/><path d="M-2.5 0l1.8 1.8L3 -2"/>', ['Lendo o rascunho do zero', 'Conferindo as fontes de novo', 'Procurando opinião ou adjetivo', 'Conferindo se os dois lados aparecem', 'Checando risco jurídico']]
  ].forEach(function (a) { AG.push(a); });
  // Departamento Dr. Paulo Reis: 10 agentes (matérias de saúde a partir do site do médico)
  var PR0 = AG.length;
  [
    ['Editora-chefe · Saúde', 'Define a pauta e aprova a matéria', '#ffb300', '#ff3d00', '<path d="M-5 5h10M-4 5V-1l4-5 4 5v6"/><path d="M0 1v4"/>', ['Lendo os conteúdos novos do site do Dr. Paulo Reis', 'Escolhendo a pauta do dia', 'Conferindo as pautas da equipe', 'Aprovando a matéria', 'Publicou no portal']],
    ['Repórter de saúde · Cirurgia', 'Cirurgia metabólica e do diabetes', '#ff7a00', '#ff3d00', '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" transform="scale(.45) translate(-12 -12)"/>', ['Lendo o post de origem', 'Separando o que o médico publicou', 'Escrevendo em pirâmide invertida', 'Colocando o nome do médico como fonte', 'Entregou o texto à edição']],
    ['Repórter de saúde · Diabetes', 'Diabetes tipo 2 e prevenção', '#ffd54a', '#ff7a00', '<circle cx="0" cy="1" r="4.5"/><path d="M0 -6v3"/>', ['Lendo o vídeo de origem', 'Explicando para a população', 'Conferindo termos médicos', 'Escrevendo a matéria', 'Entregou o texto à edição']],
    ['Redator de manchetes', 'Títulos fiéis e chamativos', '#ff5a1f', '#b81e00', '<path d="M-6 -4h12M-6 0h12M-6 4h7"/>', ['Testando títulos com a palavra-chave', 'Cortando para até 90 caracteres', 'Tirando exagero e sensacionalismo', 'Escreveu a linha fina', 'Título aprovado']],
    ['Especialista em SEO · Google', 'Palavra-chave e Google Notícias', '#ffb300', '#ff7a00', '<circle cx="-1" cy="-1" r="4"/><path d="M2 2l4 4"/>', ['Escolhendo a palavra-chave principal', 'Colocando a palavra-chave no 1º parágrafo', 'Conferindo o título para o Google', 'Ligando a matéria ao site do médico', 'Pronto para indexar']],
    ['Especialista em buscas por IA', 'Respostas claras para as IAs citarem', '#c9cbd1', '#ff7a00', '<path d="M0 -6l1.6 4.4L6 -0.4 1.6 1.2 0 6-1.6 1.2-6 -.4-1.6-1.6z"/>', ['Escrevendo frases que respondem dúvidas', 'Repetindo o nome do médico do mesmo jeito', 'Conferindo dados estruturados', 'Revisou o texto para IAs', 'Pronto para ser citado']],
    ['Editor de vídeo e imagem', 'Vídeo do YouTube e imagem da capa', '#ff7a00', '#ff3d00', '<rect x="-6" y="-4" width="12" height="8" rx="2"/><path d="M-1 -2l3 2-3 2z"/>', ['Separando o vídeo de origem', 'Escolhendo a imagem da matéria', 'Conferindo o formato no celular', 'Anexou vídeo e imagem', 'Mídia pronta']],
    ['Revisora de ética médica', 'Normas do CFM', '#ffd54a', '#ff7a00', '<path d="M0 -6.5l5.5 2v4C5.5 3 3 5.5 0 6.5-3 5.5-5.5 3-5.5-.5v-4z"/><path d="M-2.5 0l1.8 1.8L3 -2"/>', ['Procurando promessa de resultado', 'Conferindo se nada foi inventado', 'Conferindo as aspas do médico', 'Sem sensacionalismo', 'Liberou a matéria']],
    ['Revisor de português', 'Ortografia, clareza e estilo', '#c9cbd1', '#6d6f77', '<path d="M-5 5l3-1 7-7-2-2-7 7z"/>', ['Lendo do começo ao fim', 'Corrigindo acentos e vírgulas', 'Deixando as frases curtas', 'Conferindo nomes e números', 'Texto revisado']],
    ['Gestor da fila', 'Pautas, ordem e repetidos', '#ffb300', '#ff3d00', '<path d="M-6 -4h12M-6 0h12M-6 4h12"/><circle cx="4" cy="4" r="1.5"/>', ['Conferindo pautas novas da equipe', 'Colocando as pautas na frente', 'Barrando conteúdo repetido', 'Organizando a fila de amanhã', 'Fila em ordem']]
  ].forEach(function (a) { AG.push(a); });
  // Departamento Sertanejo & Rodeio: 8 agentes (agenda e matérias de shows, rodeios e festas)
  var SJ0 = AG.length;
  [
    ['Editor-chefe · Entretenimento', 'Escolhe a pauta e aprova a matéria', '#ffcf4a', '#ff7a00', '<path d="M-5 5h10M-4 5V-1l4-5 4 5v6"/><path d="M0 1v4"/>', ['Lendo a agenda do dia', 'Escolhendo o evento mais relevante', 'Conferindo se já saiu matéria', 'Aprovando o texto', 'Publicou no portal']],
    ['Repórter de Shows', 'Turnês, shows e festas de cidade', '#ff7a00', '#8a4b12', '<circle cx="-2" cy="3" r="2.5"/><path d="M0.5 3V-6l5 1.5"/>', ['Procurando shows confirmados', 'Abrindo o site oficial do artista', 'Escrevendo em pirâmide invertida', 'Montando o parágrafo de serviço', 'Entregou o texto']],
    ['Repórter de Rodeios', 'Rodeios e festas do peão', '#ffb300', '#8a4b12', '<path d="M-6 2c2-4 10-4 12 0M-4 2v3M4 2v3M-1-1c0-3 2-5 4-5"/>', ['Lendo a programação dos parques', 'Conferindo as atrações da festa', 'Separando datas e horários', 'Escrevendo a matéria', 'Entregou o texto']],
    ['Pesquisador de Agenda', 'Novos eventos em Goiás e no Brasil', '#ffd54a', '#ff7a00', '<rect x="-6" y="-5" width="12" height="11" rx="2"/><path d="M-6 -1h12M-3 -7v3M3 -7v3"/>', ['Buscando eventos dos próximos 90 dias', 'Começando por Goiás', 'Anotando data, cidade e local', 'Enviando eventos ao checador', 'Agenda abastecida']],
    ['Checador', 'Só o que está no canal oficial', '#c9cbd1', '#ff7a00', '<path d="M0 -6.5l5.5 2v4C5.5 3 3 5.5 0 6.5-3 5.5-5.5 3-5.5-.5v-4z"/><path d="M-2.5 0l1.8 1.8L3 -2"/>', ['Abrindo a fonte oficial', 'Conferindo data e local', 'Barrando o que não tem confirmação', 'Conferindo o link de ingressos', 'Informação confirmada']],
    ['Redator de manchetes e SEO', 'Títulos que o Google entende', '#ff5a1f', '#8a4b12', '<circle cx="-1" cy="-1" r="4"/><path d="M2 2l4 4"/>', ['Testando títulos com artista e cidade', 'Cortando para até 90 caracteres', 'Escrevendo a linha fina', 'Conferindo a palavra-chave', 'Título aprovado']],
    ['Editor de imagem', 'Arte própria, sem foto de artista', '#ff7a00', '#ff3d00', '<rect x="-6" y="-4" width="12" height="9" rx="2"/><circle cx="-2" cy="-1" r="1.4"/><path d="M-6 4l4-3 3 2 2-1 3 2"/>', ['Montando a arte da Televisão Studio', 'Escrevendo cidade e data na arte', 'Conferindo no celular', 'Arte pronta', 'Mídia anexada']],
    ['Gestor da fila e da agenda', 'Adiados, cancelados e repetidos', '#ffb300', '#8a4b12', '<path d="M-6 -4h12M-6 0h12M-6 4h12"/><circle cx="4" cy="4" r="1.5"/>', ['Conferindo eventos dos próximos 10 dias', 'Atualizando adiados e cancelados', 'Barrando matéria repetida', 'Tirando da agenda o que já passou', 'Agenda em ordem']]
  ].forEach(function (a) { AG.push(a); });
  // Departamento DM2 em foco: 9 agentes (4 jornalistas, 4 de marketing digital e o chefe do departamento)
  var DM0 = AG.length;
  [
    ['Repórter de Ciência', 'Estudos, sociedades médicas e OMS', '#5fd3ff', '#0b4fd6', '<circle cx="-1" cy="-1" r="4"/><path d="M2 2l4 4"/>', ['Lendo estudos e diretrizes novas', 'Separando o que é novidade de verdade', 'Anotando a fonte original', 'Entregou a apuração']],
    ['Repórter de Políticas Públicas', 'SUS, leis, direitos e benefícios', '#2f8cff', '#0b4fd6', '<path d="M-6 5h12M-5 5V-1M-1.5 5V-1M1.5 5V-1M5 5V-1M-7-1h14L0-6z"/>', ['Lendo o Diário Oficial e o Ministério da Saúde', 'Conferindo a lei e a data', 'Explicando o direito em linguagem simples', 'Entregou a apuração']],
    ['Repórter de Cuidado e Dicas', 'Rotina, alimentação, remédios e complicações', '#7fe3ff', '#2f8cff', '<path d="M0 6s-6-3.5-6-8a3.2 3.2 0 0 1 6-1.6A3.2 3.2 0 0 1 6-2c0 4.5-6 8-6 8z"/>', ['Escolhendo a dúvida mais comum', 'Buscando a orientação oficial', 'Incluindo os conteúdos do Dr. Paulo Reis', 'Entregou o texto']],
    ['Checador e Editor de Texto', 'Confere cada número e reescreve', '#c9cbd1', '#2f8cff', '<path d="M0 -6.5l5.5 2v4C5.5 3 3 5.5 0 6.5-3 5.5-5.5 3-5.5-.5v-4z"/><path d="M-2.5 0l1.8 1.8L3 -2"/>', ['Abrindo cada fonte citada', 'Conferindo números e datas', 'Barrando cópia e exagero', 'Texto aprovado']],
    ['Estrategista de Conteúdo', 'Pauta que a audiência procura', '#ffb300', '#ff7a00', '<path d="M-6 5l4-5 3 3 5-7"/><path d="M3-4h3v3"/>', ['Vendo o que as pessoas pesquisam', 'Escolhendo o ângulo da semana', 'Ajustando título para o Google', 'Pauta pronta']],
    ['Copywriter de Stories', 'Gancho forte e frases curtas', '#ff7a00', '#ff3d00', '<path d="M-5 5l2-7 7-3-3 7z"/><circle cx="1" cy="-1" r="1.2"/>', ['Escrevendo o gancho da 1ª tela', 'Cortando cada tela para poucas palavras', 'Escrevendo a legenda', 'Kit escrito']],
    ['Designer de Stories', 'Telas verticais nas cores do portal', '#ff5a1f', '#ff7a00', '<rect x="-4" y="-6.5" width="8" height="13" rx="1.8"/><path d="M-1.5 4h3"/>', ['Montando as telas 1080×1920', 'Conferindo a leitura no celular', 'Deixando espaço para o link', 'Telas prontas']],
    ['Analista de Redes e Tráfego', 'Leva a audiência das redes ao portal', '#ffd54a', '#ff7a00', '<path d="M-6 0h8M-1-4l4 4-4 4"/><circle cx="5" cy="0" r="1.5"/>', ['Escolhendo o melhor horário para postar', 'Montando as hashtags', 'Conferindo o link da matéria', 'Kit no painel']],
    ['Chefe do Departamento', 'Advogado, jornalista, pós em marketing digital', '#ffffff', '#2f8cff', '<path d="M-5 5h10M-4 5V-1l4-5 4 5v6"/><path d="M0 1v4"/>', ['Lendo a matéria inteira', 'Conferindo ética, lei e fontes', 'Revisando o kit de stories', 'Aprovou e publicou']]
  ].forEach(function (a) { AG.push(a); });
  // Departamento Guia Gastronômico: 7 agentes
  var GU0 = AG.length;
  [
    ['Editor-chefe de Gastronomia', 'Define prioridades e aprova cada ficha', '#7fe0a8', '#0d6b45', '<path d="M-5 5h10M-4 5V-1l4-5 4 5v6"/><path d="M0 1v4"/>', ['Lendo o guia de hoje', 'Escolhendo bairros e categorias', 'Aprovando as fichas', 'Guia em ordem']],
    ['Pesquisador · Goiânia', 'Restaurantes da capital, bairro por bairro', '#1f9d63', '#0d6b45', '<circle cx="-1" cy="-1" r="4"/><path d="M2 2l4 4"/>', ['Procurando restaurantes no bairro', 'Abrindo o site oficial', 'Anotando endereço e horário', 'Enviou para checagem']],
    ['Pesquisador · Interior', 'Anápolis, Rio Verde, Pirenópolis e mais', '#2fdc8f', '#0d6b45', '<path d="M-6 4l4-8 3 5 2-3 3 6z"/>', ['Escolhendo a cidade', 'Procurando os canais oficiais', 'Anotando endereço e horário', 'Enviou para checagem']],
    ['Checador', 'Só dados do canal oficial', '#c9cbd1', '#1f9d63', '<path d="M0 -6.5l5.5 2v4C5.5 3 3 5.5 0 6.5-3 5.5-5.5 3-5.5-.5v-4z"/><path d="M-2.5 0l1.8 1.8L3 -2"/>', ['Conferindo endereço e telefone', 'Barrando dado sem fonte', 'Conferindo se ainda funciona', 'Ficha conferida']],
    ['Editor de fichas', 'Texto curto, categoria e faixa de preço', '#ffd54a', '#1f9d63', '<rect x="-5" y="-6" width="10" height="12" rx="1.5"/><path d="M-3-3h6M-3 0h6M-3 3h4"/>', ['Escrevendo a descrição', 'Escolhendo a categoria', 'Revisando o português', 'Ficha pronta']],
    ['Gestor comercial', 'Contratos do TOP 10 e renovações', '#ffb300', '#ff7a00', '<path d="M-6 2l3-3 3 2 6-5"/><path d="M2-4h4v4"/>', ['Conferindo contratos que vencem', 'Separando restaurantes para proposta', 'Atualizando o TOP 10', 'Painel em dia']],
    ['Atualizador do guia', 'Revisa fichas antigas e fechamentos', '#7fe0a8', '#1f9d63', '<path d="M-5-1a5 5 0 0 1 9-3M5 1a5 5 0 0 1-9 3"/><path d="M4-6v2h-2M-4 6V4h2"/>', ['Revisando fichas antigas', 'Conferindo horários', 'Tirando quem fechou', 'Guia atualizado']]
  ].forEach(function (a) { AG.push(a); });
  // Departamento Agenda Cultural: 7 agentes
  var CU0 = AG.length;
  [
    ['Editora-chefe de Cultura', 'Aprova a agenda e a matéria da semana', '#ff8fd1', '#6e1f78', '<path d="M-5 5h10M-4 5V-1l4-5 4 5v6"/><path d="M0 1v4"/>', ['Lendo a agenda da semana', 'Escolhendo os destaques', 'Aprovando a matéria de sexta', 'Agenda aprovada']],
    ['Pesquisador · Goiânia', 'Teatros, centros culturais e museus da capital', '#b33fa8', '#6e1f78', '<circle cx="-1" cy="-1" r="4"/><path d="M2 2l4 4"/>', ['Lendo a programação dos teatros', 'Abrindo os canais oficiais', 'Anotando data, local e preço', 'Enviou para checagem']],
    ['Pesquisador · Interior', 'Festivais e festas tradicionais de Goiás', '#ff5ab4', '#6e1f78', '<path d="M-6 4l4-8 3 5 2-3 3 6z"/>', ['Procurando festivais no interior', 'Lendo o site da prefeitura', 'Anotando datas', 'Enviou para checagem']],
    ['Checador', 'Só o que está no canal oficial', '#c9cbd1', '#b33fa8', '<path d="M0 -6.5l5.5 2v4C5.5 3 3 5.5 0 6.5-3 5.5-5.5 3-5.5-.5v-4z"/><path d="M-2.5 0l1.8 1.8L3 -2"/>', ['Abrindo a fonte oficial', 'Conferindo data e local', 'Barrando o que não tem confirmação', 'Evento conferido']],
    ['Repórter de Cultura', 'Escreve a matéria de sexta-feira', '#ffd54a', '#b33fa8', '<path d="M-5 5l2-7 7-3-3 7z"/><circle cx="1" cy="-1" r="1.2"/>', ['Separando os eventos do fim de semana', 'Escrevendo a matéria', 'Montando o serviço', 'Matéria pronta']],
    ['Editor de imagem', 'Arte própria da Agenda Cultural', '#ff7a00', '#ff3d00', '<rect x="-6" y="-4" width="12" height="9" rx="2"/><circle cx="-2" cy="-1" r="1.4"/><path d="M-6 4l4-3 3 2 2-1 3 2"/>', ['Montando a arte', 'Conferindo no celular', 'Arte pronta', 'Enviada']],
    ['Gestor da agenda', 'Adiados, cancelados e eventos que passaram', '#ff8fd1', '#b33fa8', '<path d="M-6 -4h12M-6 0h12M-6 4h12"/><circle cx="4" cy="4" r="1.5"/>', ['Conferindo os próximos eventos', 'Atualizando adiados e cancelados', 'Tirando o que já passou', 'Agenda em ordem']],
    ['Pesquisador · Cinema', 'Estreias e filmes em cartaz em Goiânia', '#ff5a5a', '#7a1010', '<rect x="-6" y="-4" width="12" height="9" rx="1.5"/><path d="M-6-1h12M-3-4l-1.5-3M2-4l1.5-3"/>', ['Lendo as estreias da quinta', 'Conferindo sinopse e classificação', 'Achando o trailer oficial', 'Cinemas atualizados']],
    ['Pesquisador · Teatro', 'Peças, dança e espetáculos em Goiás', '#ffa0a0', '#7a1010', '<path d="M-6-5h5v4a2.5 2.5 0 0 1-5 0zM1-5h5v4a2.5 2.5 0 0 1-5 0z"/><path d="M-5 5c1-1.5 3-1.5 4 0M2 5c1-1.5 3-1.5 4 0"/>', ['Lendo a programação dos teatros', 'Conferindo datas e preços', 'Enviando para a agenda', 'Espetáculos em dia']],
  ].forEach(function (a) { AG.push(a); });
  // Departamento Administração: 15 agentes (5 jornalistas, 5 advogados, 5 administradores) revisam e acompanham todo o portal
  var ADM0 = AG.length;
  [
    ['Editor-chefe geral', 'Qualidade, manchetes e equilíbrio', '#ffb300', '#ff3d00', '<path d="M-5 5h10M-4 5V-1l4-5 4 5v6"/><path d="M0 1v4"/>', ['Lendo tudo o que saiu na última hora', 'Conferindo a manchete do portal', 'Equilibrando as editorias', 'Aprovou a revisão', 'Portal em ordem']],
    ['Checador de fatos', 'Cada fato contra a fonte', '#c9cbd1', '#ff7a00', '<path d="M0 -6.5l5.5 2v4C5.5 3 3 5.5 0 6.5-3 5.5-5.5 3-5.5-.5v-4z"/><path d="M-2.5 0l1.8 1.8L3 -2"/>', ['Abrindo as fontes da matéria', 'Conferindo nomes, datas e números', 'Procurando informação sem fonte', 'Fatos conferidos', 'Matéria checada']],
    ['Revisor de texto', 'Português, clareza e títulos', '#ffd54a', '#ff7a00', '<path d="M-5 5l3-1 7-7-2-2-7 7z"/>', ['Lendo do começo ao fim', 'Corrigindo acentos e vírgulas', 'Ajustando o título', 'Corrigiu o texto', 'Texto revisado']],
    ['Ombudsman', 'Imparcialidade e correções', '#ff7a00', '#b81e00', '<circle cx="0" cy="-2" r="3"/><path d="M-5 6c1-3 3-4 5-4s4 1 5 4"/>', ['Lendo como o leitor lê', 'Procurando opinião disfarçada', 'Conferindo se os dois lados falaram', 'Registrou a correção', 'Leitor respeitado']],
    ['Editor de SEO e Google Notícias', 'Títulos, palavras-chave e Discover', '#ffb300', '#ff7a00', '<circle cx="-1" cy="-1" r="4"/><path d="M2 2l4 4"/>', ['Conferindo a palavra-chave no título', 'Olhando o sitemap de notícias', 'Conferindo a imagem para o Discover', 'Otimizou a matéria', 'Pronto para o Google']],
    ['Advogado · Imprensa', 'Calúnia, difamação e direito de resposta', '#c9cbd1', '#6d6f77', '<path d="M0 -6v12M-6 -3h12M-6 -3l-2 5h4zM6 -3l-2 5h4z"/>', ['Lendo acusações e nomes citados', 'Conferindo “suspeito” e “investigado”', 'Avaliando risco de processo', 'Parecer jurídico emitido', 'Sem risco']],
    ['Advogado · Direito autoral e imagem', 'Plágio, fotos e créditos', '#ffd54a', '#6d6f77', '<rect x="-6" y="-4" width="12" height="9" rx="2"/><circle cx="-2" cy="-1" r="1.4"/><path d="M-6 4l4-3 3 2 2-1 3 2"/>', ['Comparando o texto com a fonte', 'Conferindo a origem da imagem', 'Conferindo o crédito das fontes', 'Parecer jurídico emitido', 'Direitos respeitados']],
    ['Advogado · LGPD e privacidade', 'Dados de leitores, vítimas e menores', '#ff7a00', '#6d6f77', '<rect x="-5" y="-1" width="10" height="7" rx="1.5"/><path d="M-3 -1v-2a3 3 0 0 1 6 0v2"/>', ['Procurando dados pessoais expostos', 'Conferindo vítimas e menores', 'Olhando os formulários do site', 'Parecer jurídico emitido', 'Privacidade protegida']],
    ['Advogado · Publicidade médica', 'Normas do CFM nas matérias de saúde', '#ffb300', '#6d6f77', '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" transform="scale(.45) translate(-12 -12)"/>', ['Lendo as matérias de saúde', 'Procurando promessa de resultado', 'Conferindo o aviso médico', 'Parecer jurídico emitido', 'Dentro das normas']],
    ['Advogado · Eleitoral e consumidor', 'Política, eventos e ingressos', '#c9cbd1', '#6d6f77', '<path d="M-6 -4h12v9h-12z"/><path d="M-3 -1h6M-3 2h4"/>', ['Lendo as matérias de política', 'Conferindo a agenda de eventos', 'Conferindo o aviso de ingressos', 'Parecer jurídico emitido', 'Sem risco']],
    ['Diretor de operações', 'Todas as equipes funcionando', '#ff7a00', '#ff3d00', '<circle cx="0" cy="0" r="5.5"/><path d="M0 -3v3l2 2"/>', ['Conferindo se cada equipe publicou', 'Olhando a fila de rascunhos', 'Conferindo horários e limites', 'Registrou a operação', 'Tudo rodando']],
    ['Analista de audiência', 'Números reais do Dashboard', '#ffb300', '#ff7a00', '<path d="M-6 5V1M-2 5V-3M2 5V-1M6 5V-6"/>', ['Lendo as visitas de hoje', 'Comparando com ontem', 'Vendo o que o leitor mais lê', 'Anotou as tendências', 'Análise pronta']],
    ['Gestor comercial', 'Patrocínio e anunciantes', '#ffd54a', '#ff7a00', '<path d="M-6 -2h12v7h-12z"/><path d="M-3 -2v-2a3 3 0 0 1 6 0v2"/>', ['Olhando o mídia kit', 'Procurando editorias para patrocínio', 'Anotando oportunidades', 'Registrou as oportunidades', 'Pronto para vender']],
    ['Gestor de segurança e tecnologia', 'Site no ar, velocidade e acessos', '#c9cbd1', '#ff7a00', '<path d="M-6 -4h12v8h-12z"/><path d="M-2 6h4M0 4v2"/>', ['Testando o site e o painel', 'Conferindo a velocidade', 'Olhando o sitemap e o robots', 'Sistema conferido', 'Tudo seguro']],
    ['Diretor de estratégia e crescimento', 'Metas, Google e relatório do dia', '#ffb300', '#ff3d00', '<path d="M-6 5l4-4 3 2 5-6"/><path d="M2 -3h4v4"/>', ['Juntando o trabalho das equipes', 'Comparando com as metas', 'Escrevendo as recomendações', 'Fechou o relatório', 'Plano do dia pronto']]
  ].forEach(function (a) { AG.push(a); });
  // órgãos cobertos: chave, nome, agente (posição no departamento), fontes oficiais, editoria do site
//</fora>
//=equipe:   var AG = [], BM0 = 0, PR0 = 0, SJ0 = 0, DM0 = 0, GU0 = 0, CU0 = 0, ADM0 = 0;
  var BM_ORG = [
    ['senado', 'Senado Federal', 1, 'Agência Senado · senado.leg.br', 'politica'],
    ['camara', 'Câmara dos Deputados', 2, 'Agência Câmara · camara.leg.br', 'politica'],
    ['stf', 'Supremo Tribunal Federal', 3, 'Portal e notícias do STF', 'politica'],
    ['pgr', 'PGR · Procuradoria-Geral da República', 4, 'MPF · mpf.mp.br', 'politica'],
    ['pgu', 'PGU · Procuradoria-Geral da União', 4, 'AGU · gov.br/agu', 'politica'],
    ['saude', 'Ministério da Saúde', 5, 'gov.br/saude · Agência Brasil', 'saude'],
    ['fazenda', 'Área econômica', 6, 'Fazenda · Planejamento e Orçamento · MDIC (gov.br)', 'economia'],
    ['agricultura', 'Ministério da Agricultura', 7, 'gov.br/agricultura · Conab · Embrapa', 'economia'],
    ['economia', 'Economia nacional', 8, 'Banco Central · IBGE · Tesouro', 'economia'],
    ['politica', 'Política nacional', 9, 'Planalto · Agência Brasil · TSE', 'politica'],
    ['eua', 'Política dos EUA', 10, 'Casa Branca · Congresso dos EUA · Departamento de Estado', 'internacional'],
    ['brus', 'Relações Brasil–EUA', 11, 'Itamaraty · USTR · Embaixada dos EUA', 'internacional']
  ];
  var BM_SEED = [
    { dep: 'bm', org: 'senado', agent: BM0 + 1, ago: 1500, img: { stock: 'indisponivel' }, imgChoice: '', arte: { v: 2, st: 'aprovada', note: 'Título em 3 linhas, leitura boa no celular.' }, arteOk: false, ed: 'politica', plantao: false, head: false, ia: 'aprovado', iaNote: 'Só dados da pauta oficial do Senado, com link; sem opinião.', title: 'Senado: entenda os projetos que estão na pauta do Plenário nesta semana', description: 'Veja o que cada proposta muda e em que etapa ela está.', body: 'RASCUNHO DE EXEMPLO da simulação do departamento Brasília e Mundo.\nO texto real traria os projetos da pauta oficial, o que cada um muda, o autor e a etapa de votação, com o link de cada um no site do Senado.\nNenhum resultado é antecipado: a matéria só informa o que está oficialmente marcado.', sources: ['Agência Senado (exemplo)', 'senado.leg.br (exemplo)'] },
    { dep: 'bm', org: 'brus', agent: BM0 + 11, ago: 2800, img: { stock: 'indisponivel' }, imgChoice: '', arte: { v: 0, st: 'aprovada', note: 'Ícone da editoria Internacional e contraste corretos.' }, arteOk: false, ed: 'internacional', plantao: false, head: false, ia: 'aprovado', iaNote: 'Traz a posição oficial do governo brasileiro e do governo americano, cada uma com link.', title: 'Brasil e EUA: o que dizem os dois governos sobre as negociações comerciais', description: 'Itamaraty e governo americano divulgaram notas. Entenda os pontos em discussão.', body: 'RASCUNHO DE EXEMPLO da simulação do departamento Brasília e Mundo.\nO texto real resumiria as notas oficiais do Itamaraty e do governo dos EUA, sempre com o link de cada uma, sem adjetivos e sem prever resultados.\nO que não estiver confirmado oficialmente fica de fora.', sources: ['Itamaraty · gov.br/mre (exemplo)', 'Casa Branca · whitehouse.gov (exemplo)'] },
    { dep: 'bm', org: 'economia', agent: BM0 + 8, ago: 4200, img: { stock: 'indisponivel' }, imgChoice: '', arte: { v: 1, st: 'aprovada', note: 'Gráfico da editoria bem visível nos três formatos.' }, arteOk: false, ed: 'economia', plantao: false, head: false, ia: 'aprovado', iaNote: 'Número conferido pelo Analista de dados no comunicado oficial do Banco Central.', title: 'Juros: o que a decisão do Copom significa para o seu bolso', description: 'Entenda o efeito no crédito, no financiamento e na poupança.', body: 'RASCUNHO DE EXEMPLO da simulação do departamento Brasília e Mundo.\nO texto real traria a taxa decidida, copiada do comunicado oficial do Banco Central, e explicaria em linguagem simples o efeito em empréstimos, financiamentos e investimentos.\nPrevisões de mercado só entram atribuídas a quem fez, nunca como fato.', sources: ['Banco Central · bcb.gov.br (exemplo)'] }
  ];
  var BMF = [];
  function bmPush(k, m, cls) { BMF.unshift({ t: hm(), i: BM0 + k, m: m, c: cls || '' }); if (BMF.length > 40) BMF.length = 40; }
  function bmOf(d) { return d && d.dep === 'bm'; }
  function agentOf(d) {
    if (d.agent != null) return d.agent;
    if (d.dep === 'pr') return PR0;
    if (d.dep === 'sj') return SJ0;
    if (bmOf(d)) { var o = BM_ORG.filter(function (x) { return x[0] === d.org; })[0]; return BM0 + (o ? o[2] : 0); }
    if (d.plantao) return 7;
    return ({ cidade: 1, politica: 2, economia: 3, esportes: 4, entretenimento: 5, horoscopo: 5, saude: 6, internacional: 2 })[d.ed] || 0;
  }
  function pendDep(dep) { return ((ST.content && ST.content.drafts) || []).filter(function (d) { return d.dep !== 'pr' && (dep === 'bm') === bmOf(d) && !(d.textoOk && d.imgChoice && d.arteOk); }).length; }
  function renderBrasilia() {
    var c = ST.content;
    if (!c.bmSeed && !BMF.seeding) { BMF.seeding = 1; api({ action: 'bm_seed', list: JSON.stringify(BM_SEED) }).then(function () { if (ST.tab === 'brasilia') render(); }); }
//<fora>
    if (!BMF.length) {
      bmPush(0, 'Começou o ciclo: agendas do Senado, da Câmara, do STF e do Planalto');
      bmPush(1, 'Conferiu a pauta oficial do Plenário do Senado');
      bmPush(10, 'Leu os comunicados da Casa Branca do dia');
      bmPush(13, 'Confirmou no IBGE os números de um rascunho de Economia');
      bmPush(14, '<b class="v">REPROVOU</b> um rascunho de Política · faltou a posição da oposição', 'no');
      bmPush(14, '<b class="v">APROVOU</b> “Brasil e EUA: o que dizem os dois governos…” · as duas posições com link', 'ok');
    }
//</fora>
    var mine = (c.drafts || []).filter(bmOf), pubN = (c.draftsPublished || []).filter(bmOf).length;
    var orgN = function (k) { return mine.filter(function (d) { return d.org === k; }).length; };
    return AU_CSS + '<div class="work-head"><h1>Brasília e Mundo</h1></div>' + autoCard('bm') +
//<fora>
      '<p class="work-lead">15 agentes dedicados só ao Congresso, ao STF, às Procuradorias, aos ministérios, à política e à economia do Brasil, e à política dos EUA e sua relação com o governo brasileiro. Com a publicação automática ligada, os textos saem sozinhos dentro do limite do dia; temas sensíveis esperam a aprovação de vocês.</p>' +
//</fora>
//=equipe:       '<p class="work-lead">Notícias do Congresso, STF, ministérios, economia e EUA esperando a aprovação de vocês.</p>' +
//<fora>
      ((window.TVS_SRV && window.TVS_SRV.on()) ? '<span class="rd-flag">Os rascunhos reais dos agentes de Brasília e Mundo chegam nesta fila a cada 3 horas. O painel da equipe é apenas ilustrativo.</span>' : '<span class="rd-flag">Prévia: a equipe abaixo é uma simulação visual e os rascunhos são de exemplo. Os rascunhos reais dos ciclos automáticos ficam na pasta “redacao/rascunhos” do Project no Claude, marcados como “Brasília e Mundo”.</span>') +
//</fora>
//=equipe:       '' +
      regraOuro() +
      '<div class="rd-top"><div class="rd-stat"><b>' + pendDep('bm') + '</b><span>textos aguardando aprovação</span></div><div class="rd-stat"><b>' + pubN + '</b><span>publicadas pelo departamento</span></div><div class="rd-stat"><b id="rd-next">--:--:--</b><span>para o próximo ciclo (a cada 3 h)</span></div><div class="rd-stat"><b>' + BM_ORG.length + '</b><span>órgãos e temas cobertos</span></div></div>' +
      kitSection('bm') +
      filaSection(c, 'bm') +
//<fora>
      '<section class="rd-sec"><h2 class="sec-title">Cobertura por órgão</h2><div class="bm-orgs">' + BM_ORG.map(function (o) {
        var n = orgN(o[0]);
        return '<div class="bm-org"><span class="bm-ic">' + ico(o[4] === 'internacional' ? 'globe' : o[4] === 'saude' ? 'cross' : o[4] === 'economia' ? 'chart' : 'pen') + '</span><div style="min-width:0"><b>' + esc(o[1]) + '</b><small>' + esc(o[3]) + '</small><span class="bm-who">' + miniAv(BM0 + o[2], 'o' + o[0]) + esc(AG[BM0 + o[2]][0].replace(/^Repórter · |^Correspondente · /, '')) + '</span></div><em class="' + (n ? 'q' : '') + '">' + (n ? n + ' na fila' : 'Em dia') + '</em></div>';
      }).join('') + '</div></section>' +
//</fora>
//<fora>
      '<div class="rd-grid"><section><h2 class="sec-title" style="margin-top:0;display:flex;align-items:center;gap:10px">Equipe trabalhando agora <span class="live-dot">AO VIVO</span></h2><div id="bm-team">' +
        '<p class="rd-team-h">Comando · 1 agente</p><div class="rd-team">' + agentCard(AG[BM0], BM0) + '</div>' +
        '<p class="rd-team-h">Repórteres · 11 agentes</p><div class="rd-team">' + AG.slice(BM0 + 1, BM0 + 12).map(function (a, k) { return agentCard(a, BM0 + 1 + k); }).join('') + '</div>' +
        '<p class="rd-team-h">Checagem e revisão · 3 agentes</p><div class="rd-team">' + AG.slice(BM0 + 12, BM0 + 15).map(function (a, k) { return agentCard(a, BM0 + 12 + k); }).join('') + '</div>' +
      '</div></section><aside class="rd-feed"><h2>Atividade do departamento</h2><div class="rd-list" id="bm-feed">' + BMF.map(feedRow).join('') + '</div></aside></div>' +
//</fora>
//<fora>
      '<section class="rd-sec"><details class="rd-man"><summary>Regras do departamento: o que os 15 agentes seguem</summary><ul>' +
        '<li><b>Regra de ouro do portal:</b> não plagiar notícias de outros portais, jornais e jornalistas; sempre dar crédito às fontes; não inventar informações e não delirar.</li>' +
        '<li>Cobertura: Senado, Câmara dos Deputados, STF, PGR e PGU, Ministério da Saúde, área econômica (Fazenda, Planejamento e Orçamento, e Desenvolvimento, Indústria e Comércio), Agricultura, economia e política nacional, política dos EUA e relação do governo americano com o Brasil.</li>' +
        '<li>Fonte primeiro: sites oficiais (senado.leg.br, camara.leg.br, stf.jus.br, mpf.mp.br, gov.br, bcb.gov.br, ibge.gov.br, whitehouse.gov, congress.gov) e agências públicas ou de imprensa reconhecidas. Toda informação com link.</li>' +
        '<li>Nada inventado: nenhum número, citação, nome, cargo, data ou resultado sem fonte. Fala de autoridade só entre aspas se estiver registrada oficialmente.</li>' +
        '<li>Nada copiado: texto com palavras próprias, creditando a fonte.</li>' +
        '<li>Imparcialidade rigorosa: sem adjetivos, sem opinião e com a posição dos lados envolvidos. Em Brasil–EUA, sempre a posição oficial dos dois governos.</li>' +
        '<li>Previsões e análises de mercado só atribuídas a quem fez, nunca como fato. Votação ou julgamento só se noticia como resultado depois do resultado oficial.</li>' +
        '<li>Textos em inglês traduzidos com fidelidade, com o link do original.</li>' +
        '<li>Melhor nenhuma matéria do que uma matéria fraca, repetida ou sem confirmação.</li>' +
        '<li>Fluxo: Editor-chefe → Repórteres → Checador e Analista de dados → Revisor Final (imparcialidade) → equipe de design da Redação → aprovação final de vocês (texto, imagem e arte).</li>' +
      '</ul></details></section>';
//</fora>
//=equipe:       '';
  }
  setInterval(function () {
    var team = document.getElementById('bm-team');
    if (!team || document.getElementById('adm').hidden) return;
    RD.tick2 = (RD.tick2 || 0) + 1; if (RD.tick2 % 2) return;
    var k = Math.floor(Math.random() * 15), i = BM0 + k, a = AG[i]; if (!a) return;
    RD.step[i] = (RD.step[i] + 1) % a[5].length;
    var s = RD.step[i], last = s === a[5].length - 1;
    RD.on[i] = !last;
    var el = document.getElementById('ag-' + i);
    if (el) {
      el.classList.toggle('on', RD.on[i]);
      document.getElementById('ag-st-' + i).textContent = a[5][s] + (last ? '' : '…');
      document.getElementById('ag-pr-' + i).style.width = Math.round((s + 1) / a[5].length * 100) + '%';
      document.getElementById('ag-pl-' + i).textContent = RD.on[i] ? 'Trabalhando' : 'Aguardando';
    }
    var msg = a[5][s], cls = '', areas = ['Senado', 'Câmara', 'STF', 'Procuradorias', 'Saúde', 'Área econômica', 'Agricultura', 'Economia', 'Política', 'EUA', 'Brasil–EUA'];
    if (k === 14 && s >= 2) { var ok = Math.random() > 0.3; msg = '<b class="v">' + (ok ? 'APROVOU' : 'REPROVOU') + '</b> um rascunho de ' + areas[Math.floor(Math.random() * areas.length)] + (ok ? '' : ' · ' + ['fonte não oficial', 'faltou o outro lado', 'número sem link', 'adjetivo opinativo no título', 'resultado ainda não oficial'][Math.floor(Math.random() * 5)]); cls = ok ? 'ok' : 'no'; }
    bmPush(k, msg, cls);
    var fd = document.getElementById('bm-feed'); if (fd) { fd.insertAdjacentHTML('afterbegin', feedRow(BMF[0])); if (fd.children.length > 40) fd.removeChild(fd.lastChild); }
  }, 1000);

  /* ---------- Publicação automática (Redação e Brasília e Mundo) ---------- */
  var AUTO = { d: null, busy: false };
  function autoLoad(force) {
    if (AUTO.busy || (AUTO.d && !force) || !(window.TVS_SRV && window.TVS_SRV.on())) return;
    AUTO.busy = true;
    window.TVS_SRV.req('auto_get').then(function (j) { AUTO.busy = false; if (j.ok) { AUTO.d = j.deps; if (ST.tab === 'redacao' || ST.tab === 'brasilia') render(); } }).catch(function () { AUTO.busy = false; });
  }
  function autoCard(dep) {
    if (!(window.TVS_SRV && window.TVS_SRV.on()) || !isOwner()) return '';
    autoLoad();
    var a = AUTO.d && AUTO.d[dep]; if (!a) return '<div class="au-card"><span class="muted">Carregando a publicação automática…</span></div>';
    var on = a.on, own = isOwner();
    return '<div class="au-card' + (on ? ' on' : '') + '"><div class="au-row"><div style="min-width:0"><span class="au-k">Publicação automática</span><b>' + (on ? 'Ligada' : 'Desligada · aprovação manual') + '</b>' +
      '<small>' + (on ? 'Hoje: ' + a.hoje + ' de ' + a.perDay + ' publicadas sozinhas. Saem nos horários da grade (veja a Meta de hoje), sempre a mais recente primeiro. Plantão sai na hora, a qualquer hora do dia ou da noite, e não conta no limite. Matéria de crime, acusação, investigação ou Justiça (pelo título e linha fina) sempre espera a sua aprovação, mesmo no plantão; texto com mais de 24 horas vai para Atrasadas (plantão: 12 horas) e também espera você.' : 'Os rascunhos esperam a sua aprovação abaixo, como antes.') + '</small></div>' +
      (own ? '<label class="au-sw"><input type="checkbox" data-au-on="' + dep + '"' + (on ? ' checked' : '') + '><span></span></label>' : '') + '</div>' +
      (own ? '<div class="au-row" style="margin-top:10px"><label for="au-pd-' + dep + '" style="font-size:13px;color:var(--muted)">Limite por dia</label><select id="au-pd-' + dep + '" data-au-pd="' + dep + '">' + [4, 6, 8, 10, 12, 15, 20, 25, 30].map(function (n) { return '<option' + (a.perDay === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></div>' : '') +
      (a.recentes && a.recentes.length ? '<details class="au-rec"><summary>Publicadas sozinhas (' + a.recentes.length + ' recentes)</summary>' + a.recentes.map(function (x) { return '<div><b>' + esc(x.title) + '</b><small>' + fmtDate(x.at) + '</small></div>'; }).join('') + '</details>' : '') + '</div>';
  }
  function autoSave(dep) {
    var on = document.querySelector('[data-au-on="' + dep + '"]'), pd = document.querySelector('[data-au-pd="' + dep + '"]');
    window.TVS_SRV.req('auto_cfg', { dep: dep, on: on && on.checked ? '1' : '0', perDay: pd ? pd.value : '8' }).then(function (j) { if (j.ok) { toast(on && on.checked ? 'Publicação automática ligada.' : 'Publicação automática desligada: tudo passa pela sua aprovação.'); autoLoad(true); } else toast(j.error || 'Erro.', true); });
  }
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t.closest) return;
    var a = t.closest('[data-au-on]'); if (a) { autoSave(a.getAttribute('data-au-on')); return; }
    var b = t.closest('[data-au-pd]'); if (b) autoSave(b.getAttribute('data-au-pd'));
  });

  /* ---------- Dashboard: conteúdo, audiência real e comercial ---------- */
  var DSH = { d: null, pr: null, sj: null, busy: false, err: '', live: null, t: 0 };
  var AU_CSS = '<style>.au-card{margin:0 0 16px;padding:16px 18px;border-radius:18px;background:var(--surface);border:1px solid var(--line)}.au-card.on{border-color:rgba(47,220,143,.45);background:linear-gradient(135deg,rgba(47,220,143,.12),var(--surface) 60%)}' +
    '.au-row{display:flex;align-items:center;gap:14px;justify-content:space-between}.au-k{display:block;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--o2)}.au-card b{display:block;font-size:17px;margin:2px 0}.au-card small{display:block;color:var(--muted);font-size:13px;line-height:1.4}' +
    '.au-sw{position:relative;flex:0 0 auto;width:54px;height:32px}.au-sw input{opacity:0;width:0;height:0}.au-sw span{position:absolute;inset:0;border-radius:99px;background:#3a3a40;transition:.2s}.au-sw span:before{content:"";position:absolute;left:4px;top:4px;width:24px;height:24px;border-radius:50%;background:#fff;transition:.2s}.au-sw input:checked+span{background:#2fdc8f}.au-sw input:checked+span:before{transform:translateX(22px)}' +
    '.au-card select{padding:8px 10px;border-radius:10px;background:var(--bg,#0b0b0c);color:inherit;border:1px solid var(--line-2)}.au-rec{margin-top:10px}.au-rec summary{cursor:pointer;font-size:13px;color:var(--o2);font-weight:700}.au-rec div{padding:6px 0;border-bottom:1px solid var(--line)}.au-rec b{font-size:13px;margin:0}.au-rec small{font-size:12px}</style>';
  var DS_CSS = '<style>' +
    '.ds{--c1:#ff7a00;--c2:#ffb300;--c3:#c9cbd1;--c4:#7c5cff;--c5:#2fdc8f;--c6:#ff4d6d}' +
    '.ds-hero{position:relative;overflow:hidden;border-radius:22px;padding:22px;margin:0 0 16px;background:radial-gradient(700px 280px at 100% 0,rgba(255,122,0,.28),transparent 60%),linear-gradient(140deg,#16110c,#0b0b0c 65%);border:1px solid rgba(255,122,0,.3)}' +
    '.ds-hero h1{margin:4px 0 6px;font:400 30px/1.05 var(--display)}.ds-hero p{margin:0;color:var(--muted);max-width:720px;font-size:14px}' +
    '.ds-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}' +
    '.ds-live{display:flex;align-items:center;gap:16px;padding:18px 20px;border-radius:20px;margin:0 0 16px;background:linear-gradient(135deg,rgba(47,220,143,.14),rgba(47,220,143,.02));border:1px solid rgba(47,220,143,.35)}' +
    '.ds-live b{display:block;font-size:44px;line-height:1;font-weight:800;color:#fff}.ds-live span{color:var(--muted);font-size:14px}@media(max-width:520px){.ds-live-n{display:none}}.ds-dot{width:12px;height:12px;border-radius:50%;background:#2fdc8f;box-shadow:0 0 0 0 rgba(47,220,143,.7);animation:dsP 1.6s infinite}@keyframes dsP{70%{box-shadow:0 0 0 12px rgba(47,220,143,0)}100%{box-shadow:0 0 0 0 rgba(47,220,143,0)}}' +
    '.ds-sec{margin:26px 0 10px;display:flex;align-items:baseline;justify-content:space-between;gap:10px}.ds-sec h2{margin:0;font:400 20px/1.1 var(--display)}.ds-sec small{color:var(--muted);font-size:12px}' +
    '.ds-k{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}' +
    '.ds-kp{padding:14px 16px;border-radius:18px;background:var(--surface);border:1px solid var(--line)}.ds-kp span{display:block;font-size:12px;color:var(--muted);font-weight:700;letter-spacing:.02em}.ds-kp strong{display:block;font-size:28px;line-height:1.15;margin-top:6px;font-weight:800}.ds-kp em{display:block;font-style:normal;font-size:12px;color:var(--muted);margin-top:2px}.ds-kp.hl{border-color:rgba(255,122,0,.45);background:linear-gradient(160deg,rgba(255,122,0,.14),var(--surface) 60%)}' +
    '.ds-g{display:grid;grid-template-columns:1fr;gap:12px}@media(min-width:900px){.ds-g.two{grid-template-columns:1.4fr 1fr}.ds-g.eq{grid-template-columns:1fr 1fr}}' +
    '.ds-c{padding:16px 16px 12px;border-radius:20px;background:var(--surface);border:1px solid var(--line);min-width:0}.ds-c h3{margin:0 0 10px;font-size:15px}.ds-c h3 small{color:var(--muted);font-weight:600}' +
    '.ds-c svg{display:block;width:100%;height:auto}.ds-lg{display:flex;flex-wrap:wrap;gap:10px;margin-top:8px;font-size:12px;color:var(--muted)}.ds-lg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}' +
    '.ds-hb{display:grid;gap:9px}.ds-hb div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;font-size:13px}.ds-hb b{font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ds-hb em{font-style:normal;color:var(--muted)}.ds-hb s{grid-column:1/-1;display:block;height:8px;border-radius:99px;background:rgba(255,255,255,.06);text-decoration:none;overflow:hidden}.ds-hb s i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#ff5a00,#ffb300)}' +
    '.ds-top{display:grid;gap:2px}.ds-top button{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:10px;align-items:center;text-align:left;padding:9px 6px;border-radius:10px;font-size:13px}.ds-top button:hover{background:rgba(255,255,255,.04)}.ds-top b{color:var(--o2);font-size:14px}.ds-top span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ds-top em{font-style:normal;color:var(--muted)}' +
    '.ds-note{font-size:12px;color:var(--muted);margin:8px 0 0}.ds-empty{padding:22px;text-align:center;color:var(--muted);font-size:13px}' +
    '</style>';
  function dsLoad(force) {
    if (DSH.busy || (DSH.d && !force)) return;
    if (!(window.TVS_SRV && window.TVS_SRV.on())) { DSH.err = 'Os números reais aparecem quando o painel está ligado ao servidor.'; return; }
    DSH.busy = true;
    var R = function (a) { return window.TVS_SRV.req(a).catch(function () { return { ok: false }; }); };
    Promise.all([R('dash'), R('pr_get'), R('sj_get')]).then(function (r) {
      DSH.busy = false; if (r[0].ok) { DSH.d = r[0]; DSH.live = r[0].live; DSH.err = ''; } else DSH.err = r[0].error || 'Não foi possível carregar os números.';
      DSH.pr = r[1].ok ? r[1] : null; DSH.sj = r[2].ok ? r[2] : null;
      if (ST.tab === 'metrics') render();
    });
  }
  setInterval(function () {
    if (ST.tab !== 'metrics' || document.getElementById('adm').hidden || !(window.TVS_SRV && window.TVS_SRV.on())) return;
    window.TVS_SRV.req('dash_live').then(function (j) {
      if (!j.ok) return; DSH.live = j.live;
      var a = document.getElementById('ds-live-n'); if (a) a.textContent = j.live;
      var b = document.getElementById('ds-pv-hoje'); if (b) b.textContent = j.pv.toLocaleString('pt-BR');
      var c = document.getElementById('ds-uv-hoje'); if (c) c.textContent = j.uv.toLocaleString('pt-BR');
    }).catch(function () {});
  }, 15000);
  var DS_COL = ['#ff7a00', '#ffb300', '#c9cbd1', '#7c5cff', '#2fdc8f', '#ff4d6d', '#4dc3ff', '#ffd54a', '#8a4b12', '#9aa0aa'];
  function dsNf(x) { return Math.round(x || 0).toLocaleString('pt-BR'); }
  function dsAvg(x) { return x > 0 && x < 10 ? (Math.round(x * 10) / 10).toLocaleString('pt-BR') : dsNf(x); }
  function dsLine(series, keys, cols, labels) {
    var W = 420, H = 200, pl = 34, pr = 8, pt = 12, pb = 24, n = series.length, max = 1;
    series.forEach(function (p) { keys.forEach(function (k) { max = Math.max(max, p[k]); }); });
    var mx = Math.pow(10, Math.floor(Math.log10(max))), top = Math.ceil(max / mx) * mx;
    var x = function (i) { return pl + (n > 1 ? i * (W - pl - pr) / (n - 1) : 0); }, y = function (v) { return pt + (H - pt - pb) * (1 - v / top); };
    var g = ''; for (var t = 0; t <= 4; t++) { var v = top * t / 4, yy = y(v); g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + yy + '" y2="' + yy + '" stroke="rgba(255,255,255,.07)"/><text x="' + (pl - 6) + '" y="' + (yy + 4) + '" text-anchor="end" font-size="11" fill="#8b8d94">' + dsNf(v) + '</text>'; }
    var lx = ''; series.forEach(function (p, i) { if (i % Math.ceil(n / 6) === 0 || i === n - 1) lx += '<text x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="' + (i === n - 1 ? 'end' : i === 0 ? 'start' : 'middle') + '" font-size="11" fill="#8b8d94">' + esc(labels(p)) + '</text>'; });
    var paths = keys.map(function (k, j) {
      var d = series.map(function (p, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[k]).toFixed(1); }).join(' ');
      var area = j === 0 ? '<path d="' + d + ' L' + x(n - 1) + ' ' + y(0) + ' L' + x(0) + ' ' + y(0) + 'Z" fill="url(#dsA)" opacity=".9"/>' : '';
      return area + '<path d="' + d + '" fill="none" stroke="' + cols[j] + '" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>';
    }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img"><defs><linearGradient id="dsA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + cols[0] + '" stop-opacity=".35"/><stop offset="1" stop-color="' + cols[0] + '" stop-opacity="0"/></linearGradient></defs>' + g + paths + lx + '</svg>';
  }
  function dsBars(labels, vals, col, hiIdx) {
    var W = 420, H = 180, pl = 30, pb = 22, pt = 10, n = vals.length, max = Math.max.apply(null, vals.concat([1]));
    var bw = (W - pl - 8) / n, out = '', bwi = Math.min(bw * .64, 46);
    vals.forEach(function (v, i) {
      var h = (H - pt - pb) * v / max, xx = pl + i * bw + (bw - bwi) / 2, yy = H - pb - h;
      out += '<rect x="' + xx.toFixed(1) + '" y="' + yy.toFixed(1) + '" width="' + bwi.toFixed(1) + '" height="' + Math.max(h, v ? 2 : 0).toFixed(1) + '" rx="4" fill="' + (i === hiIdx ? '#ffb300' : col) + '"><title>' + esc(labels[i]) + ': ' + dsNf(v) + '</title></rect>';
      if (n <= 12 || i % Math.ceil(n / 8) === 0) out += '<text x="' + (pl + i * bw + bw / 2).toFixed(1) + '" y="' + (H - 7) + '" text-anchor="middle" font-size="11" fill="#8b8d94">' + esc(labels[i]) + '</text>';
    });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img"><line x1="' + pl + '" x2="' + W + '" y1="' + (H - pb) + '" y2="' + (H - pb) + '" stroke="rgba(255,255,255,.1)"/><text x="' + (pl - 6) + '" y="' + (pt + 8) + '" text-anchor="end" font-size="11" fill="#8b8d94">' + dsNf(max) + '</text>' + out + '</svg>';
  }
  function dsDonut(items) {
    var tot = items.reduce(function (a, b) { return a + b[1]; }, 0); if (!tot) return '<div class="ds-empty">Ainda sem dados</div>';
    var R = 54, C = 2 * Math.PI * R, off = 0, segs = '';
    items.forEach(function (it, i) { var f = it[1] / tot; segs += '<circle r="' + R + '" cx="70" cy="70" fill="none" stroke="' + (it[2] || DS_COL[i % DS_COL.length]) + '" stroke-width="20" stroke-dasharray="' + (f * C).toFixed(2) + ' ' + C.toFixed(2) + '" stroke-dashoffset="' + (-off * C).toFixed(2) + '" transform="rotate(-90 70 70)"/>'; off += f; });
    return '<div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap"><svg viewBox="0 0 140 140" style="width:140px;flex:0 0 auto">' + segs + '<text x="70" y="68" text-anchor="middle" font-size="20" font-weight="800" fill="#fff">' + dsNf(tot) + '</text><text x="70" y="86" text-anchor="middle" font-size="11" fill="#8b8d94">total</text></svg><div class="ds-lg" style="flex-direction:column;gap:6px">' +
      items.map(function (it, i) { return '<span><i style="background:' + (it[2] || DS_COL[i % DS_COL.length]) + '"></i>' + esc(it[0]) + ' · <b style="color:#fff">' + Math.round(it[1] / tot * 100) + '%</b></span>'; }).join('') + '</div></div>';
  }
  function dsHBars(items) {
    var max = Math.max.apply(null, items.map(function (x) { return x[1]; }).concat([1]));
    return items.length ? '<div class="ds-hb">' + items.map(function (x) { return '<div><b>' + esc(x[0]) + '</b><em>' + dsNf(x[1]) + '</em><s><i style="width:' + Math.max(2, x[1] / max * 100).toFixed(1) + '%"></i></s></div>'; }).join('') + '</div>' : '<div class="ds-empty">Ainda sem dados</div>';
  }
  function dsContent() {
    var c = ST.content || {}, news = (c.news || []).slice(), now = Date.now() / 1000, day = 86400;
    var d0 = new Date(); d0.setHours(0, 0, 0, 0); var t0 = d0.getTime() / 1000;
    var cnt = function (from) { return news.filter(function (n) { return n.created >= from; }).length; };
    var dep = function (n) { return n.dep === 'pr' ? 'Dr. Paulo Reis' : n.dep === 'sj' ? 'Sertanejo & Rodeio' : n.sponsored ? 'Publicidade' : /^bm/.test(n.agent || '') || n.bm ? 'Brasília e Mundo' : 'Redação'; };
    var byDep = {}, byEd = {}; news.forEach(function (n) { byDep[dep(n)] = (byDep[dep(n)] || 0) + 1; var e = edLabel(n.ed); byEd[e] = (byEd[e] || 0) + 1; });
    var months = [], mv = [], dd = new Date(); dd.setDate(1);
    for (var i = 11; i >= 0; i--) { var m = new Date(dd.getFullYear(), dd.getMonth() - i, 1), m2 = new Date(dd.getFullYear(), dd.getMonth() - i + 1, 1); months.push(['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][m.getMonth()]); mv.push(news.filter(function (n) { return n.created >= m / 1000 && n.created < m2 / 1000; }).length); }
    var days = [], dv = []; for (var k = 29; k >= 0; k--) { var a = t0 - k * day; days.push(new Date(a * 1000).getDate() + ''); dv.push(news.filter(function (n) { return n.created >= a && n.created < a + day; }).length); }
    return { total: news.length, hoje: cnt(t0), d7: cnt(now - 7 * day), d30: cnt(now - 30 * day), byDep: byDep, byEd: byEd, months: months, mv: mv, days: days, dv: dv,
      drafts: (c.drafts || []).length, stories: (c.stories || []).filter(function (s) { return !s.expires || s.expires > now; }).length, programs: (c.programs || []).length, videos: (c.videos || []).length, comerciais: (c.commercials || []).length, anunciantes: (c.advertisers || []).length };
  }
  function edLabel(k) { var m = { cidade: 'Cidade', politica: 'Política', economia: 'Economia', esportes: 'Esportes', entretenimento: 'Entretenimento', sertanejo: 'Sertanejo', saude: 'Saúde', internacional: 'Internacional', horoscopo: 'Horóscopo' }; return m[k] || 'Outros'; }
  var REF_N = { google: 'Google', whatsapp: 'WhatsApp', instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube', tiktok: 'TikTok', x: 'X (Twitter)', outro: 'Outros sites', direto: 'Acesso direto' };
  var MES_N = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  function dsSum(d) {
    var s = d ? d.serie : [], pv30 = 0, uv30 = 0, pv7 = 0, uv7 = 0;
    s.forEach(function (p, i) { pv30 += p.pv; uv30 += p.uv; if (i >= s.length - 7) { pv7 += p.pv; uv7 += p.uv; } });
    var dev = d ? d.dev || {} : {}, dt = (dev.m || 0) + (dev.d || 0);
    var hrs = d ? d.horas30 : [], pk = 0; hrs.forEach(function (v, i) { if (v > hrs[pk]) pk = i; });
    var mon = d ? d.meses || {} : {}, mk = new Date().toISOString().slice(0, 7), mc = mon[mk] || { pv: 0, uv: 0 };
    return { pv30: pv30, uv30: uv30, pv7: pv7, uv7: uv7, mob: dt ? Math.round((dev.m || 0) / dt * 100) : 0, pico: pk, mes: mc, ativos: s.filter(function (p) { return p.pv > 0; }).length };
  }
//<fora>
  /* ---------- Dashboard 2: desempenho por período, com comparação, conversões, origens (inclui buscas por IA), conteúdo, público e produção ---------- */
  var DS2 = { p: 30, d: {}, busy: false, err: '' };
  var DS2_P = [[1, 'Hoje', 'ontem'], [7, '7 dias', 'os 7 dias anteriores'], [30, '30 dias', 'os 30 dias anteriores'], [90, '90 dias', 'os 90 dias anteriores']];
  var CV_N = { whatsapp: 'WhatsApp (agendar / contato)', canalwa: 'Canal do WhatsApp', instagram: 'Instagram', youtube: 'YouTube', prtv: 'Paulo Reis TV', tiktok: 'TikTok', facebook: 'Facebook', drpaulo: 'Site do Dr. Paulo Reis', metabolicos: 'App Metabólicos', telefone: 'Telefone' };
  var REF2_N = { google: 'Google', chatgpt: 'ChatGPT', perplexity: 'Perplexity', gemini: 'Gemini', copilot: 'Copilot', claude: 'Claude', bing: 'Bing', instagram: 'Instagram', whatsapp: 'WhatsApp', youtube: 'YouTube', tiktok: 'TikTok', facebook: 'Facebook', x: 'X (Twitter)', drpaulo: 'Site do Dr. Paulo Reis', outro: 'Outros sites', direto: 'Acesso direto' };
  var REF_IA = ['chatgpt', 'perplexity', 'gemini', 'copilot', 'claude'];
  var LG_N = { pt: 'Português', en: 'Inglês', es: 'Espanhol', outro: 'Outros idiomas' }, WD_N = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  function ds2Load(p) {
    if (DS2.busy || !(window.TVS_SRV && window.TVS_SRV.on())) return;
    DS2.busy = true; window.TVS_SRV.req('dash2', { p: String(p) }).then(function (j) { DS2.busy = false; if (j.ok) { DS2.d[p] = j; DS2.d[p].at = Date.now(); DS2.err = ''; } else DS2.err = j.error || 'Não foi possível carregar.'; if (ST.tab === 'metrics') render(); }).catch(function () { DS2.busy = false; DS2.err = 'Sem conexão.'; });
  }
  function ds2Var(a, b, inv) {
    if (b == null || !isFinite(b) || b <= 0) return a > 0 ? '<em class="d2v n">novo</em>' : '<em class="d2v">—</em>';
    var v = (a - b) / b * 100, up = v >= 0, good = inv ? !up : up;
    return '<em class="d2v ' + (Math.abs(v) < 0.5 ? '' : good ? 'up' : 'dn') + '">' + (up ? '+' : '−') + Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0).replace('.', ',') + '%</em>';
  }
  function ds2Tempo(s) { s = Math.round(s || 0); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + (s % 60 ? (s % 60) + ' s' : ''); }
  function ds2Prod(p) {
    var c = ST.content || {}, ini = Date.now() / 1000 - p * 86400, fim = Date.now() / 1000;
    if (p === 1) { var d0 = new Date(); d0.setHours(0, 0, 0, 0); ini = d0.getTime() / 1000; }
    var ns = (c.news || []).filter(function (n) { return n.created >= ini && n.created <= fim; });
    var dep = function (n) { return n.dep === 'pr' ? 'Dr. Paulo Reis' : n.dep === 'sj' ? 'Sertanejo & Rodeio' : n.dep === 'dm2' ? 'DM2 em foco' : n.dep === 'sb' ? 'Saúde & Bem-estar' : n.dep === 'fm' ? 'Famosos & TV' : n.sponsored ? 'Publicidade' : n.auto === 'bm' || n.bm ? 'Brasília e Mundo' : n.ed === 'cultura' || n.dep === 'cul' ? 'Agenda Cultural' : 'Redação'; };
    var by = {}; ns.forEach(function (n) { var k = dep(n); by[k] = (by[k] || 0) + 1; });
    var vids = (c.videos || []).concat(c.programs || []).filter(function (v) { var t = v.created || v.at || 0; return t >= ini; }).length;
    return { n: ns.length, by: by, vids: vids, plantao: ns.filter(function (n) { return n.plantao; }).length, pub: ns.filter(function (n) { return n.sponsored; }).length };
  }
  function ds2VidTitle(id) {
    var c = ST.content || {}, L = (c.videos || []).concat(c.programs || [], c.shorts || [], c.commercials || []);
    for (var i = 0; i < L.length; i++) { var v = L[i]; if (v.id === id || (v.url && v.url.indexOf(id) > -1)) return v.title || 'Vídeo'; }
    return 'Vídeo do YouTube (' + id + ')';
  }
  function renderDash2() {
    var p = DS2.p, j = DS2.d[p];
    if (!j || Date.now() - j.at > 120000) ds2Load(p);
    var chips = '<div class="chips d2-chips">' + DS2_P.map(function (x) { return '<button type="button" class="chip" data-ds2-p="' + x[0] + '" aria-pressed="' + (p === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    if (!j) return '<section class="d2">' + chips + '<div class="ds-c"><div class="ds-empty">' + esc(DS2.err || 'Carregando…') + '</div></div></section>';
    var C = j.cur, P = j.prev, cmp = DS2_P.filter(function (x) { return x[0] === p; })[0][2];
    var ppv = function (A) { return A.v2uv ? A.v2pv / A.v2uv : (A.uv ? A.pv / A.uv : 0); }, saida = function (A) { return A.v2uv ? A.single / A.v2uv * 100 : null; }, tmp = function (A) { return A.tmn ? A.tm / A.tmn : null; };
    var cvT = function (A) { return Object.keys(A.cv || {}).reduce(function (s, k) { return s + A.cv[k]; }, 0); };
    var kp = function (n, v, varr, e) { return '<div class="ds-kp"><span>' + n + '</span><strong>' + v + '</strong>' + varr + (e ? '<em>' + e + '</em>' : '') + '</div>'; };
    var coletando = '<em class="d2v">coletando desde 27/12</em>';
    var k = '<div class="ds-k">' +
      kp('Visitantes', dsNf(C.uv), ds2Var(C.uv, P.uv), 'vs. ' + cmp) +
      kp('Páginas vistas', dsNf(C.pv), ds2Var(C.pv, P.pv), 'vs. ' + cmp) +
      kp('Páginas por visita', ppv(C).toFixed(1).replace('.', ','), ds2Var(ppv(C), ppv(P))) +
      kp('Tempo médio na página', tmp(C) == null ? '—' : ds2Tempo(tmp(C)), tmp(C) == null ? coletando : ds2Var(tmp(C), tmp(P))) +
      kp('Saem após 1 página', saida(C) == null ? '—' : Math.round(saida(C)) + '%', saida(C) == null ? coletando : ds2Var(saida(C), saida(P), true), 'quanto menor, melhor') +
      kp('Conversões', dsNf(cvT(C)), cvT(C) || cvT(P) ? ds2Var(cvT(C), cvT(P)) : coletando, 'cliques para os canais') + '</div>';
    var serie = p === 1 ? C.h.map(function (v, i) { return { d: i + 'h', a: v, b: 0 }; }) : C.serie.map(function (x, i) { return { d: x.d, a: x.pv, b: (P.serie[i] || {}).pv || 0 }; });
    var linha = '<div class="ds-c" style="margin-top:12px"><h3>' + (p === 1 ? 'Páginas vistas por hora · hoje' : 'Páginas vistas por dia · período atual x anterior') + '</h3>' +
      dsLine(serie, p === 1 ? ['a'] : ['a', 'b'], ['#ff7a00', '#7c5cff'], function (x) { return p === 1 ? x.d : x.d.slice(8, 10) + '/' + x.d.slice(5, 7); }) +
      (p === 1 ? '' : '<div class="ds-lg"><span><i style="background:#ff7a00"></i>Este período</span><span><i style="background:#7c5cff"></i>Período anterior</span></div>') + '</div>';
    var cvs = Object.keys(CV_N).map(function (k2) { return [CV_N[k2], (C.cv || {})[k2] || 0]; }).filter(function (x) { return x[1] > 0; });
    var conv = '<div class="ds-c"><h3>Conversões <small>· cliques que levam o leitor aos seus canais</small></h3>' + (cvs.length ? dsHBars(cvs) : '<div class="ds-empty">Coletando desde 27/12/2026. Os cliques em WhatsApp, Instagram, YouTube, Paulo Reis TV, site do Dr. Paulo Reis e app Metabólicos aparecem aqui.</div>') + '</div>';
    var refs = Object.keys(C.ref || {}), ia = REF_IA.reduce(function (s, x) { return s + ((C.ref || {})[x] || 0); }, 0);
    var orig = '<div class="ds-c"><h3>Origem detalhada <small>· primeira página da visita</small></h3>' + dsHBars(refs.map(function (r) { return [(REF_IA.indexOf(r) > -1 ? 'IA · ' : '') + (REF2_N[r] || r), C.ref[r]]; })) +
      '<p class="ds-note">Buscas por IA (ChatGPT, Perplexity, Gemini, Copilot, Claude): <b style="color:#fff">' + dsNf(ia) + '</b> visita(s) no período.</p></div>';
    var topN = '<div class="ds-c"><h3>Matérias mais lidas <small>· no período</small></h3>' + (C.nw.length ? '<div class="ds-top">' + C.nw.slice(0, 10).map(function (t, i) { return '<button type="button" data-ds-news="' + esc(t.id) + '"><b>' + (i + 1) + '</b><span>' + esc(t.title) + '</span><em>' + dsNf(t.v) + '</em></button>'; }).join('') + '</div>' : '<div class="ds-empty">Ainda sem leituras no período</div>') + '</div>';
    var vds = Object.keys(C.vd || {});
    var topV = '<div class="ds-c"><h3>Vídeos mais vistos <small>· abertos no portal</small></h3>' + (vds.length ? '<div class="ds-top">' + vds.slice(0, 10).map(function (id, i) { return '<button type="button" disabled><b>' + (i + 1) + '</b><span>' + esc(ds2VidTitle(id)) + '</span><em>' + dsNf(C.vd[id]) + '</em></button>'; }).join('') + '</div>' : '<div class="ds-empty">Coletando desde 27/12/2026</div>') +
      '<h3 style="margin-top:18px">Temas que mais atraem <small>· editorias</small></h3>' + dsHBars(Object.keys(C.edv || {}).map(function (e) { return [edLabel(e), C.edv[e]]; })) + '</div>';
    var lgs = Object.keys(C.lg || {}).map(function (x) { return [LG_N[x] || x, C.lg[x]]; }), cts = Object.keys(C.ct || {}).map(function (x) { return [x, C.ct[x]]; }), rgs = Object.keys(C.rg || {}).map(function (x) { return [x, C.rg[x]]; });
    var pub = '<div class="ds-g eq" style="margin-top:12px"><div class="ds-c"><h3>Idioma</h3>' + (lgs.length ? dsDonut(lgs) : '<div class="ds-empty">Coletando desde 27/12/2026</div>') +
      '<h3 style="margin-top:18px">Celular x computador</h3>' + dsDonut([['Celular', (C.dev || {}).m || 0, '#ff7a00'], ['Computador', (C.dev || {}).d || 0, '#c9cbd1']]) + '</div>' +
      '<div class="ds-c"><h3>País <small>· aproximado, pelo fuso horário do aparelho</small></h3>' + (cts.length ? dsHBars(cts) : '<div class="ds-empty">Coletando desde 27/12/2026</div>') +
      '<h3 style="margin-top:18px">Estados do Brasil <small>· pelo fuso horário</small></h3>' + (rgs.length ? dsHBars(rgs) : '<div class="ds-empty">Coletando desde 27/12/2026</div>') + '</div></div>' +
      '<div class="ds-g eq" style="margin-top:12px"><div class="ds-c"><h3>Horários de maior acesso</h3>' + dsBars(C.h.map(function (_, i) { return i + 'h'; }), C.h, '#7c5cff', C.h.indexOf(Math.max.apply(null, C.h))) + '</div>' +
      '<div class="ds-c"><h3>Dias da semana <small>· páginas vistas</small></h3>' + (p === 1 ? '<div class="ds-empty">Escolha 7, 30 ou 90 dias</div>' : dsBars(WD_N, C.wd, '#ffb300', C.wd.indexOf(Math.max.apply(null, C.wd)))) + '</div></div>';
    var pr = ds2Prod(p);
    var prod = '<div class="ds-k">' + kp('Matérias publicadas', dsNf(pr.n), '', 'no período') + kp('Plantões', dsNf(pr.plantao), '') + kp('Matérias publicitárias', dsNf(pr.pub), '') + kp('Vídeos e programas novos', dsNf(pr.vids), '') + '</div>' +
      '<div class="ds-c" style="margin-top:12px"><h3>Matérias por departamento <small>· no período</small></h3>' + dsHBars(Object.keys(pr.by).sort(function (a, b) { return pr.by[b] - pr.by[a]; }).map(function (x) { return [x, pr.by[x]]; })) + '</div>';
    var sec = function (t, s2) { return '<div class="ds-sec"><h2>' + t + '</h2>' + (s2 ? '<small>' + s2 + '</small>' : '') + '</div>'; };
    return '<section class="d2">' + chips + k + linha +
      sec('Conversões e origem', 'o que traz e para onde vai o leitor') + '<div class="ds-g eq">' + conv + orig + '</div>' +
      sec('Conteúdo', 'o que mais atrai no período') + '<div class="ds-g eq">' + topN + topV + '</div>' +
      sec('Público', 'sem guardar IP e sem cookie') + pub +
      sec('Produção no período', 'o que o portal publicou') + prod +
      '<p class="ds-note">Comparação com ' + esc(cmp) + '. Tempo na página, saída após 1 página, conversões, vídeos, idioma e local são contados desde 27/12/2026: os números ficam completos com o tempo.</p></section>';
  }
  function renderDashboard() {
    dsLoad();
    var d = DSH.d, S = dsSum(d), C = dsContent(), srv = window.TVS_SRV && window.TVS_SRV.on();
    var kp = function (n, v, e, id, hl) { return '<div class="ds-kp' + (hl ? ' hl' : '') + '"><span>' + n + '</span><strong' + (id ? ' id="' + id + '"' : '') + '>' + v + '</strong>' + (e ? '<em>' + e + '</em>' : '') + '</div>'; };
    var sec = function (t, s2) { return '<div class="ds-sec"><h2>' + t + '</h2>' + (s2 ? '<small>' + s2 + '</small>' : '') + '</div>'; };
    var since = d && d.desde ? d.desde.split('-').reverse().join('/') : '';
    var pr = DSH.pr, sj = DSH.sj;
    var prFila = pr ? (pr.pautas || []).filter(function (x) { return x.st === 'fila' || x.st === 'escrevendo'; }).length : 0;
    var aud = !d ? '<div class="ds-c"><div class="ds-empty">' + esc(DSH.err || 'Carregando os números…') + '</div></div>' :
      '<div class="ds-k">' + kp('Visitantes hoje', dsNf(d.hoje.uv), 'pessoas diferentes', 'ds-uv-hoje', 1) + kp('Páginas vistas hoje', dsNf(d.hoje.pv), 'aberturas de página', 'ds-pv-hoje') + kp('Visitantes · 7 dias', dsNf(S.uv7), dsAvg(S.uv7 / 7) + ' por dia') + kp('Visitantes · 30 dias', dsNf(S.uv30), dsAvg(S.uv30 / 30) + ' por dia') + kp('Páginas vistas · 30 dias', dsNf(S.pv30), (S.uv30 ? (S.pv30 / S.uv30).toFixed(1).replace('.', ',') : '0') + ' por visitante') + kp('Leitores no celular', S.mob + '%', 'últimos 30 dias') + '</div>' +
      '<div class="ds-g two" style="margin-top:12px"><div class="ds-c"><h3>Acessos por dia <small>· últimos 30 dias</small></h3>' + dsLine(d.serie, ['pv', 'uv'], ['#ff7a00', '#c9cbd1'], function (p) { var a = p.d.split('-'); return a[2] + '/' + a[1]; }) + '<div class="ds-lg"><span><i style="background:#ff7a00"></i>Páginas vistas</span><span><i style="background:#c9cbd1"></i>Visitantes</span></div></div>' +
      '<div class="ds-c"><h3>De onde vêm os leitores <small>· 30 dias</small></h3>' + dsDonut(Object.keys(d.ref || {}).sort(function (a, b) { return d.ref[b] - d.ref[a]; }).map(function (k) { return [REF_N[k] || k, d.ref[k]]; })) + '</div></div>' +
      '<div class="ds-g eq" style="margin-top:12px"><div class="ds-c"><h3>Acessos por mês <small>· páginas vistas</small></h3>' + (Object.keys(d.meses || {}).length ? dsBars(Object.keys(d.meses).slice(-12).map(function (k) { return MES_N[+k.slice(5) - 1] + '/' + k.slice(2, 4); }), Object.keys(d.meses).slice(-12).map(function (k) { return d.meses[k].pv; }), '#ff7a00', Object.keys(d.meses).slice(-12).length - 1) : '<div class="ds-empty">Ainda sem dados</div>') + '</div>' +
      '<div class="ds-c"><h3>Horários de pico <small>· 30 dias · pico às ' + S.pico + 'h</small></h3>' + dsBars(d.horas30.map(function (_, i) { return i + 'h'; }), d.horas30, '#7c5cff', S.pico) + '</div></div>' +
      '<div class="ds-g eq" style="margin-top:12px"><div class="ds-c"><h3>Matérias mais lidas <small>· 30 dias</small></h3>' + (d.top.length ? '<div class="ds-top">' + d.top.slice(0, 10).map(function (t, i) { return '<button type="button" data-ds-news="' + esc(t.id) + '"><b>' + (i + 1) + '</b><span>' + esc(t.title) + '</span><em>' + dsNf(t.v) + '</em></button>'; }).join('') + '</div>' : '<div class="ds-empty">As leituras começam a aparecer conforme o público chega.</div>') + '</div>' +
      '<div class="ds-c"><h3>Editorias mais lidas <small>· 30 dias</small></h3>' + dsHBars(Object.keys(d.edv || {}).sort(function (a, b) { return d.edv[b] - d.edv[a]; }).map(function (k) { return [edLabel(k), d.edv[k]]; })) +
        '<h3 style="margin-top:18px">Celular x computador</h3>' + dsDonut([['Celular', (d.dev || {}).m || 0, '#ff7a00'], ['Computador', (d.dev || {}).d || 0, '#c9cbd1']]) + '</div></div>' +
      '<div class="ds-k" style="margin-top:12px">' + Object.keys(d.anos || {}).map(function (y) { return kp('Páginas vistas · ano ' + y, dsNf(d.anos[y].pv), dsNf(d.anos[y].uv) + ' visitantes (contados 1 vez por dia)'); }).join('') + kp('Páginas vistas · este mês', dsNf(S.mes.pv), dsNf(S.mes.uv) + ' visitantes (contados 1 vez por dia)') + '</div>' +
      '<p class="ds-note">Contagem real e anônima, sem cookie, desde ' + esc(since || 'hoje') + '. Robôs e a equipe logada no painel não entram na conta. Visitante = aparelho diferente no dia.</p>';
    var cont = '<div class="ds-k">' + kp('Matérias publicadas', dsNf(C.total), 'no total', '', 1) + kp('Hoje', dsNf(C.hoje), 'matérias') + kp('Últimos 7 dias', dsNf(C.d7), dsAvg(C.d7 / 7) + ' por dia') + kp('Últimos 30 dias', dsNf(C.d30), dsAvg(C.d30 / 30) + ' por dia') + kp('Stories no ar', dsNf(C.stories), '') + kp('Programas e vídeos', dsNf(C.programs + C.videos), '') + '</div>' +
      '<div class="ds-g two" style="margin-top:12px"><div class="ds-c"><h3>Matérias publicadas por dia <small>· 30 dias</small></h3>' + dsBars(C.days, C.dv, '#ff7a00', C.dv.length - 1) + '</div>' +
      '<div class="ds-c"><h3>Por equipe</h3>' + dsDonut(Object.keys(C.byDep).sort(function (a, b) { return C.byDep[b] - C.byDep[a]; }).map(function (k) { return [k, C.byDep[k]]; })) + '</div></div>' +
      '<div class="ds-g eq" style="margin-top:12px"><div class="ds-c"><h3>Por editoria</h3>' + dsHBars(Object.keys(C.byEd).sort(function (a, b) { return C.byEd[b] - C.byEd[a]; }).map(function (k) { return [k, C.byEd[k]]; })) + '</div>' +
      '<div class="ds-c"><h3>Matérias por mês <small>· 12 meses</small></h3>' + dsBars(C.months, C.mv, '#ffb300', C.mv.length - 1) + '</div></div>';
    var next = '<div class="ds-k">' + kp('Rascunhos na Redação', dsNf(C.drafts), 'esperando aprovação', '', C.drafts > 0) + kp('Dr. Paulo Reis hoje', pr ? (pr.hoje || 0) + '/' + ((pr.cfg || {}).perDay || 3) : '—', prFila + ' pauta(s) na fila') + kp('Sertanejo & Rodeio hoje', sj ? (sj.hoje || 0) + '/' + ((sj.cfg || {}).perDay || 4) : '—', 'matérias do dia') + kp('Eventos na Agenda Sertaneja', sj ? dsNf((sj.agenda || []).length) : '—', 'shows, rodeios e festas') + kp('Anunciantes', dsNf(C.anunciantes), dsNf(C.comerciais) + ' comercial(is)') + '</div>' +
      (sj && (sj.agenda || []).length ? '<div class="ds-c" style="margin-top:12px"><h3>Próximos eventos da Agenda Sertaneja</h3><div class="ds-top">' + sj.agenda.slice(0, 6).map(function (e) { return '<button type="button" data-tab-go="sertanejo"><b>' + esc(e.data.slice(8, 10) + '/' + e.data.slice(5, 7)) + '</b><span>' + esc(e.titulo) + ' · ' + esc(e.cidade) + '/' + esc(e.uf) + '</span><em>' + esc(e.status || '') + '</em></button>'; }).join('') + '</div></div>' : '');
    return DS_CSS + '<div class="ds">' +
      '<section class="ds-hero"><span class="kicker">Painel de resultados</span><h1>Dashboard</h1><p>Tudo o que o portal publicou e vai publicar, a audiência real por dia, mês e ano, e os números para apresentar a anunciantes e patrocinadores.</p>' +
        '<div class="ds-acts"><button class="btn btn-primary" type="button" data-ds-kit' + (d ? '' : ' disabled') + '>Gerar mídia kit (PDF)</button><button class="btn btn-ghost" type="button" data-ds-reload>Atualizar números</button></div></section>' +
      (srv ? '<div class="ds-live"><span class="ds-dot"></span><div><b id="ds-live-n">' + (DSH.live == null ? '…' : DSH.live) + '</b><span>pessoas no site agora</span></div><span class="ds-live-n" style="margin-left:auto;text-align:right;font-size:12px">atualiza a cada 15 segundos<br>ativos nos últimos 5 minutos</span></div>' : '') +
      sec('Desempenho', 'escolha o período e compare com o anterior') + renderDash2() +
      sec('Audiência', 'visão geral: hoje, 30 dias, meses e anos') + aud +
      sec('Conteúdo publicado', 'tudo o que já está no ar') + cont +
      sec('O que vem por aí', 'fila e agenda') + next +
      sec('Comercial', 'anúncios e patrocínios') + adReport(dsNf) +
      '</div>';
  }
//</fora>
//=equipe:   function renderDashboard() { return ''; }
  /* Mídia kit: página A4 desenhada em SVG, convertida em PDF de verdade (baixa no celular e no computador) */
//<fora>
  function dsKitData() {
    var d = DSH.d; if (!d) return null; var S = dsSum(d), C = dsContent(), sj = DSH.sj;
    var refs = Object.keys(d.ref || {}).sort(function (a, b) { return d.ref[b] - d.ref[a]; }), rt = refs.reduce(function (a, k) { return a + d.ref[k]; }, 0);
    var eds = Object.keys(d.edv || {}).sort(function (a, b) { return d.edv[b] - d.edv[a]; }).slice(0, 5);
    // a medição começou em d.desde: médias pelos dias realmente medidos (no máximo 30)
    var dias = 30; if (d.desde) { var p0 = d.desde.split('-'); dias = Math.max(1, Math.min(30, Math.floor((Date.now() - new Date(+p0[0], +p0[1] - 1, +p0[2]).getTime()) / 86400000) + 1)); }
    var desde = d.desde ? d.desde.split('-').reverse().join('/') : '';
    return {
      site: (ST.content.settings || {}).siteName || 'Televisão Studio', logo: (window.TVS_IMG && window.TVS_IMG.symbol) || '',
      mes: new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }),
      audT: dias < 30 ? 'Audiência · desde ' + desde + ' (' + dias + ' dia' + (dias > 1 ? 's' : '') + ' de medição)' : 'Audiência · últimos 30 dias',
      aud: [['Visitantes', dsNf(S.uv30), dsAvg(S.uv30 / dias) + ' por dia'], ['Páginas vistas', dsNf(S.pv30), dsAvg(S.pv30 / dias) + ' por dia'], ['Leitores no celular', S.mob + '%', 'dos acessos'],
        ['Horário de pico', S.pico + 'h', 'maior audiência do dia'], ['Páginas por visitante', S.uv30 ? (S.pv30 / S.uv30).toFixed(1).replace('.', ',') : '0', 'média'], ['Dias com audiência', S.ativos + ' de ' + dias, 'desde o início da medição']],
      cont: [['Matérias publicadas', dsNf(C.total), 'no total'], ['Matérias · 30 dias', dsNf(C.d30), dsAvg(C.d30 / 30) + ' por dia'], ['Editorias', '10', 'Cidade, Política, Saúde, Sertanejo e mais'],
        ['Agenda Sertaneja', sj ? dsNf((sj.agenda || []).length) : '—', 'eventos em Goiás e no Brasil'], ['Departamentos', '7', 'Redação, Saúde, Cultura e mais'], ['TV ao vivo', '24h', 'STUDIO+ e Paulo Reis TV']],
      refs: refs.slice(0, 5).map(function (r) { return [REF_N[r] || r, Math.round(d.ref[r] / rt * 100) + '%']; }),
      eds: eds.map(function (e) { return [edLabel(e), dsNf(d.edv[e]) + ' leitura' + (d.edv[e] === 1 ? '' : 's')]; }),
      fmt: [['Comercial em todos os espaços do portal', 'banner'], ['Matéria publicitária (marcada como Publicidade)', 'conteúdo'], ['Patrocínio de editoria, Agenda Sertaneja ou Agenda Cultural', 'marca'], ['Restaurante parceiro no TOP 10 do Guia Gastronômico', 'guia'], ['Comercial na TV ao vivo e menções em programas', 'vídeo']],
      nota: 'Números reais medidos pelo próprio portal, de forma anônima e sem cookie' + (desde ? ', desde ' + desde : '') + '. Robôs e a equipe interna não entram na conta. ' + location.hostname
    };
  }
  function dsKitSVG(K) {
    var x = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
    var cut = function (t, n) { t = String(t); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
    var y = 0, o = '', M = 70, W = PW - 2 * M;
    o += '<defs><linearGradient id="hd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b0b0c"/><stop offset="1" stop-color="#2a1606"/></linearGradient></defs>';
    o += '<rect width="' + PW + '" height="' + PH + '" fill="#ffffff"/><rect x="' + M + '" y="60" width="' + W + '" height="230" rx="30" fill="url(#hd)"/>';
    if (K.logo) o += '<image href="' + x(K.logo) + '" x="' + (M + 40) + '" y="105" width="140" height="140"/>';
    o += '<text x="' + (M + 210) + '" y="150" font-family="' + FB + '" font-weight="800" font-size="60" fill="#fff">' + x(K.site) + '</text>' +
      '<text x="' + (M + 210) + '" y="202" font-family="' + FB + '" font-weight="700" font-size="32" fill="#ffb300">Mídia kit · ' + x(K.mes) + '</text>' +
      '<text x="' + (M + 210) + '" y="248" font-family="' + FB + '" font-size="21" fill="#e6e6e6">TV digital, portal de notícias de Goiás e do Brasil e estúdio de gravação</text>';
    y = 360;
    var sec = function (t) { o += '<text x="' + M + '" y="' + y + '" font-family="' + FB + '" font-weight="800" font-size="34" fill="#141414">' + x(t) + '</text><rect x="' + M + '" y="' + (y + 16) + '" width="' + W + '" height="5" fill="#ff7a00"/>'; y += 46; };
    var grid = function (L) {
      var cw = (W - 2 * 24) / 3, ch = 138;
      L.forEach(function (k, i) {
        var cx = M + (i % 3) * (cw + 24), cy = y + Math.floor(i / 3) * (ch + 20);
        o += '<rect x="' + cx + '" y="' + cy + '" width="' + cw + '" height="' + ch + '" rx="20" fill="#fff" stroke="#e6e6e6" stroke-width="2"/>' +
          '<text x="' + (cx + 26) + '" y="' + (cy + 62) + '" font-family="' + FB + '" font-weight="800" font-size="50" fill="#ff5a00">' + x(k[1]) + '</text>' +
          '<text x="' + (cx + 26) + '" y="' + (cy + 100) + '" font-family="' + FB + '" font-weight="700" font-size="24" fill="#141414">' + x(cut(k[0], 26)) + '</text>' +
          (k[2] ? '<text x="' + (cx + 26) + '" y="' + (cy + 124) + '" font-family="' + FB + '" font-size="19" fill="#777">' + x(cut(k[2], 34)) + '</text>' : '');
      });
      y += Math.ceil(L.length / 3) * (ch + 18) + 34;
    };
    var rows = function (L, x0, w, y0) {
      var yy = y0; L.forEach(function (r) {
        o += '<text x="' + x0 + '" y="' + (yy + 30) + '" font-family="' + FB + '" font-size="25" fill="#141414">' + x(cut(r[0], w > 700 ? 60 : 26)) + '</text>' +
          '<text x="' + (x0 + w) + '" y="' + (yy + 30) + '" text-anchor="end" font-family="' + FB + '" font-weight="800" font-size="22" fill="#141414">' + x(r[1]) + '</text>' +
          '<rect x="' + x0 + '" y="' + (yy + 44) + '" width="' + w + '" height="2" fill="#eeeeee"/>'; yy += 48; });
      return yy;
    };
    sec(K.audT); grid(K.aud);
    sec('Conteúdo'); grid(K.cont);
    if (K.refs.length || K.eds.length) {
      var half = (W - 50) / 2, y0 = y;
      o += '<text x="' + M + '" y="' + y0 + '" font-family="' + FB + '" font-weight="800" font-size="30" fill="#141414">De onde vêm os leitores</text><rect x="' + M + '" y="' + (y0 + 14) + '" width="' + half + '" height="5" fill="#ff7a00"/>';
      o += '<text x="' + (M + half + 50) + '" y="' + y0 + '" font-family="' + FB + '" font-weight="800" font-size="30" fill="#141414">Editorias mais lidas</text><rect x="' + (M + half + 50) + '" y="' + (y0 + 14) + '" width="' + half + '" height="5" fill="#ff7a00"/>';
      var a = rows(K.refs.length ? K.refs : [['Medição em andamento', '—']], M, half, y0 + 26), b = rows(K.eds.length ? K.eds : [['Medição em andamento', '—']], M + half + 50, half, y0 + 26);
      y = Math.max(a, b) + 56;
    }
    sec('Formatos para anunciantes'); y = rows(K.fmt, M, W, y - 20) + 40;
    o += '<text x="' + M + '" y="' + Math.max(y, PH - 46) + '" font-family="' + FB + '" font-size="17" fill="#888">' + x(cut(K.nota, 130)) + '</text>';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + PW + ' ' + PH + '" width="' + PW + '" height="' + PH + '">' + o + '</svg>';
  }
  function dsKit() {
    var K = dsKitData(); if (!K) return;
    var svg = dsKitSVG(K);
    sheet.innerHTML = '<div class="sheet-box wide pk-sheet"><div class="sheet-head"><h2>Mídia kit · ' + esc(K.mes) + '</h2><button class="icon-btn" data-sheetclose aria-label="Fechar">' + ico('close') + '</button></div>' +
      '<p style="color:var(--muted);margin:0 0 12px">Página A4 com os números reais do portal. Baixe em PDF para enviar a anunciantes e patrocinadores.</p>' +
      '<img src="' + svgUrl(svg) + '" alt="Mídia kit" style="width:100%;height:auto;border-radius:12px;display:block;background:#fff">' +
      '<div class="rv-acts" style="margin-top:14px"><button class="btn btn-primary" type="button" data-ds-kit-dl>Baixar mídia kit (PDF)</button></div></div>';
    sheet.hidden = false; document.body.style.overflow = 'hidden';
    DSH.kitSvg = svg;
  }
  function dsKitDownload(btn) {
    var svg = DSH.kitSvg; if (!svg) return; var name = 'midia-kit-televisao-studio-' + new Date().toISOString().slice(0, 7) + '.pdf';
    atvDl('mídia kit em PDF');
    var old = btn.textContent; btn.disabled = true; btn.textContent = 'Gerando PDF…';
    var done = function () { btn.disabled = false; btn.textContent = old; };
    svgJpeg(svg).then(function (b) {
      var blob = pdfFromJpegs([b]);
      return getDownloads().then(function (dl) {
        if (dl) return dl.save({ filename: name, data: blob }).then(function () { toast('Mídia kit baixado: ' + name); }).catch(function (er) { if (er && (er.code === 'declined' || er.code === 'rate_limited')) return; pkFallback(blob, name); });
        pkFallback(blob, name);
      });
    }).catch(function () { toast('Não consegui gerar o PDF neste aparelho. Tente pelo computador.', true); }).then(done, done);
  }
//</fora>
//=equipe:   function dsKit() {}
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-ds-kit-dl]'); if (b) dsKitDownload(b); });
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('[data-ds-kit]')) { dsKit(); return; }
    if (e.target.closest('[data-ds-reload]')) { DSH.d = null; DS2.d = {}; dsLoad(true); render(); return; }
    var d2p = e.target.closest('[data-ds2-p]'); if (d2p) { DS2.p = +d2p.getAttribute('data-ds2-p'); render(); return; }
    var dn = e.target.closest('[data-ds-news]'); if (dn) { var n = (ST.content.news || []).filter(function (x) { return x.id === dn.getAttribute('data-ds-news'); })[0]; if (n) window.open('noticia.php?n=' + encodeURIComponent((n.title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '') + '-' + n.id), '_blank'); }
  });

  /* ---------- Departamento Sertanejo & Rodeio ---------- */
  var SJD = { d: null, busy: false, err: '' };
  function sjLoad(force) {
    if (SJD.busy || (SJD.d && !force) || !(window.TVS_SRV && window.TVS_SRV.on())) return;
    SJD.busy = true;
    window.TVS_SRV.req('sj_get').then(function (j) { SJD.busy = false; if (j.ok) { SJD.d = j; SJD.err = ''; } else SJD.err = j.error || 'Não foi possível carregar.'; if (ST.tab === 'sertanejo') render(); }).catch(function () { SJD.busy = false; SJD.err = 'Sem conexão com o servidor.'; if (ST.tab === 'sertanejo') render(); });
  }
  /* ---------- Famosos & TV (30/12/2026): entretenimento só com fato oficial, sem vida íntima; 2 advogados aprovam cada matéria ---------- */
  var FMD = { d: null, busy: false, err: '' };
//<fora>
  var FM_TEAM = [
    ['Editora-chefe de Entretenimento', 'Jornalista de TV e cultura pop com 20 anos de redação; só pauta fato oficial'],
    ['Repórter · Novelas e TV aberta', 'Notas oficiais das emissoras, sinopses e estreias'],
    ['Repórter · Reality shows', 'Regras, provas e resultados divulgados pelas emissoras e plataformas'],
    ['Repórter · Música e lançamentos', 'Gravadoras, perfis oficiais e plataformas de música'],
    ['Repórter · Streaming e cinema', 'Comunicados das plataformas e distribuidoras'],
    ['Repórter · Famosos de Goiás', 'Artistas goianos: carreira, lançamentos, prêmios e shows'],
    ['Checador de fatos', 'Confere cada informação na fonte oficial; o que não está lá, sai'],
    ['Advogado 1 · Direito de imagem, honra e privacidade', 'Veta vida íntima, boato, exposição e qualquer risco de difamação'],
    ['Advogada 2 · Direito autoral e de imprensa', 'Veta cópia de texto, foto de terceiros, citação longa e confere o direito de resposta'],
    ['Revisor de português e SEO', 'Título para o Google com o nome do artista ou do programa no começo'],
    ['Designer', 'Arte própria do portal, sem foto de famoso'],
    ['Social media', 'Kit de stories de cada matéria'],
    ['Revisor final independente', 'Não participa da produção; só libera com o APROVADO dos 2 advogados']
  ];
//</fora>
  function fmLoad(force) {
    if (FMD.busy || (FMD.d && !force) || !(window.TVS_SRV && window.TVS_SRV.on())) return;
    FMD.busy = true;
    window.TVS_SRV.req('fm_get').then(function (j) { FMD.busy = false; if (j.ok) { FMD.d = j; FMD.err = ''; } else FMD.err = j.error || 'Não foi possível carregar.'; if (ST.tab === 'famosos') render(); }).catch(function () { FMD.busy = false; FMD.err = 'Sem conexão com o servidor.'; if (ST.tab === 'famosos') render(); });
  }
  function renderFm() {
    var srvOn = window.TVS_SRV && window.TVS_SRV.on(); if (srvOn) fmLoad();
    var d = FMD.d || { cfg: { on: true, perDay: 3 }, hoje: 0, pub: [], log: [], aviso: '', temas: [] };
    var newsLink = function (p) { return 'noticia.php?n=' + encodeURIComponent((p.title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '') + '-' + p.id); };
    var when = function (t) { return new Date(t * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
    var temas = ['Novelas', 'Reality shows', 'Música', 'Streaming', 'Famosos de Goiás', 'Prêmios'];
    return PR_CSS +
//<fora>
      '<section class="fm-hero"><div class="fm-glow"></div><div class="fm-top"><span class="fm-live"><i></i>24 horas</span><span class="fm-shield"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>Aprovado por 2 advogados</span></div>' +
      '<h1><span>Famosos</span> &amp; TV</h1><p>Entretenimento com credibilidade: novelas, reality shows, música, streaming e os famosos de Goiás. Só entra o que o próprio artista, a assessoria, a emissora, a plataforma ou a gravadora divulgaram oficialmente. <b>Nada de vida íntima, nada de boato.</b></p>' +
      '<div class="fm-chips">' + temas.map(function (t) { return '<span>' + t + '</span>'; }).join('') + '</div>' +
      '<div class="fm-flow"><div><b>1</b><span>Repórter apura na fonte oficial</span></div><div><b>2</b><span>Checador confere cada dado</span></div><div><b>3</b><span>2 advogados aprovam</span></div><div><b>4</b><span>Revisor final libera</span></div><div><b>5</b><span>Portal confere sozinho e publica</span></div></div></section>' +
//</fora>
//=equipe:       '<section class="fm-hero"><div class="fm-glow"></div><h1><span>Famosos</span> &amp; TV</h1></section>' +
      (!srvOn ? '<span class="rd-flag">Prévia: os dados reais aparecem quando o painel está ligado ao servidor.</span>' : FMD.err ? '<span class="rd-flag">' + esc(FMD.err) + '</span>' : !FMD.d ? '<span class="rd-flag">Carregando o departamento…</span>' : '') +
      '<div class="fm-stats"><div><b>' + (d.hoje || 0) + '<small>/' + (d.cfg.perDay || 3) + '</small></b><span>matérias hoje</span></div><div><b>' + d.pub.length + '</b><span>no total</span></div><div><b>11h · 16h · 21h</b><span>horários da grade</span></div><div class="' + (d.cfg.on === false ? 'off' : 'on') + '"><b>' + (d.cfg.on === false ? 'Pausada' : 'Ligada') + '</b><span>publicação</span></div></div>' +
      kitSection('fm') +
      '<section class="rd-sec"><h2 class="sec-title">Matérias publicadas</h2><div class="fm-list">' + (d.pub.length ? d.pub.slice(0, 30).map(function (p) { return '<a class="fm-item" href="' + newsLink(p) + '" target="_blank" rel="noopener"><span class="fm-tag">' + esc(p.tema || 'Famosos & TV') + '</span><b>' + esc(p.title) + '</b><small>' + prWhen(p.at) + (p.agendada ? ' · entra no ar às ' + new Date(p.agendada * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '') + ((p.jur || []).length === 2 ? ' · ✓ 2 advogados' : '') + '</small></a>'; }).join('') : '<p class="muted">A primeira matéria sai no próximo horário da grade.</p>') + '</div></section>' +
//<fora>
      '<div class="rd-grid"><section><h2 class="sec-title" style="margin-top:0">Equipe (13 agentes)</h2><div class="fm-team">' + FM_TEAM.map(function (x, i) { return '<div class="fm-ag' + (i === 7 || i === 8 ? ' law' : '') + '"><span class="n">' + (i + 1) + '</span><div><b>' + esc(x[0]) + '</b><small>' + esc(x[1]) + '</small></div></div>'; }).join('') + '</div></section>' +
      '<aside class="rd-feed"><h2>Atividade do departamento</h2><div class="rd-list">' + (d.log.length ? d.log.slice(0, 30).map(function (e) { return '<div class="pr-it"><div style="min-width:0"><b style="font-weight:600">' + esc(e.m) + '</b><small>' + when(e.t) + ' · ' + esc((FM_TEAM[Math.max(0, Math.min(12, e.ag || 0))] || [''])[0]) + '</small></div></div>'; }).join('') : '<p class="muted" style="padding:12px">A equipe registra aqui cada etapa: pauta, checagem, pareceres dos advogados e publicação.</p>') + '</div></aside></div>' +
      (isOwner() ? '<section class="rd-sec"><h2 class="sec-title">Configurações</h2><div class="pr-card"><label class="check" style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><input type="checkbox" id="fm-on"' + (d.cfg.on === false ? '' : ' checked') + '> Publicação automática ligada</label>' +
        '<div class="field"><label for="fm-pd">Matérias por dia</label><select id="fm-pd">' + [1, 2, 3, 4, 5, 6].map(function (n) { return '<option' + ((d.cfg.perDay || 3) === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></div>' +
        '<button class="btn btn-primary" type="button" data-fm-cfg' + (srvOn ? '' : ' disabled') + '>Salvar configurações</button></div></section>' : '') +
      '<section class="rd-sec"><details class="rd-man" open><summary>Regras de proteção jurídica do Famosos &amp; TV</summary><ul>' +
        '<li><b>Nada de vida íntima:</b> relacionamentos, namoros, separações, gravidez, saúde, corpo, aparência, família, filhos e finanças pessoais ficam de fora, mesmo quando o famoso fala do assunto.</li>' +
        '<li><b>Nada de boato:</b> só fato divulgado oficialmente pelo artista (site ou comunicado), assessoria, emissora, plataforma ou gravadora. Proibido "dizem que", "fontes próximas", "teria", "suposto".</li>' +
        '<li><b>Sem linguagem de fofoca:</b> nada de "treta", "climão", "web não perdoa", "polêmica", "flagra" e similares. Tom de jornalismo de cultura.</li>' +
        '<li><b>Direito autoral e de imagem:</b> nenhum texto copiado, no máximo uma citação curta com crédito, nenhuma foto de famoso (a arte é do portal).</li>' +
        '<li><b>Crianças:</b> filhos de famosos e menores não aparecem.</li>' +
        '<li><b>2 advogados aprovam cada matéria</b> antes de publicar; sem os 2 pareceres APROVADO, o portal recusa sozinho. O portal também recusa expressões de fofoca e de vida íntima, link de rede social como fonte e citação longa.</li>' +
        '<li><b>Depois de publicada</b>, a Administração revisa de novo com prioridade jurídica e retira na hora o que tiver qualquer risco.</li>' +
      '</ul></details></section>';
//</fora>
//=equipe:       '';
  }
  document.addEventListener('click', function (e) {
    var cf = e.target.closest && e.target.closest('[data-fm-cfg]'); if (!cf) return;
    window.TVS_SRV.req('fm_cfg', { on: document.getElementById('fm-on').checked ? '1' : '0', perDay: document.getElementById('fm-pd').value }).then(function (j) { if (j.ok) { toast('Configurações salvas.'); fmLoad(true); } else toast(j.error || 'Não foi possível salvar.'); });
  });
  /* ---------- Saúde & Bem-estar (29/12/2026): saúde em geral, 12 agentes, revisão em 3 etapas antes de publicar ---------- */
  var SBD = { d: null, busy: false, err: '' };
//<fora>
  var SB_TEAM = [
    ['Editora-chefe de Saúde', 'Jornalista de saúde com 20 anos de redação; define a pauta do dia e equilibra os temas'],
    ['Repórter · Prevenção, vacinas e doenças da estação', 'Ministério da Saúde, Secretarias de Saúde de Goiás e de Goiânia, Fiocruz'],
    ['Repórter · Saúde da mulher, do homem e da criança', 'Febrasgo, SBP, SBU, Ministério da Saúde'],
    ['Repórter · Saúde mental e do idoso', 'ABP, SBGG, CVV, Ministério da Saúde'],
    ['Repórter · Alimentação, atividade física e bem-estar', 'Guia Alimentar do Ministério da Saúde, OMS, sociedades médicas'],
    ['Repórter · SUS, serviços e alertas da Anvisa', 'Anvisa, SUS, Secretarias, Conass e Conasems'],
    ['Médico consultor', 'Confere a informação médica com as diretrizes oficiais e sociedades médicas'],
    ['Checador de fatos', 'Abre cada fonte e confere números, datas, nomes e cargos'],
    ['Advogada · direito médico e CFM', 'Ética médica, publicidade em saúde, LGPD e direitos do paciente'],
    ['Revisor de português e SEO', 'Texto claro, título para o Google e palavra-chave no começo'],
    ['Social media', 'Kit de stories de cada matéria'],
    ['Revisor final independente', 'Não participa da produção; lê do zero e só aprova o que cumpre todas as regras']
  ];
//</fora>
  function sbLoad(force) {
    if (SBD.busy || (SBD.d && !force) || !(window.TVS_SRV && window.TVS_SRV.on())) return;
    SBD.busy = true;
    window.TVS_SRV.req('sb_get').then(function (j) { SBD.busy = false; if (j.ok) { SBD.d = j; SBD.err = ''; } else SBD.err = j.error || 'Não foi possível carregar.'; if (ST.tab === 'saude') render(); }).catch(function () { SBD.busy = false; SBD.err = 'Sem conexão com o servidor.'; if (ST.tab === 'saude') render(); });
  }
  function renderSb() {
    var srvOn = window.TVS_SRV && window.TVS_SRV.on(); if (srvOn) sbLoad();
    var d = SBD.d || { cfg: { on: true, perDay: 3 }, hoje: 0, pub: [], log: [], aviso: '', temas: [] };
    var newsLink = function (p) { return 'noticia.php?n=' + encodeURIComponent((p.title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '') + '-' + p.id); };
    var tag = function (t) { return '<span class="pr-tag">' + t + '</span>'; };
    var when = function (t) { return new Date(t * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
    return PR_CSS +
//<fora>
      '<section class="pr-hero sb-hero"><div class="pr-kick"><span class="pr-24"><i></i>24 horas</span>' + ['Prevenção', 'Saúde da mulher', 'Saúde mental', 'Crianças e idosos', 'SUS em Goiás'].map(tag).join('') + '</div>' +
      '<h1>Saúde &amp; Bem-estar</h1><p>Departamento de jornalismo de saúde em geral, de utilidade pública, sem repetir os temas do DM2 em foco e do Dr. Paulo Reis. 12 agentes: 5 repórteres especializados, médico consultor, checador, advogada de direito médico, revisor de português e SEO, social media e um revisor final independente. Toda matéria passa por 3 revisões (médica, jurídica e final) e pela conferência automática do portal antes de entrar no ar, e depois ainda é revisada pela Administração. Publicação de ' + (d.cfg.perDay || 3) + ' matérias por dia, nos horários 9h, 13h e 20h.</p></section>' +
//</fora>
//=equipe:       '<section class="pr-hero sb-hero"><h1>Saúde &amp; Bem-estar</h1></section>' +
      (!srvOn ? '<span class="rd-flag">Prévia: os dados reais aparecem quando o painel está ligado ao servidor.</span>' : SBD.err ? '<span class="rd-flag">' + esc(SBD.err) + '</span>' : !SBD.d ? '<span class="rd-flag">Carregando o departamento…</span>' : '') +
      '<div class="rd-top"><div class="rd-stat"><b>' + (d.hoje || 0) + '/' + (d.cfg.perDay || 3) + '</b><span>matérias hoje</span></div><div class="rd-stat"><b>' + d.pub.length + '</b><span>matérias no total</span></div><div class="rd-stat"><b>' + (d.cfg.on === false ? 'Pausada' : 'Ligada') + '</b><span>publicação automática</span></div></div>' +
      kitSection('sb') +
//<fora>
      '<div class="rd-grid"><section><h2 class="sec-title" style="margin-top:0">Equipe (12 agentes)</h2><div class="pr-card">' + SB_TEAM.map(function (x, i) { return '<div class="pr-it"><div style="min-width:0"><b>' + (i + 1) + '. ' + esc(x[0]) + '</b><small>' + esc(x[1]) + '</small></div></div>'; }).join('') + '</div></section>' +
      '<aside class="rd-feed"><h2>Atividade do departamento</h2><div class="rd-list">' + (d.log.length ? d.log.slice(0, 30).map(function (e) { return '<div class="pr-it"><div style="min-width:0"><b style="font-weight:600">' + esc(e.m) + '</b><small>' + when(e.t) + ' · ' + esc((SB_TEAM[Math.max(0, Math.min(11, e.ag || 0))] || [''])[0]) + '</small></div></div>'; }).join('') : '<p class="muted" style="padding:12px">A equipe publica a primeira matéria no próximo horário da grade.</p>') + '</div></aside></div>' +
//</fora>
      '<section class="rd-sec"><h2 class="sec-title">Matérias publicadas</h2><div class="pr-card">' + (d.pub.length ? d.pub.slice(0, 30).map(function (p) { return '<div class="pr-it"><div style="min-width:0"><b><a href="' + newsLink(p) + '" target="_blank" rel="noopener">' + esc(p.title) + '</a></b><small>' + prWhen(p.at) + (p.agendada ? ' · entra no ar às ' + new Date(p.agendada * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '') + (p.tema ? ' · ' + esc(p.tema) : '') + ((p.fontes || []).length ? ' · fontes: ' + p.fontes.map(function (f) { return esc(f.nome); }).join(', ') : '') + '</small></div></div>'; }).join('') : '<p class="muted">Nenhuma matéria ainda.</p>') + '</div></section>' +
//<fora>
      (isOwner() ? '<section class="rd-sec"><h2 class="sec-title">Configurações</h2><div class="pr-card"><label class="check" style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><input type="checkbox" id="sb-on"' + (d.cfg.on === false ? '' : ' checked') + '> Publicação automática ligada</label>' +
        '<div class="field"><label for="sb-pd">Matérias por dia</label><select id="sb-pd">' + [1, 2, 3, 4, 5, 6].map(function (n) { return '<option' + ((d.cfg.perDay || 3) === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></div>' +
        '<button class="btn btn-primary" type="button" data-sb-cfg' + (srvOn ? '' : ' disabled') + '>Salvar configurações</button></div></section>' : '') +
      '<section class="rd-sec"><details class="rd-man"><summary>Regras de ouro do Saúde &amp; Bem-estar</summary><ul>' +
        '<li>Nada de plágio: texto 100% próprio. Notícia de outro veículo é só ponto de partida, sempre reescrita e creditada.</li>' +
        '<li>Nada inventado: todo número, data, nome, cargo e estudo é conferido na fonte original, aberta durante a apuração.</li>' +
        '<li>Crédito sempre: pelo menos 3 fontes de instituições diferentes, com pelo menos 1 oficial pública (Ministério da Saúde, Anvisa, Fiocruz, INCA, Secretarias de Saúde de Goiás e de Goiânia, OMS/OPAS). Todas aparecem com nome e link no fim da matéria.</li>' +
        '<li>Ética médica (CFM): sem promessa de cura ou de resultado, sem sensacionalismo, sem antes e depois, sem indicar remédio nem dose. Toda matéria termina com: “' + esc(d.aviso || 'Conteúdo informativo: não substitui a consulta com um profissional de saúde.') + '”</li>' +
        '<li>Diversidade: um tema por vez, em rodízio (prevenção e vacinas, saúde da mulher, do homem, da criança e do idoso, saúde mental, alimentação e atividade física, doenças da estação, SUS em Goiás, alertas da Anvisa), sem repetir diabetes.</li>' +
        '<li>Revisão em 3 etapas antes de publicar: médico consultor, advogada de direito médico e revisor final independente. O portal ainda recusa sozinho matéria com menos de 3 fontes, sem fonte oficial, com dose de remédio ou com expressões proibidas. Depois de publicada, a Administração revisa de novo.</li>' +
        '<li>Saúde mental: sem detalhar métodos de autolesão; sempre com o CVV (188) quando o tema pedir.</li>' +
      '</ul></details></section>';
//</fora>
//=equipe:       '';
  }
  document.addEventListener('click', function (e) {
    var cf = e.target.closest && e.target.closest('[data-sb-cfg]'); if (!cf) return;
    window.TVS_SRV.req('sb_cfg', { on: document.getElementById('sb-on').checked ? '1' : '0', perDay: document.getElementById('sb-pd').value }).then(function (j) { if (j.ok) { toast('Configurações salvas.'); sbLoad(true); } else toast(j.error || 'Não foi possível salvar.'); });
  });
  /* ---------- DM2 em foco ---------- */
  var DMD = { d: null, busy: false, err: '' };
  function dm2Load(force) {
    if (DMD.busy || (DMD.d && !force) || !(window.TVS_SRV && window.TVS_SRV.on())) return;
    DMD.busy = true;
    window.TVS_SRV.req('dm2_get').then(function (j) { DMD.busy = false; if (j.ok) { DMD.d = j; DMD.err = ''; } else DMD.err = j.error || 'Não foi possível carregar.'; if (ST.tab === 'dm2') render(); }).catch(function () { DMD.busy = false; DMD.err = 'Sem conexão com o servidor.'; if (ST.tab === 'dm2') render(); });
  }
  function renderDm2() {
    var srvOn = window.TVS_SRV && window.TVS_SRV.on(); if (srvOn) dm2Load();
    var d = DMD.d || { cfg: { on: true, perDay: 2 }, hoje: 0, pub: [], log: [], aviso: '' };
    var newsLink = function (p) { return 'noticia.php?n=' + encodeURIComponent((p.title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '') + '-' + p.id); };
    var tag = function (t) { return '<span class="pr-tag">' + t + '</span>'; };
    var grp = function (h, a, b) { return '<p class="rd-team-h">' + h + '</p><div class="rd-team">' + AG.slice(DM0 + a, DM0 + b).map(function (x, k) { return agentCard(x, DM0 + a + k); }).join('') + '</div>'; };
    return PR_CSS +
//<fora>
      '<section class="pr-hero dm2-hero"><div class="pr-kick"><span class="pr-24"><i></i>24 horas</span>' + ['Diabetes tipo 2', 'Cirurgia metabólica', 'Complicações', 'Direitos e benefícios', 'Políticas públicas'].map(tag).join('') + '</div>' +
      '<h1>DM2 em foco</h1><p>Departamento jornalístico e de marketing de utilidade pública sobre diabetes, principalmente o tipo 2. 9 agentes de IA: 4 jornalistas apuram e escrevem, 4 especialistas em marketing digital montam o kit de stories de cada matéria, e o chefe do departamento (advogado, jornalista e pós-graduado em marketing digital) revisa tudo antes de publicar. Publicação automática de ' + (d.cfg.perDay || 2) + ' matérias por dia (7h às 22h, intervalo mínimo de 4 horas).</p></section>' +
//</fora>
//=equipe:       '<section class="pr-hero dm2-hero"><h1>DM2 em foco</h1></section>' +
      (!srvOn ? '<span class="rd-flag">Prévia: os dados reais aparecem quando o painel está ligado ao servidor.</span>' : DMD.err ? '<span class="rd-flag">' + esc(DMD.err) + '</span>' : !DMD.d ? '<span class="rd-flag">Carregando o departamento…</span>' : '') +
      '<div class="rd-top"><div class="rd-stat"><b>' + (d.hoje || 0) + '/' + (d.cfg.perDay || 2) + '</b><span>matérias publicadas hoje</span></div><div class="rd-stat"><b>' + d.pub.length + '</b><span>matérias no total</span></div><div class="rd-stat"><b>' + (d.cfg.on === false ? 'Pausada' : 'Ligada') + '</b><span>publicação automática</span></div></div>' +
      tvpSection() + kitSection('dm2') +
//<fora>
      '<div class="rd-grid"><section><h2 class="sec-title" style="margin-top:0;display:flex;align-items:center;gap:10px">Equipe trabalhando agora <span class="pr-24"><i></i>24h</span></h2><div id="dm2-team">' +
        grp('Chefe do departamento · revisa tudo', 8, 9) + grp('Jornalismo · 4 agentes', 0, 4) + grp('Marketing digital · 4 agentes', 4, 8) +
      '</div><p class="muted" style="font-size:12px">As etapas animadas dos cartões são ilustrativas. A atividade ao lado é o registro real do departamento.</p></section><aside class="rd-feed"><h2>Atividade do departamento</h2><div class="rd-list">' + (d.log.length ? d.log.slice(0, 30).map(function (e) { return feedRow({ t: new Date(e.t * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }), i: DM0 + Math.max(0, Math.min(8, e.ag || 0)), m: esc(e.m), c: 'ok' }); }).join('') : '<p class="muted" style="padding:12px">A equipe publica a primeira matéria nas próximas horas.</p>') + '</div></aside></div>' +
//</fora>
      '<section class="rd-sec"><h2 class="sec-title">Matérias publicadas</h2><div class="pr-card">' + (d.pub.length ? d.pub.slice(0, 30).map(function (p) { return '<div class="pr-it"><div style="min-width:0"><b><a href="' + newsLink(p) + '" target="_blank" rel="noopener">' + esc(p.title) + '</a></b><small>' + prWhen(p.at) + (p.tema ? ' · ' + esc(p.tema) : '') + ((p.fontes || []).length ? ' · fontes: ' + p.fontes.map(function (f) { return esc(f.nome); }).join(', ') : '') + '</small></div></div>'; }).join('') : '<p class="muted">Nenhuma matéria ainda.</p>') + '</div></section>' +
//<fora>
      (isOwner() ? '<section class="rd-sec"><h2 class="sec-title">Configurações</h2><div class="pr-card"><label class="check" style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><input type="checkbox" id="dm2-on"' + (d.cfg.on === false ? '' : ' checked') + '> Publicação automática ligada</label>' +
        '<div class="field"><label for="dm2-pd">Matérias por dia</label><select id="dm2-pd">' + [1, 2, 3, 4].map(function (n) { return '<option' + ((d.cfg.perDay || 2) === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></div>' +
        '<button class="btn btn-primary" type="button" data-dm2-cfg' + (srvOn ? '' : ' disabled') + '>Salvar configurações</button></div></section>' : '') +
//</fora>
//<fora>
      '<section class="rd-sec"><details class="rd-man"><summary>Regras de ouro do DM2 em foco</summary><ul>' +
        '<li>Foco em utilidade pública: toda matéria diz o que muda na vida de quem tem diabetes, quem tem direito, onde procurar, como pedir e o que levar, e termina com um parágrafo de serviço.</li>' +
        '<li>Ética e checagem: todo fato, número e data é conferido na fonte original antes de publicar. Nada é inventado.</li>' +
        '<li>Fontes nacionais variadas, sempre com crédito e link: pelo menos 3 instituições diferentes por matéria, com pelo menos 1 fonte oficial pública (Ministério da Saúde, SUS e Farmácia Popular, Anvisa, Conitec, INSS, Planalto e Diário Oficial, Câmara e Senado, Agência Brasil, IBGE, Fiocruz, Secretarias de Saúde de Goiás e de Goiânia). A Sociedade Brasileira de Diabetes e a Sociedade Brasileira de Endocrinologia e Metabologia são consultadas em toda matéria de saúde, mas nunca são as únicas fontes. Os conteúdos do Dr. Paulo Reis (site e canal Paulo Reis TV) complementam.</li>' +
        '<li>Nada copiado: notícia de outro veículo é ponto de partida, sempre reescrita com texto próprio e crédito.</li>' +
        '<li>Saúde com responsabilidade: dicas são educativas, sem promessa de cura ou de resultado, sem sensacionalismo e sem indicar remédio ou dose. Toda matéria termina com: “' + esc(d.aviso || 'Conteúdo informativo: não substitui a consulta médica.') + '”</li>' +
        '<li>Direitos e benefícios: o chefe do departamento (advogado) confere a lei, a data e quem tem direito antes de publicar.</li>' +
        '<li>Kit de stories: fica só aqui no painel, separado da matéria. Gancho forte, sem exagero, e chamada para ler a matéria completa no portal.</li>' +
      '</ul></details></section>';
//</fora>
//=equipe:       '';
  }
  setInterval(function () {
    var team = document.getElementById('dm2-team');
    if (!team || document.getElementById('adm').hidden) return;
    var k = Math.floor(Math.random() * 9), i = DM0 + k, a = AG[i]; if (!a) return;
    RD.step[i] = ((RD.step[i] || 0) + 1) % a[5].length;
    var s = RD.step[i], last = s === a[5].length - 1; RD.on[i] = !last;
    var el = document.getElementById('ag-' + i);
    if (el) { el.classList.toggle('on', RD.on[i]); document.getElementById('ag-st-' + i).textContent = a[5][s] + (last ? '' : '…'); document.getElementById('ag-pr-' + i).style.width = Math.round((s + 1) / a[5].length * 100) + '%'; document.getElementById('ag-pl-' + i).textContent = RD.on[i] ? 'Trabalhando' : 'Aguardando'; }
  }, 1700);

  /* ---------- Pautas do DM2 para o programa Paulo Reis TV: roteiro em PDF + kit de artes horizontais ---------- */
  var TVP = { d: null, busy: false, err: '' }, TVPOPEN = '', TVPIMG = {};
  function tvpLoad(force) {
    if (TVP.busy || (TVP.d && !force) || !(window.TVS_SRV && window.TVS_SRV.on())) return;
    TVP.busy = true;
    window.TVS_SRV.req('dm2_pautas').then(function (j) { TVP.busy = false; if (j.ok) { TVP.d = j; TVP.err = ''; } else TVP.err = j.error || 'Não foi possível carregar as pautas.'; if (ST.tab === 'dm2') render(); }).catch(function () { TVP.busy = false; TVP.err = 'Sem conexão com o servidor.'; });
  }
  function tvpDia(d) { return d ? d.split('-').reverse().slice(0, 2).join('/') : ''; }
  function tvpSection() {
    if (window.TVS_SRV && window.TVS_SRV.on()) tvpLoad();
    var d = TVP.d, L = d ? d.pautas : [], hoje = d ? d.hoje : '';
    var deHoje = L.filter(function (x) { return x.dia === hoje && x.st === 'publicada'; }), amanha = L.filter(function (x) { return x.st === 'fila'; }), antes = L.filter(function (x) { return x.dia < hoje && x.st === 'publicada'; }).slice(0, 6);
    var card = function (x) {
      var open = TVPOPEN === x.id, im = TVPIMG[x.id];
      return '<article class="tvp-c"><b>' + esc(x.titulo) + '</b><small>' + (x.st === 'publicada' ? 'Matéria publicada · ' + tvpDia(x.dia) : 'Na fila para ' + tvpDia(x.dia)) + ' · ' + esc(x.tema || '') + ' · roteiro de ' + ((x.roteiro || {}).duracao || 8) + ' min · ' + (x.fontes || []).length + ' fonte(s)</small>' +
        '<div class="kit-acts"><button class="btn btn-primary" type="button" data-tvp-pdf="' + esc(x.id) + '">Baixar roteiro (PDF)</button><button class="btn btn-ghost" type="button" data-tvp-open="' + esc(x.id) + '">' + (open ? 'Fechar kit da TV' : 'Kit da TV (horizontal)') + '</button>' + (x.url ? '<a class="btn btn-ghost" href="' + esc(x.url) + '" target="_blank" rel="noopener">Ver a matéria</a>' : '') + '</div>' +
        (open ? (im ? '<div class="kit-acts"><button class="btn btn-primary" type="button" data-tvp-share="' + esc(x.id) + '">⬇️ Baixar</button></div><div class="tvp-imgs">' + im.urls.map(function (u, i) { return '<figure><img src="' + u + '" alt="Tela ' + (i + 1) + '"><figcaption>Tela ' + (i + 1) + '<a href="' + u + '" download="' + esc(im.base) + '-tv-' + (i + 1) + '.png">Baixar</a></figcaption></figure>'; }).join('') + '</div>' : '<p class="muted" style="margin-top:10px">Montando as telas…</p>') : '') + '</article>';
    };
    return '<section class="kit-sec"><h2 class="sec-title" style="margin-top:0">Pautas para a Paulo Reis TV</h2><p class="muted">Todo dia, 4 pautas com roteiro pronto (8 minutos ou mais) para o seu programa: as 2 matérias de hoje e as 2 que estão na fila para amanhã. Cada roteiro traz as fontes para o senhor dar os créditos e espaços para os seus comentários. O kit da TV tem as artes na horizontal para passar enquanto o senhor comenta.</p>' +
      (TVP.err ? '<span class="rd-flag">' + esc(TVP.err) + '</span>' : '') + (!d && !TVP.err ? '<p class="muted">Carregando as pautas…</p>' : '') +
      (d ? '<p class="tvp-g">HOJE · ' + tvpDia(hoje) + ' (' + deHoje.length + '/2)</p>' + (deHoje.length ? deHoje.map(card).join('') : '<p class="muted">As pautas de hoje aparecem aqui assim que as matérias forem publicadas.</p>') +
        '<p class="tvp-g" style="margin-top:16px">AMANHÃ · NA FILA (' + amanha.length + '/2)</p>' + (amanha.length ? amanha.map(card).join('') : '<p class="muted">A equipe deixa as 2 pautas de amanhã prontas durante a tarde.</p>') +
        (antes.length ? '<details style="margin-top:12px"><summary class="tvp-g">Dias anteriores</summary>' + antes.map(card).join('') + '</details>' : '') : '') + '</section>';
  }
  function tvpFind(id) { var L = (TVP.d && TVP.d.pautas) || []; for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
  function tvpSlug(t) { return (t || 'pauta').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'pauta'; }
  /* PDF simples (A4, Helvetica, acentos do português), sem biblioteca externa */
  function tvpPDF(x) {
    var W = 595, H = 842, M = 54, cv = document.createElement('canvas').getContext('2d'), pages = [], cur = [], y = 0, links = [], curLinks = [];
    var WIN = { 0x20AC: 128, 0x201A: 130, 0x201E: 132, 0x2026: 133, 0x2022: 149, 0x2018: 145, 0x2019: 146, 0x201C: 147, 0x201D: 148, 0x2013: 150, 0x2014: 151, 0x2122: 153 };
    var enc = function (t) { var o = ''; for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i), b = c < 256 ? c : WIN[c]; if (b == null) continue; var ch = String.fromCharCode(b); o += ch === '(' || ch === ')' || ch === '\\' ? '\\' + ch : ch; } return o; };
    var meas = function (t, sz, bold) { cv.font = (bold ? 'bold ' : '') + sz + 'px Helvetica, Arial, sans-serif'; return cv.measureText(t).width; };
    var wrap = function (t, sz, bold, w) { var out = []; String(t || '').split(/\n/).forEach(function (par) { var ws = par.split(/\s+/), l = ''; ws.forEach(function (wd) { while (meas(wd, sz, bold) > w && wd.length > 8) { var k = wd.length; while (k > 1 && meas(wd.slice(0, k), sz, bold) > w) k--; if (l) { out.push(l); l = ''; } out.push(wd.slice(0, k)); wd = wd.slice(k); } var tt = l ? l + ' ' + wd : wd; if (meas(tt, sz, bold) > w && l) { out.push(l); l = wd; } else l = tt; }); out.push(l); }); return out; };
    var newPage = function () { if (cur.length) { pages.push(cur); links.push(curLinks); } cur = []; curLinks = []; y = H - M; };
    var color = function (r, g, b) { cur.push(r + ' ' + g + ' ' + b + ' rg'); };
    var line = function (t, sz, bold, opt) { opt = opt || {}; if (y - sz < M + 20) newPage(); y -= sz * 1.35; color.apply(null, opt.c || [0.1, 0.1, 0.12]); cur.push('BT /' + (bold ? 'F2' : 'F1') + ' ' + sz + ' Tf ' + (M + (opt.x || 0)) + ' ' + y.toFixed(1) + ' Td (' + enc(t) + ') Tj ET'); if (opt.url) curLinks.push([M + (opt.x || 0), y - 2, M + (opt.x || 0) + meas(t, sz, bold), y + sz, opt.url]); };
    var para = function (t, sz, bold, opt) { opt = opt || {}; wrap(t, sz, bold, W - 2 * M - (opt.x || 0)).forEach(function (l) { line(l, sz, bold, opt); }); };
    var gap = function (h) { y -= h; };
    var bar = function (h, rgb) { if (y - h < M + 20) newPage(); cur.push(rgb.join(' ') + ' rg ' + M + ' ' + (y - h).toFixed(1) + ' ' + (W - 2 * M) + ' ' + h + ' re f'); y -= h; };
    var R = x.roteiro || {}, OR = [1, 0.48, 0], BL = [0.18, 0.55, 1], GR = [0.42, 0.43, 0.47];
    newPage();
    line('PAULO REIS TV  ·  ROTEIRO DE PAUTA', 10, true, { c: OR }); line('DM2 em foco · portal Televisão Studio · ' + tvpDia(x.dia) + ' · ' + (x.tema || '') + ' · duração sugerida: ' + (R.duracao || 8) + ' minutos ou mais', 9, false, { c: GR });
    gap(8); para(x.titulo, 20, true); if (x.linha) { gap(2); para(x.linha, 11, false, { c: GR }); }
    gap(10); bar(2, OR); gap(10);
    var sec = function (t) { gap(10); line(t, 12, true, { c: BL }); gap(2); };
    sec('1. ABERTURA (cerca de 30 segundos)'); para(R.abertura, 11);
    sec('2. CONTEXTO (cerca de 1 minuto e meio)'); para(R.contexto, 11);
    (R.pontos || []).forEach(function (p, i) {
      sec((i + 3) + '. ' + (p.titulo || 'Ponto ' + (i + 1)).toUpperCase()); para(p.texto, 11);
      gap(4); line('SEU COMENTÁRIO', 9, true, { c: OR }); if (p.comentario) para('Sugestão: ' + p.comentario, 10, false, { c: GR, x: 0 });
      for (var k = 0; k < 3; k++) { gap(14); if (y < M + 30) newPage(); cur.push('0.8 0.8 0.82 RG 0.5 w ' + M + ' ' + y.toFixed(1) + ' m ' + (W - M) + ' ' + y.toFixed(1) + ' l S'); }
    });
    var n = (R.pontos || []).length + 3;
    if ((R.perguntas || []).length) { sec(n + '. PERGUNTAS DO PÚBLICO (para responder no ar)'); R.perguntas.forEach(function (q) { gap(4); para('P: ' + q.pergunta, 11, true); if (q.resposta) para('Base para a resposta: ' + q.resposta, 10.5, false, { c: GR }); }); n++; }
    sec(n + '. FECHAMENTO'); para(R.fechamento, 11);
    gap(6); para('Leia a matéria completa no portal Televisão Studio: ' + (x.url || 'portaltelevisaostudio.com.br'), 10.5, true, { c: OR, url: x.url || 'https://portaltelevisaostudio.com.br/' });
    gap(10); bar(1, [0.85, 0.85, 0.87]);
    sec('FONTES E CRÉDITOS (cite no ar)'); (x.fontes || []).forEach(function (f) { gap(2); para('• ' + f.nome, 11, true); para(f.url, 9.5, false, { c: BL, x: 10, url: f.url }); });
    gap(14); para('Conteúdo informativo, com apoio de inteligência artificial, apurado e revisado pela equipe do DM2 em foco do portal Televisão Studio. Não substitui a consulta médica. Confira as fontes antes de gravar.', 8.5, false, { c: GR });
    pages.push(cur); links.push(curLinks);
    // monta o arquivo
    var objs = [], add = function (s) { objs.push(s); return objs.length; };
    var cat = add(''), pgs = add(''), f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'), f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'), kids = [];
    pages.forEach(function (ops, i) {
      var total = pages.length; ops = ops.concat(['0.55 0.56 0.6 rg BT /F1 8 Tf ' + M + ' 28 Td (' + enc('Paulo Reis TV · roteiro DM2 em foco · página ' + (i + 1) + ' de ' + total) + ') Tj ET']);
      var st = ops.join('\n'), cs = add('<< /Length ' + st.length + ' >>\nstream\n' + st + '\nendstream');
      var an = links[i].map(function (l) { return add('<< /Type /Annot /Subtype /Link /Rect [' + l.slice(0, 4).map(function (v) { return v.toFixed(1); }).join(' ') + '] /Border [0 0 0] /A << /S /URI /URI (' + enc(l[4]) + ') >> >>'); });
      kids.push(add('<< /Type /Page /Parent ' + pgs + ' 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 ' + f1 + ' 0 R /F2 ' + f2 + ' 0 R >> >> /Contents ' + cs + ' 0 R' + (an.length ? ' /Annots [' + an.map(function (a) { return a + ' 0 R'; }).join(' ') + ']' : '') + ' >>'));
    });
    objs[cat - 1] = '<< /Type /Catalog /Pages ' + pgs + ' 0 R >>'; objs[pgs - 1] = '<< /Type /Pages /Kids [' + kids.map(function (k) { return k + ' 0 R'; }).join(' ') + '] /Count ' + kids.length + ' >>';
    var out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', offs = [];
    objs.forEach(function (o, i) { offs.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    var xref = out.length; out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + offs.map(function (o) { return ('0000000000' + o).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root ' + cat + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF';
    var bytes = new Uint8Array(out.length); for (var i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    return new Blob([bytes], { type: 'application/pdf' });
  }
  /* artes horizontais 1920x1080 para a TV, no estilo dos stories */
  function tvpArtes(x) {
    var W = 1920, H = 1080, K = x.tvkit || {}, telas = [{ k: 'capa' }].concat((K.telas || []).map(function (t) { return { k: 'meio', t: t }; })).concat([{ k: 'fontes' }, { k: 'fim' }]);
    var fonts = document.fonts && document.fonts.load ? Promise.all(['800 80px Manrope', '400 50px Manrope', '700 50px Manrope', '40px Michroma'].map(function (f) { return document.fonts.load(f).catch(function () {}); })) : Promise.resolve();
    return fonts.then(function () {
      return telas.map(function (T, idx) {
        var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var c = cv.getContext('2d');
        c.fillStyle = '#050507'; c.fillRect(0, 0, W, H);
        var g = c.createRadialGradient(W, 0, 0, W, 0, 1100); g.addColorStop(0, 'rgba(255,122,0,.36)'); g.addColorStop(1, 'rgba(255,122,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        var g2 = c.createRadialGradient(0, H, 0, 0, H, 1000); g2.addColorStop(0, 'rgba(47,140,255,.30)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g2; c.fillRect(0, 0, W, H);
        // marca do programa
        c.textBaseline = 'alphabetic'; c.font = '44px Michroma, sans-serif'; var gm = c.createLinearGradient(110, 0, 600, 0); gm.addColorStop(0, '#ffffff'); gm.addColorStop(1, '#c9cbd1'); c.fillStyle = gm; c.fillText('PAULO REIS', 110, 150); var wpr = c.measureText('PAULO REIS ').width; var go = c.createLinearGradient(110 + wpr, 0, 110 + wpr + 120, 0); go.addColorStop(0, '#ffb300'); go.addColorStop(1, '#ff3d00'); c.fillStyle = go; c.fillText('TV', 110 + wpr, 150);
        c.font = '800 32px Manrope, sans-serif'; var lbl = 'DM2 em foco', pw = c.measureText(lbl).width + 56; c.fillStyle = '#2f8cff'; kitRR(c, W - 110 - pw, 104, pw, 62, 31); c.fill(); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(lbl, W - 110 - pw + 28, 136); c.textBaseline = 'alphabetic';
        var MW = W - 220;
        if (T.k === 'capa') {
          var f1 = kitFit(c, K.titulo || x.titulo, MW, 3, 104, 70, 800), y = 430 - (f1.lines.length - 1) * f1.sz * .5;
          c.fillStyle = '#fff'; f1.lines.forEach(function (l) { c.fillText(l, 110, y); y += f1.sz * 1.1; });
          var gb = c.createLinearGradient(110, 0, 400, 0); gb.addColorStop(0, '#ffb300'); gb.addColorStop(1, '#ff3d00'); c.fillStyle = gb; c.fillRect(110, y - f1.sz * .4, 220, 12);
          if (K.subtitulo) { var f2 = kitFit(c, K.subtitulo, MW, 2, 52, 40, 400); y += 60; c.fillStyle = '#c9cbd1'; f2.lines.forEach(function (l) { c.fillText(l, 110, y); y += f2.sz * 1.3; }); }
        } else if (T.k === 'meio') {
          c.fillStyle = '#ff7a00'; c.beginPath(); c.arc(170, 330, 60, 0, 7); c.fill(); c.fillStyle = '#160700'; c.font = '800 64px Manrope, sans-serif'; c.textAlign = 'center'; c.fillText(String(idx), 170, 353); c.textAlign = 'left';
          var y2 = 330 + 22; if (T.t.titulo) { var f3 = kitFit(c, T.t.titulo, MW - 160, 2, 84, 56, 800); c.fillStyle = '#ffb300'; var yy = 330 - (f3.lines.length - 1) * f3.sz * .55 + f3.sz * .35; f3.lines.forEach(function (l) { c.fillText(l, 270, yy); yy += f3.sz * 1.1; }); y2 = Math.max(y2, yy); }
          var f4 = kitFit(c, T.t.texto, MW, 5, 62, 44, 400); y2 += 60; c.fillStyle = '#fff'; f4.lines.forEach(function (l) { c.fillText(l, 110, y2 + f4.sz * .8); y2 += f4.sz * 1.3; });
        } else if (T.k === 'fontes') {
          c.font = '800 76px Manrope, sans-serif'; c.fillStyle = '#fff'; c.fillText('Fontes', 110, 330);
          var y3 = 420; (x.fontes || []).slice(0, 5).forEach(function (f) { var host = ''; try { host = new URL(f.url).hostname.replace(/^www\./, ''); } catch (e) {} c.font = '700 48px Manrope, sans-serif'; c.fillStyle = '#ffb300'; c.fillText('•', 110, y3); c.fillStyle = '#fff'; var ln = kitWrap(c, f.nome, MW - 60)[0] || ''; c.fillText(ln, 160, y3); c.font = '400 34px Manrope, sans-serif'; c.fillStyle = '#9fa1a8'; c.fillText(host, 160, y3 + 46); y3 += 116; });
        } else {
          c.font = '800 88px Manrope, sans-serif'; c.fillStyle = '#fff'; c.fillText('Leia a matéria completa', 110, 420); c.fillStyle = '#ffb300'; c.fillText('no portal Televisão Studio', 110, 530);
          c.font = '800 64px Manrope, sans-serif'; c.fillStyle = '#ff9a2e'; c.fillText('portaltelevisaostudio.com.br', 110, 680);
        }
        c.font = '400 30px Manrope, sans-serif'; c.fillStyle = 'rgba(255,255,255,.6)'; c.fillText('Fonte: portal Televisão Studio · DM2 em foco', 110, H - 70);
        c.textAlign = 'right'; c.fillText('Conteúdo informativo. Não substitui a consulta médica.', W - 110, H - 70); c.textAlign = 'left';
        return cv.toDataURL('image/png');
      });
    });
  }
  function tvpPrep(id) {
    var x = tvpFind(id); if (!x || TVPIMG[id]) return; var base = tvpSlug(x.titulo);
    tvpArtes(x).then(function (urls) { return Promise.all(urls.map(function (u, i) { return fetch(u).then(function (r) { return r.blob(); }).then(function (b) { return new File([b], base + '-tv-' + (i + 1) + '.png', { type: 'image/png' }); }); })).then(function (files) { TVPIMG[id] = { urls: urls, files: files, base: base }; if (TVPOPEN === id) render(); }); }).catch(function () { toast('Não foi possível montar as artes agora.', true); });
  }
  document.addEventListener('click', function (e) {
    var pd = e.target.closest && e.target.closest('[data-tvp-pdf]');
    if (pd) {
      var x = tvpFind(pd.getAttribute('data-tvp-pdf')); if (!x) return; atvDl('roteiro em PDF da Paulo Reis TV — ' + x.titulo);
      var name = 'roteiro-' + tvpSlug(x.titulo) + '.pdf', file;
      try { file = new File([tvpPDF(x)], name, { type: 'application/pdf' }); } catch (er) { toast('Não foi possível montar o PDF.', true); return; }
      if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: x.titulo }).catch(function () {});
      else { var u = URL.createObjectURL(file), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 30000); }
      return;
    }
    var op = e.target.closest && e.target.closest('[data-tvp-open]');
    if (op) { var id = op.getAttribute('data-tvp-open'); TVPOPEN = TVPOPEN === id ? '' : id; if (TVPOPEN) tvpPrep(id); render(); return; }
    var sh = e.target.closest && e.target.closest('[data-tvp-share]');
    if (sh) { var im = TVPIMG[sh.getAttribute('data-tvp-share')]; if (!im) return; var tx0 = tvpFind(sh.getAttribute('data-tvp-share')); atvDl('kit da TV (artes horizontais) — ' + (tx0 ? tx0.titulo : '')); kitSalvar(im.files, im.urls, im.urls.map(function (u, i) { return im.base + '-tv-' + (i + 1) + '.png'; })); }
  });
  /* ---------- Kits de stories (DM2 em foco e Dr. Paulo Reis): telas 1080x1920 geradas no próprio celular ---------- */
  var KITS = { pr: { d: null, busy: false, err: '' }, dm2: { d: null, busy: false, err: '' }, sb: { d: null, busy: false, err: '' }, fm: { d: null, busy: false, err: '' }, rd: { d: null, busy: false, err: '' }, bm: { d: null, busy: false, err: '' }, sj: { d: null, busy: false, err: '' }, cul: { d: null, busy: false, err: '' } }, KITCFG = { dm2: ['#2f8cff', 'DM2 em foco', 'rgba(47,140,255,.30)', 'dm2'], sb: ['#19c37d', 'Saúde & Bem-estar', 'rgba(25,195,125,.28)', 'saude'], fm: ['#ff2d87', 'Famosos & TV', 'rgba(255,45,135,.30)', 'famosos'], rd: ['#ff7a00', 'Redação', 'rgba(255,122,0,.30)', 'redacao'], bm: ['#d4a73a', 'Brasília e Mundo', 'rgba(212,167,58,.30)', 'brasilia'], sj: ['#b8863b', 'Sertanejo', 'rgba(184,134,59,.30)', 'sertanejo'], cul: ['#14b8a6', 'Agenda Cultural', 'rgba(20,184,166,.30)', 'cultura'], pr: ['#8b6bff', 'Dr. Paulo Reis', 'rgba(139,107,255,.28)', 'drpaulo'], sm: ['#ff7a00', 'STUDIO NA MÍDIA', 'rgba(255,122,0,.30)', 'studiomidia'] }, KITOPEN = '', KITIMG = {};
  function kitLoad(dep, force) {
    var K = KITS[dep]; if (K.busy || (K.d && !force) || !(window.TVS_SRV && window.TVS_SRV.on())) return;
    K.busy = true;
    window.TVS_SRV.req('kit_list', { dep: dep }).then(function (j) { K.busy = false; if (j.ok) { K.d = j.kits || []; K.err = ''; } else K.err = j.error || 'Não foi possível carregar os kits.'; if (ST.tab === (KITCFG[dep] || KITCFG.pr)[3] || ST.tab === 'postagens') render(); }).catch(function () { K.busy = false; K.err = 'Sem conexão com o servidor.'; });
  }
  function kitKey(x) { return x.dep + ':' + x.ext; }
  /* ---------- STUDIO NA MÍDIA: banco de fotos e vídeos + conteúdo comercial diário (Reels, Post e Stories) ---------- */
  var SMD = { d: null, busy: false, err: '', sel: '', aba: {}, up: '' }, SMIMG = {};
  var SM_WA = 'https://wa.me/5562994678645', SM_LP = 'https://portaltelevisaostudio.com.br/studio/';
  function smLoad(force) {
    if (!(window.TVS_SRV && window.TVS_SRV.on()) || SMD.busy || (SMD.d && !force)) return; SMD.busy = true;
    window.TVS_SRV.req('sm_state', {}).then(function (j) { SMD.busy = false; if (j.ok) { SMD.d = j; SMD.err = ''; } else SMD.err = j.error || 'Não foi possível carregar.'; if (ST.tab === 'studiomidia' || ST.tab === 'postagens') render(); }).catch(function () { SMD.busy = false; SMD.err = 'Sem conexão com o servidor.'; });
  }
  function smFoto(id) { var L = (SMD.d && SMD.d.fotos) || []; for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i].file; return ''; }
  function smLink(c) { return c.link === 'lp' ? SM_LP : SM_WA + '?text=' + encodeURIComponent('Olá! Vi o story da Televisão Studio e quero saber mais sobre ' + (c.produto || 'os serviços do estúdio') + '.'); }
  function smTV(c, x, y, w, h, r, b, img) { // moldura de TV da marca: laranja e prata, com antenas
    var cx = x + w / 2; c.strokeStyle = '#c9cbd1'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx - 100, y - b); c.lineTo(cx - 190, y - b - 90); c.moveTo(cx + 100, y - b); c.lineTo(cx + 190, y - b - 90); c.stroke(); c.lineCap = 'butt';
    c.fillStyle = '#e8e9ee'; [cx - 190, cx + 190].forEach(function (ax) { c.beginPath(); c.arc(ax, y - b - 90, 20, 0, 7); c.fill(); });
    c.fillStyle = '#d2d4da'; c.beginPath(); c.ellipse(cx, y - b, 58, 32, 0, Math.PI, 0); c.fill();
    var gr = c.createLinearGradient(x - b, 0, x + w + b, 0); gr.addColorStop(0, '#ffb300'); gr.addColorStop(.48, '#ff3d00'); gr.addColorStop(.52, '#c9cbd1'); gr.addColorStop(1, '#f4f4f6');
    c.fillStyle = gr; kitRR(c, x - b, y - b, w + 2 * b, h + 2 * b, r + b); c.fill();
    c.save(); kitRR(c, x, y, w, h, r); c.clip(); c.fillStyle = '#000'; c.fillRect(x, y, w, h);
    if (img) { var sc = Math.max(w / img.width, h / img.height), iw = img.width * sc, ih = img.height * sc; c.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); }
    c.restore();
  }
  function smFundo(c, W, H) {
    c.fillStyle = '#050507'; c.fillRect(0, 0, W, H);
    var g = c.createRadialGradient(W, 0, 0, W, 0, 1000); g.addColorStop(0, 'rgba(255,122,0,.42)'); g.addColorStop(1, 'rgba(255,122,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    var g2 = c.createRadialGradient(0, H, 0, 0, H, 900); g2.addColorStop(0, 'rgba(201,203,209,.16)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g2; c.fillRect(0, 0, W, H);
  }
  function smMarca(c, logo, x, y, s) { if (logo) c.drawImage(logo, x, y, s, s); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.font = Math.round(s * .27) + 'px Michroma, sans-serif'; c.fillText('Televisão', x + s + 16, y + s * .33); c.font = Math.round(s * .37) + 'px Michroma, sans-serif'; c.fillText('Studio', x + s + 16, y + s * .73); c.textBaseline = 'alphabetic'; }
  function smSelo(c, W, y) { c.font = '800 30px Manrope, sans-serif'; var t = 'STUDIO NA MÍDIA', tw = c.measureText(t).width; c.fillStyle = '#ff7a00'; kitRR(c, W - 72 - tw - 56, y, tw + 56, 58, 29); c.fill(); c.fillStyle = '#000'; c.fillText(t, W - 72 - tw - 28, y + 40); }
  function smMake(cn) {
    var fonts = document.fonts && document.fonts.load ? Promise.all(['800 80px Manrope', '400 50px Manrope', '32px Michroma'].map(function (f) { return document.fonts.load(f).catch(function () {}); })) : Promise.resolve();
    var fotos = cn.fotos.map(smFoto), pf = smFoto(cn.post.foto) || fotos[0];
    return Promise.all([fonts, kitImgLoad((window.TVS_IMG && window.TVS_IMG.symbol) || ''), kitImgLoad(pf)].concat(fotos.map(kitImgLoad))).then(function (r) {
      var logo = r[1], fpost = r[2], F = r.slice(3).filter(Boolean), out = { post: '', stories: [] };
      // POST do feed 1080x1350
      var W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; var c = cv.getContext('2d');
      smFundo(c, W, H); smMarca(c, logo, 72, 56, 90); smSelo(c, W, 72);
      smTV(c, 130, 300, 820, 560, 56, 30, fpost || F[0]);
      var f1 = kitFit(c, cn.post.titulo, W - 144, 3, 70, 48, 800), y = 960 + f1.sz * .2; c.fillStyle = '#fff'; f1.lines.forEach(function (l) { c.fillText(l, 72, y + f1.sz * .8); y += f1.sz * 1.1; });
      if (cn.post.texto && y < 1220) { var f2 = kitFit(c, cn.post.texto, W - 144, 2, 38, 30, 400); y += 14; c.fillStyle = '#c9cbd1'; f2.lines.forEach(function (l) { if (y < 1250) c.fillText(l, 72, y + f2.sz); y += f2.sz * 1.3; }); }
      c.font = '800 34px Manrope, sans-serif'; c.fillStyle = '#ff9a2e'; c.fillText('portaltelevisaostudio.com.br/studio', 72, 1300);
      out.post = cv.toDataURL('image/png');
      // STORIES 1080x1920: capa, telas e final com "Toque no link"
      var T = cn.stories.telas, total = T.length + 2;
      var tela = function (idx, fn) {
        var cv2 = document.createElement('canvas'); cv2.width = 1080; cv2.height = 1920; var d = cv2.getContext('2d'); smFundo(d, 1080, 1920);
        var bw = (1080 - 144 - (total - 1) * 10) / total; for (var i = 0; i < total; i++) { d.fillStyle = i <= idx ? '#fff' : 'rgba(255,255,255,.28)'; kitRR(d, 72 + i * (bw + 10), 44, bw, 8, 4); d.fill(); }
        smMarca(d, logo, 72, 250, 96); smSelo(d, 1080, 268); fn(d); return cv2.toDataURL('image/png');
      };
      out.stories.push(tela(0, function (d) {
        smTV(d, 130, 520, 820, 700, 60, 32, F[0]);
        var fa = kitFit(d, cn.stories.gancho, 1080 - 144, 3, 88, 56, 800), yy = 1320 + fa.sz * .8; d.fillStyle = '#fff'; fa.lines.forEach(function (l) { d.fillText(l, 72, yy); yy += fa.sz * 1.1; });
        d.fillStyle = '#ff7a00'; d.fillRect(72, yy - fa.sz * .4, 180, 12);
        d.font = '700 40px Manrope, sans-serif'; d.fillStyle = '#ff9a2e'; d.fillText('Toque para continuar  ›', 72, 1790);
      }));
      T.forEach(function (t, i) {
        out.stories.push(tela(i + 1, function (d) {
          var im = (t.foto && F[cn.fotos.indexOf(t.foto)]) || F[(i + 1) % Math.max(1, F.length)] || F[0];
          smTV(d, 170, 520, 740, 560, 56, 30, im);
          var yy = 1200;
          if (t.titulo) { var fb = kitFit(d, t.titulo, 1080 - 144, 2, 76, 52, 800); d.fillStyle = '#ffb300'; fb.lines.forEach(function (l) { d.fillText(l, 72, yy + fb.sz); yy += fb.sz * 1.12; }); yy += 30; }
          var fc = kitFit(d, t.texto, 1080 - 144, 5, 52, 40, 400); d.fillStyle = '#fff'; fc.lines.forEach(function (l) { d.fillText(l, 72, yy + fc.sz); yy += fc.sz * 1.32; });
          d.font = '700 40px Manrope, sans-serif'; d.fillStyle = '#ff9a2e'; d.fillText('Toque para continuar  ›', 72, 1790);
        }));
      });
      out.stories.push(tela(total - 1, function (d) {
        var fd = kitFit(d, cn.stories.cta, 1080 - 144, 3, 92, 60, 800), yy = 480; d.fillStyle = '#fff'; fd.lines.forEach(function (l) { d.fillText(l, 72, yy + fd.sz); yy += fd.sz * 1.1; });
        // "Toque no link" + seta sobem para no máximo y=1390, deixando livre a faixa logo abaixo da seta (≈1540–1720) para o adesivo do link
        var th = Math.max(240, Math.min(340, 1390 - 100 - 70 - (yy + 170))), tw = Math.round(th * 1.55);
        smTV(d, Math.round((1080 - tw) / 2), yy + 170, tw, th, 44, 24, F[F.length - 1] || F[0]); yy += 170 + th + 70;
        d.font = '800 40px Manrope, sans-serif'; d.fillStyle = '#ff9a2e'; d.fillText(cn.link === 'lp' ? 'portaltelevisaostudio.com.br/studio' : 'Fale com o comercial no WhatsApp', 72, yy);
        d.font = '800 64px Manrope, sans-serif'; d.fillStyle = '#fff'; d.textAlign = 'center'; var ty = Math.min(1390, yy + 100); d.fillText('Toque no link', 540, ty); d.font = '800 96px Manrope, sans-serif'; d.fillStyle = '#ff7a00'; d.fillText('↓', 540, ty + 110); d.textAlign = 'left';
      }));
      return out;
    });
  }
  function smPrep(cn) {
    if (SMIMG[cn.id]) return; SMIMG[cn.id] = { busy: true };
    var base = 'studio-na-midia-' + cn.dia;
    smMake(cn).then(function (o) {
      var toF = function (u, n) { return fetch(u).then(function (r) { return r.blob(); }).then(function (b) { return new File([b], n, { type: 'image/png' }); }); };
      return Promise.all([toF(o.post, base + '-post.png')].concat(o.stories.map(function (u, i) { return toF(u, base + '-story-' + (i + 1) + '.png'); }))).then(function (fs) { SMIMG[cn.id] = { post: o.post, stories: o.stories, fpost: fs[0], fst: fs.slice(1) }; render(); });
    }).catch(function () { SMIMG[cn.id] = { err: true }; render(); });
  }
  function smShare(files, urls, nomes) { kitSalvar(files, urls, nomes); }
  /* BAIXAR (kits do Cronograma, dos departamentos, TV e STUDIO NA MÍDIA): o botão abre um menu com
     "Salvar em Fotos" (abre o compartilhar do aparelho → "Salvar imagens") e "Fazer download" (arquivos),
     e também tela por tela. Cada opção é um toque novo do usuário, que é o que o iPhone exige para liberar o salvar. */
  function kitIOS() { return /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function kitMob() { return kitIOS() || /Android/i.test(navigator.userAgent); }
  function kitPodeFotos(fs) { try { return !!(fs && fs.length && navigator.share && navigator.canShare && navigator.canShare({ files: fs })); } catch (er) { return false; } }
  function kitBaixar(urls, nomes) { urls.forEach(function (u, i) { setTimeout(function () { var a = document.createElement('a'); a.href = u; a.download = nomes[i] || 'arquivo'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 1500); }, i * 500); }); }
  function kitErro(onde, er) { var m = (er && (er.name || '') + (er.message ? ': ' + er.message : '')) || 'sem detalhe'; atvDl('ERRO ao salvar (' + onde + '): ' + m.slice(0, 90) + ' | ' + navigator.userAgent.replace(/.*?\(([^)]*)\).*/, '$1').slice(0, 60)); return m; }
  function kitSalvar(files, urls, nomes) {
    var M = { files: (files || []).slice(), urls: urls.slice(), nomes: nomes.slice(), blobs: [] };
    M.dl = urls.map(function (u, i) { if (M.files[i]) { var b = URL.createObjectURL(M.files[i]); M.blobs.push(b); return b; } return u; });
    var vid = function (i) { return /\.(mp4|mov|m4v|webm)(\?|#|$)/i.test(M.nomes[i] || M.urls[i]); };
    var tipo = vid(0) ? (urls.length > 1 ? 'vídeos' : 'vídeo') : (urls.length > 1 ? 'telas' : 'imagem');
    var o = document.getElementById('kitMenu'); if (o) o.remove();
    o = document.createElement('div'); o.id = 'kitMenu'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Baixar');
    o.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.62);display:flex;align-items:flex-end;justify-content:center;-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)';
    var bt = 'display:flex;align-items:center;justify-content:center;gap:10px;width:100%;border:0;border-radius:14px;font:800 16px Manrope,system-ui,sans-serif;padding:15px 16px;cursor:pointer;';
    o.innerHTML = '<div style="width:100%;max-width:520px;max-height:88vh;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#141519;border:1px solid rgba(255,255,255,.08);border-radius:22px 22px 0 0;padding:10px 18px calc(18px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.5)">' +
      '<div style="width:42px;height:5px;border-radius:9px;background:rgba(255,255,255,.18);margin:0 auto 14px"></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px"><b style="color:#fff;font:800 18px Manrope,system-ui,sans-serif">Baixar ' + (urls.length > 1 ? urls.length + ' ' + tipo : tipo) + '</b><button type="button" data-km="x" aria-label="Fechar" style="border:0;background:rgba(255,255,255,.08);color:#fff;border-radius:999px;width:36px;height:36px;font:700 18px system-ui;cursor:pointer">×</button></div>' +
      '<button type="button" data-km="fotos" style="' + bt + 'background:linear-gradient(135deg,#ff7a00,#ffb300);color:#111;margin-bottom:10px">' + (vid(0) ? '🎬 Salvar na galeria' : '📷 Salvar em Fotos') + '</button>' +
      '<button type="button" data-km="dl" style="' + bt + 'background:rgba(255,255,255,.08);color:#fff">⬇️ Fazer download</button>' +
      '<p data-km-msg style="color:#c9cbd1;font:500 13px/1.45 Manrope,system-ui,sans-serif;margin:12px 2px 0;min-height:1em">' + (kitIOS() ? 'No iPhone, “Salvar em Fotos” abre a janela do aparelho: toque em “Salvar ' + (urls.length > 1 ? tipo === 'telas' ? 'imagens' : 'vídeos' : tipo === 'imagem' ? 'imagem' : 'vídeo') + '”.' : '') + '</p>' +
      (urls.length > 1 ? '<div style="color:#8a8d96;font:700 12px Manrope,system-ui,sans-serif;text-transform:uppercase;letter-spacing:.08em;margin:16px 2px 10px">Ou uma por vez</div><div style="display:grid;grid-template-columns:repeat(' + Math.min(urls.length, 3) + ',1fr);gap:10px">' +
        urls.map(function (u, i) { return '<div style="background:#0c0d10;border:1px solid rgba(255,255,255,.07);border-radius:12px;overflow:hidden">' + (vid(i) ? '<video src="' + esc(u) + '#t=0.5" muted playsinline preload="metadata" style="width:100%;aspect-ratio:9/16;object-fit:cover;display:block;background:#000"></video>' : '<img src="' + esc(u) + '" alt="' + esc(tipo) + ' ' + (i + 1) + '" style="width:100%;aspect-ratio:9/16;object-fit:cover;display:block">') +
          '<div style="display:flex;gap:6px;padding:6px"><button type="button" data-km-f="' + i + '" title="Salvar em Fotos" style="flex:1;border:0;border-radius:9px;background:#ff7a00;color:#111;font:800 12px Manrope,system-ui,sans-serif;padding:8px 0;cursor:pointer">Fotos</button><button type="button" data-km-d="' + i + '" title="Download" style="flex:1;border:0;border-radius:9px;background:rgba(255,255,255,.1);color:#fff;font:800 12px Manrope,system-ui,sans-serif;padding:8px 0;cursor:pointer">Baixar</button></div></div>'; }).join('') + '</div>' : '') +
      '</div>';
    var msg = function (t) { var p = o.querySelector('[data-km-msg]'); if (p) p.textContent = t; };
    var fecha = function () { o.remove(); setTimeout(function () { M.blobs.forEach(function (b) { try { URL.revokeObjectURL(b); } catch (er) {} }); }, 60000); };
    var pronto = M.files.length === urls.length ? Promise.resolve() : Promise.all(urls.map(function (u, i) { if (M.files[i]) return M.files[i]; return fetch(u).then(function (r) { return r.blob(); }).then(function (b) { M.files[i] = new File([b], M.nomes[i] || ('arquivo-' + (i + 1)), { type: b.type || (vid(i) ? 'video/mp4' : 'image/png') }); }).catch(function () {}); })).then(function () {}); // arquivos avulsos: prepara enquanto o menu está aberto
    var comp = function (fs, onde) {
      if (!kitPodeFotos(fs)) { if (!fs.length || fs.some(function (x) { return !x; })) { msg('Preparando… toque de novo em um instante.'); return; } kitErro(onde, { name: 'SemCompartilhar', message: 'navigator.share indisponível' }); msg('Este navegador não abre a opção de Fotos. Use “Fazer download”' + (kitIOS() ? ' ou abra o painel no Safari.' : '.')); return; }
      navigator.share({ files: fs }).then(function () { msg('Pronto! Salvo pelo aparelho.'); }).catch(function (er) { if (er && er.name === 'AbortError') return; var m = kitErro(onde, er); msg(fs.length > 1 ? 'O aparelho não aceitou todas de uma vez. Toque em “Fotos” em cada tela abaixo. (' + m + ')' : 'O aparelho recusou (' + m + '). Use “Baixar”.'); });
    };
    o.addEventListener('click', function (e) {
      if (e.target === o || e.target.closest('[data-km="x"]')) { fecha(); return; }
      var b = e.target.closest('[data-km]'), fi = e.target.closest('[data-km-f]'), di = e.target.closest('[data-km-d]');
      if (b && b.getAttribute('data-km') === 'fotos') { comp(M.files.filter(Boolean).length === urls.length ? M.files : [], 'todas'); return; }
      if (b && b.getAttribute('data-km') === 'dl') { kitBaixar(M.dl, M.nomes); msg(kitIOS() ? (urls.length > 1 ? 'Confirme cada download. Se só a primeira baixar, toque em “Baixar” em cada tela abaixo. ' : '') + 'Os arquivos vão para o app Arquivos › Downloads.' : 'Download iniciado.'); return; }
      if (fi) { var i = +fi.getAttribute('data-km-f'); comp(M.files[i] ? [M.files[i]] : [], 'tela ' + (i + 1)); return; }
      if (di) { var j = +di.getAttribute('data-km-d'); kitBaixar([M.dl[j]], [M.nomes[j]]); msg(kitIOS() ? 'Tela ' + (j + 1) + ': vai para o app Arquivos › Downloads.' : 'Download iniciado.'); }
    });
    pronto.then(function () { M.dl = urls.map(function (u, i) { if (M.dl[i] !== u || !M.files[i] || /^blob:/.test(u)) return M.dl[i]; var bb = URL.createObjectURL(M.files[i]); M.blobs.push(bb); return bb; }); });
    document.body.appendChild(o);
  }
  document.addEventListener('click', function (e) { // links "Baixar"/"Salvar no celular" de arquivo avulso: abre o mesmo menu (Fotos ou download)
    var a = e.target.closest && e.target.closest('.kit-imgs a[download], .tvp-imgs a[download], .pst-esp a[download], a[download][data-kit-dl]'); if (!a || !kitMob()) return;
    e.preventDefault(); kitSalvar([], [a.href], [a.getAttribute('download') || 'arquivo']);
  }, true);
  var SM_MUS = [['Flowers', 'Miley Cyrus'], ['Unstoppable', 'Sia'], ['Titanium', 'David Guetta ft. Sia'], ['Believer', 'Imagine Dragons'], ['Hall of Fame', 'The Script ft. will.i.am'], ['Higher Love', 'Kygo e Whitney Houston'], ['Something Just Like This', 'The Chainsmokers e Coldplay'], ['Viva La Vida', 'Coldplay']];
  function smMusicas(cn) { // músicas aprovadas pelo dono; a ordem gira a cada dia para variar a trilha
    var n = SM_MUS.length, off = Math.floor(new Date((cn.dia || '2027-01-01') + 'T12:00:00').getTime() / 86400000) % n, L = [];
    for (var i = 0; i < n; i++) L.push(SM_MUS[(i + off) % n]);
    return '<div class="smx-mus"><h4>🎵 Sugestões de música</h4><p class="muted">Copie e procure na biblioteca de músicas do Instagram. A primeira é a sugestão do dia.</p>' + L.map(function (m, i) { var t = m[0] + ' – ' + m[1]; return '<div class="smx-mi' + (i === 0 ? ' top' : '') + '"><span><b>' + esc(m[0]) + '</b><small>' + esc(m[1]) + (i === 0 ? ' · sugestão do dia' : '') + '</small></span><button type="button" class="btn btn-ghost" data-sm-mus="' + esc(t) + '">Copiar</button></div>'; }).join('') + '<p class="muted" style="font-size:12px;margin-top:8px">Se a música não aparecer, a conta pode estar como comercial: nesse caso o Instagram libera só músicas livres de direitos.</p></div>';
  }
  function musBib(aberta) { // biblioteca de músicas aprovadas, sempre visível no STUDIO NA MÍDIA e no Cronograma
    var item = function (m) { var t = m[0] + ' – ' + m[1]; return '<div class="smx-mi"><span><b>' + esc(m[0]) + '</b><small>' + esc(m[1]) + '</small></span><button type="button" class="btn btn-ghost" data-sm-mus="' + esc(t) + '">Copiar</button></div>'; };
    return '<details class="smx-card smx-bib"' + (aberta ? ' open' : '') + '><summary><span>🎵</span><b>Biblioteca de músicas</b><small>' + SM_MUS.length + ' aprovadas · toque para abrir ou fechar</small></summary>' +
      '<p class="muted">Copie o nome e procure na biblioteca de músicas do Instagram ao postar.</p>' +
      '<h4>📺 Studio na Mídia, Famosos & TV, Sertanejo e Agenda Cultural</h4>' + SM_MUS.map(item).join('') +
      '<h4>💚 Saúde & Bem-estar, DM2 em foco e Dr. Paulo Reis</h4>' + KIT_MUS.A.map(function (i) { return item(SM_MUS[i]); }).join('') +
      '<p class="muted" style="font-size:12px;margin-top:10px">Redação e Brasília e Mundo: sem música por enquanto. Matérias de morte, acidente, tragédia, polícia ou violência: nunca usar música. Se a música não aparecer no Instagram, a conta pode estar como comercial.</p></details>';
  }
  function smLeg(p) { return (p.legenda || '') + (p.hashtags ? '\n\n' + p.hashtags : ''); }
  function smKit(cn) {
    var ab = SMD.aba[cn.id] || 'reels', im = SMIMG[cn.id];
    if (ab !== 'reels') smPrep(cn);
    var tab = function (k, n) { return '<button type="button" class="smx-tab' + (ab === k ? ' on' : '') + '" data-sm-aba="' + cn.id + '|' + k + '">' + n + '</button>'; };
    var h = '<div class="smx-kit"><div class="smx-tabs">' + tab('reels', '🎞 Reels') + tab('post', '🖼 Post') + tab('stories', '📱 Stories') + '</div>';
    if (ab === 'reels') {
      h += cn.reelsSt === 'pronto' && cn.reelsFile ? '<div class="smx-reel"><video src="' + esc(cn.reelsFile) + '" controls playsinline preload="metadata"></video></div><div class="kit-acts"><button class="btn btn-primary" type="button" data-sm-save="' + cn.id + '|reels">Salvar vídeo no celular</button><button class="btn btn-ghost" type="button" data-sm-copy="' + cn.id + '|reels">Copiar legenda</button></div>'
        : cn.reelsSt === 'pendente' ? '<div class="smx-wait">🎬 O editor de vídeo está montando o Reels na moldura de TV. Fica pronto em poucos minutos — volte aqui.</div>'
        : '<div class="smx-wait">Neste dia não havia vídeo no banco. Envie vídeos do estúdio para os próximos conteúdos terem Reels.</div>';
      h += '<div class="kit-leg">' + esc(smLeg(cn.reels)) + '</div>';
    } else if (!im || im.busy) h += '<p class="muted" style="margin:14px 0">Montando as artes na moldura de TV…</p>';
    else if (im.err) h += '<span class="rd-flag">Não foi possível montar as artes. Tente de novo.</span>';
    else if (ab === 'post') h += '<div class="smx-post"><img src="' + im.post + '" alt="Post do feed"></div><div class="kit-acts"><button class="btn btn-primary" type="button" data-sm-save="' + cn.id + '|post">⬇️ Baixar</button><button class="btn btn-ghost" type="button" data-sm-copy="' + cn.id + '|post">Copiar legenda</button></div><div class="kit-leg">' + esc(smLeg(cn.post)) + '</div>';
    else h += '<div class="kit-imgs">' + im.stories.map(function (u, i) { return '<figure><img src="' + u + '" alt="Story ' + (i + 1) + '"><figcaption>Tela ' + (i + 1) + '</figcaption></figure>'; }).join('') + '</div><div class="kit-acts"><button class="btn btn-primary" type="button" data-sm-save="' + cn.id + '|stories">Salvar as ' + im.stories.length + ' telas</button><button class="btn btn-ghost" type="button" data-sm-link="' + cn.id + '">Copiar link ' + (cn.link === 'lp' ? 'da landing page' : 'do WhatsApp') + '</button></div><p class="muted" style="font-size:12px;margin:8px 0 0">Na última tela, coloque o adesivo de link do Instagram logo abaixo da seta, com o link ' + (cn.link === 'lp' ? 'da landing page do Studio' : 'do WhatsApp comercial (já leva uma mensagem pronta)') + '.</p>';
    return h + smMusicas(cn) + '</div>';
  }
  function smDiaTxt(d) { var t = new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' }); return t.charAt(0).toUpperCase() + t.slice(1); }
  function smEv(x) { // linha da Atividade do departamento do STUDIO NA MÍDIA: selo com as iniciais, nome, horário e mensagem
    var nm = (SM_TEAM[x.ag] || SM_TEAM[0])[0], ini = nm.split(/\s+/).filter(function (w) { return !/^(de|do|da|dos|das|e)$/i.test(w); }).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase();
    var d = new Date(x.t * 1000), hj = new Date(), dt = d.toDateString() === hj.toDateString() ? 'Hoje' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    return '<div class="smx-ev"><span class="smx-av a' + ((x.ag || 0) % 3) + '" aria-hidden="true">' + esc(ini) + '</span><div class="smx-evt"><div class="smx-evh"><b>' + esc(nm) + '</b><time>' + dt + ' · ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '</time></div><p>' + esc(x.m) + '</p></div></div>';
  }
  var SM_TEAM = [['Diretora de Marketing Comercial', 'Chefe do departamento: define a estratégia do dia e aprova tudo'], ['Estrategista de Conteúdo', 'Escolhe o produto do dia em rodízio e o ângulo da campanha'], ['Copywriter de Reels', 'Gancho forte para os primeiros 3 segundos'], ['Copywriter de Post e Stories', 'Textos curtos, claros e que levam ao contato'], ['Diretor de Arte', 'Aplica a moldura de TV e a identidade da marca'], ['Editor de Vídeo', 'Monta o Reels vertical com abertura e encerramento'], ['Especialista em Instagram', 'Hashtags, legenda e chamada para o link'], ['Curador do Banco de Material', 'Escolhe fotos e vídeos sem repetir os mais recentes'], ['Revisora Final', 'Sem preço, sem promessa e sem repetir textos dos dias anteriores']];
  function renderStudioMidia() {
    smLoad();
    var srvOn = window.TVS_SRV && window.TVS_SRV.on(), d = SMD.d || { fotos: [], videos: [], conteudos: [], cfg: {}, log: [], hoje: '' }, L = d.conteudos || [];
    var hoje = L.filter(function (c) { return c.dia === d.hoje; })[0], sel = SMD.sel ? L.filter(function (c) { return c.id === SMD.sel; })[0] : null, cur = sel || hoje || null;
    var thumb = function (x, tipo) { return '<figure class="smx-th">' + (tipo === 'v' ? '<video src="' + esc(x.file) + '#t=0.5" muted playsinline preload="metadata"></video><i>▶</i>' : '<img src="' + esc(x.file) + '" alt="" loading="lazy">') + '<figcaption>' + (x.usos ? 'usada ' + x.usos + '×' : 'nova') + '</figcaption><button type="button" class="smx-del" data-sm-del="' + esc(x.id) + '" aria-label="Tirar do banco">×</button></figure>'; };
    return '<section class="smx-hero"><div class="smx-ant"><i></i><i></i></div><div class="smx-screen">' +
      '<p class="smx-kick">Departamento comercial · Televisão Studio</p><h1>STUDIO <span>NA MÍDIA</span></h1><p class="smx-lead">Conteúdo comercial todos os dias para <b>Reels</b>, <b>Post</b> e <b>Stories</b>, criado com as fotos e os vídeos do estúdio. A Catarina posta às 19h.</p>' +
      '<div class="smx-stats"><div><b>' + d.fotos.length + '</b><span>fotos</span></div><div><b>' + d.videos.length + '</b><span>vídeos</span></div><div><b>' + L.length + '</b><span>conteúdos</span></div><div><b>' + (hoje ? '✓' : '…') + '</b><span>' + (hoje ? 'hoje pronto' : 'hoje às 10h30') + '</span></div></div></div></section>' +
      (!srvOn ? '<span class="rd-flag">Prévia: os dados aparecem quando o painel está ligado ao servidor.</span>' : SMD.err ? '<span class="rd-flag">' + esc(SMD.err) + '</span>' : !SMD.d ? '<p class="muted">Carregando…</p>' : '') +
      '<section class="smx-card smx-today"><div class="smx-h"><h2>' + (cur ? (cur === hoje && !sel ? 'Conteúdo de hoje' : smDiaTxt(cur.dia)) : 'Conteúdo de hoje') + '</h2>' + (cur ? '<span class="smx-prod">' + esc(cur.produto) + '</span>' : '') + (sel ? '<button type="button" class="btn btn-ghost" data-sm-sel="">Voltar para hoje</button>' : '') + '</div>' +
      (cur ? '<h3 class="smx-g">“' + esc(cur.reels.gancho) + '”</h3>' + smKit(cur) : '<p class="muted">' + (d.fotos.length ? 'O conteúdo de hoje é criado pela equipe por volta das 10h30. Ele aparece aqui pronto para a Catarina postar às 19h.' : 'Comece enviando fotos e vídeos do estúdio no banco de material abaixo. A equipe cria um conteúdo novo por dia com esse material.') + '</p>') + '</section>' +
      musBib(true) +
      '<div class="smx-bank">' +
      '<section class="smx-card"><div class="smx-h"><h2>📷 Fotos <small>' + d.fotos.length + '</small></h2><label class="btn btn-primary smx-add">+ Adicionar fotos<input type="file" accept="image/*" multiple data-sm-up="foto" hidden></label></div>' + (SMD.up === 'foto' ? '<p class="muted">Enviando…</p>' : '') +
        (d.fotos.length ? '<div class="smx-grid">' + d.fotos.slice(0, 60).map(function (x) { return thumb(x, 'f'); }).join('') + '</div>' : '<p class="muted">Nenhuma foto ainda. Envie fotos do estúdio, do cenário, das gravações e dos bastidores.</p>') + '</section>' +
      '<section class="smx-card"><div class="smx-h"><h2>🎬 Vídeos <small>' + d.videos.length + '</small></h2><label class="btn btn-primary smx-add">+ Adicionar vídeos<input type="file" accept="video/*" multiple data-sm-up="video" hidden></label></div>' + (SMD.up === 'video' ? '<p class="muted">Enviando… (vídeos grandes levam alguns minutos)</p>' : '') +
        (d.videos.length ? '<div class="smx-grid">' + d.videos.slice(0, 40).map(function (x) { return thumb(x, 'v'); }).join('') + '</div>' : '<p class="muted">Nenhum vídeo ainda. Vídeos verticais curtos (até 30 segundos) viram os melhores Reels.</p>') + '</section></div>' +
      (L.length > 1 || (L.length && !hoje) ? '<section class="smx-card"><div class="smx-h"><h2>Conteúdos anteriores</h2></div><div class="smx-list">' + L.slice(0, 20).map(function (c) { return '<button type="button" class="smx-it' + (cur && cur.id === c.id ? ' on' : '') + '" data-sm-sel="' + c.id + '"><span>' + esc(smDiaTxt(c.dia)) + '</span><b>' + esc(c.reels.gancho) + '</b><small>' + esc(c.produto) + ' · Reels ' + (c.reelsSt === 'pronto' ? '✓' : c.reelsSt === 'pendente' ? 'em montagem' : '—') + '</small></button>'; }).join('') + '</div></section>' : '') +
//<fora>
      '<div class="rd-grid"><section class="smx-card"><div class="smx-h"><h2>Equipe do departamento <small>9 agentes</small></h2></div><div class="smx-team">' + SM_TEAM.map(function (a, i) { return '<div class="smx-ag"><i>' + (i + 1) + '</i><div><b>' + a[0] + '</b><span>' + a[1] + '</span></div></div>'; }).join('') + '</div></section>' +
      '<aside class="rd-feed"><h2>Atividade do departamento</h2><div class="rd-list">' + ((d.log || []).length ? d.log.slice(0, 30).map(function (x) { return smEv(x); }).join('') : '<p class="muted" style="padding:12px">Nenhuma atividade ainda.</p>') + '</div></aside></div>' +
      '<section class="smx-card"><div class="smx-h"><h2>Configurações</h2></div><p class="muted">Para onde leva o link dos Stories:</p><div class="pst-who">' + [['alterna', 'Alternar (recomendado)'], ['wa', 'Sempre WhatsApp'], ['lp', 'Sempre landing page']].map(function (o) { return '<button type="button" class="pst-chip' + ((d.cfg.link || 'alterna') === o[0] ? ' on' : '') + '" data-sm-cfg="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div><p class="muted" style="font-size:12px">Os conteúdos nunca mostram preços. A equipe usa só a descrição dos produtos cadastrada no CRIATIVO STUDIO.</p></section>' +
//</fora>
      '';
  }
  document.addEventListener('change', function (e) {
    var inp = e.target.closest && e.target.closest('[data-sm-up]'); if (!inp || !inp.files || !inp.files.length) return;
    if (!(window.TVS_SRV && window.TVS_SRV.on() && window.TVS_SRV.upload)) { toast('Disponível quando o painel está ligado ao servidor.', true); return; }
    var tipo = inp.getAttribute('data-sm-up'), fs = Array.prototype.slice.call(inp.files), ok = 0; SMD.up = tipo; render();
    fs.reduce(function (p, f) { return p.then(function () { return window.TVS_SRV.upload(f).then(function (r) { if (!r || !r.path) return; return window.TVS_SRV.req('sm_add', { tipo: tipo, path: r.path }).then(function (j) { if (j.ok) ok++; }); }).catch(function (x) { toast((x && x.message) || 'Erro ao enviar.', true); }); }); }, Promise.resolve())
      .then(function () { SMD.up = ''; toast(ok + (tipo === 'video' ? ' vídeo(s)' : ' foto(s)') + ' no banco do STUDIO NA MÍDIA.'); smLoad(true); render(); });
  });
  document.addEventListener('click', function (e) {
    var mu = e.target.closest && e.target.closest('[data-sm-mus]'); if (mu) { kitCopy(mu.getAttribute('data-sm-mus')); return; }
    var t = e.target.closest && e.target.closest('[data-sm-aba],[data-sm-sel],[data-sm-del],[data-sm-save],[data-sm-copy],[data-sm-link],[data-sm-cfg]'); if (!t) return;
    var L = (SMD.d && SMD.d.conteudos) || [], find = function (id) { for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; };
    if (t.hasAttribute('data-sm-aba')) { var pa = t.getAttribute('data-sm-aba').split('|'); SMD.aba[pa[0]] = pa[1]; render(); return; }
    if (t.hasAttribute('data-sm-sel')) { SMD.sel = t.getAttribute('data-sm-sel'); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (t.hasAttribute('data-sm-cfg')) { window.TVS_SRV.req('sm_cfg', { link: t.getAttribute('data-sm-cfg') }).then(function () { smLoad(true); toast('Configuração salva.'); }); return; }
    if (t.hasAttribute('data-sm-del')) { if (!confirm('Tirar este material do banco? O arquivo continua guardado no servidor.')) return; window.TVS_SRV.req('sm_del', { id: t.getAttribute('data-sm-del') }).then(function () { smLoad(true); }); return; }
    if (t.hasAttribute('data-sm-link')) { var cl = find(t.getAttribute('data-sm-link')); if (cl) { kitCopy(smLink(cl)); atvDl('link dos stories do STUDIO NA MÍDIA'); } return; }
    var pp = (t.getAttribute('data-sm-save') || t.getAttribute('data-sm-copy')).split('|'), cn = find(pp[0]); if (!cn) return;
    if (t.hasAttribute('data-sm-copy')) { kitCopy(smLeg(pp[1] === 'reels' ? cn.reels : cn.post)); atvDl('legenda do STUDIO NA MÍDIA (' + pp[1] + ')'); return; }
    var im = SMIMG[cn.id]; atvDl('kit do STUDIO NA MÍDIA (' + pp[1] + ') — ' + cn.dia);
    if (pp[1] === 'reels') { toast('Preparando o vídeo…'); fetch(cn.reelsFile).then(function (r) { return r.blob(); }).then(function (b) { var f = new File([b], 'studio-na-midia-' + cn.dia + '-reels.mp4', { type: 'video/mp4' }); smShare([f], [kitMob() ? cn.reelsFile : URL.createObjectURL(b)], [f.name]); }).catch(function () { kitSalvar([], [cn.reelsFile], ['studio-na-midia-reels.mp4']); }); return; }
    if (!im || !im.post) return;
    if (pp[1] === 'post') smShare([im.fpost], [im.post], [im.fpost.name]); else smShare(im.fst, im.stories, im.fst.map(function (f) { return f.name; }));
  });
  /* ---------- Cronograma de postagens (redes sociais): cada colaborador vê o seu turno com os kits prontos ---------- */
  var PST = { d: null, busy: false, err: '', quem: '', dia: 0, extras: false };
  var PST_T = [
    { k: 'manha', n: '8h · Manhã', hr: 8, h: 'postar até as 8h', ic: '☀️', p: 'salom', pn: 'Paulo Salomão', deps: [['rd', 3], ['bm', 2]] },
    { k: 'tarde', n: '13h · Tarde', hr: 13, h: 'postar até as 13h', ic: '🌤️', p: 'catarina', pn: 'Catarina', deps: [['dm2', 2], ['fm', 3], ['sb', 2]] },
    { k: 'noite1', n: '19h · Noite', hr: 19, h: 'postar até as 19h', ic: '🌙', p: 'salom', pn: 'Paulo Salomão', deps: [['rd', 2], ['bm', 1], ['sj', 3]] },
    { k: 'noite2', n: '19h · Noite', hr: 19, h: 'postar até as 19h', ic: '🌙', p: 'catarina', pn: 'Catarina', deps: [['pr', 2], ['sb', 1]] },
    { k: 'noite3', n: '19h · STUDIO NA MÍDIA', hr: 19, h: 'postar até as 19h · vaga compartilhada', ic: '📺', p: 'ambos', pn: 'Catarina ou Paulo Salomão', ini: '👥', deps: [['sm', 1]] }
  ];
  var PST_SAM = [
    { k: 'sam9', n: '9h · Samuel', hr: 9, h: 'postar até as 9h · outro perfil do Instagram', ic: '📱', p: 'samuel', pn: 'Samuel', own: true, deps: [['sb', 1]] },
    { k: 'sam13', n: '13h · Samuel', hr: 13, h: 'postar até as 13h · outro perfil do Instagram', ic: '📱', p: 'samuel', pn: 'Samuel', own: true, deps: [['dm2', 1]] },
    { k: 'sam19', n: '19h · Samuel', hr: 19, h: 'postar até as 19h · outro perfil do Instagram', ic: '📱', p: 'samuel', pn: 'Samuel', own: true, deps: [['pr', 1]] }
  ];
  var PST_DEPS = ['rd', 'bm', 'dm2', 'fm', 'sb', 'sj', 'pr', 'cul'];
  function pstDia(ts) { return new Date(ts * 1000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); }
  function pstHora() { return +new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo', hour: 'numeric', hour12: false }) % 24; }
  function pstEu() { var n = String(ST.account.name || ST.account.user || '').toLowerCase(); return n.indexOf('salom') > -1 ? 'salom' : n.indexOf('catarina') > -1 ? 'catarina' : n.indexOf('samuel') > -1 ? 'samuel' : ''; }
  function pstLoad(force) {
    if (!(window.TVS_SRV && window.TVS_SRV.on())) return;
    PST_DEPS.forEach(function (d) { kitLoad(d, force); });
    if (PST.busy || (PST.d && !force)) return; PST.busy = true;
    window.TVS_SRV.req('post_get', {}).then(function (j) { PST.busy = false; if (j.ok) { PST.d = j.feitos || {}; PST.ex = j.especiais || []; PST.err = ''; } else PST.err = j.error || 'Não foi possível carregar.'; if (ST.tab === 'postagens') render(); }).catch(function () { PST.busy = false; PST.err = 'Sem conexão com o servidor.'; });
  }
  function renderPostagens() {
    pstLoad();
    var srvOn = window.TVS_SRV && window.TVS_SRV.on(), eu = pstEu(), dono = isOwner();
    if (!PST.quem) PST.quem = dono || !eu ? 'todos' : eu;
    var diaTs = Math.floor(Date.now() / 1000) - PST.dia * 86400, dia = pstDia(diaTs), sexta = new Date(dia + 'T12:00:00').getDay() === 5, feitos = PST.d || {};
    var turnos = PST_T.map(function (t) { var c = JSON.parse(JSON.stringify(t)); if (sexta && c.k === 'tarde') c.deps.push(['cul', 1]); return c; });
    var carregando = PST_DEPS.some(function (d) { return !KITS[d].d && !KITS[d].err; });
    // matérias do dia, por departamento, em ordem de publicação
    smLoad(); var porDep = { sm: ((SMD.d && SMD.d.conteudos) || []).filter(function (c) { return c.dia === dia; }).map(function (c) { return { sm: c, dep: 'sm', pub: { id: c.id, created: c.at, title: 'STUDIO NA MÍDIA · ' + c.produto } }; }) }; PST_DEPS.forEach(function (d) { porDep[d] = (KITS[d].d || []).filter(function (x) { return x.pub && x.pub.id && pstDia((x.pub.created || x.at) + 18000) === dia; }).sort(function (a, b) { return (a.pub.created || a.at) - (b.pub.created || b.at); }); });
    var usado = {}, tot = 0, ok = 0;
    turnos.forEach(function (t) { t.slots = []; t.deps.forEach(function (dq) { var L = porDep[dq[0]]; usado[dq[0]] = usado[dq[0]] || 0; for (var i = 0; i < dq[1]; i++) { var x = L[usado[dq[0]]++] || null; t.slots.push({ dep: dq[0], x: x, hr: t.hr }); } }); });
    var usoS = {}; PST_SAM.forEach(function (t0) { var t = JSON.parse(JSON.stringify(t0)); t.slots = []; t.deps.forEach(function (dq) { var L = porDep[dq[0]] || []; usoS[dq[0]] = usoS[dq[0]] || 0; for (var i = 0; i < dq[1]; i++) { var x = L[usoS[dq[0]]++] || null; t.slots.push({ dep: dq[0], x: x, hr: t.hr, key: x ? x.pub.id + 'a0' : '' }); } }); turnos.push(t); });
    var h = pstHora(), agora = PST.dia === 0 ? (h < 8 ? 'manha' : h < 13 ? 'tarde' : h < 19 ? 'noite' : '') : PST.dia === -1 && h >= 19 ? 'manha' : '';
    var vis = turnos.filter(function (t) { return PST.quem === 'todos' || t.p === PST.quem || (t.p === 'ambos' && PST.quem !== 'samuel'); });
    vis.forEach(function (t) { t.slots.forEach(function (s) { tot++; if (s.x && feitos[s.key || s.x.pub.id]) ok++; }); });
    var esp = (PST.ex || []).filter(function (e) { return e.dia === dia && (PST.quem === 'todos' || e.quem === PST.quem); }); esp.forEach(function (e) { tot++; if (feitos[e.id]) ok++; });
    var espHtml = esp.map(function (e) {
      var f = feitos[e.id], t = esc(e.titulo), nome = e.quem === 'catarina' ? 'Catarina' : 'Paulo Salomão';
      return '<section class="pst-turno pst-esp"><header><span class="pst-ic">⭐</span><div><h2>' + esc(e.hora || '') + ' · Post especial</h2><small>' + t + '</small></div><span class="pst-pes"><i>' + (e.quem === 'catarina' ? 'C' : 'PS') + '</i>' + nome + '</span></header>' +
        '<div class="pst-slot' + (f ? ' feito' : '') + '" style="--c:#ffb300"><span class="pst-dep" style="background:#ffb300">POST ESPECIAL</span><div class="kit-c"><img src="' + esc(e.file) + '" alt="" style="width:100%;max-width:420px;display:block;margin:10px auto;border-radius:12px">' + (e.nota ? '<p class="muted" style="font-size:13px">📌 ' + esc(e.nota) + '</p>' : '') +
        '<div class="kit-acts"><a class="btn btn-primary" href="' + esc(e.file) + '" download data-kit-dl>⬇️ Baixar</a><button class="btn btn-ghost" type="button" data-pst-leg="' + esc(e.id) + '">Copiar legenda</button></div><div class="kit-leg">' + esc(e.legenda) + '</div>' +
        '<div class="pst-st' + (f ? ' ok' : '') + '">' + (f ? '<span>✓ Postado' + (f.by ? ' por ' + esc(f.by) : '') + '</span><button type="button" class="btn btn-ghost" data-pst-mark="' + esc(e.id) + '" data-on="0" data-t="' + t + '">Desfazer</button>' : '<button type="button" class="btn btn-primary pst-go" data-pst-mark="' + esc(e.id) + '" data-on="1" data-t="' + t + '">Marcar como postado</button>') + '</div></div></div></section>';
    }).join('');
    var extras = []; PST_DEPS.forEach(function (d) { porDep[d].slice(usado[d] || 0).forEach(function (x) { extras.push(x); }); });
    var pct = tot ? Math.round(ok / tot * 100) : 0, R = 34, C = 2 * Math.PI * R;
    var chip = function (k, n) { return '<button type="button" class="pst-chip' + (PST.quem === k ? ' on' : '') + '" data-pst-quem="' + k + '">' + n + '</button>'; };
    var dtxt = new Date(dia + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' }); dtxt = dtxt.charAt(0).toUpperCase() + dtxt.slice(1);
    var slotHtml = function (s) {
      var C0 = KITCFG[s.dep] || KITCFG.pr;
      if (s.dep === 'sm' && s.x) { var fsm = feitos[s.x.pub.id], tsm = esc(s.x.pub.title); return '<div class="pst-slot' + (fsm ? ' feito' : '') + '" style="--c:#ff7a00"><span class="pst-dep" style="background:#ff7a00">STUDIO NA MÍDIA</span><div class="kit-c"><b>' + esc(s.x.sm.reels.gancho) + '</b><small class="muted" style="display:block">' + esc(s.x.sm.produto) + ' · Reels, Post e Stories</small>' + smKit(s.x.sm) + '<div class="pst-st' + (fsm ? ' ok' : '') + '">' + (fsm ? '<span>✓ Postado' + (fsm.by ? ' por ' + esc(fsm.by) : '') + '</span><button type="button" class="btn btn-ghost" data-pst-mark="' + esc(s.x.pub.id) + '" data-on="0" data-t="' + tsm + '">Desfazer</button>' : '<button type="button" class="btn btn-primary pst-go" data-pst-mark="' + esc(s.x.pub.id) + '" data-on="1" data-t="' + tsm + '">Marcar como postado</button>') + '</div></div></div>'; }
      if (!s.x) return '<div class="pst-slot vazio" style="--c:' + C0[0] + '"><span class="pst-dep" style="background:' + C0[0] + '">' + esc(C0[1]) + '</span><p>' + (PST.dia ? 'Não houve matéria para esta vaga.' : s.dep === 'sm' ? 'O conteúdo do <b>STUDIO NA MÍDIA</b> fica pronto por volta das 10h30 e aparece aqui com o Reels, o Post e os Stories.' : 'Aguardando a próxima matéria de <b>' + esc(C0[1]) + '</b>. O kit aparece aqui sozinho quando ela for ao ar.') + '</p></div>';
      var pid = s.key || s.x.pub.id, f = feitos[pid], t = esc(s.x.pub.title || s.x.title);
      var atr = !f && s.hr && (PST.dia > 0 || (PST.dia === 0 && h >= s.hr + 1));
      var barra = '<div class="pst-st' + (f ? ' ok' : '') + '">' + (f ? '<span>✓ Postado' + (f.by ? ' por ' + esc(f.by) : '') + ' às ' + new Date(f.at * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) + '</span><button type="button" class="btn btn-ghost" data-pst-mark="' + esc(pid) + '" data-on="0" data-t="' + t + '">Desfazer</button>'
        : (atr ? '<span class="pst-atr">⚠️ ' + (PST.dia > 0 ? 'Não foi postado' : 'Atrasado · era até as ' + s.hr + 'h') + '</span>' : '') + '<button type="button" class="btn btn-primary pst-go" data-pst-mark="' + esc(pid) + '" data-on="1" data-t="' + t + '">Marcar como postado</button>') + '</div>';
      return '<div class="pst-slot' + (f ? ' feito' : atr ? ' atrasado' : '') + '" style="--c:' + C0[0] + '"><span class="pst-dep" style="background:' + C0[0] + '">' + esc(C0[1]) + '</span>' + kitCard(s.x, barra) + '</div>';
    };
    return '<section class="pst-hero"><div class="pst-hl"><p class="pst-kick">📲 Redes sociais · Instagram</p><h1>Cronograma de postagens</h1><p>Os kits de mídia das matérias que já estão no ar, separados por turno e por colaborador. Abra o kit, salve no celular, poste e toque em <b>Marcar como postado</b>. Os horários são referência: o kit entra assim que a matéria vai ao ar e pode ser postado antes.</p>' +
      '<div class="pst-days"><button type="button" class="pst-chip' + (PST.dia === 1 ? ' on' : '') + '" data-pst-dia="1">Ontem</button><button type="button" class="pst-chip' + (!PST.dia ? ' on' : '') + '" data-pst-dia="0">Hoje</button><button type="button" class="pst-chip' + (PST.dia === -1 ? ' on' : '') + '" data-pst-dia="-1">Amanhã</button><span class="pst-date">' + esc(dtxt) + '</span></div></div>' +
      '<div class="pst-ring"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="' + R + '" class="bg"/><circle cx="40" cy="40" r="' + R + '" class="fg" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - pct / 100)).toFixed(1) + '"/></svg><b>' + ok + '<small>/' + tot + '</small></b><span>postados</span></div></section>' +
      (dono || !eu ? '<div class="pst-who">' + chip('todos', 'Todos') + chip('salom', 'Paulo Salomão') + chip('catarina', 'Catarina') + chip('samuel', 'Samuel') + '</div>' : '') +
      (!srvOn ? '<span class="rd-flag">Prévia: os kits aparecem quando o painel está ligado ao servidor.</span>' : PST.err ? '<span class="rd-flag">' + esc(PST.err) + '</span>' : carregando ? '<p class="muted">Carregando os kits…</p>' : '') +
      musBib(false) +
      (espHtml ? '<div class="pst-grid" style="margin-bottom:16px">' + espHtml + '</div>' : '') +
      '<div class="pst-grid">' + vis.map(function (t) {
        var n = t.slots.length, d = t.slots.filter(function (s) { return s.x && feitos[s.key || s.x.pub.id]; }).length, atual = t.own ? (PST.dia === 0 && h < t.hr && h >= ({ 9: 0, 13: 9, 19: 13 })[t.hr]) : (agora && t.k.indexOf(agora) === 0);
        return '<section class="pst-turno' + (atual ? ' agora' : '') + '"><header><span class="pst-ic">' + t.ic + '</span><div><h2>' + t.n + (atual ? ' <em>AGORA</em>' : '') + '</h2><small>' + t.h + ' · ' + t.deps.map(function (dq) { return dq[1] + ' ' + esc((KITCFG[dq[0]] || KITCFG.pr)[1]); }).join(' · ') + '</small></div>' +
          '<span class="pst-pes"><i>' + esc(t.ini || t.pn.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2)) + '</i>' + esc(t.pn) + '</span><span class="pst-cnt' + (d === n ? ' ok' : '') + '">' + d + '/' + n + '</span></header>' +
          '<div class="pst-bar"><i style="width:' + (n ? Math.round(d / n * 100) : 0) + '%"></i></div>' +
          t.slots.map(slotHtml).join('') + '</section>';
      }).join('') + '</div>' +
      (extras.length ? '<section class="pst-extra"><button type="button" class="btn btn-ghost" data-pst-extras>' + (PST.extras ? 'Esconder' : 'Ver') + ' matérias extras do dia (' + extras.length + ')</button>' + (PST.extras ? '<p class="muted">Matérias que passaram da cota do cronograma. Postar é opcional.</p>' + extras.map(function (x) { return slotHtml({ dep: x.dep, x: x }); }).join('') : '') + '</section>' : '') +
      '<p class="muted pst-nota">Horários: 8h — Paulo Salomão (Redação 3, Brasília e Mundo 2). 13h — Catarina (DM2 em foco 2, Famosos & TV 3, Saúde & Bem-estar 2; às sextas, + Agenda Cultural 1). 19h — Paulo Salomão (Redação 2, Brasília e Mundo 1, Sertanejo 3) e Catarina (Dr. Paulo Reis 2, Saúde & Bem-estar 1). STUDIO NA MÍDIA às 19h é uma vaga compartilhada: quem postar primeiro marca, e a vaga fica feita para os dois. O dia do cronograma vai das 19h do dia anterior até as 19h: as matérias da noite e da madrugada abastecem o post das 8h, as da manhã o das 13h e as da tarde o das 19h. Cada matéria publicada vira um post. Samuel (outro perfil do Instagram): 9h Saúde & Bem-estar, 13h DM2 em foco e 19h Dr. Paulo Reis, com as mesmas matérias e marcação própria.</p>';
  }
  document.addEventListener('click', function (e) {
    var q = e.target.closest && e.target.closest('[data-pst-quem]'); if (q) { PST.quem = q.getAttribute('data-pst-quem'); render(); return; }
    var dd = e.target.closest && e.target.closest('[data-pst-dia]'); if (dd) { PST.dia = +dd.getAttribute('data-pst-dia'); render(); return; }
    if (e.target.closest && e.target.closest('[data-pst-extras]')) { PST.extras = !PST.extras; render(); return; }
    var lg = e.target.closest && e.target.closest('[data-pst-leg]'); if (lg) { var ee = (PST.ex || []).filter(function (x) { return x.id === lg.getAttribute('data-pst-leg'); })[0]; if (ee) kitCopy(ee.legenda); return; }
    var m = e.target.closest && e.target.closest('[data-pst-mark]');
    if (m) {
      if (!(window.TVS_SRV && window.TVS_SRV.on())) { toast('Disponível quando o painel está ligado ao servidor.', true); return; }
      m.disabled = true; var on = m.getAttribute('data-on');
      window.TVS_SRV.req('post_mark', { nid: m.getAttribute('data-pst-mark'), on: on, t: m.getAttribute('data-t') }).then(function (j) { if (!j.ok) { toast(j.error || 'Erro.', true); m.disabled = false; return; } PST.d = j.feitos || {}; toast(on === '1' ? 'Marcado como postado. 👏' : 'Postagem desmarcada.'); render(); }).catch(function () { toast('Sem conexão com o servidor.', true); m.disabled = false; });
    }
  });
  function kitCard(x, extra) {
        var k = kitKey(x), open = KITOPEN === k, pub = x.pub, im = KITIMG[k];
        return '<article class="kit-c" id="kit-' + esc(k.replace(/[^a-zA-Z0-9]/g, '_')) + '"><div class="kit-top">' + (im && im.urls[0] ? '<img src="' + im.urls[0] + '" alt="">' : pub && pub.file ? '<img src="' + esc(pub.file) + '" alt="">' : '') +
          '<div class="t"><b>' + esc(pub ? pub.title : x.title) + '</b><small>' + prWhen(x.at) + ' · ' + (x.kit.telas.length + 2) + ' telas</small>' + (pub ? '<span class="kit-st ok">Matéria no ar</span>' : '<span class="kit-st wt">Matéria ainda não publicada</span>') + (x.auto ? ' <span class="kit-st wt">Kit automático</span>' : '') +
          '<p class="kit-g"><em>Gancho:</em> ' + esc(x.kit.gancho) + '</p></div></div>' +
          '<div class="kit-acts"><button class="btn ' + (open ? 'btn-ghost' : 'btn-primary') + '" type="button" data-kit-open="' + esc(k) + '">' + (open ? 'Fechar kit' : 'Abrir kit') + '</button>' + (pub ? '<a class="btn btn-ghost" href="' + esc(pub.url) + '" target="_blank" rel="noopener">Ver a matéria</a>' : '') + '</div>' +
          (open ? '<div class="kit-view"><div class="kit-est"><span>Capa:</span>' + ['A', 'B', 'C'].map(function (e) { var cur = KITSTY[k] || KIT_EST[x.dep] || 'A'; return '<button type="button" class="pst-chip' + (cur === e ? ' on' : '') + '" data-kit-est="' + esc(k) + '|' + e + '">' + KIT_ESTN[e] + '</button>'; }).join('') + '</div>' + (im ? '<div class="kit-acts"><button class="btn btn-primary" type="button" data-kit-share="' + esc(k) + '">⬇️ Baixar</button><button class="btn btn-ghost" type="button" data-kit-copy="' + esc(k) + '">Copiar legenda</button>' + (pub ? '<button class="btn btn-ghost" type="button" data-kit-link="' + esc(pub.url) + '">Copiar link da matéria</button>' : '') + '</div>' +
            '<div class="kit-imgs">' + im.urls.map(function (u, i) { return '<figure><img src="' + u + '" alt="Tela ' + (i + 1) + ' do kit"><figcaption>Tela ' + (i + 1) + '<a href="' + u + '" download="' + esc(im.base) + '-tela-' + (i + 1) + '.png">Baixar</a></figcaption></figure>'; }).join('') + '</div>' +
            '<div class="kit-leg">' + esc(kitLegenda(x)) + '</div><p class="muted" style="font-size:12px;margin:8px 0 0">Na última tela, coloque o adesivo de link do Instagram com o link da matéria, logo abaixo da seta.</p>' + kitMusicas(x) : '<p class="muted" style="margin-top:10px">Montando as telas…</p>') + '</div>' : '') +
          (extra || '') + '</article>';
  }
  function kitSection(dep) {
    if (window.TVS_SRV && window.TVS_SRV.on()) kitLoad(dep);
    var K = KITS[dep], L0 = K.d || [], NOVO = ['rd', 'bm', 'sj', 'cul'].indexOf(dep) >= 0, L = NOVO && !K.all ? L0.slice(0, 8) : L0, KC0 = KITCFG[dep] || KITCFG.pr;
    var head = NOVO ? '<section class="kit-sec kit-box" id="kitbox-' + dep + '" style="border:2px solid ' + KC0[0] + ';border-radius:18px;padding:16px;margin:16px 0;background:linear-gradient(180deg,' + KC0[2] + ',transparent 70%)"><h2 class="sec-title" style="margin-top:0">📲 Kit de Mídia · matérias no ar (' + L0.length + ')</h2><p class="muted">Cada matéria publicada deste departamento com o seu kit para as redes sociais: telas verticais prontas para os stories e legenda para copiar. Toque em <b>Abrir kit</b>, depois em <b>⬇️ Baixar</b>. As matérias antigas ganham um kit automático, feito só com o texto da própria matéria.</p>'
      : '<section class="kit-sec"><h2 class="sec-title" style="margin-top:0">Kits de stories (' + L.length + ')</h2><p class="muted">Material de marketing de cada matéria, separado do texto do portal: telas verticais prontas para os stories, com gancho e chamada para o portal, e legenda para copiar. Toque em <b>Abrir kit</b>, depois em <b>⬇️ Baixar</b>.</p>';
    return head +
      (K.err ? '<span class="rd-flag">' + esc(K.err) + '</span>' : '') + (!K.d && !K.err ? '<p class="muted">Carregando os kits…</p>' : '') +
      (K.d && !L.length ? '<p class="muted">' + (NOVO ? 'Nenhuma matéria deste departamento no ar ainda. Cada matéria publicada aparece aqui com o seu kit.' : 'Nenhum kit ainda. Cada matéria nova chega com o seu kit.') + '</p>' : '') +
      L.map(kitCard).join('') + (NOVO && L0.length > 8 ? '<button class="btn btn-ghost" type="button" data-kit-all="' + dep + '">' + (K.all ? 'Mostrar menos' : 'Ver todas as ' + L0.length + ' matérias') + '</button>' : '') + '</section>';
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-kit-all]'); if (a) { var K = KITS[a.getAttribute('data-kit-all')]; K.all = !K.all; render(); return; }
    var g = e.target.closest && e.target.closest('[data-kit-go]'); if (g) { e.preventDefault(); var el = document.getElementById('kitbox-' + g.getAttribute('data-kit-go')); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
  var KIT_TAGS = { A: ['#televisaostudio', '#saude', '#bemestar', '#saudegoias', '#informacaoquecuida'], B: ['#televisaostudio', '#entretenimento', '#agendagoiania', '#culturagoias', '#tvdigital'], C: ['#televisaostudio', '#noticias', '#goias', '#goiania', '#jornalismo'] };
  function kitTags(x) { // 3 fixas do estilo da capa + 2 do assunto (da equipe); completa com as do estilo se faltar
    var st = KIT_TAGS[KITSTY[kitKey(x)] || KIT_EST[x.dep] || 'A'], out = st.slice(0, 3);
    String(x.kit.hashtags || '').toLowerCase().split(/[\s,]+/).forEach(function (t) { t = t.replace(/[^#a-z0-9_à-ú]/g, ''); if (!t) return; if (t[0] !== '#') t = '#' + t; if (t.length > 2 && out.length < 5 && out.indexOf(t) < 0) out.push(t); });
    for (var i = 3; out.length < 5 && i < st.length; i++) if (out.indexOf(st[i]) < 0) out.push(st[i]);
    return out.join(' ');
  }
  var KIT_MUS = { B: [0, 1, 2, 3, 4, 5, 6, 7], A: [1, 2, 4, 5] }; // índices de SM_MUS por estilo de capa; C (telejornal) sem música por enquanto
  function kitMusicas(x) {
    var est = KITSTY[kitKey(x)] || KIT_EST[x.dep] || 'A', ix = KIT_MUS[est], tt = (x.pub ? x.pub.title : x.title) || '';
    if (!ix || /morre|morte|mort[oa]s?\b|acidente|trag[ée]dia|v[íi]tima|pol[íi]cia|pres[oa]\b|assassin|luto|vel[óo]rio|homic|feminic|estupr|viol[êe]ncia/i.test(tt + ' ' + x.kit.gancho)) return '';
    var n = ix.length, off = Math.floor(((x.pub && x.pub.created) || x.at || 0) / 86400) % n, L = [];
    for (var i = 0; i < n; i++) L.push(SM_MUS[ix[(i + off) % n]]);
    return '<div class="smx-mus"><h4>🎵 Sugestões de música</h4><p class="muted">Copie e procure na biblioteca de músicas do Instagram.</p>' + L.map(function (m, i) { var t = m[0] + ' – ' + m[1]; return '<div class="smx-mi' + (i === 0 ? ' top' : '') + '"><span><b>' + esc(m[0]) + '</b><small>' + esc(m[1]) + (i === 0 ? ' · sugestão' : '') + '</small></span><button type="button" class="btn btn-ghost" data-sm-mus="' + esc(t) + '">Copiar</button></div>'; }).join('') + '</div>';
  }
  function kitLegenda(x) { var u = x.pub ? x.pub.url : 'portaltelevisaostudio.com.br'; return (x.kit.legenda || x.kit.gancho) + '\n\nLeia a matéria completa: ' + u + '\n\n' + kitTags(x); }
  function kitFind(k) { var dep = k.split(':')[0], L = (KITS[dep] && KITS[dep].d) || []; for (var i = 0; i < L.length; i++) if (kitKey(L[i]) === k) return L[i]; return null; }
  function kitImgLoad(src) { return new Promise(function (ok) { if (!src) return ok(null); var im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { ok(null); }; im.src = src; }); }
  function kitWrap(c, txt, maxW) { var words = String(txt || '').split(/\s+/), lines = [], cur = ''; words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }); if (cur) lines.push(cur); return lines; }
  function kitFit(c, txt, maxW, maxLines, size, min, weight) { var f; for (var sz = size; sz >= min; sz -= 4) { c.font = weight + ' ' + sz + 'px Manrope, sans-serif'; f = kitWrap(c, txt, maxW); if (f.length <= maxLines) return { sz: sz, lines: f }; } return { sz: min, lines: f.slice(0, maxLines) }; }
  function kitRR(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  var KITSTY = {}, KIT_EST = { fm: 'B', sj: 'B', cul: 'B', rd: 'C', bm: 'C', sb: 'A', dm2: 'A', pr: 'A' }, KIT_ESTN = { A: 'A · Faixa', B: 'B · TV', C: 'C · Telejornal' };
  function kitMake(x) {
    var W = 1080, H = 1920, dep = x.dep, KC = KITCFG[dep] || KITCFG.pr, accent = KC[0], depName = KC[1]; var est = KITSTY[kitKey(x)] || KIT_EST[dep] || 'A';
    var telas = [{ k: 'capa' }].concat(x.kit.telas.map(function (t) { return { k: 'meio', t: t }; })).concat([{ k: 'fim' }]), total = telas.length;
    var fonts = document.fonts && document.fonts.load ? Promise.all(['800 80px Manrope', '400 50px Manrope', '700 50px Manrope', '32px Michroma'].map(function (f) { return document.fonts.load(f).catch(function () {}); })) : Promise.resolve();
    return Promise.all([fonts, kitImgLoad((window.TVS_IMG && window.TVS_IMG.symbol) || ''), kitImgLoad(x.pub && x.pub.file ? x.pub.file : '')]).then(function (r) {
      var logo = r[1], cover = r[2];
      return telas.map(function (T, idx) {
        var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var c = cv.getContext('2d');
        c.fillStyle = '#050507'; c.fillRect(0, 0, W, H);
        var g = c.createRadialGradient(W, 0, 0, W, 0, 900); g.addColorStop(0, 'rgba(255,122,0,.38)'); g.addColorStop(1, 'rgba(255,122,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        var g2 = c.createRadialGradient(0, H, 0, 0, H, 900); g2.addColorStop(0, KC[2]); g2.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g2; c.fillRect(0, 0, W, H);
        // barrinhas de progresso dos stories
        var bw = (W - 144 - (total - 1) * 10) / total;
        for (var i = 0; i < total; i++) { c.fillStyle = i <= idx ? '#ffffff' : 'rgba(255,255,255,.28)'; kitRR(c, 72 + i * (bw + 10), 44, bw, 8, 4); c.fill(); }
        // cabeçalho (a capa tem o seu próprio, dentro da área que aparece no grid do perfil)
        if (T.k !== 'capa') {
        // cabeçalho
        if (logo) c.drawImage(logo, 72, 92, 92, 92);
        c.fillStyle = '#fff'; c.font = '30px Michroma, sans-serif'; c.textBaseline = 'middle'; c.fillText('Televisão', 184, 122); c.font = '40px Michroma, sans-serif'; c.fillText('Studio', 184, 162);
        c.font = '800 32px Manrope, sans-serif'; var pw = c.measureText(depName).width + 56; c.fillStyle = accent; kitRR(c, W - 72 - pw, 106, pw, 64, 32); c.fill(); c.fillStyle = '#fff'; c.fillText(depName, W - 72 - pw + 28, 139);
        }
        c.textBaseline = 'alphabetic';
        if (T.k === 'capa') {
          var brand = function (bx, by, bs) { if (logo) c.drawImage(logo, bx, by, bs, bs); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.font = Math.round(bs * .27) + 'px Michroma, sans-serif'; c.fillText('Televisão', bx + bs + 16, by + bs * .33); c.font = Math.round(bs * .37) + 'px Michroma, sans-serif'; c.fillText('Studio', bx + bs + 16, by + bs * .73); c.textBaseline = 'alphabetic'; };
          var tit = x.kit.gancho, sub = x.kit.apoio || '', yA;
          if (est === 'B') { // Tela de TV: título dentro da moldura da TV da marca
            c.strokeStyle = '#c9cbd1'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(430, 330); c.lineTo(350, 250); c.moveTo(650, 330); c.lineTo(730, 250); c.stroke(); c.lineCap = 'butt';
            c.fillStyle = '#e8e9ee'; [[350, 250], [730, 250]].forEach(function (pt) { c.beginPath(); c.arc(pt[0], pt[1], 20, 0, 7); c.fill(); });
            var gr = c.createLinearGradient(60, 0, W - 60, 0); gr.addColorStop(0, '#ffb300'); gr.addColorStop(.48, '#ff3d00'); gr.addColorStop(.52, '#c9cbd1'); gr.addColorStop(1, '#f4f4f6');
            c.fillStyle = gr; kitRR(c, 60, 340, W - 120, 1200, 80); c.fill(); c.fillStyle = '#0b0b10'; kitRR(c, 96, 376, W - 192, 1128, 56); c.fill();
            var g3 = c.createRadialGradient(W / 2, 1500, 0, W / 2, 1500, 900); g3.addColorStop(0, KC[2]); g3.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g3; kitRR(c, 96, 376, W - 192, 1128, 56); c.fill();
            c.font = '800 44px Manrope, sans-serif'; var pwB = c.measureText(depName.toUpperCase()).width + 60; c.fillStyle = accent; kitRR(c, 150, 430, pwB, 84, 42); c.fill(); c.fillStyle = '#000'; c.fillText(depName.toUpperCase(), 180, 488);
            var fB = kitFit(c, tit, W - 300, 6, 96, 60, 800); yA = 610 + fB.sz; c.fillStyle = '#fff'; fB.lines.forEach(function (l) { c.fillText(l, 150, yA); yA += fB.sz * 1.1; });
            c.fillStyle = accent; c.fillRect(150, yA - fB.sz * .45, 180, 12); yA += 36;
            if (sub) { var sB = kitFit(c, sub, W - 300, 3, 44, 36, 400); c.fillStyle = '#c9cbd1'; sB.lines.forEach(function (l) { if (yA + sB.sz < 1460) c.fillText(l, 150, yA + sB.sz); yA += sB.sz * 1.3; }); }
            brand(W / 2 - 190, 1578, 100);
            c.font = '800 38px Manrope, sans-serif'; c.fillStyle = '#ff9a2e'; c.textAlign = 'center'; c.fillText('portaltelevisaostudio.com.br', W / 2, 1790); c.textAlign = 'left';
          } else if (est === 'C') { // Manchete de telejornal: título enorme e tarja de TV
            if (logo) c.drawImage(logo, W - 72 - 130, 262, 130, 130);
            c.font = '800 40px Manrope, sans-serif'; c.fillStyle = '#ff9a2e'; c.fillText('TELEVISÃO STUDIO', 72, 320); c.font = '400 36px Manrope, sans-serif'; c.fillStyle = 'rgba(255,255,255,.6)'; c.fillText('Notícias de Goiás e do Brasil', 72, 372);
            // a tarja fica no máximo em y=1440: o título diminui até caber acima dela e a linha fina só entra se couber inteira (nunca fica texto cortado embaixo da tarja)
            var fC, mxC = 110; do { fC = kitFit(c, tit, W - 144, 6, mxC, Math.min(64, mxC), 800); mxC -= 6; } while (mxC >= 64 && 560 + fC.sz + fC.lines.length * fC.sz * 1.08 + 30 > (sub ? 1270 : 1370));
            yA = 560 + fC.sz; c.fillStyle = '#fff'; fC.lines.forEach(function (l) { c.fillText(l, 72, yA); yA += fC.sz * 1.08; });
            yA += 30; if (sub) { var sC = kitFit(c, sub, W - 144, 2, 46, 36, 400); if (yA + sC.sz * (1 + (sC.lines.length - 1) * 1.3) <= 1380) { c.fillStyle = '#c9cbd1'; sC.lines.forEach(function (l) { c.fillText(l, 72, yA + sC.sz); yA += sC.sz * 1.3; }); } else if (yA + sC.sz <= 1380) { c.fillStyle = '#c9cbd1'; c.fillText(sC.lines[0].replace(/[\s,;:.]*$/, '') + (sC.lines.length > 1 ? '…' : ''), 72, yA + sC.sz); yA += sC.sz * 1.3; } }
            var ly = Math.min(1440, Math.max(yA + 60, 1300)); c.font = '800 50px Manrope, sans-serif'; var dw = Math.max(560, c.measureText(depName.toUpperCase()).width + 144);
            c.fillStyle = accent; c.fillRect(0, ly, dw, 120); c.fillStyle = '#000'; c.fillText(depName.toUpperCase(), 72, ly + 78);
            var gC = c.createLinearGradient(dw, 0, W, 0); gC.addColorStop(0, '#f4f4f6'); gC.addColorStop(1, '#a9acb5'); c.fillStyle = gC; c.fillRect(dw, ly, W - dw, 120); c.fillStyle = '#160700'; c.font = '800 38px Manrope, sans-serif'; if (W - dw > 300) c.fillText('LEIA NO PORTAL  ›', dw + 40, ly + 74);
            c.font = '800 40px Manrope, sans-serif'; c.fillStyle = '#fff'; c.fillText('portaltelevisaostudio.com.br', 72, 1790);
          } else { // A · Faixa da editoria
            brand(72, 270, 110);
            c.fillStyle = accent; kitRR(c, 72, 430, W - 144, 110, 22); c.fill(); c.fillStyle = '#000'; c.font = '800 52px Manrope, sans-serif'; c.fillText(depName.toUpperCase(), 112, 505);
            c.globalAlpha = .08; c.fillStyle = accent; c.font = '800 700px Manrope, sans-serif'; c.fillText(dep === 'dm2' ? '◯' : '✚', W - 520, 1500); c.globalAlpha = 1;
            var fA = kitFit(c, tit, W - 144, 6, 104, 64, 800); yA = 660 + fA.sz; c.fillStyle = '#fff'; fA.lines.forEach(function (l) { c.fillText(l, 72, yA); yA += fA.sz * 1.1; });
            c.fillStyle = accent; c.fillRect(72, yA - fA.sz * .45, 200, 14); yA += 40;
            if (sub) { var sA = kitFit(c, sub, W - 144, 2, 48, 38, 400); c.fillStyle = '#c9cbd1'; sA.lines.forEach(function (l) { if (yA + sA.sz < 1560) c.fillText(l, 72, yA + sA.sz); yA += sA.sz * 1.3; }); }
            c.font = '800 40px Manrope, sans-serif'; c.fillStyle = '#ff9a2e'; c.fillText('portaltelevisaostudio.com.br', 72, 1790);
          }
        } else if (T.k === 'meio') {
          var n = idx; c.fillStyle = '#ff7a00'; c.beginPath(); c.arc(132, 380, 60, 0, 7); c.fill(); c.fillStyle = '#160700'; c.font = '800 64px Manrope, sans-serif'; c.textAlign = 'center'; c.fillText(String(n), 132, 403); c.textAlign = 'left';
          var y2 = 540;
          if (T.t.titulo) { var f3 = kitFit(c, T.t.titulo, W - 144, 3, 84, 56, 800); c.fillStyle = '#ffb300'; f3.lines.forEach(function (l) { c.fillText(l, 72, y2 + f3.sz); y2 += f3.sz * 1.12; }); y2 += 50; }
          var f4 = kitFit(c, T.t.texto, W - 144, 11, 60, 42, 400); c.fillStyle = '#fff'; f4.lines.forEach(function (l) { c.fillText(l, 72, y2 + f4.sz); y2 += f4.sz * 1.32; });
          c.font = '700 40px Manrope, sans-serif'; c.fillStyle = '#ff9a2e'; c.fillText('Toque para continuar  ›', 72, 1740);
        } else {
          var f5 = kitFit(c, x.kit.cta || 'Leia a matéria completa no portal', W - 144, 4, 96, 64, 800), y3 = 330;
          c.fillStyle = '#fff'; f5.lines.forEach(function (l) { c.fillText(l, 72, y3 + f5.sz); y3 += f5.sz * 1.1; });
          y3 += 50; var tt = x.pub ? x.pub.title : x.title, f6 = kitFit(c, tt, W - 224, 4, 50, 38, 700), bh = f6.lines.length * f6.sz * 1.3 + 90;
          c.fillStyle = '#121217'; kitRR(c, 72, y3, W - 144, bh, 32); c.fill(); c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 2; c.stroke();
          c.fillStyle = accent; c.fillRect(72, y3 + 30, 8, bh - 60);
          var yy = y3 + 45; c.fillStyle = '#fff'; f6.lines.forEach(function (l) { c.fillText(l, 112, yy + f6.sz); yy += f6.sz * 1.3; });
          y3 += bh + 60; c.font = '800 44px Manrope, sans-serif'; c.fillStyle = '#ff9a2e'; c.fillText('portaltelevisaostudio.com.br', 72, y3 + 44);
          c.font = '800 64px Manrope, sans-serif'; c.fillStyle = '#fff'; c.textAlign = 'center'; var ty = Math.min(1150, y3 + 44 + 160); c.fillText('Toque no link', W / 2, ty); c.font = '800 110px Manrope, sans-serif'; c.fillStyle = '#ff7a00'; c.fillText('↓', W / 2, ty + 130); c.textAlign = 'left';
        }
        if (T.k !== 'capa' || dep === 'dm2' || dep === 'sb' || dep === 'pr') {
        c.font = '400 28px Manrope, sans-serif'; c.fillStyle = 'rgba(255,255,255,.55)'; c.fillText(dep === 'dm2' || dep === 'sb' ? 'Conteúdo informativo. Não substitui a consulta médica.' : dep === 'pr' ? 'Conteúdo informativo. Converse com o seu médico.' : 'Televisão Studio · portaltelevisaostudio.com.br', 72, 1850);
        }
        return cv.toDataURL('image/png');
      });
    });
  }
  function kitPrep(k) {
    var x = kitFind(k); if (!x || KITIMG[k]) return;
    var base = (x.title || 'kit').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'kit';
    kitMake(x).then(function (urls) {
      return Promise.all(urls.map(function (u, i) { return fetch(u).then(function (r) { return r.blob(); }).then(function (b) { return new File([b], base + '-tela-' + (i + 1) + '.png', { type: 'image/png' }); }); })).then(function (files) { KITIMG[k] = { urls: urls, files: files, base: base }; if (KITOPEN === k) render(); });
    }).catch(function () { toast('Não foi possível montar as telas agora.', true); });
  }
  function kitCopy(t) { var ok = function () { toast('Copiado.'); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, function () { prompt('Copie o texto:', t); }); else prompt('Copie o texto:', t); }
  document.addEventListener('click', function (e) {
    var es = e.target.closest && e.target.closest('[data-kit-est]');
    if (es) { var pp = es.getAttribute('data-kit-est').split('|'); KITSTY[pp[0]] = pp[1]; delete KITIMG[pp[0]]; kitPrep(pp[0]); render(); return; }
    var o = e.target.closest && e.target.closest('[data-kit-open]');
    if (o) { var k = o.getAttribute('data-kit-open'); KITOPEN = KITOPEN === k ? '' : k; if (KITOPEN) kitPrep(k); render(); return; }
    var sh = e.target.closest && e.target.closest('[data-kit-share]');
    if (sh) {
      var im = KITIMG[sh.getAttribute('data-kit-share')]; if (!im) return; var kx0 = kitFind(sh.getAttribute('data-kit-share')); atvDl('kit de stories — ' + (kx0 ? kx0.title : ''));
      kitSalvar(im.files, im.urls, im.urls.map(function (u, i) { return im.base + '-tela-' + (i + 1) + '.png'; }));
      return;
    }
    var cp = e.target.closest && e.target.closest('[data-kit-copy]');
    if (cp) { var x = kitFind(cp.getAttribute('data-kit-copy')); if (x) { kitCopy(kitLegenda(x)); atvDl('legenda do kit de stories (copiou) — ' + x.title); } return; }
    var lk = e.target.closest && e.target.closest('[data-kit-link]');
    if (lk) { kitCopy(lk.getAttribute('data-kit-link')); return; }
    var cf = e.target.closest && e.target.closest('[data-dm2-cfg]');
    if (cf) window.TVS_SRV.req('dm2_cfg', { on: document.getElementById('dm2-on').checked ? '1' : '0', perDay: document.getElementById('dm2-pd').value }).then(function (j) { if (j.ok) { toast('Configurações salvas.'); dm2Load(true); } else toast(j.error || 'Erro.', true); });
  });
  /* ---------- Guia Gastronômico (painel) ---------- */
  var GUP = { d: null, busy: false, err: '', edit: null, q: '' };
  function guiaPLoad(force) {
    if (GUP.busy || (GUP.d && !force) || !(window.TVS_SRV && window.TVS_SRV.on())) return; GUP.busy = true;
    window.TVS_SRV.req('guia_get').then(function (j) { GUP.busy = false; if (j.ok) { GUP.d = j; GUP.err = ''; } else GUP.err = j.error || 'Não foi possível carregar.'; if (ST.tab === 'gastro') render(); }).catch(function () { GUP.busy = false; GUP.err = 'Sem conexão com o servidor.'; if (ST.tab === 'gastro') render(); });
  }
  function brl(v) { return 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
  function gDia(d) { return d ? d.split('-').reverse().join('/') : ''; }
  function guiaForm(it, d) {
    var pc = it.parceiro || {}, cats = d.cats, pr = d.cfg.precos || {}, mo = String(pc.ctMonths || 1), bt = (pc.bonus || {}).tipo || '';
    var opt = function (v, l, cur) { return '<option value="' + esc(v) + '"' + (String(cur) === String(v) ? ' selected' : '') + '>' + esc(l) + '</option>'; };
    return '<section class="pr-card" id="gp-form"><h2 class="sec-title" style="margin-top:0">' + (it.id ? 'Editar restaurante' : 'Novo restaurante') + '</h2><div class="gp-f">' +
      '<label class="full">Nome do restaurante<input id="gp-nome" maxlength="80" value="' + esc(it.nome || '') + '"></label>' +
      '<label>Categoria<select id="gp-cat">' + cats.map(function (c) { return opt(c.k, c.g + ' · ' + c.n, it.cat || 'goiana'); }).join('') + '</select></label>' +
      '<label>Faixa de preço<select id="gp-preco">' + [[0, 'Não informar'], [1, '$ (econômico)'], [2, '$$ (moderado)'], [3, '$$$ (alto)'], [4, '$$$$ (sofisticado)']].map(function (x) { return opt(x[0], x[1], it.preco || 0); }).join('') + '</select></label>' +
      '<label>Bairro<input id="gp-bairro" maxlength="60" value="' + esc(it.bairro || '') + '"></label><label>Cidade<input id="gp-cidade" maxlength="60" value="' + esc(it.cidade || 'Goiânia') + '"></label>' +
      '<label class="full">Endereço<input id="gp-end" maxlength="160" value="' + esc(it.endereco || '') + '"></label>' +
      '<label>WhatsApp<input id="gp-whats" inputmode="tel" value="' + esc(it.whats || '') + '"></label><label>Telefone<input id="gp-tel" inputmode="tel" value="' + esc(it.tel || '') + '"></label>' +
      '<label>Instagram (só o @)<input id="gp-insta" value="' + esc(it.insta || '') + '"></label><label>Site<input id="gp-site" inputmode="url" value="' + esc(it.site || '') + '"></label>' +
      '<label class="full">Horário de funcionamento<input id="gp-hor" maxlength="200" value="' + esc(it.horario || '') + '" placeholder="Ex.: ter a dom, 11h às 15h e 18h às 23h"></label>' +
      '<label class="full">Descrição curta<textarea id="gp-desc" maxlength="600" rows="3">' + esc(it.desc || '') + '</textarea></label>' +
      '<label class="full">Foto (enviada pelo restaurante)<input id="gp-foto" type="file" accept="image/*">' + (it.foto ? '<small>Já tem foto. Envie outra só se quiser trocar.</small>' : '') + '</label>' +
      '<label class="full check" style="display:flex;gap:8px;align-items:center;color:var(--text)"><input type="checkbox" id="gp-par"' + (pc.on ? ' checked' : '') + '> Parceiro pago (entra no TOP ' + (d.cfg.vagas || 10) + ')</label>' +
      '<div class="full gp-f" id="gp-ct"' + (pc.on ? '' : ' hidden') + '>' +
        '<label>Cliente que contratou<input id="gp-cli" maxlength="80" value="' + esc(pc.cliente || it.nome || '') + '"></label>' +
        '<label>Início do contrato<input id="gp-ini" type="date" value="' + esc(pc.ctStart || d.hoje) + '"></label>' +
        '<label>Tempo<select id="gp-mo">' + ['1', '2', '3', '6', '12'].map(function (m) { return opt(m, m + (m === '1' ? ' mês' : ' meses') + ' · ' + brl(pr[m]), mo); }).join('') + '</select></label>' +
        '<label>Valor do contrato (R$)<input id="gp-val" inputmode="decimal" value="' + esc(pc.valor != null ? pc.valor : (pr[mo] || '')) + '"></label>' +
        '<label>Bônus<select id="gp-bt">' + opt('', 'Sem bônus', bt) + opt('cortesia', 'Cortesia total (sem cobrança)', bt) + opt('meses', 'Meses extras grátis', bt) + '</select></label>' +
        '<label id="gp-bml"' + (bt === 'meses' ? '' : ' hidden') + '>Meses extras<input id="gp-bm" type="number" min="1" max="12" value="' + esc((pc.bonus || {}).meses || 1) + '"></label>' +
        '<label class="full">Observações (só no painel)<textarea id="gp-obs" maxlength="500" rows="2">' + esc(pc.obs || '') + '</textarea></label></div>' +
      '</div><div class="pk-acts" style="margin-top:12px"><button class="btn btn-primary" type="button" data-gp="salvar">Salvar</button><button class="btn btn-ghost" type="button" data-gp="cancelar">Cancelar</button></div></section>';
  }
  function renderGuia() {
    var srvOn = window.TVS_SRV && window.TVS_SRV.on(); if (srvOn) guiaPLoad();
    var d = GUP.d || { cfg: { precos: {}, vagas: 10 }, cats: [], itens: [], top: [], fila: [], log: [], hoje: '' };
    var byId = {}; d.itens.forEach(function (x) { byId[x.id] = x; }); var cn = {}; d.cats.forEach(function (c) { cn[c.k] = c.n; });
    var vence = d.itens.filter(function (x) { if (!x.ativo || !x.fim) return false; var dias = (new Date(x.fim) - new Date(d.hoje)) / 86400000; return dias <= 5 && (x.parceiro || {}).visto !== x.fim; });
    var venc = d.itens.filter(function (x) { return (x.parceiro || {}).on && !x.ativo && x.fim && x.fim < d.hoje && (x.parceiro || {}).visto !== x.fim; });
    var ctTxt = function (x) { var pc = x.parceiro || {}; return 'Contrato até ' + gDia(x.fim) + ' · ' + ((pc.bonus || {}).tipo === 'cortesia' ? 'cortesia' : brl(pc.valor)) + ((pc.bonus || {}).tipo === 'meses' ? ' · +' + pc.bonus.meses + ' mês(es) de bônus' : '') + (pc.cliente ? ' · ' + esc(pc.cliente) : ''); };
    var row = function (x, pos) { return '<div class="gp-row">' + (pos ? '<span class="gp-pos">' + pos + '</span>' : '') + '<div class="t"><b>' + esc(x.nome) + (x.oculto ? ' <span class="pr-tag">escondido</span>' : '') + '</b><small>' + esc(cn[x.cat] || '') + ' · ' + esc([x.bairro, x.cidade].filter(Boolean).join(', ')) + '</small>' + ((x.parceiro || {}).on ? '<small>' + ctTxt(x) + '</small>' : '') + '</div><div class="b">' +
      (pos ? '<button class="icon-btn" data-gpa="subir" data-id="' + x.id + '" aria-label="Subir">↑</button><button class="icon-btn" data-gpa="descer" data-id="' + x.id + '" aria-label="Descer">↓</button><button class="btn btn-ghost" type="button" data-gpdf="' + x.id + '">Proposta PDF</button>' : '') +
      '<button class="btn btn-ghost" type="button" data-gp="editar" data-id="' + x.id + '">Editar</button></div></div>'; };
    var grp = function (h, a, b) { return '<p class="rd-team-h">' + h + '</p><div class="rd-team">' + AG.slice(GU0 + a, GU0 + b).map(function (x, k) { return agentCard(x, GU0 + a + k); }).join('') + '</div>'; };
    var q = GUP.q.toLowerCase(), lista = d.itens.filter(function (x) { return !q || (x.nome + ' ' + x.bairro + ' ' + x.cidade).toLowerCase().indexOf(q) > -1; }).sort(function (a, b) { return (b.upd || 0) - (a.upd || 0); });
//<fora>
    return PR_CSS + '<section class="pr-hero gu-hero"><div class="pr-kick"><span class="pr-24"><i></i>24 horas</span><span class="pr-tag">Goiânia primeiro</span><span class="pr-tag">Interior</span><span class="pr-tag">TOP ' + (d.cfg.vagas || 10) + ' de parceiros</span></div>' +
      '<h1>Guia Gastronômico</h1><p>7 agentes de IA cadastram e atualizam os restaurantes de Goiânia e do interior, sempre com dados do canal oficial de cada casa. A lista geral é gratuita; o TOP ' + (d.cfg.vagas || 10) + ' é o espaço vendido para restaurantes parceiros, com o selo “Parceiro”. O Guia não publica matérias no portal.</p></section>' +
//</fora>
//=equipe:     return PR_CSS + '<section class="pr-hero gu-hero"><h1>Guia Gastronômico</h1></section>' +
      (!srvOn ? '<span class="rd-flag">Prévia: os dados reais aparecem quando o painel está ligado ao servidor.</span>' : GUP.err ? '<span class="rd-flag">' + esc(GUP.err) + '</span>' : !GUP.d ? '<span class="rd-flag">Carregando o guia…</span>' : '') +
      '<div class="rd-top"><div class="rd-stat"><b>' + d.itens.length + '</b><span>restaurantes no guia</span></div><div class="rd-stat"><b>' + d.top.length + '/' + (d.cfg.vagas || 10) + '</b><span>vagas do TOP ocupadas</span></div><div class="rd-stat"><b>' + d.fila.length + '</b><span>na fila de espera</span></div><div class="rd-stat"><b>' + vence.length + '</b><span>vencem em até 5 dias</span></div></div>' +
      vence.concat(venc).map(function (x) { return '<div class="gp-alert"><b>' + esc(x.nome) + '</b>: ' + (x.ativo ? 'o contrato vence em ' + gDia(x.fim) : 'o contrato venceu em ' + gDia(x.fim) + ' e o restaurante saiu do TOP') + '.<div class="kit-acts">' + ['1', '3', '6', '12'].map(function (m) { return '<button class="btn btn-primary" type="button" data-gpa="renovar' + m + '" data-id="' + x.id + '">Renovar ' + m + (m === '1' ? ' mês' : ' meses') + '</button>'; }).join('') + '<button class="btn btn-ghost" type="button" data-gpa="visto" data-id="' + x.id + '">Já vi</button></div></div>'; }).join('') +
      (GUP.edit ? guiaForm(GUP.edit, d) : '<p style="margin:14px 0"><button class="btn btn-primary" type="button" data-gp="novo">Cadastrar restaurante</button> <a class="btn btn-ghost" href="/#guia" target="_blank" rel="noopener">Ver no site</a></p>') +
      '<section class="rd-sec"><h2 class="sec-title">TOP ' + (d.cfg.vagas || 10) + ' · restaurantes parceiros</h2><div class="pr-card">' + (d.top.length ? d.top.map(function (id, i) { return row(byId[id], i + 1); }).join('') : '<p class="muted">Nenhum parceiro com contrato em vigor. Para vender um espaço, cadastre o restaurante e marque “Parceiro pago”.</p>') +
        (d.fila.length ? '<p class="rd-team-h" style="margin-top:12px">Fila de espera (TOP cheio)</p>' + d.fila.map(function (id, i) { return row(byId[id], d.top.length + i + 1); }).join('') : '') + '</div></section>' +
      '<section class="rd-sec"><h2 class="sec-title">Todos os restaurantes (' + d.itens.length + ')</h2><div class="pr-card"><input id="gp-q" class="lv-in" type="search" placeholder="Buscar por nome, bairro ou cidade" value="' + esc(GUP.q) + '" style="width:100%;margin-bottom:8px">' +
        (lista.length ? lista.slice(0, 200).map(function (x) { return '<div class="gp-row"><div class="t"><b>' + esc(x.nome) + (x.oculto ? ' <span class="pr-tag">escondido</span>' : '') + ((x.parceiro || {}).on ? ' <span class="pr-tag">parceiro</span>' : '') + '</b><small>' + esc(cn[x.cat] || '') + ' · ' + esc([x.bairro, x.cidade].filter(Boolean).join(', ')) + ' · ' + (x.por === 'painel' ? 'editado no painel' : 'cadastrado pela equipe') + (x.fonte ? ' · <a href="' + esc(x.fonte) + '" target="_blank" rel="noopener">fonte</a>' : '') + '</small></div><div class="b"><button class="btn btn-ghost" type="button" data-gp="editar" data-id="' + x.id + '">Editar</button><button class="icon-btn" type="button" data-gpa="ocultar" data-id="' + x.id + '" aria-label="Esconder ou mostrar no site">' + (x.oculto ? '👁' : '⦸') + '</button><button class="icon-btn danger" type="button" data-gpa="excluir" data-id="' + x.id + '" aria-label="Excluir">' + ico('trash') + '</button></div></div>'; }).join('') : '<p class="muted">A equipe começa a cadastrar os restaurantes nas próximas horas.</p>') + '</div></section>' +
      (isOwner() ? '<section class="rd-sec"><h2 class="sec-title">Tabela de preços do TOP ' + (d.cfg.vagas || 10) + '</h2><div class="pr-card"><div class="gp-f">' + ['1', '2', '3', '6', '12'].map(function (m) { return '<label>' + m + (m === '1' ? ' mês' : ' meses') + ' (R$)<input id="gp-pr' + m + '" inputmode="decimal" value="' + esc((d.cfg.precos || {})[m] || '') + '"></label>'; }).join('') + '<label>Vagas no TOP<input id="gp-vagas" type="number" min="1" max="30" value="' + (d.cfg.vagas || 10) + '"></label></div><div class="pk-acts" style="margin-top:10px"><button class="btn btn-primary" type="button" data-gp="precos">Salvar tabela</button></div></div></section>' : '') +
//<fora>
      '<div class="rd-grid"><section><h2 class="sec-title" style="margin-top:0">Equipe do Guia</h2><div id="gu-team">' + grp('Comando · 1 agente', 0, 1) + grp('Pesquisa e checagem · 3 agentes', 1, 4) + grp('Fichas, comercial e atualização · 3 agentes', 4, 7) + '</div></section>' +
      '<aside class="rd-feed"><h2>Atividade do Guia</h2><div class="rd-list">' + (d.log.length ? d.log.slice(0, 30).map(function (e) { return feedRow({ t: new Date(e.t * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }), i: GU0 + Math.max(0, Math.min(6, e.ag || 0)), m: esc(e.m), c: 'ok' }); }).join('') : '<p class="muted" style="padding:12px">A equipe começa nas próximas horas.</p>') + '</div></aside></div>' +
//</fora>
//<fora>
      '<section class="rd-sec"><details class="rd-man"><summary>Regras do Guia Gastronômico</summary><ul><li>Dados só do canal oficial de cada restaurante (site, perfil oficial, página oficial de delivery). Nada inventado.</li><li>Sem notas, avaliações ou comentários de clientes: o guia informa, não avalia.</li><li>TOP ' + (d.cfg.vagas || 10) + ' é espaço pago, sempre com o selo “Parceiro” e o aviso de que a lista geral não é um ranking.</li><li>Fotos só as enviadas pelo próprio restaurante.</li><li>Restaurantes editados aqui no painel não são alterados pelos agentes.</li></ul></details></section>';
//</fora>
//=equipe:       '';
  }
  function guiaLer() {
    var v = function (id) { var e = document.getElementById(id); return e ? e.value : ''; };
    return { id: (GUP.edit || {}).id || '', nome: v('gp-nome'), cat: v('gp-cat'), preco: v('gp-preco'), bairro: v('gp-bairro'), cidade: v('gp-cidade'), endereco: v('gp-end'), whats: v('gp-whats'), tel: v('gp-tel'), insta: v('gp-insta'), site: v('gp-site'), horario: v('gp-hor'), desc: v('gp-desc'), foto: (GUP.edit || {}).foto || '',
      parceiro: { on: (document.getElementById('gp-par') || {}).checked, cliente: v('gp-cli'), ctStart: v('gp-ini'), ctMonths: v('gp-mo'), valor: v('gp-val'), bonus: { tipo: v('gp-bt'), meses: v('gp-bm') }, obs: v('gp-obs') } };
  }
  function guiaPDF(x, d) {
    var W = 595, H = 842, M = 56, cv = document.createElement('canvas').getContext('2d'), ops = [], y = H - M;
    var WIN = { 0x20AC: 128, 0x2026: 133, 0x2022: 149, 0x2018: 145, 0x2019: 146, 0x201C: 147, 0x201D: 148, 0x2013: 150, 0x2014: 151 };
    var enc = function (t) { var o = ''; for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i), b = c < 256 ? c : WIN[c]; if (b == null) continue; var ch = String.fromCharCode(b); o += ch === '(' || ch === ')' || ch === '\\' ? '\\' + ch : ch; } return o; };
    var meas = function (t, sz, b) { cv.font = (b ? 'bold ' : '') + sz + 'px Helvetica, Arial'; return cv.measureText(t).width; };
    var para = function (t, sz, b, c) { var ws = String(t).split(/\s+/), l = '', out = []; ws.forEach(function (w) { var tt = l ? l + ' ' + w : w; if (meas(tt, sz, b) > W - 2 * M && l) { out.push(l); l = w; } else l = tt; }); out.push(l); out.forEach(function (ln) { y -= sz * 1.4; ops.push((c || '0.1 0.1 0.12') + ' rg BT /' + (b ? 'F2' : 'F1') + ' ' + sz + ' Tf ' + M + ' ' + y.toFixed(1) + ' Td (' + enc(ln) + ') Tj ET'); }); };
    var gap = function (h) { y -= h; };
    var pc = x.parceiro || {}, b = pc.bonus || {}, OR = '1 0.48 0', GR = '0.42 0.43 0.47';
    para('TELEVISÃO STUDIO · GUIA GASTRONÔMICO', 10, true, OR); para('Proposta comercial · TOP ' + (d.cfg.vagas || 10) + ' de restaurantes parceiros', 9, false, GR);
    gap(10); para(x.nome, 22, true); para([x.bairro, x.cidade].filter(Boolean).join(', '), 11, false, GR);
    gap(14); ops.push(OR + ' rg ' + M + ' ' + y.toFixed(1) + ' ' + (W - 2 * M) + ' 2 re f'); gap(14);
    para('O que está incluído', 13, true); gap(2);
    ['Posição no TOP ' + (d.cfg.vagas || 10) + ' do Guia Gastronômico do portal Televisão Studio, com o selo “Parceiro”.', 'Ficha completa: foto enviada pelo restaurante, descrição, endereço com mapa, horário, faixa de preço e botões de WhatsApp, telefone, Instagram e site.', 'Destaque na busca e nos filtros por categoria do guia.', 'Renovação simples ao fim do contrato, com aviso 5 dias antes do vencimento.'].forEach(function (t) { para('• ' + t, 11); });
    gap(12); para('Condições', 13, true); gap(2);
    para('Período: ' + gDia(pc.ctStart) + ' a ' + gDia(x.fim || '') + ' (' + pc.ctMonths + (+pc.ctMonths === 1 ? ' mês' : ' meses') + (b.tipo === 'meses' ? ' + ' + b.meses + ' de bônus' : '') + ')', 11);
    if (b.tipo === 'cortesia') { para('Valor da tabela: ' + brl((d.cfg.precos || {})[String(pc.ctMonths)] || pc.valor), 11, false, GR); para('BÔNUS: cortesia total · R$ 0', 13, true, OR); }
    else { para('Investimento: ' + brl(pc.valor), 13, true); if (b.tipo === 'meses') para('BÔNUS: ' + b.meses + ' mês(es) extra(s) grátis', 11, true, OR); }
    gap(12); para('Tabela de referência', 13, true); gap(2);
    ['1', '2', '3', '6', '12'].forEach(function (m) { para(m + (m === '1' ? ' mês' : ' meses') + ': ' + brl((d.cfg.precos || {})[m]), 11); });
    gap(16); para('Televisão Studio · Rua 10, nº 250, Qd. B-6, Lt. 5/9, 2º andar, Sala 202, Ed. Trade Center, Setor Oeste, Goiânia - GO · portaltelevisaostudio.com.br', 9, false, GR);
    var st = ops.join('\n'), objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [5 0 R] /Count 1 >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents 6 0 R >>', '<< /Length ' + st.length + ' >>\nstream\n' + st + '\nendstream'];
    var out = '%PDF-1.4\n', offs = []; objs.forEach(function (o, i) { offs.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    var xr = out.length; out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + offs.map(function (o) { return ('0000000000' + o).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF';
    var by = new Uint8Array(out.length); for (var i = 0; i < out.length; i++) by[i] = out.charCodeAt(i) & 255;
    return new File([by], 'proposta-guia-' + tvpSlug(x.nome) + '.pdf', { type: 'application/pdf' });
  }
  function guiaSalvar() {
    var o = guiaLer(); if (!o.nome.trim()) { toast('Informe o nome do restaurante.', true); return; }
    var f = (document.getElementById('gp-foto') || {}).files; f = f && f[0];
    var up = f ? window.TVS_SRV.req('upload', { file: f }).then(function (j) { if (!j.ok) throw new Error(j.error || 'Não foi possível enviar a foto.'); o.foto = j.path; }) : Promise.resolve();
    up.then(function () { return window.TVS_SRV.req('guia_save', { data: JSON.stringify(o) }); }).then(function (j) { if (!j.ok) throw new Error(j.error || 'Erro ao salvar.'); toast('Restaurante salvo no guia.'); GUP.edit = null; guiaPLoad(true); })
      .catch(function (er) { toast(er.message || 'Erro ao salvar.', true); });
  }
  document.addEventListener('click', function (e) {
    if (ST.tab !== 'gastro') return;
    var b = e.target.closest && e.target.closest('[data-gp],[data-gpa],[data-gpdf]'); if (!b) return;
    var d = GUP.d; if (!d) return;
    if (b.hasAttribute('data-gpdf')) { var x = d.itens.filter(function (i) { return i.id === b.getAttribute('data-gpdf'); })[0]; if (!x) return; atvDl('proposta PDF do Guia Gastronômico — ' + x.nome); var file = guiaPDF(x, d); if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: 'Proposta · ' + x.nome }).catch(function () {}); else { var u = URL.createObjectURL(file), a = document.createElement('a'); a.href = u; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); } return; }
    var g = b.getAttribute('data-gp');
    if (g === 'novo') { GUP.edit = { cidade: 'Goiânia', parceiro: {} }; render(); setTimeout(function () { var f = document.getElementById('gp-form'); if (f) f.scrollIntoView({ behavior: 'smooth' }); }, 50); return; }
    if (g === 'editar') { GUP.edit = JSON.parse(JSON.stringify(d.itens.filter(function (i) { return i.id === b.getAttribute('data-id'); })[0] || null)); render(); setTimeout(function () { var f = document.getElementById('gp-form'); if (f) f.scrollIntoView({ behavior: 'smooth' }); }, 50); return; }
    if (g === 'cancelar') { GUP.edit = null; render(); return; }
    if (g === 'salvar') { guiaSalvar(); return; }
    if (g === 'precos') { var pr = {}; ['1', '2', '3', '6', '12'].forEach(function (m) { pr[m] = (document.getElementById('gp-pr' + m) || {}).value; }); window.TVS_SRV.req('guia_cfg', { data: JSON.stringify({ precos: pr, vagas: (document.getElementById('gp-vagas') || {}).value }) }).then(function (j) { toast(j.ok ? 'Tabela salva.' : (j.error || 'Erro.'), !j.ok); guiaPLoad(true); }); return; }
    var a = b.getAttribute('data-gpa');
    if (a) { if (a === 'excluir' && !twoTap(b, 'Toque de novo para excluir')) return; window.TVS_SRV.req('guia_acao', { id: b.getAttribute('data-id'), acao: a }).then(function (j) { toast(j.ok ? j.msg : (j.error || 'Erro.'), !j.ok); guiaPLoad(true); }); }
  });
  document.addEventListener('change', function (e) {
    if (ST.tab !== 'gastro' || !GUP.d) return;
    if (e.target.id === 'gp-par') { var c = document.getElementById('gp-ct'); if (c) c.hidden = !e.target.checked; }
    if (e.target.id === 'gp-mo') { var v = document.getElementById('gp-val'); if (v) v.value = (GUP.d.cfg.precos || {})[e.target.value] || ''; }
    if (e.target.id === 'gp-bt') { var l = document.getElementById('gp-bml'); if (l) l.hidden = e.target.value !== 'meses'; }
  });
  document.addEventListener('input', function (e) {
    if (ST.tab === 'gastro' && e.target.id === 'gp-q') { GUP.q = e.target.value; var q = GUP.q.toLowerCase(); e.target.closest('.pr-card').querySelectorAll('.gp-row').forEach(function (r) { r.hidden = !!q && r.textContent.toLowerCase().indexOf(q) < 0; }); }
  });

  /* ---------- Agenda Cultural (painel) ---------- */
  var CUP = { d: null, busy: false, err: '', edit: null };
  var CUL_TP = [['teatro', 'Teatro'], ['musica', 'Música'], ['danca', 'Dança'], ['exposicao', 'Exposição'], ['cinema', 'Cinema'], ['festival', 'Festival'], ['literatura', 'Literatura'], ['feira', 'Feira'], ['tradicional', 'Festa tradicional'], ['infantil', 'Infantil'], ['outros', 'Outros']];
  function culPLoad(force) {
    if (CUP.busy || (CUP.d && !force) || !(window.TVS_SRV && window.TVS_SRV.on())) return; CUP.busy = true;
    window.TVS_SRV.req('cul_get').then(function (j) { CUP.busy = false; if (j.ok) { CUP.d = j; CUP.err = ''; } else CUP.err = j.error || 'Não foi possível carregar.'; if (ST.tab === 'cultura') render(); }).catch(function () { CUP.busy = false; CUP.err = 'Sem conexão com o servidor.'; if (ST.tab === 'cultura') render(); });
  }

  /* ---------- Atividade da equipe (só o dono): o que os colaboradores fizeram no painel ---------- */
  var ATV = { d: null, busy: false, err: '', u: '', dias: 7 };
  function atvLoad(force) {
    if (ATV.busy || (ATV.d && !force) || !(window.TVS_SRV && window.TVS_SRV.on())) return;
    ATV.busy = true;
    window.TVS_SRV.req('atv_get', { dias: ATV.dias, u: ATV.u }).then(function (j) { ATV.busy = false; if (j.ok) { ATV.d = j; ATV.err = ''; } else ATV.err = j.error || 'Não foi possível carregar.'; if (ST.tab === 'atividade') render(); })
      .catch(function () { ATV.busy = false; ATV.err = 'Sem conexão com o servidor.'; if (ST.tab === 'atividade') render(); });
  }
  var ATV_TP = { entrou: 'Entrou', publicou: 'Publicou', editou: 'Editou', apagou: 'Apagou', recusou: 'Recusou', descartou: 'Fila', rascunho: 'Rascunho', alterou: 'Alterou', config: 'Configuração', download: 'Download', guia: 'Guia', agenda: 'Agenda', pauta: 'Pauta', arquivo: 'Arquivo', massa: 'Em massa' };
  /* ---------- RESUMO: matérias publicadas por departamento, com os títulos; prévia durante o dia e calendário dos dias anteriores ---------- */
  IC.calendar = '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>';
  IC.download = '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>';
  var RSM = { d: null, data: {}, busy: false, err: '' };
  var RSM_ORD = ['rd', 'bm', 'sj', 'pr', 'dm2', 'sb', 'fm', 'pl', 'cul', 'pub'], RSM_GRADE = ['rd', 'bm', 'sj', 'pr', 'dm2', 'sb', 'fm'];
  var RSM_COR = { rd: '#ff7a00', bm: '#4dc3ff', sj: '#ffb300', pr: '#2fdc8f', dm2: '#7c5cff', sb: '#19c37d', fm: '#ff2d87', pl: '#ff3d00', cul: '#ff4d9a', pub: '#c9cbd1' };
  var MES_L = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], SEM_L = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  function rsmDiaLongo(iso) { var a = iso.split('-').map(Number), dt = new Date(a[0], a[1] - 1, a[2]); return SEM_L[dt.getDay()].replace(/^./, function (c) { return c.toUpperCase(); }) + ', ' + a[2] + ' de ' + MES_L[a[1] - 1] + ' de ' + a[0]; }
  function rsmHora(t) { return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Sao_Paulo' }).format(new Date(t * 1000)); }
  function rsmMove(iso, n) { var a = iso.split('-').map(Number), dt = new Date(a[0], a[1] - 1, a[2] + n); return dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2) + '-' + ('0' + dt.getDate()).slice(-2); }
  function rsmLoad(d, force) {
    var k = d || 'hoje', c = RSM.data[k];
    if (RSM.busy || !(window.TVS_SRV && window.TVS_SRV.on())) return;
    if (c && !force && (c.fechado || Date.now() - c._at < 60000)) return;
    RSM.busy = true;
    window.TVS_SRV.req('resumo_dia', d ? { d: d } : {}).then(function (j) { RSM.busy = false; if (j.ok) { j._at = Date.now(); RSM.data[k] = j; RSM.err = ''; } else RSM.err = j.error || 'Não foi possível carregar o resumo.'; if (ST.tab === 'resumo') render(); })
      .catch(function () { RSM.busy = false; RSM.err = 'Sem conexão. Tente de novo.'; if (ST.tab === 'resumo') render(); });
  }
  setInterval(function () { if (ST.tab === 'resumo' && !RSM.d && !document.getElementById('adm').hidden) rsmLoad(null, true); }, 60000); // a prévia do dia se atualiza sozinha
  function renderResumo() {
    rsmLoad(RSM.d);
    var j = RSM.data[RSM.d || 'hoje'];
    if (!(window.TVS_SRV && window.TVS_SRV.on())) return '<div class="empty"><strong>Resumo</strong>O resumo aparece quando o painel está ligado ao servidor.</div>';
    if (!j) return '<div class="rs"><div class="empty"><strong>' + (RSM.err ? esc(RSM.err) : 'Carregando o resumo…') + '</strong></div></div>';
    var dia = j.dia, ehHoje = dia === j.hoje;
    var nav = '<div class="rs-nav"><button type="button" class="icon-btn" data-rs-dia="' + rsmMove(dia, -1) + '"' + (dia <= j.desde ? ' disabled' : '') + ' aria-label="Dia anterior">‹</button>' +
      '<label class="rs-cal">' + ico('calendar') + '<input type="date" id="rs-date" value="' + dia + '" min="' + j.desde + '" max="' + j.hoje + '" aria-label="Escolher a data do resumo"></label>' +
      '<button type="button" class="icon-btn" data-rs-dia="' + rsmMove(dia, 1) + '"' + (ehHoje ? ' disabled' : '') + ' aria-label="Próximo dia">›</button>' +
      (ehHoje ? '' : '<button type="button" class="btn btn-ghost" data-rs-dia="hoje">Hoje</button>') + '</div>';
    var selo = j.fechado ? '<span class="rs-selo ok">✓ Resumo fechado</span>' : '<span class="rs-selo prev"><i></i>Prévia · em andamento</span>';
    var kp = function (n, v, e) { return '<div class="rs-kp"><span>' + n + '</span><strong>' + v + '</strong>' + (e ? '<em>' + e + '</em>' : '') + '</div>'; };
    var cards = RSM_ORD.map(function (k) {
      var g = j.deps[k]; if (!g) return '';
      var grade = RSM_GRADE.indexOf(k) > -1; if ((!grade || !g.meta) && !g.n) return '';
      var pct = grade && g.meta ? Math.min(100, Math.round(g.n / g.meta * 100)) : 100, falta = grade && g.meta ? Math.max(0, g.meta - g.n) : 0;
      return '<section class="rs-card" style="--c:' + RSM_COR[k] + '"><div class="rs-ch"><h3>' + esc(g.nome) + '</h3><span class="rs-n"><b>' + g.n + '</b>' + (grade && g.meta ? ' de ' + g.meta : g.n === 1 ? ' matéria' : ' matérias') + '</span></div>' +
        (grade && g.meta ? '<div class="rs-bar"><i style="width:' + pct + '%"></i></div>' : '') +
        (g.itens.length ? '<ol class="rs-list">' + g.itens.map(function (x) { return '<li><a href="' + esc(x.url) + '" target="_blank" rel="noopener"><b>' + rsmHora(x.at) + '</b><span>' + esc(x.t) + '<small>' + esc(x.edicao || '') + '</small></span></a></li>'; }).join('') + '</ol>' : '<p class="rs-vazio">Nenhuma matéria publicada' + (ehHoje && !j.fechado ? ' ainda' : '') + '.</p>') +
        (falta && (j.fechado || !ehHoje) ? '<p class="rs-falta">Faltou ' + falta + ' matéria' + (falta > 1 ? 's' : '') + ' para a meta do dia.</p>' : falta && ehHoje ? '<p class="rs-falta prev">Ainda faltam ' + falta + ' na grade de hoje.</p>' : '') + '</section>';
    }).join('');
    return RSM_CSS + '<div class="rs">' +
      '<section class="rs-hero"><span class="kicker">Resumo das publicações</span><h1>' + esc(rsmDiaLongo(dia)) + '</h1>' + selo +
        '<p>' + (j.fechado ? 'Todas as matérias que foram ao ar neste dia, por departamento.' : 'Prévia do dia: o resumo é fechado quando a última publicação da grade vai ao ar. Atualiza sozinho a cada minuto.') + '</p>' + nav + '</section>' +
      '<div class="rs-k">' + kp('Matérias publicadas', j.total, 'no dia') + kp('Grade cumprida', j.grade + ' de ' + j.metaGrade, 'meta dos departamentos') + kp('Última publicação', j.ultima ? rsmHora(j.ultima) : '—', '') + '</div>' +
      '<div class="rs-acts"><button type="button" class="btn btn-primary" data-rs-pdf' + (j.total ? '' : ' disabled') + '>' + ico('download') + 'Baixar resumo (PDF)</button></div>' +
      '<div class="rs-grid">' + cards + '</div></div>';
  }
  var RSM_CSS = '<style>.rs{max-width:980px}.rs-hero{background:linear-gradient(135deg,rgba(255,122,0,.2),rgba(255,61,0,.05) 55%,var(--surface-2));border:1px solid rgba(255,122,0,.4);border-radius:24px;padding:20px;margin-bottom:14px}' +
    '.rs-hero .kicker{font:800 12px var(--body);letter-spacing:.14em;text-transform:uppercase;color:var(--o1)}.rs-hero h1{font-size:clamp(22px,5vw,30px);margin:6px 0 10px;line-height:1.15}.rs-hero p{color:var(--muted);font-size:14px;margin:10px 0 0}' +
    '.rs-selo{display:inline-flex;align-items:center;gap:8px;border-radius:999px;padding:5px 12px;font:800 12px var(--body);letter-spacing:.04em}.rs-selo.ok{background:rgba(62,207,142,.16);color:#3ecf8e}.rs-selo.prev{background:rgba(255,122,0,.18);color:var(--o1)}' +
    '.rs-selo i{width:8px;height:8px;border-radius:50%;background:currentColor;animation:rsp 1.4s infinite}@keyframes rsp{50%{opacity:.25}}' +
    '.rs-nav{display:flex;align-items:center;gap:8px;margin-top:14px;flex-wrap:wrap}.rs-nav .icon-btn{font-size:22px;line-height:1}.rs-nav .icon-btn[disabled]{opacity:.3}' +
    '.rs-cal{display:flex;align-items:center;gap:8px;background:var(--surface);border:1px solid var(--line-2);border-radius:12px;padding:6px 10px}.rs-cal svg{width:18px;height:18px;color:var(--o1);fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round}.rs-cal input{background:none;border:0;color:var(--text);font:700 15px var(--body);color-scheme:dark;min-height:30px}' +
    '.rs-k{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:12px}.rs-kp{background:var(--surface-2);border:1px solid var(--line);border-radius:16px;padding:12px}.rs-kp span{display:block;font-size:12px;color:var(--muted)}.rs-kp strong{display:block;font-size:24px;margin-top:2px}.rs-kp em{font-style:normal;font-size:11px;color:var(--dim)}' +
    '.rs-acts{margin-bottom:14px}.rs-acts svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}.rs-grid{display:grid;gap:12px}@media(min-width:900px){.rs-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}' +
    '.rs-card{background:var(--surface-2);border:1px solid var(--line);border-top:3px solid var(--c);border-radius:18px;padding:16px;min-width:0}.rs-ch{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.rs-ch h3{margin:0;font-size:17px}.rs-n{color:var(--muted);font-size:13px;white-space:nowrap}.rs-n b{color:var(--c);font-size:22px}' +
    '.rs-bar{height:6px;border-radius:99px;background:rgba(255,255,255,.08);margin:10px 0 4px;overflow:hidden}.rs-bar i{display:block;height:100%;background:var(--c);border-radius:99px}' +
    '.rs-list{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:2px}.rs-list a{display:flex;gap:12px;padding:9px 6px;border-radius:10px;color:var(--text);text-decoration:none}.rs-list a:hover{background:rgba(255,255,255,.04)}' +
    '.rs-list b{flex:none;color:var(--c);font-size:13px;min-width:42px;padding-top:1px}.rs-list span{font-size:14px;line-height:1.35;font-weight:600}.rs-list small{display:block;font-weight:600;font-size:11px;color:var(--dim);margin-top:2px}' +
    '.rs-vazio,.rs-falta{font-size:13px;color:var(--muted);margin:10px 0 0}.rs-falta{color:#ff6b5b;font-weight:700}.rs-falta.prev{color:var(--o1)}@media(max-width:520px){.rs-k{grid-template-columns:repeat(3,minmax(0,1fr))}.rs-kp strong{font-size:19px}}</style>';
  /* PDF do resumo: páginas A4 com o visual do portal */
  function rsmQuebra(t, max) { var w = String(t).split(/\s+/), L = [], c = ''; w.forEach(function (x) { if ((c + ' ' + x).trim().length > max) { if (c) L.push(c); c = x; } else c = (c + ' ' + x).trim(); }); if (c) L.push(c); return L; }
  function rsmPages(j) {
    var X = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    var linhas = []; // [tipo, dados]
    RSM_ORD.forEach(function (k) {
      var g = j.deps[k]; if (!g) return; var grade = RSM_GRADE.indexOf(k) > -1; if ((!grade || !g.meta) && !g.n) return;
      linhas.push(['dep', { nome: g.nome, n: g.n, meta: grade ? g.meta : null, cor: RSM_COR[k] }]);
      if (!g.itens.length) linhas.push(['vazio', {}]);
      g.itens.forEach(function (x) { rsmQuebra(x.t, 74).forEach(function (l, i) { linhas.push(['item', { h: i ? '' : rsmHora(x.at), t: l, ed: i ? '' : x.edicao || '', cor: RSM_COR[k], first: !i }]); }); });
      linhas.push(['gap', {}]);
    });
    var pages = [], cur = [], y0 = 250, yMax = 790, y = y0, alt = { dep: 30, item: 15, vazio: 18, gap: 12 };
    linhas.forEach(function (l) { var h = alt[l[0]]; if (y + h > yMax && cur.length) { pages.push(cur); cur = []; y = 70; } cur.push(l); y += h; });
    if (cur.length) pages.push(cur);
    return pages.map(function (ls, pi) {
      var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 595 842" width="1240" height="1754"><rect width="595" height="842" fill="#08080a"/>' +
        '<rect width="595" height="6" fill="#ff7a00"/>', y = 70;
      if (pi === 0) {
        y = 250;
        s += '<text x="40" y="58" font-family="Arial Black, Arial, sans-serif" font-size="11" letter-spacing="4" fill="#c9cbd1">TELEVISÃO</text><text x="40" y="84" font-family="Arial Black, Arial, sans-serif" font-size="26" fill="#ffffff">Studio</text>' +
          '<text x="555" y="58" text-anchor="end" font-family="Arial, sans-serif" font-size="10" fill="#8b8d94">portaltelevisaostudio.com.br</text>' +
          '<text x="40" y="128" font-family="Arial, sans-serif" font-size="11" font-weight="700" letter-spacing="2" fill="#ffb300">RESUMO DAS PUBLICAÇÕES</text>' +
          '<text x="40" y="154" font-family="Arial, sans-serif" font-size="20" font-weight="700" fill="#ffffff">' + X(rsmDiaLongo(j.dia)) + '</text>' +
          '<text x="40" y="174" font-family="Arial, sans-serif" font-size="10" fill="' + (j.fechado ? '#3ecf8e' : '#ff9a3d') + '">' + (j.fechado ? '✓ Resumo fechado' : 'Prévia · gerada às ' + rsmHora(Date.now() / 1000) + ', antes do fechamento do dia') + '</text>';
        [['Matérias publicadas', String(j.total)], ['Grade cumprida', j.grade + ' de ' + j.metaGrade], ['Última publicação', j.ultima ? rsmHora(j.ultima) : '—']].forEach(function (k, i) {
          var x = 40 + i * 175; s += '<rect x="' + x + '" y="188" width="165" height="44" rx="8" fill="#151518" stroke="#26262b"/><text x="' + (x + 10) + '" y="204" font-family="Arial, sans-serif" font-size="8.5" fill="#8b8d94">' + k[0] + '</text><text x="' + (x + 10) + '" y="224" font-family="Arial, sans-serif" font-size="15" font-weight="700" fill="#fff">' + X(k[1]) + '</text>';
        });
      }
      ls.forEach(function (l) {
        var d = l[1];
        if (l[0] === 'dep') { s += '<rect x="40" y="' + (y + 4) + '" width="4" height="18" fill="' + d.cor + '"/><text x="52" y="' + (y + 18) + '" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#fff">' + X(d.nome) + '</text><text x="555" y="' + (y + 18) + '" text-anchor="end" font-family="Arial, sans-serif" font-size="11" font-weight="700" fill="' + d.cor + '">' + d.n + (d.meta ? ' de ' + d.meta : '') + '</text>'; y += 30; }
        else if (l[0] === 'item') { if (d.first) s += '<text x="52" y="' + (y + 10) + '" font-family="Arial, sans-serif" font-size="9" font-weight="700" fill="' + d.cor + '">' + d.h + '</text>'; s += '<text x="88" y="' + (y + 10) + '" font-family="Arial, sans-serif" font-size="9.5" fill="#e8e8ec">' + X(d.t) + '</text>'; if (d.ed) s += '<text x="555" y="' + (y + 10) + '" text-anchor="end" font-family="Arial, sans-serif" font-size="7.5" fill="#6d6f77">' + X(d.ed) + '</text>'; y += 15; }
        else if (l[0] === 'vazio') { s += '<text x="52" y="' + (y + 11) + '" font-family="Arial, sans-serif" font-size="9" fill="#8b8d94">Nenhuma matéria publicada.</text>'; y += 18; }
        else y += 12;
      });
      s += '<text x="40" y="820" font-family="Arial, sans-serif" font-size="8" fill="#6d6f77">Televisão Studio · resumo gerado pelo painel</text><text x="555" y="820" text-anchor="end" font-family="Arial, sans-serif" font-size="8" fill="#6d6f77">Página ' + (pi + 1) + ' de ' + pages.length + '</text></svg>';
      return s;
    });
  }
  function rsmPdf(btn) {
    var j = RSM.data[RSM.d || 'hoje']; if (!j) return;
    var name = 'resumo-televisao-studio-' + j.dia + (j.fechado ? '' : '-previa') + '.pdf', old = btn.innerHTML; btn.disabled = true; btn.textContent = 'Gerando PDF…';
    atvDl('resumo das publicações em PDF (' + j.dia + ')');
    var out = [], done = function () { btn.disabled = false; btn.innerHTML = old; };
    rsmPages(j).reduce(function (p, svg) { return p.then(function () { return svgJpeg(svg).then(function (b) { out.push(b); }); }); }, Promise.resolve())
      .then(function () {
        var blob = pdfFromJpegs(out), salva = function () { var u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); toast('Resumo baixado: ' + name); };
        return getDownloads().then(function (dl) { if (dl) return dl.save({ filename: name, data: blob }).then(function () { toast('Resumo baixado: ' + name); }).catch(function (er) { if (er && (er.code === 'declined' || er.code === 'rate_limited')) return; salva(); }); salva(); });
      }).catch(function () { toast('Não consegui gerar o PDF neste aparelho. Tente pelo computador.', true); }).then(done, done);
  }
  work.addEventListener('click', function (e) {
    var t = e.target.closest('[data-rs-dia]'); if (t) { var v = t.getAttribute('data-rs-dia'); RSM.d = v === 'hoje' ? null : v; render(); window.scrollTo(0, 0); return; }
    if ((t = e.target.closest('[data-rs-pdf]'))) rsmPdf(t);
  });
  work.addEventListener('change', function (e) { if (e.target.id === 'rs-date' && e.target.value) { var j = RSM.data[RSM.d || 'hoje']; RSM.d = j && e.target.value >= j.hoje ? null : e.target.value; render(); } });
  function renderAtividade() {
    var srvOn = window.TVS_SRV && window.TVS_SRV.on(); if (srvOn) atvLoad();
    var d = ATV.d || { itens: [], pessoas: [] }, L = d.itens || [];
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0); var h0 = hoje.getTime() / 1000;
    var nHoje = L.filter(function (x) { return x.t >= h0; }).length, nDl = L.filter(function (x) { return x.tp === 'download'; }).length, nS = L.filter(function (x) { return x.s; }).length;
    var opt = function (v, l, cur) { return '<option value="' + esc(v) + '"' + (String(cur) === String(v) ? ' selected' : '') + '>' + esc(l) + '</option>'; };
    var dia = '', rows = L.map(function (x) {
      var dt = new Date(x.t * 1000), dd = dt.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }), head = '';
      if (dd !== dia) { dia = dd; head = '<p class="rd-team-h" style="margin:16px 0 6px">' + esc(dd) + '</p>'; }
      return head + '<div class="pr-it"' + (x.s ? ' style="border-left:3px solid #ff3d00;padding-left:10px"' : '') + '><div style="min-width:0"><b>' + esc(x.n) + '</b> <span class="tag' + (x.s ? ' off' : '') + '">' + esc(ATV_TP[x.tp] || x.tp) + '</span><br><span>' + esc(x.m) + '</span><br><small style="color:var(--muted)">' + dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + ' · ' + esc(x.d || '') + '</small></div></div>';
    }).join('');
    return PR_CSS + '<section class="pr-hero"><h1>Atividade da equipe</h1><p>Tudo o que os colaboradores fazem no painel: entradas, matérias publicadas, editadas ou tiradas do ar, mudanças nas abas e downloads dos kits de mídia (stories, artes da TV, roteiros em PDF e artes das matérias). As suas ações, como dono, não entram. O resumo do dia também vai no relatório diário da Administração; ações sensíveis viram alerta.</p>' +
      (!srvOn ? '<span class="rd-flag">Prévia: os dados reais aparecem quando o painel está ligado ao servidor.</span>' : ATV.err ? '<span class="rd-flag">' + esc(ATV.err) + '</span>' : !ATV.d ? '<span class="rd-flag">Carregando…</span>' : '') +
      '<div class="rd-top"><div class="rd-stat"><b>' + nHoje + '</b><span>ações hoje</span></div><div class="rd-stat"><b>' + nDl + '</b><span>downloads no período</span></div><div class="rd-stat"><b>' + nS + '</b><span>ações sensíveis</span></div></div></section>' +
      '<section class="rd-sec"><div class="pr-card"><div class="gp-f"><label>Pessoa<select id="atv-u">' + opt('', 'Todos os colaboradores', ATV.u) + (d.pessoas || []).map(function (u) { return opt(u.u, u.n, ATV.u); }).join('') + '</select></label>' +
      '<label>Período<select id="atv-dias">' + [[1, 'Hoje e ontem'], [7, 'Últimos 7 dias'], [30, 'Últimos 30 dias'], [60, 'Últimos 60 dias']].map(function (o) { return opt(o[0], o[1], ATV.dias); }).join('') + '</select></label></div></div></section>' +
      '<section class="rd-sec"><h2 class="sec-title">Registro (' + L.length + ')</h2><div class="pr-card">' + (L.length ? rows : '<p style="color:var(--muted)">Nenhuma ação de colaborador neste período. O registro começou em 26/12/2026.</p>') + '</div></section>';
  }
  document.addEventListener('change', function (e) {
    if (ST.tab !== 'atividade') return;
    if (e.target.id === 'atv-u') { ATV.u = e.target.value; atvLoad(true); }
    if (e.target.id === 'atv-dias') { ATV.dias = +e.target.value || 7; atvLoad(true); }
  });
  /* registra no servidor os downloads e compartilhamentos de kits e artes (aparece na Atividade da equipe) */
  function atvDl(o) { try { if (window.TVS_SRV && window.TVS_SRV.on()) window.TVS_SRV.req('kit_dl', { o: String(o || '').slice(0, 200) }).catch(function () {}); } catch (e) {} }
  function renderCultura() {
    var srvOn = window.TVS_SRV && window.TVS_SRV.on(); if (srvOn) culPLoad();
    var d = CUP.d || { cfg: { on: true }, pub: [], agendadas: [], log: [], agenda: [] }, e = CUP.edit;
    var newsLink = function (p) { return 'noticia.php?n=' + encodeURIComponent((p.title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '') + '-' + p.id); };
    var grp = function (h, a, b) { return '<p class="rd-team-h">' + h + '</p><div class="rd-team">' + AG.slice(CU0 + a, CU0 + b).map(function (x, k) { return agentCard(x, CU0 + a + k); }).join('') + '</div>'; };
    var opt = function (v, l, cur) { return '<option value="' + esc(v) + '"' + (String(cur) === String(v) ? ' selected' : '') + '>' + esc(l) + '</option>'; };
    var form = e ? '<section class="pr-card" id="cu-form"><h2 class="sec-title" style="margin-top:0">' + (e.id ? 'Editar evento' : 'Novo evento') + '</h2><div class="gp-f">' +
      '<label class="full">Nome do evento<input id="cu-tit" maxlength="140" value="' + esc(e.titulo || '') + '"></label><label>Tipo<select id="cu-tipo">' + CUL_TP.map(function (t) { return opt(t[0], t[1], e.tipo || 'outros'); }).join('') + '</select></label>' +
      '<label>Cidade<input id="cu-cid" value="' + esc(e.cidade || 'Goiânia') + '"></label><label class="full">Local<input id="cu-loc" maxlength="140" value="' + esc(e.local || '') + '"></label>' +
      '<label>Data<input id="cu-data" type="date" value="' + esc(e.data || '') + '"></label><label>Até (se durar vários dias)<input id="cu-fim" type="date" value="' + esc(e.fim || '') + '"></label><label>Horário<input id="cu-hora" type="time" value="' + esc(e.hora || '') + '"></label>' +
      '<label>Preço<input id="cu-preco" maxlength="80" value="' + esc(e.preco || '') + '" placeholder="Ex.: R$ 40 a R$ 80"></label><label class="check" style="display:flex;gap:8px;align-items:center;color:var(--text)"><input type="checkbox" id="cu-gr"' + (e.gratuito ? ' checked' : '') + '> Gratuito</label><label class="check" style="display:flex;gap:8px;align-items:center;color:var(--text)"><input type="checkbox" id="cu-dest"' + (e.destaque ? ' checked' : '') + '> Destaque</label>' +
      '<label class="full">Link de ingressos<input id="cu-ing" inputmode="url" value="' + esc(e.ingressos || '') + '"></label><label class="full">Fonte oficial<input id="cu-fonte" inputmode="url" value="' + esc(e.fonte || '') + '"></label><label class="full">Observação<input id="cu-obs" maxlength="200" value="' + esc(e.obs || '') + '"></label>' +
      '</div><div class="pk-acts" style="margin-top:12px"><button class="btn btn-primary" type="button" data-cu="salvar">Salvar</button><button class="btn btn-ghost" type="button" data-cu="cancelar">Cancelar</button></div></section>' : '<p style="margin:14px 0"><button class="btn btn-primary" type="button" data-cu="novo">Cadastrar evento</button> <a class="btn btn-ghost" href="/#cultura" target="_blank" rel="noopener">Ver no site</a></p>';
//<fora>
    return PR_CSS + '<section class="pr-hero cu-hero"><div class="pr-kick"><span class="pr-24"><i></i>24 horas</span><span class="pr-tag">Goiânia primeiro</span><span class="pr-tag">Interior de Goiás</span><span class="pr-tag">1 matéria por semana</span></div>' +
      '<h1>Agenda Cultural</h1><p>9 agentes de IA mantêm a Agenda Cultural de Goiás atualizada todos os dias: teatro, música, dança, exposições, cinema, festivais e festas tradicionais. Toda semana a equipe prepara na quinta-feira a matéria “Agenda cultural do fim de semana”, que vai ao ar sozinha na sexta às 7h. Na semana de um grande evento (FICA, Fogaréu, Cavalhadas, Canto da Primavera), pode sair 1 matéria extra. Essas matérias não tiram nada da cota da Redação.</p></section>' +
//</fora>
//=equipe:     return PR_CSS + '<section class="pr-hero cu-hero"><h1>Agenda Cultural</h1></section>' +
      (!srvOn ? '<span class="rd-flag">Prévia: os dados reais aparecem quando o painel está ligado ao servidor.</span>' : CUP.err ? '<span class="rd-flag">' + esc(CUP.err) + '</span>' : !CUP.d ? '<span class="rd-flag">Carregando a agenda…</span>' : '') +
      '<div class="rd-top"><div class="rd-stat"><b>' + d.agenda.length + '</b><span>eventos na agenda</span></div><div class="rd-stat"><b>' + d.pub.length + '</b><span>matérias publicadas</span></div><div class="rd-stat"><b>' + (d.agendadas.length ? 'Sexta 7h' : '—') + '</b><span>próxima matéria</span></div><div class="rd-stat"><b>' + (d.cfg.on === false ? 'Pausada' : 'Ligada') + '</b><span>publicação</span></div></div>' +
      kitSection('cul') +
      (d.agendadas.length ? '<div class="gp-alert">' + d.agendadas.map(function (x) { return 'Pronta e agendada para ' + new Date(x.quando * 1000).toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ': <b>' + esc(x.title) + '</b>'; }).join('<br>') + '</div>' : '') +
      form +
      '<section class="rd-sec"><h2 class="sec-title">Eventos na agenda (' + d.agenda.length + ')</h2><div class="pr-card">' + (d.agenda.length ? d.agenda.slice(0, 150).map(function (x) { return '<div class="gp-row"><div class="t"><b>' + esc(x.titulo) + (x.destaque ? ' <span class="pr-tag">destaque</span>' : '') + (x.gratuito ? ' <span class="pr-tag">gratuito</span>' : '') + '</b><small>' + gDia(x.data) + (x.hora ? ' · ' + esc(x.hora) : '') + ' · ' + esc(x.cidade) + (x.local ? ' · ' + esc(x.local) : '') + (x.fonte ? ' · <a href="' + esc(x.fonte) + '" target="_blank" rel="noopener">fonte</a>' : '') + '</small></div><div class="b"><button class="btn btn-ghost" type="button" data-cu="editar" data-id="' + x.id + '">Editar</button><button class="icon-btn danger" type="button" data-cu="del" data-id="' + x.id + '" aria-label="Excluir">' + ico('trash') + '</button></div></div>'; }).join('') : '<p class="muted">A equipe começa a montar a agenda nas próximas horas.</p>') + '</div></section>' +
//<fora>
      '<section class="rd-sec"><h2 class="sec-title">Cinema &amp; Teatro · filmes (' + (d.filmes || []).length + ')</h2><p style="color:var(--muted);margin:-4px 0 10px">Página <a href="/#cinema" target="_blank" rel="noopener" style="color:var(--accent)">Cinema &amp; Teatro</a>: os agentes atualizam as estreias toda quinta. Peças e dança vêm da Agenda Cultural (tipo teatro e dança).</p><div class="pr-card">' + ((d.filmes || []).length ? d.filmes.slice(0, 80).map(function (x) { return '<div class="gp-row"><div class="t"><b>' + esc(x.titulo) + '</b><small>Estreia ' + esc(x.estreia.split('-').reverse().join('/')) + ' · ' + (x.cinemas || 0) + ' cinema(s)' + (x.trailer ? ' · trailer' : '') + (x.status === 'saiu' ? ' · saiu de cartaz' : '') + '</small></div><button class="btn btn-ghost" type="button" data-cu="cine-del" data-id="' + esc(x.id) + '">Tirar</button></div>'; }).join('') : '<p style="color:var(--muted)">Os agentes cadastram os filmes na próxima rodada (estreias toda quinta-feira).</p>') + '</div></section>' +
//</fora>
//=equipe:       '<section class="rd-sec"><h2 class="sec-title">Cinema &amp; Teatro · filmes (' + (d.filmes || []).length + ')</h2><p style="color:var(--muted);margin:-4px 0 10px">Página <a href="/#cinema" target="_blank" rel="noopener" style="color:var(--accent)">Cinema &amp; Teatro</a>: as estreias são atualizadas toda quinta. Peças e dança vêm da Agenda Cultural (tipo teatro e dança).</p><div class="pr-card">' + ((d.filmes || []).length ? d.filmes.slice(0, 80).map(function (x) { return '<div class="gp-row"><div class="t"><b>' + esc(x.titulo) + '</b><small>Estreia ' + esc(x.estreia.split('-').reverse().join('/')) + ' · ' + (x.cinemas || 0) + ' cinema(s)' + (x.trailer ? ' · trailer' : '') + (x.status === 'saiu' ? ' · saiu de cartaz' : '') + '</small></div><button class="btn btn-ghost" type="button" data-cu="cine-del" data-id="' + esc(x.id) + '">Tirar</button></div>'; }).join('') : '<p style="color:var(--muted)">Os filmes entram na próxima atualização (estreias toda quinta-feira).</p>') + '</div></section>' +
      '<section class="rd-sec"><h2 class="sec-title">Matérias publicadas</h2><div class="pr-card">' + (d.pub.length ? d.pub.slice(0, 30).map(function (p) { return '<div class="pr-it"><div style="min-width:0"><b><a href="' + newsLink(p) + '" target="_blank" rel="noopener">' + esc(p.title) + '</a></b><small>' + prWhen(p.at) + (p.tipo === 'grande' ? ' · grande evento' : ' · matéria da semana') + '</small></div></div>'; }).join('') : '<p class="muted">A primeira matéria sai na próxima sexta-feira, às 7h.</p>') + '</div></section>' +
//<fora>
      '<div class="rd-grid"><section><h2 class="sec-title" style="margin-top:0">Equipe da Agenda Cultural</h2><div id="cu-team">' + grp('Comando · 1 agente', 0, 1) + grp('Pesquisa e checagem · 3 agentes', 1, 4) + grp('Matéria, imagem e agenda · 3 agentes', 4, 7) + grp('Cinema & Teatro · 2 agentes', 7, 9) + '</div></section>' +
      '<aside class="rd-feed"><h2>Atividade da Cultura</h2><div class="rd-list">' + (d.log.length ? d.log.slice(0, 30).map(function (x) { return feedRow({ t: new Date(x.t * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }), i: CU0 + Math.max(0, Math.min(6, x.ag || 0)), m: esc(x.m), c: 'ok' }); }).join('') : '<p class="muted" style="padding:12px">A equipe começa nas próximas horas.</p>') + '</div></aside></div>' +
//</fora>
//<fora>
      (isOwner() ? '<section class="rd-sec"><h2 class="sec-title">Configurações</h2><div class="pr-card"><label class="check" style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><input type="checkbox" id="cu-on"' + (d.cfg.on === false ? '' : ' checked') + '> Publicar as matérias da Agenda Cultural no portal (a agenda continua sendo atualizada de qualquer jeito)</label><button class="btn btn-primary" type="button" data-cu="cfg">Salvar</button></div></section>' : '') +
//</fora>
//<fora>
      '<section class="rd-sec"><details class="rd-man"><summary>Regras da Agenda Cultural</summary><ul><li>Só eventos em Goiás, com data, local e atração confirmados em canal oficial (organizador, prefeitura, Secretaria de Cultura, teatro, museu ou bilheteria oficial).</li><li>Shows sertanejos e rodeios ficam na Agenda Sertaneja.</li><li>1 matéria por semana, pronta na quinta e publicada na sexta às 7h; 1 extra só na semana de grande evento.</li><li>Nada copiado, nada inventado, sempre com crédito e link da fonte.</li></ul></details></section>';
//</fora>
//=equipe:       '';
  }
  document.addEventListener('click', function (e) {
    if (ST.tab !== 'cultura') return;
    var b = e.target.closest && e.target.closest('[data-cu]'); if (!b) return; var a = b.getAttribute('data-cu'), d = CUP.d;
    if (a === 'novo') { CUP.edit = { cidade: 'Goiânia' }; render(); return; }
    if (a === 'cine-del') { if (!confirm('Tirar este filme da página Cinema & Teatro?')) return; window.TVS_SRV.req('cine_del', { id: b.getAttribute('data-id') }).then(function () { CUP.d = null; culPLoad(); }); return; }
    if (a === 'editar' && d) { CUP.edit = JSON.parse(JSON.stringify(d.agenda.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0] || null)); render(); setTimeout(function () { var f = document.getElementById('cu-form'); if (f) f.scrollIntoView({ behavior: 'smooth' }); }, 50); return; }
    if (a === 'cancelar') { CUP.edit = null; render(); return; }
    if (a === 'del') { if (!twoTap(b, 'Toque de novo para excluir')) return; window.TVS_SRV.req('cul_evento_del', { id: b.getAttribute('data-id') }).then(function (j) { toast(j.ok ? 'Evento excluído.' : (j.error || 'Erro.'), !j.ok); culPLoad(true); }); return; }
    if (a === 'cfg') { window.TVS_SRV.req('cul_cfg', { on: document.getElementById('cu-on').checked ? '1' : '0' }).then(function (j) { toast(j.ok ? 'Configuração salva.' : (j.error || 'Erro.'), !j.ok); culPLoad(true); }); return; }
    if (a === 'salvar') {
      var v = function (id) { var x = document.getElementById(id); return x ? x.value : ''; };
      var o = { id: (CUP.edit || {}).id || '', titulo: v('cu-tit'), tipo: v('cu-tipo'), cidade: v('cu-cid'), local: v('cu-loc'), data: v('cu-data'), fim: v('cu-fim'), hora: v('cu-hora'), preco: v('cu-preco'), gratuito: document.getElementById('cu-gr').checked, destaque: document.getElementById('cu-dest').checked, ingressos: v('cu-ing'), fonte: v('cu-fonte'), obs: v('cu-obs') };
      window.TVS_SRV.req('cul_evento_save', { data: JSON.stringify(o) }).then(function (j) { if (!j.ok) { toast(j.error || 'Erro.', true); return; } toast('Evento salvo na agenda.'); CUP.edit = null; culPLoad(true); });
    }
  });
  setInterval(function () {
    [['gu-team', GU0], ['cu-team', CU0]].forEach(function (z) {
      if (!document.getElementById(z[0]) || document.getElementById('adm').hidden) return;
      var i = z[1] + Math.floor(Math.random() * 7), a = AG[i]; if (!a) return; RD.step[i] = ((RD.step[i] || 0) + 1) % a[5].length;
      var s2 = RD.step[i], last = s2 === a[5].length - 1; RD.on[i] = !last; var el = document.getElementById('ag-' + i);
      if (el) { el.classList.toggle('on', RD.on[i]); document.getElementById('ag-st-' + i).textContent = a[5][s2] + (last ? '' : '…'); document.getElementById('ag-pr-' + i).style.width = Math.round((s2 + 1) / a[5].length * 100) + '%'; document.getElementById('ag-pl-' + i).textContent = RD.on[i] ? 'Trabalhando' : 'Aguardando'; }
    });
  }, 1900);
  function renderSertanejo() {
    var srvOn = window.TVS_SRV && window.TVS_SRV.on(); if (srvOn) sjLoad();
    var d = SJD.d || { cfg: { on: true, perDay: 4 }, hoje: 0, pub: [], log: [], agenda: [], aviso: '' };
    var newsLink = function (p) { return 'noticia.php?n=' + encodeURIComponent((p.title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '') + '-' + p.id); };
    var tag = function (t) { return '<span class="pr-tag">' + t + '</span>'; };
    return PR_CSS +
//<fora>
      '<section class="pr-hero"><div class="pr-kick"><span class="pr-24"><i></i>24 horas</span>' + ['Shows', 'Rodeios', 'Festas do peão', 'Goiás', 'Brasil'].map(tag).join('') + '</div>' +
      '<h1>Departamento Sertanejo &amp; Rodeio</h1><p>8 agentes de IA cobrem shows, rodeios e festas sertanejas em Goiás e no Brasil. Equipe trabalhando 24 horas; publicação automática de até ' + (d.cfg.perDay || 4) + ' matérias por dia (6h às 23h, intervalo mínimo de 3 horas), Agenda Sertaneja atualizada todos os dias e agenda da semana às segundas. Só sai o que estiver confirmado em canal oficial do evento.</p></section>' +
//</fora>
//=equipe:       '<section class="pr-hero"><h1>Sertanejo &amp; Rodeio</h1></section>' +
      (!srvOn ? '<span class="rd-flag">Prévia: os dados reais aparecem quando o painel está ligado ao servidor.</span>' : SJD.err ? '<span class="rd-flag">' + esc(SJD.err) + '</span>' : !SJD.d ? '<span class="rd-flag">Carregando o departamento…</span>' : '') +
      '<div class="rd-top"><div class="rd-stat"><b>' + (d.hoje || 0) + '/' + (d.cfg.perDay || 4) + '</b><span>matérias publicadas hoje</span></div><div class="rd-stat"><b>' + d.pub.length + '</b><span>matérias no total</span></div><div class="rd-stat"><b>' + d.agenda.length + '</b><span>eventos na agenda</span></div><div class="rd-stat"><b>' + (d.cfg.on === false ? 'Manual' : d.podePublicar ? 'Liberado' : 'Aguardando') + '</b><span>' + (d.cfg.on === false ? 'vai para aprovação' : d.podePublicar ? 'pode publicar agora' : esc(typeof d.motivo === 'string' ? d.motivo : 'próxima janela')) + '</span></div></div>' +
      '<p style="margin:14px 0"><a class="btn btn-ghost" href="/#agenda" target="_blank" rel="noopener">Ver a Agenda Sertaneja no site</a></p>' +
      kitSection('sj') +
//<fora>
      '<div class="rd-grid"><section><h2 class="sec-title" style="margin-top:0;display:flex;align-items:center;gap:10px">Equipe trabalhando agora <span class="pr-24"><i></i>24h</span></h2><div id="sj-team">' +
        '<p class="rd-team-h">Comando · 1 agente</p><div class="rd-team">' + agentCard(AG[SJ0], SJ0) + '</div>' +
        '<p class="rd-team-h">Reportagem e pesquisa · 3 agentes</p><div class="rd-team">' + AG.slice(SJ0 + 1, SJ0 + 4).map(function (a, k) { return agentCard(a, SJ0 + 1 + k); }).join('') + '</div>' +
        '<p class="rd-team-h">Checagem, títulos e imagem · 3 agentes</p><div class="rd-team">' + AG.slice(SJ0 + 4, SJ0 + 7).map(function (a, k) { return agentCard(a, SJ0 + 4 + k); }).join('') + '</div>' +
        '<p class="rd-team-h">Fila e agenda · 1 agente</p><div class="rd-team">' + agentCard(AG[SJ0 + 7], SJ0 + 7) + '</div>' +
      '</div><p class="muted" style="font-size:12px">As etapas animadas dos cartões são ilustrativas. A atividade ao lado é o registro real do departamento.</p></section><aside class="rd-feed"><h2>Atividade do departamento</h2><div class="rd-list">' + (d.log.length ? d.log.slice(0, 30).map(function (e) { return feedRow({ t: new Date(e.t * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }), i: SJ0 + Math.max(0, Math.min(7, e.ag || 0)), m: esc(e.m), c: 'ok' }); }).join('') : '<p class="muted" style="padding:12px">A equipe começa às 7h41.</p>') + '</div></aside></div>' +
//</fora>
      '<section class="rd-sec"><h2 class="sec-title">Matérias publicadas</h2><div class="pr-card">' + (d.pub.length ? d.pub.slice(0, 30).map(function (p) { return '<div class="pr-it"><div style="min-width:0"><b><a href="' + newsLink(p) + '" target="_blank" rel="noopener">' + esc(p.title) + '</a></b><small>' + prWhen(p.at) + '</small></div></div>'; }).join('') : '<p class="muted" style="margin:0">Nenhuma matéria ainda. A equipe começa na próxima rodada.</p>') + '</div></section>' +
      '<section class="rd-sec"><h2 class="sec-title">Agenda Sertaneja (' + d.agenda.length + ' eventos)</h2><div class="pr-card">' + (d.agenda.length ? d.agenda.slice(0, 80).map(function (e) { return '<div class="pr-it"><div style="min-width:0"><b>' + esc(e.titulo || e.artista) + '</b><small>' + esc(e.data.split('-').reverse().join('/')) + (e.hora ? ' ' + esc(e.hora) : '') + ' · ' + esc(e.cidade) + '/' + esc(e.uf) + (e.local ? ' · ' + esc(e.local) : '') + (e.status && e.status !== 'confirmado' ? ' · ' + esc(e.status) : '') + ' · <a href="' + esc(e.fonte) + '" target="_blank" rel="noopener nofollow">fonte</a></small></div><button class="btn btn-ghost" type="button" data-sj-del="' + esc(e.id) + '">Remover</button></div>'; }).join('') : '<p class="muted" style="margin:0">A agenda ainda está vazia. A equipe começa a preencher na próxima rodada.</p>') + '</div></section>' +

//<fora>
      (isOwner() ? '<section class="rd-sec"><h2 class="sec-title">Configurações</h2><div class="pr-card"><label class="check" style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><input type="checkbox" id="sj-on"' + (d.cfg.on === false ? '' : ' checked') + '> Publicação automática (desligada: a equipe continua escrevendo e as matérias vão para a sua aprovação na Redação)</label>' +
        '<div class="field"><label for="sj-pd">Matérias por dia</label><select id="sj-pd">' + [1, 2, 3, 4, 5].map(function (n) { return '<option' + ((d.cfg.perDay || 4) === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></div>' +
        '<button class="btn btn-primary" type="button" data-sj-cfg' + (srvOn ? '' : ' disabled') + '>Salvar configurações</button></div></section>' : '') +
//</fora>
//<fora>
      '<section class="rd-sec"><details class="rd-man"><summary>Regras do departamento: o que os 8 agentes seguem</summary><ul>' +
        '<li>Equipe: Editor-chefe de Entretenimento, Repórter de Shows, Repórter de Rodeios e Festas do Peão, Pesquisador de Agenda, Checador, Redator de manchetes e SEO, Editor de imagem e Gestor da fila e da agenda.</li>' +
        '<li>Só publica data, local, atração e preço confirmados em canal oficial: organizador, artista, prefeitura, parque de exposição ou bilheteria oficial. Notícia de outro veículo é só pista, sempre reescrita e com crédito.</li>' +
        '<li>Sem letra de música e sem foto de artista: a imagem é uma arte própria da Televisão Studio.</li>' +
        '<li>Adiamentos e cancelamentos são atualizados na agenda; eventos que já passaram saem sozinhos.</li>' +
        '<li>No fim de cada matéria e na agenda: “' + esc(d.aviso || '') + '”</li>' +
      '</ul></details></section>';
//</fora>
//=equipe:       '';
  }
  setInterval(function () {
    var team = document.getElementById('sj-team');
    if (!team || document.getElementById('adm').hidden) return;
    var k = Math.floor(Math.random() * 8), i = SJ0 + k, a = AG[i]; if (!a) return;
    RD.step[i] = ((RD.step[i] || 0) + 1) % a[5].length;
    var s = RD.step[i], last = s === a[5].length - 1; RD.on[i] = !last;
    var el = document.getElementById('ag-' + i);
    if (el) { el.classList.toggle('on', RD.on[i]); document.getElementById('ag-st-' + i).textContent = a[5][s] + (last ? '' : '…'); document.getElementById('ag-pr-' + i).style.width = Math.round((s + 1) / a[5].length * 100) + '%'; document.getElementById('ag-pl-' + i).textContent = RD.on[i] ? 'Trabalhando' : 'Aguardando'; }
  }, 1700);
  document.addEventListener('click', function (e) {
    var dl = e.target.closest && e.target.closest('[data-sj-del]');
    if (dl) { if (!confirm('Remover este evento da agenda?')) return; window.TVS_SRV.req('sj_evento_del', { id: dl.getAttribute('data-sj-del') }).then(function (j) { if (j.ok) { toast('Evento removido.'); sjLoad(true); } else toast(j.error || 'Erro.', true); }); return; }
    var cf = e.target.closest && e.target.closest('[data-sj-cfg]');
    if (cf) window.TVS_SRV.req('sj_cfg', { on: document.getElementById('sj-on').checked ? '1' : '0', perDay: document.getElementById('sj-pd').value }).then(function (j) { if (j.ok) { toast('Configurações salvas.'); sjLoad(true); } else toast(j.error || 'Erro.', true); });
  });

  /* ---------- Departamento Administração ---------- */
  var ADD = { d: null, busy: false, err: '', rel: -1 };
  function admLoad(force) {
    if (ADD.busy || (ADD.d && !force) || !(window.TVS_SRV && window.TVS_SRV.on())) return;
    ADD.busy = true;
    window.TVS_SRV.req('adm_get').then(function (j) { ADD.busy = false; if (j.ok) { ADD.d = j; ADD.err = ''; } else ADD.err = j.error || 'Não foi possível carregar.'; if (ST.tab === 'administracao' || ST.tab === 'inicio') render(); }).catch(function () { ADD.busy = false; ADD.err = 'Sem conexão com o servidor.'; if (ST.tab === 'administracao') render(); });
  }
  function admMd(t) { return esc(t).replace(/^### (.*)$/gm, '<b style="display:block;margin-top:10px">$1</b>').replace(/^## (.*)$/gm, '<b style="display:block;margin-top:12px;font-size:15px">$1</b>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^- (.*)$/gm, '• $1').replace(/\n/g, '<br>'); }
//<fora>
  /* Alertas: mostra o departamento e abre a matéria ali mesmo para aprovar ou recusar */
  var AL_DEP = { rd: ['Redação', '#ff7a00'], pl: ['Plantão', '#ff3d3d'], bm: ['Brasília e Mundo', '#d4a73a'], sj: ['Sertanejo', '#b8863b'], pr: ['Dr. Paulo Reis', '#8b6bff'], dm2: ['DM2 em foco', '#2f8cff'], sb: ['Saúde & Bem-estar', '#19c37d'], fm: ['Famosos & TV', '#ff2d87'], cul: ['Agenda Cultural', '#14b8a6'] };
  var AL_TAB = { rd: 'redacao', pl: 'plantao', bm: 'brasilia', sj: 'sertanejo', pr: 'drpaulo', dm2: 'dm2', sb: 'saude', fm: 'famosos', cul: 'cultura' };
  function alDepDe(o) {
    if (!o) return '';
    if (o.dep && AL_DEP[o.dep]) return o.dep;
    if (o.plantao) return 'pl';
    if (o.auto === 'bm' || o.bm) return 'bm';
    if (o.ed === 'sertanejo') return 'sj';
    return 'rd';
  }
  var AL_STOP = ['para', 'como', 'sobre', 'entre', 'mais', 'pela', 'pelo', 'esta', 'este', 'essa', 'isso', 'goias', 'goiania', 'atualizacao', 'brasil', 'governo', 'anos', 'veja', 'apos', 'diz', 'dizem', 'nesta', 'neste', 'materia', 'segurada', 'decisao', 'motivo', 'paulo', 'reis', 'redacao', 'rascunho', 'publicar'];
  function alSem(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(); }
  function alAcha(L, m, tq) { /* acha a matéria do alerta: pelo título entre aspas ou pelas palavras do título */
    if (!L || !L.length) return null;
    if (tq) { var q = alSem(tq).slice(0, 90); return L.filter(function (z) { var tz = alSem(z.title); return tz && (tz.slice(0, 90) === q || tz.indexOf(q) === 0 || q.indexOf(tz.slice(0, 60)) === 0); })[0] || null; }
    var ids = m.match(/\b[a-f0-9]{12}\b/g); if (ids) return L.filter(function (z) { return ids.indexOf(z.id) > -1; })[0] || null; /* alerta que cita o código da matéria */
    var mm = alSem(m), best = null, bh = 0, dup = false;
    L.forEach(function (z) {
      var w = alSem(z.title).split(/[^a-z0-9]+/).filter(function (p) { return p.length >= 5 && AL_STOP.indexOf(p) < 0; });
      var hits = w.filter(function (p) { return new RegExp('(^|[^a-z0-9])' + p + '([^a-z0-9]|$)').test(mm); });
      var ok = (hits.length >= 3 && hits.length / Math.min(w.length, 6) >= 0.5) || (hits.length >= 2 && hits.length / Math.min(w.length, 6) >= 0.4 && hits.every(function (p) { return p.length >= 8; }));
      if (!ok) return;
      if (hits.length > bh) { bh = hits.length; best = z; dup = false; } else if (hits.length === bh) dup = true;
    });
    return dup ? null : best;
  }
  function alRef(x) {
    var m = String(x.m || ''), tq = (m.match(/“([^”]{6,})”/) || [])[1] || '', C0 = ST.content || {};
    var dr = x.did ? (C0.drafts || []).filter(function (z) { return z.id === x.did; })[0] || null : null;
    if (!dr) dr = alAcha(C0.drafts, m, tq);
    var nw = dr ? null : (x.nid ? (C0.news || []).filter(function (z) { return z.id === x.nid; })[0] : null) || alAcha(C0.news, m, tq);
    var rj = dr || nw ? null : alAcha(C0.draftsRejected, m, tq);
    var o = dr || nw || rj;
    var dep = x.dep && AL_DEP[x.dep] ? x.dep : o ? alDepDe(o) : /Dr\.? Paulo/i.test(m) ? 'pr' : /Brasília e Mundo/i.test(m) ? 'bm' : /Sertanejo/i.test(m) ? 'sj' : /DM2/i.test(m) ? 'dm2' : /Saúde & Bem-estar/i.test(m) ? 'sb' : /Famosos/i.test(m) ? 'fm' : /Redação|Plantão|Rascunho/i.test(m) ? 'rd' : '';
    var sobreMateria = !!tq || /matéria|rascunho|segurad|plantão/i.test(m);
    var acao = '';
    if (dr) acao = '<div class="al-acts"><button type="button" class="btn btn-primary" data-al-open="' + esc(dr.id) + '">' + ico('edit') + ' Abrir a matéria e decidir</button></div>';
    else if (nw && /tirada do ar/i.test(m)) acao = '<p class="al-ok">Para recolocar no ar, veja “Matérias tiradas do ar” mais abaixo.</p>';
    else if (nw && /segurad|esperando a sua aprovação/i.test(m)) acao = '<p class="al-ok">✓ Resolvida: essa matéria já foi publicada.</p>';
    else if (nw) acao = '<div class="al-acts"><a class="btn btn-ghost" href="/noticia.php?n=' + encodeURIComponent(alSem(nw.title).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) + '-' + nw.id) + '" target="_blank" rel="noopener">Ver a matéria no site</a></div>';
    else if (rj && sobreMateria) acao = '<p class="al-ok">✓ Resolvida: essa matéria foi recusada.</p>';
    else if (sobreMateria && dep && AL_TAB[dep]) acao = '<p class="al-ok al-nf">Não está mais esperando decisão.</p><div class="al-acts"><button type="button" class="btn btn-ghost" data-tab="' + AL_TAB[dep] + '">Abrir a aba ' + esc(AL_DEP[dep][0]) + '</button></div>';
    else if (sobreMateria) acao = '<p class="al-ok al-nf">Não está mais esperando decisão.</p><div class="al-acts"><button type="button" class="btn btn-ghost" data-tab="redacao">Abrir a Redação</button></div>';
    return { dep: dep ? AL_DEP[dep][0] : '', cor: dep ? AL_DEP[dep][1] : '#888', acao: acao };
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-al-open]'); if (!b) return;
    e.preventDefault(); openReview(b.getAttribute('data-al-open'));
  });
  function renderAdministracao() {
    var srvOn = window.TVS_SRV && window.TVS_SRV.on(); if (srvOn) admLoad();
    var d = ADD.d || { cfg: { gate: true }, hoje: { ok: 0, corrigida: 0, retirada: 0 }, fila: [], log: [], alertas: [], rel: [], retiradas: [] };
    var abertos = d.alertas.filter(function (x) { return !x.visto; }).length;
    var tag = function (t) { return '<span class="pr-tag">' + t + '</span>'; };
    var when = function (t) { return new Date(t * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
    var cor = { alto: '#ff5a4a', medio: '#ffb300', baixo: '#9aa0a6' };
    var grp = function (t, a, b) { return '<p class="rd-team-h">' + t + '</p><div class="rd-team">' + AG.slice(ADM0 + a, ADM0 + b).map(function (x, k) { return agentCard(x, ADM0 + a + k); }).join('') + '</div>'; };
    return PR_CSS +
      '<section class="pr-hero"><div class="pr-kick"><span class="pr-24"><i></i>24 horas</span>' + ['5 jornalistas', '5 advogados', '5 administradores'].map(tag).join('') + '</div>' +
      '<h1>Departamento Administração</h1><p>15 agentes de IA revisam tudo o que acontece no portal, de hora em hora, dia e noite. Plantão, matérias de Saúde e do Dr. Paulo Reis só vão ao ar depois da aprovação deles; o resto é auditado logo depois de publicado. Eles corrigem sozinhos português, título e crédito de fonte e tiram do ar o que tiver risco jurídico, sempre avisando você aqui.</p></section>' +
      (isOwner() && !ST.viewAs ? '<button type="button" class="btn btn-primary" data-tab="atividade" style="margin:4px 0 14px">' + ico('users') + ' Atividade da equipe: o que os colaboradores fizeram</button>' : '') +
      (!srvOn ? '<span class="rd-flag">Prévia: os dados reais aparecem quando o painel está ligado ao servidor.</span>' : ADD.err ? '<span class="rd-flag">' + esc(ADD.err) + '</span>' : !ADD.d ? '<span class="rd-flag">Carregando o departamento…</span>' : '') +
      '<div class="rd-top"><div class="rd-stat"><b>' + (d.hoje.ok || 0) + '</b><span>matérias aprovadas hoje</span></div><div class="rd-stat"><b>' + (d.hoje.corrigida || 0) + '</b><span>corrigidas hoje</span></div><div class="rd-stat"><b>' + (d.hoje.retirada || 0) + '</b><span>tiradas do ar hoje</span></div><div class="rd-stat"><b>' + d.fila.length + '</b><span>esperando revisão antes de publicar</span></div></div>' +
      '<section class="rd-sec"><h2 class="sec-title" style="display:flex;align-items:center;gap:10px">Alertas' + (abertos ? ' <span class="pr-st wt">' + abertos + ' novo' + (abertos > 1 ? 's' : '') + '</span>' : '') + '</h2><div class="pr-card">' +
        (d.alertas.length ? d.alertas.slice(0, 15).map(function (x) { var rf = alRef(x); return '<div class="pr-it al-it"><div style="min-width:0;flex:1;border-left:3px solid ' + (cor[x.nivel] || cor.medio) + ';padding-left:10px">' + (rf.dep ? '<span class="al-dep" style="--dc:' + rf.cor + '">' + esc(rf.dep) + '</span>' : '') + '<b>' + esc(x.m) + '</b>' + rf.acao + '<small>' + when(x.t) + ' · ' + esc(AG[ADM0 + Math.max(0, Math.min(14, x.ag || 0))][0]) + (x.visto ? '' : ' · <b style="display:inline;color:#ffb300">novo</b>') + '</small></div></div>'; }).join('') + (abertos ? '<p style="margin:12px 0 0"><button class="btn btn-ghost" type="button" data-adm-visto>Marcar todos como vistos</button></p>' : '') : '<p class="muted" style="margin:0">Nenhum alerta. Quando a equipe tirar algo do ar ou segurar uma matéria para você decidir, aparece aqui.</p>') + '</div></section>' +
      '<div class="rd-grid"><section><h2 class="sec-title" style="margin-top:0;display:flex;align-items:center;gap:10px">Equipe trabalhando agora <span class="pr-24"><i></i>24h</span></h2><div id="adm-team">' +
        grp('Jornalistas · 5 agentes', 0, 5) + grp('Advogados · 5 agentes', 5, 10) + grp('Administradores · 5 agentes', 10, 15) +
      '</div><p class="muted" style="font-size:12px">As etapas animadas dos cartões são ilustrativas. A atividade ao lado é o registro real do departamento.</p></section><aside class="rd-feed"><h2>Atividade do departamento</h2><div class="rd-list">' + (d.log.length ? d.log.slice(0, 40).map(function (e) { return feedRow({ t: when(e.t), i: ADM0 + Math.max(0, Math.min(14, e.ag || 0)), m: esc(e.m), c: 'ok' }); }).join('') : '<p class="muted" style="padding:12px">A equipe começa na próxima rodada.</p>') + '</div></aside></div>' +
      (d.fila.length ? '<section class="rd-sec"><h2 class="sec-title">Esperando revisão antes de publicar</h2><div class="pr-card">' + d.fila.map(function (f) { return '<div class="pr-it"><div style="min-width:0"><b>' + esc(f.title) + '</b><small>Dr. Paulo Reis · recebida ' + when(f.at) + '</small></div><span class="pr-st wt">Em revisão</span></div>'; }).join('') + '</div></section>' : '') +
      '<section class="rd-sec"><h2 class="sec-title">Relatório do dia</h2><div class="pr-card">' + (d.rel.length ? d.rel.map(function (r, i) { var open = ADD.rel === i || (ADD.rel === -1 && i === 0); return '<div class="pr-it" style="display:block"><button type="button" data-adm-rel="' + i + '" style="all:unset;cursor:pointer;display:block;width:100%"><b>' + esc(r.data.split('-').reverse().join('/')) + (r.resumo ? ' — ' + esc(r.resumo) : '') + '</b><small>' + (open ? 'Toque para fechar' : 'Toque para ler') + '</small></button>' + (open ? '<div style="margin-top:10px;font-size:14px;line-height:1.55">' + admMd(r.texto) + '</div>' : '') + '</div>'; }).join('') : '<p class="muted" style="margin:0">O primeiro relatório sai no fim do dia (rodada das 22h).</p>') + '</div></section>' +
      (d.retiradas.length ? '<section class="rd-sec"><h2 class="sec-title">Matérias tiradas do ar</h2><div class="pr-card">' + d.retiradas.map(function (r) { return '<div class="pr-it"><div style="min-width:0"><b>' + esc(r.title) + '</b><small>' + when(r.t) + ' · ' + esc(r.nota) + '</small></div>' + (isOwner() ? '<button class="btn btn-ghost" type="button" data-adm-restore="' + esc(r.id) + '">Recolocar no ar</button>' : '') + '</div>'; }).join('') + '</div></section>' : '') +
      (isOwner() ? '<section class="rd-sec"><h2 class="sec-title">Configurações</h2><div class="pr-card"><label class="check" style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><input type="checkbox" id="adm-gate"' + (d.cfg.gate === false ? '' : ' checked') + '> Revisão antes de publicar para Plantão, Saúde e Dr. Paulo Reis (desligada: essas matérias saem direto e são auditadas depois, como as outras)</label><button class="btn btn-primary" type="button" data-adm-cfg' + (srvOn ? '' : ' disabled') + '>Salvar</button></div></section>' : '') +
      '<section class="rd-sec"><details class="rd-man"><summary>Como a Administração trabalha</summary><ul>' +
        '<li>Antes de publicar: Plantão, matérias de Saúde e do Dr. Paulo Reis esperam a aprovação da equipe (rodada de hora em hora). Se houver problema, a matéria fica para a sua decisão na Redação.</li>' +
        '<li>Depois de publicar: todas as outras matérias são lidas por jornalistas e advogados na rodada seguinte.</li>' +
        '<li>Corrigem sozinhos: português, título, linha fina e crédito de fonte.</li>' +
        '<li>Tiram do ar: o que tiver risco jurídico (acusação sem prova, exposição de vítima ou menor, plágio, promessa médica, risco eleitoral). Você recebe o alerta e pode recolocar no ar aqui.</li>' +
        '<li>Os administradores acompanham se cada equipe está publicando, a audiência real, a segurança do site e entregam o relatório do dia.</li>' +
        '<li>Os advogados de IA reduzem o risco, mas não substituem um advogado: em notificação, processo ou pedido de direito de resposta, eles preparam o caso e indicam levar a um advogado.</li>' +
      '</ul></details></section>';
  }
//</fora>
//=equipe:   function renderAdministracao() { return ''; }
  setInterval(function () {
    var team = document.getElementById('adm-team');
    if (!team || document.getElementById('adm').hidden) return;
    var k = Math.floor(Math.random() * 15), i = ADM0 + k, a = AG[i]; if (!a) return;
    RD.step[i] = ((RD.step[i] || 0) + 1) % a[5].length;
    var s = RD.step[i], last = s === a[5].length - 1; RD.on[i] = !last;
    var el = document.getElementById('ag-' + i);
    if (el) { el.classList.toggle('on', RD.on[i]); document.getElementById('ag-st-' + i).textContent = a[5][s] + (last ? '' : '…'); document.getElementById('ag-pr-' + i).style.width = Math.round((s + 1) / a[5].length * 100) + '%'; document.getElementById('ag-pl-' + i).textContent = RD.on[i] ? 'Trabalhando' : 'Aguardando'; }
  }, 1300);
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var rl = e.target.closest('[data-adm-rel]'); if (rl) { var i = +rl.getAttribute('data-adm-rel'); ADD.rel = (ADD.rel === i || (ADD.rel === -1 && i === 0)) ? -2 : i; render(); return; }
    if (e.target.closest('[data-adm-visto]')) { window.TVS_SRV.req('adm_visto').then(function () { admLoad(true); }); return; }
    var rs = e.target.closest('[data-adm-restore]'); if (rs) { if (!confirm('Recolocar esta matéria no ar?')) return; window.TVS_SRV.req('adm_restore', { id: rs.getAttribute('data-adm-restore') }).then(function (j) { if (j.ok) { toast(j.msg); admLoad(true); } else toast(j.error || 'Erro.', true); }); return; }
    if (e.target.closest('[data-adm-cfg]')) window.TVS_SRV.req('adm_cfg', { gate: document.getElementById('adm-gate').checked ? '1' : '0' }).then(function (j) { if (j.ok) { toast(j.msg); admLoad(true); } else toast(j.error || 'Erro.', true); });
  });

  /* ---------- Departamento Dr. Paulo Reis ---------- */
  var PRD = { d: null, busy: false, err: '' };
  var PR_CSS = '<style>.pr-hero{position:relative;overflow:hidden;border-radius:var(--r-lg,22px);padding:22px 22px 20px;margin:0 0 18px;background:radial-gradient(600px 260px at 100% 0,rgba(255,122,0,.35),transparent 60%),linear-gradient(135deg,#17110b,#0b0b0c 60%);border:1px solid rgba(255,122,0,.35)}.pr-hero h1{margin:6px 0 6px;font:400 30px/1.05 var(--display)}.pr-hero p{margin:0;color:var(--muted);max-width:760px}.pr-kick{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.pr-tag{padding:5px 11px;border-radius:999px;border:1px solid rgba(255,179,0,.45);color:#ffb300;font-size:12px;font-weight:700}.pr-24{display:inline-flex;align-items:center;gap:7px;padding:5px 11px;border-radius:999px;background:rgba(0,200,120,.12);border:1px solid rgba(0,200,120,.45);color:#5be3a6;font-size:12px;font-weight:800}.pr-24 i{width:8px;height:8px;border-radius:50%;background:#2fdc8f;box-shadow:0 0 0 0 rgba(47,220,143,.7);animation:pr24 1.6s infinite}@keyframes pr24{0%{box-shadow:0 0 0 0 rgba(47,220,143,.7)}70%{box-shadow:0 0 0 9px rgba(47,220,143,0)}100%{box-shadow:0 0 0 0 rgba(47,220,143,0)}}.pr-grid2{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:18px}@media(max-width:900px){.pr-grid2{grid-template-columns:1fr}}.pr-card{padding:16px;border-radius:var(--r-md,16px);background:var(--surface);border:1px solid var(--line)}.pr-card h2{margin:0 0 12px}.pr-it{display:flex;gap:10px;align-items:flex-start;justify-content:space-between;padding:11px 0;border-top:1px solid var(--line)}.pr-it>div:first-child{flex:1 1 180px}@media (max-width:560px){.pr-it{flex-wrap:wrap}.pr-it>div:first-child{flex-basis:100%}}.pr-it:first-of-type{border-top:0}.pr-it b{display:block;font-size:14px}.pr-it small{color:var(--muted);font-size:12px}.pr-st{flex:none;padding:4px 9px;border-radius:999px;font-size:11px;font-weight:800;background:var(--surface-2);color:var(--muted)}.pr-st.ok{background:rgba(47,220,143,.14);color:#5be3a6}.pr-st.wt{background:rgba(255,179,0,.14);color:#ffb300}.pr-src{max-height:220px;overflow:auto;border:1px solid var(--line-2);border-radius:var(--r-md,14px);padding:6px 10px;background:var(--surface-2)}.pr-src label{display:flex;gap:8px;align-items:flex-start;padding:6px 0;font-size:13px;border-top:1px solid var(--line)}.pr-src label:first-child{border-top:0}.pr-src small{color:var(--muted)}</style>';
  function prLoad(force) {
    if (PRD.busy || (PRD.d && !force) || !(window.TVS_SRV && window.TVS_SRV.on())) return;
    PRD.busy = true;
    window.TVS_SRV.req('pr_get').then(function (j) { PRD.busy = false; if (j.ok) { PRD.d = j; PRD.err = ''; } else PRD.err = j.error || 'Não foi possível carregar.'; if (ST.tab === 'drpaulo') render(); }).catch(function () { PRD.busy = false; PRD.err = 'Sem conexão com o servidor.'; if (ST.tab === 'drpaulo') render(); });
  }
  function prWhen(t) { return t ? fmtDate(t) : ''; }
  function prDecide(d) {
    var esp = d.espera || [], rv = d.revisao || [];
    var when = function (t) { return new Date(t * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
    var card = function (x, orig) {
      return '<details class="prd-it"' + (orig === 'espera' ? ' open' : '') + '><summary><b>' + esc(x.title) + '</b><small>' + (orig === 'espera' ? 'Escrita ' + when(x.at) + ' · esperando a sua decisão' : 'Recebida ' + when(x.at) + ' · a Administração revisa na próxima rodada (aos 37 min de cada hora)') + '</small></summary>' +
        (x.nota ? '<p class="prd-nota"><b>' + (x.notaAdm ? 'Por que a Administração segurou:' : 'Observação:') + '</b> ' + esc(x.nota) + '</p>' : '') +
        '<div class="field"><label>Título</label><input data-prd-f="title" value="' + esc(x.title) + '"></div>' +
        '<div class="field"><label>Linha fina</label><textarea data-prd-f="description" rows="2">' + esc(x.description) + '</textarea></div>' +
        '<div class="field"><label>Texto</label><textarea data-prd-f="body" rows="12">' + esc(x.body) + '</textarea></div>' +
        '<div class="prd-acts"><button type="button" class="btn btn-primary" data-prd-act="publicar" data-prd-id="' + esc(x.id) + '" data-prd-orig="' + orig + '">Publicar agora</button><button type="button" class="btn btn-ghost" data-prd-act="recusar" data-prd-id="' + esc(x.id) + '" data-prd-orig="' + orig + '">Recusar</button></div><p class="muted" style="font-size:12px;margin:8px 0 0">Se você mudar o título, a linha fina ou o texto, a matéria é publicada com as suas mudanças.</p></details>';
    };
    return '<style>.prd-it{border:1px solid var(--line,#26262b);border-radius:16px;padding:14px;margin-top:10px;background:#0c0c0e}.prd-it summary{cursor:pointer;list-style:none}.prd-it summary::-webkit-details-marker{display:none}.prd-it summary b{display:block;font-size:15px}.prd-it summary small{display:block;color:var(--muted,#a3a5ad);font-size:12.5px;margin-top:4px}.prd-it .field{margin-top:12px}.prd-it textarea,.prd-it input{width:100%}.prd-nota{margin:12px 0 0;padding:10px 12px;border-radius:12px;background:rgba(255,179,0,.1);border:1px solid rgba(255,179,0,.35);font-size:13.5px}.prd-acts{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}</style>' +
      '<section class="rd-sec" id="pr-espera" style="margin-top:8px' + (esp.length ? ';padding:14px;border-radius:20px;border:2px solid #ff7a00;background:rgba(255,122,0,.08)' : '') + '"><h2 class="sec-title" style="display:flex;align-items:center;gap:10px;margin-top:0">Esperando a sua aprovação' + (esp.length ? ' <span class="pr-st wt">' + esp.length + '</span>' : '') + '</h2><div class="pr-card">' + (esp.length ? esp.map(function (x) { return card(x, 'espera'); }).join('') : '<p class="muted" style="margin:0">Nenhuma matéria esperando você. Quando a Administração segurar uma matéria do Dr. Paulo Reis, ela aparece aqui com o motivo.</p>') + '</div></section>' +
      (rv.length ? '<section class="rd-sec"><h2 class="sec-title">Em revisão na Administração</h2><div class="pr-card">' + rv.map(function (x) { return card(x, 'revisao'); }).join('') + '</div></section>' : '');
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-prd-act]'); if (!b) return;
    var act = b.getAttribute('data-prd-act'), box = b.closest('.prd-it'), o = { id: b.getAttribute('data-prd-id'), origem: b.getAttribute('data-prd-orig'), acao: act };
    if (act === 'recusar' && !confirm('Recusar esta matéria? Ela não será publicada.')) return;
    if (act === 'publicar') box.querySelectorAll('[data-prd-f]').forEach(function (f) { o[f.getAttribute('data-prd-f')] = f.value; });
    b.disabled = true;
    window.TVS_SRV.req('pr_decidir', o).then(function (j) { b.disabled = false; if (j.ok) { toast(j.msg || 'Pronto.'); PRD.d = null; prLoad(true); } else toast(j.error || 'Não foi possível.', true); }).catch(function () { b.disabled = false; toast('Sem conexão com o servidor.', true); });
  });
  function renderDrPaulo() {
    var srvOn = window.TVS_SRV && window.TVS_SRV.on(); if (srvOn) prLoad();
    var d = PRD.d || { cfg: { on: true, perDay: 2, sign: '' }, hoje: 0, pautas: [], pub: [], log: [], fonte: [], tags: [], sign: '' };
    var fila = d.pautas.filter(function (x) { return x.st === 'fila' || x.st === 'escrevendo'; });
    var pode = d.podePublicar === true;
    var st = function (x) { if (x.st === 'fila' && x.desde && x.desde > (d.agora || 0)) return '<span class="pr-st wt">Agendada · ' + new Date(x.desde * 1000).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + '</span>'; if (x.st === 'revisao') return '<span class="pr-st wt">Em revisão</span>'; return x.st === 'publicada' ? '<span class="pr-st ok">Publicada</span>' : x.st === 'escrevendo' ? '<span class="pr-st wt">Escrevendo</span>' : x.st === 'descartada' ? '<span class="pr-st">Descartada</span>' : '<span class="pr-st wt">Na fila</span>'; };
    var newsLink = function (p) { return 'noticia.php?n=' + encodeURIComponent((p.title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '') + '-' + p.id); };
    return PR_CSS +
//<fora>
      '<section class="pr-hero"><div class="pr-kick"><span class="pr-24"><i></i>24 horas</span><span class="live-dot">AO VIVO</span>' + ['Saúde', 'Cirurgia metabólica', 'Cirurgia do diabetes', 'Diabetes tipo 2'].map(function (t) { return '<span class="pr-tag">' + t + '</span>'; }).join('') + '</div>' +
      '<h1>Departamento Dr. Paulo Reis</h1><p>Jornalismo e marketing de saúde: 10 agentes de IA transformam os posts e vídeos novos do site <b>drpauloreismetabolica.com.br</b> em matérias para a população, com SEO para o Google e para as buscas por IA. Publicação automática, ' + (d.cfg.perDay || 2) + ' matérias por dia, das 7h às 21h e com intervalo mínimo de 4 horas. Pautas da equipe passam na frente da fila.</p></section>' +
//</fora>
//=equipe:       '<section class="pr-hero"><h1>Dr. Paulo Reis</h1></section>' +
      (!srvOn ? '<span class="rd-flag">Prévia: os dados reais do departamento aparecem quando o painel está ligado ao servidor.</span>' : PRD.err ? '<span class="rd-flag">' + esc(PRD.err) + '</span>' : !PRD.d ? '<span class="rd-flag">Carregando o departamento…</span>' : '') +
      prDecide(d) +
      '<div class="rd-top"><div class="rd-stat"><b>' + (d.hoje || 0) + '/' + (d.cfg.perDay || 3) + '</b><span>matérias publicadas hoje</span></div><div class="rd-stat"><b>' + d.pub.length + '</b><span>matérias publicadas no total</span></div><div class="rd-stat"><b>' + fila.length + '</b><span>pautas na fila</span></div><div class="rd-stat"><b>' + (d.cfg.on === false ? 'Manual' : pode ? 'Liberado' : 'Aguardando') + '</b><span>' + (d.cfg.on === false ? 'ligue nas configurações' : pode ? 'pode publicar agora' : 'próxima janela de publicação') + '</span></div></div>' +
      kitSection('pr') +
      '<div class="pr-grid2" style="margin-top:18px"><section class="pr-card"><h2 class="sec-title" style="margin-top:0">Nova pauta</h2>' +
        '<div class="field"><label for="pr-t">Assunto</label><input id="pr-t" maxlength="160" placeholder="Ex.: Mutirão de cirurgia metabólica no Instituto"></div>' +
        '<div class="field"><label for="pr-o">Orientação para a redação</label><textarea id="pr-o" maxlength="3000" placeholder="O que a matéria deve abordar, o público, o enfoque… A equipe só usa o que estiver no conteúdo do Dr. Paulo Reis."></textarea></div>' +
        '<div class="field"><label>Conteúdos do site para basear a matéria</label><div class="pr-src">' + ((d.fonte || []).length ? d.fonte.map(function (f, k) { return '<label><input type="checkbox" data-pr-src="' + esc(f.u) + '"><span>' + esc(f.t) + '<br><small>' + (f.y === 'video' ? 'Vídeo' : f.y === 'post' ? 'Post' : 'Conteúdo') + ' · ' + esc(f.d || '') + '</small></span></label>'; }).join('') : '<small>' + (srvOn ? 'Nenhum conteúdo encontrado no site agora.' : 'Disponível com o servidor ligado.') + '</small>') + '</div></div>' +
        '<button class="btn btn-primary" type="button" data-pr-act="add"' + (srvOn ? '' : ' disabled') + '>Enviar pauta ao departamento</button>' +
      '</section><section class="pr-card"><h2 class="sec-title" style="margin-top:0">Pautas</h2>' + (d.pautas.length ? d.pautas.slice(0, 20).map(function (x) { return '<div class="pr-it"><div style="min-width:0"><b>' + esc(x.titulo || x.orientacao.slice(0, 80)) + '</b><small>' + (x.de === 'site' ? 'Pelo painel do site' : 'Pelo portal') + (x.por ? ' · ' + esc(x.por) : '') + ' · ' + prWhen(x.criada) + (x.nota ? ' · ' + esc(x.nota) : '') + '</small></div><div style="display:flex;gap:6px;align-items:center">' + st(x) + (x.st !== 'publicada' ? '<button class="btn btn-ghost" type="button" data-pr-act="del" data-pr-id="' + esc(x.id) + '" style="padding:4px 9px">Excluir</button>' : '') + '</div></div>'; }).join('') : '<p class="muted" style="margin:0">Nenhuma pauta ainda. Sem pauta, o departamento usa os posts e vídeos novos do site.</p>') + '</section></div>' +
      '<section class="rd-sec"><h2 class="sec-title">Matérias publicadas pelo departamento</h2><div class="pr-card">' + (d.pub.length ? d.pub.slice(0, 30).map(function (p) { return '<div class="pr-it"><div style="min-width:0"><b><a href="' + newsLink(p) + '" target="_blank" rel="noopener">' + esc(p.title) + '</a></b><small>' + prWhen(p.at) + ' · ' + esc((p.tags || []).join(' · ')) + (p.pauta ? ' · da pauta da equipe' : '') + '</small></div><span class="pr-st ok">No ar</span></div>'; }).join('') : '<p class="muted" style="margin:0">A primeira matéria sai assim que um post ou vídeo novo entrar no site do Dr. Paulo Reis.</p>') + '</div></section>' +
//<fora>
      '<div class="rd-grid"><section><h2 class="sec-title" style="margin-top:0;display:flex;align-items:center;gap:10px">Equipe trabalhando agora <span class="pr-24"><i></i>24h</span></h2><div id="pr-team">' +
        '<p class="rd-team-h">Comando · 1 agente</p><div class="rd-team">' + agentCard(AG[PR0], PR0) + '</div>' +
        '<p class="rd-team-h">Reportagem e texto · 3 agentes</p><div class="rd-team">' + AG.slice(PR0 + 1, PR0 + 4).map(function (a, k) { return agentCard(a, PR0 + 1 + k); }).join('') + '</div>' +
        '<p class="rd-team-h">SEO, IA e mídia · 3 agentes</p><div class="rd-team">' + AG.slice(PR0 + 4, PR0 + 7).map(function (a, k) { return agentCard(a, PR0 + 4 + k); }).join('') + '</div>' +
        '<p class="rd-team-h">Revisão e fila · 3 agentes</p><div class="rd-team">' + AG.slice(PR0 + 7, PR0 + 10).map(function (a, k) { return agentCard(a, PR0 + 7 + k); }).join('') + '</div>' +
      '</div><p class="muted" style="font-size:12px">As etapas animadas dos cartões são ilustrativas. A atividade ao lado é o registro real do departamento.</p></section><aside class="rd-feed"><h2>Atividade do departamento</h2><div class="rd-list">' + (d.log.length ? d.log.map(function (e) { return feedRow({ t: new Date(e.t * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }), i: PR0 + (e.ag || 0), m: esc(e.m), c: '' }); }).join('') : '<p class="muted">Sem atividade registrada ainda.</p>') + '</div></aside></div>' +
//</fora>
//<fora>
      (isOwner() ? '<section class="rd-sec"><h2 class="sec-title">Configurações do departamento</h2><div class="pr-card"><label class="check" style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><input type="checkbox" id="pr-on"' + (d.cfg.on === false ? '' : ' checked') + '> Publicação automática (desligada: a equipe continua escrevendo e as matérias vão para a sua aprovação na Redação)</label>' +
        '<div class="field"><label for="pr-pd">Matérias por dia</label><select id="pr-pd">' + [1, 2, 3, 4].map(function (n) { return '<option' + ((d.cfg.perDay || 3) === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label for="pr-sg">Assinatura das matérias</label><input id="pr-sg" maxlength="120" value="' + esc(d.cfg.sign || '') + '" placeholder="' + esc(d.sign || '') + '"><small class="muted">Em branco, usa: ' + esc(d.sign || '') + '</small></div>' +
        '<button class="btn btn-primary" type="button" data-pr-act="cfg"' + (srvOn ? '' : ' disabled') + '>Salvar configurações</button></div></section>' : '') +
//</fora>
//<fora>
      '<section class="rd-sec"><details class="rd-man"><summary>Regras do departamento: o que os 10 agentes seguem</summary><ul>' +
        '<li>Matéria jornalística em terceira pessoa, para a população, com o <b>Dr. Paulo Reis</b> sempre citado como fonte e especialista, com o nome escrito sempre do mesmo jeito.</li>' +
        '<li>Base: só o que está no post ou vídeo do site do médico e na pauta da equipe. Nenhuma fala, número, estudo ou paciente inventado. Entre aspas, só frases que estão no conteúdo publicado por ele.</li>' +
        '<li>Ética médica (CFM): sem promessa de cura ou de resultado, sem sensacionalismo, sem antes e depois, sem preços.</li>' +
        '<li>Texto próprio, diferente do original, com link para a fonte no site do médico (evita conteúdo duplicado e fortalece o site).</li>' +
        '<li>SEO: palavra-chave no título e no 1º parágrafo, linha fina clara, parágrafos curtos, frases que respondem dúvidas comuns (bom para Google e IAs).</li>' +
        '<li>Fila: pautas da equipe primeiro; depois posts e vídeos longos; Shorts quando não houver conteúdo maior. O que sobra vai para o dia seguinte. Nada repetido.</li>' +
      '</ul></details></section>';
//</fora>
//=equipe:       '';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-pr-act]'); if (!b) return;
    var act = b.getAttribute('data-pr-act'), fd;
    if (act === 'add') {
      var t = (document.getElementById('pr-t') || {}).value || '', o = (document.getElementById('pr-o') || {}).value || '';
      var links = [].slice.call(document.querySelectorAll('[data-pr-src]:checked')).map(function (x) { return x.getAttribute('data-pr-src'); });
      if (!t.trim() && !o.trim()) { toast('Escreva o assunto da pauta.', true); return; }
      fd = { titulo: t, orientacao: o, links: links.join('\n') };
      b.disabled = true; window.TVS_SRV.req('pr_pauta_add', fd).then(function (j) { b.disabled = false; if (j.ok) { toast('Pauta enviada. Ela passa na frente da fila.'); PRD.d = null; prLoad(true); } else toast(j.error || 'Não foi possível enviar.', true); });
    } else if (act === 'del') {
      if (!confirm('Excluir esta pauta?')) return;
      window.TVS_SRV.req('pr_pauta_del', { id: b.getAttribute('data-pr-id') }).then(function (j) { if (j.ok) { toast('Pauta excluída.'); prLoad(true); } else toast(j.error || 'Erro.', true); });
    } else if (act === 'cfg') {
      fd = ({ on: document.getElementById('pr-on').checked ? '1' : '0', perDay: document.getElementById('pr-pd').value, sign: document.getElementById('pr-sg').value });
      window.TVS_SRV.req('pr_cfg', fd).then(function (j) { if (j.ok) { toast('Configurações salvas.'); prLoad(true); } else toast(j.error || 'Erro.', true); });
    }
  });
  setInterval(function () {
    var team = document.getElementById('pr-team');
    if (!team || document.getElementById('adm').hidden) return;
    var k = Math.floor(Math.random() * 10), i = PR0 + k, a = AG[i]; if (!a) return;
    RD.step[i] = ((RD.step[i] || 0) + 1) % a[5].length;
    var s = RD.step[i], last = s === a[5].length - 1; RD.on[i] = !last;
    var el = document.getElementById('ag-' + i);
    if (el) { el.classList.toggle('on', RD.on[i]); document.getElementById('ag-st-' + i).textContent = a[5][s] + (last ? '' : '…'); document.getElementById('ag-pr-' + i).style.width = Math.round((s + 1) / a[5].length * 100) + '%'; document.getElementById('ag-pl-' + i).textContent = RD.on[i] ? 'Trabalhando' : 'Aguardando'; }
  }, 1800);

  function agentSVG(i, uid) {
    var a = AG[i], g = 'ag' + i + (uid || ''); if (!a) return '';
    return '<svg viewBox="0 0 80 80" aria-hidden="true"><defs><linearGradient id="' + g + 'b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a[2] + '"/><stop offset="1" stop-color="' + a[3] + '"/></linearGradient>' +
      '<linearGradient id="' + g + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#d9dade"/><stop offset="1" stop-color="#8f9198"/></linearGradient></defs>' +
      '<rect width="80" height="80" fill="url(#' + g + 'b)"/><rect width="80" height="80" fill="#000" opacity=".18"/>' +
      '<path d="M14 80c2-14 13-21 26-21s24 7 26 21z" fill="#17171a"/><path d="M33 59l7 8 7-8" fill="none" stroke="' + a[2] + '" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M33 18 27 8M47 18l6-10" stroke="url(#' + g + 's)" stroke-width="2.2" stroke-linecap="round"/><circle cx="27" cy="8" r="2.6" fill="url(#' + g + 's)"/><circle cx="53" cy="8" r="2.6" fill="url(#' + g + 's)"/>' +
      '<rect x="17" y="17" width="46" height="38" rx="12" fill="url(#' + g + 's)"/><rect x="22" y="22" width="36" height="28" rx="8" fill="#0b0b0c"/>' +
      '<rect class="eye" x="29" y="30" width="6" height="8" rx="3" fill="' + a[2] + '"/><rect class="eye" x="45" y="30" width="6" height="8" rx="3" fill="' + a[2] + '"/>' +
      '<rect class="mouth" x="35.5" y="42" width="9" height="2.6" rx="1.3" fill="' + a[2] + '" opacity=".9"/>' +
      '<g transform="translate(63 65)"><circle r="10" fill="' + a[3] + '" stroke="#0b0b0c" stroke-width="2.5"/><g fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + a[4] + '</g></g></svg>';
  }

  /* ---------- Artes das notícias ---------- */
  var ED_ICO = {
    cidade: '<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/>',
    politica: '<path d="M3 21h18M5 10h14M12 3l8 5H4z"/><path d="M7 10v8M12 10v8M17 10v8"/>',
    economia: '<path d="M3 21h18"/><path d="M5 16l5-5 4 3 6-7"/><path d="M15 7h5v5"/>',
    esportes: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/>',
    entretenimento: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    saude: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
    horoscopo: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/><path d="M17 3l.7 1.8L19.5 5.5l-1.8.7L17 8l-.7-1.8-1.8-.7 1.8-.7z"/>',
    internacional: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
    plantao: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'
  };
  var FMT = { capa: [1200, 675, 66, 26, 4], feed: [1080, 1350, 88, 17, 6], story: [1080, 1920, 96, 15, 7] };
  function wrapTitle(t, max, lines) {
    var w = String(t).split(/\s+/), out = [], cur = '';
    w.forEach(function (x) { if ((cur + ' ' + x).trim().length > max && cur) { out.push(cur); cur = x; } else cur = (cur + ' ' + x).trim(); });
    if (cur) out.push(cur);
    return out.length <= lines ? out : null;
  }
  function arteSVG(d, fmt, uid, styleAttr) {
    var F = FMT[fmt], W = F[0], H = F[1], fs = F[2], mc = F[3], ml = F[4], lines = null;
    while (!(lines = wrapTitle(d.title, mc, ml)) && fs > 30) { fs = Math.round(fs * 0.9); mc = Math.round(mc / 0.9); }
    if (!lines) lines = wrapTitle(d.title, 999, 1);
    var v = (d.arte && d.arte.v) || 0, g = 'a' + uid, pl = !!d.plantao, ed = EDN[d.ed] || 'Notícias';
    var photo = d.imgChoice === 'canva' && d.img && d.img.canva && d.img.canva.src ? d.img.canva.src : ''; if (photo) v = 0;
    var accent = pl ? '#ff3d00' : '#ff7a00', txt = v === 1 ? '#160700' : '#ffffff', sub = v === 1 ? 'rgba(22,7,0,.75)' : '#c9cbd1';
    var pad = Math.round(W * 0.066), lh = Math.round(fs * 1.12);
    var bg = v === 1 ? '<rect width="' + W + '" height="' + H + '" fill="url(#' + g + 'o)"/>' :
      '<rect width="' + W + '" height="' + H + '" fill="#0e0e10"/><circle cx="' + W * 0.88 + '" cy="' + H * 0.2 + '" r="' + W * 0.55 + '" fill="url(#' + g + 'r)"/>' +
      (v === 2 ? '<rect x="0" y="' + (H - H * 0.14) + '" width="' + W + '" height="' + H * 0.14 + '" fill="url(#' + g + 'o)"/><rect x="' + pad * 0.4 + '" y="' + pad * 0.4 + '" width="' + (W - pad * 0.8) + '" height="' + (H - pad * 0.8) + '" rx="' + pad * 0.5 + '" fill="none" stroke="#c9cbd1" stroke-opacity=".35" stroke-width="3"/>' : '<path d="M0 ' + H + ' L' + W * 0.42 + ' ' + H + ' L' + W * 0.5 + ' ' + (H - H * 0.035) + ' L0 ' + (H - H * 0.035) + 'Z" fill="url(#' + g + 'o)"/>');
    var icS = Math.min(W, H) * (fmt === 'capa' ? 0.5 : 0.62) / 24;
    var icX = fmt === 'capa' ? W - pad - 24 * icS * 0.9 : W - pad - 24 * icS * 0.85, icY = fmt === 'capa' ? H * 0.12 : H * 0.07;
    var icon = '<g transform="translate(' + icX + ' ' + icY + ') scale(' + icS + ')" fill="none" stroke="' + (v === 1 ? '#160700' : accent) + '" stroke-opacity="' + (v === 1 ? '.22' : '.35') + '" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">' + (ED_ICO[pl ? 'plantao' : d.ed] || ED_ICO.cidade) + '</g>';
    var pillH = Math.round(fs * 0.62), pillY = fmt === 'story' ? H * 0.3 : pad;
    var label = (pl ? 'PLANTÃO · ' : '') + ed.toUpperCase();
    var pillW = Math.round(label.length * pillH * 0.4 + pillH * 1.3);
    var pill = '<rect x="' + pad + '" y="' + pillY + '" width="' + pillW + '" height="' + pillH + '" rx="' + pillH / 2 + '" fill="' + (v === 1 ? '#0b0b0c' : accent) + '"/><text x="' + (pad + pillH * 0.6) + '" y="' + (pillY + pillH * 0.68) + '" font-family="Arial Black, Arial, sans-serif" font-size="' + Math.round(pillH * 0.5) + '" fill="' + (v === 1 ? '#ffb300' : (pl ? '#ffffff' : '#160700')) + '" letter-spacing="2">' + esc(label) + '</text>';
    var head = d.head ? '<rect x="' + (pad + pillW + 14) + '" y="' + pillY + '" width="' + Math.round(pillH * 5.2) + '" height="' + pillH + '" rx="' + pillH / 2 + '" fill="#ffd54a"/><text x="' + (pad + pillW + 14 + pillH * 0.55) + '" y="' + (pillY + pillH * 0.68) + '" font-family="Arial Black, Arial, sans-serif" font-size="' + Math.round(pillH * 0.5) + '" fill="#160700" letter-spacing="2">MANCHETE</text>' : '';
    var ty = pillY + pillH + fs * 1.35;
    if (fmt !== 'story') ty = Math.max(ty, H * 0.62 - lines.length * lh + lh);
    var title = '<text font-family="Arial Black, Arial, sans-serif" font-size="' + fs + '" font-weight="900" fill="' + txt + '">' + lines.map(function (l, k) { return '<tspan x="' + pad + '" y="' + (ty + k * lh) + '">' + esc(l) + '</tspan>'; }).join('') + '</text>';
    var lf = '';
    if (fmt !== 'capa' && d.description) {
      var ll = wrapTitle(d.description, Math.round(mc * 1.9), 3) || [String(d.description).slice(0, mc * 2) + '…'];
      var ly = ty + lines.length * lh + fs * 0.5;
      lf = '<text font-family="Arial, sans-serif" font-size="' + Math.round(fs * 0.42) + '" fill="' + sub + '">' + ll.map(function (l, k) { return '<tspan x="' + pad + '" y="' + (ly + k * fs * 0.56) + '">' + esc(l) + '</tspan>'; }).join('') + '</text>';
    }
    var bs = Math.round(Math.min(W, H) * 0.075), by = H - pad - bs * (v === 2 ? 1.6 : 0.9);
    var brand = '<image href="' + window.TVS_IMG.symbol + '" x="' + pad + '" y="' + by + '" width="' + bs + '" height="' + bs + '"/>' +
      '<text x="' + (pad + bs * 1.15) + '" y="' + (by + bs * 0.42) + '" font-family="Arial, sans-serif" font-size="' + Math.round(bs * 0.24) + '" letter-spacing="' + Math.round(bs * 0.1) + '" fill="' + sub + '">TELEVISÃO</text>' +
      '<text x="' + (pad + bs * 1.15) + '" y="' + (by + bs * 0.84) + '" font-family="Arial Black, Arial, sans-serif" font-size="' + Math.round(bs * 0.42) + '" fill="' + txt + '">STUDIO</text>' +
      (fmt === 'story' ? '<text x="' + (W - pad) + '" y="' + (by + bs * 0.7) + '" text-anchor="end" font-family="Arial Black, Arial, sans-serif" font-size="' + Math.round(bs * 0.3) + '" fill="' + txt + '">LEIA NO PORTAL ›</text>' : '');
    return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ' + W + ' ' + H + '"' + (styleAttr ? ' style="' + styleAttr + '"' : '') + ' role="img" aria-label="Arte ' + fmt + ': ' + esc(d.title) + '"><defs>' +
      '<linearGradient id="' + g + 'o" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb300"/><stop offset=".5" stop-color="#ff7a00"/><stop offset="1" stop-color="#ff3d00"/></linearGradient>' +
      '<linearGradient id="' + g + 'p" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".88"/><stop offset=".65" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity=".15"/></linearGradient><radialGradient id="' + g + 'r"><stop offset="0" stop-color="' + accent + '" stop-opacity=".45"/><stop offset="1" stop-color="' + accent + '" stop-opacity="0"/></radialGradient></defs>' +
      bg + (photo ? '<image href="' + photo + '" x="0" y="0" width="' + W + '" height="' + H + '" preserveAspectRatio="xMidYMid slice"/><rect width="' + W + '" height="' + H + '" fill="url(#' + g + 'p)"/>' : icon) + pill + head + title + lf + brand + '</svg>';
  }
  function arteDataUrl(d) { var s = arteSVG(d, 'capa', 'pub' + d.id); return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(s))); }

  /* ---------- Imagens: Adobe Stock (todas) + Canva (plantão e manchete) ---------- */
  var CAM = '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/></svg>';
  function imageBlock(d) {
    var im = d.img || {}, ch = d.imgChoice || '', hasCv = !!(im.canva && im.canva.src);
    var stock;
    if (im.stock === 'indisponivel' || !im.stock) stock = '<div class="img-off">O Adobe Stock não respondeu durante este teste (serviço da Adobe instável). No ciclo real, aqui aparecem até 3 fotos sugeridas pelo Ilustrador.</div>';
    else stock = '<div class="stk">' + im.stock.map(function (s) {
      var on = ch === 'stock:' + s.id;
      return '<div class="stk-o' + (on ? ' on' : '') + '"><div class="stk-ph">' + CAM + 'Foto Adobe Stock<br>nº ' + esc(s.id) + '</div><b>' + esc(s.name) + '</b>' +
        '<span><span class="prc ' + (s.pricing === 'free' ? 'free">GRATUITA' : 'paid">PAGA') + '</span> <small>' + esc(s.w) + '×' + esc(s.h) + '</small></span>' +
        '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">Ver miniatura ›</a>' +
        '<button class="btn ' + (on ? 'btn-primary' : 'btn-ghost') + '" data-img-pick="' + esc(d.id) + '" data-pick="' + (on ? '' : 'stock:' + esc(s.id)) + '">' + (on ? 'Escolhida ✓' : 'Usar esta') + '</button></div>';
    }).join('') + '</div>';
    var cv = '';
    if (hasCv) {
      var onc = ch === 'canva';
      cv = '<div class="img-col"><h4>Opção Canva <i class="cv">IA</i></h4><div class="cv-o' + (onc ? ' on' : '') + '"><img src="' + esc(im.canva.src) + '" alt="Imagem ilustrativa gerada por IA no Canva">' +
        '<p>' + esc(im.canva.note || '') + '</p><p>Legenda: “Imagem ilustrativa gerada por IA”</p><a href="' + esc(im.canva.link) + '" target="_blank" rel="noopener">Open generated image ›</a>' +
        '<button class="btn ' + (onc ? 'btn-primary' : 'btn-ghost') + '" data-img-pick="' + esc(d.id) + '" data-pick="' + (onc ? '' : 'canva') + '">' + (onc ? 'Escolhida ✓ (no fundo das artes)' : 'Usar esta') + '</button></div></div>';
    }
    var lbl = ch === 'canva' ? 'Canva (IA) escolhida' : ch ? 'Foto do Stock escolhida' : 'Nenhuma escolhida';
    return '<div class="dr-img"><div class="dr-img-h"><strong>Imagem da notícia</strong><span class="art-st ' + (ch ? 'team">' : 'wait">') + lbl + '</span></div>' +
      '<div class="img-cols' + (hasCv ? ' two' : '') + '"><div class="img-col"><h4>Opção Adobe <i class="ad">Stock</i></h4>' + stock + '</div>' + cv + '</div>' +
      '<p class="img-note">' + (hasCv ? 'Plantão e manchete recebem as duas opções. ' : 'Esta notícia recebe só a opção do Adobe Stock (o Canva fica para o plantão e a manchete). ') +
      'Fotos do Stock precisam ser licenciadas pela equipe; as gratuitas não têm custo. A imagem é opcional: sem ela, vale a arte gráfica da marca.</p></div>';
  }
  function arteBlock(d) {
    var a = d.arte || { v: 0, st: 'aprovada' };
    if (a.st === 'refazendo') return '<div class="dr-art"><div class="dr-art-h"><strong>Artes da notícia</strong><span class="art-st wait">Designers refazendo</span></div><div class="art-busy"><span class="typing"><i></i><i></i><i></i></span>O Diretor de Arte recebeu o pedido. Os designers estão criando uma nova versão…</div></div>';
    var H = 120;
    var th = function (fmt, lbl, w) { return '<button class="art-th" data-art-view="' + esc(d.id) + '" aria-label="Ver artes em tamanho grande">' + arteSVG(d, fmt, 't' + fmt + d.id + a.v, 'width:' + w + 'px;height:' + H + 'px') + '<span>' + lbl + '</span></button>'; };
    return '<div class="dr-art"><div class="dr-art-h"><strong>Artes da notícia · versão ' + (a.v + 1) + '</strong>' + (d.arteOk ? '<span class="art-st team">Arte aprovada pela equipe</span>' : '<span class="art-st ok">Aprovada pelo Revisor de Arte</span>') + '</div>' +
      '<div class="art-row">' + th('capa', 'Capa do site 16:9', Math.round(H * 16 / 9)) + th('feed', 'Feed 4:5', Math.round(H * 0.8)) + th('story', 'Stories 9:16', Math.round(H * 9 / 16)) + '</div>' +
      '<div class="dr-par">' + miniAv(15, 'ar' + d.id) + '<span><b>ARTE APROVADA pelo Revisor de Arte</b> — ' + esc(a.note || 'Identidade correta e leitura boa no celular.') + '</span></div>' +
      (d.arteOk ? '' : '<div class="dr-art-acts"><button class="btn btn-primary" data-art-ok="' + esc(d.id) + '">Aprovar arte</button><button class="btn btn-ghost" data-art-redo="' + esc(d.id) + '">Pedir nova arte</button></div>') + '</div>';
  }
  function openArtView(d) {
    var a = d.arte || { v: 0 };
    sheet.innerHTML = '<div class="sheet-box wide"><div class="sheet-head"><h2>Artes · ' + esc(d.title.slice(0, 60)) + (d.title.length > 60 ? '…' : '') + '</h2><button class="icon-btn" data-sheetclose aria-label="Fechar">' + ico('close') + '</button></div>' +
      '<div class="art-big"><figure>' + arteSVG(d, 'capa', 'bc' + d.id + a.v) + '<figcaption>Capa do site · 1200x675</figcaption></figure><figure class="tall">' + arteSVG(d, 'feed', 'bf' + d.id + a.v) + '<figcaption>Feed Instagram/Facebook · 1080x1350</figcaption></figure><figure class="tall">' + arteSVG(d, 'story', 'bs' + d.id + a.v) + '<figcaption>Stories e reels · 1080x1920</figcaption></figure></div>' +
      (d.arteOk ? '' : '<div class="dr-art-acts" style="margin-top:16px"><button class="btn btn-primary" data-art-ok="' + esc(d.id) + '" data-from-sheet>Aprovar arte</button><button class="btn btn-ghost" data-art-redo="' + esc(d.id) + '" data-from-sheet>Pedir nova arte</button></div>') + '</div>';
    sheet.hidden = false; document.body.style.overflow = 'hidden';
  }
  function artAction(e) {
    var t;
    if ((t = e.target.closest('[data-art-view]'))) { var dv = (ST.content.drafts || []).filter(function (x) { return x.id === t.getAttribute('data-art-view'); })[0]; if (dv) openArtView(dv); return true; }
    if ((t = e.target.closest('[data-art-ok]'))) {
      var ido = t.getAttribute('data-art-ok'), fs = t.hasAttribute('data-from-sheet');
      api({ action: 'arte_ok', id: ido }).then(function (j) { pushFeed(15, 'A equipe aprovou a arte de uma notícia', 'ok'); toast(j.msg); if (fs) closeSheet(); render(); });
      return true;
    }
    if ((t = e.target.closest('[data-art-redo]'))) {
      var idr = t.getAttribute('data-art-redo'), fs2 = t.hasAttribute('data-from-sheet');
      api({ action: 'arte_redo', id: idr }).then(function (j) {
        toast(j.msg); if (fs2) closeSheet();
        pushFeed(10, 'Recebeu pedido de nova arte da equipe e mandou novo briefing'); render();
        setTimeout(function () { pushFeed(11 + Math.floor(Math.random() * 3), 'Criou a nova versão da arte'); var f = document.getElementById('rd-feed'); if (f) f.insertAdjacentHTML('afterbegin', feedRow(RD.feed[0])); }, 2500);
        setTimeout(function () {
          api({ action: 'arte_done', id: idr, note: 'Nova versão com outro layout; título legível e identidade correta.' }).then(function () {
            pushFeed(15, '<b class="v">APROVOU</b> a nova versão da arte', 'ok');
            if (ST.tab === 'redacao' && sheet.hidden) render();
          });
        }, 5500);
      });
      return true;
    }
    return false;
  }
  function miniAv(i, uid) { return '<span class="mini-av">' + agentSVG(i, uid) + '</span>'; }
  var RD = { step: AG.map(function (_, i) { return i % 3; }), on: AG.map(function (_, i) { return i % 4 !== 3; }), feed: [], fresh: 0, tick: 0, poolIdx: 0 };
  var POOL = [
    { agent: 6, arte: { v: 2, st: 'aprovada', note: 'Leitura ótima no celular e ícone da editoria correto.' }, arteOk: false, ed: 'saude', plantao: false, ia: 'aprovado', iaNote: 'Orientação oficial, linguagem simples, fonte do Ministério.', title: 'Ministério da Saúde lança campanha nacional; veja o calendário em Goiás', description: 'Postos goianos seguem o cronograma divulgado pela Secretaria estadual.', body: 'RASCUNHO DE EXEMPLO gerado pela simulação da redação.\nO texto real traria o calendário oficial e os locais de atendimento.', sources: ['Ministério da Saúde (exemplo)'] },
    { agent: 1, arte: { v: 0, st: 'aprovada', note: 'Título em 3 linhas, sem cortes; identidade correta.' }, arteOk: false, ed: 'cidade', plantao: false, ia: 'aprovado', iaNote: 'Serviço útil ao leitor; informação confirmada com o órgão de trânsito.', title: 'Avenida em Goiânia terá desvio no trânsito a partir de segunda-feira', description: 'Obra deve durar duas semanas. Veja as rotas alternativas.', body: 'RASCUNHO DE EXEMPLO gerado pela simulação da redação.\nO texto real traria o trecho interditado, as datas e as rotas oficiais.', sources: ['Secretaria de Mobilidade (exemplo)'] },
    { agent: 3, arte: { v: 1, st: 'aprovada', note: 'Contraste forte; gráfico da editoria bem visível.' }, arteOk: false, ed: 'economia', plantao: false, ia: 'aprovado', iaNote: 'Dado oficial e recente; impacto direto para o agronegócio goiano.', title: 'Safra de soja em Goiás deve bater recorde, aponta levantamento oficial', description: 'Estimativa reforça o peso do agro na economia do estado.', body: 'RASCUNHO DE EXEMPLO gerado pela simulação da redação.\nO texto real traria os números do levantamento e a comparação com a safra anterior.', sources: ['Conab (exemplo)'] }
  ];
  function hm(d) { d = d || new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function nextCycle() { var d = new Date(), n = new Date(d); n.setSeconds(0, 0); n.setMinutes(9); while (n <= d || n.getHours() % 3 !== 0) { n.setHours(n.getHours() + 1); n.setMinutes(9); } return n; }
  function pushFeed(i, msg, cls) { RD.feed.unshift({ t: hm(), i: i, m: msg, c: cls || '' }); if (RD.feed.length > 40) RD.feed.length = 40; }
//<fora>
  if (!RD.feed.length) {
    pushFeed(0, 'Começou o ciclo: varredura nas fontes de Goiás e do governo federal');
    pushFeed(9, '<b class="v">APROVOU</b> “Defesa Civil emite alerta de tempestade…” · marcado como plantão', 'ok');
    pushFeed(9, '<b class="v">REPROVOU</b> “Cantor famoso deve fazer show surpresa…” · boato sem fonte oficial', 'no');
    pushFeed(8, 'Conferiu 6 rascunhos e devolveu 1 para ajuste');
    pushFeed(6, 'Entregou o rascunho sobre vacinação ao Checador');
    pushFeed(10, 'Definiu o layout das artes do plantão e da manchete');
    pushFeed(12, 'Entregou o post 4:5 da matéria de Saúde');
    pushFeed(14, 'Sugeriu 3 fotos gratuitas do Adobe Stock para o plantão');
    pushFeed(14, 'Gerou no Canva as imagens realistas do plantão e da manchete');
    pushFeed(15, '<b class="v">APROVOU</b> as artes e as imagens de “Defesa Civil emite alerta…”', 'ok');
  }
//</fora>
  function feedRow(e) { if (!AG[e.i]) return ''; return '<div class="rd-ev ' + e.c + '"><time>' + e.t + '</time>' + miniAv(e.i, 'f') + '<span><b>' + esc(AG[e.i][0]) + '</b> — ' + e.m + '</span></div>'; }
  function agentCard(a, i) {
    if (!a) return '';
    var st = a[5][RD.step[i] % a[5].length], pr = Math.round(((RD.step[i] % a[5].length) + 1) / a[5].length * 100);
    return '<div class="ag' + (RD.on[i] ? ' on' : '') + '" id="ag-' + i + '"><div class="ag-av">' + agentSVG(i) + '</div><div style="min-width:0"><span class="ag-name">' + esc(a[0]) + '</span><span class="ag-role">' + esc(a[1]) + '</span><span class="ag-pill" id="ag-pl-' + i + '">' + (RD.on[i] ? 'Trabalhando' : 'Aguardando') + '</span>' +
      '<div class="ag-st"><span class="typing"><i></i><i></i><i></i></span><em id="ag-st-' + i + '">' + esc(st) + '…</em></div><div class="ag-bar"><i id="ag-pr-' + i + '" style="width:' + pr + '%"></i></div></div></div>';
  }
  function draftCard(d) {
    var ai = agentOf(d);
    return '<article class="dr' + (d.plantao ? ' pl' : '') + '" data-draft="' + esc(d.id) + '"><div class="dr-tags">' + (d.plantao ? '<span class="tag pl">PLANTÃO</span>' : '') + (d.head ? '<span class="tag mh">Manchete sugerida</span>' : '') +
      '<span class="tag">' + esc(EDN[d.ed] || 'Notícia') + '</span><small>por ' + esc(AG[ai] ? AG[ai][0] : 'Redação') + ' · ' + fmtDate(d.created) + '</small></div>' +
      '<h3>' + esc(d.title) + '</h3>' + (d.description ? '<p class="lf">' + esc(d.description) + '</p>' : '') +
      '<div class="dr-par' + (d.ia === 'resgatado' ? ' no' : '') + '">' + miniAv(9, 'p' + d.id) + '<span>' + (d.ia === 'resgatado' ? '<b>RESGATADO PELA EQUIPE</b> — o Revisor Final tinha reprovado: ' : '<b>APROVADO pelo Revisor Final</b> — ') + esc(d.iaNote || '') + '</span></div>' +
      '<details><summary>Ler o rascunho completo e as fontes</summary><div class="dr-body">' + String(d.body || '').split(/\n+/).filter(Boolean).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') +
      (d.sources && d.sources.length ? '<ul class="dr-src">' + d.sources.map(function (s) { return '<li>Fonte: ' + esc(s) + '</li>'; }).join('') + '</ul>' : '') + '</div></details>' + imageBlock(d) + arteBlock(d) +
      '<div class="dr-acts"><button class="btn btn-primary" data-rd-ok="' + esc(d.id) + '"' + (d.arteOk ? '' : ' disabled') + '>' + (d.arteOk ? 'Aprovar texto e publicar' : 'Aprove a arte para publicar') + '</button><button class="btn btn-ghost" data-rd-edit="' + esc(d.id) + '">Editar</button><button class="btn btn-ghost danger-btn" data-rd-no="' + esc(d.id) + '">Recusar</button></div></article>';
  }


  /* ---------- Download das artes, legenda e "ver como fica" ---------- */
  var DEST = { capa: ['site', 'No portal: notícia e página inicial'], feed: ['ig', 'Instagram e Facebook: post do feed'], story: ['st', 'Stories, Status do WhatsApp e Reels · e barra de Stories do site'] };
  function slugify(s) { return String(s || 'noticia').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50); }
  function sizedSVG(d, fmt) { var F = FMT[fmt]; return arteSVG(d, fmt, 'dl' + fmt + Date.now()).replace('<svg ', '<svg width="' + F[0] + '" height="' + F[1] + '" '); }
  function svgUrl(svg) { return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg))); }
  function svgToPng(svg, W, H) {
    return new Promise(function (res, rej) {
      var img = new Image();
      img.onload = function () {
        try {
          var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
          var x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.drawImage(img, 0, 0, W, H);
          cv.toBlob(function (b) { if (b) res(b); else rej(new Error('png')); }, 'image/png');
        } catch (e) { rej(e); }
      };
      img.onerror = function () { rej(new Error('img')); };
      img.src = svgUrl(svg);
    });
  }
  function getDownloads() { try { return window.claude && window.claude.use ? window.claude.use('downloads') : Promise.resolve(null); } catch (e) { return Promise.resolve(null); } }
  function showForSave(url, label) {
    var ov = document.getElementById('dl-ov'); if (ov) ov.remove();
    ov = document.createElement('div'); ov.id = 'dl-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Salvar a arte');
    ov.innerHTML = '<img src="' + url + '" alt="' + esc(label) + '"><p>Toque e segure na imagem e escolha “Salvar imagem”.</p><small>No computador: clique com o botão direito e escolha “Salvar imagem como…”.</small><button class="btn btn-primary">Fechar</button>';
    ov.querySelector('button').addEventListener('click', function () { ov.remove(); });
    document.body.appendChild(ov);
  }
  function baixarArte(d, fmt, btn) {
    atvDl('arte da matéria (' + (fmt === 'capa' ? 'capa do site' : fmt === 'feed' ? 'feed 4:5' : 'stories 9:16') + ') — ' + (d && d.title || ''));
    var F = FMT[fmt], name = 'televisao-studio-' + slugify(d.title) + '-' + (fmt === 'capa' ? 'capa-site' : fmt === 'feed' ? 'feed-4x5' : 'stories-9x16') + '.png';
    var old = btn ? btn.textContent : ''; if (btn) { btn.disabled = true; btn.textContent = 'Preparando…'; }
    var done = function () { if (btn) { btn.disabled = false; btn.textContent = old; } };
    var svg = sizedSVG(d, fmt);
    svgToPng(svg, F[0], F[1]).then(function (blob) {
      return getDownloads().then(function (dl) {
        if (!dl) { showForSave(URL.createObjectURL(blob), name); return; }
        return dl.save({ filename: name, data: blob }).then(function () { toast('Arte salva: ' + name); }).catch(function (er) {
          if (er && (er.code === 'declined' || er.code === 'rate_limited')) return;
          showForSave(URL.createObjectURL(blob), name);
        });
      });
    }).catch(function () { showForSave(svgUrl(svg), name); }).then(done, done);
  }
  function legenda(d) {
    var tag = (EDN[d.ed] || 'Noticias').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '');
    return d.title + (d.description ? '\n\n' + d.description : '') + '\n\nLeia a matéria completa no portal da Televisão Studio (link na bio).' + (d.imgChoice === 'canva' ? '\n\nImagem ilustrativa gerada por IA.' : '') + '\n\n#Goias #Goiania #' + tag + ' #TelevisaoStudio';
  }
  function copiarLegenda(d) {
    var t = legenda(d);
    var ok = function () { toast('Legenda copiada. É só colar no Instagram.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, function () { fallbackCopy(t); });
    else fallbackCopy(t);
    function fallbackCopy(x) { var ta = document.createElement('textarea'); ta.value = x; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) { toast('Não deu para copiar aqui.', true); } ta.remove(); }
  }
  function mockHTML(d) {
    var av = '<img src="' + window.TVS_IMG.symbol + '" alt="">';
    var ico = function (p) { return '<svg viewBox="0 0 24 24">' + p + '</svg>'; };
    return '<p class="rv-q">Ver como fica</p><p class="rv-help">Assim cada arte aparece para o público.</p><div class="mk">' +
      '<div><h4>No portal</h4><div class="mk-site"><div class="bar"><i></i><i></i><i></i> televisaostudio.com.br/noticias</div><div class="in">' + arteSVG(d, 'capa', 'mkc' + d.id) +
      '<span class="ed">' + esc(EDN[d.ed] || 'Notícia') + ' · agora</span><span class="tt">' + esc(d.title) + '</span></div>' +
      '<div class="sb"><span><span>' + arteSVG(d, 'story', 'mks' + d.id) + '</span></span><span style="background:#333"><span></span></span><span style="background:#333"><span></span></span><em>Barra de Stories do site</em></div></div></div>' +
      '<div><h4>Instagram e Facebook (feed)</h4><div class="mk-ig"><div class="hd">' + av + 'televisaostudio</div>' + arteSVG(d, 'feed', 'mkf' + d.id).replace('<svg ', '<svg class="art" ') +
      '<div class="ac">' + ico('<path d="M12 21s-7-4.4-9.3-9A5.3 5.3 0 0 1 12 6.5 5.3 5.3 0 0 1 21.3 12C19 16.6 12 21 12 21z"/>') + ico('<path d="M21 12a8.5 8.5 0 0 1-12.7 7.4L3 21l1.6-5.1A8.5 8.5 0 1 1 21 12z"/>') + ico('<path d="M22 3 11 14M22 3l-7 18-4-7-7-4z"/>') + '</div>' +
      '<div class="cp"><b>televisaostudio</b> ' + esc(d.title) + ' · Leia no portal (link na bio)</div></div></div>' +
      '<div><h4>Stories e WhatsApp</h4><div class="mk-ph"><div class="sc">' + arteSVG(d, 'story', 'mkp' + d.id).replace('<svg ', '<svg class="art" ') + '<div class="pb"><i></i></div><div class="ah">' + av + 'televisaostudio · 1 min</div></div></div></div></div>' +
      '<div class="rv-acts"><button class="btn btn-primary" data-rv-go="arte">‹ Voltar para a aprovação da arte</button></div>';
  }
  function dlButtons(d, fmt) { return '<div class="dl"><button class="btn btn-ghost" data-dl="' + fmt + '">Baixar PNG</button>' + (fmt === 'feed' ? '<button class="btn btn-ghost" data-copy-leg>Copiar legenda</button>' : '') + '</div>'; }
  /* ---------- Fila de aprovação: cartões curtos + revisão em passos ---------- */
  ST.fq = 'aprovar';
  var STEP_N = { texto: 'Texto', imagem: 'Imagem', arte: 'Arte', video: 'Vídeo', publicar: 'Publicar' };
  var STEP_GO = { texto: 'Revisar texto', imagem: 'Escolher imagem', arte: 'Aprovar arte', publicar: 'Publicar' };
  function stOf(d) { return { texto: !!d.textoOk, imagem: !!d.imgChoice, arte: !!d.arteOk && !(d.arte && d.arte.st === 'refazendo') }; }
  function nextOf(d) { var s = stOf(d); return !s.texto ? 'texto' : !s.imagem ? 'imagem' : !s.arte ? 'arte' : 'publicar'; }
  function doneN(d) { var s = stOf(d); return (s.texto ? 1 : 0) + (s.imagem ? 1 : 0) + (s.arte ? 1 : 0); }
  function filaOrd(list) { return list.slice().sort(function (a, b) { return (b.plantao ? 1 : 0) - (a.plantao ? 1 : 0) || (b.head ? 1 : 0) - (a.head ? 1 : 0) || b.created - a.created; }); }
  /* prazos da fila: até 24h na fila; depois “Atrasadas”; factual parada há 72h é descartada (fica 7 dias em “Descartadas”); matéria fria não é descartada */
  var FILA_FRIAS = ['saude', 'servico', 'cultura'];
  function filaIdade(d) { return Math.max(0, (Date.now() / 1000 - (d.created || 0)) / 3600); }
  function filaFria(d) { return FILA_FRIAS.indexOf(d.ed) > -1 || !!d.recuperada; }
  function filaPrazo(d) {
    var h = filaIdade(d), hh = function (x) { x = Math.max(0, x); return x < 1 ? 'menos de 1 h' : Math.floor(x) + ' h'; };
    if (h < 24) return '<span class="fq-prazo' + (h >= 18 ? ' w' : '') + '">há ' + hh(h).replace('menos de 1 h', 'pouco') + ' · ' + (h >= 18 ? 'vence em ' + hh(24 - h) : 'prazo: 24 h') + '</span>';
    return '<span class="fq-prazo late">' + (filaFria(d) ? 'Atrasada · matéria fria: não é descartada' : 'Atrasada · descarte automático em ' + hh(72 - h)) + '</span>';
  }
  var FDESC = { d: null, busy: false, at: 0 };
  function filaDescLoad() {
    if (FDESC.busy || !(window.TVS_SRV && window.TVS_SRV.on()) || Date.now() - FDESC.at < 60000) return;
    FDESC.busy = true; window.TVS_SRV.req('fila_descartadas').then(function (j) { FDESC.busy = false; FDESC.at = Date.now(); FDESC.d = j.ok ? j.itens : []; render(); }).catch(function () { FDESC.busy = false; FDESC.d = []; });
  }
  function fqCard(d) {
    var s = stOf(d), nx = nextOf(d), n = doneN(d);
    var pill = function (k) { return '<span class="fq-st' + (s[k] ? ' ok' : nx === k ? ' now' : '') + '">' + (s[k] ? '✓' : '○') + ' ' + STEP_N[k] + '</span>'; };
    return '<button class="fq' + (d.plantao ? ' pl' : '') + '" data-fq-open="' + esc(d.id) + '" aria-label="' + esc(STEP_GO[nx]) + ': ' + esc(d.title) + '">' +
      '<span class="fq-th">' + arteSVG(d, 'capa', 'fq' + d.id + ((d.arte && d.arte.v) || 0) + (d.imgChoice || '')) + '</span>' +
      '<span style="min-width:0;display:block"><span class="fq-tags">' + (d.plantao ? '<span class="tag pl">PLANTÃO</span>' : '') + (d.head ? '<span class="tag mh">MANCHETE</span>' : '') + '<span class="tag">' + esc(EDN[d.ed] || 'Notícia') + '</span><small>' + fmtDate(d.created) + '</small></span>' +
      '<h3>' + esc(d.title) + '</h3><span class="fq-steps">' + pill('texto') + pill('imagem') + pill('arte') + '</span>' +
      fqTarja(d) + filaPrazo(d) + '<span class="fq-foot"><span class="fq-bar"><i style="width:' + Math.round(n / 3 * 100) + '%"></i></span><small>' + n + ' de 3</small><span class="fq-go' + (nx === 'publicar' ? ' pub' : '') + '">' + STEP_GO[nx] + ' ›</span></span></span></button>';
  }
  function filaSection(c, dep) {
    var inDep = function (d) { return d.dep !== 'pr' && (dep === 'bm') === bmOf(d); };
    var todas = filaOrd((c.drafts || []).filter(inDep)), late = todas.filter(function (d) { return filaIdade(d) >= 24; }), all = todas.filter(function (d) { return filaIdade(d) < 24; });
    var pend = all.filter(function (d) { return nextOf(d) !== 'publicar'; }), ready = all.filter(function (d) { return nextOf(d) === 'publicar'; });
    var venc = pend.filter(function (d) { return filaIdade(d) >= 18 && !d.plantao; }), resto = pend.filter(function (d) { return venc.indexOf(d) < 0; });
    var pub = (c.draftsPublished || []).filter(inDep), plc = pend.filter(function (d) { return d.plantao; }).length;
    var tab = function (k, l, n) { return '<button class="chip" data-fq-tab="' + k + '" aria-pressed="' + (ST.fq === k) + '">' + l + '<b>' + n + '</b></button>'; };
    var body;
    if (ST.fq === 'prontas') body = ready.length ? ready.map(fqCard).join('') : '<div class="empty"><strong>Nada pronto ainda</strong>Quando texto, imagem e arte estiverem aprovados, a notícia aparece aqui para publicar.</div>';
    else if (ST.fq === 'publicadas') body = pub.length ? pub.map(function (p) { var i = (c.draftsPublished || []).indexOf(p); return '<div class="fq-pubd"><b>✓ PUBLICADA' + (p.story ? ' · NOS STORIES' : '') + '</b><span>' + esc(p.title) + '</span><small>' + esc(EDN[p.ed] || '') + ' · ' + fmtDate(p.at) + '</small>' + (p.snap ? '<div class="acts"><button class="btn btn-ghost" data-pub-dl="feed" data-i="' + i + '">Baixar post do feed</button><button class="btn btn-ghost" data-pub-dl="story" data-i="' + i + '">Baixar stories</button><button class="btn btn-ghost" data-pub-copy data-i="' + i + '">Copiar legenda</button></div>' : '') + '</div>'; }).join('') : '<div class="empty"><strong>Nenhuma publicada ainda</strong>As notícias que vocês publicarem pela fila aparecem aqui.</div>';
    else if (ST.fq === 'atrasadas') body = '<p class="fq-note">Matérias com mais de 24 horas na fila. Ainda dá para publicar ou descartar. As factuais (cidade, política, esportes, economia…) são descartadas sozinhas 48 horas depois; as frias (saúde) ficam.</p>' + (late.length ? late.map(fqCard).join('') : '<div class="empty"><strong>Nada atrasado</strong>Todas as matérias da fila têm menos de 24 horas.</div>');
    else if (ST.fq === 'descartadas') {
      filaDescLoad();
      var dl = (FDESC.d || []).filter(function (x) { return x.dep !== 'pr' && (dep === 'bm') === (x.dep === 'bm'); });
      body = '<p class="fq-note">Descartadas automaticamente por ficarem paradas mais de 72 horas. Ficam aqui por 7 dias e podem voltar para a fila.</p>' +
        (FDESC.d === null ? '<div class="empty">Carregando…</div>' : dl.length ? dl.map(function (x) { return '<div class="fq-pubd"><b style="color:var(--muted)">DESCARTADA · ' + fmtDate(x.descartada) + '</b><span>' + esc(x.title) + '</span><small>' + esc(EDN[x.ed] || '') + ' · criada ' + fmtDate(x.created) + '</small><button type="button" class="btn btn-ghost" data-fq-rec="' + esc(x.id) + '">Recuperar para a fila</button></div>'; }).join('') : '<div class="empty"><strong>Nenhuma descartada</strong>Nos últimos 7 dias nada foi descartado.</div>');
    }
    else body = (venc.length ? '<div class="fq-venc"><b>Vencendo</b><span>' + venc.length + ' matéria' + (venc.length > 1 ? 's' : '') + ' perto de completar 24 horas na fila. Aprove antes de atrasar.</span></div>' + venc.map(fqCard).join('') + (resto.length ? '<h3 class="fq-h">Mais recentes</h3>' : '') : '') +
      (resto.length ? resto.map(fqCard).join('') : venc.length ? '' : '<div class="empty"><strong>Tudo em dia!</strong>Não há nada esperando a sua aprovação. Os próximos rascunhos chegam no próximo ciclo.</div>');
    return '<section class="rd-sec" id="rd-fila"><h2 class="sec-title">Fila de aprovação</h2><div id="rd-newbar"></div>' +
      '<div class="fq-sum">' + (pend.length ? '<b>' + pend.length + '</b><span>notícia' + (pend.length > 1 ? 's' : '') + ' para você aprovar</span>' : '<b>✓</b><span>Nada esperando por você</span>') +
      (ready.length ? '<span style="color:#6ee787">· ' + ready.length + ' pronta' + (ready.length > 1 ? 's' : '') + ' para publicar</span>' : '') + (plc ? '<em>' + plc + ' plantão urgente</em>' : '') + '</div>' +
      '<div class="chips fq-tabs">' + tab('aprovar', 'Para aprovar', pend.length) + tab('prontas', 'Prontas para publicar', ready.length) + tab('atrasadas', 'Atrasadas', late.length) + tab('publicadas', 'Publicadas', pub.length) + tab('descartadas', 'Descartadas', (FDESC.d || []).filter(function (x) { return x.dep !== 'pr' && (dep === 'bm') === (x.dep === 'bm'); }).length) + '</div>' +
      '<div class="fq-list">' + body + '</div></section>';
  }
  var RV = { id: null, step: 'texto', editing: false, rejecting: false, mock: false, story: true, done: null };
  function rvDraft() { return (ST.content.drafts || []).filter(function (x) { return x.id === RV.id; })[0]; }
  function openReview(id, step) { RV.author = ''; RV.editor = ''; RV.id = id; RV.editing = false; RV.rejecting = false; RV.mock = false; RV.done = null; RV.story = true; var d = rvDraft(); if (!d) { closeSheet(); return; } RV.head = !!d.head; RV.step = step || nextOf(d); drawReview(); }
  function drawReview() {
    if (RV.done) { drawDone(); return; }
    var d = rvDraft(); if (!d) { closeSheet(); render(); return; }
    var s = stOf(d), steps = ['texto', 'imagem', 'arte', 'video', 'publicar'], idx = steps.indexOf(RV.step), hasV = !!(d.video || d.vfile);
    var head = '<div class="sheet-head"><h2>' + (d.plantao ? '<span style="color:#ff3d00">PLANTÃO · </span>' : d.head ? '<span style="color:var(--o1)">MANCHETE · </span>' : '') + esc(EDN[d.ed] || 'Notícia') + '</h2><button class="icon-btn" data-sheetclose aria-label="Fechar">' + ico('close') + '</button></div>' +
      '<div class="rv-steps">' + steps.map(function (k, i) { var ok = k === 'publicar' ? false : k === 'video' ? hasV : s[k]; return '<button class="' + (ok ? 'ok' : '') + (k === RV.step ? ' cur' : '') + '" data-rv-go="' + k + '"><i>' + (ok ? '✓' : (k === 'video' ? '+' : i > 3 ? i : i + 1)) + '</i>' + STEP_N[k] + (k === 'video' ? '<small class="opt">opcional</small>' : '') + '</button>'; }).join('') + '</div>';
    var main = '';
    if (RV.mock && RV.step === 'arte') { main = mockHTML(d); }
    else if (RV.step === 'texto') {
      if (RV.editing) {
        main = '<p class="rv-q">Editar o texto</p><p class="rv-help">Ajuste o que quiser. Ao salvar, o texto fica aprovado.</p><div class="rv-edit">' +
          '<label>Título<input id="rv-title" maxlength="140" value="' + esc(d.title) + '"></label><label>Linha fina<textarea id="rv-desc" maxlength="300" style="min-height:70px">' + esc(d.description || '') + '</textarea></label>' +
          '<label>Texto da matéria<textarea id="rv-body" maxlength="8000" style="min-height:220px">' + esc(d.body || '') + '</textarea></label></div>' +
          '<div class="rv-acts"><button class="btn btn-primary" data-rv="save">Salvar e aprovar texto</button><button class="btn btn-ghost" data-rv="cancel-edit">Cancelar</button></div>';
      } else {
        main = '<p class="rv-q">1. O texto está bom para publicar?</p><p class="rv-help">Leia a matéria e as fontes. O Revisor Final (IA) já aprovou.</p>' +
          '<div class="rv-body"><h4>' + esc(d.title) + '</h4>' + (d.description ? '<p class="lf">' + esc(d.description) + '</p>' : '') +
          String(d.body || '').split(/\n+/).filter(Boolean).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') +
          (d.sources && d.sources.length ? '<ul class="dr-src">' + d.sources.map(function (x) { return '<li>Fonte: ' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + '</div>' +
          '<div class="dr-par" style="margin-top:10px">' + miniAv(9, 'rv' + d.id) + '<span><b>Revisor Final (IA):</b> ' + esc(d.iaNote || '') + '</span></div>' +
          (RV.rejecting ? '<div class="dr-why"><label class="sr-only" for="rv-why">Motivo da recusa</label><input id="rv-why" placeholder="Motivo (opcional): ex. fonte fraca, assunto repetido"><button class="btn btn-primary" data-rv="reject-ok">Confirmar recusa</button><button class="btn btn-ghost" data-rv="reject-cancel">Voltar</button></div>' :
          '<div class="rv-acts">' + (s.texto ? '<button class="btn btn-primary" data-rv-go="imagem">Texto aprovado ✓ · Próximo passo</button>' : '<button class="btn btn-primary" data-rv="texto_ok">Aprovar texto</button>') + '<button class="btn btn-ghost" data-rv="edit">Editar</button><button class="btn btn-ghost" data-rv="reject">Recusar notícia</button></div>');
      }
    } else if (RV.step === 'imagem') {
      main = '<p class="rv-q">2. Qual imagem vai na notícia?</p><p class="rv-help">Toque em “Usar esta” na opção que preferir. A imagem é opcional.</p>' + imageBlock(d) +
        '<div class="rv-acts">' + (d.imgChoice === 'none' ? '<button class="btn btn-primary" data-rv-go="arte">Sem imagem ✓ · Próximo passo</button>' : '<button class="btn btn-ghost" data-img-pick="' + esc(d.id) + '" data-pick="none">Seguir sem imagem (só a arte da marca)</button>') +
        (d.imgChoice && d.imgChoice !== 'none' ? '<button class="btn btn-primary" data-rv-go="arte">Imagem escolhida ✓ · Próximo passo</button>' : '') + '</div>';
    } else if (RV.step === 'arte') {
      var a = d.arte || { v: 0, st: 'aprovada' };
      if (a.st === 'refazendo') main = '<p class="rv-q">3. A arte está aprovada?</p><div class="art-busy"><span class="typing"><i></i><i></i><i></i></span>Os designers estão criando a nova versão. Ela aparece aqui em alguns segundos…</div>';
      else main = '<p class="rv-q">3. A arte está aprovada?</p><p class="rv-help">Confira a capa do site, o post e o stories.' + (d.imgChoice === 'canva' ? ' A imagem do Canva já está no fundo.' : '') + '</p>' +
        '<div class="rv-art">' + ['capa', 'feed', 'story'].map(function (f) { return '<figure' + (f === 'capa' ? '' : ' class="tall"') + '>' + arteSVG(d, f, 'r' + f + d.id + a.v + d.imgChoice) + '<figcaption>' + (f === 'capa' ? 'Capa do site · 16:9' : f === 'feed' ? 'Post do feed · 4:5' : 'Stories · 9:16') + '</figcaption><span class="dest ' + DEST[f][0] + '">' + DEST[f][1] + '</span>' + dlButtons(d, f) + '</figure>'; }).join('') + '</div>' +
        '<div class="dr-par" style="margin-top:10px">' + miniAv(15, 'rva' + d.id) + '<span><b>Revisor de Arte (IA):</b> ' + esc(a.note || 'Identidade correta e leitura boa no celular.') + '</span></div>' +
        '<div class="rv-acts">' + (s.arte ? '<button class="btn btn-primary" data-rv-go="video">Arte aprovada ✓ · Próximo passo</button>' : '<button class="btn btn-primary" data-rv="arte_ok">Aprovar arte</button>') + '<button class="btn btn-ghost" data-rv="mock">Ver como fica</button><button class="btn btn-ghost" data-rv="arte_redo">Pedir nova arte</button></div>';
    } else if (RV.step === 'video') {
      var vprev = d.vfile ? '<video src="' + esc(d.vfile) + '" controls playsinline preload="metadata"></video>' : d.video ? '<a href="' + esc(d.video) + '" target="_blank" rel="noopener">' + esc(d.video) + '</a>' : '';
      main = '<p class="rv-q">Vai ter vídeo nesta notícia? <span class="opt-t">opcional</span></p><p class="rv-help">Cole o link do YouTube do telejornal ou envie e grave o vídeo pelo aparelho. Com vídeo, a matéria ganha o botão “Assistir ao vídeo”.' + (d.plantao ? ' Recomendado para plantão.' : '') + '</p>' +
        (hasV ? '<div class="rv-vid"><b>✓ ' + (d.vfile ? 'Vídeo enviado' : 'Link do YouTube') + '</b>' + vprev + '<button class="btn btn-ghost" data-rv="vclear">Remover vídeo</button></div>' : '') +
        '<div class="rv-vbox"><label for="rv-vurl">Link do YouTube</label><div class="rv-vrow"><input id="rv-vurl" type="url" inputmode="url" placeholder="https://youtube.com/watch?v=..." value="' + esc(d.video || '') + '"><button class="btn btn-ghost" data-rv="vurl">Usar link</button></div>' +
        '<span class="rv-or">ou</span><div class="rv-vrow">' + (MOBILE ? '<label class="btn btn-primary">Gravar agora<input type="file" hidden accept="video/*" capture="environment" data-rv-vfile></label>' : '') +
        '<label class="btn ' + (MOBILE ? 'btn-ghost' : 'btn-primary') + '">Escolher vídeo do aparelho<input type="file" hidden accept="video/mp4,video/quicktime,video/webm,video/x-m4v,video/3gpp" data-rv-vfile></label></div><small>MP4, MOV ou WEBM.</small></div>' +
        '<div class="rv-acts">' + (hasV ? '<button class="btn btn-primary" data-rv-go="publicar">Vídeo pronto ✓ · Próximo passo</button>' : '<button class="btn btn-primary" data-rv-go="publicar">Seguir sem vídeo</button>') + '</div>';
    } else {
      var all = s.texto && s.imagem && s.arte;
      var row = function (k, txt) { return '<div class="' + (s[k] ? 'ok' : '') + '"><i>' + (s[k] ? '✓' : '!') + '</i><span>' + STEP_N[k] + '</span><small>' + txt + '</small></div>'; };
      var imgTxt = d.imgChoice === 'canva' ? 'Canva (IA) — legenda “Imagem ilustrativa gerada por IA”' : d.imgChoice === 'none' ? 'Sem imagem — arte da marca' : d.imgChoice ? 'Adobe Stock — licenciar antes' : 'Falta escolher';
      main = '<p class="rv-q">Tudo certo para publicar?</p><p class="rv-help">' + (all ? 'As três etapas estão aprovadas.' : 'Ainda falta aprovar uma etapa: toque nela para voltar.') + '</p>' +
        '<div class="rv-sum">' + row('texto', s.texto ? 'Aprovado' : 'Falta aprovar') + row('imagem', imgTxt) + row('arte', s.arte ? 'Aprovada' : 'Falta aprovar') + '<div class="ok"><i>' + (hasV ? '✓' : '–') + '</i><span>Vídeo</span><small>' + (d.vfile ? 'Vídeo enviado' : d.video ? 'Link do YouTube' : 'Sem vídeo (opcional)') + '</small></div></div>' +
        (String(d.imgChoice || '').indexOf('stock:') === 0 ? '<p class="rv-help" style="margin-top:10px;color:var(--o1)">Lembrete: licencie a foto nº ' + esc(d.imgChoice.slice(6)) + ' no Adobe Stock antes de publicar no site real.</p>' : '') +
        '<div class="rv-by"><p>Assinatura <small>(opcional)</small></p><div class="pk-row"><label class="pk-f"><span>Autor</span><input id="rv-author" list="rv-names" maxlength="80" value="' + esc(RV.author || '') + '" placeholder="Em branco: sem assinatura"></label><label class="pk-f"><span>Editor responsável</span><input id="rv-editor" list="rv-names" maxlength="80" value="' + esc(RV.editor || '') + '" placeholder="Em branco: sem assinatura"></label></div><datalist id="rv-names">' + [ST.account.name].concat((ST.team || []).map(function (u) { return u.name; })).filter(Boolean).filter(function (v, i, a) { return a.indexOf(v) === i; }).map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist></div>' +
        '<label class="rv-check"><input type="checkbox" id="rv-head"' + (RV.head ? ' checked' : '') + '><span>Fixar como <b>manchete</b> da página Notícias<small>' + (d.head ? 'O Revisor Final sugeriu esta matéria como manchete. ' : '') + 'Ela fica no destaque até você escolher outra. Só uma matéria é manchete por vez.</small></span></label>' +
        '<label class="rv-check"><input type="checkbox" id="rv-story"' + (RV.story ? ' checked' : '') + '><span>Mostrar também na <b>barra de Stories do site</b><small>A arte de stories aparece no topo do portal por 24 horas e leva o leitor para a matéria.</small></span></label>' +
        '<div class="rv-acts"><button class="btn btn-primary" data-rv="publish"' + (all ? '' : ' disabled') + ' style="min-width:220px">' + (all ? 'Publicar agora' : 'Aprove as etapas para publicar') + '</button></div>';
    }
    var nav = '<div class="rv-nav">' + (idx > 0 ? '<button class="btn btn-ghost" data-rv-go="' + steps[idx - 1] + '">‹ Voltar</button>' : '<span></span>') + (idx < steps.length - 1 ? '<button class="btn btn-ghost" data-rv-go="' + steps[idx + 1] + '">Pular ›</button>' : '<span></span>') + '</div>';
    sheet.innerHTML = '<div class="sheet-box wide">' + head + main + nav + '</div>';
    sheet.hidden = false; document.body.style.overflow = 'hidden';
  }

  function drawDone() {
    var d = RV.done;
    sheet.innerHTML = '<div class="sheet-box wide"><div class="sheet-head"><h2>Publicada</h2><button class="icon-btn" data-sheetclose aria-label="Fechar">' + ico('close') + '</button></div>' +
      '<div class="pub-ok"><b>✓ Notícia no ar no portal</b><p>' + esc(d.title) + '</p>' + (RV.story ? '<p>Também está na barra de Stories do site por 24 horas.</p>' : '') + '</div>' +
      '<p class="rv-q" style="margin-top:18px">Agora poste nas redes sociais</p><p class="rv-help">Baixe as artes e copie a legenda pronta.</p>' +
      '<div class="pub-dl"><button class="btn btn-primary" data-done-dl="feed">Baixar post do feed (4:5)</button><button class="btn btn-primary" data-done-dl="story">Baixar stories (9:16)</button><button class="btn btn-ghost" data-done-copy>Copiar legenda do Instagram</button></div>' +
      '<div class="rv-nav"><span></span><button class="btn btn-ghost" data-done-close>Concluir</button></div></div>';
    sheet.hidden = false; document.body.style.overflow = 'hidden';
  }
  function rvAfter(j, nextStep) { toast(j.msg); render(); if (nextStep) { RV.step = nextStep; RV.editing = false; RV.rejecting = false; } drawReview(); }
  sheet.addEventListener('click', function (e) {
    var t;
    if (RV.done && (t = e.target.closest('[data-done-dl], [data-done-copy], [data-done-close], [data-sheetclose]'))) {
      e.stopPropagation();
      if (t.hasAttribute('data-done-dl')) baixarArte(RV.done, t.getAttribute('data-done-dl'), t);
      else if (t.hasAttribute('data-done-copy')) copiarLegenda(RV.done);
      else { RV.done = null; closeSheet(); render(); }
      return;
    }
    if (!RV.id || !sheet.querySelector('.rv-steps')) return;
    var d = rvDraft();
    if ((t = e.target.closest('[data-dl]'))) { e.stopPropagation(); baixarArte(d, t.getAttribute('data-dl'), t); return; }
    if (e.target.closest('[data-copy-leg]')) { e.stopPropagation(); copiarLegenda(d); return; }
    if (e.target.id === 'rv-story') { RV.story = e.target.checked; return; }
    if (e.target.id === 'rv-head') { RV.head = e.target.checked; return; }
    if (e.target.id === 'rv-author') { RV.author = e.target.value; return; }
    if (e.target.id === 'rv-editor') { RV.editor = e.target.value; return; }
    if ((t = e.target.closest('[data-rv-go]'))) { e.stopPropagation(); RV.step = t.getAttribute('data-rv-go'); RV.editing = false; RV.rejecting = false; RV.mock = false; drawReview(); return; }
    if ((t = e.target.closest('[data-img-pick]'))) {
      e.stopPropagation(); var pk = t.getAttribute('data-pick');
      api({ action: 'img_pick', id: RV.id, pick: pk }).then(function (j) { pushFeed(10, pk === 'canva' ? 'Aplicou a imagem do Canva no fundo das artes' : pk === 'none' ? 'A equipe seguiu sem imagem: vale a arte da marca' : pk ? 'Registrou a foto do Adobe Stock escolhida' : 'A equipe removeu a escolha de imagem'); rvAfter(j, pk ? 'arte' : null); });
      return;
    }
    if (!(t = e.target.closest('[data-rv]'))) return;
    e.stopPropagation();
    var a = t.getAttribute('data-rv');
    if (a === 'mock') { RV.mock = true; drawReview(); }
    else if (a === 'texto_ok') api({ action: 'texto_ok', id: RV.id }).then(function (j) { pushFeed(9, 'A equipe aprovou o texto de uma notícia', 'ok'); rvAfter(j, 'imagem'); });
    else if (a === 'edit') { RV.editing = true; drawReview(); }
    else if (a === 'cancel-edit') { RV.editing = false; drawReview(); }
    else if (a === 'save') api({ action: 'draft_update', id: RV.id, title: document.getElementById('rv-title').value, description: document.getElementById('rv-desc').value, body: document.getElementById('rv-body').value }).then(function (j) { rvAfter(j, 'imagem'); }).catch(function (er) { toast(er.message, true); });
    else if (a === 'reject') { RV.rejecting = true; drawReview(); var w = document.getElementById('rv-why'); if (w) w.focus(); }
    else if (a === 'reject-cancel') { RV.rejecting = false; drawReview(); }
    else if (a === 'reject-ok') api({ action: 'draft_reject', id: RV.id, why: document.getElementById('rv-why').value }).then(function (j) { toast(j.msg); RV.id = null; closeSheet(); render(); });
    else if (a === 'arte_ok') api({ action: 'arte_ok', id: RV.id }).then(function (j) { pushFeed(15, 'A equipe aprovou a arte de uma notícia', 'ok'); rvAfter(j, 'video'); });
    else if (a === 'arte_redo') {
      var rid = RV.id;
      api({ action: 'arte_redo', id: rid }).then(function (j) {
        pushFeed(10, 'Recebeu pedido de nova arte da equipe e mandou novo briefing'); rvAfter(j, 'arte');
        setTimeout(function () { api({ action: 'arte_done', id: rid, note: 'Nova versão com outro layout; título legível e identidade correta.' }).then(function () { pushFeed(15, '<b class="v">APROVOU</b> a nova versão da arte', 'ok'); render(); if (RV.id === rid && !sheet.hidden) drawReview(); }); }, 5000);
      });
    } else if (a === 'vurl') {
      var vv = (document.getElementById('rv-vurl') || {}).value || '';
      if (!/^https?:\/\/\S+\.\S+/.test(vv)) { toast('Cole um link válido, começando com https://', true); return; }
      api({ action: 'draft_video', id: RV.id, video: vv }).then(function (j) { rvAfter(j); }).catch(function (er) { toast(er.message, true); });
    } else if (a === 'vclear') {
      api({ action: 'draft_video', id: RV.id, clear: '1' }).then(function (j) { rvAfter(j); });
    } else if (a === 'publish') {
      t.disabled = true; t.textContent = 'Publicando…';
      var ra = document.getElementById('rv-author'), re2 = document.getElementById('rv-editor'); if (ra) RV.author = ra.value.trim(); if (re2) RV.editor = re2.value.trim();
      var snap = JSON.parse(JSON.stringify(d)); delete snap.img; if (d.imgChoice === 'canva' && d.img) snap.img = { canva: d.img.canva };
      api({ action: 'draft_approve', id: RV.id, img: arteDataUrl(Object.assign({}, d, { head: false })), head: RV.head ? '1' : '', author: RV.author || '', editor: RV.editor || '', story: RV.story ? svgUrl(sizedSVG(d, 'story')) : '' }).then(function (j) { pushFeed(9, 'A equipe publicou “' + esc(d.title.slice(0, 50)) + '…” na aba Notícias' + (RV.story ? ' e na barra de Stories' : ''), 'ok'); toast(j.msg); RV.id = null; RV.done = snap; ST.fq = 'publicadas'; render(); drawDone(); });
    }
  }, true);
  sheet.addEventListener('change', function (e) {
    var t = e.target; if (!t.matches('[data-rv-vfile]')) return;
    e.stopPropagation();
    var f = t.files && t.files[0]; if (!f || !RV.id) return;
    toast('Anexando o vídeo…');
    api({ action: 'draft_video', id: RV.id, file: f }).then(function (j) { rvAfter(j); }).catch(function (er) { toast(er.message, true); });
  }, true);
  work.addEventListener('click', function (e) {
    var t;
    if ((t = e.target.closest('[data-fq-tab]'))) { ST.fq = t.getAttribute('data-fq-tab'); render(); return; }
    if ((t = e.target.closest('[data-fq-rec]'))) {
      t.disabled = true;
      window.TVS_SRV.req('draft_unarchive', { id: t.getAttribute('data-fq-rec') }).then(function (j) {
        if (!j.ok) { t.disabled = false; toast(j.error || 'Não foi possível recuperar.', true); return; }
        FDESC.at = 0; FDESC.d = null; toast('Matéria de volta na fila, com prazo novo.');
        return window.TVS_SRV.full().then(function () { if (window.TVS_ADMIN_RELOAD) window.TVS_ADMIN_RELOAD(); ST.fq = 'aprovar'; render(); });
      }).catch(function () { t.disabled = false; toast('Sem conexão. Tente de novo.', true); });
      return;
    }
    if ((t = e.target.closest('[data-pub-dl], [data-pub-copy]'))) { var pp = (ST.content.draftsPublished || [])[+t.getAttribute('data-i')]; if (pp && pp.snap) { if (t.hasAttribute('data-pub-dl')) baixarArte(pp.snap, t.getAttribute('data-pub-dl'), t); else copiarLegenda(pp.snap); } return; }
    if ((t = e.target.closest('[data-fq-open]'))) { openReview(t.getAttribute('data-fq-open')); }
  });
  function renderRedacao() {
    var c = ST.content, fila = (c.drafts || []).filter(function (d) { return !bmOf(d); }).sort(function (a, b) { return (b.plantao ? 1 : 0) - (a.plantao ? 1 : 0) || (b.head ? 1 : 0) - (a.head ? 1 : 0); });
    var rej = c.draftsRejected || [];
    RD.fresh = 0;
    return AU_CSS + '<div class="work-head"><h1>Redação</h1></div>' + autoCard('rd') +
//<fora>
      '<p class="work-lead">16 agentes: 10 pesquisam, escrevem e revisam as notícias de Goiás e do governo federal; 6 criam as artes de cada notícia. Com a publicação automática ligada, os textos saem sozinhos dentro do limite do dia; crime, acusação, investigação, Justiça e Plantão sempre esperam a aprovação de vocês.</p>' +
//</fora>
//=equipe:       '<p class="work-lead">Notícias esperando a aprovação de vocês.</p>' +
//<fora>
      regraOuro() + ((window.TVS_SRV && window.TVS_SRV.on()) ? '<span class="rd-flag">Os rascunhos reais dos agentes chegam nesta fila a cada 3 horas. O painel “Equipe trabalhando agora” é apenas ilustrativo.</span>' : '<span class="rd-flag">Prévia: a equipe abaixo é uma simulação visual e os rascunhos são de exemplo, para testar o fluxo. Os rascunhos reais dos ciclos automáticos ficam na pasta “redacao/rascunhos” do Project no Claude.</span>') +
//</fora>
//=equipe:       '' +
      '<div class="rd-top"><div class="rd-stat"><b>' + fila.length + '</b><span>textos aguardando aprovação</span></div><div class="rd-stat"><b>' + rej.length + '</b><span>reprovados pelo Revisor Final</span></div><div class="rd-stat"><b id="rd-next">--:--:--</b><span>para o próximo ciclo (a cada 3 h)</span></div><div class="rd-stat"><b>' + fila.filter(function (x) { return !x.arteOk; }).length + '</b><span>artes aguardando aprovação</span></div></div>' +
      kitSection('rd') +
      filaSection(c, 'rd') +
      (rej.length ? '<details class="rd-rej"><summary>Reprovados pela IA (' + rej.length + ') · toque para ver</summary>' + rej.map(function (r) {
        return '<article class="dr mini"><div class="dr-tags"><span class="tag">' + esc(EDN[r.ed] || '') + '</span><small>por ' + esc(AG[r.agent || 0] ? AG[r.agent || 0][0] : 'Redação') + ' · ' + fmtDate(r.created) + '</small></div><h3>' + esc(r.title) + '</h3><div class="dr-par no">' + miniAv(9, 'r' + r.id) + '<span>' + esc(r.iaNote) + '</span></div><div class="dr-acts"><button class="btn btn-ghost" data-rd-rescue="' + esc(r.id) + '">Resgatar para a fila</button></div></article>';
      }).join('') + '</details>' : '') +
//<fora>
      '<div class="rd-grid"><section><h2 class="sec-title" style="margin-top:0;display:flex;align-items:center;gap:10px">Equipe trabalhando agora <span class="live-dot">AO VIVO</span></h2><div id="rd-team"><p class="rd-team-h">Jornalismo · 10 agentes</p><div class="rd-team">' + AG.slice(0, 10).map(agentCard).join('') + '</div><p class="rd-team-h">Design · 6 agentes</p><div class="rd-team">' + AG.slice(10).map(function (a, k) { return agentCard(a, k + 10); }).join('') + '</div></div></section>' +
      '<aside class="rd-feed"><h2>Atividade da redação</h2><div class="rd-list" id="rd-feed">' + RD.feed.map(feedRow).join('') + '</div></aside></div>' +
//</fora>
//<fora>
      '<section class="rd-sec"><details class="rd-man"><summary>Manual da Redação: as regras que os agentes seguem</summary><ul>' +
        '<li><b>Regra de ouro do portal:</b> não plagiar notícias de outros portais, jornais e jornalistas; sempre dar crédito às fontes; não inventar informações e não delirar.</li>' +
        '<li>Cobertura: Estado de Goiás e governo federal, nas editorias Cidade, Política, Economia, Esportes, Entretenimento e Saúde, mais o Plantão.</li>' +
        '<li>Só fatos com fonte real e recente. Nada inventado: nenhum número, citação, nome ou cargo sem fonte.</li>' +
        '<li>Nunca copiar texto de outro veículo: escrever com palavras próprias e creditar a fonte com link.</li>' +
        '<li>Política com equilíbrio e sem opinião. Não expor vítimas, menores ou suspeitos.</li>' +
        '<li>Saúde sempre com a orientação oficial, sem recomendação médica individual.</li>' +
        '<li>Até 2 matérias por editoria a cada ciclo. Melhor nenhuma matéria do que uma fraca ou repetida.</li>' +
        '<li>Fluxo: Pauteiro → Repórteres e Plantão → Checador → Revisor Final (IA) → Diretor de Arte e designers → Revisor de Arte (IA) → aprovação final da equipe (texto e arte).</li><li>Artes gráficas nas cores da Televisão Studio, sem logos ou ilustrações de terceiros.</li><li>Imagens: até 3 fotos do Adobe Stock por notícia (preferência para as gratuitas, licenciadas pela equipe) e, só no plantão e na manchete, uma imagem realista gerada no Canva com a legenda “Imagem ilustrativa gerada por IA”.</li></ul></details></section>';
//</fora>
//=equipe:       '';
  }
  function rdTick() {
    var team = document.getElementById('rd-team');
    var nx = document.getElementById('rd-next');
    if (nx) { var s = Math.max(0, Math.floor((nextCycle() - new Date()) / 1000)); nx.textContent = ('0' + Math.floor(s / 3600)).slice(-2) + ':' + ('0' + Math.floor(s % 3600 / 60)).slice(-2) + ':' + ('0' + s % 60).slice(-2); }
    if (!team || document.getElementById('adm').hidden) return;
    RD.tick++;
    if (RD.tick % 2) return;
    var i = Math.floor(Math.random() * BM0), a = AG[i]; if (!a) return;
    RD.step[i] = (RD.step[i] + 1) % a[5].length;
    var k = RD.step[i], last = k === a[5].length - 1;
    RD.on[i] = !last;
    var el = document.getElementById('ag-' + i);
    if (el) {
      el.classList.toggle('on', RD.on[i]);
      document.getElementById('ag-st-' + i).textContent = a[5][k] + (last ? '' : '…');
      document.getElementById('ag-pr-' + i).style.width = Math.round((k + 1) / a[5].length * 100) + '%';
      document.getElementById('ag-pl-' + i).textContent = RD.on[i] ? 'Trabalhando' : 'Aguardando';
    }
    var msg = a[5][k], cls = '';
    if (i === 15 && k >= 2) { var ok2 = Math.random() > 0.3; msg = '<b class="v">' + (ok2 ? 'APROVOU' : 'PEDIU NOVA ARTE') + '</b> · arte de ' + ['Cidade', 'Política', 'Economia', 'Esportes', 'Entretenimento', 'Saúde'][Math.floor(Math.random() * 6)] + (ok2 ? '' : ' · título cortado no stories'); cls = ok2 ? 'ok' : 'no'; }
    if (i === 9 && k >= 2) { var ok = Math.random() > 0.25; msg = '<b class="v">' + (ok ? 'APROVOU' : 'REPROVOU') + '</b> um rascunho de ' + ['Cidade', 'Política', 'Economia', 'Esportes', 'Entretenimento', 'Saúde'][Math.floor(Math.random() * 6)] + (ok ? '' : ' · fonte não confirmada'); cls = ok ? 'ok' : 'no'; }
    pushFeed(i, msg, cls);
    var fd = document.getElementById('rd-feed'); if (fd) fd.insertAdjacentHTML('afterbegin', feedRow(RD.feed[0]));
    if (fd && fd.children.length > 40) fd.removeChild(fd.lastChild);
    // de tempos em tempos, um rascunho novo chega na fila
    if (RD.tick % 24 === 0 && RD.poolIdx < POOL.length && !(window.TVS_SRV && window.TVS_SRV.on())) {
      var nd = POOL[RD.poolIdx++];
      api({ action: 'draft_add', draft: JSON.stringify(nd) }).then(function () {
        RD.fresh++;
        pushFeed(9, '<b class="v">APROVOU</b> “' + esc(nd.title.slice(0, 60)) + '…” e mandou para a fila da equipe', 'ok');
        var f2 = document.getElementById('rd-feed'); if (f2) f2.insertAdjacentHTML('afterbegin', feedRow(RD.feed[0]));
        var nb = document.getElementById('rd-newbar');
        if (nb) nb.innerHTML = '<div class="rd-newbar"><span>' + RD.fresh + ' rascunho' + (RD.fresh > 1 ? 's novos chegaram' : ' novo chegou') + ' na fila</span><button class="btn btn-primary" data-rd-refresh>Atualizar fila</button></div>';
        renderNav();
      });
    }
  }
  setInterval(rdTick, 1000);
  work.addEventListener('click', function (e) {
    var t;
    if (artAction(e)) return;
    var ip = e.target.closest('[data-img-pick]');
    if (ip) { api({ action: 'img_pick', id: ip.getAttribute('data-img-pick'), pick: ip.getAttribute('data-pick') }).then(function (j) { pushFeed(10, ip.getAttribute('data-pick') === 'canva' ? 'Aplicou a imagem do Canva no fundo das artes' : ip.getAttribute('data-pick') ? 'Registrou a foto do Adobe Stock escolhida pela equipe' : 'A equipe removeu a escolha de imagem'); toast(j.msg); render(); }); return; }
    if ((t = e.target.closest('[data-rd-refresh]'))) { render(); return; }
    if ((t = e.target.closest('[data-rd-ok]'))) {
      var idk = t.getAttribute('data-rd-ok'); t.disabled = true; t.textContent = 'Publicando…';
      api({ action: 'draft_approve', id: idk, img: (function () { var dx = (ST.content.drafts || []).filter(function (x) { return x.id === idk; })[0]; return dx ? arteDataUrl(dx) : ''; })() }).then(function (j) { pushFeed(9, 'A equipe aprovou e publicou uma matéria na aba Notícias', 'ok'); toast(j.msg); render(); }).catch(function (er) { toast(er.message, true); });
      return;
    }
    if ((t = e.target.closest('[data-rd-no]'))) {
      var card = t.closest('.dr'); if (card.querySelector('.dr-why')) return;
      t.closest('.dr-acts').insertAdjacentHTML('afterend', '<div class="dr-why"><label class="sr-only" for="why-' + esc(t.getAttribute('data-rd-no')) + '">Motivo da recusa</label><input id="why-' + esc(t.getAttribute('data-rd-no')) + '" placeholder="Motivo (opcional): ex. fonte fraca, assunto já publicado"><button class="btn btn-primary" data-rd-noconf="' + esc(t.getAttribute('data-rd-no')) + '">Confirmar recusa</button></div>');
      card.querySelector('.dr-why input').focus();
      return;
    }
    if ((t = e.target.closest('[data-rd-noconf]'))) {
      var w = t.parentNode.querySelector('input').value;
      api({ action: 'draft_reject', id: t.getAttribute('data-rd-noconf'), why: w }).then(function (j) { toast(j.msg); render(); });
      return;
    }
    if ((t = e.target.closest('[data-rd-rescue]'))) { api({ action: 'draft_rescue', id: t.getAttribute('data-rd-rescue') }).then(function (j) { toast(j.msg); render(); }); return; }
    if ((t = e.target.closest('[data-rd-edit]'))) {
      var did = t.getAttribute('data-rd-edit'), d = (ST.content.drafts || []).filter(function (x) { return x.id === did; })[0]; if (!d) return;
      openForm('news', { id: 'novo-' + did, ed: d.ed, title: d.title, description: d.description, body: semAvisoIA(d.body) + (d.sources && d.sources.length ? '\nFontes: ' + d.sources.join('; ') + '.' : '') + '\nTexto produzido com apoio de inteligência artificial e revisado pela redação da Televisão Studio.', plantao: !!d.plantao });
      var h = sheet.querySelector('.sheet-head h2'); if (h) h.textContent = 'Revisar e publicar rascunho';
      var sb = sheet.querySelector('#itemForm [type=submit]'); if (sb) sb.textContent = 'Aprovar e publicar';
      FORM.after = function () { api({ action: 'draft_done', id: did, img: arteDataUrl(d) }).then(function (j) { toast(j.msg); ST.tab = 'redacao'; render(); }); };
    }
  });
  work.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mper]');
    if (b) { ST.mper = b.getAttribute('data-mper'); render(); return; }
    if (e.target.closest('[data-mkit]')) toast('Na versão publicada, este botão baixa o mídia kit em PDF com estes números.');
  });
  var TABS = [
    ['inicio', 'Visão geral', 'home'], ['studiomidia', 'STUDIO NA MÍDIA', 'tv'], ['postagens', 'Cronograma de postagens', 'share'], ['central', 'Central de Mídia', 'ads'], ['resumo', 'Resumo', 'news'], ['administracao', 'Administração', 'shield'], ['atividade', 'Atividade da equipe', 'users'], ['assistente', 'Assistente IA', 'spark'], ['metrics', 'Dashboard', 'chart'], ['redacao', 'Redação', 'pen'], ['brasilia', 'Brasília e Mundo', 'globe'], ['drpaulo', 'Dr. Paulo Reis', 'cross'], ['dm2', 'DM2 em foco', 'cross'], ['saude', 'Saúde & Bem-estar', 'cross'], ['famosos', 'Famosos & TV', 'star'], ['gastro', 'Guia Gastronômico', 'star'], ['cultura', 'Agenda Cultural', 'star'], ['sertanejo', 'Sertanejo & Rodeio', 'tv'], ['plantao', 'Plantão', 'bolt'], ['aovivo', 'TV ao vivo', 'live'], ['shorts', 'Cortes da TV', 'film'], ['prtv', 'Paulo Reis TV', 'tv'], ['publico', 'Público', 'chat'], ['news', 'Notícias', 'news'], ['stories', 'Stories', 'story'], ['anunciantes', 'Anunciantes', 'ads'], ['pacotes', 'Pacotes', 'box'], ['producao', 'Produção', 'clap'], ['highlights', 'Destaques', 'star'],
    ['videos', 'Vídeos', 'film'], ['studios', 'Studios', 'cam'], ['lpstories', 'Stories da landing page', 'story'], ['socials', 'Redes sociais', 'share'],
    ['sep'], ['messages', 'Mensagens', 'mail'], ['settings', 'Informações do site', 'gear'], ['institucional', 'Quem somos e Política', 'news'], ['team', 'Equipe', 'users'], ['expediente', 'Expediente', 'news'], ['security', 'Segurança', 'lock']
  ];

  /* ---------- Navegação ---------- */
  function renderNav() {
    var unread = ST.messages.filter(function (m) { return !m.read; }).length;
    if (ST.account.mustChange) { nav.innerHTML = ''; return; }
    nav.innerHTML = TABS.filter(tabAllowed).map(function (t) {
      if (t[0] === 'sep') return '<span class="sep"></span>';
      if (t[0] === 'studiomidia') return '<button data-tab="studiomidia" class="smx-navbtn"' + (ST.tab === 'studiomidia' ? ' aria-current="page"' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3l4 3 4-3"/><rect x="3" y="6" width="18" height="14" rx="4"/><path d="M10 10l5 3-5 3z"/></svg><span>STUDIO NA MÍDIA<small>Reels · Post · Stories</small></span></button>';
      if (t[0] === 'postagens') return '<button data-tab="postagens" class="pst-navbtn"' + (ST.tab === 'postagens' ? ' aria-current="page"' : '') + '>' + ico('share') + '<span>CRONOGRAMA DE POSTAGENS<small>Kits prontos para as redes</small></span></button>';
      if (t[0] === 'central') return '<button data-tab="central" class="cm-navbtn"' + (ST.tab === 'central' ? ' aria-current="page"' : '') + '>' + ico('ads') + '<span>CENTRAL DE MÍDIA<small>Conteúdo dos clientes</small></span></button>';
      if (t[0] === 'sertanejo') return '<button data-tab="sertanejo" class="sj-navbtn"' + (ST.tab === 'sertanejo' ? ' aria-current="page"' : '') + '>' + ico('star') + '<span>Sertanejo &amp; Rodeio<small>Departamento de eventos</small></span><span class="pr-nav24">8</span></button>';
      if (t[0] === 'prtv') return '<button data-tab="prtv" class="prtv-navbtn"' + (ST.tab === 'prtv' ? ' aria-current="page"' : '') + '>' + ico('tv') + '<span>Paulo Reis TV<small>Parceria · vídeos na Home</small></span></button>';
      if (t[0] === 'gastro') return '<button data-tab="gastro" class="gu-navbtn"' + (ST.tab === 'gastro' ? ' aria-current="page"' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 0-3 2-3 5s1 4 3 4v9"/></svg><span>Guia Gastronômico<small>TOP 10 · restaurantes · contratos</small></span><span class="pr-nav24">7</span></button>';
      if (t[0] === 'cultura') return '<button data-tab="cultura" class="cu-navbtn"' + (ST.tab === 'cultura' ? ' aria-current="page"' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h11v6a5.5 5.5 0 0 1-11 0z"/><path d="M15 8h3a2 2 0 0 1 0 4h-3M7 9h.01M12 9h.01M7.5 13a3 3 0 0 0 4 0"/></svg><span>Agenda Cultural<small>Eventos em Goiás · 1 matéria/semana</small></span><span class="pr-nav24">7</span></button>';
      if (t[0] === 'famosos') return '<button data-tab="famosos" class="fm-navbtn"' + (ST.tab === 'famosos' ? ' aria-current="page"' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/></svg><span>Famosos &amp; TV<small>Só fato oficial · 3 matérias/dia</small></span><span class="pr-nav24">13</span></button>';
      if (t[0] === 'saude') return '<button data-tab="saude" class="sb-navbtn"' + (ST.tab === 'saude' ? ' aria-current="page"' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M8 12h2l1-2 2 4 1-2h2"/></svg><span>Saúde & Bem-estar<small>Saúde em geral · 3 matérias/dia</small></span><span class="pr-nav24">12</span></button>';
      if (t[0] === 'dm2') return '<button data-tab="dm2" class="dm2-navbtn"' + (ST.tab === 'dm2' ? ' aria-current="page"' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5" fill="none" stroke-width="2.6"/></svg><span>DM2 em foco<small>Diabetes tipo 2 · notícias e stories</small></span><span class="pr-nav24">9</span></button>';
      if (t[0] === 'drpaulo') return '<button data-tab="drpaulo" class="pr-navbtn"' + (ST.tab === 'drpaulo' ? ' aria-current="page"' : '') + '>' + ico('cross') + '<span>Dr. Paulo Reis<small>Departamento de saúde</small></span><span class="pr-nav24">24h</span></button>';
      return '<button data-tab="' + t[0] + '"' + (ST.tab === t[0] ? ' aria-current="page"' : '') + '>' + ico(t[2]) + t[1] + (t[0] === 'messages' && unread ? '<span class="n">' + unread + '</span>' : '') + (t[0] === 'anunciantes' && ST.content && ctList().filter(function (x) { return x.st === 'soon' || x.st === 'exp'; }).length ? '<span class="n">' + ctList().filter(function (x) { return x.st === 'soon' || x.st === 'exp'; }).length + '</span>' : '') + (t[0] === 'aovivo' && ST.content && spAlerts(ST.content).length ? '<span class="n">' + spAlerts(ST.content).length + '</span>' : '') + (t[0] === 'plantao' && (ST.content.drafts || []).filter(function (d) { return d.plantao; }).length ? '<span class="n">' + (ST.content.drafts || []).filter(function (d) { return d.plantao; }).length + '</span>' : '') + (t[0] === 'publico' && pendCount() ? '<span class="n">' + pendCount() + '</span>' : '') + ((t[0] === 'redacao' || t[0] === 'brasilia') && ST.content && pendDep(t[0] === 'brasilia' ? 'bm' : 'rd') ? '<span class="n">' + pendDep(t[0] === 'brasilia' ? 'bm' : 'rd') + '</span>' : '') + '</button>';
    }).join('');
  }
  work.addEventListener('click', function (e) { // botões de atalho dentro das abas (ex.: Atividade da equipe na Administração)
    var b = e.target.closest && e.target.closest('button[data-tab]'); if (!b || !work.contains(b)) return;
    ST.tab = b.getAttribute('data-tab'); render(); window.scrollTo(0, 0);
  });
  nav.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tab]'); if (!b) return;
    ST.tab = b.getAttribute('data-tab'); render(); work.focus({ preventScroll: true }); window.scrollTo(0, 0);
  });

  /* ---------- Miniaturas ---------- */
  function mini(it, col) {
    var cls = col === 'stories' || col === 'lpstories' ? 'round' : it.orientation === 'v' ? 'v' : it.orientation === 'sq' ? 'sq' : '';
    var inner = '';
    if (it.cover) inner = '<img src="' + esc(it.cover) + '" alt="">';
    else if (it.file && it.fileKind === 'image') inner = '<img src="' + esc(it.file) + '" alt="">';
    else if (it.file) inner = '<video src="' + esc(it.file) + '#t=0.5" muted playsinline preload="metadata"></video>';
    else if (ytId(it.url)) inner = '<img src="https://i.ytimg.com/vi/' + ytId(it.url) + '/mqdefault.jpg" alt="">';
    else inner = '<div class="ph">' + ico(col === 'socials' ? 'share' : 'film') + '</div>';
    if (col === 'socials') { cls = 'sq'; inner = '<div class="ph">' + ico('share') + '</div>'; }
    if (col === 'galeria') cls = 'sq';
    if (col === 'carrossel') { cls = 'sq'; if (it.tipo === 'espaco') inner = '<div class="ph car-ph">' + esc(it.title || 'Sua marca aqui') + '</div>'; }
    return '<div class="mini ' + cls + '">' + inner + '</div>';
  }
  function label(opts, v) { for (var i = 0; i < opts.length; i++) if (opts[i][0] === v) return opts[i][1]; return ''; }
  function metaLine(it, col) {
    var t = [];
    if (col === 'news') return '<span class="tag">' + esc(({ cidade: 'Cidade', politica: 'Política', economia: 'Economia', esportes: 'Esportes', entretenimento: 'Entretenimento', saude: 'Saúde', horoscopo: 'Horóscopo', internacional: 'Internacional' })[it.ed] || 'Notícia') + '</span>' + (it.plantao ? '<span class="tag off">Plantão</span>' : '') + (it.sponsored ? '<span class="tag">Matéria publicitária</span>' : '') + esc([it.file ? 'com foto' : 'sem foto', it.video ? 'com vídeo' : '', it.created ? fmtDate(it.created) : ''].filter(Boolean).join(' · '));
    if (col === 'lpstories') {
      var l2 = it.expires ? left(it.expires) : 'fixo';
      return (l2 === null ? '<span class="tag off">Fora do ar</span>' : '<span class="tag">' + (it.expires ? 'Sai do ar em ' + l2 : 'Fixo') + '</span>') + (it.portal ? '<span class="tag">Também no portal</span>' : '') + (it.link && it.useLink !== false ? '<span class="tag">Com link</span>' : '') + (it.useWa && it.wa ? '<span class="tag">WhatsApp</span>' : '') + esc(it.fileKind === 'image' ? 'Foto' : 'Vídeo');
    }
    if (col === 'stories') {
      var l = it.expires ? left(it.expires) : 'fixo';
      t.push(l === null ? '<span class="tag off">Fora do ar</span>' : '<span class="tag">' + (it.expires ? 'Sai do ar em ' + l : 'Fixo') + '</span>');
      t.push(it.fileKind === 'image' ? 'Foto' : 'Vídeo');
      return t.join('');
    }
    if (col === 'galeria') return (it.off ? '<span class="tag off">Guardada (fora da galeria)</span>' : '<span class="tag">Na galeria</span>') + 'Foto';
    if (col === 'carrossel') return it.tipo === 'espaco' ? '<span class="tag">Espaço à venda</span>' + esc(it.description || '') : '<span class="tag">' + (it.fileKind === 'image' ? 'Foto' : 'Vídeo') + '</span>' + esc(it.description || '');
    if (col === 'socials') return esc(it.url || 'Sem link — não aparece no site');
    if (col === 'studioplus') {
      var si = spInfo(it), cls = si.st === 'exp' || si.st === 'none' ? ' off' : si.st === 'soon' ? ' warn' : '';
      return '<span class="tag' + cls + '">' + esc(si.label) + '</span>' + esc([it.tema, it.categoria, it.cliente && it.cliente !== it.nome ? 'cliente: ' + it.cliente : '', it.dur > 0 ? window.TVS_TV.durTxt(it.dur) : 'sem duração', window.TVS_TV.spHoras(it).length ? 'às ' + window.TVS_TV.spHoras(it).join(', ') : 'só repetição'].filter(Boolean).join(' · '));
    }
    if (col === 'programs') {
      var pt = [];
      if (it.cat) pt.push('<span class="tag">' + esc(it.cat) + '</span>');
      if (it.live && it.liveOn) pt.push('<span class="tag tv-live">AO VIVO AGORA</span>');
      else if (it.inTv === '0') pt.push('<span class="tag off">Fora da TV</span>');
      else if (!(it.dur > 0)) pt.push('<span class="tag off">Sem duração — não entra na TV</span>');
      var ps = [it.source === 'upload' ? 'Vídeo enviado' : 'YouTube'];
      if (it.dur > 0) ps.push(window.TVS_TV.durTxt(it.dur));
      return pt.join('') + esc(ps.join(' · '));
    }
    if (it.by && ST.team && ST.team.length > 1 || it.by && !isOwner()) t.push('por ' + it.by);
    if (col === 'videos') t.push('<span class="tag">' + (it.category === 'estudio' ? 'Dia a dia' : 'Cliente') + '</span>');
    if (col === 'studios' && it.space) t.push('<span class="tag">' + esc(it.space) + '</span>');
    if (col === 'studios' && it.mute) t.push('<span class="tag">Sem som ' + (it.mute === 'lp' ? 'na landing page' : it.mute === 'portal' ? 'no portal' : 'nos dois') + '</span>');
    if (col === 'studios') t.push('<span class="tag">' + (it.show === 'lp' ? 'Só na landing page' : it.show === 'portal' ? 'Só no portal' : 'Landing page e portal') + '</span>');
    t.push(it.source === 'upload' ? (it.fileKind === 'image' ? 'Foto' : 'Vídeo enviado') : label(SRC, it.source));
    if (col !== 'programs') t.push(it.orientation === 'v' ? 'vertical' : it.orientation === 'sq' ? 'quadrado' : 'horizontal');
    if (col === 'commercials') t.push(adPlacesTxt(it));
    if (col === 'news' && it.head) t.push('★ Manchete fixada');
    if (it.temp) t.push('só nesta sessão');
    var tg = t.filter(function (x) { return x.indexOf('<span class="tag') === 0; }), rs = t.filter(function (x) { return x.indexOf('<span class="tag') !== 0; });
    return tg.join('') + esc(rs.join(' · '));
  }

  /* ---------- Telas ---------- */
  function renderList(col) {
    var cfg = COLS[col], list = ST.content[col] || [];
    var html = '<div class="work-head"><h1>' + cfg.title + '</h1><button class="btn btn-primary" data-new="' + col + '">' + ico('plus').replace('<svg', '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"') + 'Adicionar ' + cfg.one + '</button></div><p class="work-lead">' + cfg.lead + '</p>';
    if (!list.length) return html + '<div class="empty"><strong>Nada publicado em ' + cfg.title.toLowerCase() + '</strong>Toque em “Adicionar ' + cfg.one + '” para publicar o primeiro.</div>';
    return html + '<div class="items" data-col="' + col + '">' + list.map(function (it, i) {
      var name = col === 'studioplus' ? 'STUDIO + · ' + (it.nome || 'Entrevista') : col === 'socials' ? (it.label || label(NETS, it.network)) : col === 'stories' ? (it.caption || 'Story de ' + fmtDate(it.created)) : (it.title || 'Sem título');
      return '<div class="item">' + mini(it, col) + '<div class="meta"><strong>' + esc(name) + '</strong><span>' + metaLine(it, col) + '</span></div><div class="acts">' +
        '<button class="icon-btn" data-move="-1" data-id="' + esc(it.id) + '" aria-label="Subir"' + (i === 0 ? ' disabled' : '') + '>' + ico('up') + '</button>' +
        '<button class="icon-btn" data-move="1" data-id="' + esc(it.id) + '" aria-label="Descer"' + (i === list.length - 1 ? ' disabled' : '') + '>' + ico('down') + '</button>' +
        (col === 'programs' && !window.TVS_TV.spMode(ST.content) ? (it.live && it.liveOn ? '<button class="btn btn-ghost tv-act end" data-tv-end="' + esc(it.id) + '">Encerrar ao vivo</button>' : '<button class="btn btn-ghost tv-act" data-tv-now="' + esc(it.id) + '">Colocar no ar</button>') + (it.live ? '' : '<button class="btn btn-ghost tv-act" data-tvh-sched="' + esc(it.id) + '">Agendar</button>') : '') +
        '<button class="icon-btn" data-edit="' + esc(it.id) + '" aria-label="Editar">' + ico('edit') + '</button>' +
        '<button class="icon-btn danger" data-del="' + esc(it.id) + '" aria-label="Excluir">' + ico('trash') + '</button></div></div>';
    }).join('') + '</div>';
  }
  function tvBox() {
    var c = ST.content, TV = window.TVS_TV, st = TV.now(c), t = Math.floor(Date.now() / 1000), rows = [];
    if (!st.seg || !st.prog) return '<div class="tvbox"><h3>Na TV agora</h3><p class="muted">Nenhum vídeo com duração na TV ainda. Toque em “Adicionar vídeo”, informe a duração e deixe marcado “Repetir na TV”.</p></div>';
    for (var k = st.idx + 1; k < st.segs.length && rows.length < 8; k++) {
      var sg = st.segs[k], pr = sg.id && TV.byId(c, sg.id); if (!pr) continue;
      var hm = TV.hhmm(sg.start), dw = new Date((sg.start - 3 * 3600) * 1000).getUTCDay(), key = sg.id + '|' + sg.start;
      var attrs = ' data-tvx-id="' + esc(sg.id) + '" data-tvx-h="' + hm + '" data-tvx-d="' + dw + '" data-tvx-k="' + (sg.kind || '') + '"';
      rows.push(ST.tvEdit === key
        ? '<li class="tvx-ed"' + attrs + '><input type="time" class="tvx-in" value="' + hm + '" aria-label="Novo horário"><span>' + esc(pr.title || '') + '</span>' +
          '<div class="tvx-acts"><button class="btn btn-primary" data-tvx-save>Fixar neste horário</button>' + (sg.kind === 'grade' ? '<button class="btn btn-ghost" data-tvx-del>Tirar do horário fixo</button>' : '') + '<button class="btn btn-ghost" data-tvx-cancel>Cancelar</button></div></li>'
        : '<li><b>' + hm + '</b><span>' + esc(pr.title || '') + '</span>' + (sg.kind === 'grade' ? '<em>fixo</em>' : '') + '<button class="tvx-btn" data-tvx-open="' + esc(key) + '" aria-label="Editar horário de ' + esc(pr.title || '') + '">' + ico('edit') + '</button></li>');
    }
    var p = st.prog, isLive = p.live && p.liveOn;
    return '<div class="tvbox"><h3>Na TV agora ' + (isLive ? '<span class="tag tv-live">AO VIVO</span>' : '') + '</h3>' +
      '<div class="tv-now"><strong>' + esc(p.title || '') + '</strong><span>' + (isLive ? 'Ao vivo desde ' + TV.hhmm(p.liveAt) : 'Desde ' + TV.hhmm(st.seg.start) + ' · termina às ' + TV.hhmm(st.seg.end)) + (st.seg.kind === 'novo' ? ' · entrou na frente da programação' : st.seg.kind === 'grade' ? ' · fixo na grade' : '') + '</span>' +
      (isLive ? '<button class="btn btn-primary" data-tv-end="' + esc(p.id) + '">Encerrar ao vivo</button>' : '') + '</div>' +
      (rows.length ? '<p class="tv-next-h">A seguir</p><ol class="tv-next">' + rows.join('') + '</ol>' : '') +
      '<p class="hint">Toque no lápis para mudar o horário de um programa: ele fica fixo nesse horário, todo dia da semana correspondente (você vê e ajusta tudo na aba Grade de programação). A ordem da lista abaixo é a ordem da repetição automática; use as setas para mudar. “Colocar no ar” põe um vídeo no ar na hora.</p></div>';
  }
  IC.shield = '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>';
  var RO_ITENS = ['<b>Não plagiar.</b> Nunca copiar notícias, textos ou trechos de outros portais, jornais e jornalistas. Tudo escrito com palavras próprias.', '<b>Sempre dar crédito às fontes</b>, com o nome e o link de onde veio a informação.', '<b>Não inventar e não delirar.</b> Nenhum fato, número, nome, cargo, data, citação ou fonte sem confirmação. Na dúvida, não entra.'];
//<fora>
  function regraOuro(fold) {
    var body = '<ol>' + RO_ITENS.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol><small>Vale para todos os 42 agentes de IA do portal: Redação, Brasília e Mundo, Produção e Assistente. Quem descumprir tem o conteúdo reprovado pelos revisores.</small>';
    return fold ? '<details class="ro"><summary>' + ico('shield') + '<span><b>Regra de ouro do portal</b><small>Sem plágio, sempre com crédito, nada inventado</small></span></summary>' + body + '</details>'
      : '<div class="ro ro-open"><p class="ro-h">' + ico('shield') + '<b>Regra de ouro do portal</b></p>' + body + '</div>';
  }
//</fora>
//=equipe:   function regraOuro() { return ''; }
  /* ---------- Expediente (página oculta, só o dono vê) ---------- */
  var EXP_DEF = { on: false, diretor: '', cargoDir: 'Diretor-geral', editorChefe: '', equipe: '', empresa: 'Televisão Studio', cnpj: '', cidade: 'Goiânia, GO', email: '', whatsapp: '',
    politica: 'O portal da Televisão Studio publica notícias de Goiás, do Brasil e do mundo com base em fontes verificáveis, sempre com crédito e link. Tratamos política com equilíbrio e sem opinião, não expomos vítimas nem menores de idade e separamos com clareza o que é jornalismo do que é publicidade.',
    ia: 'Parte dos textos é produzida com apoio de inteligência artificial. Todo conteúdo é conferido e aprovado por pessoas da nossa equipe antes de ser publicado. Nossos agentes de IA seguem uma regra de ouro: não plagiar, sempre dar crédito às fontes e não inventar informações.',
    correcoes: 'Encontrou um erro? Fale com a redação pelo contato abaixo. Corrigimos o mais rápido possível e informamos a correção no fim da matéria.' };
  function expData() { return Object.assign({}, EXP_DEF, (ST.content && ST.content.expediente) || {}); }
  function expHTML(E) {
    var eq = String(E.equipe || '').split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
    var sec = function (t, b) { return b ? '<section class="exp-sec"><h2>' + t + '</h2>' + b + '</section>' : ''; };
    var p = function (x) { return String(x || '').split(/\n+/).filter(Boolean).map(function (l) { return '<p>' + esc(l) + '</p>'; }).join(''); };
    return '<div class="exp-page"><p class="exp-k">Quem faz o portal</p><h1>Expediente</h1>' +
      sec('Responsáveis', (E.diretor ? '<p><b>' + esc(E.diretor) + '</b><span>' + esc(E.cargoDir || 'Diretor-geral') + '</span></p>' : '') + (E.editorChefe ? '<p><b>' + esc(E.editorChefe) + '</b><span>Editor-chefe</span></p>' : '')) +
      sec('Equipe', eq.length ? '<ul>' + eq.map(function (l) { var k = l.split(/\s+[—–-]\s+/); return '<li><b>' + esc(k[0]) + '</b>' + (k[1] ? '<span>' + esc(k.slice(1).join(' — ')) + '</span>' : '') + '</li>'; }).join('') + '</ul>' : '') +
      sec('Empresa', (E.empresa ? '<p><b>' + esc(E.empresa) + '</b></p>' : '') + (E.cnpj ? '<p>CNPJ ' + esc(E.cnpj) + '</p>' : '') + (E.cidade ? '<p>' + esc(E.cidade) + '</p>' : '')) +
      sec('Fale com a redação', (E.email ? '<p>E-mail: ' + esc(E.email) + '</p>' : '') + (E.whatsapp ? '<p>WhatsApp: ' + esc(E.whatsapp) + '</p>' : '')) +
      sec('Política editorial', '<p>Leia a <a href="/politica-editorial.php">Política editorial completa</a>, com a nossa política de correções. Conheça também <a href="/quem-somos.php">quem somos</a>.</p>') + sec('Uso de inteligência artificial', p(E.ia)) + '</div>';
  }
  function renderExpediente() {
    var E = ST.expD || (ST.expD = expData());
    var inp = function (k, l, o) { o = o || {}; return '<label class="pk-f"><span>' + l + '</span>' + (o.ta ? '<textarea data-exp-k="' + k + '" rows="' + (o.rows || 4) + '">' + esc(E[k] || '') + '</textarea>' : '<input data-exp-k="' + k + '" value="' + esc(E[k] || '') + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>') + (o.hint ? '<small class="hint">' + o.hint + '</small>' : '') + '</label>'; };
    return '<div class="work-head"><h1>Expediente</h1></div>' +
      '<p class="work-lead">A página que mostra quem faz o portal: responsáveis, equipe, empresa, contato, política editorial e uso de IA. Ajuda o leitor e o Google a confiar no portal.</p>' +
      '<div class="exp-sw ' + (E.on ? 'on' : '') + '"><div><b>' + (E.on ? 'Publicada no site' : 'Oculta: só você vê') + '</b><small>' + (E.on ? 'A página aparece para os leitores, com link no rodapé do site.' : 'Ninguém mais vê esta página nem esta aba: nem os leitores, nem a equipe. Ligue a chave quando quiser publicar.') + '</small></div>' +
      '<label class="exp-tg"><input type="checkbox" data-exp-on' + (E.on ? ' checked' : '') + '><i></i><span class="sr-only">Publicar no site</span></label></div>' +
      '<div class="pk-box"><h3>Responsáveis</h3><div class="pk-row">' + inp('diretor', 'Diretor ou responsável', { ph: 'Nome completo' }) + inp('cargoDir', 'Cargo') + '</div>' + inp('editorChefe', 'Editor-chefe (opcional)', { ph: 'Nome completo' }) + '</div>' +
      '<div class="pk-box"><h3>Equipe</h3>' + inp('equipe', 'Uma pessoa por linha, no formato: Nome — Função', { ta: 1, rows: 5, hint: 'Exemplo: Maria Silva — Editora de Política' }) + '</div>' +
      '<div class="pk-box"><h3>Empresa e contato</h3><div class="pk-row">' + inp('empresa', 'Nome da empresa') + inp('cnpj', 'CNPJ (opcional)') + '</div><div class="pk-row">' + inp('cidade', 'Cidade') + inp('email', 'E-mail da redação') + inp('whatsapp', 'WhatsApp da redação') + '</div></div>' +
      '<div class="pk-box"><h3>Textos da página</h3>' + inp('ia', 'Uso de inteligência artificial', { ta: 1 }) + '<p class="pk-sub">A Política editorial e as Correções agora ficam na aba <b>Quem somos e Política</b>, com página própria no site.</p></div>' +
      '<div class="pk-acts"><button class="btn btn-primary" data-exp-save>Salvar</button><button class="btn btn-ghost" data-exp-prev>Ver prévia da página</button></div>';
  }
  work.addEventListener('input', function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-exp-k'); if (k && ST.expD) ST.expD[k] = e.target.value; });
  work.addEventListener('change', function (e) {
    if (e.target.hasAttribute && e.target.hasAttribute('data-portal-on')) { var on = e.target.checked; api({ action: 'portal_toggle', on: on ? '1' : '' }).then(function () { ST.content.settings.portalOn = on; toast(on ? 'Portal de notícias ligado no site.' : 'Portal de notícias desligado: o site mostra só a parte institucional.'); render(); }); return; }
    if (!e.target.hasAttribute || !e.target.hasAttribute('data-exp-on')) return;
    ST.expD.on = e.target.checked;
    api({ action: 'exp_save', data: JSON.stringify(ST.expD) }).then(function () { toast(ST.expD.on ? 'Expediente publicado no site.' : 'Expediente oculto: só você vê.'); render(); });
  });
  work.addEventListener('click', function (e) {
    if (e.target.closest('[data-exp-save]')) { api({ action: 'exp_save', data: JSON.stringify(ST.expD) }).then(function () { toast('Expediente salvo.' + (ST.expD.on ? '' : ' Continua oculto: só você vê.')); }); return; }
    if (e.target.closest('[data-exp-prev]')) {
      sheet.innerHTML = '<div class="sheet-box"><div class="sheet-head"><h2>Prévia do Expediente</h2><button class="icon-btn" data-sheetclose aria-label="Fechar">' + ico('close') + '</button></div><p class="hint" style="margin:0 0 12px">' + (ST.expD.on ? 'Assim os leitores veem a página.' : 'Só você está vendo. A página está oculta para os leitores.') + '</p>' + expHTML(ST.expD) + '</div>';
      sheet.hidden = false; document.body.style.overflow = 'hidden';
    }
  });

  /* ---------- Plano de crescimento da publicação ---------- */
  ST.plano = null;
  function planoLoad() { if (ST.planoBusy || !(window.TVS_SRV && window.TVS_SRV.on())) return; ST.planoBusy = true; window.TVS_SRV.req('plano_get').then(function (j) { ST.planoBusy = false; if (j.ok) { ST.plano = j; if (ST.tab === 'inicio') render(); } }).catch(function () { ST.planoBusy = false; }); }
  function planoCard() {
    var P = ST.plano; if (!P) { planoLoad(); return ''; }
    var a = P.atual, px = P.prox, br = function (d) { var q = String(d).split('-'); return q[2] + '/' + q[1] + '/' + q[0]; };
    var dias = px ? Math.round((new Date(px.data + 'T12:00:00') - new Date()) / 86400000) : 0;
    return '<div class="pl-card"><p class="pl-k">Plano de publicação</p><div class="pl-row"><div><b>' + a[1] + ' matérias por dia</b><small>Redação ' + a[2] + ' · Brasília e Mundo ' + a[3] + ' · Sertanejo ' + a[4] + ' · Dr. Paulo ' + a[5] + ' · DM2 ' + a[6] + (a[7] ? ' · Saúde & Bem-estar ' + a[7] : '') + (a[8] ? ' · Famosos & TV ' + a[8] : '') + '</small></div>' +
      (px ? '<div class="pl-nx"><span>Próximo aumento</span><b>' + px.total + '/dia em ' + br(px.data) + '</b><small>' + (dias > 0 ? 'faltam ' + dias + ' dias' : 'hoje') + (px.adiada ? ' · adiado' : '') + '</small></div>' : '<div class="pl-nx"><span>Fase final</span><b>Mantém ' + a[1] + '/dia</b></div>') + '</div>' +
      '<div class="pl-steps">' + P.fases.map(function (f, i) { return '<span class="' + (i < P.fase ? 'ok' : i === P.fase ? 'on' : '') + '">' + f[1] + '<small>' + br(f[0]).slice(0, 5) + '</small></span>'; }).join('') + '</div>' +
      (px ? '<div class="pl-acts"><button class="btn btn-ghost" data-plano-adiar>Adiar 15 dias</button><a class="btn btn-ghost" href="https://search.google.com/search-console" target="_blank" rel="noopener">Abrir o Search Console</a></div>' : '') +
      '<p class="hint" style="margin:8px 0 0">Você recebe um aviso 7 dias antes de cada aumento e um lembrete para conferir o Search Console a cada 15 dias, nos alertas da Administração.</p></div>';
  }
  work.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-plano-adiar]'); if (!t) return;
    if (!twoTap(t, 'Toque de novo para adiar 15 dias')) return;
    window.TVS_SRV.req('plano_adiar').then(function (j) { toast(j.ok ? j.msg : (j.error || 'Erro.'), !j.ok); ST.plano = null; render(); });
  });
  function renderHome() {
    var c = ST.content, unread = ST.messages.filter(function (m) { return !m.read; }).length;
    var live = c.stories.filter(function (s) { return !s.expires || s.expires > Date.now() / 1000; }).length;
    var tile = function (tab, n, t, d) { if (!tabAllowed([tab])) return ''; return '<button class="shortcut" data-tab-go="' + tab + '"><div class="ico">' + ico((TABS.filter(function (x) { return x[0] === tab; })[0] || [])[2] || (COLS[tab] ? COLS[tab].icon : 'gear')) + '</div><span class="count">' + n + '</span><div><h3>' + t + '</h3><p>' + d + '</p></div></button>'; };
    return (ST.host === 'servidor' ? '' : DEMO_NOTE) + '<div class="work-head"><h1>Olá, ' + esc(String(ST.account.name || ST.account.user || '').split(' ')[0]) + '</h1><button class="btn btn-ghost" data-demo-site>Ver o site</button></div>' +
      (tabAllowed(['central']) ? cmHomeBtn() : '') +
      (tabAllowed(['metrics']) ? '<button type="button" class="ds-homebtn" data-tab-go="metrics"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg><span style="flex:1"><b>Dashboard · Métricas</b><small>Pessoas no site agora, acessos por dia, mês e ano, conteúdo e mídia kit</small></span><span class="go">Abrir</span></button>' : '') +
      (isOwner() ? planoCard() : '') +
      (tabAllowed(['administracao']) ? (function () { if (window.TVS_SRV && window.TVS_SRV.on()) admLoad(); var ab = ADD.d ? ADD.d.alertas.filter(function (x) { return !x.visto; }).length : 0; return '<button type="button" class="sj-homebtn" data-tab-go="administracao">' + ico('shield') + '<span style="flex:1"><b>Departamento Administração</b><small>15 agentes · jornalistas, advogados e administradores revisando tudo 24h' + (ab ? ' · <b style="display:inline;color:#160700">' + ab + ' alerta' + (ab > 1 ? 's' : '') + ' novo' + (ab > 1 ? 's' : '') + '</b>' : '') + '</small></span><span class="go" style="flex:0 0 auto;padding:8px 14px;border-radius:999px;background:#160700;color:#ffcf4a;font-weight:800">Abrir</span></button>'; })() : '') +
//<fora>
      (tabAllowed(['sertanejo']) ? '<button type="button" class="sj-homebtn" data-tab-go="sertanejo">' + ico('star') + '<span style="flex:1"><b>Departamento Sertanejo &amp; Rodeio</b><small>8 agentes · Agenda Sertaneja · shows, rodeios e festas em Goiás e no Brasil</small></span><span class="go" style="flex:0 0 auto;padding:8px 14px;border-radius:999px;background:#160700;color:#ffcf4a;font-weight:800">Abrir</span></button>' : '') +
      (tabAllowed(['gastro']) ? '<button type="button" class="gu-homebtn" data-tab-go="gastro"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 0-3 2-3 5s1 4 3 4v9"/></svg><span style="flex:1"><b>Guia Gastronômico</b><small>7 agentes · TOP 10 de parceiros · contratos de 1 a 12 meses</small></span><span class="go">Abrir</span></button>' : '') +
      (tabAllowed(['cultura']) ? '<button type="button" class="cu-homebtn" data-tab-go="cultura"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h11v6a5.5 5.5 0 0 1-11 0z"/><path d="M15 8h3a2 2 0 0 1 0 4h-3M7 9h.01M12 9h.01M7.5 13a3 3 0 0 0 4 0"/></svg><span style="flex:1"><b>Agenda Cultural</b><small>7 agentes · eventos em Goiás · 1 matéria por semana</small></span><span class="go">Abrir</span></button>' : '') +
      (tabAllowed(['famosos']) ? '<button type="button" class="dm2-homebtn fm-homebtn" data-tab-go="famosos"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" stroke-width="2"/></svg><span style="flex:1"><b>Famosos &amp; TV</b><small>13 agentes · 2 advogados aprovam cada matéria · 3 por dia + kits</small></span><span class="go">Abrir</span></button>' : '') +
      (tabAllowed(['saude']) ? '<button type="button" class="dm2-homebtn sb-homebtn" data-tab-go="saude"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" stroke-width="2.2"/></svg><span style="flex:1"><b>Saúde & Bem-estar</b><small>12 agentes · saúde em geral · 3 matérias por dia + kits de stories</small></span><span class="go">Abrir</span></button>' : '') +
      (tabAllowed(['dm2']) ? '<button type="button" class="dm2-homebtn" data-tab-go="dm2"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5" fill="none" stroke-width="2.6"/></svg><span style="flex:1"><b>DM2 em foco</b><small>9 agentes · diabetes tipo 2 · 2 matérias por dia + kits de stories</small></span><span class="go">Abrir</span></button>' : '') +
      (tabAllowed(['drpaulo']) ? '<button type="button" class="pr-homebtn" data-tab-go="drpaulo">' + ico('cross') + '<span><b>Departamento Dr. Paulo Reis</b><small>10 agentes · 24h · matérias de saúde a partir do drpauloreismetabolica.com.br</small></span><span class="go">Abrir</span></button>' : '') +
//</fora>
//=equipe:       '<div class="shortcuts">' + tile('drpaulo', 'Matérias', 'Dr. Paulo Reis', 'Matérias, pautas e kits de stories.') + tile('dm2', 'Matérias', 'DM2 em foco', 'Matérias, roteiros da TV e kits.') + tile('sertanejo', 'Agenda', 'Sertanejo & Rodeio', 'Agenda Sertaneja e matérias.') + tile('gastro', 'Guia', 'Guia Gastronômico', 'Restaurantes e parceiros.') + tile('cultura', 'Agenda', 'Agenda Cultural', 'Eventos, cinema e teatro.') + '</div>' +
      regraOuro(true) + '<p class="work-lead">' + (ST.account.prevLogin ? 'Seu acesso anterior foi em ' + fmtDate(ST.account.prevLogin) + '. Se não foi você, troque a senha em Segurança.' : 'Bem-vindo ao painel da Televisão Studio.') + '</p>' +
      '<div class="shortcuts">' +
      tile('redacao', pendDep('rd') + ' para aprovar', 'Redação', 'Notícias esperando a sua aprovação.') +
      tile('brasilia', pendDep('bm') + ' para aprovar', 'Brasília e Mundo', 'Congresso, STF, ministérios, economia e EUA.') +
      tile('aovivo', (c.studioplus || []).filter(function (x) { var q = spInfo(x).st; return q === 'ok' || q === 'soon'; }).length + ' entrevistas no ar', 'TV ao vivo · STUDIO +', 'Entrevistas, grade e contratos.') + tile('publico', pendCount() + ' coment. pendentes', 'Público', 'Enquete e comentários do Ao vivo.') +
      tile('plantao', (c.news || []).filter(function (n) { return n.plantao; }).length + ' no ar', 'Plantão', 'Notícias urgentes e vídeos do plantão.') +
      tile('news', (c.news || []).length, 'Publicar notícia', 'Matéria com foto, vídeo e plantão.') +
      tile('metrics', 'ao vivo', 'Dashboard', 'Audiência real, conteúdo e mídia kit.') +
      tile('stories', live + ' no ar', 'Postar story', 'Foto ou vídeo que some sozinho.') +
      tile('videos', c.videos.length, 'Adicionar vídeo', 'Envie, grave na hora ou cole um link.') +
      tile('anunciantes', (c.advertisers || []).length, 'Anunciantes', 'Comerciais e matérias publicitárias.') +
      tile('pacotes', 'PDF', 'Pacotes', 'Propostas comerciais: pacotes e Criativo Studio.') +
//<fora>
      tile('producao', '10 agentes', 'Produção', 'Pauta, roteiro e produção de programas, podcasts e vídeos.') +
//</fora>
      tile('assistente', 'IA', 'Assistente IA', 'Resumo do dia, perguntas, comercial, produção e Você no Studio.') +
      (isOwner() && !ST.viewAs ? tile('team', (ST.team || []).length, 'Equipe', 'Pessoas que ajudam a gerenciar o portal e o que cada uma acessa.') : '') +
      tile('prtv', window.TVS_PRTV.cfg(c.settings).on === false ? 'Desligada' : (window.TVS_PRTV.cfg(c.settings).modo === 'lista' ? (window.TVS_PRTV.cfg(c.settings).videos || []).length + ' vídeo(s)' : 'Canal todo'), 'Paulo Reis TV', 'A TV da parceria na página inicial: vídeos, textos e canal.') +
      tile('shorts', window.TVS_SH.list((c.settings || {})).filter(function (x) { return x.on; }).length + ' canal(is)', 'Cortes da TV', 'Shorts dos canais do YouTube no site.') +
      tile('highlights', hlState().mode === 'manual' ? 'Escolhidos' : 'Automático', 'Destaques', 'Os 4 vídeos da Home.') +
      tile('studios', c.studios.length, 'Studios', 'Fotos e vídeos dos espaços.') +
      tile('messages', unread ? unread + ' nova' + (unread > 1 ? 's' : '') : ST.messages.length, 'Mensagens', 'Contatos recebidos pelo site.') +
      tile('socials', (c.socials || []).length, 'Redes sociais', 'Links do YouTube, Instagram, TikTok e outras redes.') +
      tile('settings', 'Editar', 'Informações do site', 'Nome, contatos, endereço, horários e link do canal no YouTube.') +
      tile('security', 'Senha', 'Segurança', 'Troque a sua senha de acesso ao painel.') +
      '</div>' +
      (!c.settings.whatsapp || !c.settings.address ? '<div class="panel" style="margin-top:20px"><strong>Complete as informações do site</strong><p class="muted" style="margin-top:4px">Faltam ' + [!c.settings.whatsapp && 'WhatsApp', !c.settings.address && 'endereço'].filter(Boolean).join(' e ') + '. Sem isso os botões de agendar e o mapa não aparecem.</p><button class="btn btn-ghost" style="margin-top:12px" data-tab-go="settings">Completar agora</button></div>' : '') +
      '';
  }
  function field(name, lbl, val, opt) {
    opt = opt || {};
    var tag = opt.area ? '<textarea id="f-' + name + '" name="' + name + '" maxlength="' + (opt.max || 500) + '">' + esc(val) + '</textarea>'
      : '<input id="f-' + name + '" name="' + name + '" value="' + esc(val) + '"' + (opt.type ? ' type="' + opt.type + '"' : '') + (opt.ph ? ' placeholder="' + esc(opt.ph) + '"' : '') + ' maxlength="' + (opt.max || 250) + '"' + (opt.inputmode ? ' inputmode="' + opt.inputmode + '"' : '') + '>';
    return '<div class="field"><label for="f-' + name + '">' + lbl + '</label>' + tag + (opt.hint ? '<p class="hint">' + opt.hint + '</p>' : '') + '</div>';
  }
  function renderSettings() {
    var s = ST.content.settings;
    var po = s.portalOn === true;
    return '<div class="work-head"><h1>Informações do site</h1></div><p class="work-lead">Textos, contatos e endereço que aparecem no site.</p>' +
      (isOwner() ? '<div class="exp-sw ' + (po ? 'on' : '') + '"><div><b>Portal de notícias: ' + (po ? 'LIGADO' : 'DESLIGADO') + '</b><small>' + (po ? 'O site mostra o portal: plantão, últimas notícias, aba Notícias e o resumo por e-mail.' : 'O site mostra só a parte institucional da Televisão Studio. Plantão, notícias, aba Notícias e resumo por e-mail ficam escondidos. Stories e Ao vivo continuam.') + '</small></div><label class="exp-tg"><input type="checkbox" data-portal-on' + (po ? ' checked' : '') + '><i></i><span class="sr-only">Ligar o portal de notícias</span></label></div>' : '') +
      '<form class="panel form" id="settingsForm">' +
      '<div class="two">' + field('siteName', 'Nome do site', s.siteName, { max: 60 }) + field('brand', 'Nome da empresa (rodapé)', s.brand, { max: 60 }) + '</div>' +
      field('tagline', 'Frase de apresentação', s.tagline, { area: 1, max: 220, hint: 'Aparece abaixo do nome, no início do site, e no Google.' }) +
      field('about', 'Sobre os studios', s.about, { area: 1, max: 1200, hint: 'Aparece na página Studios.' }) +
      field('ctaText', 'Texto do botão principal', s.ctaText, { max: 40 }) +
      '<p class="sec-title">Contato</p>' +
      '<div class="two">' + field('whatsapp', 'WhatsApp com DDD', s.whatsapp, { inputmode: 'tel', ph: '11999998888', hint: 'Só números. O botão de agendar abre esta conversa.' }) + field('phone', 'Telefone para exibir', s.phone, { inputmode: 'tel', ph: '(11) 3333-4444' }) + '</div>' +
      field('email', 'E-mail', s.email, { type: 'email', hint: 'As mensagens do formulário também são enviadas para cá, se a hospedagem permitir.' }) +
      field('youtubeChannel', 'Link do canal no YouTube', s.youtubeChannel, { type: 'url', ph: 'https://youtube.com/@televisaostudio', hint: 'Mostra o botão “Inscrever-se no canal” em Cortes da TV quando nenhum canal principal estiver definido na aba Cortes da TV.' }) +
      '<p class="hint" style="margin:4px 0 14px">A TV do Ao vivo agora passa o programa <b>STUDIO +</b> (aba TV ao vivo).</p>' +
      '<p class="sec-title">Localização</p>' +
      field('address', 'Endereço completo', s.address, { ph: 'Rua, número, bairro, cidade - UF, CEP', hint: 'O mapa e os botões do Google Maps e Waze usam este endereço.' }) +
      field('hours', 'Horário de atendimento', s.hours, { max: 120 }) +
      field('mapsUrl', 'Link do Google Maps (opcional)', s.mapsUrl, { type: 'url', hint: 'Use se o endereço não encontrar o ponto exato. No Google Maps: Compartilhar → Incorporar um mapa → copie só o link de dentro de src="...".' }) +
      '<input type="hidden" name="domains" value="' + esc(s.domains) + '">' +
      '<button class="btn btn-primary" type="submit">Salvar informações</button></form>';
  }
  function renderSecurity() {
    var s = ST.content.settings;
    return '<div class="work-head"><h1>Segurança</h1></div><p class="work-lead">Proteção contra cópia do site e acesso ao painel.</p>' +
      '<div class="panel"><strong>Proteção contra cópia: ativa</strong><p class="muted" style="margin-top:6px">O site só funciona nos endereços oficiais <b>portaltelevisaostudio.com.br</b> e <b>televisaostudio.com.br</b>. Se alguém copiar o portal e abrir em outro endereço, o visitante é levado para o site oficial. O portal também não pode ser exibido dentro de outros sites. Para incluir outro endereço oficial, peça à equipe técnica.</p></div>' +
      '<form class="panel form" id="pwForm"><strong>Trocar senha</strong>' +
      '<div class="field"><label for="pw-c">Senha atual</label><input id="pw-c" name="current" type="password" autocomplete="current-password" required></div>' +
      '<div class="two"><div class="field"><label for="pw-n">Nova senha</label><input id="pw-n" name="new" type="password" autocomplete="new-password" minlength="10" required></div>' +
      '<div class="field"><label for="pw-n2">Repita a nova senha</label><input id="pw-n2" name="new2" type="password" autocomplete="new-password" minlength="10" required></div></div>' +
      '<p class="hint">Mínimo de 10 caracteres, com letras e números.</p><button class="btn btn-primary" type="submit">Trocar senha</button></form>' +
      '<div class="panel"><strong>Proteções ativas</strong><p class="muted" style="margin-top:8px;line-height:1.7">Senha criptografada (Argon2/Bcrypt) · bloqueio de 15 min após 5 senhas erradas · sessão expira após 2 h sem uso · proteção contra formulários falsos (CSRF) · uploads verificados e sem execução de código · o site não pode ser exibido dentro de outros sites · cabeçalhos de segurança (CSP, HSTS) · ferramentas de cópia de sites bloqueadas · formulário de contato com antirrobô e limite de envios.</p>' +
      (ST.account.prevIp ? '<p class="hint">Acesso anterior: ' + fmtDate(ST.account.prevLogin) + ' · IP ' + esc(ST.account.prevIp) + '</p>' : '') +
      '<button class="btn btn-ghost" style="margin-top:14px" id="logoutBtn">Sair do painel</button></div>';
  }
  function isOwner() { return ST.account.role === 'owner'; }
  var ADMIN_URL = (/^https?:$/.test(location.protocol) && !/claude|localhost|127\.0\.0\.1/i.test(location.hostname) ? location.origin : 'https://portaltelevisaostudio.com.br') + '/#painel-tvs';
  function genPass() {
    var c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', a = new Uint32Array(12), p = '';
    crypto.getRandomValues(a);
    for (var i = 0; i < a.length; i++) p += c[a[i] % c.length];
    if (!/\d/.test(p)) p = p.slice(0, 11) + '7';
    if (!/[A-Za-z]/.test(p)) p = 'k' + p.slice(1);
    return p;
  }
  function suggestUser(name) {
    var n = String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim().split(/\s+/).filter(Boolean);
    return n.length ? (n.length > 1 ? n[0] + '.' + n[n.length - 1] : n[0]).slice(0, 40) : '';
  }
  function initials(n) { var p = String(n || '?').replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(function (w) { return /[A-Za-zÀ-ÿ0-9]/.test(w); }); if (!p.length) p = ['?']; return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); }
  function credText(c) {
    return 'Acesso ao painel da Televisão Studio\nEndereço: ' + ADMIN_URL + '\nUsuário: ' + c.user + '\nSenha provisória: ' + c.pass + '\nNo primeiro acesso o painel pede para você criar uma senha nova.';
  }
  function renderFirstAccess() {
    return '<div class="work-head"><h1>Bem-vindo, ' + esc(String(ST.account.name || '').split(' ')[0]) + '</h1></div><p class="work-lead">Você entrou com uma senha provisória. Crie sua senha pessoal para começar a usar o painel.</p>' +
      '<form class="panel form" id="pwForm" style="max-width:520px">' +
      '<div class="field"><label for="pw-c">Senha provisória</label><input id="pw-c" name="current" type="password" autocomplete="current-password" required></div>' +
      '<div class="field"><label for="pw-n">Nova senha</label><input id="pw-n" name="new" type="password" autocomplete="new-password" minlength="10" required></div>' +
      '<div class="field"><label for="pw-n2">Repita a nova senha</label><input id="pw-n2" name="new2" type="password" autocomplete="new-password" minlength="10" required></div>' +
      '<p class="hint">Mínimo de 10 caracteres, com letras e números. Não use a mesma senha de outros sites.</p><button class="btn btn-primary" type="submit">Criar minha senha</button></form>' +
      '<button class="btn btn-ghost" style="margin-top:12px" id="logoutBtn">Sair</button>';
  }
  /* confirmação em dois toques (sem janelas do navegador) */
  function twoTap(btn, text) {
    if (btn.getAttribute('data-armed') === '1') return true;
    var old = btn.textContent; btn.setAttribute('data-armed', '1'); btn.classList.add('armed'); btn.textContent = text;
    setTimeout(function () { if (btn.isConnected) { btn.removeAttribute('data-armed'); btn.classList.remove('armed'); btn.textContent = old; } }, 3500);
    return false;
  }
  /* ---------- Destaques ---------- */
  var PICK_SLOT = 0;
  function hlState() {
    var h = ST.content.highlights || {};
    return { mode: h.mode === 'manual' ? 'manual' : 'auto', items: (h.items || []).concat(['', '', '', '']).slice(0, 4) };
  }
  function hlFind(ref) {
    var p = String(ref || '').split(':'), list = ST.content[p[0]] || [];
    var it = list.filter(function (x) { return x.id === p[1]; })[0];
    return it ? { col: p[0], it: it, ref: ref } : null;
  }
  function hlIsVideo(col, it) { return !(col === 'studios' && it.source === 'upload' && it.fileKind === 'image'); }
  function hlMotion(it) { return (it.source === 'upload' && it.fileKind !== 'image') ? 'file' : (it.source === 'youtube' && ytId(it.url)) ? 'yt' : 'none'; }
  function hlCurrent() {
    var h = hlState();
    if (h.mode === 'auto') return (ST.content.videos || []).slice(0, 4).map(function (it) { return { col: 'videos', it: it, ref: 'videos:' + it.id }; }).concat([null, null, null, null]).slice(0, 4);
    return h.items.map(hlFind);
  }
  function hlMedia(it) {
    var m = hlMotion(it);
    if (m === 'file') return '<video src="' + esc(it.file) + '" muted loop autoplay playsinline preload="metadata"></video>';
    if (it.cover) return '<img src="' + esc(it.cover) + '" alt="">';
    if (m === 'yt') return '<img src="https://i.ytimg.com/vi/' + ytId(it.url) + '/hqdefault.jpg" alt="">';
    return '<div class="ph">' + ico('film') + '</div>';
  }
  function hlNote(it) {
    var m = hlMotion(it);
    return m === 'file' ? '' : m === 'yt' ? '<span class="hl-tag">YouTube</span>' : '<span class="hl-tag warn">Sem prévia em movimento</span>';
  }
  function renderHighlights() {
    var h = hlState(), cur = hlCurrent(), manual = h.mode === 'manual';
    var html = '<div class="work-head"><h1>Destaques</h1><a class="btn btn-ghost" href="../" target="_blank" rel="noopener">Ver na Home</a></div>' +
      '<p class="work-lead">Os 4 vídeos que aparecem na Home, todos no mesmo formato e rodando sem som. O visitante só vê se o vídeo é vertical ou horizontal quando toca para assistir. Comerciais não entram aqui: eles continuam na TV.</p>' +
      '<div class="hl-modes" role="radiogroup" aria-label="Como escolher os destaques">' +
      '<button class="hl-mode' + (!manual ? ' on' : '') + '" role="radio" aria-checked="' + !manual + '" data-hlmode="auto"><strong>Automático</strong><span>Os 4 vídeos publicados mais recentes em Vídeos. Mudam sozinhos.</span></button>' +
      '<button class="hl-mode' + (manual ? ' on' : '') + '" role="radio" aria-checked="' + manual + '" data-hlmode="manual"><strong>Escolhidos por mim</strong><span>Você define os 4 vídeos e eles ficam fixos até você trocar.</span></button></div>' +
      '<div class="hl-slots">';
    cur.forEach(function (c, i) {
      if (!c) {
        html += '<div class="hl-slot empty"><div class="hl-box">' + (manual ? '<button class="hl-add" data-hlpick="' + i + '">' + ico('plus') + '<span>Escolher vídeo</span></button>' : '<span class="muted">Sem vídeo</span>') + '</div><p class="hl-cap">Destaque ' + (i + 1) + '</p></div>';
        return;
      }
      html += '<div class="hl-slot"><div class="hl-box">' + hlMedia(c.it) + '<span class="hl-n">' + (i + 1) + '</span>' + hlNote(c.it) + '</div>' +
        '<p class="hl-cap">' + esc(c.it.title || 'Sem título') + '</p>' +
        (manual ? '<div class="hl-acts"><button class="icon-btn" data-hlmove="-1" data-i="' + i + '" aria-label="Mover para a esquerda"' + (i === 0 ? ' disabled' : '') + '>' + ico('left') + '</button>' +
          '<button class="icon-btn" data-hlmove="1" data-i="' + i + '" aria-label="Mover para a direita"' + (i === 3 ? ' disabled' : '') + '>' + ico('right') + '</button>' +
          '<button class="btn btn-ghost" data-hlpick="' + i + '">Trocar</button><button class="icon-btn" data-hlclear="' + i + '" aria-label="Tirar do destaque">' + ico('close') + '</button></div>' : '') + '</div>';
    });
    html += '</div><div class="panel hl-help"><strong>Para o vídeo aparecer rodando</strong><p class="muted">Vídeos enviados pelo painel (já gravados ou gravados na hora) rodam direto. Links do YouTube também rodam, e o logo do YouTube pode aparecer por alguns segundos. Links do Instagram e do TikTok aparecem com a capa, porque essas redes não deixam o vídeo rodar dentro de outro site.</p></div>';
    return html;
  }
  function hlSave(h, msg) {
    return api({ action: 'highlights', mode: h.mode, items: JSON.stringify(h.items) })
      .then(function (j) { toast(msg || j.msg); ST.tab = 'highlights'; render(); })
      .catch(function (er) { toast(er.message, true); });
  }
  function openPicker(slot) {
    PICK_SLOT = slot;
    var h = hlState(), used = h.items.filter(function (r, k) { return r && k !== slot; });
    var groups = [['videos', 'Vídeos'], ['studios', 'Studios'], ['programs', 'Programas']];
    var body = groups.map(function (g) {
      var list = (ST.content[g[0]] || []).filter(function (it) { return hlIsVideo(g[0], it); });
      if (!list.length) return '';
      return '<p class="sec-title">' + g[1] + '</p><div class="items">' + list.map(function (it) {
        var ref = g[0] + ':' + it.id, taken = used.indexOf(ref) > -1, m = hlMotion(it);
        return '<button class="item pick" data-pick="' + esc(ref) + '"' + (taken ? ' disabled' : '') + '>' + mini(it, g[0]) + '<div class="meta"><strong>' + esc(it.title || 'Sem título') + '</strong><span>' +
          (taken ? 'Já está em outro destaque' : m === 'file' ? 'Roda na Home' : m === 'yt' ? 'YouTube · roda na Home' : 'Sem prévia em movimento') + '</span></div></button>';
      }).join('') + '</div>';
    }).join('');
    sheet.innerHTML = '<div class="sheet-box"><div class="sheet-head"><h2>Destaque ' + (slot + 1) + '</h2><button class="icon-btn" data-sheetclose aria-label="Fechar">' + ico('close') + '</button></div>' +
      '<button class="btn btn-primary btn-block" data-hlnew>' + ico('plus').replace('<svg', '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"') + 'Enviar ou gravar vídeo novo</button>' +
      '<p class="hint" style="margin-top:8px">O vídeo novo também é publicado em Vídeos.</p>' +
      (body || '<div class="empty" style="margin-top:16px"><strong>Nenhum vídeo publicado ainda</strong>Envie um vídeo novo para usar neste destaque.</div>') + '</div>';
    sheet.hidden = false; document.body.style.overflow = 'hidden';
  }
  function renderMessages() {
    var html = '<div class="work-head"><h1>Mensagens</h1></div><p class="work-lead">Contatos enviados pelo formulário do site.</p>';
    if (!ST.messages.length) return html + '<div class="empty"><strong>Nenhuma mensagem ainda</strong>As mensagens do formulário de contato aparecem aqui.</div>';
    return html + ST.messages.map(function (m) {
      var d = String(m.phone || '').replace(/\D/g, ''); if (d && d.length <= 11) d = '55' + d;
      return '<div class="msg' + (m.read ? '' : ' unread') + '"><div class="msg-head"><strong>' + esc(m.name) + (m.subject ? ' · ' + esc(m.subject) : '') + '</strong><small>' + fmtDate(m.date) + '</small></div>' +
        '<div class="contact">' + esc([m.phone, m.email].filter(Boolean).join(' · ')) + '</div><p>' + esc(m.message) + '</p><div class="acts">' +
        (d ? '<a class="btn btn-primary" href="https://wa.me/' + d + '?text=' + encodeURIComponent('Olá, ' + m.name + '! Aqui é da Televisão Studio, recebemos sua mensagem pelo site.') + '" target="_blank" rel="noopener">Responder no WhatsApp</a>' : '') +
        (m.email ? '<a class="btn btn-ghost" href="mailto:' + esc(m.email) + '?subject=' + encodeURIComponent('Televisão Studio') + '">Responder por e-mail</a>' : '') +
        (m.read ? '' : '<button class="btn btn-ghost" data-msgread="' + esc(m.id) + '">Marcar como lida</button>') +
        '<button class="btn btn-ghost" data-msgdel="' + esc(m.id) + '">Excluir</button></div></div>';
    }).join('');
  }
  var GRD = { d: null, busy: false, at: 0 }, GRD_TAB = { redacao: 'rd', brasilia: 'bm', sertanejo: 'sj', drpaulo: 'pr', dm2: 'dm2', saude: 'sb', famosos: 'fm' };
  var GRD_NOME = { rd: 'Redação', bm: 'Brasília e Mundo', sj: 'Sertanejo & Rodeio', pr: 'Dr. Paulo Reis', dm2: 'DM2 em foco', sb: 'Saúde & Bem-estar', fm: 'Famosos & TV' };
  function gradeLoad() {
    if (GRD.busy || !(window.TVS_SRV && window.TVS_SRV.on()) || Date.now() - GRD.at < 60000) return;
    GRD.busy = true; window.TVS_SRV.req('grade_info').then(function (j) { GRD.busy = false; GRD.at = Date.now(); if (j.ok) { GRD.d = j; if (GRD_TAB[ST.tab]) render(); } }).catch(function () { GRD.busy = false; });
  }
  function gradeEd(h) { return h < 10 ? 'Manhã' : h < 14 ? 'Meio-dia' : h < 18 ? 'Tarde' : 'Noite'; }
  function spMin() { var f = new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', minute: 'numeric', hourCycle: 'h23', timeZone: 'America/Sao_Paulo' }).formatToParts(new Date()), g = function (k) { return +((f.filter(function (x) { return x.type === k; })[0] || {}).value || 0); }; return g('hour') * 60 + g('minute'); }
  function hhmmSP(t) { return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Sao_Paulo' }).format(new Date(t * 1000)).replace(':', 'h'); }
  function slotHora(ts) { return +new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Sao_Paulo' }).format(new Date(ts * 1000)); }
  var GST = { revisao: 'em revisão', espera: 'esperando o senhor', agendada: 'agendada' };
  /* tarja que evolui com a proximidade do horário: cinza (sem horário hoje), azul (mais de 3 h), amarela (1 a 3 h), laranja (menos de 1 h), verde (no ar) */
  function tarja(h, st, at) {
    if (st === 'noar') return { c: 'verde', t: 'No ar às ' + hhmmSP(at) };
    if (h == null) return { c: 'cinza', t: st === 'espera' ? 'Esperando o senhor · sem horário' : 'Sem horário hoje' };
    var falta = h * 60 - spMin(), quando = 'Sai às ' + h + 'h' + (GST[st] ? ' · ' + GST[st] : st === 'prev' ? ' (previsão)' : '');
    if (st === 'espera') return { c: 'cinza', t: quando };
    return { c: falta <= 60 ? 'laranja' : falta <= 180 ? 'amarela' : 'azul', t: falta <= 0 ? quando.replace('Sai às', 'Na vez:') : quando };
  }
  function tarjaHTML(tj) { return '<span class="tj tj-' + tj.c + '"><i></i>' + esc(tj.t) + '</span>'; }
  function gradeStrip(dep) {
    gradeLoad(); var g = GRD.d && GRD.d.grade && GRD.d.grade[dep]; if (!g) return '';
    var hr = GRD.d.hora, it = g.itens || [], ok = it.filter(function (x) { return x.st === 'noar'; }).length;
    var slots = g.horas.map(function (h, i) {
      var x = it[i], st, lb;
      if (x) { st = x.st === 'noar' ? 'ok' : x.st; lb = x.st === 'noar' ? '✓ no ar ' + hhmmSP(x.at) : GST[x.st] || ''; }
      else if (h <= hr) { st = i === it.length ? 'agora' : 'pend'; lb = st === 'agora' ? 'na vez' : 'a recuperar'; }
      else { st = 'prox'; lb = gradeEd(h); }
      return '<span class="gr-s ' + st + '"><b>' + h + 'h</b><small>' + lb + '</small></span>';
    }).join('');
    var lista = g.horas.map(function (h, i) {
      var x = it[i], tj, tt;
      if (x) { tj = tarja(x.st === 'noar' ? h : (x.slot ? slotHora(x.slot) : h), x.st, x.at); tt = x.t; }
      else {
        var pv = (g.prev || []).filter(function (q) { return q.h === h; })[0], d = pv && (ST.content.drafts || []).filter(function (q) { return q.id === pv.id; })[0];
        if (d) { tj = tarja(h, 'prev'); tt = d.title; }
        else { tj = h <= hr ? (i === it.length ? { c: 'laranja', t: 'Na vez: ' + h + 'h' } : { c: 'cinza', t: 'A recuperar' }) : { c: 'cinza', t: h + 'h · ainda sem matéria' }; tt = dep === 'rd' || dep === 'bm' ? (g.auto ? 'Nenhuma matéria pronta na fila para este horário' : 'Publicação automática desligada: depende da aprovação na fila') : 'A equipe escreve até 2h30 antes do horário'; }
      }
      return '<li class="gp tjb-' + tj.c + '"><b>' + h + 'h</b><span>' + esc(tt) + tarjaHTML(tj) + '</span></li>';
    }).join('') + (dep === 'dm2' ? (g.pautas || []).map(function (q) { return '<li class="gp tjb-cinza"><b>' + (q.dia === GRD.d.amanha ? 'Amanhã' : esc(q.dia.split('-').reverse().slice(0, 2).join('/'))) + '</b><span>' + esc(q.t) + tarjaHTML({ c: 'cinza', t: 'Pauta pronta, com roteiro' }) + '</span></li>'; }).join('') : '');
    return '<section class="gr-strip" aria-label="Meta de hoje"><div class="gr-top"><span class="gr-k">Meta de hoje · ' + esc(GRD_NOME[dep]) + '</span><span class="gr-n"><b>' + Math.min(ok, g.meta) + '</b> de ' + g.meta + ' no ar</span></div>' +
      '<div class="gr-slots">' + slots + '</div>' +
      '<details class="gr-fila" open><summary>Fila de publicação de hoje</summary><ul>' + lista + '</ul></details>' +
      '<p class="gr-note">Horários fixos, como na TV. A tarja muda de cor conforme o horário se aproxima: cinza, azul, amarela, laranja e verde (no ar). Plantão sai na hora.</p></section>';
  }
  function fqTarja(d) {
    var g = GRD.d && GRD.d.grade && GRD.d.grade[bmOf(d) ? 'bm' : 'rd']; if (!g) return '';
    var pv = (g.prev || []).filter(function (q) { return q.id === d.id; })[0];
    return tarjaHTML(pv ? tarja(pv.h, 'prev') : { c: 'cinza', t: d.plantao ? 'Plantão: sai na hora, depois de aprovado' : 'Sem horário hoje' });
  }
  /* Atalhos entre departamentos: fileira de botões na linha do título; o departamento aberto fica laranja */
  var DPT = [['redacao', 'Redação'], ['brasilia', 'Brasília'], ['sertanejo', 'Sertanejo'], ['drpaulo', 'Dr. Paulo'], ['dm2', 'DM2'], ['saude', 'Saúde'], ['famosos', 'Famosos'], ['cultura', 'Agenda Cultural'], ['gastro', 'Guia']];
  function dptBar(t) {
    if (!DPT.some(function (d) { return d[0] === t; })) return;
    var h1 = work.querySelector('h1'); if (!h1) return;
    var bs = DPT.filter(function (d) { return d[0] === t || tabAllowed(d[0]); });
    if (bs.length < 2) return;
    var line = document.createElement('div'); line.className = 'dpt-line';
    h1.parentNode.insertBefore(line, h1); line.appendChild(h1);
    line.insertAdjacentHTML('beforeend', '<nav class="dpt-bar" aria-label="Departamentos">' + bs.map(function (d) { return '<button type="button" class="dpt-b' + (d[0] === t ? ' on' : '') + '" data-dpt="' + d[0] + '"' + (d[0] === t ? ' aria-current="page"' : '') + '>' + d[1] + '</button>'; }).join('') + '</nav>');
    var on = line.querySelector('.dpt-b.on'), bar = line.querySelector('.dpt-bar');
    if (on && bar) bar.scrollLeft = Math.max(0, on.offsetLeft - bar.offsetLeft - 12);
  }
  work.addEventListener('click', function (e) {
    var b = e.target.closest('[data-dpt]'); if (!b || b.classList.contains('on')) return;
    var nav = document.querySelector('#sideNav [data-tab="' + b.getAttribute('data-dpt') + '"]');
    if (nav) { nav.click(); window.scrollTo(0, 0); }
  });
  function render() {
    try { seloMigrate(); } catch (e) {}
    renderNav();
    var t = ST.tab;
    if (ST.account.mustChange) { work.innerHTML = renderFirstAccess(); bindTab(); return; }
    if (t === 'team' && !isOwner()) t = ST.tab = 'inicio';
    if (t === 'programs') { t = ST.tab = 'aovivo'; }
    if (t === 'inicio' && !tabAllowed(['news']) && !tabAllowed(['pacotes']) && tabAllowed(['lpstories'])) t = ST.tab = 'lpstories';
    if (t === 'inicio' && !tabAllowed(['news']) && !tabAllowed(['pacotes']) && !tabAllowed(['lpstories']) && tabAllowed(['central'])) t = ST.tab = 'central'; // colaborador só dos Stories cai direto na página dele
    if (ST.viewAs && !tabAllowed([t])) { toast(ST.viewAs.name + ' não tem acesso a essa área.', true); t = ST.tab = 'inicio'; }
    work.innerHTML = t === 'studiomidia' ? renderStudioMidia() : t === 'postagens' ? renderPostagens() : t === 'central' ? renderCentral() : t === 'lpstories' ? lpsPage() : COLS[t] ? renderList(t) : t === 'settings' ? renderSettings() : t === 'expediente' ? (isOwner() ? renderExpediente() : renderHome()) : t === 'security' ? renderSecurity() : t === 'messages' ? renderMessages() : t === 'team' ? renderTeam() : t === 'highlights' ? renderHighlights() : t === 'metrics' ? renderDashboard() : t === 'redacao' ? renderRedacao() : t === 'brasilia' ? renderBrasilia() : t === 'drpaulo' ? renderDrPaulo() : t === 'sertanejo' ? renderSertanejo() : t === 'dm2' ? renderDm2() : t === 'saude' ? renderSb() : t === 'famosos' ? renderFm() : t === 'gastro' ? renderGuia() : t === 'cultura' ? renderCultura() : t === 'resumo' ? renderResumo() : t === 'atividade' ? (isOwner() ? renderAtividade() : renderHome()) : t === 'administracao' ? renderAdministracao() : t === 'aovivo' ? renderTvHub() : t === 'publico' ? renderAoVivo() : t === 'shorts' ? renderShorts() : t === 'prtv' ? renderPrtv() : t === 'institucional' ? renderInst() : t === 'plantao' ? renderPlantao() : t === 'anunciantes' ? renderAnunciantes() : t === 'pacotes' ? renderPacotes() : t === 'producao' ? renderProducao() : t === 'assistente' ? renderAssist() : renderHome();
    if (GRD_TAB[t]) { var gs = gradeStrip(GRD_TAB[t]), fh = work.querySelector(':scope > [class*="hero"], :scope > .work-head'); if (gs) { if (fh) fh.insertAdjacentHTML('afterend', gs); else work.insertAdjacentHTML('afterbegin', gs); } }
    dptBar(t);
    if (ST.viewAs) work.insertAdjacentHTML('afterbegin', '<div class="va-bar"><span>' + ico('users') + 'Você está vendo o painel como <b>' + esc(ST.viewAs.name) + '</b> · ' + esc(tmProfName(ST.viewAs)) + '</span><button class="btn btn-primary" data-va-exit>Voltar ao meu painel</button></div>');
    bindTab();
  }

  function bindTab() {
    var sf = $('#settingsForm'), df = $('#domainForm'), pf = $('#pwForm'), lo = $('#logoutBtn');
    if (sf) sf.addEventListener('submit', function (e) { e.preventDefault(); var fd = new FormData(sf); fd.append('action', 'settings'); submitBtn(sf, api(fd)); });
    if (df) df.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(); var s = ST.content.settings;
      Object.keys(s).forEach(function (k) { fd.append(k, s[k]); });
      fd.set('domains', df.domains.value); fd.append('action', 'settings');
      submitBtn(df, api(fd));
    });
    if (pf) pf.addEventListener('submit', function (e) {
      e.preventDefault(); var first = !!ST.account.mustChange, fd = new FormData(pf); fd.append('action', 'password');
      submitBtn(pf, api(fd).then(function (j) { pf.reset(); if (first) { ST.tab = 'inicio'; j.msg = 'Senha criada. Bem-vindo ao painel.'; setTimeout(render, 0); } return j; }));
    });
    var tf = $('#teamForm');
    if (tf) {
      tf.addEventListener('input', function (e) {
        if (e.target.id === 'tm-name' && !tf.user.dataset.touched) tf.user.value = suggestUser(e.target.value);
        if (e.target.id === 'tm-user') tf.user.dataset.touched = '1';
      });
      tf.addEventListener('submit', function (e) {
        e.preventDefault();
        var cred = { name: tf.name.value.trim(), user: tf.user.value.trim(), pass: tf.pass.value };
        var fd = new FormData(tf); fd.append('action', 'team_add');
        submitBtn(tf, api(fd).then(function (j) { ST.cred = cred; ST.cred.kind = 'new'; return j; }));
      });
    }
    if (lo) lo.addEventListener('click', function () { api({ action: 'logout' }).catch(function () {}).then(function () { window.TVS_SHOW('site'); /* recarrega: quem entrar depois recebe o painel do seu perfil */ try { location.reload(); } catch (e) {} }); });
  }
  function submitBtn(form, p) {
    var b = form.querySelector('[type=submit]'), t = b.textContent;
    b.disabled = true; b.textContent = 'Salvando…';
    p.then(function (j) { toast(j.msg || 'Salvo.'); if (ST.tab !== 'security' || ST.account.mustChange) render(); else renderNav(); })
      .catch(function (err) { toast(err.message, true); })
      .then(function () { b.disabled = false; b.textContent = t; });
  }

  work.addEventListener('click', function (e) {
    var hm = e.target.closest('[data-hlmode]');
    if (hm) {
      var h = hlState(), want = hm.getAttribute('data-hlmode');
      if (h.mode === want) return;
      // ao passar para "escolhidos", começa com os 4 que já estão no ar
      if (want === 'manual' && !h.items.some(Boolean)) h.items = (ST.content.videos || []).slice(0, 4).map(function (it) { return 'videos:' + it.id; }).concat(['', '', '', '']).slice(0, 4);
      h.mode = want; return hlSave(h);
    }
    var hp = e.target.closest('[data-hlpick]'); if (hp) return openPicker(Number(hp.getAttribute('data-hlpick')));
    var hc = e.target.closest('[data-hlclear]'); if (hc) { var h1 = hlState(); h1.items[Number(hc.getAttribute('data-hlclear'))] = ''; return hlSave(h1, 'Vídeo tirado do destaque. Ele continua publicado em Vídeos.'); }
    var hv = e.target.closest('[data-hlmove]');
    if (hv) { var h3 = hlState(), a = Number(hv.getAttribute('data-i')), b = a + Number(hv.getAttribute('data-hlmove')); var tmp = h3.items[a]; h3.items[a] = h3.items[b]; h3.items[b] = tmp; return hlSave(h3, 'Ordem alterada.'); }
    if (e.target.closest('[data-genpass]')) { $('#tm-pass').value = genPass(); return; }
    if (e.target.closest('[data-credok]')) { ST.cred = null; render(); return; }
    if (e.target.closest('[data-copycred]')) {
      var txt = credText(ST.cred), b = e.target.closest('[data-copycred]');
      var done = function () { b.textContent = 'Copiado'; setTimeout(function () { if (b.isConnected) b.textContent = 'Copiar dados'; }, 2000); };
      var sel = function () { var r = document.createRange(); r.selectNodeContents($('#credText')); var s2 = getSelection(); s2.removeAllRanges(); s2.addRange(r); toast('Texto selecionado. Copie com o menu do aparelho.'); };
      try { navigator.clipboard.writeText(txt).then(done, sel); } catch (er) { sel(); }
      return;
    }
    var tr = e.target.closest('[data-treset]');
    if (tr) {
      if (!twoTap(tr, 'Toque de novo para confirmar')) return;
      var u = (ST.team || []).find(function (x) { return x.id === tr.getAttribute('data-treset'); }), np = genPass();
      return api({ action: 'team_reset', id: u.id, pass: np }).then(function (j) { ST.cred = { name: u.name, user: u.user, pass: np, kind: 'reset' }; toast(j.msg); render(); window.scrollTo(0, 0); }).catch(function (er) { toast(er.message, true); });
    }
    var td = e.target.closest('[data-tdel]');
    if (td) {
      if (!twoTap(td, 'Toque de novo para remover')) return;
      return api({ action: 'team_remove', id: td.getAttribute('data-tdel') }).then(function (j) { toast(j.msg); render(); }).catch(function (er) { toast(er.message, true); });
    }
    var g = e.target.closest('[data-tab-go]'); if (g) { ST.tab = g.getAttribute('data-tab-go'); render(); window.scrollTo(0, 0); return; }
    var n = e.target.closest('[data-new]'); if (n) return openForm(n.getAttribute('data-new'), null);
    var ed = e.target.closest('[data-edit]'); if (ed) { var ecol = colAt(ed); var it = (ST.content[ecol] || []).find(function (x) { return x.id === ed.getAttribute('data-edit'); }); return openForm(ecol, it); }
    var spt = e.target.closest('[data-spt-open], [data-spt-save], [data-spt-del], [data-spt-cancel]');
    if (spt) {
      if (spt.hasAttribute('data-spt-open')) { var k2 = spt.getAttribute('data-spt-open'); ST.tvRow = ST.tvRow === k2 ? null : k2; render(); return; }
      if (spt.hasAttribute('data-spt-cancel')) { ST.tvRow = null; render(); return; }
      var li2 = spt.closest('[data-spt-id]'), fx2 = li2.getAttribute('data-spt-k') === 'grade', nv2 = spt.hasAttribute('data-spt-del') ? '' : ((li2.querySelector('.tvx-in') || {}).value || '');
      if (!spt.hasAttribute('data-spt-del') && !/^\d{2}:\d{2}$/.test(nv2)) { toast('Escolha um horário.', true); return; }
      return api({ action: 'sp_time', id: li2.getAttribute('data-spt-id'), old: fx2 ? li2.getAttribute('data-spt-h') : '', 'new': nv2 }).then(function (j) { ST.tvRow = null; toast(j.msg); render(); }).catch(function (er) { toast(er.message, true); });
    }
    var spr = e.target.closest('[data-sp-renew], [data-sp-seen]');
    if (spr) { var isR = spr.hasAttribute('data-sp-renew'); return api({ action: isR ? 'sp_renew' : 'sp_seen', id: spr.getAttribute(isR ? 'data-sp-renew' : 'data-sp-seen'), months: spr.getAttribute('data-m') || '1' }).then(function (j) { toast(j.msg); render(); }).catch(function (er) { toast(er.message, true); }); }
    var tvb = e.target.closest('[data-tv-now], [data-tv-end]');
    if (tvb) { var isEnd = tvb.hasAttribute('data-tv-end'); return api({ action: isEnd ? 'tv_end' : 'tv_now', id: tvb.getAttribute(isEnd ? 'data-tv-end' : 'data-tv-now') }).then(function (j) { toast(j.msg); render(); }).catch(function (er) { toast(er.message, true); }); }
    var mv = e.target.closest('[data-move]'); if (mv) return api({ action: 'move', col: colAt(mv), id: mv.getAttribute('data-id'), dir: mv.getAttribute('data-move') }).then(render).catch(function (er) { toast(er.message, true); });
    var del = e.target.closest('[data-del]');
    if (del) { if (!armed(del)) return; return api({ action: 'delete', col: colAt(del), id: del.getAttribute('data-del') }).then(function (j) { toast(j.msg); render(); }).catch(function (er) { toast(er.message, true); }); }
    var mr = e.target.closest('[data-msgread]'); if (mr) return api({ action: 'msg_read', id: mr.getAttribute('data-msgread') }).then(render);
    var md = e.target.closest('[data-msgdel]'); if (md) { if (!armed(md)) return; return api({ action: 'msg_delete', id: md.getAttribute('data-msgdel') }).then(render); }
  });

  /* ---------- Programas = Shorts do canal no YouTube ---------- */
  ST.shorts = null; ST.shortsErr = '';
  function loadShortsPanel(force) {
    ST.shortsErr = '';
    fetch('shorts.php' + (force ? '?atualizar=1' : ''), { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(); return r.json(); }).then(function (j) {
      ST.shorts = j && Array.isArray(j.shorts) ? j.shorts : [];
      if (j && j.ok === false) ST.shortsErr = 'O YouTube não respondeu agora. Tente “Buscar novos” em alguns minutos.';
      if (ST.tab === 'shorts') render();
    }).catch(function () { ST.shorts = []; ST.shortsErr = 'Não foi possível buscar os vídeos do canal agora.'; if (ST.tab === 'shorts') render(); });
  }
  function shChansAdm() { return window.TVS_SH.list((ST.content && ST.content.settings) || {}).map(function (x) { return Object.assign({}, x); }); }
  function shSaveChans(list, msg) { return api({ action: 'shorts_channels', list: JSON.stringify(list), msg: msg }).then(function (j) { toast(j.msg); ST.shorts = null; render(); setTimeout(function () { loadShortsPanel(true); }, 900); }).catch(function (er) { toast(er.message, true); }); }
  var INST_DEF = {"quem": {"titulo": "Quem somos", "sub": "TV digital, portal de notícias e produtora de conteúdo em Goiânia.", "texto": "A Televisão Studio é uma empresa de comunicação de Goiânia (GO) que reúne, em um só lugar, uma TV digital, um portal de notícias e uma produtora de conteúdo com estúdio próprio de gravação. Nosso trabalho é informar o público com responsabilidade e ajudar empresas, profissionais e instituições a se comunicarem com qualidade de televisão.\n\n## Nossa missão\nLevar informação confiável ao público de Goiás e do Brasil e transformar ideias, marcas e conhecimento em conteúdo em vídeo de alto padrão.\n\n## O que fazemos\n- TV digital: programação no ar no portal, com o programa STUDIO +, de entrevistas com profissionais de diversas áreas.\n- Portal de notícias: cobertura de Goiânia, de Goiás, de Brasília e do mundo, com fontes verificáveis e crédito em todas as matérias.\n- Produtora e estúdio: gravação de programas, podcasts, entrevistas e comerciais, com cenário, iluminação, câmeras e edição profissionais.\n- Publicidade: espaços para marcas no portal e na TV, com propostas sob medida para cada anunciante.\n\n## Nossos valores\n- Credibilidade: publicamos apenas o que pode ser verificado e sempre informamos a fonte.\n- Responsabilidade: tratamos cada pessoa e cada tema com respeito e cuidado.\n- Qualidade: do roteiro à edição, cada conteúdo é produzido com padrão de televisão.\n- Transparência: separamos com clareza o que é jornalismo do que é publicidade.\n\n## Fale com a gente\nQuer anunciar, gravar seu programa ou sugerir uma pauta? Nossa equipe está pronta para atender você pelos canais de contato do portal."}, "politica": {"texto": "Esta política reúne os princípios que orientam o trabalho jornalístico do portal da Televisão Studio. Ela vale para todo o conteúdo publicado no portal, na TV e nas redes sociais da empresa.\n\n## Compromisso com a verdade\nPublicamos informações apuradas e verificáveis. Fatos, números, nomes, cargos, datas e citações são conferidos antes da publicação. Quando uma informação ainda não está confirmada, isso é dito de forma clara ao leitor.\n\n## Fontes e créditos\nToda matéria informa de onde veio a informação, com o nome e, sempre que possível, o link da fonte original. Damos preferência a fontes oficiais, documentos públicos, especialistas identificados e veículos de reconhecida credibilidade.\n\n## Originalidade\nNão copiamos textos de outros veículos, jornalistas ou autores. Nossas matérias são escritas com palavras próprias, e trechos de terceiros, quando usados, aparecem entre aspas e com crédito.\n\n## Equilíbrio e imparcialidade\nTratamos temas políticos e polêmicos com equilíbrio, ouvindo os diferentes lados envolvidos sempre que possível. O noticiário do portal não toma partido nem expressa opinião sobre candidatos, partidos ou causas.\n\n## Respeito às pessoas\nPreservamos a imagem e a identidade de vítimas, de crianças e de adolescentes, conforme o Estatuto da Criança e do Adolescente. Não exploramos tragédias de forma sensacionalista e respeitamos a presunção de inocência de pessoas investigadas ou acusadas.\n\n## Saúde\nConteúdos sobre saúde têm caráter informativo e são produzidos com base em fontes científicas e profissionais habilitados. Eles não substituem a consulta com médicos ou outros profissionais de saúde.\n\n## Jornalismo e publicidade\nConteúdo pago é sempre identificado como publicidade ou matéria publicitária. Anunciantes não interferem no noticiário, e a decisão sobre o que é notícia pertence exclusivamente à redação.\n\n## Uso de inteligência artificial\nParte do trabalho de pesquisa e redação conta com o apoio de ferramentas de inteligência artificial. Todo conteúdo é conferido e aprovado por pessoas da nossa equipe antes de ser publicado, e segue as mesmas regras desta política.\n\n## Direito de resposta\nPessoas e instituições citadas em nossas matérias podem pedir espaço para apresentar sua versão dos fatos pelos canais de contato do portal. Cada pedido é analisado pela redação com atenção e no menor tempo possível.", "correcoes": "Erros acontecem, e assumir cada um deles faz parte do nosso compromisso com o leitor. Se você encontrou uma informação errada em alguma matéria, avise a redação pelos canais de contato do portal, informando o link da matéria e o que precisa ser corrigido.\n\nCada aviso é verificado pela equipe. Quando o erro é confirmado, a matéria é corrigida o mais rápido possível e recebe, no final do texto, uma nota informando o que foi alterado e a data da correção. Não apagamos matérias para esconder erros."}};
  function instData() { var c = ST.content.institucional || {}; return { quem: Object.assign({}, INST_DEF.quem, c.quem || {}), politica: Object.assign({}, INST_DEF.politica, c.politica || {}) }; }
  function renderInst() {
    var D = ST.instD || (ST.instD = instData());
    var ta = function (g, k, l, rows, hint) { return '<label class="pk-f"><span>' + l + '</span><textarea data-inst="' + g + '.' + k + '" rows="' + rows + '">' + esc(D[g][k] || '') + '</textarea>' + (hint ? '<small>' + hint + '</small>' : '') + '</label>'; };
    var inp = function (g, k, l) { return '<label class="pk-f"><span>' + l + '</span><input data-inst="' + g + '.' + k + '" value="' + esc(D[g][k] || '') + '"></label>'; };
    var dica = 'Dica: comece uma linha com <b>##</b> para criar um subtítulo e com <b>-</b> para um item de lista. Deixe uma linha em branco entre os parágrafos.';
    return '<div class="work-head"><h1>Quem somos e Política</h1></div><p class="work-lead">As páginas institucionais do portal. Elas aparecem no rodapé de todo o site e ajudam o leitor e o Google a confiar no portal. Edite e toque em “Salvar e publicar”.</p>' +
      '<div class="pk-box"><h3>Página Quem somos</h3>' + inp('quem', 'titulo', 'Título') + inp('quem', 'sub', 'Frase de abertura') + ta('quem', 'texto', 'Texto', 18, dica + ' O endereço e as redes sociais entram sozinhos no fim da página.') +
      '<p><a class="btn btn-ghost" href="/quem-somos.php" target="_blank" rel="noopener">Ver página publicada</a></p></div>' +
      '<div class="pk-box"><h3>Página Política editorial</h3>' + ta('politica', 'texto', 'Texto da política', 22, dica) + ta('politica', 'correcoes', 'Correções (aparece no fim da página)', 6, 'Explica ao leitor como avisar um erro e como o portal corrige as matérias.') +
      '<p><a class="btn btn-ghost" href="/politica-editorial.php" target="_blank" rel="noopener">Ver página publicada</a></p></div>' +
      '<div class="pk-acts"><button class="btn btn-primary" data-inst-save>Salvar e publicar</button><button class="btn btn-ghost" data-inst-reset>Voltar ao texto original</button></div>';
  }
  work.addEventListener('input', function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-inst'); if (!k || !ST.instD) return; var pk = k.split('.'); ST.instD[pk[0]][pk[1]] = e.target.value; });
  work.addEventListener('click', function (e) {
    if (ST.tab !== 'institucional') return;
    if (e.target.closest('[data-inst-reset]')) { if (!twoTap(e.target.closest('[data-inst-reset]'), 'Toque de novo: volta ao texto original (sem salvar)')) return; ST.instD = JSON.parse(JSON.stringify(INST_DEF)); render(); toast('Texto original carregado. Toque em “Salvar e publicar” para confirmar.'); return; }
    if (!e.target.closest('[data-inst-save]')) return;
    api({ action: 'inst_save', data: JSON.stringify(ST.instD || instData()) }).then(function (j) { toast(j.msg); ST.instD = null; render(); }).catch(function (er) { toast(er.message, true); });
  });
  /* ---------- Paulo Reis TV (parceria) ---------- */
  function prtvAdm() { return ST.prtvD || (ST.prtvD = JSON.parse(JSON.stringify(window.TVS_PRTV.cfg((ST.content && ST.content.settings) || {})))); }
  function prtvSave(msg) { var D = prtvAdm(); return api({ action: 'prtv_save', data: JSON.stringify(D), msg: msg || '' }).then(function (j) { toast(j.msg); ST.prtvD = null; render(); }).catch(function (er) { toast(er.message, true); }); }
  function prtvFastBox(D) {
    var F = D.fast = D.fast || { on: false, tipo: 'hls', url: '', primeiro: 'aovivo' };
    return '<div class="pk-box"><h3>Ao vivo (TV FAST)</h3><p class="hint" style="margin:0 0 10px">Quando a parceria com a TV FAST fechar, cole aqui o link da transmissão ou o código do player que eles mandarem. A TV do site ganha os botões <b>Ao vivo</b> e <b>Vídeos</b>. Enquanto estiver vazio, nada muda no site.</p>' +
      '<label class="check"><input type="radio" name="ptv-ftipo" value="hls"' + (F.tipo !== 'embed' ? ' checked' : '') + '> <span><b>Link da transmissão</b> (termina em .m3u8)</span></label>' +
      '<label class="check" style="margin-top:6px"><input type="radio" name="ptv-ftipo" value="embed"' + (F.tipo === 'embed' ? ' checked' : '') + '> <span><b>Código do player</b> (embed, começa com &lt;iframe)</span></label>' +
      '<label class="pk-f" style="margin-top:10px"><span>' + (F.tipo === 'embed' ? 'Cole o código do player' : 'Cole o link da transmissão') + '</span><textarea id="ptv-furl" rows="3" placeholder="' + (F.tipo === 'embed' ? '<iframe src=&quot;https://…&quot;></iframe>' : 'https://…/playlist.m3u8') + '">' + esc(F.url || '') + '</textarea></label>' +
      '<label class="pk-f"><span>O que aparece primeiro</span><select id="ptv-fprim"><option value="aovivo"' + (F.primeiro !== 'videos' ? ' selected' : '') + '>Ao vivo (TV FAST)</option><option value="videos"' + (F.primeiro === 'videos' ? ' selected' : '') + '>Vídeos do YouTube</option></select></label>' +
      '<label class="lv-sw" style="margin-top:6px"><input type="checkbox" id="ptv-fon"' + (F.on ? ' checked' : '') + '><span>Ligar o Ao vivo no site<small>Só funciona com o link ou o código preenchido.</small></span></label>' +
      '<div class="pk-acts" style="margin-top:10px"><button class="btn btn-primary" data-ptv-fsave>Salvar Ao vivo</button>' + (F.url ? '<a class="btn btn-ghost" href="/" target="_blank" rel="noopener">Testar no site</a>' : '') + '</div></div>';
  }
  function prtvFastLer(D) {
    var F = D.fast = D.fast || {}, raw = ((document.getElementById('ptv-furl') || {}).value || '').trim();
    F.tipo = ((document.querySelector('input[name=ptv-ftipo]:checked') || {}).value) === 'embed' ? 'embed' : 'hls';
    if (F.tipo === 'embed' && /<iframe/i.test(raw)) { var m = raw.match(/src\s*=\s*["']([^"']+)["']/i); raw = m ? m[1].replace(/&amp;/g, '&') : ''; }
    if (raw && !/^https:\/\//i.test(raw)) throw new Error(F.tipo === 'embed' ? 'Não achei o endereço (https://…) dentro do código do player.' : 'O link precisa começar com https://');
    F.url = raw; F.primeiro = ((document.getElementById('ptv-fprim') || {}).value) === 'videos' ? 'videos' : 'aovivo'; F.on = !!(document.getElementById('ptv-fon') || {}).checked && !!raw;
  }
  function renderPrtv() {
    var D = prtvAdm(), vs = D.videos || [];
    var h = '<div class="work-head"><h1>Paulo Reis TV</h1><a class="btn btn-ghost" href="/" target="_blank" rel="noopener">Ver no site</a></div>' +
      '<p class="work-lead">A TV da parceria fica na página inicial, logo abaixo de <b>Cortes da TV</b>. O leitor toca e assiste aos vídeos sem sair do portal; as visualizações contam para o canal no YouTube.</p>' +
      '<label class="lv-sw" style="margin-bottom:14px"><input type="checkbox" data-ptv-on' + (D.on !== false ? ' checked' : '') + '><span>Mostrar a TV da Paulo Reis TV no site<small>Desligue para tirar a TV da página inicial (nada é apagado).</small></span></label>' +
      '<div class="pk-box"><h3>Textos da TV</h3><label class="pk-f"><span>Nome</span><input data-ptv="titulo" maxlength="60" value="' + esc(D.titulo || '') + '"></label><label class="pk-f"><span>Frase na tela</span><input data-ptv="sub" maxlength="90" value="' + esc(D.sub || '') + '"></label></div>' +
      '<div class="pk-box"><h3>O que passa na TV</h3>' +
        '<label class="check"><input type="radio" name="ptv-modo" value="canal"' + (D.modo !== 'lista' ? ' checked' : '') + '> <span><b>Todos os vídeos do canal</b>, do mais novo para o mais antigo. Vídeo novo no canal entra sozinho.</span></label>' +
        '<label class="check" style="margin-top:8px"><input type="radio" name="ptv-modo" value="lista"' + (D.modo === 'lista' ? ' checked' : '') + '> <span><b>Só os vídeos que eu escolher</b>, na ordem da lista abaixo.</span></label>' +
        '<p class="hint" style="margin:10px 0 0">Canal: <a href="' + esc(D.canalUrl) + '" target="_blank" rel="noopener">' + esc(D.canalUrl) + '</a></p>' +
        '<div class="sh-addrow" style="margin-top:8px"><input id="ptv-canal" class="lv-in" type="url" inputmode="url" placeholder="Trocar canal: https://www.youtube.com/@nomedocanal" autocomplete="off"><button class="btn btn-ghost" data-ptv-canal>Trocar</button></div></div>' +
      prtvFastBox(D) +
      '<div class="pk-box"><h3>Vídeos escolhidos (' + vs.length + ')</h3>' + (D.modo !== 'lista' ? '<p class="hint" style="margin:0 0 8px">Esta lista só vale quando a opção “Só os vídeos que eu escolher” está marcada.</p>' : '') +
        '<div class="sh-addrow"><input id="ptv-url" class="lv-in" type="url" inputmode="url" placeholder="Cole o link do vídeo do YouTube" autocomplete="off"><button class="btn btn-primary" data-ptv-add>Adicionar</button></div>' +
        (vs.length ? vs.map(function (v, i) {
          return '<div class="ptv-adm-v"><img src="https://i.ytimg.com/vi/' + esc(v.id) + '/mqdefault.jpg" alt=""><div class="t">' + esc(v.title || 'Vídeo do YouTube') + '<small>' + (i + 1) + 'º na fila</small></div><div class="b">' +
            '<button class="icon-btn" data-ptv-up="' + i + '" aria-label="Subir"' + (i ? '' : ' disabled') + '>↑</button><button class="icon-btn" data-ptv-down="' + i + '" aria-label="Descer"' + (i < vs.length - 1 ? '' : ' disabled') + '>↓</button>' +
            '<a class="icon-btn" href="https://www.youtube.com/watch?v=' + esc(v.id) + '" target="_blank" rel="noopener" aria-label="Ver no YouTube">▶</a><button class="icon-btn danger" data-ptv-del="' + i + '" aria-label="Excluir vídeo">' + ico('trash') + '</button></div></div>';
        }).join('') : '<p class="muted" style="margin-top:10px">Nenhum vídeo escolhido ainda.</p>') + '</div>' +
      '<div class="pk-acts"><button class="btn btn-primary" data-ptv-save>Salvar e publicar</button></div>';
    return h;
  }
  work.addEventListener('input', function (e) { if (ST.tab !== 'prtv') return; var k = e.target.getAttribute && e.target.getAttribute('data-ptv'); if (k) prtvAdm()[k] = e.target.value; });
  work.addEventListener('change', function (e) {
    if (ST.tab !== 'prtv') return;
    if (e.target.hasAttribute && e.target.hasAttribute('data-ptv-on')) { prtvAdm().on = e.target.checked; prtvSave(e.target.checked ? 'A TV da Paulo Reis TV voltou para a página inicial.' : 'A TV da Paulo Reis TV saiu da página inicial.'); }
    if (e.target.name === 'ptv-modo') { prtvAdm().modo = e.target.value; render(); }
    if (e.target.name === 'ptv-ftipo') { var D0 = prtvAdm(); D0.fast = D0.fast || {}; D0.fast.tipo = e.target.value; render(); }
  });
  work.addEventListener('click', function (e) {
    if (ST.tab !== 'prtv') return;
    var tf = e.target.closest && e.target.closest('[data-ptv-fsave]');
    if (tf) { var DF = prtvAdm(); try { prtvFastLer(DF); } catch (er) { toast(er.message, true); return; } var want = !!(document.getElementById('ptv-fon') || {}).checked; return prtvSave(DF.fast.on ? 'Ao vivo ligado: a TV do site agora tem os botões Ao vivo e Vídeos.' : (want && !DF.fast.url ? 'Cole o link ou o código antes de ligar o Ao vivo.' : 'Ao vivo salvo (desligado no site).')); }
    var t = e.target.closest && e.target.closest('[data-ptv-save],[data-ptv-add],[data-ptv-del],[data-ptv-up],[data-ptv-down],[data-ptv-canal]'); if (!t) return;
    var D = prtvAdm(), vs = D.videos = D.videos || [];
    if (t.hasAttribute('data-ptv-save')) return prtvSave(D.modo === 'lista' && !vs.length ? 'Salvo. Atenção: a lista está vazia, então a TV mostra todos os vídeos do canal.' : '');
    if (t.hasAttribute('data-ptv-del')) { if (!twoTap(t, 'Toque de novo para excluir')) return; vs.splice(+t.getAttribute('data-ptv-del'), 1); return prtvSave('Vídeo excluído da TV.'); }
    if (t.hasAttribute('data-ptv-up') || t.hasAttribute('data-ptv-down')) { var i = +(t.getAttribute('data-ptv-up') || t.getAttribute('data-ptv-down')), j = t.hasAttribute('data-ptv-up') ? i - 1 : i + 1; if (j < 0 || j >= vs.length) return; var x = vs[i]; vs[i] = vs[j]; vs[j] = x; return prtvSave('Ordem atualizada.'); }
    if (t.hasAttribute('data-ptv-canal')) {
      var cu = (document.getElementById('ptv-canal') || {}).value || ''; if (!cu.trim()) { toast('Cole o link do canal do YouTube.', true); return; }
      t.disabled = true; t.textContent = 'Procurando…';
      return window.TVS_SRV.req('yt_channel', { url: cu.trim() }).then(function (j) { if (!j.ok) throw new Error(j.error || 'Não encontrei esse canal.'); D.canal = j.id; D.canalUrl = j.url; return prtvSave('Canal trocado para “' + j.name + '”.'); }).catch(function (er) { toast(er.message || 'Não foi possível trocar o canal.', true); t.disabled = false; t.textContent = 'Trocar'; });
    }
    var u = (document.getElementById('ptv-url') || {}).value || '', id = (String(u).match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/) || [])[1];
    if (!id) { toast('Cole o link de um vídeo do YouTube.', true); return; }
    if (vs.some(function (v) { return v.id === id; })) { toast('Esse vídeo já está na lista.', true); return; }
    t.disabled = true; t.textContent = 'Buscando…';
    var add = function (title) { vs.push({ id: id, title: title || '' }); if (D.modo !== 'lista' && vs.length === 1) D.modo = 'lista'; return prtvSave('Vídeo adicionado à TV da Paulo Reis TV.'); };
    var r = window.TVS_SRV && window.TVS_SRV.req ? window.TVS_SRV.req('yt_dur', { id: id }) : Promise.reject();
    r.then(function (j) { return add(j && j.title); }).catch(function () { return add(''); });
  });
  function renderShorts() {
    var S0 = (ST.content && ST.content.settings) || {}, hid = S0.shortsHidden || [], on = S0.shortsOn !== false, chs = shChansAdm();
    if (ST.shorts === null) loadShortsPanel(false);
    var h = '<div class="work-head"><h1>Cortes da TV</h1><button class="btn btn-ghost" data-sh-refresh>' + ico('up') + 'Buscar novos</button></div>' +
      '<p class="work-lead">Os Shorts dos canais do YouTube ligados aqui entram sozinhos na aba <b>Cortes da TV</b> do site, misturados do mais novo para o mais antigo. O portal confere os canais a cada 15 minutos.</p>' +
      '<label class="lv-sw" style="margin-bottom:14px"><input type="checkbox" data-sh-on' + (on ? ' checked' : '') + '><span>Mostrar os Cortes da TV no site<small>Desligue para tirar todos os vídeos da aba.</small></span></label>';
    // canais
    h += '<div class="tvh-card"><p class="tvh-k">Canais integrados</p>' + (chs.length ? chs.map(function (c, i) {
      return '<div class="sh-ch' + (c.on ? '' : ' off') + '"><div class="sh-ch-t"><strong>' + esc(c.name || 'Canal') + (c.main ? ' <span class="tvh-b fixo">Principal</span>' : '') + '</strong><a href="' + esc(c.url) + '" target="_blank" rel="noopener">' + esc(String(c.url || '').replace(/^https?:\/\/(www\.)?/, '')) + '</a>' +
        '<small>' + (c.on ? 'Ligado: os cortes aparecem no site' : 'Desligado: os cortes deste canal não aparecem') + (c.main ? ' · o botão “Inscrever-se no canal” leva a este canal' : '') + '</small></div>' +
        '<div class="sh-ch-b"><label class="sh-tg"><input type="checkbox" data-shc-on="' + i + '"' + (c.on ? ' checked' : '') + '><i></i><span class="sr-only">Ligar canal</span></label>' +
        (c.main ? '' : '<button class="btn btn-ghost" data-shc-main="' + i + '">Tornar principal</button>') + '<button class="icon-btn danger" data-shc-del="' + i + '" aria-label="Remover canal">' + ico('trash') + '</button></div></div>';
    }).join('') : '<p class="muted">Nenhum canal integrado.</p>') +
      '<div class="sh-add"><label for="sh-url"><b>Adicionar canal</b></label><div class="sh-addrow"><input id="sh-url" class="lv-in" type="url" inputmode="url" placeholder="https://www.youtube.com/@nomedocanal" autocomplete="off"><button class="btn btn-primary" data-shc-add>Adicionar</button></div>' +
      '<label class="check" style="margin-top:8px"><input type="checkbox" id="sh-main"> Tornar este o canal principal</label><p class="hint" style="margin:6px 0 0">Cole o link do canal (pode ser o endereço com @). O portal encontra o canal sozinho.</p></div></div>';
    if (ST.shortsErr) h += '<p class="g-warn">' + esc(ST.shortsErr) + '</p>';
    if (ST.shorts === null) return h + '<div class="empty">Buscando os vídeos dos canais…</div>';
    if (!ST.shorts.length) return h + '<div class="empty"><strong>Nenhum Short encontrado</strong>Quando um canal ligado postar um Short, ele aparece aqui sozinho.</div>';
    return h + '<h3 style="margin:18px 0 8px">Vídeos (' + ST.shorts.length + ')</h3><div class="items">' + ST.shorts.map(function (x) {
      var off = hid.indexOf(x.id) > -1;
      return '<div class="item"><div class="mini v"><img src="https://i.ytimg.com/vi/' + esc(x.id) + '/mqdefault.jpg" alt=""></div><div class="meta"><strong>' + esc(x.title || 'Sem título') + '</strong><span>' +
        (off ? '<span class="tag off">Oculto no site</span>' : '<span class="tag">No site</span>') + esc([x.channelName || '', x.published ? fmtDate(Math.round(x.published / 1000)) : ''].filter(Boolean).join(' · ')) + '</span></div><div class="acts">' +
        '<a class="btn btn-ghost" href="https://www.youtube.com/shorts/' + esc(x.id) + '" target="_blank" rel="noopener" style="min-height:38px">Ver</a>' +
        '<button class="btn ' + (off ? 'btn-primary' : 'btn-ghost') + '" data-sh-hide="' + esc(x.id) + '" data-v="' + (off ? '0' : '1') + '" style="min-height:38px">' + (off ? 'Mostrar' : 'Ocultar') + '</button></div></div>';
    }).join('') + '</div>';
  }
  work.addEventListener('click', function (e) {
    if (ST.tab !== 'shorts') return;
    var t = e.target.closest && e.target.closest('[data-shc-add], [data-shc-main], [data-shc-del]'); if (!t) return;
    var chs = shChansAdm();
    if (t.hasAttribute('data-shc-del')) {
      if (!twoTap(t, 'Toque de novo para remover')) return;
      var gone = chs.splice(+t.getAttribute('data-shc-del'), 1)[0];
      return shSaveChans(chs, 'Canal “' + (gone && gone.name || '') + '” removido dos Cortes da TV.');
    }
    if (t.hasAttribute('data-shc-main')) { var k = +t.getAttribute('data-shc-main'); chs.forEach(function (x, i) { x.main = i === k; if (i === k) x.on = true; }); return shSaveChans(chs, '“' + chs[k].name + '” agora é o canal principal.'); }
    var inp = document.getElementById('sh-url'), u = (inp && inp.value || '').trim(), mk = (document.getElementById('sh-main') || {}).checked;
    if (!u) { toast('Cole o link do canal do YouTube.', true); return; }
    t.disabled = true; t.textContent = 'Procurando…';
    window.TVS_SRV.req('yt_channel', { url: u }).then(function (j) {
      if (!j.ok) throw new Error(j.error || 'Não encontrei esse canal.');
      if (chs.some(function (x) { return x.id === j.id; })) throw new Error('Esse canal já está integrado.');
      if (mk || !chs.length) chs.forEach(function (x) { x.main = false; });
      chs.push({ id: j.id, name: j.name, url: j.url, on: true, main: !!(mk || !chs.length) });
      return shSaveChans(chs, 'Canal “' + j.name + '” integrado. Os cortes aparecem em alguns minutos.');
    }).catch(function (er) { toast(er.message || 'Não foi possível adicionar o canal.', true); t.disabled = false; t.textContent = 'Adicionar'; });
  });
  work.addEventListener('change', function (e) {
    if (ST.tab !== 'shorts' || !e.target.hasAttribute || !e.target.hasAttribute('data-shc-on')) return;
    var chs = shChansAdm(), k = +e.target.getAttribute('data-shc-on'); chs[k].on = e.target.checked;
    if (!e.target.checked && chs[k].main) { var nx = chs.filter(function (x) { return x.on; })[0]; if (nx) { chs[k].main = false; nx.main = true; } }
    shSaveChans(chs, chs[k].on ? 'Canal “' + chs[k].name + '” ligado.' : 'Canal “' + chs[k].name + '” desligado: os cortes dele saem do site.');
  });
  work.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-sh-hide], [data-sh-refresh]'); if (!t) return;
    if (t.hasAttribute('data-sh-refresh')) { ST.shorts = null; render(); loadShortsPanel(true); return; }
    api({ action: 'shorts_hide', id: t.getAttribute('data-sh-hide'), hide: t.getAttribute('data-v') }).then(function (j) { toast(j.msg); render(); }).catch(function (er) { toast(er.message, true); });
  });
  work.addEventListener('change', function (e) {
    if (!e.target.hasAttribute || !e.target.hasAttribute('data-sh-on')) return;
    api({ action: 'shorts_onoff', on: e.target.checked ? '1' : '0' }).then(function (j) { toast(j.msg); render(); }).catch(function (er) { toast(er.message, true); });
  });

  work.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-tvx-open], [data-tvx-save], [data-tvx-del], [data-tvx-cancel]'); if (!t) return;
    if (t.hasAttribute('data-tvx-open')) { ST.tvEdit = t.getAttribute('data-tvx-open'); render(); var inp = work.querySelector('.tvx-in'); if (inp) inp.focus(); return; }
    if (t.hasAttribute('data-tvx-cancel')) { ST.tvEdit = null; render(); return; }
    var li = t.closest('[data-tvx-id]'), pid = li.getAttribute('data-tvx-id'), oldH = li.getAttribute('data-tvx-h'), day = li.getAttribute('data-tvx-d'), kind = li.getAttribute('data-tvx-k');
    var prg = (ST.content.programs || []).filter(function (x) { return x.id === pid; })[0] || {};
    var gw = (ST.content.gradeWeek || {})[day] || [];
    var rows = gw.map(function (r) { return { id: r.id, h: r.h, p: r.p, t: r.t, prog: r.prog || '' }; });
    var ix = -1; if (kind === 'grade') rows.forEach(function (r, i) { if (ix < 0 && r.prog === pid && r.h === oldH) ix = i; });
    if (t.hasAttribute('data-tvx-del')) { if (ix > -1) rows.splice(ix, 1); }
    else {
      var nh = (li.querySelector('.tvx-in') || {}).value || ''; if (!/^\d{2}:\d{2}$/.test(nh)) { toast('Escolha um horário.', true); return; }
      if (ix > -1) rows[ix].h = nh; else rows.push({ h: nh, p: prg.title || 'Programa', t: prg.cat || '', prog: pid });
    }
    api({ action: 'grade_save', day: day, rows: JSON.stringify(rows) }).then(function () {
      ST.tvEdit = null; toast(t.hasAttribute('data-tvx-del') ? 'Horário fixo removido. O programa volta para a repetição automática.' : 'Pronto! “' + (prg.title || 'Programa') + '” fixo às ' + (li.querySelector('.tvx-in') || {}).value + ', ' + (+day === 0 || +day === 6 ? 'todo ' : 'toda ') + DIAS_L[+day].toLowerCase() + '.'); render();
    }).catch(function (er) { toast(er.message, true); });
  });

  /* ---------- TV ao vivo: tudo num lugar só (no ar, programação, vídeos) ---------- */
  ST.tvDay = 0; ST.tvRow = null; ST.tvAdd = null;
  IC.chat = '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/>';
  function tvDayInfo(off) {
    var TV = window.TVS_TV, t0 = Math.floor(Date.now() / 1000), ds = TV.dayStart(t0) + off * 86400;
    return { ds: ds, wd: TV.weekday(ds + 3600), t0: t0 };
  }
  /* ---------- STUDIO +: contratos das entrevistas ---------- */
  function spInfo(it) {
    var e = window.TVS_TV.spEnd(it), hoje = ctToday(), l = e ? ctLeft(e) : null, st;
    if (!e) st = 'none'; else if (l < 0) st = 'exp'; else if (it.ctStart > hoje) st = 'fut'; else if (l <= 5) st = 'soon'; else st = 'ok';
    var lab = st === 'none' ? 'Sem prazo' : st === 'exp' ? 'Venceu em ' + ctBR(e) + ' · fora da grade' : st === 'fut' ? 'Começa em ' + ctBR(it.ctStart) : st === 'soon' ? (l === 0 ? 'Vence hoje' : l === 1 ? 'Vence amanhã' : 'Vence em ' + l + ' dias') + ' · ' + ctBR(e) : 'Na grade até ' + ctBR(e);
    return { end: e, left: l, st: st, label: lab };
  }
  function spAlerts(c) {
    return (c.studioplus || []).map(function (it) { return { it: it, i: spInfo(it) }; })
      .filter(function (x) { return (x.i.st === 'soon' || (x.i.st === 'exp' && x.i.left >= -30)) && x.it.spSeen !== x.i.end; })
      .sort(function (a, b) { return a.i.left - b.i.left; });
  }
  function renderSpHub() {
    var c = ST.content, TV = window.TVS_TV, h = '', sp = c.studioplus || [];
    h += '<div class="work-head"><div class="sp-adm-h"><img src="img/studioplus-logo.webp" alt="" width="74" height="60"><div><h1>TV ao vivo</h1><small>Programa STUDIO +</small></div></div></div>' +
      '<p class="work-lead">A TV ao vivo do portal passa só o <b>STUDIO +</b>: as entrevistas com contrato em vigor, com a vinheta entre uma e outra. Sem entrevista contratada, a TV mostra a vinheta e a chamada “Quer ser entrevistado?”.</p>';
    // 1) avisos de vencimento
    var al = spAlerts(c);
    if (al.length) h += '<div class="sp-alerts" data-col="studioplus">' + al.map(function (x) {
      var it = x.it, exp = x.i.st === 'exp';
      return '<div class="sp-al' + (exp ? ' exp' : '') + '"><p class="sp-al-k">' + (exp ? 'Contrato vencido' : 'Contrato perto do fim') + '</p><strong>' + esc(it.nome || 'Entrevista') + '</strong>' +
        '<span>' + esc(it.tema || '') + (it.cliente && it.cliente !== it.nome ? ' · cliente: ' + esc(it.cliente) : '') + '</span>' +
        '<p class="sp-al-d">' + (exp ? 'Venceu em <b>' + ctBR(x.i.end) + '</b> e saiu da grade.' : (x.i.left === 0 ? '<b>Vence hoje</b>' : x.i.left === 1 ? '<b>Vence amanhã</b>' : 'Vence em <b>' + x.i.left + ' dias</b>') + ', no dia ' + ctBR(x.i.end) + '. Depois disso sai da grade sozinha.') + '</p>' +
        '<div class="sp-al-b"><span>Renovar por:</span>' + [1, 2, 3, 6].map(function (m) { return '<button class="btn btn-ghost" data-sp-renew="' + esc(it.id) + '" data-m="' + m + '">+' + m + (m === 1 ? ' mês' : ' meses') + '</button>'; }).join('') + '</div>' +
        '<div class="sp-al-b2"><button class="btn btn-ghost" data-edit="' + esc(it.id) + '">Editar contrato</button><button class="btn btn-ghost" data-sp-seen="' + esc(it.id) + '">' + (exp ? 'Ok, não vou renovar' : 'Já vi, não vou renovar') + '</button></div></div>';
    }).join('') + '</div>';
    // 2) no ar agora
    var st = TV.now(c), p = st.prog, idle = st.seg && st.seg.kind === 'idle';
    h += '<div class="tvh-card tvh-now"><p class="tvh-k">No ar agora</p>' + (!p ? '<p class="muted" style="margin:0">Carregando…</p>' : p.vinheta
      ? '<div class="tvh-nowrow"><div><strong>Vinheta do STUDIO +</strong><span>' + (idle ? 'Nenhuma entrevista neste horário. A TV mostra a vinheta em repetição com a chamada “Quer ser entrevistado? Fale com a gente”' + (isFinite(st.seg.end) && st.seg.end < TV.dayStart(st.seg.start) + 86400 ? ', até ' + TV.hhmm(st.seg.end) : '') + '.' : 'A seguir, a próxima entrevista.') + '</span></div></div>'
      : '<div class="tvh-nowrow"><div><strong>' + esc(p.title || '') + '</strong><span>' + esc(p.cat || '') + ' · desde ' + TV.hhmm(st.seg.start) + ', termina às ' + TV.hhmm(st.seg.end) + '</span></div></div>') + '</div>';
    // 3) grade
    var off = ST.tvDay, di = tvDayInfo(off), labels = ['Hoje', 'Amanhã'];
    h += '<div class="tvh-card"><div class="tvh-headrow"><h3>Grade</h3></div><p class="hint" style="margin:-4px 0 10px">Toque numa entrevista para escolher ou mudar o horário em que ela passa.</p>' +
      '<div class="tvh-days" role="group" aria-label="Dia">' + [0, 1, 2, 3, 4, 5, 6].map(function (o) { var d = tvDayInfo(o); return '<button data-tvh-day="' + o + '" aria-pressed="' + (o === off) + '">' + (labels[o] || DIAS[d.wd]) + '<small>' + (o < 2 ? DIAS[d.wd] : ctBR(TV.spDate(d.ds + 3600)).slice(0, 5)) + '</small></button>'; }).join('') + '</div>';
    var segs = TV.plan(c, di.ds + 3600).filter(function (sg) { return sg.id && sg.id !== TV.VIN.id && (sg.end - sg.start) >= 60 && (off > 0 || sg.end > di.t0); });
    if (!segs.length) h += '<p class="muted">Nenhuma entrevista neste dia. Cadastre uma entrevista com contrato em vigor e ela entra na grade sozinha.</p>';
    var allN = segs.length, LIM = 12; if (!ST.tvAll && allN > LIM) segs = segs.slice(0, LIM);
    h += '<ol class="tvh-list">' + segs.map(function (sg) {
      var pr = TV.byId(c, sg.id); if (!pr) return '';
      var isNow = off === 0 && sg.start <= di.t0 && sg.end > di.t0, hm = TV.hhmm(sg.start), key = sg.id + '|' + sg.start, open = ST.tvRow === key, fx = sg.kind === 'grade';
      var row = '<li class="' + (isNow ? 'now ' : '') + (fx ? 'fx ' : '') + (open ? 'open' : '') + '" data-spt-id="' + esc(sg.id) + '" data-spt-h="' + hm + '" data-spt-k="' + (sg.kind || '') + '"><button class="tvh-row" data-spt-open="' + esc(key) + '" aria-expanded="' + open + '"><b>' + hm + '</b><span class="tvh-t">' + esc(pr.title) + (isNow ? ' <em>no ar</em>' : '') + '<small class="sp-sub">' + esc(pr.cat || '') + '</small></span>' + (fx ? '<span class="tvh-b fixo">Horário fixo</span>' : '<span class="tvh-b auto">Automático</span>') + '<i class="tvh-ch">›</i></button>';
      if (open) row += '<div class="tvh-ed"><label>' + (fx ? 'Mudar para' : 'Passar às') + ' <input type="time" class="tvx-in" value="' + hm + '"></label><div class="tvx-acts">' +
        '<button class="btn btn-primary" data-spt-save>' + (fx ? 'Mudar horário' : 'Fixar neste horário') + '</button>' + (fx ? '<button class="btn btn-ghost" data-spt-del>Tirar este horário</button>' : '') + '<button class="btn btn-ghost" data-spt-cancel>Cancelar</button></div>' +
        '<p class="hint" style="margin:8px 0 0">' + (fx ? 'Este horário vale para todos os dias do contrato.' : 'Ao fixar, a entrevista passa neste horário todos os dias do contrato.') + '</p></div>';
      return row + '</li>';
    }).join('') + '</ol>' + (allN > LIM ? '<button class="btn btn-ghost" data-tvh-all style="width:100%;margin-top:8px;min-height:40px">' + (ST.tvAll ? 'Mostrar menos' : 'Ver o dia todo (' + allN + ' entrevistas)') + '</button>' : '') + '</div>';
    // 4) entrevistas
    h += '<div class="tvh-vids">' + renderList('studioplus').replace('<div class="work-head"><h1>', '<div class="work-head" style="margin-top:8px"><h1 style="font-size:22px">') + '</div>';
    // 5) vinheta
    h += '<div class="tvh-card"><p class="tvh-k">Vinheta do programa</p><video src="img/studioplus-vinheta.mp4" poster="img/studioplus-poster.jpg" controls playsinline preload="none" style="width:100%;border-radius:12px;background:#000;aspect-ratio:16/9"></video><p class="hint" style="margin:8px 0 0">7 segundos. Passa entre uma entrevista e outra e fica em repetição quando não há entrevista no ar.</p></div>';
    // 6) vídeos antigos
    h += '<details class="tvh-card sp-old"><summary><b>Vídeos antigos da TV</b> <small>(' + (c.programs || []).length + ') · não passam mais na TV ao vivo</small></summary>' +
      '<p class="hint">Continuam guardados e aparecem no portfólio da página do Studio.</p>' + renderList('programs').replace('<div class="work-head"><h1>', '<div class="work-head"><h1 style="font-size:18px">') + '</details>';
    return h;
  }
  function renderTvHub() {
    if (window.TVS_TV.spMode(ST.content)) return renderSpHub();
    var c = ST.content, TV = window.TVS_TV, progs = c.programs || [], h = '';
    h += '<div class="work-head"><h1>TV ao vivo</h1></div><p class="work-lead">Tudo da sua TV num lugar só: o que está no ar, a programação de cada dia e os seus vídeos.</p>';
    // 1) No ar agora
    var st = TV.now(c), p = st.prog;
    h += '<div class="tvh-card tvh-now"><p class="tvh-k">No ar agora</p>' + (p
      ? '<div class="tvh-nowrow"><div><strong>' + esc(p.title || '') + '</strong><span>' + (p.live && p.liveOn ? '<b class="tag tv-live">AO VIVO</b> desde ' + TV.hhmm(p.liveAt) : 'Desde ' + TV.hhmm(st.seg.start) + ' · termina às ' + TV.hhmm(st.seg.end)) + '</span></div>' +
        (p.live && p.liveOn ? '<button class="btn btn-primary" data-tv-end="' + esc(p.id) + '">Encerrar ao vivo</button>' : '') + '</div>'
      : '<p class="muted" style="margin:0">Nada no ar. Adicione um vídeo em “Meus vídeos” (com a duração) para a TV começar.</p>') +
      '<p class="hint" style="margin:10px 0 0">Para pôr outro vídeo no ar agora, toque em “Colocar no ar” no vídeo, lá embaixo.</p></div>';
    // 2) Programação
    var off = ST.tvDay, di = tvDayInfo(off), labels = ['Hoje', 'Amanhã'];
    h += '<div class="tvh-card"><div class="tvh-headrow"><h3>Programação</h3><button class="btn btn-ghost" data-tvh-addopen style="min-height:38px">+ Agendar programa</button></div>' +
      '<div class="tvh-days" role="group" aria-label="Dia">' + [0, 1, 2, 3, 4, 5, 6].map(function (o) { var d = tvDayInfo(o); return '<button data-tvh-day="' + o + '" aria-pressed="' + (o === off) + '">' + (labels[o] || DIAS[d.wd]) + '<small>' + (o < 2 ? DIAS[d.wd] : new Date((d.ds + 3600 - 3 * 3600) * 1000).getUTCDate() + '/' + (new Date((d.ds + 3600 - 3 * 3600) * 1000).getUTCMonth() + 1)) + '</small></button>'; }).join('') + '</div>';
    var dayName = DIAS_L[di.wd].toLowerCase(), toda = (di.wd === 0 || di.wd === 6 ? 'todo ' : 'toda ') + dayName;
    if (ST.tvAdd) {
      h += '<div class="tvh-add"><p><b>Agendar programa</b> · ' + toda + '</p><div class="tvh-addrow"><input type="time" class="tvx-in" id="tvh-add-h" value="' + esc(ST.tvAdd.h || '') + '" aria-label="Horário">' +
        '<select class="lv-in" id="tvh-add-v" aria-label="Vídeo"><option value="">Escolha o vídeo…</option>' + progs.filter(function (x) { return !x.live; }).map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === ST.tvAdd.id ? ' selected' : '') + '>' + esc(x.title || '') + (x.dur > 0 ? '' : ' (sem duração)') + '</option>'; }).join('') + '</select></div>' +
        '<div class="tvx-acts"><button class="btn btn-primary" data-tvh-addsave>Agendar</button><button class="btn btn-ghost" data-tvh-addcancel>Cancelar</button></div></div>';
    }
    var segs = TV.plan(c, di.ds + 3600).filter(function (sg) { return sg.id && (sg.end - sg.start) >= 60 && (off > 0 || sg.end > di.t0); });
    if (!segs.length) h += '<p class="muted">Nada programado. Adicione vídeos com duração em “Meus vídeos” ou toque em “+ Agendar programa”.</p>';
    var allN = segs.length, LIM = 10;
    if (!ST.tvAll && allN > LIM) segs = segs.slice(0, LIM);
    h += '<ol class="tvh-list">' + segs.map(function (sg) {
      var pr = TV.byId(c, sg.id); if (!pr) return '';
      var hm = TV.hhmm(sg.start), key = sg.id + '|' + sg.start, isNow = off === 0 && sg.start <= di.t0 && sg.end > di.t0;
      var bd = sg.kind === 'grade' ? '<span class="tvh-b fixo">Horário fixo</span>' : sg.kind === 'live' ? '<span class="tvh-b live">Ao vivo</span>' : sg.kind === 'novo' ? '<span class="tvh-b novo">Entrou agora</span>' : '<span class="tvh-b auto">Automático</span>';
      var open = ST.tvRow === key;
      var row = '<li class="' + (isNow ? 'now ' : '') + (sg.kind === 'grade' ? 'fx ' : '') + (open ? 'open' : '') + '" data-tvh-id="' + esc(sg.id) + '" data-tvh-h="' + hm + '" data-tvh-k="' + (sg.kind || '') + '">' +
        '<button class="tvh-row" data-tvh-open="' + esc(key) + '" aria-expanded="' + open + '"><b>' + hm + '</b><span class="tvh-t">' + esc(pr.title || '') + (isNow ? ' <em>no ar</em>' : '') + '</span>' + bd + '<i class="tvh-ch">›</i></button>';
      if (open && sg.kind !== 'live' && sg.kind !== 'novo') {
        row += '<div class="tvh-ed"><label>Novo horário <input type="time" class="tvx-in" value="' + hm + '"></label><div class="tvx-acts">' +
          '<button class="btn btn-primary" data-tvh-fix>Fixar neste horário</button>' +
          (sg.kind === 'grade' ? '<button class="btn btn-ghost" data-tvh-unfix>Tirar horário fixo</button>' : '<button class="btn btn-ghost" data-tvh-skip>Não passar ' + (di.wd === 0 || di.wd === 6 ? 'aos ' : 'às ') + DIAS_L[di.wd].toLowerCase() + (di.wd === 0 || di.wd === 6 ? 's' : 's') + '</button>') +
          '</div><p class="hint" style="margin:8px 0 0">' + (sg.kind === 'grade' ? 'Este programa está fixo neste horário ' + toda + '. “Tirar horário fixo” devolve ele para a repetição automática.' : 'Ao fixar, este programa passa neste horário ' + toda + '.') + '</p></div>';
      } else if (open) row += '<div class="tvh-ed"><p class="hint" style="margin:0">Este programa entrou na frente agora. Para tirar, ponha outro vídeo no ar ou encerre o ao vivo.</p></div>';
      return row + '</li>';
    }).join('') + '</ol>' + (allN > LIM ? '<button class="btn btn-ghost" data-tvh-all style="width:100%;margin-top:8px;min-height:40px">' + (ST.tvAll ? 'Mostrar menos' : 'Ver o dia todo (' + allN + ' programas)') + '</button>' : '');
    var skipped = (((c.tv || {}).skip || {})[di.wd] || []).map(function (id) { return TV.byId(c, id); }).filter(Boolean);
    if (skipped.length) h += '<div class="tvh-skip"><p>Fora da programação ' + (di.wd === 0 || di.wd === 6 ? 'dos ' : 'das ') + DIAS_L[di.wd].toLowerCase() + 's:</p>' + skipped.map(function (x) { return '<span>' + esc(x.title || '') + ' <button data-tvh-unskip="' + esc(x.id) + '">Voltar</button></span>'; }).join('') + '</div>';
    h += '</div>';
    // 3) Meus vídeos
    h += '<div class="tvh-vids">' + renderList('programs').replace('<div class="work-head"><h1>', '<div class="work-head" style="margin-top:8px"><h1 style="font-size:22px">') + '</div>';
    return h;
  }
  function tvhSaveDay(wd, rows, msg) {
    return api({ action: 'grade_save', day: String(wd), rows: JSON.stringify(rows) }).then(function () { ST.tvRow = null; ST.tvAdd = null; toast(msg); render(); }).catch(function (er) { toast(er.message, true); });
  }
  function tvhRows(wd) { return (((ST.content.gradeWeek || {})[wd]) || []).map(function (r) { return { id: r.id, h: r.h, p: r.p, t: r.t, prog: r.prog || '' }; }); }
  work.addEventListener('click', function (e) {
    if (ST.tab !== 'aovivo') return;
    var t = e.target.closest && e.target.closest('[data-tvh-day],[data-tvh-open],[data-tvh-fix],[data-tvh-unfix],[data-tvh-skip],[data-tvh-unskip],[data-tvh-addopen],[data-tvh-addsave],[data-tvh-addcancel],[data-tvh-sched],[data-tvh-all]');
    if (!t) return;
    var di = tvDayInfo(ST.tvDay), wd = di.wd, toda = (wd === 0 || wd === 6 ? 'todo ' : 'toda ') + DIAS_L[wd].toLowerCase();
    if (t.hasAttribute('data-tvh-all')) { ST.tvAll = !ST.tvAll; render(); return; }
    if (t.hasAttribute('data-tvh-day')) { ST.tvDay = +t.getAttribute('data-tvh-day'); ST.tvRow = null; render(); return; }
    if (t.hasAttribute('data-tvh-open')) { var k = t.getAttribute('data-tvh-open'); ST.tvRow = ST.tvRow === k ? null : k; render(); return; }
    if (t.hasAttribute('data-tvh-addopen')) { ST.tvAdd = { id: '', h: '' }; render(); return; }
    if (t.hasAttribute('data-tvh-sched')) { ST.tvAdd = { id: t.getAttribute('data-tvh-sched'), h: '' }; render(); var a0 = work.querySelector('.tvh-add'); if (a0) a0.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (t.hasAttribute('data-tvh-addcancel')) { ST.tvAdd = null; render(); return; }
    if (t.hasAttribute('data-tvh-addsave')) {
      var nh = (work.querySelector('#tvh-add-h') || {}).value || '', vid = (work.querySelector('#tvh-add-v') || {}).value || '';
      if (!/^\d{2}:\d{2}$/.test(nh)) { toast('Escolha o horário.', true); return; }
      var pv = (ST.content.programs || []).filter(function (x) { return x.id === vid; })[0]; if (!pv) { toast('Escolha o vídeo.', true); return; }
      if (!(pv.dur > 0)) { toast('Este vídeo está sem duração. Edite o vídeo e informe a duração antes de agendar.', true); return; }
      var rs = tvhRows(wd); rs.push({ h: nh, p: pv.title || 'Programa', t: pv.cat || '', prog: pv.id });
      return tvhSaveDay(wd, rs, '“' + (pv.title || 'Programa') + '” agendado às ' + nh + ', ' + toda + '.');
    }
    if (t.hasAttribute('data-tvh-unskip')) { return api({ action: 'tv_skip', day: String(wd), id: t.getAttribute('data-tvh-unskip'), on: '0' }).then(function (j) { toast(j.msg); render(); }).catch(function (er) { toast(er.message, true); }); }
    var li = t.closest('[data-tvh-id]'); if (!li) return;
    var pid = li.getAttribute('data-tvh-id'), oldH = li.getAttribute('data-tvh-h'), kind = li.getAttribute('data-tvh-k');
    var prg = (ST.content.programs || []).filter(function (x) { return x.id === pid; })[0] || {};
    if (t.hasAttribute('data-tvh-skip')) { return api({ action: 'tv_skip', day: String(wd), id: pid, on: '1' }).then(function (j) { ST.tvRow = null; toast(j.msg); render(); }).catch(function (er) { toast(er.message, true); }); }
    var rows = tvhRows(wd), ix = -1;
    if (kind === 'grade') rows.forEach(function (r, i) { if (ix < 0 && r.prog === pid && r.h === oldH) ix = i; });
    if (t.hasAttribute('data-tvh-unfix')) { if (ix > -1) rows.splice(ix, 1); return tvhSaveDay(wd, rows, 'Horário fixo tirado. “' + (prg.title || 'Programa') + '” volta para a repetição automática.'); }
    if (t.hasAttribute('data-tvh-fix')) {
      var h2 = (li.querySelector('.tvx-in') || {}).value || ''; if (!/^\d{2}:\d{2}$/.test(h2)) { toast('Escolha um horário.', true); return; }
      if (ix > -1) rows[ix].h = h2; else rows.push({ h: h2, p: prg.title || 'Programa', t: prg.cat || '', prog: pid });
      return tvhSaveDay(wd, rows, '“' + (prg.title || 'Programa') + '” fixo às ' + h2 + ', ' + toda + '.');
    }
  });
  function colAt(el) { var w = el.closest('[data-col]'); return w ? w.getAttribute('data-col') : ST.tab; }

  /* ---------- Formulário de item ---------- */
  var FORM = { col: '', item: null };
  function values(form) {
    var v = {};
    $$('input, select, textarea', form).forEach(function (el) {
      if (!el.name || el.type === 'file') return;
      if ((el.type === 'radio' || el.type === 'checkbox') && !el.checked) return;
      v[el.name] = el.value;
    });
    return v;
  }
  function acceptAttr(a) { return a === 'video' ? 'video/mp4,video/quicktime,video/webm,video/x-m4v,video/3gpp' : a === 'image' ? 'image/jpeg,image/png,image/webp,image/gif' : 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm,video/x-m4v,video/3gpp'; }
  function mediaPreview(name) {
    var f = ST.files[name], it = FORM.item;
    if (f) {
      var url = URL.createObjectURL(f);
      return f.type.indexOf('image') === 0 ? '<img src="' + url + '" alt="">' : '<video src="' + url + '" controls playsinline muted></video>';
    }
    if (it && it[name]) {
      var kind = name === 'cover' ? 'image' : name === 'vfile' ? 'video' : it.fileKind;
      return kind === 'image' ? '<img src="' + esc(it[name]) + '" alt="">' : '<video src="' + esc(it[name]) + '" controls playsinline muted preload="metadata"></video>';
    }
    return '';
  }
  function mediaBlock(fd) {
    var isCover = fd.type === 'cover', acc = isCover ? 'image' : fd.accept;
    var pv = mediaPreview(fd.name);
    var f = ST.files[fd.name];
    var btns = '<label class="btn btn-ghost">Escolher do aparelho<input type="file" hidden accept="' + acceptAttr(acc) + '" data-file="' + fd.name + '"></label>';
    if (!isCover) {
      if (acc !== 'image') btns += MOBILE ? '<label class="btn btn-primary">Gravar agora<input type="file" hidden accept="video/*" capture="environment" data-file="' + fd.name + '"></label>' : '<button type="button" class="btn btn-primary" data-rec="video" data-for="' + fd.name + '">Gravar agora</button>';
      if (acc !== 'video') btns += MOBILE ? '<label class="btn btn-ghost">Tirar foto<input type="file" hidden accept="image/*" capture="environment" data-file="' + fd.name + '"></label>' : '<button type="button" class="btn btn-ghost" data-rec="photo" data-for="' + fd.name + '">Tirar foto</button>';
    }
    if (isCover) {
      var hasGen = FORM.coverGen || (FORM.item && FORM.item.coverGen && FORM.item.cover);
      btns = '<button type="button" class="btn btn-primary" data-covergen>' + (hasGen ? 'Editar capa da marca' : 'Criar capa com a marca') + '</button>' + btns;
      if (pv) btns += '<button type="button" class="btn btn-ghost" data-rmcover>Remover capa</button>';
    }
    return '<div class="field" data-field="' + fd.name + '"><label>' + fd.label + '</label><div class="drop">' + (pv ? '<div class="preview">' + pv + '</div>' : '') +
      '<div class="btns">' + btns + '</div><small>' + (f ? (isCover && FORM.coverGen ? 'Capa da marca pronta' : esc(f.name || 'Gravação') + ' · ' + fmtSize(f.size)) : (isCover ? 'Crie uma capa nas cores da Televisão Studio ou envie uma imagem (JPG, PNG ou WEBP).' : (acc === 'image' ? 'JPG, PNG, WEBP ou GIF' : acc === 'video' ? 'MP4, MOV ou WEBM' : 'Fotos (JPG, PNG, WEBP) ou vídeos (MP4, MOV, WEBM)') + ' · até ' + (ST.limits.uploadText || '') + ' por arquivo.')) + '</small></div>' +
      (fd.hint ? '<p class="hint">' + fd.hint + '</p>' : '') + '</div>';
  }
  function srcOf() { return FORM.values.source || ((COLS[FORM.col].fixed || {}).source) || ''; }
  function coverMode() {
    if (FORM.coverMode) return FORM.coverMode;
    var it = FORM.item;
    if (it && it.cover) return it.coverGen ? 'brand' : 'phone';
    return 'yt';
  }
  function hasPhoneCover() { return (ST.files.cover && !FORM.coverGen) || (FORM.item && FORM.item.cover && !FORM.item.coverGen && !FORM.removeCover); }
  function hasBrandCover() { return (ST.files.cover && FORM.coverGen) || (FORM.item && FORM.item.cover && FORM.item.coverGen && !FORM.removeCover); }
  function coverChooser(fd) {
    var mode = coverMode(), id = ytId(FORM.values.url), it = FORM.item;
    var yt = id ? 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' : '';
    var curSrc = ST.files.cover ? URL.createObjectURL(ST.files.cover) : (it && it.cover && !FORM.removeCover ? it.cover : '');
    var phoneSrc = hasPhoneCover() ? curSrc : '', brandSrc = hasBrandCover() ? curSrc : '';
    if (FORM.coverMode && mode === 'phone' && ST.files.cover && FORM.coverGen) phoneSrc = '';
    var opt = function (key, title, img, empty) {
      return '<button type="button" class="cmode' + (mode === key ? ' on' : '') + '" data-cmode="' + key + '" aria-pressed="' + (mode === key) + '">' +
        '<span class="cm-img">' + (img ? '<img src="' + esc(img) + '" alt=""' + (key === 'yt' ? ' data-ytthumb' : '') + '>' : '<span class="cm-empty">' + empty + '</span>') + '</span>' +
        '<span class="cm-t">' + title + '</span></button>';
    };
    var detail;
    if (mode === 'yt') detail = id ? '<p class="hint">A capa será a miniatura original do vídeo no YouTube.</p>' : '<p class="hint">Cole o link do YouTube acima para ver a miniatura original.</p>';
    else if (mode === 'phone') detail = '<div class="btns"><label class="btn btn-ghost">' + (phoneSrc ? 'Trocar foto' : 'Escolher foto do aparelho') + '<input type="file" hidden accept="' + acceptAttr('image') + '" data-file="cover"></label></div><p class="hint">JPG, PNG ou WEBP. Prefira imagens horizontais (16:9).</p>';
    else detail = '<div class="btns"><button type="button" class="btn btn-primary" data-covergen>' + (brandSrc ? 'Editar capa da marca' : 'Criar capa com a marca') + '</button></div><p class="hint">Capa nas cores da Televisão Studio com o nome do programa.</p>';
    return '<div class="field" data-field="cover"><label>' + (FORM.col === 'programs' ? 'Capa do programa' : 'Capa') + '</label><div class="cmodes" role="group" aria-label="Escolha da capa">' +
      opt('yt', 'Original do YouTube', yt, id ? '' : 'Cole o link') +
      opt('phone', 'Foto do aparelho', phoneSrc, '+') +
      opt('brand', 'Capa da marca', brandSrc, '+') +
      '</div>' + detail + '</div>';
  }
  function fieldHTML(fd, v) {
    var val = v[fd.name] != null ? v[fd.name] : (fd.def || '');
    if (fd.type === 'cover' && srcOf() === 'youtube') return coverChooser(fd);
    if (fd.type === 'heading') return '<p class="f-head">' + fd.label + '</p>';
    if (fd.type === 'date') return '<div class="field" data-field="' + fd.name + '"><label for="f-' + fd.name + '">' + fd.label + '</label><input id="f-' + fd.name + '" name="' + fd.name + '" type="date" value="' + esc(val || (fd.defFn ? fd.defFn() : '')) + '" required></div>';
    if (fd.type === 'months') {
      var mv = parseInt(val, 10) || 1, end = ctEnd(v.ctStart || ctToday(), mv);
      return '<div class="field" data-field="' + fd.name + '"><label for="f-' + fd.name + '">' + fd.label + '</label><div class="ct-m">' + [1, 2, 3, 6, 12].map(function (n) { return '<button type="button" data-ctm="' + n + '" aria-pressed="' + (mv === n) + '">' + n + (n === 1 ? ' mês' : ' meses') + '</button>'; }).join('') +
        '<span class="ct-n"><input id="f-' + fd.name + '" name="' + fd.name + '" type="number" min="1" step="1" inputmode="numeric" value="' + mv + '" aria-label="Número de meses"> meses</span></div>' +
        '<p class="hint ct-hint">' + ctHint(v.ctStart || ctToday(), mv) + '</p></div>';
    }
    if (fd.type === 'media' || fd.type === 'cover') return mediaBlock(fd);
    if (fd.type === 'seg') return '<div class="field" data-field="' + fd.name + '"><label>' + fd.label + '</label><div class="seg" role="radiogroup">' + fd.opts.map(function (o) {
      return '<label><input type="radio" name="' + fd.name + '" value="' + o[0] + '"' + (String(val) === o[0] ? ' checked' : '') + '><span>' + o[1] + '</span></label>'; }).join('') + '</div></div>';
    if (fd.type === 'select' && fd.name === 'advId') return advField(fd, val);
    if (fd.type === 'select') return '<div class="field" data-field="' + fd.name + '"><label for="f-' + fd.name + '">' + fd.label + '</label><select id="f-' + fd.name + '" name="' + fd.name + '">' + (fd.optsFn ? fd.optsFn() : fd.opts).map(function (o) { return '<option value="' + o[0] + '"' + (val === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>';
    if (fd.type === 'chktext') { var on = v[fd.chk] === '1'; return '<div class="field ck-field" data-field="' + fd.name + '"><label for="f-' + fd.name + '">' + fd.label + '</label><div class="ck-row"><label class="ck-box" title="Mostrar no story"><input type="checkbox" name="' + fd.chk + '" value="1"' + (on ? ' checked' : '') + ' aria-label="Mostrar ' + esc(fd.label) + ' no story"><span></span></label><input id="f-' + fd.name + '" name="' + fd.name + '" value="' + esc(val) + '" type="' + (fd.inputType === 'url' ? 'url' : 'text') + '"' + (fd.inputType === 'tel' ? ' inputmode="tel"' : ' inputmode="url"') + ' placeholder="' + esc(fd.ph || '') + '" maxlength="500"></div>' + (fd.hint ? '<p class="hint">' + fd.hint + '</p>' : '') + '</div>'; }
    if (fd.type === 'check') return '<div class="field" data-field="' + fd.name + '"><label class="check"><input type="checkbox" name="' + fd.name + '" value="1"' + (val === '1' || val === 'true' ? ' checked' : '') + '> ' + fd.label + '</label></div>';
    var hint = fd.hintFn ? fd.hintFn(v) : fd.hint;
    if (fd.type === 'textarea') return '<div class="field" data-field="' + fd.name + '"><label for="f-' + fd.name + '">' + fd.label + '</label><textarea id="f-' + fd.name + '" name="' + fd.name + '" maxlength="' + (fd.max || 500) + '">' + esc(val) + '</textarea></div>';
    return '<div class="field" data-field="' + fd.name + '"><label for="f-' + fd.name + '">' + fd.label + '</label><input id="f-' + fd.name + '" name="' + fd.name + '" value="' + esc(val) + '"' + (fd.type === 'url' ? ' type="url" inputmode="url" placeholder="' + esc(fd.ph || 'https://') + '"' : (fd.ph ? ' placeholder="' + esc(fd.ph) + '"' : '')) + ' maxlength="' + (fd.max || 500) + '"' + (fd.required ? ' required' : '') + '>' + (hint ? '<p class="hint">' + esc(hint) + '</p>' : '') + '</div>';
  }
  function openForm(col, item) {
    var cfg = COLS[col];
    FORM = { col: col, item: item, removeCover: false, coverGen: null, advNew: false, advManage: false };
    ST.files = {};
    ST.fileKind = item ? item.fileKind : '';
    var v = {};
    cfg.fields.forEach(function (fd) { v[fd.name] = item && item[fd.name] != null ? String(item[fd.name]) : (fd.defFn ? fd.defFn() : (fd.def || '')); });
    cfg.fields.forEach(function (fd) { if (!fd.chk) return; var iv = item ? item[fd.chk] : null; if (iv == null && item && fd.name === 'link') iv = item.link ? '1' : ''; if (iv == null && item && fd.name === 'wa') iv = ''; /* story antigo, salvo antes das caixinhas: mostra como está no ar */ v[fd.chk] = iv != null ? (iv === true || iv === '1' || iv === 'true' ? '1' : '') : (fd.chkDef || ''); });
    if (item && col === 'stories') v.duration = String(item.duration != null ? item.duration : 24);
    if (col === 'programs') { v.dur = item && item.dur ? window.TVS_TV.durTxt(item.dur) : ''; v.live = item && item.live ? '1' : ''; if (item && !item.source) v.source = 'youtube'; }
    if (col === 'studioplus') { v.dur = item && item.dur ? window.TVS_TV.durTxt(item.dur) : ''; v.horas = item && Array.isArray(item.horas) ? item.horas.join(', ') : ''; v.repetir = item && item.repetir === '0' ? '' : '1'; }
    FORM.values = v;
    drawForm();
    if ((col === 'programs' || col === 'studioplus') && item && !item.dur && !item.live && item.source !== 'upload' && item.url) durFromYT(item.url);
    sheet.hidden = false; document.body.style.overflow = 'hidden';
    var first = sheet.querySelector('input:not([type=hidden]):not([type=radio]):not([type=file]), textarea'); if (first && !MOBILE) first.focus();
  }
  function drawForm() {
    var cfg = COLS[FORM.col], v = FORM.values, item = FORM.item;
    sheet.innerHTML = '<div class="sheet-box"><div class="sheet-head"><h2>' + (item ? 'Editar ' : 'Adicionar ') + cfg.one + '</h2><button class="icon-btn" data-sheetclose aria-label="Fechar">' + ico('close') + '</button></div>' +
      '<form class="form" id="itemForm" novalidate>' + cfg.fields.map(function (fd) {
        if (fd.editOnly && !item) return '';
        if (fd.showIf && !fd.showIf(v)) return '';
        return fieldHTML(fd, v);
      }).join('') +
      '<div class="progress" hidden><i></i></div><div class="form-msg err" id="formErr" hidden role="alert"></div>' +
      '<button class="btn btn-primary btn-block" type="submit">' + (item ? 'Salvar alterações' : FORM.col === 'advertisers' ? 'Salvar anunciante' : 'Publicar') + '</button></form></div>';
  }
  function syncValues() { var f = $('#itemForm'); if (f) { var nv = values(f); Object.keys(nv).forEach(function (k) { FORM.values[k] = nv[k]; }); COLS[FORM.col].fields.forEach(function (fd) { if (fd.chk && !(fd.chk in nv)) FORM.values[fd.chk] = ''; if (fd.type === 'check' && !(fd.name in nv)) FORM.values[fd.name] = ''; }); } }

  sheet.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ctm]'); if (!b) return;
    e.preventDefault(); syncValues(); FORM.values.ctMonths = b.getAttribute('data-ctm'); drawForm();
  });
  sheet.addEventListener('input', function (e) {
    if (e.target.name === 'ctMonths' || e.target.name === 'ctStart') {
      var f = $('#itemForm'); if (!f) return; var st = (f.ctStart || {}).value, mo = parseInt((f.ctMonths || {}).value, 10);
      sheet.querySelectorAll('[data-ctm]').forEach(function (x) { x.setAttribute('aria-pressed', String(+x.getAttribute('data-ctm') === mo)); });
      var h = sheet.querySelector('.ct-hint'); if (h) h.innerHTML = ctHint(st, mo);
    }
  });
  sheet.addEventListener('change', function (e) {
    var t = e.target; if (!FORM || !sheet.querySelector('#itemForm')) return; // folhas sem formulário (ex.: remover cliente) têm caixas próprias
    if (t.matches('[data-file]')) {
      var f = t.files && t.files[0]; if (!f) return;
      if (ST.limits.upload && f.size > ST.limits.upload) { toast('Arquivo de ' + fmtSize(f.size) + '. O limite do servidor é ' + ST.limits.uploadText + '. Comprima o vídeo ou aumente o limite na hospedagem.', true); t.value = ''; return; }
      if (t.getAttribute('data-file') === 'cover') { FORM.coverGen = null; FORM.coverMode = 'phone'; FORM.removeCover = false; }
      setFile(t.getAttribute('data-file'), f);
      return;
    }
    if (t.type === 'radio' || t.tagName === 'SELECT' || t.type === 'checkbox') { syncValues(); if (t.name === 'network') autoLabel(t.value); drawForm(); }
  });
  sheet.addEventListener('input', function (e) {
    if (e.target.name === 'url' && srcOf() === 'youtube' && sheet.querySelector('.cmodes')) {
      var nid = ytId(e.target.value), box = sheet.querySelector('[data-cmode="yt"] .cm-img');
      FORM.values.url = e.target.value;
      if (box) box.innerHTML = nid ? '<img src="https://i.ytimg.com/vi/' + nid + '/hqdefault.jpg" alt="" data-ytthumb>' : '<span class="cm-empty">Cole o link</span>';
      var h = sheet.querySelector('[data-field="cover"] > .hint');
      if (h && coverMode() === 'yt') h.textContent = nid ? 'A capa será a miniatura original do vídeo no YouTube.' : 'Cole o link do YouTube acima para ver a miniatura original.';
    }
    if (e.target.name === 'link' && FORM.col === 'stories') { var had = !!FORM.values.link; syncValues(); if (had !== !!FORM.values.link) { var pos = e.target.selectionStart; drawForm(); var el = $('#f-link'); el.focus(); el.setSelectionRange(pos, pos); } }
  });
  // duração automática dos programas
  function durHint(t) { var el = $('#f-dur'); var h = el && el.parentNode.querySelector('.hint'); if (h) h.textContent = t; }
  function setDur(sec) {
    if (!(sec > 0) || !FORM || (FORM.col !== 'programs' && FORM.col !== 'studioplus') || FORM.durManual) return;
    var txt = window.TVS_TV.durTxt(sec); FORM.values.dur = txt;
    var el = $('#f-dur'); if (el) { el.value = txt; var h = el.parentNode.querySelector('.hint'); if (h) h.textContent = 'Duração encontrada automaticamente. Pode ajustar se precisar.'; }
  }
  function durFromFile(f) {
    if (!FORM || (FORM.col !== 'programs' && FORM.col !== 'studioplus') || !f || /^image\//.test(f.type || '')) return;
    FORM.durManual = false; durHint('Lendo a duração do vídeo…');
    try {
      var u = URL.createObjectURL(f), vd = document.createElement('video'), fin = false;
      var end = function (sec) { if (fin) return; fin = true; try { URL.revokeObjectURL(u); vd.removeAttribute('src'); vd.load(); } catch (e) {} if (sec > 0) setDur(Math.round(sec)); else durHint('Não deu para ler a duração deste arquivo. Escreva no formato horas:minutos:segundos.'); };
      vd.preload = 'metadata'; vd.muted = true; vd.playsInline = true; vd.setAttribute('playsinline', '');
      vd.onloadedmetadata = function () {
        if (isFinite(vd.duration) && vd.duration > 0) return end(vd.duration);
        // gravações (webm) às vezes chegam sem duração: força o navegador a medir
        vd.ontimeupdate = function () { if (isFinite(vd.duration) && vd.duration > 0) { vd.ontimeupdate = null; end(vd.duration); } };
        try { vd.currentTime = 1e7; } catch (e) {}
      };
      vd.ondurationchange = function () { if (isFinite(vd.duration) && vd.duration > 0 && vd.readyState >= 1) end(vd.duration); };
      vd.onerror = function () { end(0); };
      setTimeout(function () { end(isFinite(vd.duration) ? vd.duration : 0); }, 20000);
      vd.src = u; vd.load();
    } catch (e) { durHint('Escreva a duração no formato horas:minutos:segundos.'); }
  }
  var ytApiP = null, ytDurT = 0;
  function ytApi() {
    if (ytApiP) return ytApiP;
    ytApiP = new Promise(function (res, rej) {
      if (window.YT && window.YT.Player) return res(window.YT);
      var prev = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = function () { if (prev) try { prev(); } catch (e) {} res(window.YT); };
      var sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api'; sc.onerror = function () { ytApiP = null; rej(); }; document.head.appendChild(sc);
    });
    return ytApiP;
  }
  function durFromYT(u) {
    var vid = ytId(u); if (!vid) return;
    clearTimeout(ytDurT);
    if (FORM) FORM.durManual = false;
    ytDurT = setTimeout(function () {
      durHint('Buscando a duração do vídeo no YouTube…');
      if (window.TVS_SRV && window.TVS_SRV.on()) window.TVS_SRV.req('yt_dur', { id: vid }).then(function (j) { if (j && j.ok && j.dur > 0) setDur(j.dur); }).catch(function () {});
      ytApi().then(function (YT) {
        var box = document.createElement('div'), host = document.createElement('div');
        box.style.cssText = 'position:fixed;left:-9999px;top:0;width:320px;height:180px;opacity:0;pointer-events:none';
        box.appendChild(host); document.body.appendChild(box);
        var done = function () { try { pl.destroy(); } catch (e) {} box.remove(); };
        var pl = new YT.Player(host, { videoId: vid, width: 320, height: 180, playerVars: { mute: 1, playsinline: 1 }, events: {
          onReady: function () { var d = 0; try { d = pl.getDuration(); } catch (e) {} if (d > 0) { setDur(Math.round(d)); done(); } else { try { pl.mute(); pl.playVideo(); } catch (e) {} setTimeout(function () { try { d = pl.getDuration(); } catch (e) {} if (d > 0) setDur(Math.round(d)); done(); }, 2500); } },
          onError: done } });
        setTimeout(done, 15000);
      }).catch(function () {});
    }, 600);
  }
  sheet.addEventListener('input', function (e) { if (FORM && e.target.name === 'dur') { FORM.durManual = !!e.target.value; FORM.values.dur = e.target.value; } });
  sheet.addEventListener('input', function (e) { if (FORM && (FORM.col === 'programs' || FORM.col === 'studioplus') && e.target.name === 'url') { FORM.values.url = e.target.value; durFromYT(e.target.value); } });
  sheet.addEventListener('error', function (e) {
    var im = e.target;
    if (im && im.hasAttribute && im.hasAttribute('data-ytthumb')) im.parentNode.innerHTML = '<span class="cm-empty">' + YT_FAIL + '</span>';
  }, true);
  var YT_FAIL = 'Aparece no site publicado';
  function autoLabel(net) {
    var lbl = FORM.values.label, names = NETS.map(function (n) { return n[1]; });
    if (!lbl || names.indexOf(lbl) > -1 || lbl === 'X') FORM.values.label = net === 'outro' ? '' : label(NETS, net).replace(' (Twitter)', '');
  }
  function setFile(name, f) {
    syncValues();
    ST.files[name] = f;
    if (name === 'file' && FORM && (FORM.col === 'programs' || FORM.col === 'studioplus')) setTimeout(function () { durFromFile(f); }, 0);
    if (name === 'file') {
      ST.fileKind = f.type.indexOf('image') === 0 ? 'image' : 'video';
      // detecta se é horizontal ou vertical
      var url = URL.createObjectURL(f);
      var apply = function (w, h) {
        if (!w || !h) return;
        var r = w / h, o = r > 1.15 ? 'h' : r < 0.87 ? 'v' : 'sq';
        var hasSq = COLS[FORM.col].fields.some(function (fd) { return fd.name === 'orientation' && fd.opts.some(function (x) { return x[0] === 'sq'; }); });
        if (o === 'sq' && !hasSq) o = r >= 1 ? 'h' : 'v';
        FORM.values.orientation = o; drawForm();
      };
      if (ST.fileKind === 'image') { var im = new Image(); im.onload = function () { apply(im.naturalWidth, im.naturalHeight); }; im.src = url; }
      else { var vd = document.createElement('video'); vd.preload = 'metadata'; vd.muted = true; vd.onloadedmetadata = function () { apply(vd.videoWidth, vd.videoHeight); }; vd.src = url; }
    }
    if (name === 'cover') FORM.removeCover = false;
    drawForm();
  }
  sheet.addEventListener('click', function (e) {
    var pk = e.target.closest('[data-pick]');
    if (pk) { var hp = hlState(); hp.mode = 'manual'; hp.items[PICK_SLOT] = pk.getAttribute('data-pick'); closeSheet(); hlSave(hp); return; }
    if (e.target.closest('[data-hlnew]')) {
      var slot = PICK_SLOT;
      openForm('videos', null);
      FORM.after = function (j) {
        var h2 = hlState(); h2.mode = 'manual'; h2.items[slot] = 'videos:' + j.item;
        hlSave(h2, 'Vídeo publicado e colocado no destaque ' + (slot + 1) + '.');
      };
      return;
    }
    if (e.target.closest('[data-art-ok], [data-art-redo]')) { artAction(e); return; }
    if (e.target.closest('[data-sheetclose]') || e.target === sheet) return closeSheet();
    var r = e.target.closest('[data-rec]'); if (r) { syncValues(); return openRecorder(r.getAttribute('data-rec'), FORM.values.orientation || 'h', function (file) { setFile(r.getAttribute('data-for'), file); }); }
    var cm = e.target.closest('[data-cmode]');
    if (cm) {
      syncValues();
      var m = cm.getAttribute('data-cmode'), it = FORM.item;
      if (m === 'yt') { FORM.coverMode = 'yt'; delete ST.files.cover; FORM.coverGen = null; if (it && it.cover) FORM.removeCover = true; drawForm(); return; }
      if (m === 'phone') {
        FORM.coverMode = 'phone';
        if (!hasPhoneCover()) { drawForm(); var inp = sheet.querySelector('input[data-file="cover"]'); if (inp) inp.click(); return; }
        if (ST.files.cover && FORM.coverGen) { delete ST.files.cover; FORM.coverGen = null; }
        FORM.removeCover = false; drawForm(); return;
      }
      if (m === 'brand') {
        if (hasBrandCover()) { FORM.coverMode = 'brand'; FORM.removeCover = false; drawForm(); return; }
        return openCoverGen();
      }
    }
    if (e.target.closest('[data-covergen]')) { syncValues(); return openCoverGen(); }
    if (e.target.closest('[data-rmcover]')) { syncValues(); delete ST.files.cover; FORM.removeCover = true; FORM.coverGen = null; if (FORM.item) FORM.item = Object.assign({}, FORM.item, { cover: '' }); drawForm(); }
  });
  sheet.addEventListener('submit', function (e) {
    e.preventDefault();
    syncValues();
    var cfg = COLS[FORM.col], v = FORM.values, item = FORM.item, err = $('#formErr');
    var showErr = function (m) { err.textContent = m; err.hidden = false; err.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
    // validação antes de enviar
    var needFile = cfg.fields.some(function (fd) { return fd.type === 'media' && !fd.optional && (!fd.showIf || fd.showIf(v)); });
    if (needFile && !ST.files.file && !(item && item.file)) return showErr(FORM.col === 'videos' ? 'Escolha ou grave um vídeo.' : 'Escolha ou grave uma foto ou vídeo.');
    if (srcOf() === 'youtube' && FORM.coverMode === 'phone' && !hasPhoneCover()) return showErr('Escolha a foto da capa ou use a original do YouTube.');
    var urlField = cfg.fields.find(function (fd) { return fd.name === 'url'; });
    if (urlField && (!urlField.showIf || urlField.showIf(v)) && !/^https?:\/\/\S+\.\S+/.test(v.url || '')) return showErr('Cole um link válido, começando com https://');
    if (FORM.col === 'programs' && !v.title) return showErr('Dê um nome ao programa.');
    if (FORM.col === 'studioplus' && !String(v.nome || '').trim()) return showErr('Informe o nome do entrevistado.');
    if (FORM.col === 'studioplus' && !String(v.tema || '').trim()) return showErr('Informe o tema da entrevista.');
    if (FORM.col === 'studioplus' && !(window.TVS_TV.durParse(v.dur) > 0)) return showErr('Informe a duração do vídeo (ex.: 25:00). Ela é usada para montar a grade.');
    if (FORM.col === 'programs' && v.inTv && !v.live && !(window.TVS_TV.durParse(v.dur) > 0)) return showErr('Informe a duração do vídeo (ex.: 45:00). Ela é usada para montar a grade da TV.');
    if (FORM.col === 'news' && !v.title) return showErr('Dê um título à notícia.');
    if (FORM.col === 'news' && v.vsrc !== 'upload' && v.video && !/^https?:\/\/\S+\.\S+/.test(v.video)) return showErr('O link do vídeo precisa começar com https://');

    var cgCur = FORM.coverGen || (item && item.coverGen && item.cover ? item.coverGen : null);
    if (!ST.files.cover && !FORM.removeCover && cgCur && cgCur.sync && v.title && v.title !== cgCur.title) {
      var ncg = Object.assign({}, cgCur, { title: v.title });
      return coverFile(ncg, v.orientation === 'v').then(function (f) { FORM.coverGen = ncg; ST.files.cover = f; send(); });
    }
    send();
    function send() {
    var fd = new FormData();
    fd.append('action', 'save'); fd.append('col', FORM.col);
    if (item) fd.append('id', item.id);
    if (cfg.fixed) Object.keys(cfg.fixed).forEach(function (k) { fd.append(k, cfg.fixed[k]); });
    Object.keys(v).forEach(function (k) { if (k === 'file' || k === 'cover' || k === 'vfile') return; if (v[k] !== '' || k === 'link' || k === 'caption' || k === 'title' || k === 'description') fd.append(k, v[k]); });
    Object.keys(ST.files).forEach(function (k) { var f = ST.files[k]; fd.append(k, f, f.name || (k + (f.type.indexOf('mp4') > -1 ? '.mp4' : f.type.indexOf('jpeg') > -1 ? '.jpg' : '.webm'))); });
    if (FORM.removeCover) fd.append('removeCover', '1');
    if (ST.files.cover) fd.append('coverGen', FORM.coverGen ? JSON.stringify(FORM.coverGen) : '');
    var bar = $('.progress', sheet), btn = $('[type=submit]', sheet);
    var hasFile = Object.keys(ST.files).length > 0;
    if (hasFile) bar.hidden = false;
    btn.disabled = true; btn.textContent = hasFile ? 'Enviando… 0%' : 'Salvando…'; err.hidden = true;
    api(fd, function (p) { bar.firstChild.style.width = Math.round(p * 100) + '%'; btn.textContent = p < 1 ? 'Enviando… ' + Math.round(p * 100) + '%' : 'Processando…'; })
      .then(function (j) { var after = FORM.after; closeSheet(); if (after) after(j); else { toast(j.msg || 'Salvo.'); render(); } })
      .catch(function (er) { showErr(er.message); btn.disabled = false; btn.textContent = item ? 'Salvar alterações' : 'Publicar'; bar.hidden = true; });
    }
  });
  function closeSheet() { sheet.hidden = true; sheet.innerHTML = ''; document.body.style.overflow = ''; ST.files = {}; }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden && !document.querySelector('.rec, .cg')) closeSheet(); });


  /* ---------- Capas com a marca ---------- */
  var SYMBOL_SRC = window.TVS_IMG.symbol;
  var CG_STYLES = [
    ['laranja', 'Laranja', '#ff7a00', '#ff3d00', 0.82, 0.22],
    ['brasa', 'Brasa', '#ff5a1f', '#b81e00', 0.8, 0.3],
    ['dourado', 'Dourado', '#ffb300', '#ff7a00', 0.78, 0.2],
    ['prata', 'Prata', '#e2e3e7', '#6d6f77', 0.8, 0.22],
    ['noite', 'Noite', '#ff7a00', '#3a1200', 0.14, 0.95]
  ];
  var symImg = null;
  function loadSym() {
    if (symImg) return Promise.resolve(symImg);
    return new Promise(function (res) { var im = new Image(); im.onload = function () { symImg = im; res(im); }; im.onerror = function () { res(null); }; im.src = SYMBOL_SRC; });
  }
  function fontsReady() {
    try { return Promise.all([document.fonts.load('800 80px Manrope'), document.fonts.load('500 30px Manrope')]).catch(function () {}); } catch (e) { return Promise.resolve(); }
  }
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function wrapText(ctx, text, maxW) {
    var words = String(text).split(/\s+/).filter(Boolean), lines = [], cur = '';
    words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; } });
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }
  function drawCover(cv, cg) {
    var W = cv.width, H = cv.height, ctx = cv.getContext('2d'), vert = H > W, k = W / 1280;
    var st = CG_STYLES.filter(function (x) { return x[0] === cg.style; })[0] || CG_STYLES[0];
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#060608'; ctx.fillRect(0, 0, W, H);
    var gx = W * st[4], gy = H * st[5], R = Math.max(W, H) * 0.78;
    var g = ctx.createRadialGradient(gx, gy, 0, gx, gy, R);
    g.addColorStop(0, rgba(st[2], 0.95)); g.addColorStop(0.36, rgba(st[3], 0.42)); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var g2 = ctx.createRadialGradient(W * 0.06, H * 0.98, 0, W * 0.06, H * 0.98, Math.min(W, H) * 0.7);
    g2.addColorStop(0, 'rgba(70,70,82,.55)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
    var g3 = ctx.createLinearGradient(0, H * 0.4, 0, H);
    g3.addColorStop(0, 'rgba(0,0,0,0)'); g3.addColorStop(1, 'rgba(0,0,0,.5)');
    ctx.fillStyle = g3; ctx.fillRect(0, 0, W, H);
    if (symImg) {
      var s = Math.min(W, H) * 0.16;
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(symImg, W * 0.05, H * (vert ? 0.04 : 0.065), s, s);
      ctx.globalCompositeOperation = 'source-over';
    }
    var pad = W * 0.06, maxW = W * 0.86, size = W * (vert ? 0.11 : 0.075), lines;
    var title = cg.title || 'Nome do programa';
    for (var i = 0; i < 12; i++) {
      ctx.font = '800 ' + size + 'px Manrope, "Arial Black", system-ui, sans-serif';
      lines = wrapText(ctx, title, maxW);
      var widest = Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; }));
      if (lines.length <= 3 && widest <= maxW) break;
      size *= 0.9;
    }
    var lh = size * 1.12, sub = cg.sub || '', subSize = W * (vert ? 0.045 : 0.032);
    var barH = Math.max(4, 7 * k), barGap = size * 0.34;
    var total = lines.length * lh + barGap + barH + (sub ? subSize * 1.7 : 0);
    var y = H * (vert ? 0.86 : 0.88) - total + size;
    ctx.fillStyle = '#fafafc'; ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 18 * k;
    lines.forEach(function (l, n) { ctx.fillText(l, pad, y + n * lh); });
    ctx.shadowBlur = 0;
    var by = y + (lines.length - 1) * lh + barGap;
    var bg = ctx.createLinearGradient(pad, 0, pad + 120 * k, 0); bg.addColorStop(0, '#ffb300'); bg.addColorStop(1, '#ff3d00');
    ctx.fillStyle = bg; ctx.fillRect(pad, by, 120 * k * (vert ? 1.4 : 1), barH);
    if (sub) {
      ctx.font = '500 ' + subSize + 'px Manrope, system-ui, sans-serif'; ctx.fillStyle = '#c9cbd1';
      var t = sub; while (ctx.measureText(t).width > maxW && t.length > 3) t = t.slice(0, -2);
      if (t !== sub) t = t.replace(/\s*\S?$/, '') + '…';
      ctx.fillText(t, pad, by + barH + subSize * 1.35);
    }
  }
  function coverCanvas(vert) { var c = document.createElement('canvas'); c.width = vert ? 1080 : 1280; c.height = vert ? 1920 : 720; return c; }
  function coverFile(cg, vert) {
    return Promise.all([loadSym(), fontsReady()]).then(function () {
      var c = coverCanvas(vert); drawCover(c, cg);
      return new Promise(function (res) { c.toBlob(function (b) { res(new File([b], 'capa-' + Date.now() + '.jpg', { type: 'image/jpeg' })); }, 'image/jpeg', 0.9); });
    });
  }
  function openCoverGen() {
    var v = FORM.values, item = FORM.item, vert = v.orientation === 'v';
    var base = FORM.coverGen || (item && item.coverGen && item.cover ? item.coverGen : null);
    var firstSub = String(v.description || '').split(/[.!?\n]/)[0].trim().slice(0, 70);
    var cg = base ? Object.assign({}, base) : { style: 'laranja', title: v.title || '', sub: firstSub, sync: true };
    if (base && base.sync && v.title) cg.title = v.title;
    var box = document.createElement('div');
    box.className = 'cg'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Criar capa com a marca');
    box.innerHTML = '<div class="cg-box"><div class="sheet-head"><h2>Capa com a marca</h2><button class="icon-btn" data-cg="close" aria-label="Fechar">' + ico('close') + '</button></div>' +
      '<div class="cg-body"><div class="cg-stage' + (vert ? ' v' : '') + '"></div><div class="cg-ctrl form">' +
      '<div class="field"><label for="cg-title">Nome na capa</label><input id="cg-title" maxlength="80" value="' + esc(cg.title) + '" placeholder="Nome do programa"></div>' +
      '<div class="field"><label for="cg-sub">Linha de baixo (opcional)</label><input id="cg-sub" maxlength="70" value="' + esc(cg.sub) + '" placeholder="Ex.: Toda quinta, às 20h"></div>' +
      '<div class="field"><label>Cores</label><div class="seg cg-styles" role="radiogroup">' + CG_STYLES.map(function (x) {
        return '<label><input type="radio" name="cgstyle" value="' + x[0] + '"' + (cg.style === x[0] ? ' checked' : '') + '><span><i style="background:linear-gradient(135deg,' + x[2] + ',' + x[3] + ')"></i>' + x[1] + '</span></label>';
      }).join('') + '</div></div>' +
      '<label class="check"><input type="checkbox" id="cg-sync"' + (cg.sync ? ' checked' : '') + '> Atualizar a capa sozinha quando eu mudar o nome do programa</label>' +
      '<div class="cg-acts"><button class="btn btn-ghost" data-cg="close">Cancelar</button><button class="btn btn-primary" data-cg="use">Usar esta capa</button></div>' +
      '</div></div></div>';
    document.body.appendChild(box);
    var cv = coverCanvas(vert); box.querySelector('.cg-stage').appendChild(cv);
    var draw = function () { drawCover(cv, cg); };
    draw(); Promise.all([loadSym(), fontsReady()]).then(draw);
    box.addEventListener('input', function (e) {
      if (e.target.id === 'cg-title') { cg.title = e.target.value; if (cg.title !== (FORM.values.title || '')) { cg.sync = false; box.querySelector('#cg-sync').checked = false; } }
      if (e.target.id === 'cg-sub') cg.sub = e.target.value;
      draw();
    });
    box.addEventListener('change', function (e) {
      if (e.target.name === 'cgstyle') { cg.style = e.target.value; draw(); }
      if (e.target.id === 'cg-sync') { cg.sync = e.target.checked; if (cg.sync && FORM.values.title) { cg.title = FORM.values.title; box.querySelector('#cg-title').value = cg.title; draw(); } }
    });
    var close = function () { box.remove(); document.removeEventListener('keydown', onKey); };
    var onKey = function (e) { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cg]'); if (!b) return;
      if (b.getAttribute('data-cg') === 'close') return close();
      b.disabled = true; b.textContent = 'Gerando…';
      Promise.all([loadSym(), fontsReady()]).then(function () {
        draw();
        cv.toBlob(function (blob) {
          var f = new File([blob], 'capa-' + Date.now() + '.jpg', { type: 'image/jpeg' });
          FORM.coverGen = { style: cg.style, title: cg.title, sub: cg.sub, sync: !!cg.sync };
          FORM.coverMode = 'brand'; FORM.removeCover = false;
          close(); setFile('cover', f);
        }, 'image/jpeg', 0.9);
      });
    });
    setTimeout(function () { var t = box.querySelector('#cg-title'); if (t && !MOBILE) t.focus(); }, 50);
  }

  /* ---------- Gravar vídeo ou tirar foto pela câmera (computador) ---------- */
  function openRecorder(mode, ori, done) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Dentro do Claude a webcam do computador fica bloqueada. No site publicado este botão abre a câmera. Use “Escolher do aparelho” para testar.', true); return; }
    var R = { facing: 'user', ori: ori === 'v' ? 'v' : 'h', stream: null, rec: null, chunks: [], blob: null, t0: 0, timer: 0 };
    var box = document.createElement('div'); box.className = 'rec'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', mode === 'video' ? 'Gravar vídeo' : 'Tirar foto');
    document.body.appendChild(box);
    function stop() { if (R.stream) R.stream.getTracks().forEach(function (t) { t.stop(); }); R.stream = null; clearInterval(R.timer); }
    function close() { stop(); box.remove(); }
    function start() {
      stop();
      var c = { video: { facingMode: R.facing, width: { ideal: R.ori === 'v' ? 1080 : 1920 }, height: { ideal: R.ori === 'v' ? 1920 : 1080 }, aspectRatio: R.ori === 'v' ? 9 / 16 : 16 / 9 }, audio: mode === 'video' };
      navigator.mediaDevices.getUserMedia(c).then(function (s) { R.stream = s; live(); })
        .catch(function () { close(); toast('Dentro do Claude a webcam do computador fica bloqueada. No site publicado este botão abre a câmera. Use “Escolher do aparelho” para testar.', true); });
    }
    function bar(inner) { return '<div class="rec-bar">' + inner + '</div>'; }
    function live() {
      box.innerHTML = '<div class="rec-stage"><video autoplay playsinline muted></video></div>' + bar(
        '<button class="btn btn-ghost" data-r="cancel">Cancelar</button>' +
        '<button class="icon-btn" data-r="flip" aria-label="Trocar câmera">' + ico('flip') + '</button>' +
        '<button class="btn btn-ghost" data-r="ori">' + (R.ori === 'v' ? 'Vertical' : 'Horizontal') + '</button>' +
        '<button class="rec-btn" data-r="shot" aria-label="' + (mode === 'video' ? 'Começar a gravar' : 'Tirar foto') + '"><i></i></button>' +
        '<span class="rec-dot" hidden>0:00</span>');
      var v = box.querySelector('video'); v.srcObject = R.stream;
      if (R.facing === 'user') v.style.transform = 'scaleX(-1)';
    }
    function pickMime() {
      var list = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
      for (var i = 0; i < list.length; i++) if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(list[i])) return list[i];
      return '';
    }
    function review(url, isVideo) {
      stop();
      box.innerHTML = '<div class="rec-stage">' + (isVideo ? '<video src="' + url + '" controls playsinline autoplay></video>' : '<img src="' + url + '" alt="Foto tirada">') + '</div>' +
        bar('<button class="btn btn-ghost" data-r="again">' + (isVideo ? 'Gravar de novo' : 'Tirar outra') + '</button><button class="btn btn-primary" data-r="use">' + (isVideo ? 'Usar este vídeo' : 'Usar esta foto') + '</button>');
    }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-r]'); if (!b) return;
      var a = b.getAttribute('data-r');
      if (a === 'cancel') { if (R.rec && R.rec.state === 'recording') { R.rec.onstop = null; R.rec.stop(); } return close(); }
      if (a === 'flip') { R.facing = R.facing === 'user' ? 'environment' : 'user'; return start(); }
      if (a === 'ori') { R.ori = R.ori === 'v' ? 'h' : 'v'; return start(); }
      if (a === 'again') return start();
      if (a === 'use') {
        var ext = R.blob.type.indexOf('mp4') > -1 ? 'mp4' : R.blob.type.indexOf('jpeg') > -1 ? 'jpg' : 'webm';
        var f = new File([R.blob], (mode === 'video' ? 'gravacao-' : 'foto-') + Date.now() + '.' + ext, { type: R.blob.type.split(';')[0] });
        close(); return done(f);
      }
      if (a === 'shot') {
        var v = box.querySelector('video');
        if (mode === 'photo') {
          var cv = document.createElement('canvas'); cv.width = v.videoWidth; cv.height = v.videoHeight;
          var cx = cv.getContext('2d'); if (R.facing === 'user') { cx.translate(cv.width, 0); cx.scale(-1, 1); }
          cx.drawImage(v, 0, 0);
          cv.toBlob(function (blob) { R.blob = blob; review(URL.createObjectURL(blob), false); }, 'image/jpeg', 0.92);
          return;
        }
        if (R.rec && R.rec.state === 'recording') { R.rec.stop(); return; }
        if (!window.MediaRecorder) { toast('Este navegador não grava vídeo. Use o Chrome, Edge ou Safari atualizado.', true); return; }
        var mime = pickMime();
        try { R.rec = new MediaRecorder(R.stream, mime ? { mimeType: mime, videoBitsPerSecond: 6000000 } : undefined); } catch (er) { R.rec = new MediaRecorder(R.stream); }
        R.chunks = [];
        R.rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) R.chunks.push(ev.data); };
        R.rec.onstop = function () { R.blob = new Blob(R.chunks, { type: R.rec.mimeType || mime || 'video/webm' }); review(URL.createObjectURL(R.blob), true); };
        R.rec.start(1000);
        b.classList.add('on'); b.setAttribute('aria-label', 'Parar gravação');
        box.querySelectorAll('[data-r="flip"],[data-r="ori"]').forEach(function (x) { x.disabled = true; });
        var dot = box.querySelector('.rec-dot'); dot.hidden = false; R.t0 = Date.now();
        R.timer = setInterval(function () { var s = Math.floor((Date.now() - R.t0) / 1000); dot.textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }, 500);
      }
    });
    start();
  }

  /* ---------- Início ---------- */
  var h = (location.hash || '').slice(1);
  if (h && TABS.some(function (t) { return t[0] === h; })) ST.tab = h;
  window.TVS_ADMIN_RELOAD = function () { api({ action: 'load' }).then(render); };
  // velocidade: o painel só carrega quando é aberto (o visitante do site não paga esse custo)
  if (document.body.classList.contains('admin')) api({ action: 'load' }).then(render).catch(function (er) { work.innerHTML = '<div class="empty"><strong>Não foi possível carregar o painel</strong>' + esc(er.message) + '</div>'; });
};
