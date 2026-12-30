// Servidor do Leituras do Thilfa: API pública, área do administrador e medição de tráfego.
import inicial from './livros.json';

const ESQUEMA = [
  `CREATE TABLE IF NOT EXISTS livros(id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT UNIQUE NOT NULL, titulo TEXT NOT NULL, autor TEXT NOT NULL, paises TEXT NOT NULL DEFAULT '[]', ano INTEGER, temas TEXT NOT NULL DEFAULT '[]', sinopse TEXT NOT NULL DEFAULT '', trecho TEXT NOT NULL DEFAULT '', comprar TEXT NOT NULL DEFAULT '', capa TEXT NOT NULL DEFAULT '', cor TEXT NOT NULL DEFAULT '#32256e', lido INTEGER, ativo INTEGER NOT NULL DEFAULT 1, nota TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS secoes(id TEXT PRIMARY KEY, nome TEXT NOT NULL, descricao TEXT NOT NULL DEFAULT '', ordem INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS livro_secao(livro_id INTEGER NOT NULL, secao_id TEXT NOT NULL, PRIMARY KEY(livro_id, secao_id))`,
  `CREATE TABLE IF NOT EXISTS curtidas(livro_id INTEGER NOT NULL, visitante TEXT NOT NULL, criado TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(livro_id, visitante))`,
  `CREATE TABLE IF NOT EXISTS capas(livro_id INTEGER PRIMARY KEY, tipo TEXT NOT NULL, dados BLOB NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS eventos(id INTEGER PRIMARY KEY, criado TEXT NOT NULL DEFAULT (datetime('now')), tipo TEXT NOT NULL, livro_id INTEGER, valor TEXT, achados INTEGER, origem TEXT, pais TEXT, estado TEXT, cidade TEXT, aparelho TEXT, idioma TEXT, novo INTEGER, visitante TEXT)`,
  `CREATE INDEX IF NOT EXISTS ix_eventos ON eventos(criado, tipo)`,
  `CREATE INDEX IF NOT EXISTS ix_eventos_vis ON eventos(visitante)`,
  `CREATE TABLE IF NOT EXISTS tentativas(quem TEXT NOT NULL, criado TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS config(chave TEXT PRIMARY KEY, valor TEXT NOT NULL)`,
];

const json = (dados, status = 200, cab = {}) =>
  new Response(JSON.stringify(dados), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cab } });
class Erro extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const texto = (v, max) => String(v ?? '').trim().slice(0, max);
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const cod = new TextEncoder();
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', cod.encode(s)));

let pronto; // uma vez por instância
async function preparar(db) {
  try { if (await db.prepare(`SELECT 1 FROM config WHERE chave='semeado'`).first()) return; } catch { /* banco novo */ }
  await db.batch(ESQUEMA.map((s) => db.prepare(s)));
  // Tudo em poucos comandos: o plano gratuito limita consultas por acesso.
  const t = JSON.stringify(inicial), x = (c) => `json_extract(value,'$.${c}')`;
  const cmds = [
    db.prepare(`INSERT OR IGNORE INTO secoes SELECT ${['id', 'nome', 'descricao', 'ordem'].map(x)} FROM json_each(?,'$.secoes')`).bind(t),
    db.prepare(`INSERT OR IGNORE INTO livros(id,slug,titulo,autor,paises,ano,temas,sinopse,trecho,comprar,capa,cor,lido,ativo,nota) SELECT ${['id', 'slug', 'titulo', 'autor', 'paises', 'ano', 'temas', 'sinopse', 'trecho', 'comprar', 'capa', 'cor', 'lido', 'ativo', 'nota'].map(x)} FROM json_each(?,'$.livros')`).bind(t),
    db.prepare(`INSERT OR IGNORE INTO livro_secao SELECT json_extract(l.value,'$.id'), s.value FROM json_each(?,'$.livros') l, json_each(l.value,'$.secoes') s`).bind(t),
    db.prepare(`INSERT OR IGNORE INTO config VALUES('paginas',?),('sal',?),('semeado','1')`).bind(String(inicial.config.paginas), crypto.randomUUID()),
  ];
  await db.batch(cmds);
}

