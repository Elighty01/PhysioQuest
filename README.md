# PhysioQuest

Human physiology in living 3D: 14 modules, 56 lessons, 14 labs, 9 games, a leaderboard and live classes.
It is a static website. There is nothing to build and no server to run.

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

Some networks block direct connections. Then a TURN server is needed too, given as `config: { iceServers: [...] }`
in the same object.

Room codes have six letters, but they are not passwords: anyone who has the code can come in, and the names and messages
people type are seen by everyone in the room. Because browsers connect directly, whoever opens a room could also find the
internet address of the people who join.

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
    ? Question                           then "= right answer", "- wrong answer" (three), ": why"
    ?tf   ?num   ?order   ?tap           true or false, a number, put in order, tap the model
    $ lab ap                             a link to a lab or a game
    % recap                              then "- one line each"

## Where things are

| Folder | What is in it |
| --- | --- |
| `content/` | The course, one text file per module, and the texts of two games |
| `js/stage.js`, `js/models.js`, `js/parts.js` | The 3D theatre, how each model behaves, and the names of its parts |
| `js/tissue.js` | What muscle, bone, lung, fat and the rest look like close up |
| `js/explorer.js`, `js/atlas.js` | The layers of the body, the search box, and a line about each of its 1,600 named pieces |
| `js/labs/`, `js/games/`, `js/views/` | Labs, games and pages |
| `js/physio.js` | The body simulation, ECG, nerve and gas equations |
| `js/net.js`, `js/league.js` | Live rooms, and the leaderboard |
| `models/` | 3D models: a compressed `.glb` inside `.json`, so that every web host serves it. The body comes in four files: the organs first, then bones, muscles and fine vessels |
| `art/` | Pictures for the 2D games: molecules, white cells, germs, the kidney tubule |
| `plates/` | Still pictures of the models, for the moment before a model has loaded and for devices without 3D |

## Please review before teaching with it

The lessons were written with the help of AI from standard textbook physiology. Have a tutor read them before they
are used for an exam course. This is teaching material. It is not medical advice.

Credits and licences: see [THIRD_PARTY.md](THIRD_PARTY.md) and the credits page inside the app.
