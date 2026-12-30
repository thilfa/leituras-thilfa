// Site público. Em produção fala com /api; na prévia, usa livros.json e guarda curtidas só no aparelho.
{
const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const plano = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const seguro = (u) => (/^https:\/\//i.test(u || '') ? u : '');
const guarda = { ler(k) { try { return localStorage.getItem(k); } catch { return null; } }, por(k, v) { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } } };
const FUNDOS = ['#c6f96c', '#ff7a5c', '#ad8ff0', '#f3d749', '#f5ead3', '#8fd3e8', '#ffb3c7'];
const fundo = (n) => FUNDOS[n % FUNDOS.length];
const textoSobre = (hex) => { const n = parseInt(String(hex).slice(1), 16) || 0; return (n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114 > 145 ? '#1a1530' : '#fff'; };
const cor = (l) => (/^#[0-9a-f]{6}$/i.test(l.cor) ? l.cor : '#32256e');

const app = window.Thilfa = { $, esc, plano, seguro, textoSobre, cor, demo: false, dados: null };
let dados, vitrine = false, visiveis = 24, meus = new Set(JSON.parse(guarda.ler('curtidos') || '[]'));
const f = { q: '', campo: 'tudo', secao: '', pais: '', tema: '', ano: '', ordem: 'leitura' };

let visitante = guarda.ler('visitante');
const novo = !visitante;
if (!visitante) { visitante = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''); guarda.por('visitante', visitante); }

app.api = async (rota, metodo = 'GET', corpo) => {
  const r = await fetch('api/' + rota, { method: metodo, headers: corpo ? { 'content-type': 'application/json' } : {}, body: corpo ? JSON.stringify(corpo) : undefined });
  if (r.status === 204) return null;
  if (!/json/.test(r.headers.get('content-type') || '')) throw Object.assign(new Error('O servidor não respondeu.'), { status: 0 });
  const j = await r.json();
  if (!r.ok) throw Object.assign(new Error(j.erro || 'Algo deu errado.'), { status: r.status });
  return j;
};
const params = new URLSearchParams(location.search), de = params.get('de') || params.get('utm_source') || '', ref = document.referrer;
const evento = (tipo, extra = {}) => {
  if (app.demo) return;
  fetch('api/evento', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tipo, de, ref, novo, ...extra }) }).catch(() => {});
};
let relogio;
app.avisar = (t) => { const a = $('#aviso'); a.textContent = t; a.hidden = false; clearTimeout(relogio); relogio = setTimeout(() => { a.hidden = true; }, 3200); };
app.copiar = async (t) => { try { await navigator.clipboard.writeText(t); app.avisar('Link copiado'); } catch { app.avisar(t); } };

// ---------- desenho ----------
const CORACAO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C5 15.500 2.500 12 2.500 8.300A5 5 0 0 1 12 6.200a5 5 0 0 1 9.500 2.100c0 3.700-2.500 7.200-9.500 12.200z"/></svg>';
const capa = app.capa = (l) => (l.capa ? `<img class="capa" src="${esc(l.capa)}" alt="" loading="lazy">` : `<span class="capa semcapa" style="--c:${cor(l)};--t:${textoSobre(cor(l))}">${esc(l.titulo)}<small>${esc(l.autor)}</small></span>`);
const curtir = (l) => `<button class="curtir" data-curtir="${+l.id}" aria-pressed="${meus.has(l.id)}" aria-label="Curtir ${esc(l.titulo)}">${CORACAO}<span>${+l.curtidas || ''}</span></button>`;

