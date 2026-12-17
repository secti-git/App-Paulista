import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, CalendarDays, Check, ExternalLink, Eye, EyeOff, LayoutGrid, LockKeyhole, LogOut, Pencil, Plus, Search, Settings, Trash2, Upload, X } from 'lucide-react';
import { api } from '../services/api';
import { useContent } from '../content/ContentContext';
import { categories, serviceIcons } from '../data';
import { getHeroSlides, MAX_HERO_SLIDES } from '../config/heroBanners';
import './admin.css';
import { eventCategories } from '../config/agenda';
import { rankServices } from '../config/serviceRanking';
import ServiceAnalytics from './ServiceAnalytics';

const sections = [
  { key: 'services', label: 'Cards de serviços', singular: 'card', icon: LayoutGrid },
  { key: 'highlights', label: 'Eventos e campanhas', singular: 'evento ou campanha', icon: CalendarDays },
];
const iconLabels = { Stethoscope: 'Saúde', FileCheck2: 'Documentos', GraduationCap: 'Qualificação', Headphones: 'Atendimento', Building2: 'Serviços municipais', Laptop: 'Sistema digital', WalletCards: 'Finanças', BookOpen: 'Educação' };

function ImageField({ label, help, value = '', onChange, onError, onUpload }) {
  const [busy, setBusy] = useState(false);
  async function upload(event) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) { onError('A imagem deve ter até 4 MB.'); input.value = ''; return; }
    setBusy(true); onUpload(1); onError('');
    try {
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
        reader.readAsDataURL(file);
      });
      const result = await api('/api/admin/uploads', { method: 'POST', body: { data } });
      onChange(result.url);
    } catch (error) { onError(error.message); }
    finally { setBusy(false); onUpload(-1); input.value = ''; }
  }
  return (
    <div className="admin-image-field">
      <label>{label}<input value={value} onChange={(event) => onChange(event.target.value)} placeholder="Endereço da imagem ou envie um arquivo" disabled={busy} /></label>
      {help && <p className="admin-image-help">{help}</p>}
      <label className={`admin-upload${busy ? ' is-busy' : ''}`}><Upload aria-hidden="true" />{busy ? 'Enviando...' : 'Enviar imagem'}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={upload} disabled={busy} /></label>
      {value && <img src={value} alt={`Prévia: ${label}`} className="admin-image-preview" />}
      <small>PNG, JPG, WebP ou GIF. Até 4 MB.</small>
    </div>
  );
}

function Login({ onLogin, initialMessage = '' }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try { onLogin(await api('/api/auth/login', { method: 'POST', body: { username, password } })); }
    catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  return (
    <main className="admin-login">
      <div className="admin-login-card">
        <a href="/" className="admin-brand"><img src="/images/LogoPaulista.png" alt="Prefeitura Municipal do Paulista" /></a>
        <span className="admin-eyebrow"><LockKeyhole aria-hidden="true" /> Área administrativa</span>
        <h1>Bem-vindo de volta</h1><p>Entre com sua conta do Active Directory para cuidar dos conteúdos do Portal do Paulista.</p>
        {initialMessage && <p className="admin-notice" role="status">{initialMessage}</p>}
        <form onSubmit={submit}>
          <label>Usuário ou e-mail<input type="text" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required maxLength={256} autoFocus /></label>
          <label>Senha<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required maxLength={256} /></label>
          {error && <p className="admin-error" role="alert">{error}</p>}
          <button className="admin-button primary" disabled={busy}>{busy ? 'Entrando...' : 'Entrar no painel'}</button>
        </form>
        <a href="/" className="admin-back"><ArrowLeft aria-hidden="true" /> Voltar ao site</a>
      </div>
    </main>
  );
}

