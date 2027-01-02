# PhysioQuest

Human physiology in living 3D: 14 modules, 56 lessons with true stories and worked examples, 14 labs, 9 games, a
leaderboard, and live classes with voice, video, a shared board and slides.
It is a static website. There is nothing to build, and no server that you have to run.

## Run it on your computer

Browsers block modules opened straight from a folder, so start any small web server in this folder:

    python3 -m http.server 8000

Then open <http://localhost:8000>.

## Put it online

This repository is ready for GitHub Pages. In **Settings → Pages**, choose **Deploy from a branch**, then `main` and
`/ (root)`. The site opens at <https://elighty01.github.io/PhysioQuest/>, and every push to `main` updates it within a
few minutes.

After the first visit the site also opens without internet. Code and lessons are always fetched fresh when there is a
connection. Models, pictures, fonts and libraries are kept on the visitor's device, so when you replace one of those,
raise the number `SAVED` near the end of `js/main.js`.

On the Me page a visitor can keep the whole course, about 39 MB, for use without internet. The list of files for that is
`files.json`. After you add, remove or rename a file, run `npm run check` (it needs [Node.js](https://nodejs.org)) and
commit `files.json` again.

## Check your changes

    npm run check

It renews `files.json` and then reads the whole course: every question needs a right answer, every `[[key term]]` a
meaning, every story a source, and every link, picture and script has to exist. It tells you the lesson and the mistake.
GitHub runs the same check after every push (**Actions → Check the course**) and never changes the site.

If something does not work for somebody, ask them to open
[check.html](https://elighty01.github.io/PhysioQuest/check.html) on their phone and to send you a screenshot. It tests 3D
drawing, downloads, use without internet, live rooms, calls, the video server and reading aloud.

## Ways to learn

- **Words** that are hard have a dotted line. A tap explains them. All of them are on one page, `#words`.
- **True stories** and **worked examples** stand in the lessons and have pages of their own. The steps of an example open
  one at a time.
- **Search** (the magnifier at the top) looks through lessons, words, 1,600 parts of the body, labs and games.
- **Today's five** are the same five questions for everybody, chosen by the date. The first try counts.
- **What you know** shows the body in colours: red is shaky, yellow is getting there, green is strong. From there the weak
  spots can be practised. A question answered wrong also comes back as a flashcard.
- **The tutor** is Claude when the page runs inside Claude. On a website it answers from the course itself, and one tap
  takes the question to claude.ai, also in Nigerian Pidgin, Yoruba, Hausa, Igbo and other languages.
- **Face-off** is for two players and one phone between them.

## Live rooms

The app picks the way to connect by itself.

| Where the page runs | How rooms connect | Who can join |
| --- | --- | --- |
| Claude (as an artifact) | Claude's own room service | People the page is shared with, signed in |
| Any website, such as GitHub Pages | Browser to browser (WebRTC, through PeerJS) | Anyone with the room code, no account |
| Two tabs with `?net=local` | Inside one browser | For testing |

On a website, PeerJS introduces the browsers to each other through its free public server. For a school or a
large class, run your own: `npx peer --port 9000`, then set this before `js/main.js` in `index.html`:

    <script>window.PQ_PEER = { host: 'peer.example.org', port: 443, secure: true, path: '/' };</script>

**The class server.** Some networks, above all mobile data, let no two phones connect directly. Such a phone comes in by the
class server instead (`js/detour.js`), and hardly notices the difference. That takes about five seconds longer. The same server
opens the room when PeerJS itself does not answer. It is the one of [Bodybase](https://github.com/Elighty01/Bodybase). It
sleeps when nobody needs it and then takes up to a minute to wake; for everybody else the room opens without waiting for it.
To use another one, set this before `js/main.js` in `index.html`, or `''` for none:

    <script>window.PQ_ROOMS = 'my-rooms.onrender.com';</script>

Somebody who opens rooms can also enter a relay of their own (TURN server): picture at the top right, then **Calls**. It stays
on their device.

**Read a lesson together.** The host opens a lesson for everyone, from the class page or from the lesson itself. All devices
follow the host's place on the page and the turns of the model. Whoever scrolls away gets a button that leads back. The
host sees how the class answers each question.

Room codes have six letters, but they are not passwords: anyone who has the code can come in until the host taps **Close
the door**, and the names and messages people type are seen by everyone in the room. Because browsers connect directly, whoever opens a room could also find the
internet address of the people who join.

## Calls, the board and slides

To bring people in, tap **Invite** on the class page: it makes a link such as `…/PhysioQuest/#r-ABCDEF` for WhatsApp or
email. Whoever opens it writes a name and taps Join.

On a website the class page has a call: voice, camera and screen for everyone in the room, with a raised hand, "only I
speak", mute, showing somebody large to everyone, and removing somebody. The call stays open on every page and in the
games.

- **How it travels.** In a small call, up to four people, everything goes over the direct connection that each person already
  has to the device that opened the room (`js/call.js`). That device mixes the voices and passes the pictures on. In a
  bigger call everybody sends one copy to a **video server**, and the others take it from there, so thirty people and more
  see and hear each other live, and the tutor needs no stronger connection than a student (`js/far/`). People who can
  only use one of the two ways still hear those who use the other.
- **The video server** is a free account at Cloudflare. It has to be added to the class server once, for all three apps: see
  [A video server for big classes](https://github.com/Elighty01/Bodybase#a-video-server-for-big-classes). Without it the
  tutor's device goes on passing everything on. The more people there are, the smaller the pictures get then, and for more
  than about ten people the tutor should be on Wi-Fi and a computer.
- **On networks that refuse direct connections** the video server brings voice and live pictures. Without one the class
  server passes on the voice and small still pictures.
- **If the tutor drops out**, the next person's device takes over within a few seconds, and hands the room back when the
  tutor returns.
- **Data.** A voice needs about 15 MB an hour, a camera in a small tile about 55 MB more, and one that fills the stage about
  180 MB. In a call without a video server the tutor's device needs that much for each student. "Voice only" leaves the
  cameras out.
- **Sharing a screen** works on computers. Phones cannot do it in a browser; that is what the board is for.
- **The board** (`js/board.js`): whoever holds the model can point at it, draw over it, write on white pages, and show
  pictures or the pages of a PDF. Lines travel as numbers, so they are sharp and need next to no data.
- **Zoom or Google Meet.** The host can also paste a meeting link. Everyone in the room gets a button for it.
- **Nothing is recorded.**

Pages inside Claude cannot hold calls. There the class page has the board without slides, and a link to the website.

## The leaderboard

Every game gives 0 to 1,000 points. A player's total is the best score of each game added up, for this week or for all time.

- **In a room** the points of every game played together add up live, and the host can end the class with a podium.
- **On a website** there is no central server. Each device keeps a table of the people it has met: scores are exchanged
  when people share a room, and when somebody opens a challenge link or a "send my scores" link. A tutor who opens the
  same class again (the code is remembered) collects everybody's newest scores, hands the class table on to every
  phone, and can save it as a spreadsheet.
- **On Claude** the table is kept in the page's own database and shows everyone who can contribute to the page.

Scores are counted on the player's own device, so the table is meant for fun and motivation, not for marks.

## Change the games

The cards of *What Happens Next?* and the cases of *Save the Patient* are plain text too, in `content/chains.md` and
`content/patients.md`. The first lines of each file explain how a chain or a patient is written.

*Quiz Clash* can also play questions that a tutor writes in the app (**Write my own questions**). They stay on the tutor's
device, and travel to the class only when the game starts.

## Change the lessons

Each file in `content/` is one module in plain text. Save, reload, done.

    == id | Title | minutes | model      a new lesson
    > One line that hooks the reader
    @ view | focus aorta | labels aorta  what the 3D model does while this part is read
    @ body:calf | piece muscles:soleus+gastrocnemius    lights up single named pieces of the body
    @ body:torso | focus heart muscles | side r          shows the muscles on one side only
    ## A heading, then paragraphs with **bold** and [[key terms]]
    ~ Title of an analogy                then text, "- everyday thing = body part", and "! where it breaks"
    * Title of a table                   then "- name: value"
    + Clinical box      x Common mistake      ^ Go deeper
    & Title | Where, when                a true story: paragraphs, "! what it shows", ": source | https://…"
    # Title                              a worked example: the problem, "1. a step", "2. a step", "= the answer"
    ? Question                           then "= right answer", "- wrong answer" (three), ": why"
    ?tf   ?num   ?order   ?tap           true or false, a number, put in order, tap the model
    $ lab ap                             a link to a lab or a game
    % recap                              then "- one line each"

The words that explain themselves are in `content/words.md`, one on each line: `word | other form = meaning`. A form in
`[square brackets]` is only marked where a lesson writes it as `[[key term]]`.

## Where things are

| Folder | What is in it |
| --- | --- |
| `content/` | The course, one text file per module, and the texts of two games |
| `js/stage.js`, `js/models.js`, `js/parts.js` | The 3D theatre, how each model behaves, and the names of its parts |
| `js/tissue.js` | What muscle, bone, lung, fat and the rest look like close up |
| `js/explorer.js`, `js/atlas.js` | The layers of the body, the search box, and a line about each of its 1,600 named pieces |
| `js/labs/`, `js/games/`, `js/views/` | Labs, games and pages |
| `js/words.js`, `js/tales.js`, `js/find.js`, `js/know.js` | Hard words, stories and examples, search, and what the reader knows |
| `js/tutorsheet.js`, `js/together.js`, `js/own.js` | The tutor, reading a lesson together, and a tutor's own questions |
| `js/physio.js` | The body simulation, ECG, nerve and gas equations |
| `js/net.js`, `js/league.js` | Live rooms, and the leaderboard |
| `js/call.js`, `js/callui.js` | The call: what travels, and what you see of it |
| `js/far/` | Calls by the video server and the class server. The same files are in Metabolis, and most of them in Bodybase. After a change, copy them to the other two |
| `js/detour.js` | How a phone comes into a room by the class server |
| `js/board.js`, `js/slides.js` | The shared board, and slides from a PDF |
| `models/` | 3D models: a compressed `.glb` inside `.json`, so that every web host serves it. The body comes in four files: the organs first, then bones, muscles and fine vessels |
| `art/` | Pictures for the 2D games: molecules, white cells, germs, the kidney tubule |
| `plates/` | Still pictures of the models, for the moment before a model has loaded and for devices without 3D |
| `tools/` | The checks that `npm run check` runs |

## Please review before teaching with it

The lessons were written with the help of AI from standard textbook physiology. Have a tutor read them before they
are used for an exam course. This is teaching material. It is not medical advice.

Credits and licences: see [THIRD_PARTY.md](THIRD_PARTY.md) and the credits page inside the app.