const NOMES = { titulo: 'titulo', autor: 'autor', trecho: 'trecho', temas: 'temas', paises: 'paises' };
function indexar() {
  const secao = Object.fromEntries(dados.secoes.map((s) => [s.id, s.nome]));
  for (const l of dados.livros) {
    l.ix = { titulo: plano(l.titulo), autor: plano(l.autor), trecho: plano(l.trecho), temas: plano(l.temas.join(' ')), paises: plano(l.paises.join(' ')) };
    l.ix.tudo = [...Object.values(l.ix), plano(l.sinopse), plano(l.secoes.map((s) => secao[s]).join(' ')), l.ano || ''].join(' ');
  }
}
const casaBusca = (l) => { const alvo = l.ix[NOMES[f.campo] || 'tudo']; return plano(f.q).split(/\s+/).filter(Boolean).every((p) => alvo.includes(p)); };
function filtrar() {
  const r = dados.livros.filter((l) => (!f.secao || l.secoes.includes(f.secao)) && (!f.pais || l.paises.includes(f.pais)) && (!f.tema || l.temas.includes(f.tema)) && (!f.ano || String(l.lido) === f.ano) && casaBusca(l));
  const c = (a, b) => a.localeCompare(b, 'pt-BR');
  const o = { leitura: (a, b) => a.id - b.id, curtidas: (a, b) => b.curtidas - a.curtidas || a.id - b.id, titulo: (a, b) => c(a.titulo, b.titulo), autor: (a, b) => c(a.autor, b.autor), antigos: (a, b) => (a.ano ?? 9999) - (b.ano ?? 9999), novos: (a, b) => (b.ano ?? -1) - (a.ano ?? -1) };
  return r.sort(o[f.ordem]);
}
// Mostra onde a palavra apareceu quando não está no título nem no autor.
function achado(l) {
  const p = plano(f.q).split(/\s+/).filter((x) => x.length > 2)[0];
  if (!p || l.ix.titulo.includes(p) || l.ix.autor.includes(p)) return '';
  for (const t of [l.trecho, l.sinopse, l.temas.join(', '), l.paises.join(', ')]) {
    const n = String(t).normalize('NFC'), i = plano(n).indexOf(p);
    if (i < 0) continue;
    const a = Math.max(0, i - 40), z = i + p.length;
    return `<p class="achou">${a ? '…' : ''}${esc(n.slice(a, i))}<mark>${esc(n.slice(i, z))}</mark>${esc(n.slice(z, z + 45))}${n.length > z + 45 ? '…' : ''}</p>`;
  }
  return '';
}
function desenhar() {
  const r = filtrar(), ids = new Set(r.map((l) => l.id)), s = dados.secoes.find((x) => x.id === f.secao);
  $('#tituloAcervo').textContent = f.q ? `Resultados para “${f.q}”` : s ? s.nome : 'Todos os livros';
  $('#quantos').textContent = r.length === 1 ? '1 livro' : `${r.length} livros`;
  $('#grade').innerHTML = r.slice(0, visiveis).map((l) => `<li><button class="abrir" data-livro="${+l.id}"><span class="palco" style="--f:${fundo(l.id)}">${capa(l)}</span><strong>${esc(l.titulo)}</strong><em>${esc(l.autor)}</em></button>${curtir(l)}${achado(l)}</li>`).join('');
  $('#vazio').hidden = r.length > 0; $('#mais').hidden = r.length <= visiveis;
  const at = [['q', f.q && `“${f.q}”`], ['secao', s?.nome], ['pais', f.pais], ['tema', f.tema], ['ano', f.ano && `Lidos em ${f.ano}`]].filter((x) => x[1]);
  $('#ativos').innerHTML = at.map(([k, v]) => `<button data-limpar="${k}" aria-label="Remover filtro ${esc(v)}">${esc(v)} ×</button>`).join('');
  document.querySelectorAll('#lombadas button').forEach((b) => b.classList.toggle('nao', !ids.has(+b.dataset.livro)));
  document.querySelectorAll('#secoes button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.secao === f.secao));
  $('#fPais').value = f.pais; $('#fTema').value = f.tema; $('#fAno').value = f.ano;
  return r;
}
function montar() {
  indexar();
  $('#nLivros').textContent = dados.livros.length;
  $('#nPaginas').textContent = Number(dados.config.paginas).toLocaleString('pt-BR');
  $('#nPaginas').parentNode.hidden = !dados.config.paginas;
  $('#lombadas').innerHTML = dados.livros.map((l, i) => {
    const h = 186 + (l.id * 47) % 62, w = 32 + (l.id * 29) % 17;
    return `<button data-livro="${+l.id}" class="${i % 14 === 9 ? 'tomba' : ''}" style="--h:${h}px;--w:${w}px;--c:${cor(l)};--t:${textoSobre(cor(l))}" aria-label="${esc(l.titulo)}, de ${esc(l.autor)}"><span>${esc(l.titulo.split(/[:–]/)[0])}</span></button>`;
  }).join('');
  $('#secoes').innerHTML = dados.secoes.map((s, i) => {
    const ls = dados.livros.filter((l) => l.secoes.includes(s.id));
    if (!ls.length) return '';
    const tres = [0, 1, 2].map((k) => ls[(i * 3 + k * Math.max(1, Math.floor(ls.length / 3))) % ls.length]).filter((l, k, a) => l.capa && a.indexOf(l) === k);
    return `<button data-secao="${esc(s.id)}" aria-pressed="false" style="--f:${fundo(i)}"><b>${esc(s.nome)}</b><small>${ls.length} ${ls.length === 1 ? 'livro' : 'livros'}</small><i>${tres.map((l, k) => `<img src="${esc(l.capa)}" alt="" loading="lazy" style="--g:${[-5, 2, 7][k]}deg">`).join('')}</i></button>`;
  }).join('');
  const opcoes = (el, rotulo, campo) => {
    const n = {}; dados.livros.forEach((l) => campo(l).forEach((v) => { n[v] = (n[v] || 0) + 1; }));
    const ks = Object.keys(n).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    el.innerHTML = `<option value="">${rotulo}</option>` + ks.map((k) => `<option value="${esc(k)}">${esc(k)} (${n[k]})</option>`).join(''); return ks.length;
  };
  opcoes($('#fPais'), 'Todos os países', (l) => l.paises); opcoes($('#fTema'), 'Todos os temas', (l) => l.temas);
  $('#fAno').hidden = opcoes($('#fAno'), 'Todos os anos', (l) => (l.lido ? [String(l.lido)] : [])) < 2;
  desenhar();
}

// ---------- ficha do livro ----------
const ficha = $('#ficha');
const enderecoLivro = (l) => (app.demo ? `#livro-${l.slug}` : `/livro/${l.slug}`);
function abrirLivro(l, navegar = true) {
  const parecidos = dados.livros.filter((x) => x !== l).map((x) => [x, x.temas.filter((t) => l.temas.includes(t)).length * 3 + x.secoes.filter((t) => l.secoes.includes(t)).length + (x.autor === l.autor ? 4 : 0)]).sort((a, b) => b[1] - a[1]).slice(0, 4).map((x) => x[0]);
  const loja = seguro(l.comprar);
  ficha.setAttribute('aria-label', l.titulo);
  ficha.innerHTML = `<div class="fechar"><button data-fechar aria-label="Fechar">×</button></div>
  <div class="frente" style="--f:${fundo(l.id)}">${capa(l)}</div>
  <div class="corpo"><div><h2>${esc(l.titulo)}</h2><p class="autor">${esc(l.autor)}</p></div>
  <div class="acoes">${loja ? `<a class="botao" href="${esc(loja)}" target="_blank" rel="noopener nofollow" data-comprar="${+l.id}">Onde comprar</a>` : ''}${curtir(l)}<button class="botao claro" data-link="${+l.id}">Copiar link</button></div>
  ${l.sinopse ? `<p>${esc(l.sinopse)}</p>` : ''}${l.trecho ? `<blockquote>${esc(l.trecho)}</blockquote>` : ''}
  <dl>${l.ano ? `<div><dt>Publicado em</dt><dd>${+l.ano}</dd></div>` : ''}${l.lido ? `<div><dt>Lido em</dt><dd>${+l.lido}</dd></div>` : ''}</dl>
  <div><h3>Explore a partir daqui</h3><div class="chips" style="margin-top:10px">${l.secoes.map((id) => dados.secoes.find((s) => s.id === id)).filter(Boolean).map((s) => `<button class="s" data-secao="${esc(s.id)}">${esc(s.nome)}</button>`).join('')}${l.paises.map((p) => `<button data-pais="${esc(p)}">${esc(p)}</button>`).join('')}${l.temas.map((t) => `<button data-tema="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>
  <div><h3>Vizinhos de estante</h3><div class="parecidos" style="margin-top:12px">${parecidos.map((x) => `<button data-livro="${+x.id}" aria-label="${esc(x.titulo)}, de ${esc(x.autor)}">${capa(x)}</button>`).join('')}</div></div></div>`;
  if (!ficha.open) ficha.showModal();
  ficha.scrollTop = 0;
  if (navegar) history.pushState({ livro: 1 }, '', enderecoLivro(l));
  evento('livro', { livro: l.id });
}
function fecharLivro() { if (ficha.open) ficha.close(); }
ficha.addEventListener('close', () => { if (/^#livro-/.test(location.hash) || /^\/livro\//.test(location.pathname)) history.pushState({}, '', app.demo ? '#' : '/'); });
ficha.addEventListener('click', (e) => { if (e.target === ficha) fecharLivro(); });

async function alternarCurtida(id) {
  const l = dados.livros.find((x) => x.id === id), ligado = !meus.has(id);
  const pintar = () => document.querySelectorAll(`[data-curtir="${id}"]`).forEach((b) => { b.setAttribute('aria-pressed', meus.has(id)); $('span', b).textContent = l.curtidas || ''; });
  const mudar = (lig) => { lig ? meus.add(id) : meus.delete(id); l.curtidas = Math.max(0, l.curtidas + (lig ? 1 : -1)); guarda.por('curtidos', JSON.stringify([...meus])); pintar(); };
  mudar(ligado);
  if (app.demo) return;
  try { l.curtidas = (await app.api('curtir', 'POST', { livro: id, visitante, ligado })).curtidas; pintar(); } catch { mudar(!ligado); app.avisar('Não foi possível registrar a curtida. Tente de novo.'); }
}

// ---------- interação ----------
function aplicar(m, rolar) { Object.assign(f, m); visiveis = 24; desenhar(); if (rolar) $('#acervo').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
const vazio = { q: '', secao: '', pais: '', tema: '', ano: '' };
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-livro],[data-curtir],[data-secao],[data-tema],[data-pais],[data-limpar],[data-fechar],[data-link],[data-comprar],[data-ir]');
  if (!b || b.closest('#admin')) return;
  const d = b.dataset;
  if (d.ir) { e.preventDefault(); if (d.ir === 'admin') { if (app.demo) location.hash = 'admin'; else location.href = '/admin'; } else if (d.ir === 'secoes') $('#blocoSecoes').scrollIntoView({ behavior: 'smooth' }); else { $('#q').value = ''; aplicar(vazio); scrollTo({ top: 0, behavior: 'smooth' }); } return; }
  if (!dados) return;
  if (d.livro) abrirLivro(dados.livros.find((l) => l.id === +d.livro));
  else if (d.curtir) alternarCurtida(+d.curtir);
  else if ('fechar' in d) fecharLivro();
  else if (d.comprar) evento('comprar', { livro: +d.comprar });
  else if (d.link) app.copiar(new URL(enderecoLivro(dados.livros.find((l) => l.id === +d.link)), location.href).href);
  else if (d.limpar) { if (d.limpar === 'tudo' || d.limpar === 'q') $('#q').value = ''; aplicar(d.limpar === 'tudo' ? vazio : { [d.limpar]: '' }); }
  else if (d.secao) { const mesma = f.secao === d.secao && !ficha.open; fecharLivro(); $('#q').value = ''; aplicar({ ...vazio, secao: mesma ? '' : d.secao }, true); if (!mesma) evento('secao', { valor: d.secao }); }
  else { fecharLivro(); $('#q').value = ''; aplicar({ ...vazio, ...(d.tema ? { tema: d.tema } : { pais: d.pais }) }, true); }
});
let esperaBusca;
$('#q').addEventListener('input', () => {
  if (!dados) return;
  aplicar({ q: $('#q').value.trim() });
  clearTimeout(esperaBusca);
  esperaBusca = setTimeout(() => { if (f.q.length > 2) evento('busca', { valor: f.q, achados: filtrar().length }); }, 1500);
  const p = f.q && $('#lombadas button:not(.nao)'); if (p) $('#lombadas').scrollTo({ left: p.offsetLeft - 40, behavior: 'smooth' });
});
$('#campo').addEventListener('change', () => { $('#q').placeholder = { tudo: 'Busque um livro', titulo: 'Nome do livro', autor: 'Quem escreveu', trecho: 'Uma frase do livro', temas: 'Ex.: luto, magia', paises: 'Ex.: Nigéria' }[$('#campo').value]; if (dados) aplicar({ campo: $('#campo').value }); $('#q').focus(); });
$('#busca').addEventListener('submit', (e) => { e.preventDefault(); $('#q').blur(); $('#acervo').scrollIntoView({ behavior: 'smooth' }); });
for (const [id, k] of [['fPais', 'pais'], ['fTema', 'tema'], ['fAno', 'ano'], ['ordem', 'ordem']]) $('#' + id).addEventListener('change', (e) => dados && aplicar({ [k]: e.target.value }));
$('#mais').addEventListener('click', () => { visiveis += 24; desenhar(); });

function rota() {
  const h = location.hash, adm = !vitrine && (h === '#admin' || /^\/admin\/?$/.test(location.pathname));
  $('#site').hidden = adm; $('#admin').hidden = !adm;
  if (adm) {
    fecharLivro();
    if (app.abrirAdmin) app.abrirAdmin();
    else if (!$('#sAdmin')) { const s = document.createElement('script'); s.id = 'sAdmin'; s.src = 'admin.js'; s.onload = () => app.abrirAdmin(); document.body.append(s); }
    return true;
  }
  const s = /^#livro-(.+)/.exec(h)?.[1] || /^\/livro\/([^/]+)/.exec(location.pathname)?.[1], l = s && dados?.livros.find((x) => x.slug === s);
  if (l) abrirLivro(l, false); else fecharLivro();
}
addEventListener('popstate', rota); // cobre também mudanças de #
app.recarregar = () => montar();

(async () => {
  try { dados = await app.api('livros'); } catch (erroApi) {
    try { const r = await fetch('livros.json'); if (!r.ok) throw erroApi; dados = await r.json(); app.demo = true; vitrine = !!dados.config.vitrine; document.body.classList.toggle('vitrine', vitrine); if (vitrine) $('#ordem [value=curtidas]').remove(); dados.livros.forEach((l) => { if (meus.has(l.id)) l.curtidas++; }); } catch {
      $('#vazio').hidden = false; $('#vazio').innerHTML = '<h3>A estante não carregou</h3><p>Verifique a conexão e recarregue a página.</p>'; $('#filtros').hidden = true;
      if (/^\/admin/.test(location.pathname)) rota(); return;
    }
  }
  app.dados = dados; montar();
  if (!rota()) evento('visita');
})();
}