async function catalogo(db, admin) {
  const [ls, ss, vs, cs, cf] = await db.batch([
    db.prepare(`SELECT * FROM livros ${admin ? '' : 'WHERE ativo=1'} ORDER BY id`),
    db.prepare('SELECT * FROM secoes ORDER BY ordem, nome'),
    db.prepare('SELECT * FROM livro_secao'),
    db.prepare('SELECT livro_id, COUNT(*) n FROM curtidas GROUP BY livro_id'),
    db.prepare(`SELECT valor FROM config WHERE chave='paginas'`),
  ]);
  const sec = {}, cur = {};
  for (const v of vs.results) (sec[v.livro_id] ||= []).push(v.secao_id);
  for (const c of cs.results) cur[c.livro_id] = c.n;
  return {
    config: { paginas: Number(cf.results[0]?.valor || 0) },
    secoes: ss.results,
    livros: ls.results.map((l) => {
      const r = { ...l, paises: JSON.parse(l.paises), temas: JSON.parse(l.temas), secoes: sec[l.id] || [], curtidas: cur[l.id] || 0 };
      if (!admin) { delete r.nota; delete r.ativo; }
      return r;
    }),
  };
}

// ---------- sessão do administrador ----------
async function assinar(env, dado) {
  const k = await crypto.subtle.importKey('raw', cod.encode('thilfa:' + env.ADMIN_SENHA), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, cod.encode(dado)));
}
async function iguais(a, b) { // comparação sem vazar tempo
  const [x, y] = await Promise.all([sha(a), sha(b)]);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}
async function ehAdmin(req, env) {
  if (!env.ADMIN_SENHA) return false;
  const m = /(?:^|;\s*)sessao=(\d+)\.([0-9a-f]{64})/.exec(req.headers.get('cookie') || '');
  return !!m && Number(m[1]) > Date.now() && iguais(m[2], await assinar(env, m[1]));
}
const biscoito = (req, v, seg) => `sessao=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seg}${new URL(req.url).protocol === 'https:' ? '; Secure' : ''}`;

async function entrar(req, env, corpo) {
  if (!env.ADMIN_SENHA) throw new Erro(503, 'A senha do administrador ainda não foi definida no Cloudflare (ADMIN_SENHA).');
  const quem = await sha('login' + (req.headers.get('cf-connecting-ip') || 'local'));
  await env.DB.prepare(`DELETE FROM tentativas WHERE criado < datetime('now','-15 minutes')`).run();
  const { n } = await env.DB.prepare('SELECT COUNT(*) n FROM tentativas WHERE quem=?').bind(quem).first();
  if (n >= 8) throw new Erro(429, 'Muitas tentativas. Espere 15 minutos.');
  if (!(await iguais(String(corpo.senha || ''), env.ADMIN_SENHA))) {
    await env.DB.prepare('INSERT INTO tentativas(quem) VALUES(?)').bind(quem).run();
    throw new Erro(401, 'Senha incorreta.');
  }
  const ate = String(Date.now() + 30 * 864e5);
  return json({ ok: true }, 200, { 'set-cookie': biscoito(req, `${ate}.${await assinar(env, ate)}`, 30 * 86400) });
}

// ---------- tráfego ----------
const REDES = [[/instagram/, 'Instagram'], [/facebook|fb\./, 'Facebook'], [/whatsapp|wa\.me/, 'WhatsApp'], [/tiktok/, 'TikTok'], [/^t\.co$|twitter|(^|\.)x\.com$|^x$/, 'X'],
  [/youtu/, 'YouTube'], [/threads/, 'Threads'], [/linkedin|lnkd/, 'LinkedIn'], [/telegram|^t\.me$/, 'Telegram'], [/skoob/, 'Skoob'], [/goodreads/, 'Goodreads'],
  [/google/, 'Google'], [/bing/, 'Bing'], [/duckduckgo/, 'DuckDuckGo'], [/chatgpt|openai|claude\.ai|perplexity|gemini/, 'Assistentes de IA']];
