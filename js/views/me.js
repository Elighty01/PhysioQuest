import { h, icon, btn, chip, face, AV, toast, ask, sheet, S as T, shuffle, download } from '../ui.js';
import { S, save, rank, streak, done, BADGES, today, due, gradeCard, exportData, importData, resetAll } from '../store.js';
import { MODULES, findQ, loadAll } from '../content.js';
import { look } from '../look.js';
import { head } from '../main.js';
import { net, board, myName, onClaude } from '../net.js';
import { record } from '../league.js';
import * as snd from '../sound.js';
/* a new name or picture: the room sees it at once, and on Claude the shared table too */
const tell = () => {
  net.room?.set({ n: myName().slice(0, 24), a: S.av, rec: record() });
  if (Object.keys(S.games).length) board.post();
};
export async function view(r) {
  return r.v === 'cards' ? cards() : r.v === 'about' ? about() : me();
}
function me() {
  const box = h('div.pad.stack', { style: { gap: '34px' } }),
    draw = () => {
      const k = rank(),
        st = streak(),
        d = done(),
        kept = Object.entries(S.notes).filter(([, x]) => x.trim());
      const name = h('input', {
        type: 'text',
        id: 'my-name',
        maxlength: 24,
        value: S.name,
        placeholder: 'Your name',
        'aria-label': 'Your name',
        autocomplete: 'nickname',
      });
      name.onchange = () => {
        S.name = name.value.trim();
        S.nick = !!S.name;
        save();
        tell();
      };
      box.replaceChildren(
        h(
          'div.duo',
          { style: { 'align-items': 'center', gap: '26px' } },
          h(
            'div.stack',
            h(
              'div.row',
              { style: { 'flex-wrap': 'nowrap', gap: '16px' } },
              face({ a: S.av }, 84),
              h('div', h('h1', k.name), h('p.muted', k.next ? `${k.to - S.xp} XP to ${k.next}` : 'The highest rank')),
            ),
            h('div.bar', { style: { height: '14px', '--w': k.p * 100 + '%' } }, h('i')),
            name,
            h(
              'div.row',
              { role: 'group', 'aria-label': 'Choose a badge' },
              AV.map((_, i) =>
                h(
                  'button.icon',
                  {
                    type: 'button',
                    'aria-label': `Picture ${i + 1}`,
                    'aria-pressed': String(S.av === i),
                    style: { outline: S.av === i ? '3px solid var(--fat)' : '' },
                    onclick: () => {
                      S.av = i;
                      save();
                      tell();
                      head();
                      draw();
                    },
                  },
                  face({ a: i }, 38),
                ),
              ),
            ),
          ),
          h(
            'div.reads',
            { style: { 'grid-template-columns': 'repeat(3,1fr)' } },
            [
              [S.xp, 'points'],
              [`${d}/56`, 'lessons'],
              [st, st === 1 ? 'day in a row' : 'days in a row'],
              [Object.values(S.quiz).filter(q => q.best >= 0.8).length, 'quizzes over 80%'],
              [Object.keys(S.labs).filter(x => !x.includes(':')).length, 'labs opened'],
              [Object.keys(S.badges).length, 'badges'],
            ].map(([a, b]) => h('div', h('b', { style: { 'font-size': '34px' } }, a), h('span', b))),
          ),
        ),
        h('section.stack', h('h2', 'The last twelve weeks'), weeks()),
        h(
          'section.stack',
          h('h2', 'Systems'),
          h(
            'div',
            { style: { display: 'grid', gap: '10px 28px', 'grid-template-columns': 'repeat(auto-fit,minmax(min(100%,280px),1fr))' } },
            MODULES.map(m => {
              const n = Object.keys(S.lessons).filter(x => x.startsWith(m.id + '/') && S.lessons[x].done).length;
              return h(
                'a',
                { href: '#m-' + m.id, style: { display: 'grid', gap: '5px', 'text-decoration': 'none', padding: '6px 0' } },
                h('span', { style: { display: 'flex', 'justify-content': 'space-between', 'font-weight': 600 } }, m.title, h('span', `${n}/4`)),
                h('div.bar', { style: { '--w': n * 25 + '%' } }, h('i')),
              );
            }),
          ),
        ),
        h(
          'section.stack',
          h('h2', 'Badges'),
          h(
            'div',
            { style: { display: 'grid', gap: '12px', 'grid-template-columns': 'repeat(auto-fill,minmax(150px,1fr))' } },
            Object.entries(BADGES).map(([id, [n, t]]) =>
              h(
                'div',
                {
                  style: {
                    background: S.badges[id] ? 'var(--fat)' : 'var(--drape2)',
                    color: S.badges[id] ? '#3a2900' : 'var(--bone2)',
                    'border-radius': '16px',
                    padding: '14px',
                    display: 'grid',
                    gap: '4px',
                    'align-content': 'start',
                  },
                },
                icon(S.badges[id] ? 'star' : 'cog', 26),
                h('b', { style: { font: '700 18px/1.1 var(--disp)' } }, n),
                h('span', { style: { 'font-size': '14.5px', 'line-height': 1.25 } }, t),
              ),
            ),
          ),
        ),
        h(
          'section.stack',
          h('h2', 'Review and reward'),
          h(
            'div.duo.on-teal',
            h(
              'a.tile',
              { href: '#cards' },
              icon('cards', 32),
              h('h3', 'Flashcards'),
              h('p', `${due().length} ready now, ${Object.keys(S.cards).length} in your deck`),
            ),
            h(
              'a.tile',
              { href: '#know' },
              icon('body', 32),
              h('h3', 'What you know'),
              h('p', 'Your own body, in the colours of what sits firmly and what does not.'),
            ),
            h(
              'button.tile',
              { type: 'button', onclick: notesSheet },
              icon('note', 32),
              h('h3', 'My notes'),
              h('p', kept.length ? `Notes on ${kept.length} ${kept.length === 1 ? 'lesson' : 'lessons'}` : 'Write one at the end of any lesson.'),
            ),
            h(
              'button.tile',
              { type: 'button', onclick: certificate },
              icon('cap', 32),
              h('h3', 'Certificate'),
              h('p', d >= 56 ? 'You finished every lesson. Get it.' : `A progress certificate for ${d} lesson${d === 1 ? '' : 's'}`),
            ),
          ),
        ),
        h(
          'section.stack',
          h('h2', 'Preferences'),
          h(
            'div.row',
            chip(
              'Sounds',
              S.set.sound,
              () => {
                S.set.sound = !S.set.sound;
                save();
                draw();
              },
              'sound',
            ),
            chip(
              'Hear the heartbeat',
              !!S.set.beats,
              () => {
                S.set.beats = !S.set.beats;
                save();
                draw();
              },
              'heart',
            ),
            chip(
              'Larger text',
              !!S.set.big,
              () => {
                S.set.big = !S.set.big;
                save();
                look();
                draw();
              },
              'type',
            ),
            chip(
              'Less movement',
              !!S.set.calm,
              () => {
                S.set.calm = !S.set.calm;
                save();
                look();
                draw();
              },
              'pause',
            ),
            chip(
              'Save data: load 3D only when I ask',
              S.set.saver,
              () => {
                S.set.saver = !S.set.saver;
                save();
                draw();
              },
              'wifi',
            ),
          ),
          h(
            'div.row',
            h('span', { style: { 'font-weight': 600 } }, 'Reading speed'),
            [
              [0.8, 'Slow'],
              [1, 'Normal'],
              [1.25, 'Fast'],
            ].map(([v, l]) =>
              chip(l, S.set.voice === v, () => {
                S.set.voice = v;
                save();
                draw();
              }),
            ),
          ),
          !window.claude &&
            h(
              'div.row',
              h('span', { style: { 'font-weight': 600 } }, 'Colours of the lessons'),
              [
                ['', 'Like my device'],
                ['light', 'Light'],
                ['dark', 'Dark'],
              ].map(([v, l]) =>
                chip(l, (S.set.theme || '') === v, () => {
                  S.set.theme = v;
                  save();
                  look();
                  draw();
                }),
              ),
            ),
        ),
        pack(),
        !onClaude &&
          h(
            'section.stack',
            h('h2', 'Calls'),
            h(
              'div.row',
              chip(
                'Voice only, no cameras (saves data)',
                !!S.set.callSaver,
                () => {
                  S.set.callSaver = !S.set.callSaver;
                  save();
                  draw();
                },
                'listen',
              ),
              chip(S.set.relay ? 'My relay is on' : 'Phones cannot connect? Add a relay', !!S.set.relay, () => relaySheet(draw), 'link'),
            ),
          ),
        h(
          'section.stack',
          h('h2', 'Your data'),
          h(
            'p.muted',
            { style: { 'max-width': '62ch' } },
            onClaude
              ? 'Your progress is kept in this browser. When you are signed in on Claude, a private copy follows you to other devices. In a room, people see the name you chose and what you do there. Your best game scores, with that name, are shown to everyone who can open this page.'
              : 'Your progress is kept only in this browser. Copy a backup to take it to another device. In a room, people see your name, your picture and your game scores, and their devices remember them for the leaderboard. A challenge or a score link carries the same three things. Rooms connect browsers directly, so whoever opens a room could also find the internet address of the people who join. Share a room code only with people you know.',
          ),
          !onClaude &&
            h(
              'p.muted',
              { style: { 'max-width': '62ch' } },
              'In a small call, voices, cameras and screens go straight to the device of the person who opened the room, which passes them on to the others. In a big one, and on networks that block direct connections, a video server (Cloudflare) or the class server passes them on. They are encrypted on the way. PhysioQuest does not record or store them. As in any call, somebody could still film their own screen.',
            ),
          h(
            'div.row',
            btn(
              'Copy a backup',
              () =>
                navigator.clipboard?.writeText(exportData()).then(
                  () => toast('Backup copied. Paste it somewhere safe.'),
                  () => toast('Copying was blocked'),
                ),
              { icon: 'copy' },
            ),
            btn(
              'Restore',
              () => {
                const a = h('textarea', { id: 'restore-text', 'aria-label': 'Backup text', placeholder: 'Paste your backup here' }),
                  w = sheet(
                    'Restore progress',
                    h(
                      'div.stack',
                      a,
                      btn(
                        'Restore',
                        () => {
                          try {
                            importData(a.value);
                            w.close();
                            draw();
                            head();
                            toast('Welcome back');
                          } catch {
                            toast('That text is not a PhysioQuest backup');
                          }
                        },
                        { kind: 'red' },
                      ),
                    ),
                  );
              },
              { kind: 'quiet' },
            ),
            btn(
              'Start over',
              async () => {
                if (
                  await ask(
                    'Erase everything?',
                    'Lessons, points, badges and notes on this device will be gone. This cannot be undone.',
                    'Erase',
                    'Keep it',
                  )
                ) {
                  const played = Object.keys(S.games).length;
                  resetAll();
                  if (played) board.post(); // take the old scores off the shared table as well
                  draw();
                  head();
                }
              },
              { kind: 'quiet', icon: 'bin' },
            ),
            h('a.btn.quiet', { href: '#about' }, 'Credits and sources'),
            !window.claude && h('a.btn.quiet', { href: 'check.html' }, 'Check this phone'),
          ),
        ),
        h(
          'section.stack',
          h('h2', 'From the same family'),
          h(
            'div.duo.on-teal',
            h(
              'a.tile',
              { href: 'https://elighty01.github.io/Bodybase/', target: '_blank', rel: 'noopener' },
              icon('body', 32),
              h('h3', 'BodyBase'),
              h('p', 'Human anatomy on a 3D body'),
            ),
            h(
              'a.tile',
              { href: 'https://elighty01.github.io/metabolis/', target: '_blank', rel: 'noopener' },
              icon('labs', 32),
              h('h3', 'Metabolis'),
              h('p', 'Medical biochemistry, molecule by molecule'),
            ),
          ),
        ),
      );
    };
  draw();
  return { title: 'You', node: box };
}
/* one square for every day, darker for more points. Weeks start on Monday */
function weeks() {
  const now = new Date(),
    dow = (now.getDay() + 6) % 7,
    l = Array.from({ length: 84 }, (_, i) => {
      const x = new Date(now);
      x.setDate(x.getDate() + i - 77 - dow);
      return [x, x > now ? -1 : S.days[today(x)] || 0];
    }),
    n = l.filter(x => x[1] > 0).length;
  return h(
    'div.stack',
    h(
      'div.heat',
      { role: 'img', 'aria-label': `Studied on ${n} of the last ${l.filter(x => x[1] >= 0).length} days` },
      l.map(([x, v]) =>
        h('i', {
          'data-n': v < 0 ? 'x' : !v ? 0 : v < 40 ? 1 : v < 120 ? 2 : 3,
          title: v < 0 ? '' : `${x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: ${v} XP`,
        }),
      ),
    ),
    h(
      'p.muted',
      n
        ? `You studied on ${n} ${n === 1 ? 'day' : 'days'}. Each square is a day, and each column is a week.`
        : 'Each square is a day. Study today to fill the first one.',
    ),
  );
}
/* all notes in one place, ready to copy */
async function notesSheet() {
  const all = await loadAll(),
    l = all.flatMap(M => M.lessons.map(L => ({ M, L, x: (S.notes[L.key] || '').trim() }))).filter(n => n.x);
  sheet(
    'My notes',
    l.length
      ? h(
          'div.stack',
          btn(
            'Copy all of them',
            () =>
              navigator.clipboard?.writeText(l.map(n => `${n.M.title}: ${n.L.title}\n${n.x}`).join('\n\n')).then(
                () => toast('Notes copied'),
                () => toast('Copying was blocked'),
              ),
            { icon: 'copy' },
          ),
          l.map(n => h('div.note', h('a', { href: `#l-${n.M.id}-${n.L.id}` }, `${n.M.title}: ${n.L.title}`), h('p', n.x))),
        )
      : h('p', 'No notes yet. At the end of every lesson there is a place to write in your own words. They all come together here.'),
  );
}
/* on a website: the whole course on this device. The helper in sw.js does the work and says how far it is */
function pack() {
  const sw = navigator.serviceWorker;
  if (window.claude || !sw?.controller) return null;
  const say = h('p.muted', { 'aria-live': 'polite', style: { 'max-width': '62ch' } }, 'Looking at what is here already…'),
    bar = h('div.bar', { hidden: true, style: { 'max-width': '420px' } }, h('i')),
    b = btn(
      'Keep the whole course here',
      () => {
        b.disabled = true;
        bar.hidden = false;
        sw.controller.postMessage({ all: true });
      },
      { icon: 'wifi', disabled: true },
    ),
    hear = ({ data: d }) => {
      if (!b.isConnected) return sw.removeEventListener('message', hear);
      if (!d?.pack) return;
      const { have, of, mb, left, done, error } = d.pack;
      bar.style.setProperty('--w', (have / of) * 100 + '%');
      if (error) {
        b.disabled = false;
        say.textContent = 'That did not finish. Check your connection and try again. What has arrived is kept.';
      } else if (have >= of) {
        b.remove();
        bar.remove();
        say.textContent = `The whole course is on this device (${mb} MB). Lessons, models, labs and games open without internet.`;
        if (done) toast('The whole course is on this device');
      } else if (!d.pack.busy) {
        b.disabled = false;
        say.textContent = `Lessons, models, labs and games, for the bus and for bad connections. ${left} MB still to load, ${mb} MB in all. Calls and rooms need internet.`;
      } else say.textContent = `${left} MB to go. Keep this page open.`;
    };
  sw.addEventListener('message', hear);
  sw.controller.postMessage({ check: true });
  return h('section.stack', h('h2', 'Without internet'), say, bar, h('div.row', b));
}
async function certificate() {
  const n = done(),
    c = document.createElement('canvas');
  c.width = 1600;
  c.height = 1130;
  const g = c.getContext('2d');
  g.fillStyle = '#04413f';
  g.fillRect(0, 0, 1600, 1130);
  const im = new Image();
  im.src = 'plates/heart.webp';
  await im.decode().catch(() => {});
  if (im.width) {
    g.globalAlpha = 0.95;
    g.drawImage(im, 0, 0, im.width, im.height, 760, 90, 1120, 840);
    g.globalAlpha = 1;
    const q = g.createLinearGradient(760, 0, 1120, 0);
    q.addColorStop(0, '#04413f');
    q.addColorStop(1, 'rgba(4,65,63,0)');
    g.fillStyle = q;
    g.fillRect(740, 0, 400, 1130);
    const q2 = g.createLinearGradient(0, 780, 0, 960);
    q2.addColorStop(0, 'rgba(4,65,63,0)');
    q2.addColorStop(1, '#04413f');
    g.fillStyle = q2;
    g.fillRect(740, 780, 860, 350);
    const q3 = g.createLinearGradient(0, 60, 0, 190);
    q3.addColorStop(0, '#04413f');
    q3.addColorStop(1, 'rgba(4,65,63,0)');
    g.fillStyle = q3;
    g.fillRect(740, 0, 860, 200);
  }
  await document.fonts.ready;
  g.fillStyle = '#f6f4ec';
  g.font = '700 40px Gabarito, sans-serif';
  g.fillText('PhysioQuest', 110, 150);
  g.font = '800 74px Gabarito, sans-serif';
  g.fillText(n >= 56 ? 'Certificate of completion' : 'Certificate of progress', 110, 330);
  g.font = '400 36px Hyper, sans-serif';
  g.fillText('This is to say that', 110, 430);
  g.font = '800 92px Gabarito, sans-serif';
  let s = 92;
  while (g.measureText(S.name || 'A curious learner').width > 860 && s > 40) {
    s -= 4;
    g.font = `800 ${s}px Gabarito, sans-serif`;
  }
  g.fillStyle = '#ff7a62';
  g.fillText(S.name || 'A curious learner', 110, 550);
  g.fillStyle = '#f6f4ec';
  g.font = '400 36px Hyper, sans-serif';
  const L = [
    n >= 56 ? 'has finished all 56 lessons in human physiology,' : `has finished ${n} of 56 lessons in human physiology,`,
    `earned ${S.xp} points and reached the rank of ${rank().name}.`,
  ];
  L.forEach((t, i) => g.fillText(t, 110, 640 + i * 54));
  g.fillStyle = '#bcd8d2';
  g.font = '400 28px Hyper, sans-serif';
  g.fillText(new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }), 110, 850);
  g.fillText('A personal learning record. Not an accredited qualification.', 110, 1040);
  g.strokeStyle = '#ff7a62';
  g.lineWidth = 6;
  g.lineJoin = 'round';
  g.beginPath();
  'M110 930 H420 l24 -34 l24 34 h40 l22 60 l36 -190 l40 230 l26 -84 l16 24 H1490'.replace(/([MHlh])\s*(-?\d+)(?:\s+(-?\d+))?/g, (_, k, a, b) => {
    a = +a;
    b = +b;
    if (k === 'M') {
      g.moveTo(a, b);
      certificate.p = [a, b];
    } else {
      const p = certificate.p;
      if (k === 'H') p[0] = a;
      if (k === 'h') p[0] += a;
      if (k === 'l') {
        p[0] += a;
        p[1] += b;
      }
      g.lineTo(...p);
    }
    return '';
  });
  g.stroke();
  const url = c.toDataURL('image/png'),
    w = sheet(
      'Your certificate',
      h(
        'div.stack',
        h('img', { src: url, alt: `Certificate for ${S.name || 'a curious learner'}: ${n} of 56 lessons`, style: { 'border-radius': '12px' } }),
        h(
          'div.row',
          btn(
            'Save the picture',
            async () => {
              const b = await new Promise(r => c.toBlob(r, 'image/png')),
                name = 'PhysioQuest certificate.png';
              if (!(await download(name, b))) toast('Press and hold the picture to save it');
            },
            { kind: 'red' },
          ),
        ),
      ),
      { wide: true },
    );
}
async function cards() {
  const box = h('div.stack', { style: { gap: '20px' } }),
    node = h(
      'div.pad',
      { style: { 'max-width': '720px' } },
      h('div.stack', h('a', { href: '#me' }, 'Back to your page'), h('h1', 'Flashcards'), box),
    );
  let ids = shuffle(due()),
    n = 0;
  const next = async () => {
    if (!ids.length) {
      box.replaceChildren(
        h('h2', n ? `${n} card${n > 1 ? 's' : ''} reviewed` : 'Nothing is due'),
        h(
          'p',
          Object.keys(S.cards).length
            ? 'Cards come back after 1, 3, 7, 16 and 35 days, just before you would forget them.'
            : 'Finish a lesson and its questions become cards here.',
        ),
        h('a.btn.red', { href: '#learn' }, 'Go to the lessons'),
      );
      return;
    }
    const id = ids.pop(),
      q = await findQ(id).catch(() => null);
    if (!q) {
      delete S.cards[id];
      save();
      return next();
    }
    const ans = q.kind === 'choice' ? q.right : q.kind === 'tf' ? (q.ans ? 'True' : 'False') : `${q.ans} ${q.unit || ''}`,
      back = h('div');
    const show = btn(
      'Show the answer',
      () => {
        show.remove();
        back.replaceChildren(
          h('div.box', T(ans, 'h2'), T(q.why, 'p')),
          h(
            'div.row',
            { style: { 'margin-top': '14px' } },
            btn('Not yet', () => {
              gradeCard(id, false);
              n++;
              snd.tick();
              next();
            }),
            btn(
              'I knew it',
              () => {
                gradeCard(id, true);
                n++;
                snd.good();
                next();
              },
              { kind: 'red', icon: 'check' },
            ),
          ),
        );
      },
      { kind: 'red' },
    );
    box.replaceChildren(
      h('p.muted', `${ids.length + 1} to go, ${MODULES.find(m => m.id === q.mod).title}`),
      T(q.kind === 'tf' ? 'True or false? ' + q.q : q.q, 'h2'),
      show,
      back,
    );
    show.focus({ preventScroll: true });
  };
  next();
  return { title: 'Flashcards', cls: 'paper', node };
}
function about() {
  return {
    title: 'Credits',
    cls: 'paper',
    node: h(
      'div.pad.stack',
      { style: { 'max-width': '820px', gap: '24px' } },
      h('h1', 'Credits and sources'),
      h(
        'section.stack',
        h('h2', 'The anatomy'),
        h(
          'p',
          'The body, heart, lungs, brain and digestive organs are adapted from BodyParts3D, © The Database Center for Life Science, licensed under ',
          h('a', { href: 'https://creativecommons.org/licenses/by/4.0/' }, 'CC Attribution 4.0 International'),
          '. The outer ear and the eye muscles come from there too.',
        ),
        h(
          'p',
          'Changes made for this course: pieces were simplified, joined, bent to fit each other, cut open, coloured and shaded, and the figure was smoothed. Added by hand, and approximate: the nerves of trunk and limbs, the spinal cord, the thyroid and parathyroids, the vessels of neck and face, the smell pathway, the heart’s conduction system and the finest vessels.',
        ),
        h(
          'p',
          'The kidney, the eye and the uterus are adapted from the HuBMAP CCF 3D Reference Object Library (Human Reference Atlas), by Kristen Browne, Heidi Schlehlein, Bruce W. Herr II, Ellen Quardokus, Andreas Bueckle and Katy Börner, built from the Visible Human Project of the U.S. National Library of Medicine, also CC Attribution 4.0. They were cut open and recoloured, and their small vessels were added.',
        ),
        h('p', 'The makers of these atlases have not endorsed this app.'),
        h('p', h('a', { href: 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html' }, 'BodyParts3D')),
        h('p', h('a', { href: 'https://humanatlas.io/3d-reference-library' }, 'Human Reference Atlas, 3D library')),
      ),
      h(
        'section.stack',
        h('h2', 'Made for this course'),
        h(
          'p',
          'Neuron, synapse, membrane, sarcomere, muscle, nephron, alveoli, villi, artery, cell, ear, skin, pituitary and egg were modelled for this app. They are teaching models: colours and sizes are chosen for clarity, and scale is not true. Blue stands for low oxygen; real venous blood is dark red.',
        ),
      ),
      h(
        'section.stack',
        h('h2', 'The science'),
        h(
          'p',
          'The lessons were written with the help of AI from standard textbook physiology, with typical values for healthy adults. Ranges differ between books, laboratories and countries. Check numbers that matter with your own course material or tutor. The simulations are simplified on purpose: the nerve uses the Hodgkin–Huxley equations of 1952, saturation uses Severinghaus’ formula, and the whole-body model is a small set of linked equations.',
        ),
        h('p', h('b', 'This is for learning. It is not medical advice, and must not be used to diagnose or treat anyone.')),
      ),
      h(
        'section.stack',
        h('h2', 'Software and type'),
        h(
          'p',
          'Three.js, meshoptimizer, PeerJS and fflate (MIT licence), pdf.js by Mozilla (Apache licence 2.0), and the voice codec Opus by Xiph.Org and others (BSD licence). Typefaces: Gabarito, and Atkinson Hyperlegible Next and Mono, designed by the Braille Institute for readers with low vision (SIL Open Font License).',
        ),
      ),
      h('a.btn', { href: '#body' }, 'Back to the body'),
    ),
  };
}

/* A relay (TURN server) passes a call on where a network lets no two phones connect. Only the device that opens the room needs one */
function relaySheet(done) {
  const now = S.set.relay || {},
    field = (id, label, value, hint) => {
      const i = h('input', {
        type: 'text',
        id,
        maxlength: 300,
        autocomplete: 'off',
        autocapitalize: 'none',
        spellcheck: false,
        placeholder: hint || '',
        value: value || '',
      });
      return [i, h('label.pick', h('span', label), i)];
    },
    [u, uBox] = field('relay-url', 'Address', now.u, 'turn:relay.example.com:3478'),
    [n, nBox] = field('relay-name', 'User name', now.n),
    [p, pBox] = field('relay-key', 'Password of the relay', now.p),
    msg = h('p', { role: 'status' }),
    read = () => {
      const l = u.value
        .split(/[\s,]+/)
        .filter(Boolean)
        .map(x => (/^turns?:/i.test(x) ? x : 'turn:' + x))
        .filter(x => /^turns?:[\w.-]+(:\d+)?(\?transport=(udp|tcp))?$/i.test(x));
      // over UDP the voice is quicker, but some networks let only TCP through
      return l.length
        ? {
            u: [...new Set(l.flatMap(x => (x.includes('?') ? [x] : [x + '?transport=udp', x + '?transport=tcp'])))].join(' '),
            n: n.value.trim(),
            p: p.value.trim(),
          }
        : null;
    };
  const test = async () => {
      const r = read();
      if (!r) return (msg.textContent = 'The address looks like turn:relay.example.com:3478');
      msg.textContent = 'Asking the relay…';
      const ok = await relayWorks(r);
      msg.textContent = ok
        ? 'The relay answers. Save it, then open your room.'
        : 'The relay did not answer. Check the three details, and your internet.';
    },
    w = sheet(
      'A relay for difficult networks',
      h(
        'div.stack',
        h(
          'p',
          'Some mobile networks do not let two phones connect straight to each other. Then the class server helps by itself: the room works, and voices and still pictures come through. With a relay of your own (its technical name is TURN server) the direct way works there too. Only the person who opens the room needs one. Some companies give one for free: make an account there and copy its details here. They stay on this device.',
        ),
        uBox,
        nBox,
        pBox,
        msg,
        h(
          'div.row',
          btn(
            'Save',
            () => {
              const r = read();
              if (!r) return (msg.textContent = 'The address looks like turn:relay.example.com:3478');
              S.set.relay = r;
              save();
              w.close();
              done();
              toast(net.room ? 'Saved. It is used from the next room on.' : 'Saved');
            },
            { kind: 'red' },
          ),
          btn('Test', test),
          S.set.relay &&
            btn(
              'Remove',
              () => {
                delete S.set.relay;
                save();
                w.close();
                done();
              },
              { kind: 'quiet' },
            ),
        ),
      ),
    );
}
async function relayWorks(r) {
  let pc;
  try {
    pc = new RTCPeerConnection({ iceServers: [{ urls: r.u.split(' '), username: r.n, credential: r.p }], iceTransportPolicy: 'relay' });
    pc.createDataChannel('x');
    const got = new Promise(ok => {
      pc.onicecandidate = e => e.candidate && ok(true); // with this policy only the relay can give one
      setTimeout(() => ok(false), 9000);
    });
    await pc.setLocalDescription(await pc.createOffer());
    return await got;
  } catch {
    return false;
  } finally {
    pc?.close();
  }
}
