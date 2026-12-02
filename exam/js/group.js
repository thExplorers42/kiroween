// Group sitting client: one shared room over /api/room, polled every ~1.5 s.
// The server clock is the only clock; this file maps server state onto the painted scenes.
const API = 'api/room';
const POLL_MS = 1500;
const OUT_LINES = {
  spoiled: n => `Candidate ${n} has spoiled their paper.`,
  spoke: n => `Candidate ${n} spoke to the invigilator. Their seat is empty.`,
  left: n => `Candidate ${n} has left the room.`,
  timeout: n => `Candidate ${n} ran out of time.`,
  failed: n => `Candidate ${n} answered. Their seat is empty.`,
  passed: n => `Candidate ${n} answered, and walked out.`,
};

async function call(method, body, query = '') {
  const r = await fetch(API + query, {
    method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, cache: 'no-store',
  });
  let data = {};
  try { data = await r.json(); } catch { /* empty */ }
  if (!r.ok) { const e = new Error(data.message || 'The room did not answer.'); e.code = data.error; e.status = r.status; throw e; }
  return data;
}

export class GroupClient {
  constructor(ui) {
    this.ui = ui; this.code = null; this.token = null; this.seat = null;
    this.state = null; this.phase = null; this.offset = 0;
    this.seenMsg = 0; this.seenEvt = 0; this.timer = null; this.busy = false;
    this.playedBriefing = false; this.playedReturn = false; this.noteShown = false; this.watching = false;
    this.lensSeat = null; this.endedShown = false;
  }
  key(code) { return 'exam.seat.' + code; }
  remember() { try { sessionStorage.setItem(this.key(this.code), JSON.stringify({ token: this.token, seat: this.seat })); } catch { /* ignore */ } }