export function origemDe(de, ref, host) {
  let s = texto(de, 40).toLowerCase();
  if (!s && ref) { try { s = new URL(ref).hostname.replace(/^www\./, ''); } catch { s = ''; } if (s === host) s = ''; }
  if (!s) return 'Direto';
  return REDES.find(([r]) => r.test(s))?.[1] || s;
}
const aparelhoDe = (ua) => (/ipad|tablet/i.test(ua) ? 'Tablet' : /mobi|android|iphone/i.test(ua) ? 'Celular' : 'Computador');
const TIPOS = new Set(['visita', 'livro', 'busca', 'secao', 'comprar']);

async function registrar(req, env, c) {
  const ua = req.headers.get('user-agent') || '';
  if (!TIPOS.has(c.tipo) || /bot|crawl|spider|preview|facebookexternalhit|headlesslighthouse/i.test(ua) || (await ehAdmin(req, env))) return;
  const { valor: sal } = await env.DB.prepare(`SELECT valor FROM config WHERE chave='sal'`).first();
  const hoje = new Date().toISOString().slice(0, 10);
  // O IP nunca é gravado: vira um código que muda a cada dia.
  const vis = (await sha([sal, hoje, req.headers.get('cf-connecting-ip'), ua].join('|'))).slice(0, 20);
  const { n } = await env.DB.prepare('SELECT COUNT(*) n FROM eventos WHERE visitante=?').bind(vis).first();
  if (n >= 400) return;
  const cf = req.cf || {};
  await env.DB.prepare('INSERT INTO eventos(tipo,livro_id,valor,achados,origem,pais,estado,cidade,aparelho,idioma,novo,visitante) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(c.tipo, Number.isInteger(c.livro) ? c.livro : null, texto(c.valor, 80).toLowerCase() || null, Number.isInteger(c.achados) ? c.achados : null,
      origemDe(c.de, c.ref, new URL(req.url).hostname.replace(/^www\./, '')), cf.country || null, cf.region || null, cf.city || null,
      aparelhoDe(ua), (req.headers.get('accept-language') || '').split(/[,;]/)[0].slice(0, 10) || null, c.novo ? 1 : 0, vis).run();
}

async function trafego(db, dias) {
  dias = [7, 30, 90, 365].includes(dias) ? dias : 30;
  const D = `criado >= datetime('now','-${dias} days')`, LOCAL = `datetime(criado,'-3 hours')`;
  const grupo = (campo, onde = `tipo='visita'`, lim = 10) =>
    db.prepare(`SELECT ${campo} nome, COUNT(*) n FROM eventos WHERE ${D} AND ${onde} AND ${campo} IS NOT NULL GROUP BY 1 ORDER BY n DESC, nome LIMIT ${lim}`);
  const livros = (tipo) => db.prepare(`SELECT l.titulo nome, COUNT(*) n FROM eventos e JOIN livros l ON l.id=e.livro_id WHERE e.${D} AND e.tipo='${tipo}' GROUP BY l.id ORDER BY n DESC, nome LIMIT 10`);
  const r = await db.batch([
    db.prepare(`SELECT COUNT(DISTINCT visitante) visitantes, COALESCE(SUM(tipo='visita'),0) visitas, COALESCE(SUM(tipo='livro'),0) livros, COALESCE(SUM(tipo='comprar'),0) comprar, COALESCE(SUM(tipo='visita' AND novo=1),0) novas FROM eventos WHERE ${D}`),
    db.prepare(`SELECT COUNT(*) n FROM curtidas WHERE ${D}`),
    db.prepare(`SELECT date(${LOCAL}) nome, COUNT(*) n FROM eventos WHERE ${D} AND tipo='visita' GROUP BY 1`),
    db.prepare(`SELECT CAST(strftime('%H',${LOCAL}) AS INTEGER) nome, COUNT(*) n FROM eventos WHERE ${D} AND tipo='visita' GROUP BY 1`),
    db.prepare(`SELECT origem nome, SUM(tipo='visita') n, SUM(tipo='comprar') comprar FROM eventos WHERE ${D} GROUP BY 1 HAVING n>0 OR comprar>0 ORDER BY n DESC LIMIT 12`),
    grupo('pais'), grupo('estado'), grupo('cidade'), grupo('aparelho'), grupo('idioma', `tipo='visita'`, 6),
    grupo('valor', `tipo='busca' AND achados>0`), grupo('valor', `tipo='busca' AND achados=0`), livros('livro'), livros('comprar'),
    db.prepare(`SELECT s.nome nome, COUNT(*) n FROM eventos e JOIN secoes s ON s.id=e.valor WHERE e.${D} AND e.tipo='secao' GROUP BY s.id ORDER BY n DESC LIMIT 12`),
    db.prepare(`SELECT l.titulo nome, COUNT(*) n FROM curtidas c JOIN livros l ON l.id=c.livro_id GROUP BY l.id ORDER BY n DESC, nome LIMIT 10`),
  ]);
  const [, , dia, hora, origem, pais, estado, cidade, aparelho, idioma, buscas, semResultado, abertos, comprados, secoes, curtidos] = r.map((x) => x.results);
  return { dias, total: { ...r[0].results[0], curtidas: r[1].results[0].n }, dia, hora, origem, pais, estado, cidade, aparelho, idioma, buscas, semResultado, abertos, comprados, secoes, curtidos };
}