function Editor({ collection, item, onSave, onCancel, onSessionExpired }) {
  const { departments, highlights } = useContent();
  const agendaCategories = [...new Set([...eventCategories, ...highlights.map((entry) => entry.category).filter(Boolean)])];
  const [draft, setDraft] = useState(() => item ? { ...item, active: item.active !== false, popular: !!item.popular, urlExterna: !!item.urlExterna, whiteBackground: !!item.whiteBackground } : {
    name: '', title: '', description: '', summary: '', category: collection === 'highlights' ? 'Cultura' : 'Cidadão', categories: ['Cidadão'], url: '', image: '', imageMobile: '',
    active: true, popular: true, urlExterna: true, imageFit: 'cover', iconName: 'Building2', type: 'event',
    date: new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }), action: 'Saiba mais',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploads, setUploads] = useState(0);
  const formRef = useRef(null);
  const service = collection === 'services';
  const news = collection === 'news';
  const set = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const field = (key, label, options = {}) => <label>{label}<input value={draft[key] || ''} onChange={(event) => set(key, event.target.value)} maxLength={key === 'name' ? 180 : key === 'title' ? 300 : 2048} {...options} /></label>;
  const image = (key, label) => <ImageField label={label} value={draft[key]} onChange={(value) => set(key, value)} onError={setError} onUpload={(delta) => setUploads((count) => count + delta)} />;

  useEffect(() => { formRef.current?.querySelector('input')?.focus(); }, []);
  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      await api(`/api/admin/${collection}${item ? `/${item.id}` : ''}`, { method: item ? 'PUT' : 'POST', body: draft });
      await onSave();
    } catch (failure) { if (failure.status === 401) onSessionExpired(); else setError(failure.message); }
    finally { setBusy(false); }
  }
  return (
    <section className="admin-editor">
      <div className="admin-section-title"><div><span className="admin-eyebrow">{item ? 'Editar conteúdo' : 'Novo conteúdo'}</span><h2>{item ? (item.name || item.title) : `Adicionar ${sections.find((section) => section.key === collection).singular}`}</h2></div><button type="button" className="admin-icon-button" onClick={onCancel} aria-label="Fechar edição" disabled={busy}><X /></button></div>
      <form onSubmit={submit} ref={formRef}>
        <fieldset disabled={busy}>
          <div className="admin-form-grid">
            {field(service ? 'name' : 'title', service ? 'Nome do serviço' : 'Título', { required: true })}
            {service ? <fieldset className="admin-service-categories"><legend>Categorias do serviço</legend>{categories.map(({ name }) => <label className="admin-checkbox" key={name}><input type="checkbox" checked={(draft.categories || [draft.category]).includes(name)} onChange={(event) => set('categories', event.target.checked ? [...(draft.categories || [draft.category]), name] : (draft.categories || [draft.category]).filter((category) => category !== name))} />{name}</label>)}</fieldset> : <label>Categoria<input list="agenda-category-options" value={draft.category || ''} required maxLength={100} placeholder="Selecione ou digite uma categoria" onChange={(event) => set('category', event.target.value)} /><datalist id="agenda-category-options">{agendaCategories.map((name) => <option key={name} value={name} />)}</datalist><small>Escolha uma sugestão ou digite uma nova categoria.</small></label>}
            {service && <label>Secretaria responsável<select aria-label="Secretaria responsável" value={draft.department || ''} onChange={(event) => set('department', event.target.value)}><option value="">Sem secretaria vinculada</option>{departments.map(({ id, name }) => <option key={id} value={name}>{name}</option>)}</select></label>}
            {service && <label>Apresentação do card<select aria-label="Apresentação do card" value={draft.provider || ''} onChange={(event) => set('provider', event.target.value)}><option value="">Capa cadastrada (nome quando não houver imagem)</option><option value="aprova">Aprova · somente nome do serviço</option></select></label>}
            <label className="admin-full">{news ? 'Resumo da notícia' : 'Descrição'}<textarea value={draft[news ? 'summary' : 'description'] || ''} onChange={(event) => set(news ? 'summary' : 'description', event.target.value)} rows={4} maxLength={4000} /></label>
            {field('url', service ? 'Link oficial do serviço' : 'Link da publicação', { required: true, placeholder: 'https://...' })}
            {!service && field('date', news ? 'Data da notícia' : draft.type === 'event' ? 'Data de início do evento' : 'Data da campanha (opcional)', { type: 'date', required: news || draft.type === 'event' })}
            {!service && !news && <label>Tipo<select aria-label="Tipo" value={draft.type} onChange={(event) => set('type', event.target.value)}><option value="campaign">Campanha</option><option value="event">Evento</option></select></label>}
            {!service && !news && draft.type === 'event' && <>
              {field('endDate', 'Data de término (opcional)', { type: 'date', min: draft.date })}
              {field('time', 'Horário de início', { type: 'time' })}
              {field('endTime', 'Horário de término (opcional)', { type: 'time' })}
              {field('place', 'Local do evento', { placeholder: 'Ex.: Praça João Pessoa' })}
              {field('address', 'Endereço (opcional)')}
              <label className="admin-checkbox"><input type="checkbox" checked={!!draft.free} onChange={(event) => set('free', event.target.checked)} />Entrada gratuita</label>
            </>}
            {!service && !news && field('action', 'Texto do botão', { placeholder: 'Saiba mais' })}
          </div>
          <div className="admin-form-grid admin-art-fields">
            {image('image', service ? 'Capa do card para computador' : 'Imagem da publicação')}
            {service && image('imageMobile', 'Imagem para celular · 7:10 (opcional)')}
          </div>
          {(service || news) && field(news ? 'alt' : 'imageAlt', 'Descrição da imagem para acessibilidade')}
          {service && <details className="admin-advanced"><summary>Mais opções do card</summary><div className="admin-form-grid">
            <label>Enquadramento<select value={draft.imageFit || 'cover'} onChange={(event) => set('imageFit', event.target.value)}><option value="cover">Preencher a área</option><option value="contain">Exibir a imagem inteira</option></select></label>
            <label>Ícone quando não houver imagem<select value={draft.iconName || 'Building2'} onChange={(event) => set('iconName', event.target.value)}>{Object.keys(serviceIcons).map((key) => <option key={key} value={key}>{iconLabels[key]}</option>)}</select></label>
            {field('keywords', 'Palavras para a busca')}
            {field('imagePosition', 'Posição da imagem', { placeholder: 'center' })}
            {image('imageOverlay', 'Mascote ou logo sobre o fundo (opcional)')}
          </div><label className="admin-checkbox"><input type="checkbox" checked={!!draft.whiteBackground} onChange={(event) => set('whiteBackground', event.target.checked)} /> Fundo branco</label></details>}
          <div className="admin-options">
            <label className="admin-checkbox"><input type="checkbox" checked={draft.active !== false} onChange={(event) => set('active', event.target.checked)} /> Publicado no site</label>
            {!service && !news && <label className="admin-checkbox"><input type="checkbox" checked={!!draft.imageOnly} onChange={(event) => set('imageOnly', event.target.checked)} /> Exibir somente a imagem</label>}
            {service && <label className="admin-checkbox"><input type="checkbox" checked={!!draft.urlExterna} onChange={(event) => set('urlExterna', event.target.checked)} /> Abrir em nova aba</label>}
          </div>
        </fieldset>
        {error && <p className="admin-error" role="alert">{error}</p>}
        <div className="admin-form-actions"><button className="admin-button primary" disabled={busy || uploads > 0}><Check aria-hidden="true" />{busy ? 'Salvando...' : uploads ? 'Enviando imagem...' : 'Salvar alterações'}</button><button className="admin-button" type="button" onClick={onCancel} disabled={busy}>Cancelar</button></div>
      </form>
    </section>
  );
}