  async create(minutes) {
    const d = await call('POST', { action: 'create', minutes });
    Object.assign(this, { code: d.code, token: d.token, seat: d.seat });
    this.remember();
    history.replaceState(null, '', location.pathname + '?room=' + d.code);
    this.apply(d.state);
  }
  async join(code) {
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(this.key(code)) || 'null'); } catch { /* ignore */ }
    if (saved?.token) { // rejoin after a refresh
      try {
        const d = await call('GET', null, `?code=${code}&token=${saved.token}`);
        if (d.state?.you) { Object.assign(this, { code, token: saved.token, seat: saved.seat }); this.apply(d.state); return; }
      } catch { /* fall through to a fresh join */ }
    }
    const d = await call('POST', { action: 'join', code });
    Object.assign(this, { code: d.code || code, token: d.token, seat: d.seat });
    this.remember(); this.apply(d.state);
  }
  async act(action, extra = {}, quiet = false) {
    try { const d = await call('POST', { action, code: this.code, token: this.token, ...extra }); this.apply(d.state); return d; }
    catch (e) { if (quiet) throw e; if (e.status === 429) this.ui.toast('Slow down.'); else if (e.code === 'not_started') this.ui.toast('The clock has not started yet.'); else if (e.status !== 409) this.ui.toast(e.message); throw e; }
  }

  /* ------------------------------------------------------------ entering the room */
  enter() {
    const { ui } = this;
    ui.st.mode = 'group'; ui.st.you = this.seat;
    document.body.classList.add('grouped');
    ui.buildRoom();
    ui.clock.src = () => this.clockNow();
    this.renderPresence();
    this.loop();
    this.route();
  }
  loop() {
    clearTimeout(this.timer);
    const tick = async () => {
      try {
        const d = await call('GET', null, `?code=${this.code}&token=${this.token}`);
        this.apply(d.state);
      } catch (e) { if (e.status === 404) { this.ui.toast('This room has closed.'); return; } }
      this.timer = setTimeout(tick, document.hidden ? POLL_MS * 3 : POLL_MS);
    };
    this.timer = setTimeout(tick, POLL_MS);
    clearInterval(this.pinger);
    this.pinger = setInterval(() => { if (!document.hidden) call('POST', { action: 'ping', code: this.code, token: this.token }).catch(() => {}); }, 10000);
  }
  clockNow() {
    const s = this.state; if (!s || !s.startAt) return 4800;
    const now = Date.now() + this.offset;
    if (now < s.startAt) return 4800;
    const D = s.endsAt - s.startAt;
    return Math.max(0, 4800 * (1 - (now - s.startAt) / D));
  }

  /* ------------------------------------------------------------ state from the server */
  apply(s) {
    if (!s) return;
    const prev = this.state; this.state = s;
    this.offset = s.now - Date.now();
    this.lensSeat = s.lensSeat ?? null;
    const you = s.you;
    if (you) { this.ui.st.lens = !!you.hasLens; }
    const phaseChanged = this.phase !== s.phase; this.phase = s.phase;
    if (this.pendingOut && (s.phase === 'sitting' || s.phase === 'return')) { const [a, x] = this.pendingOut; this.pendingOut = null; this.act(a, x).catch(() => {}); }
    if (!this.ui.st.scene) return; // still on the poster
    this.renderPresence();
    this.events(s, prev);
    this.messages(s);
    if (phaseChanged) this.route();
    else if (s.phase === 'lobby') this.lobby();
  }
  renderPresence() {
    const { st } = this.ui, s = this.state; if (!s) return;
    st.present = new Set(s.seats.map(x => x.seat));
    st.gone = {};
    for (const x of s.seats) if (x.status !== 'in') st.gone[x.seat] = x.status;
    if (st.scene === 'room') this.ui.renderSeats(); else this.ui.renderRoster();
  }
  events(s, prev) {
    const { ui } = this;
    for (const ev of s.events || []) {
      if (ev.id <= this.seenEvt) continue;
      this.seenEvt = ev.id;
      if (!prev) continue; // do not replay history on first load
      if (['spoiled', 'spoke', 'left', 'timeout', 'failed', 'passed'].includes(ev.kind) && ev.seat !== this.seat) {
        ui.A.stamp();
        this.sys(OUT_LINES[ev.kind](ev.seat));
        if (ui.st.scene === 'room') { delete ui.st.gone[ev.seat]; ui.seatEmpties(ev.seat, ev.kind === 'passed' ? 'left' : ev.kind, { announce: false }).catch(() => {}); }
      }
      if (ev.kind === 'lens') {
        if (ev.seat === this.seat) { ui.toast('The lens is yours now.'); ui.A.lensClink(); }
        this.sys(ev.seat === this.seat ? 'The lens passes to you.' : `The lens passes to Candidate ${ev.seat}.`);
        ui.renderActions(); ui.renderRoster();
      }
      if (ev.kind === 'join' && ev.seat !== this.seat) this.sys(`Candidate ${ev.seat} sits down.`);
    }
  }
  messages(s) {
    const { ui } = this, log = ui.$('log');
    for (const m of s.messages || []) {
      if (m.id <= this.seenMsg) continue;
      this.seenMsg = m.id;
      const row = document.createElement('div');
      const gone = s.seats.find(x => x.seat === m.seat)?.status !== 'in';
      row.className = 'm' + (m.seat === this.seat ? ' me' : '') + (gone ? ' gone' : '');
      const b = document.createElement('b'); b.textContent = m.seat === this.seat ? 'YOU' : String(m.seat);
      const t = document.createElement('span'); t.textContent = m.text;
      row.append(b, t); log.append(row);
      if (m.seat !== this.seat && ui.st.scene === 'paper') ui.setCap('Candidate ' + m.seat, m.text, { faceN: m.seat });
    }
    while (log.children.length > 80) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }
  sys(text) {
    const { ui } = this, log = ui.$('log');
    const row = document.createElement('div'); row.className = 'm sys'; row.textContent = text; log.append(row);
    log.scrollTop = log.scrollHeight;
    if (ui.st.scene === 'paper') ui.setCap('', text, { cls: 'thought' });
  }

  /* ------------------------------------------------------------ phases -> scenes */
  async route() {
    const { ui } = this, s = this.state; if (!s) return;
    const me = s.you;
    if (s.phase === 'lobby') return this.lobby();
    if (s.phase === 'briefing' && !this.playedBriefing) {
      this.playedBriefing = true; this.hideTalk(); this.inHall = true;
      ui.st.run = ui.S.newRun();
      try { await ui.hall({ run: ui.st.run, group: true }); } catch (e) { if (!(e instanceof ui.S.Aborted)) console.error(e); }
      // the door has closed; the shared clock starts when the server says so
      while (this.phase === 'briefing' && !ui.st.out) await new Promise(r => setTimeout(r, 300));
      this.inHall = false;
      if (!ui.st.out && (this.phase === 'sitting' || this.phase === 'return')) { this.sitting(); if (this.phase === 'return') this.route(); }
      return;
    }
    if (s.phase === 'sitting') { if (this.inHall) return; this.playedBriefing = true; this.sitting(); return; }
    if (s.phase === 'return' && !this.playedReturn && !this.inHall) {
      this.playedReturn = true; this.hideTalk();
      if (me?.status !== 'in') return; // spectators just watch the log
      ui.st.run = ui.S.newRun(); ui.st.confirm = null;
      try {
        ui.st.tool = null;
        const v = await ui.returnScene({ run: ui.st.run, group: true });
        await ui.answer(v, ui.st.run);
      } catch (e) { if (!(e instanceof ui.S.Aborted)) console.error(e); }
      return;
    }
    if (s.phase === 'ended' && !this.endedShown) {
      this.endedShown = true; clearTimeout(this.timer); clearInterval(this.pinger);
      if (!ui.st.out && me) {
        const k = me.status === 'passed' ? 'pass' : me.status === 'in' || me.status === 'timeout' ? 'timeout' : me.status;
        ui.finish(k);
      } else if (ui.st.scene === 'end') ui.renderActions();
    }
  }
  lobby() {
    const { ui } = this, s = this.state;
    if (ui.st.scene !== 'room') { ui.show('room'); ui.S.spot(ui.$('dark-room'), 800, 450, 1100); }
    ui.renderSeats();
    const n = s.seats.length;
    ui.$('log').hidden = true; ui.$('talk').hidden = true;
    document.body.classList.remove('grouped');
    ui.setCap('Room ' + this.code, this.seat === 1
      ? (n < 2 ? 'Send the link. Up to eight can sit.' : `${n} candidates seated. Begin when everyone is here.`)
      : `${n} seated. Candidate 1 will begin the sitting.`);
    ui.renderActions();
  }
  lobbyButtons() {
    const { ui } = this, s = this.state, n = s?.seats.length || 0;
    const out = [ui.btn('Copy the link', () => this.copyLink(), this.seat === 1 && n < 2 ? 'primary' : '')];
    if (this.seat === 1) {
      const b = ui.btn(n < 2 ? 'Waiting for one more' : 'Begin the sitting', () => this.act('start').catch(() => {}), n >= 2 ? 'primary' : '');
      if (n < 2) b.disabled = true;
      out.push(b);
    }
    return out;
  }
  async copyLink() {
    const url = location.origin + location.pathname + '?room=' + this.code;
    try {
      if (navigator.share && matchMedia('(hover: none)').matches) await navigator.share({ title: 'Exam', text: 'Sit this paper with me.', url });
      else { await navigator.clipboard.writeText(url); this.ui.toast('Link copied.'); }
    } catch { this.ui.toast(url); }
  }
  async sitting() {
    const { ui } = this, s = this.state;
    document.body.classList.add('grouped');
    if (ui.st.scene !== 'room' && ui.st.scene !== 'paper') { await ui.fadeTo('room'); ui.S.spot(ui.$('dark-room'), 800, 450, 1100); }
    ui.renderSeats();
    ui.$('log').hidden = ui.st.scene !== 'room';
    if (s.you?.status === 'in' && !ui.st.out && ui.st.scene === 'room') this.showTalk(); else this.hideTalk();
    ui.renderActions();
    if (!this.noteShown && s.you?.fragment) { this.noteShown = true; this.showNote(s.you.fragment); }
  }
  showNote(text) {
    const { ui } = this, card = ui.$('note');
    ui.$('noteBody').textContent = text;
    card.hidden = false; ui.$('noteClose').focus();
    ui.$('noteClose').onclick = () => { card.hidden = true; ui.$('talkIn').focus({ preventScroll: true }); };
  }
  showTalk() {
    const { ui } = this, f = ui.$('talk');
    f.hidden = false;
    f.onsubmit = async ev => {
      ev.preventDefault();
      const input = ui.$('talkIn'), text = input.value.trim();
      if (!text) return;
      input.value = '';
      try { await this.act('say', { text }); } catch { input.value = text; }
    };
  }
  hideTalk() { this.ui.$('talk').hidden = true; }

  /* ------------------------------------------------------------ player actions */
  reportOut(cause) {
    const map = { spoiled: ['spoil'], left: ['leave'], spoke: ['speak', { to: 'invigilator' }] };
    const [action, extra] = map[cause] || [];
    this.hideTalk();
    if (!action) return;
    // broken during the rules (the server is still in briefing): it counts the moment the clock starts
    this.act(action, extra, true).catch(e => { if (e.code === 'not_started') this.pendingOut = [action, extra]; });
  }
  answer(v) { this.act('answer', { answer: v }).catch(() => {}); }
  found() { this.act('say', { text: '(holds up the lens) Look at the paper under this.' }).catch(() => {}); }
  passLens() {
    const { ui } = this, s = this.state;
    const others = s.seats.filter(x => x.status === 'in' && x.seat !== this.seat);
    if (!others.length) return ui.toast('There is nobody left to pass it to.');
    ui.st.confirm = [
      ...others.map(x => ({ label: 'Pass to Candidate ' + x.seat, pick: async () => { ui.st.confirm = null; ui.st.tool = null; ui.$('lens').classList.remove('on'); try { await this.act('lens', { toSeat: x.seat }); } catch { /* shown */ } ui.renderActions(); } })),
      { label: 'Keep it', pick: () => { ui.st.confirm = null; ui.renderActions(); } },
    ];
    ui.renderActions();
  }
  summary() {
    const s = this.state; if (!s) return '';
    const passed = s.seats.filter(x => x.status === 'passed').length;
    return s.phase === 'ended' ? `${passed} of ${s.seats.length} candidates walked out.` : '';
  }
  watch() {
    const { ui } = this;
    ui.st.endButtons = null;
    ui.fadeTo('room').then(() => { ui.$('log').hidden = false; ui.renderSeats(); ui.setCap('', 'You are watching. Your seat is empty.', { cls: 'thought' }); ui.renderActions(); });
  }
}