// ---------- cadastro ----------
export const slug = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-|-$/g, '') || 'livro';
const lista = (v) => JSON.stringify([...new Set((Array.isArray(v) ? v : []).map((x) => texto(x, 60)).filter(Boolean))].slice(0, 20));
const link = (v) => { const s = texto(v, 1000); if (s && !/^https:\/\//i.test(s)) throw new Erro(400, 'Os links precisam começar com https://'); return s; };
const numero = (v) => (v === '' || v == null || !Number.isInteger(Number(v)) ? null : Number(v));

async function salvarLivro(db, id, c) {
  const titulo = texto(c.titulo, 200), autor = texto(c.autor, 200);
  if (!titulo || !autor) throw new Erro(400, 'Título e autor são obrigatórios.');
  const capa = /^(capas\/[\w.-]+|capa\/\d+(\?v=\d+)?)$/.test(c.capa || '') ? c.capa : link(c.capa);
  const cor = /^#[0-9a-f]{6}$/i.test(c.cor || '') ? c.cor : '#32256e';
  const campos = [titulo, autor, lista(c.paises), numero(c.ano), lista(c.temas), texto(c.sinopse, 4000), texto(c.trecho, 2000), link(c.comprar), capa, cor, numero(c.lido), c.ativo ? 1 : 0, texto(c.nota, 500)];
  if (id) { // o endereço do livro não muda quando o título muda
    const r = await db.prepare('UPDATE livros SET titulo=?,autor=?,paises=?,ano=?,temas=?,sinopse=?,trecho=?,comprar=?,capa=?,cor=?,lido=?,ativo=?,nota=? WHERE id=?').bind(...campos, id).run();
    if (!r.meta.changes) throw new Erro(404, 'Livro não encontrado.');
  } else {
    let s = slug(titulo), n = 1;
    while (await db.prepare('SELECT 1 FROM livros WHERE slug=?').bind(s).first()) s = `${slug(titulo)}-${++n}`;
    const r = await db.prepare('INSERT INTO livros(slug,titulo,autor,paises,ano,temas,sinopse,trecho,comprar,capa,cor,lido,ativo,nota) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(s, ...campos).run();
    id = r.meta.last_row_id;
  }
  await db.batch([db.prepare('DELETE FROM livro_secao WHERE livro_id=?').bind(id),
    db.prepare('INSERT INTO livro_secao SELECT ?, id FROM secoes WHERE id IN (SELECT value FROM json_each(?))').bind(id, JSON.stringify(Array.isArray(c.secoes) ? c.secoes : []))]);
  if (typeof c.capaDados === 'string') {
    const m = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(c.capaDados);
    if (!m || m[2].length > 900000) throw new Erro(400, 'Imagem de capa inválida ou grande demais.');
    const bytes = Uint8Array.from(atob(m[2]), (x) => x.charCodeAt(0));
    await db.batch([db.prepare('INSERT OR REPLACE INTO capas VALUES(?,?,?)').bind(id, m[1], bytes.buffer),
      db.prepare('UPDATE livros SET capa=? WHERE id=?').bind(`capa/${id}?v=${Date.now()}`, id)]);
  }
  return { id };
}

async function admin(req, env, rota, corpo) {
  const db = env.DB, met = req.method, [area, id] = rota;
  if (area === 'dados' && met === 'GET') return catalogo(db, true);
  if (area === 'trafego' && met === 'GET') return trafego(db, Number(new URL(req.url).searchParams.get('dias')));
  if (area === 'livros') {
    if (met === 'POST') return salvarLivro(db, null, corpo);
    if (met === 'PUT' && Number(id)) return salvarLivro(db, Number(id), corpo);
    if (met === 'DELETE' && Number(id)) {
      await db.batch(['livro_secao', 'curtidas', 'capas'].map((t) => db.prepare(`DELETE FROM ${t} WHERE livro_id=?`).bind(Number(id))).concat(db.prepare('DELETE FROM livros WHERE id=?').bind(Number(id))));
      return { ok: true };
    }
  }
  if (area === 'secoes') {
    if (met === 'DELETE' && id) { await db.batch([db.prepare('DELETE FROM livro_secao WHERE secao_id=?').bind(id), db.prepare('DELETE FROM secoes WHERE id=?').bind(id)]); return { ok: true }; }
    const nome = texto(corpo?.nome, 80);
    if (!nome) throw new Erro(400, 'Dê um nome à seção.');
    if (met === 'PUT' && id) {
      await db.prepare('UPDATE secoes SET nome=?,descricao=?,ordem=? WHERE id=?').bind(nome, texto(corpo.descricao, 200), numero(corpo.ordem) ?? 0, id).run();
      if (Array.isArray(corpo.livros)) await db.batch([db.prepare('DELETE FROM livro_secao WHERE secao_id=?').bind(id), db.prepare('INSERT INTO livro_secao SELECT id, ? FROM livros WHERE id IN (SELECT value FROM json_each(?))').bind(id, JSON.stringify(corpo.livros))]);
      return { id };
    }
    if (met === 'POST') {
      let s = slug(nome), n = 1; while (await db.prepare('SELECT 1 FROM secoes WHERE id=?').bind(s).first()) s = `${slug(nome)}-${++n}`;
      await db.prepare('INSERT INTO secoes VALUES(?,?,?,(SELECT COALESCE(MAX(ordem),0)+1 FROM secoes))').bind(s, nome, texto(corpo.descricao, 200)).run();
      return { id: s };
    }
  }
  if (area === 'config' && met === 'PUT') { await db.prepare(`INSERT OR REPLACE INTO config VALUES('paginas',?)`).bind(String(numero(corpo.paginas) ?? 0)).run(); return { ok: true }; }
  throw new Erro(404, 'Não encontrado.');
}

async function api(req, env, partes) {
  const db = env.DB, met = req.method;
  let corpo = {};
  if (met !== 'GET' && met !== 'DELETE') {
    if (!/^application\/json/.test(req.headers.get('content-type') || '')) throw new Erro(415, 'Envie JSON.');
    try { corpo = await req.json(); } catch { throw new Erro(400, 'JSON inválido.'); }
    if (!corpo || typeof corpo !== 'object') throw new Erro(400, 'JSON inválido.');
  }
  if (met !== 'GET') { // só o próprio site pode gravar
    const o = req.headers.get('origin');
    if (o && o !== new URL(req.url).origin) throw new Erro(403, 'Origem não permitida.');
  }
  const [a, ...resto] = partes;
  if (a === 'livros' && met === 'GET') return json(await catalogo(db, false));
  if (a === 'curtir' && met === 'POST') {
    const v = String(corpo.visitante || ''), id = Number(corpo.livro);
    if (!/^[\w-]{16,64}$/.test(v) || !Number.isInteger(id)) throw new Erro(400, 'Curtida inválida.');
    if (corpo.ligado) await db.prepare('INSERT OR IGNORE INTO curtidas(livro_id,visitante) SELECT id, ? FROM livros WHERE id=? AND ativo=1').bind(v, id).run();
    else await db.prepare('DELETE FROM curtidas WHERE livro_id=? AND visitante=?').bind(id, v).run();
    return json(await db.prepare('SELECT COUNT(*) curtidas FROM curtidas WHERE livro_id=?').bind(id).first());
  }
  if (a === 'evento' && met === 'POST') { await registrar(req, env, corpo); return new Response(null, { status: 204 }); }
  if (a === 'admin') {
    if (resto[0] === 'entrar' && met === 'POST') return entrar(req, env, corpo);
    if (resto[0] === 'sair' && met === 'POST') return json({ ok: true }, 200, { 'set-cookie': biscoito(req, '', 0) });
    if (!(await ehAdmin(req, env))) throw new Erro(401, 'Entre com a senha do administrador.');
    return json(await admin(req, env, resto, corpo));
  }
  throw new Erro(404, 'Não encontrado.');
}

async function pagina(req, env, livro) {
  const u = new URL(req.url);
  const base = await env.ASSETS.fetch(new Request(u.origin + '/'));
  let rw = new HTMLRewriter().on('head', { element(e) { e.prepend('<base href="/">', { html: true }); } });
  if (livro) { // prévia com capa e título ao compartilhar no WhatsApp, Instagram etc.
    const t = `${livro.titulo}, de ${livro.autor} | Leituras do Thilfa`;
    const metas = { 'og:title': t, 'og:description': livro.sinopse.slice(0, 200), 'og:type': 'book', 'og:url': `${u.origin}/livro/${livro.slug}`, 'og:image': livro.capa ? new URL(livro.capa, u.origin + '/').href : '' };
    rw = rw.on('title', { element(e) { e.setInnerContent(t); } })
      .on('meta[name="description"]', { element(e) { e.setAttribute('content', metas['og:description']); } })
      .on('meta[property^="og:"]', { element(e) { const k = e.getAttribute('property'); if (metas[k]) e.setAttribute('content', metas[k]); } });
  }
  const r = rw.transform(base);
  return new Response(r.body, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url), partes = u.pathname.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return ''; } });
    try {
      await (pronto ||= preparar(env.DB).catch((e) => { pronto = null; throw e; }));
      if (partes[0] === 'api') return await api(req, env, partes.slice(1));
      if (partes[0] === 'capa') {
        const c = await env.DB.prepare('SELECT tipo,dados FROM capas WHERE livro_id=?').bind(Number(partes[1]) || 0).first();
        return c ? new Response(new Uint8Array(c.dados), { headers: { 'content-type': c.tipo, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } }) : new Response('Capa não encontrada', { status: 404 });
      }
      if (partes[0] === 'livro') {
        const l = await env.DB.prepare('SELECT * FROM livros WHERE slug=? AND ativo=1').bind(partes[1] || '').first();
        return l ? await pagina(req, env, l) : Response.redirect(u.origin + '/', 302);
      }
      if (partes[0] === 'admin') return await pagina(req, env);
      if (u.pathname === '/sitemap.xml') {
        const { results } = await env.DB.prepare('SELECT slug FROM livros WHERE ativo=1').all();
        return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${u.origin}/</loc></url>${results.map((l) => `<url><loc>${u.origin}/livro/${l.slug}</loc></url>`).join('')}</urlset>`, { headers: { 'content-type': 'application/xml' } });
      }
      return env.ASSETS.fetch(req);
    } catch (e) {
      if (!(e instanceof Erro)) console.error(e);
      return json({ erro: e instanceof Erro ? e.message : 'Algo deu errado no servidor.' }, e.status || 500);
    }
  },
};