function HeroForm({ hero, onSaved, onSessionExpired }) {
  const [draft, setDraft] = useState(() => ({ carouselEnabled: !!hero?.carouselEnabled, slides: getHeroSlides(hero).map((slide) => ({ ...slide })) }));
  const [busy, setBusy] = useState(false);
  const [uploads, setUploads] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const reportError = (message) => { setError(message); setNotice(''); };
  function updateSlide(id, key, value) {
    setDraft((current) => ({ ...current, slides: current.slides.map((slide) => slide.id === id ? { ...slide, [key]: value } : slide) }));
    setNotice('');
  }
  function moveSlide(index, direction) {
    setDraft((current) => {
      const slides = [...current.slides];
      [slides[index], slides[index + direction]] = [slides[index + direction], slides[index]];
      return { ...current, slides };
    });
    setNotice('');
  }
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      await api('/api/admin/hero', { method: 'PUT', body: draft });
      await onSaved();
      setNotice(draft.carouselEnabled ? 'Carrossel salvo. Os banners e seus links já estão disponíveis no site.' : 'Banner salvo. O primeiro banner será exibido no site.');
    } catch (failure) { if (failure.status === 401) onSessionExpired(); else setError(failure.message); }
    finally { setBusy(false); }
  }
  return <section className="admin-editor admin-hero-editor">
    <h2>Banners do Hero</h2>
    <p className="admin-description">Cadastre as imagens que aparecem acima dos botões e da busca. Ative o carrossel para exibir vários banners, cada um com seu próprio link.</p>
    <form onSubmit={submit}>
      <fieldset disabled={busy}>
        <div className="admin-carousel-option">
          <label className="admin-checkbox"><input type="checkbox" role="switch" checked={draft.carouselEnabled} disabled={uploads > 0} onChange={(event) => { setDraft((current) => ({ ...current, carouselEnabled: event.target.checked })); setNotice(''); }} aria-describedby="hero-carousel-help" />Ativar carrossel</label>
          <p id="hero-carousel-help">{draft.carouselEnabled ? 'Os banners alternam a cada 3 segundos. Cadastre o link que será aberto ao clicar em cada imagem.' : 'O site exibe apenas o primeiro banner. Os demais ficam guardados para quando o carrossel for ativado.'}</p>
        </div>
        {(draft.carouselEnabled ? draft.slides : draft.slides.slice(0, 1)).map((slide, index) => <section className="admin-hero-slide" key={slide.id} aria-label={`Banner ${index + 1}`}>
          <div className="admin-hero-slide-heading">
            <h3>Banner {index + 1}</h3>
            {draft.carouselEnabled && <div className="admin-item-actions">
              <button type="button" className="admin-icon-button" aria-label={`Mover banner ${index + 1} para cima`} disabled={uploads > 0 || index === 0} onClick={() => moveSlide(index, -1)}><ArrowUp aria-hidden="true" /></button>
              <button type="button" className="admin-icon-button" aria-label={`Mover banner ${index + 1} para baixo`} disabled={uploads > 0 || index === draft.slides.length - 1} onClick={() => moveSlide(index, 1)}><ArrowDown aria-hidden="true" /></button>
              <button type="button" className="admin-icon-button danger" aria-label={`Remover banner ${index + 1}`} disabled={uploads > 0 || draft.slides.length === 1} onClick={() => { setDraft((current) => ({ ...current, slides: current.slides.filter((entry) => entry.id !== slide.id) })); setNotice(''); }}><Trash2 aria-hidden="true" /></button>
            </div>}
          </div>
          <div className="admin-form-grid">
            {[['desktop', 'Desktop', '16:5', '1920 × 600 px'], ['mobile', 'Mobile', '4:5', '1080 × 1350 px']].map(([key, label, ratio, size]) => <div key={key} className={`admin-hero-${key}`}>
              <ImageField label={`Banner ${label}`} help={`Proporção ${ratio}. Tamanho recomendado: ${size}.`} value={slide[key]} onChange={(value) => updateSlide(slide.id, key, value)} onError={reportError} onUpload={(delta) => setUploads((count) => count + delta)} />
              <label>Descrição do banner {label}<input value={slide[`${key}Alt`] || ''} maxLength={300} onChange={(event) => updateSlide(slide.id, `${key}Alt`, event.target.value)} /></label>
              {slide[key] && <button type="button" className="admin-button" disabled={uploads > 0} onClick={() => updateSlide(slide.id, key, '')}>Remover imagem {label}</button>}
            </div>)}
          </div>
          <label className="admin-hero-link">Link de destino do banner<input value={slide.url || ''} maxLength={2048} placeholder="https://... ou /pagina" required={draft.carouselEnabled} onChange={(event) => updateSlide(slide.id, 'url', event.target.value)} /><span>Ao clicar na imagem, o visitante será direcionado para este endereço.</span></label>
        </section>)}
        {draft.carouselEnabled && <button type="button" className="admin-button" disabled={uploads > 0 || draft.slides.length >= MAX_HERO_SLIDES} onClick={() => {
          const id = globalThis.crypto?.randomUUID?.() || `banner-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
          setDraft((current) => ({ ...current, slides: [...current.slides, { id, desktop: '', mobile: '', desktopAlt: '', mobileAlt: '', url: '' }] }));
          setNotice('');
        }}><Plus aria-hidden="true" />Adicionar banner ({draft.slides.length}/{MAX_HERO_SLIDES})</button>}
      </fieldset>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      <div className="admin-form-actions"><button className="admin-button primary" disabled={busy || uploads > 0}><Check aria-hidden="true" />{busy ? 'Salvando...' : uploads ? 'Enviando imagem...' : 'Salvar banners'}</button></div>
    </form>
  </section>;
}

function PasswordForm({ onChanged, onSessionExpired }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault(); setError('');
    if (password !== confirmation) { setError('A confirmação não corresponde à nova senha.'); return; }
    setBusy(true);
    try { await api('/api/auth/password', { method: 'PUT', body: { currentPassword, password } }); onChanged(); }
    catch (failure) { if (failure.status === 401) onSessionExpired(); else setError(failure.message); }
    finally { setBusy(false); }
  }
  return <section className="admin-editor admin-password"><h2>Alterar senha</h2><p>Use pelo menos 12 caracteres. Após salvar, entre novamente com a nova senha.</p><form onSubmit={submit}>
    <label>Senha atual<input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" required maxLength={256} /></label>
    <label>Nova senha<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" required minLength={12} maxLength={256} /></label>
    <label>Confirmar nova senha<input type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="new-password" required minLength={12} maxLength={256} /></label>
    {error && <p className="admin-error" role="alert">{error}</p>}<button className="admin-button primary" disabled={busy}>{busy ? 'Salvando...' : 'Salvar nova senha'}</button>
  </form></section>;
}

function DeleteDialog({ item, onCancel, onConfirm, busy }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className="admin-dialog" onCancel={(event) => { event.preventDefault(); if (!busy) onCancel(); }}>
    <h2>Excluir conteúdo?</h2><p>“{item.name || item.title}” será removido do painel e do site.</p><div className="admin-form-actions"><button autoFocus className="admin-button" onClick={onCancel} disabled={busy}>Cancelar</button><button className="admin-button danger" onClick={onConfirm} disabled={busy}>{busy ? 'Excluindo...' : 'Excluir'}</button></div>
  </dialog>;
}

export default function AdminApp() {
  const { refresh } = useContent();
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [connectionError, setConnectionError] = useState('');
  const [content, setContent] = useState(null);
  const [section, setSection] = useState('services');
  const [editing, setEditing] = useState(undefined);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [loginMessage, setLoginMessage] = useState('');
  const expire = () => { setUser(null); setContent(null); setEditing(undefined); setDeleting(null); setLoginMessage('Sua sessão expirou. Entre novamente.'); };
  async function checkSession() {
    setChecking(true); setConnectionError('');
    try { const result = await api('/api/auth/session'); setUser(result.user); }
    catch (failure) { setConnectionError(failure.message); }
    finally { setChecking(false); }
  }
  useEffect(() => { document.title = 'Administração · Portal do Paulista'; checkSession(); }, []);
  async function load() {
    const result = await api('/api/admin/content'); setContent(result);
  }
  useEffect(() => {
    if (user) { setContent(null); setError(''); setEditing(undefined); setSection('services'); load().catch((failure) => failure.status === 401 ? expire() : setError(failure.message)); }
  }, [user]);
  useEffect(() => {
    if (!user) return;
    const update = () => { if (!document.hidden) load().catch((failure) => failure.status === 401 ? expire() : setError(failure.message)); };
    const timer = window.setInterval(update, 60_000);
    window.addEventListener('focus', update);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', update); };
  }, [user]);
  async function saved() {
    setEditing(undefined); setNotice('Conteúdo salvo.');
    await load(); await refresh().catch(() => {});
  }
  async function mutate(path, method, body, message) {
    setBusy(true); setError(''); setNotice('');
    try { await api(path, { method, body }); setDeleting(null); setNotice(message); await load(); await refresh().catch(() => {}); }
    catch (failure) { if (failure.status === 401) expire(); else setError(failure.message); setDeleting(null); }
    finally { setBusy(false); }
  }
  async function logout() {
    setBusy(true);
    try { await api('/api/auth/logout', { method: 'POST' }); setUser(null); setContent(null); setLoginMessage(''); }
    catch (failure) { if (failure.status === 401) expire(); else setError(failure.message); }
    finally { setBusy(false); }
  }
  if (checking) return <main className="admin-login"><p role="status">Carregando administração...</p></main>;
  if (connectionError) return <main className="admin-login"><div className="admin-login-card"><h1>Não foi possível conectar</h1><p role="alert">{connectionError}</p><button className="admin-button primary" onClick={checkSession}>Tentar novamente</button><a href="/" className="admin-back">Voltar ao site</a></div></main>;
  if (!user) return <Login onLogin={setUser} initialMessage={loginMessage} />;
  const current = sections.find((item) => item.key === section);
  const items = Array.isArray(content?.[section]) ? (section === 'services' ? rankServices(content[section]) : content[section]) : [];
  const filtered = items.filter((item) => `${item.name || item.title} ${item.category}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')));
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <a className="admin-brand" href="/"><img src="/images/LogoPaulista.png" alt="Prefeitura Municipal do Paulista" /></a><span className="admin-eyebrow">Gestão de conteúdo</span>
        <nav aria-label="Administração">{sections.map(({ key, label, icon: Icon }) => <button key={key} className={section === key ? 'active' : ''} aria-current={section === key ? 'page' : undefined} onClick={() => { setSection(key); setEditing(undefined); setQuery(''); setNotice(''); setError(''); }}><Icon aria-hidden="true" />{label}<span>{content?.[key]?.length ?? '—'}</span></button>)}<button className={section === 'hero' ? 'active' : ''} aria-current={section === 'hero' ? 'page' : undefined} onClick={() => { setSection('hero'); setEditing(undefined); setNotice(''); setError(''); }}><Upload aria-hidden="true" />Banners do Hero</button>{user.provider !== 'ldap' && <button className={section === 'settings' ? 'active' : ''} onClick={() => { setSection('settings'); setEditing(undefined); }}><Settings aria-hidden="true" />Alterar senha</button>}</nav>
        <a className="admin-view-site" href="/" target="_blank" rel="noopener noreferrer">Ver site<ExternalLink aria-hidden="true" /></a>
        <div className="admin-user"><small>Conectado como</small><strong>{user.name || user.email}</strong><button onClick={logout} disabled={busy}><LogOut aria-hidden="true" /> Sair</button></div>
      </aside>
      <main className="admin-main">
        <header className="admin-topbar"><div><span className="admin-eyebrow">Portal do Paulista</span><h1>{current?.label || (section === 'hero' ? 'Banners do Hero' : 'Minha conta')}</h1></div><span className="admin-secure"><LockKeyhole aria-hidden="true" /> Acesso restrito</span></header>
        {error && <p className="admin-error" role="alert">{error} {!content && <button onClick={() => load().then(() => setError('')).catch((failure) => setError(failure.message))}>Tentar novamente</button>}</p>}
        {notice && <p className="admin-notice" role="status"><Check aria-hidden="true" />{notice}</p>}
        {section === 'settings' ? <PasswordForm onSessionExpired={expire} onChanged={() => { setUser(null); setLoginMessage('Senha alterada. Entre novamente com a nova senha.'); }} /> : section === 'hero' ? (content ? <HeroForm hero={content.hero} onSaved={async () => { await load(); await refresh(); }} onSessionExpired={expire} /> : <p role="status">Carregando banners...</p>) : editing !== undefined ? <Editor key={`${section}-${editing?.id || 'new'}`} collection={section} item={editing} onCancel={() => setEditing(undefined)} onSave={saved} onSessionExpired={expire} /> : !content ? <p role="status">Carregando conteúdos...</p> : <>
          <p className="admin-description">Organize o que aparece no site. As alterações salvas ficam disponíveis para os visitantes.</p>
          {section === 'services' && <ServiceAnalytics services={content.services} startedAt={content.serviceAccessStartedAt} onRefresh={() => load().catch((failure) => failure.status === 401 ? expire() : setError(failure.message))} />}
          <div className="admin-toolbar"><label className="admin-search"><Search aria-hidden="true" /><span className="sr-only">Buscar conteúdos</span><input placeholder="Buscar por nome ou categoria" value={query} onChange={(event) => setQuery(event.target.value)} /></label><button className="admin-button primary" onClick={() => { setEditing(null); setNotice(''); }}><Plus aria-hidden="true" />Adicionar {current.singular}</button></div>
          <div className={`admin-list${section === 'services' ? ' admin-service-list' : ''}`}>{filtered.length ? filtered.map((item) => {
            const index = items.findIndex((entry) => entry.id === item.id);
            return <article className="admin-item" key={item.id}>
              <div className="admin-thumb">{item.image ? <><img src={item.image} alt="" loading="lazy" />{item.imageOverlay && <img className="admin-thumb-overlay" src={item.imageOverlay} alt="" loading="lazy" />}</> : <LayoutGrid aria-hidden="true" />}</div>
              <div className="admin-item-copy"><div className="admin-item-meta"><span className={`admin-status ${item.active === false ? 'draft' : ''}`}>{item.active === false ? 'Rascunho' : 'Publicado'}</span>{section === 'highlights' && <small>{item.type === 'event' ? 'Evento' : 'Campanha'}</small>}{section === 'services' && <span className="admin-access-count">{(item.accessCount || 0).toLocaleString('pt-BR')} {(item.accessCount || 0) === 1 ? 'acesso' : 'acessos'}</span>}</div><h2>{item.name || item.title}</h2><p>{item.categories?.join(' · ') || item.category || 'Sem categoria'}</p></div>
              <div className="admin-item-actions">{section !== 'services' && <><button className="admin-icon-button" aria-label={`Mover ${item.name || item.title} para cima`} title="Mover para cima" disabled={busy || index === 0 || !!query} onClick={() => mutate(`/api/admin/${section}/${item.id}/move`, 'POST', { direction: 'up' }, 'Ordem atualizada.')}><ArrowUp /></button><button className="admin-icon-button" aria-label={`Mover ${item.name || item.title} para baixo`} title="Mover para baixo" disabled={busy || index === items.length - 1 || !!query} onClick={() => mutate(`/api/admin/${section}/${item.id}/move`, 'POST', { direction: 'down' }, 'Ordem atualizada.')}><ArrowDown /></button></>}<button className="admin-icon-button" aria-label={`${item.active === false ? 'Publicar' : 'Ocultar'} ${item.name || item.title}`} title={item.active === false ? 'Publicar' : 'Ocultar'} disabled={busy} onClick={() => mutate(`/api/admin/${section}/${item.id}`, 'PUT', { ...item, active: item.active === false }, 'Publicação atualizada.')}>{item.active === false ? <EyeOff /> : <Eye />}</button><button className="admin-button" disabled={busy} onClick={() => { setEditing(item); setNotice(''); }}><Pencil aria-hidden="true" />Editar</button><button className="admin-icon-button danger" aria-label={`Excluir ${item.name || item.title}`} title="Excluir" disabled={busy} onClick={() => setDeleting(item)}><Trash2 /></button></div>
            </article>;
          }) : <div className="admin-empty"><LayoutGrid aria-hidden="true" /><h2>{query ? 'Nenhum resultado encontrado' : 'Nenhum conteúdo cadastrado'}</h2><p>{query ? 'Tente outro nome ou categoria.' : 'Use o botão acima para adicionar o primeiro item.'}</p></div>}</div>
        </>}
      </main>
      {deleting && <DeleteDialog item={deleting} busy={busy} onCancel={() => setDeleting(null)} onConfirm={() => mutate(`/api/admin/${section}/${deleting.id}`, 'DELETE', undefined, 'Conteúdo excluído.')} />}
    </div>
  );
}
