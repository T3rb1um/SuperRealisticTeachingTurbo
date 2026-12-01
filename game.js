'use strict';
/* =====================================================================
   Super Real Teaching Turbo – Prototyp
   Berufsschule, Klasse Technik 1
   Störer mit Vorwarnung, Präsenz, Tafel mit Arbeitsformen, Kopierer,
   Pult-Ablage, Tür mit Zuspätkommern.
   Alle Spielzahlen stehen hier oben im CONFIG-Objekt.
   Einheiten: Zeiten in Sekunden, Strecken in Kacheln (1 Kachel = 16 px).
   ===================================================================== */
const CONFIG = {
  lessonSeconds: 90,
  phases: { warmupEnd: 10, finalStart: 70 },   // Einstieg 0–10 s, Schlussspurt ab 70 s
  warmupMaxProblems: 1,
  maxProblems: 3,                               // max. gleichzeitige Probleme
  finalSpawnMult: 1.3,

  player: { speed: 3.4, radius: 0.28, reach: 1.15, issueReach: 0.6, cornerAssist: 0.45 },   // issueReach: Azubis mit Anliegen etwas weiter fangen

  presence: { radius: 3.0, show: true, blocksSpread: true },

  kids: {
    cols: [4, 8, 12, 16],       // Tisch-Mitten (x)
    rows: [2.6, 4.9, 7.2],      // Tisch-Oberkanten (y) → 12 Azubis
    deskWidth: 1.8,
    fidgetTime: 4.5,            // VORWARNUNG: so lange ist ein Kind zappelig, bevor es trödelt
    presenceCalm: 0.5,          // so lange musst du in der Nähe stehen, damit sich ein zappeliges Kind beruhigt
    idleToLoud: 8,
    spreadEvery: 5,
    spawnInterval: 8.5,         // Ø Sekunden zwischen neuen Unruhe-Fällen (wird mit der Arbeitsform multipliziert)
    spawnJitter: 0.5,
    scoldWorkingPenalty: 3,
  },

  // Arbeitsformen: An der Tafel mit 1/2/3 (oder Q) wählen, dann E halten.
  forms: [
    { name: 'EINZEL',  label: 'Einzelarbeit',  write: 1.5, duration: 20, noise: 0.5, learn: 0.6, sheets: false },
    { name: 'PARTNER', label: 'Partnerarbeit', write: 2.0, duration: 35, noise: 1.0, learn: 1.0, sheets: false },
    { name: 'GRUPPE',  label: 'Gruppenarbeit', write: 3.0, duration: 70, noise: 1.3, learn: 1.6, sheets: true },  // jede Gruppe (Spalte) braucht 1 Blatt
  ],
  startForm: 1,

  board: {
    keepProgress: 2.0,
    writingSpawnMult: 2.0,      // Rücken zur Klasse
    writingExtraLimit: 2,
    writingEscalateMult: 1.5,
    backstabChance: 0.3,
    emptyDelay: 4,
    waveEvery: 0.7,
    lowWarn: 0.25,
  },

  copier: {
    warmup: 2.5,                // Kopierer wärmt erst auf
    printEvery: 1.2,
    trayMax: 6,
    carryMax: 6,                // du nimmst alle Blätter aus dem Fach (dann sind die Hände voll → Pult)
    reach: 0.8,
    patience: 20,
    requestInterval: 16,
    requestJitter: 0.4,
    firstRequestAt: 12,
    cooldown: 10,               // nach vollem Auftrag + leerem Fach muss er abkühlen
  },

  // Austeilen: 1 Blatt in der Hand geht sofort. Aus einem Stapel musst du E halten und „frickeln“.
  give: { stackMin: 0.4, stackMax: 1.4 },

  deskStash: true,              // Pult: Stapel ablegen, einzelne Blätter schnell wieder nehmen (später Upgrade)
  deskStashMax: 6,              // so viele Blätter passen aufs Pult
  deskTakeEvery: 0.35,          // Pult: E halten nimmt alle 0,35 s ein weiteres Blatt

  door: {
    lateMin: 1, lateMax: 2,     // Zuspätkommer pro Stunde
    arriveFrom: 8, arriveTo: 45,
    patience: 12,               // danach klopft es lauter
    walkSpeed: 2.4,
    wantSheetChance: 0.8,       // Zuspätkommer fragen nach dem Hinsetzen meist sofort nach dem Blatt
  },

  order: {
    start: 100,
    recover: 0.6,
    drain: { idle: 0.8, loud: 1.6, boardEmpty: 1.0, waiting: 0.3, knock: 0.5, knockLoud: 1.0 },
  },

  // Lernfortschritt ist die Wertung. Ordnung bestimmt, wie gut gelernt wird.
  learning: {
    perKid: 0.1,                // Lernpunkte pro arbeitendem Azubi und Sekunde (Partnerarbeit, volle Ordnung)
    fullAt: 90,                 // ab dieser Ordnung lernt die Klasse voll, darunter anteilig
    stars: [40, 65, 95],        // Lernpunkte für 1/2/3 Sterne
  },

  events: {
    question: { firstAt: 18, every: 28, jitter: 0.4, patience: 15, explain: 1.0, bonus: 5, soothe: 10 },   // soothe: E beim Azubi = vertrösten (+10 s)   // „?“ → an der Tafel erklären
    wc:       { firstAt: 25, every: 40, jitter: 0.4, patience: 10, awayMin: 10, awayMax: 15 },  // „WC“ → beim Azubi E
    phone:    { chance: 0.4, from: 20, to: 70, warn: 2, orderHit: 6, drain: 1.5, hold: 1.0, refund: 3 },
    jamChance: 0.04,            // Papierstau pro Blatt (nie im ersten Auftrag der Stunde)
    jamHits: 4,                 // so oft E hämmern
  },

  taler: { perTask: 1, perStar: 5 },

  // Tür-Ereignisse: max. 1 pro Stunde, ab Woche 2 (nicht in der Klassenarbeit), Häufigkeit je Woche in week.block
  doorEvents: {
    from: 20, to: 55,
    weights: { intruder: 1, question: 1, news: 1.4 },
    knockTime: 3,                                    // Kollegen klopfen erst
    intruder: { drain: 0.8, radius: 4.5, stay: Infinity, reward: 2 },   // Schüler reißt die Tür auf – bleibt, bis man ihn rauswirft
    question: { hold: 2, reward: 2, patience: 20, drain: 0.3, fidgetEvery: 5, stay: 40 },  // Kollege mit Frage
    news: {                                          // Kollege mit Neuigkeit (Bildchen)
      stay: 20, listen: 1,
      copierBusy: 15,                                // Kopierer im Lehrerzimmer kaputt → Kollege belegt deinen
      cakeBonus: 8, cakeOrder: 70,                   // Kuchen: Bonus bei Ø Ordnung ab 70
      trainerAfter: 15, trainerStay: 12, trainerOrder: 70, trainerBonus: 10, trainerMalus: 5,
      heatTime: 10, heatShare: 0.4, heatSpawn: 2.5,  // „Hitzefrei?“-Gerücht
      kinds: ['toilet', 'copier', 'cake', 'trainer', 'heat'],
    },
  },
  clip: { carry: [0, 2, 4, 99], slow: 0.9 },
  // Praxishalle: Wartungsauftrag Radlader
  hall: {
    seat: 0.7,                 // Lernen an der Station
    fatigue: { time: 130, spawn: 0.8, learn: 0.3 },                               // Müdigkeit über die Doppelstunde
    pause: { time: 10, recover: 3 },                                              // Ansage PAUSE (1× pro Stunde)
    tempo: { time: 20, cooldown: 35, mult: 1.3, spawn: 1.5, fatigue: 0.25 },      // Ansage TEMPO
    helper: { mult: 0.5 },
    free: { rate: 0.6, spawn: 0.35, learn: 0.8 },                                  // FREI: ruhiger, aber langsamer                                                         // je helfendem Azubi +50 % eines Gruppenplatzes
    order: { matAt: 40, matSpread: [25, 45, 65], prepCap: 30, presenceBoost: 1.3, checkBonus: 4, bonus: 12, taler: 5 },   // Pakete, Meilensteine, Auftragsbonus; matSpread: Teil-Zeitpunkte der ersten drei Pakete (je Auftrag gemischt), damit nicht alle gleichzeitig wollen
    check: { hold: 1.2, patience: 22 },                                           // Abnahme
    mat:   { patience: 20, carry: 3 },                                            // Teile vom Werkzeugwagen
    leak:  { chance: 0.5, from: 20, to: 60, slipAfter: 18, slipEvery: 14, orderHit: 8, clean: 1.4 },   // Ölfleck
    motor: { chance: 0.5, from: 15, to: 70, drain: 0.6, spawn: 1.3 },            // Motor läuft laut
    climb: { chance: 0.4, from: 25, to: 75, warn: 2.5, drain: 1.2, orderHit: 5 }, // Radlader klettern
    wc:    { awayMin: 8, awayMax: 12 },
  },

  // SPS-Labor
  lab: {
    pc:   { firstAt: 14, every: 26, jitter: 0.4, patience: 14, hold: 1.5 },        // PC hängt → am Platz E halten
    plc:  { firstAt: 22, every: 32, jitter: 0.4, patience: 12 },                   // SPS im Stopp / Kabel → E tippen
    net:  { chance: 0.5, from: 30, to: 70, hold: 2.0, drain: 1.0, idleEvery: 4 },  // Netzwerk weg → am Netzwerkschrank E halten
    test: { firstAt: 12, jitter: 0.4, patience: 28, helpMult: 2.5, helpFail: 0.4, quitHold: 1.0 },
    // Schwierigkeit am Beamer: seat = Lernen am Platz, bonus/dur = Test, fail/estop = Pannen, ev = Häufigkeit von PC/SPS/Fragen, every = Testwünsche
    levels: [
      { name: 'LEICHT', label: 'Schwierigkeit leicht', seat: 0.25, noise: 0.8, bonus: 3,  dur: 5, fail: 0.10, estop: 0.05, ev: 0.7, every: 12 },
      { name: 'MITTEL', label: 'Schwierigkeit mittel', seat: 0.33, noise: 1.0, bonus: 4,  dur: 7, fail: 0.20, estop: 0.12, ev: 1.0, every: 14 },
      { name: 'SCHWER', label: 'Schwierigkeit schwer', seat: 0.45, noise: 1.2, bonus: 6,  dur: 9, fail: 0.30, estop: 0.20, ev: 1.4, every: 16 },
    ],
    switchWrite: 0.8,          // E halten am Beamer zum Umschalten
    switchPause: 2,            // danach lädt der Beamer, die Klasse wartet
    sheetMult: 2.5,            // Datenblatt-Wünsche kommen seltener
    pairBonus: 1.1,            // Paar arbeitet zusammen → lernt schneller
    spawnMult: 1.25,           // Störer etwas seltener
    robot: { speed: 1.8, stuckChance: 0.06 },      // bleibt nur selten (beim Ausliefern) hängen
  },         // Klemmbrett: so viele Blätter darf man beim Anschreiben halten
  tech: { fix: 6 },                                   // Azubi-Technikteam: Reparaturzeit
  tutor: { hold: 1.5, share: 0.5 },                   // Lernbegleitung: am Platz erklären

  teacher: 2,                   // Lehrkraft: 0 Frau Sommer, 1 Herr Brandt, 2 Herr Demir, 3 Frau Roth, 4 Frau Adeyemi

  // Woche: Mo–Fr, je 3 Stunden, nach jedem Tag Shop, am Freitag Klassenarbeit
  week: {
    days: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag'],
    lessonsPerDay: 2,
    examTarget: 560,            // Lernpunkte der Klasse in der Woche (9 Stunden) für einen Schnitt von 4,0
    cheatEvery: 9,              // Klassenarbeit: so oft (s) versucht jemand zu spicken
    cheatPatience: 6,           // so lange hast du Zeit, den Spicker zu erwischen
    examGrowth: 1.08,           // jede Woche wird die Klassenarbeit etwas schwerer (Abwechslung kommt durch die Räume)
    // Woche 1: jeden Tag etwas Neues
    newToday: ['Papierstau: Der Kopierer kann klemmen – dann E hämmern.', 'Handys: Vibriert es, schnell hin und E.', 'Besuch an der Tür: Kollegen mit Fragen oder Neuigkeiten.', 'Störenfried: Jemand reißt die Tür auf – mit E rauswerfen.', 'Test in der 2. Stunde.'],
    difficultyPerDay: 0.07,     // jeder Tag: Ereignisse ca. 7 % häufiger
    extraProblemEvery: 3,       // alle 3 Tage darf 1 Problem mehr gleichzeitig offen sein
    changerAfterDay: 2,         // nach Mittwoch: Game-Changer (1 aus 3)
    changerGrade: 3,
    // Berufsschulblock: 4 Wochen, jede bringt etwas Neues. doors = Chance auf Tür-Ereignis pro Stunde.
    block: [
      { name: 'Ankommen',      exam: 'Test',            news: 'Jeden Tag kommt etwas Neues dazu.', doors: 0.8, phones: true },
      { name: 'Alltag',        exam: 'Klassenarbeit',   news: 'Neu: Besuch an der Tür (Störenfried, Kollegen mit Fragen und Neuigkeiten) und Handys.', doors: 0.8, phones: true },
      { name: 'Praxishalle',   exam: 'Klassenarbeit',   news: 'Neu: Praxishalle! Stationsarbeit mit Rotation (mobile Tafel), Abnahmen, Material vom Werkzeugwagen. Der Ausbilder kommt täglich.', doors: 0.8, phones: true, trainerDaily: true },
      { name: 'Prüfungswoche', exam: 'Zwischenprüfung', news: 'Im SPS-Labor. Die Klasse ist nervös (mehr Unruhe) und es gibt 25 % weniger Taler. Freitag: Zwischenprüfung!', doors: 0.8, phones: true, nervous: 1.12, taler: 0.75 },
    ],
    examQuestionSoothes: 3,     // Klassenarbeit: so oft (spürbar, ≥ 1/3) vertrösten, dann gibt der Azubi auf
    printerNoise: { drain: 0.4, cheatMult: 1.5, offHold: 3 },   // Netzwerkdrucker brummt in der Klassenarbeit            // Klassenarbeit mit Note 3 oder besser: noch ein Game-Changer
  },
};
const BASE_CONFIG = structuredClone(CONFIG);

/* Tägliche Upgrades (Feierabend, für Taler, je 3 Stufen) */
const UPGRADES = [
  // allgemein (Lehrkraft, wirkt in jedem Raum)
  { id: 'shoes',    name: 'Turnschuhe',       desc: '+20 % Laufgeschwindigkeit pro Stufe.',                                cost: [25, 35, 50] },
  { id: 'patience', name: 'Geduldige Azubis', desc: 'Blatt-Wünsche, Fragen, WC und Klopfen warten 20 % länger.',           cost: [25, 35, 50] },
  { id: 'presence', name: 'Lehrerblick',      desc: 'Größerer Präsenz-Kreis.',                                             cost: [30, 45, 60] },
  { id: 'voice',    name: 'Klare Ansage',     desc: 'Ermahnen beruhigt auch die Nachbarn mit: erst zappelige, dann trödelnde, dann laute.', cost: [25, 35, 50] },
  { id: 'routine',  name: 'Routine',          desc: 'Fragen 20 % schneller erklären pro Stufe.',                           cost: [20, 30, 45] },
  { id: 'coffee',   name: 'Kaffee',           desc: 'In den ersten 20 s jeder Stunde +15 % Tempo pro Stufe.',               cost: [15, 25, 35] },
  // Klassenraum
  { id: 'chalk',    room: 'class', name: 'Gute Kreide',      desc: '20 % schneller an die Tafel schreiben pro Stufe.',                  cost: [25, 35, 50] },
  { id: 'copier',   room: 'class', name: 'Kopierer-Wartung', desc: 'Wärmt schneller auf, kühlt schneller ab, Papierstau wird seltener.', cost: [25, 35, 50] },
  { id: 'clip',     room: 'class', name: 'Klemmbrett',       desc: 'Mit Blättern in der Hand anschreiben: bis 2 / 4 / beliebig viele (10 % langsamer).', cost: [20, 30, 45] },
  { id: 'sort',     room: 'class', name: 'Sortierfach',      desc: 'Aus dem Stapel austeilen geht 25 % schneller pro Stufe.',            cost: [20, 30, 45] },
  // SPS-Labor
  { id: 'ssd',      room: 'lab', name: 'SSD-Rechner',        desc: 'PCs hängen seltener, Neustart geht schneller.',                       cost: [25, 35, 50] },
  { id: 'diag',     room: 'lab', name: 'Diagnose-Software',  desc: 'SPS-Stopp seltener, Fehlersuche (Fragen) schneller.',                cost: [25, 35, 50] },
  { id: 'estopr',   room: 'lab', name: 'Not-Aus-Routine',    desc: 'Not-Aus kommt seltener und ist schneller quittiert.',                cost: [20, 30, 45] },
  { id: 'switch',   room: 'lab', name: 'Netzwerk-Switch',    desc: 'Netzwerk fällt seltener aus und ist schneller wieder da.',           cost: [20, 30, 45] },
  { id: 'dual',     room: 'lab', req: 'plant2', name: 'Funk-Bedienpult', desc: 'Stell dich zwischen die beiden Teststationen (Bodenmarkierung): Mit E halten hilfst du an beiden gleichzeitig.', cost: [40] },
  { id: 'quick',    room: 'lab', name: 'Schnelltest',        desc: 'Tests an der Anlage laufen 12 % schneller pro Stufe.',               cost: [25, 35, 50] },
];
const upgradeOk = u => !u.room || u.room === ROOM_ID;

/* Raum-Ausbau: 3 Stufen je Raum, im Shop zu kaufen, im Raum sichtbar. Stufe 2 und 3: 1 aus 3 Game-Changern. */
const BUILD = {
  class: [{ cost: 60, opts: ['cozy'] }, { cost: 90, opts: ['tables', 'seating', 'light'] }, { cost: 120, opts: ['beamer', 'netprint', 'gong'] }],
  lab:   [{ cost: 60, opts: ['labtidy'] }, { cost: 90, opts: ['robot', 'light', 'phonebox'] }, { cost: 120, opts: ['sim', 'checker', 'rules'] }],
};
/* Raum-Ereignisse: am Ende eines bestimmten Tages in diesem Raum kommt jemand und erweitert den Raum – automatisch, ohne Kauf. */
const ROOM_EVENTS = {
  class: [{ day: 2, id: 'light',     who: 'Der Hausmeister', title: 'Eine Lärmampel für die Klasse',
            text: 'Kurz vor Feierabend schraubt der Hausmeister eine Lärmampel an die Wand. Ab morgen zeigt sie 3 s vorher, wer als Nächstes unruhig wird.' }],
  lab:   [{ day: 2, id: 'plant2',    who: 'Die Haustechnik', title: 'Die kleine Anlage läuft wieder',
            text: 'Nach dem Unterricht repariert die Haustechnik das kleine Förderband. Ab morgen ist es eine zweite Teststation: Wenn die große Anlage belegt ist, testen Paare dort (ohne deine Hilfe).' }],
  hall:  [{ day: 2, id: 'binderbox', who: 'Der Ausbilder', title: 'Bindemittel an der Hydraulik',
            text: 'Der Ausbilder stellt eine Kiste Ölbindemittel direkt neben die Hydraulikwände. Bei einem Ölfleck musst du nicht mehr bis zum Hochregal laufen.' }],
};
const buildLevel = () => (RUN && RUN.build && RUN.build[ROOM_ID]) || 0;

/* Game-Changer: Mittwoch und nach guter Klassenarbeit, 1 aus 3. Jeder hat einen kleinen Haken. */
const CHANGERS = [
  { id: 'opener',  name: 'Türöffner',             desc: 'Die Tür geht von selbst auf, kurz bevor das Klopfen laut wird.',               catch: 'Für Zuspätkommer gibt es keine Taler mehr.' },
  { id: 'review',  room: 'class', name: 'Wiederholungsaufgaben', desc: 'Ist die Tafel leer, arbeitet die Klasse an alten Aufgaben weiter und trödelt nicht.', catch: 'Dabei lernt sie nur 30 %.' },
  { id: 'rules',   name: 'Klassenregeln-Poster',  desc: 'Unruhige Azubis zappeln doppelt so lange, bevor sie trödeln.',                  catch: 'Falsch ermahnen kostet doppelt.' },
  { id: 'beamer',  room: 'class', name: 'Beamer',                desc: 'Du drehst der Klasse beim Schreiben nicht mehr den Rücken zu.',                 catch: '1× pro Tag: „Update wird installiert …“' },
  { id: 'netprint',room: 'class', name: 'Netzwerkdrucker',       desc: 'Der Kopierer druckt von selbst nach, sobald er leer und abgekühlt ist.',      catch: 'Er druckt nur 4 statt 6 Blätter.' },
  { id: 'helper',  name: 'Klassensprecher',       desc: 'Ein Azubi holt Blätter vom Pult und teilt sie selbst aus.',                     catch: 'Solange er unterwegs ist, lernt er nichts.' },
  { id: 'seating', name: 'Sitzplan',              desc: 'Laute Azubis stecken niemanden mehr an.',                                      catch: 'Partnerarbeit bringt 15 % weniger.' },
  { id: 'light',   name: 'Lärmampel',             desc: 'Zeigt 3 s vorher, wer als Nächstes unruhig wird.',                              catch: '–' },
  { id: 'tables',  room: 'class', name: 'Gruppentische',         desc: 'Gruppenarbeit braucht nur 2 statt 4 Blätter.',                                  catch: 'Gruppenarbeit ist etwas lauter.' },
  { id: 'phonebox',name: 'Handy-Garage',          desc: 'Keine Handys mehr im Unterricht.',                                             catch: 'Unruhe kommt etwas öfter.' },
  { id: 'gong',    name: 'Klangschale',           desc: '1× pro Stunde mit G (Handy: Taste G) alle Unruhigen sofort beruhigen.',          catch: '–' },
  { id: 'techteam',name: 'Azubi-Technikteam',     desc: 'Bei Papierstau geht ein Azubi zum Kopierer und repariert ihn (ca. 6 s).',       catch: 'Er lernt dabei nichts, um ihn herum wird es kurz unruhig.' },
  { id: 'tutor',   room: 'class', name: 'Lernbegleitung',        desc: 'Fragen auch am Platz klären: beim Azubi E halten (1,5 s).',                    catch: 'Am Platz gibt es nur den halben Lernbonus.' },
  { id: 'robot',   name: 'Fahrroboter',           room: 'lab', desc: 'Der Fahrroboter holt Datenblätter vom Drucker und bringt sie zu den Paaren.', catch: 'Er ist langsam und bleibt manchmal hängen (E zum Anschubsen).' },
  { id: 'plant2',  room: 'lab', name: 'Zweite Teststation', desc: 'Die kleine Anlage unten testet mit, wenn die große belegt ist.', catch: 'Dort kannst du nicht helfen, Tests dauern normal lang.' },
  { id: 'sim',     room: 'lab', name: 'Simulation am PC',   desc: 'Paare testen erst virtuell: Tests schlagen nur halb so oft fehl.', catch: 'Tests bringen 20 % weniger Bonus.' },
  { id: 'checker', room: 'lab', name: 'Azubi-Prüfer',       desc: 'Ein Azubi steht an der Anlage und hilft bei jedem Test (1,6× schneller, seltener Fehler).', catch: 'Er lernt dabei selbst nichts.' },
  { id: 'cozy',    room: 'class', build: true, name: 'Gemütlich einrichten', desc: 'Pflanzen, Lichterkette, Leselampe: Ordnung erholt sich 50 % schneller.', catch: '–' },
  { id: 'binderbox', room: 'hall', build: true, name: 'Bindemittel an der Hydraulik', desc: 'Bindemittel steht direkt neben den Hydraulikwänden.', catch: '–' },
  { id: 'labtidy', room: 'lab', build: true, name: 'Neue Monitore & Kabelordnung', desc: 'PCs hängen 30 % seltener.', catch: '–' },
  { id: 'helper2', name: 'Klassensprecher+',      desc: 'Der Klassensprecher holt Blätter auch aus dem Kopierer.', req: 'helper',        catch: 'Er ist öfter unterwegs und lernt dann nichts.' },
];

/* ---------------------------------------------------------------- Basis */
const T = 32, OX = 64, OY = 96, WALL_H = 80, SW = 768, SH = 432;
let RW = 20, RH = 10;                                   // Raumgröße in Feldern (die Praxishalle ist größer)
const U = T / 16;   // Pixel-Maßstab gegenüber dem alten 16-px-Raster

const cv = document.getElementById('game');
let ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;

const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = arr => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sx = x => Math.round(OX + x * T);
const sy = y => Math.round(OY + y * T);
function R(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }

/* ------------------------------------------------------------- Palette */
const PAL = {
  outside: '#262430',
  floorA: '#c99a66', floorB: '#bd8e5b', floorLine: '#9c7246', floorFleck: '#b08354',
  wall: '#f1e4c8', wallShade: '#e6d6b4', wainscot: '#7f9a7a', wainscotDark: '#6a8566', trim: '#fbf3e2',
  wallTop: '#4a4658', wallTopLight: '#625d74',
  board: '#2f5d4a', boardDark: '#244a3b', frame: '#7c868f', frameDark: '#5d666e', chalk: '#f4f1e6',
  desk: '#e2b882', deskFront: '#5d666e', deskDark: '#454c53',
  chair: '#3f4552', chairDark: '#2c313b',
  skin: ['#f6d3b0', '#e8b48c', '#c98d62', '#8d5a3c'],
  hair: ['#3b2a1e', '#7a4a2a', '#d9b25a', '#1e1a26', '#a8582d', '#4a3a32'],
  jacket: ['#3d4f7a', '#6b7280', '#4f6b4f', '#2f2f38', '#a8443c', '#4f7fbf', '#5a4a6b', '#3d4f7a', '#7a6a4f', '#2f4f5a', '#6b3d3d', '#4f7fbf'],
  accent: ['#e8823c', '#c9d3dc', '#f2c14e', '#e8823c', '#f2e6d0', '#f2c14e', '#9ad0e8', '#c9d3dc', '#e8823c', '#f2c14e', '#d9d0c0', '#e8823c'],
  cap: ['#d94a3a', '#2f2f38', '#f2c14e'],
  dark: '#26232e', white: '#fff8ec',
  yellow: '#f7d154', red: '#e8534a', blue: '#5ca7e8', orange: '#f29a4e', grey: '#c9c6d0',
};

/* ---------------------------------------------- Mini-Pixelschrift 3×5 */
const GLYPHS = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111',
  '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001010010010',
  '8': '111101111101111', '9': '111101111001111', '+': '000010111010000', '-': '000000111000000',
  '!': '010010010000010', '?': '111001011000010', ' ': '000000000000000', '=': '000111000111000',
  '.': '000000000000010', ':': '000010000010000', '/': '001001010100100', '&': '010101010101011',
  'A': '010101111101101', 'B': '110101110101110', 'C': '011100100100011', 'D': '110101101101110',
  'E': '111100110100111', 'F': '111100110100100', 'G': '011100101101011', 'H': '101101111101101',
  'I': '111010010010111', 'J': '001001001101010', 'K': '101101110101101', 'L': '100100100100111',
  'M': '101111111101101', 'N': '110101101101101', 'O': '010101101101010', 'P': '110101110100100',
  'Q': '010101101110011', 'R': '110101110101101', 'S': '011100010001110', 'T': '111010010010010',
  'U': '101101101101111', 'V': '101101101101010', 'W': '101101111111101', 'X': '101101010101101',
  'Y': '101101010010010', 'Z': '111001010100111',
};
function ltext(str, x, y, color, sc = 1) {
  ctx.fillStyle = color;
  x = Math.round(x); y = Math.round(y);
  for (let i = 0; i < str.length; i++) {
    const g = GLYPHS[str[i]] || GLYPHS[' '];
    for (let p = 0; p < 15; p++) if (g[p] === '1') ctx.fillRect(x + (i * 4 + (p % 3)) * sc, y + ((p / 3) | 0) * sc, sc, sc);
  }
}
function ptext(str, x, y, color, outline = PAL.dark, sc = 2) {
  const x0 = Math.round(x - (str.length * 4 - 1) * sc / 2), y0 = Math.round(y);
  if (outline) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]]) ltext(str, x0 + ox * sc, y0 + oy * sc, outline, sc);
  ltext(str, x0, y0, color, sc);
}

/* Tafelbilder: Berufsschule Metall/Elektro. Zeile 0 = Überschrift, 1–4 = Aufgaben. */
const EXAM_SUBJECT = { lines: ['KLASSENARBEIT', 'RUHE BITTE!', 'KEIN SPICKEN', 'HANDYS AUS', 'VIEL ERFOLG!'], fig: 'gears' };
// Tafelbilder je Fach. teacher = Index in TEACHERS (0 Sommer, 1 Brandt, 2 Demir, 3 Roth, 4 Adeyemi)
const SUBJECTS = [
  // Herr Demir – Metalltechnik (auch Frau Sommer)
  { teacher: [2, 0], lines: ['GETRIEBE', 'I = Z2 : Z1', 'Z1 = 12', 'Z2 = 36', 'I = ?'], fig: 'gears' },
  { teacher: [2, 0], lines: ['WELLE-NABE', '1. PASSFEDER', '2. KEILWELLE', '3. PRESSVERB.', '4. VORTEILE?'], fig: 'shaft' },
  { teacher: [2, 0], lines: ['PASSUNGEN', '1. H7 / G6', '2. SPIEL', '3. UEBERMASS', '4. TOLERANZ'], fig: 'fit' },
  { teacher: [2, 0], lines: ['PNEUMATIK', '1. ZYLINDER', '2. 5/2-WEGEV.', '3. DROSSEL', '4. SCHALTPLAN'], fig: 'cylinder' },
  // Herr Brandt – Elektrotechnik
  { teacher: [1], lines: ['OHMSCHES GES.', 'U = R X I', 'R = 220', 'U = 12 V', 'I = ?'], fig: 'circuit' },
  { teacher: [1], lines: ['REIHENSCHALT.', 'R = R1 + R2', 'R1 = 100', 'R2 = 220', 'R = ?'], fig: 'series' },
  { teacher: [1], lines: ['LEISTUNG', 'P = U X I', 'U = 230 V', 'I = 2 A', 'P = ?'], fig: 'bulb' },
  { teacher: [1], lines: ['SPS GRUNDL.', '1. UND', '2. ODER', '3. NICHT', '4. TABELLE'], fig: 'gate' },
  // Frau Roth – Englisch
  { teacher: [3], lines: ['VOCABULARY', 'SCREW-SCHRAUBE', 'NUT-MUTTER', 'GEAR-ZAHNRAD', 'DRILL-BOHRER'], fig: 'wrench' },
  { teacher: [3], lines: ['SIMPLE PAST', 'WORK-WORKED', 'GO-WENT', 'SEE-SAW', 'MAKE-MADE'], fig: 'speech' },
  { teacher: [3], lines: ['SAFETY FIRST', 'WEAR GLOVES!', 'WEAR GOGGLES!', 'NO PHONES!', 'STOP BUTTON'], fig: 'warn' },
  // Frau Adeyemi – BWL
  { teacher: [4], lines: ['KOSTEN', '1. FIXKOSTEN', '2. VARIABEL', '3. GESAMT = ?', '4. PRO STUECK'], fig: 'chart' },
  { teacher: [4], lines: ['BESCHAFFUNG', '1. ANFRAGE', '2. ANGEBOT', '3. BESTELLUNG', '4. RECHNUNG'], fig: 'flow' },
  { teacher: [4], lines: ['AUSBILDUNG', '1. VERTRAG', '2. RECHTE', '3. PFLICHTEN', '4. PROBEZEIT'], fig: 'pie' },
];
const teacherSubjects = () => { if (typeof isLab === 'function' && isLab()) return LAB_SUBJECTS; const s = SUBJECTS.filter(x => x.teacher.includes(CONFIG.teacher || 0)); return s.length ? s : SUBJECTS; };

/* ----------------------------------------------------------- Sound */
let actx = null;
function initAudio() {
  if (actx) return;
  try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; }
  musicStart();
}
/* Musik: kleine, gemütliche Schleife (Lo-Fi-Chiptune), komplett per Code erzeugt. M schaltet sie an/aus. */
const music = { on: true, next: 0, step: 0, gain: null, timer: null };
try { music.on = localStorage.getItem('kig_music') !== 'off'; } catch (e) { /* egal */ }
const MUSIC = {
  bpm: 84,
  // Akkorde je 2 Takte: Fmaj7 – Em7 – Dm7 – Cmaj7 (warm, leicht melancholisch)
  chords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]],
  bass: [41, 40, 38, 36],
  // Melodie (16tel-Raster, 32 Schritte pro Akkord, 0 = Pause), pentatonisch
  mel: [72, 0, 0, 69, 0, 0, 67, 0, 69, 0, 0, 0, 72, 0, 74, 0, 76, 0, 0, 74, 0, 72, 0, 0, 69, 0, 0, 0, 0, 0, 0, 0,
        71, 0, 0, 67, 0, 0, 64, 0, 67, 0, 69, 0, 71, 0, 0, 0, 74, 0, 0, 71, 0, 69, 0, 0, 67, 0, 0, 0, 0, 0, 0, 0,
        69, 0, 0, 72, 0, 0, 74, 0, 72, 0, 69, 0, 67, 0, 0, 0, 65, 0, 0, 67, 0, 69, 0, 0, 72, 0, 0, 0, 0, 0, 0, 0,
        67, 0, 0, 64, 0, 0, 67, 0, 71, 0, 0, 0, 72, 0, 0, 0, 71, 0, 67, 0, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
};
// SPS-Labor: kühler, elektronischer, gleichmäßiger Puls wie eine laufende Anlage, dazu kleine Piep-Töne
const LAB_MUSIC = {
  bpm: 100,
  chords: [[57, 60, 64, 71], [53, 57, 60, 64], [50, 53, 57, 60], [52, 55, 59, 62]],   // Am9 – Fmaj7 – Dm7 – Em7
  bass: [45, 41, 38, 40],
  seq: [0, 2, 1, 3, 2, 1, 3, 2],                                                      // Sequencer-Arpeggio (Akkordtöne)
  mel: [0, 0, 0, 0, 76, 0, 0, 0, 0, 0, 74, 0, 72, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 71, 0, 72, 0, 0, 0, 0, 0,
        0, 0, 0, 0, 72, 0, 0, 0, 0, 0, 69, 0, 0, 0, 0, 0, 72, 0, 74, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
        0, 0, 0, 0, 69, 0, 0, 0, 72, 0, 0, 0, 74, 0, 0, 0, 0, 0, 77, 0, 76, 0, 0, 0, 74, 0, 0, 0, 0, 0, 0, 0,
        0, 0, 0, 0, 71, 0, 0, 0, 0, 0, 74, 0, 0, 0, 76, 0, 0, 0, 0, 0, 0, 0, 0, 0, 79, 0, 76, 0, 74, 0, 71, 0],
  beeps: { 29: 96, 61: 93, 93: 98, 110: 91, 125: 96 },                               // Piep-Töne (wie Maschinen-Quittungen)
};
let noiseBuf = null;
function mnoise(t, dur, vol, hp, dest) {
  if (!noiseBuf) { noiseBuf = actx.createBuffer(1, actx.sampleRate * 0.3, actx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const n = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  n.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = hp;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f).connect(g).connect(dest); n.start(t); n.stop(t + dur + 0.02);
}
function mkick(t, vol, dest) {
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  o.connect(g).connect(dest); o.start(t); o.stop(t + 0.2);
}
function mbassPulse(m, t, dur, vol, cutoff, dest) {   // Sägezahn durch Tiefpass = weicher, pulsierender Synth-Bass
  const o = actx.createOscillator(), f = actx.createBiquadFilter(), g = actx.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(mtof(m), t);
  f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff, t); f.frequency.exponentialRampToValueAtTime(cutoff * 0.4, t + dur); f.Q.value = 6;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f).connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
function labMusicStep(st, t, sx16) {
  const M = LAB_MUSIC, ci = Math.floor(st / 32), ch = M.chords[ci], dest = music.gain;
  const wob = 500 + 300 * Math.sin(st / 128 * Math.PI * 2);                         // Filter öffnet und schließt langsam
  if (st % 32 === 0) ch.forEach((m, i) => mnote(m, t + i * 0.01, sx16 * 31, 'triangle', 0.014, dest));          // leiser Flächen-Akkord
  if (st % 2 === 0) mbassPulse(M.bass[ci] + (st % 8 === 6 ? 12 : 0), t, sx16 * 1.6, 0.06, wob, dest);         // Achtel-Puls
  if (st % 4 === 0) mkick(t, 0.07, dest);                                                                         // leiser Kick
  if (st % 4 === 2) mnoise(t, 0.05, 0.025, 7000, dest);                                                           // Hi-Hat
  if (st % 16 === 12) mnoise(t, 0.12, 0.02, 2500, dest);                                                          // Clap-artig
  mnote(ch[M.seq[st % 8]] + 12, t, sx16 * 0.9, 'square', st % 2 ? 0.004 : 0.007, dest);                          // Sequencer
  const m = M.mel[st]; if (m) mnote(m, t, sx16 * 3.5, 'triangle', 0.036, dest);                                   // Melodie
  const b = M.beeps[st]; if (b) { mnote(b, t, 0.06, 'sine', 0.025, dest); mnote(b, t + 0.09, 0.06, 'sine', 0.02, dest); }   // Piep-Piep
}
// Praxishalle: Werkstatt-Groove, Amboss-Schläge, ab und zu ein Motor, alles etwas hallig
const HALL_MUSIC = {
  bpm: 92,
  chords: [[52, 59, 64], [48, 55, 60], [50, 57, 62], [47, 54, 59]],                  // Em – C – D – Bm
  bass: [40, 36, 38, 35],
  mel: [0, 0, 0, 0, 71, 0, 0, 74, 0, 0, 76, 0, 0, 0, 74, 0, 71, 0, 0, 0, 0, 0, 0, 0, 67, 0, 69, 0, 71, 0, 0, 0,
        0, 0, 0, 0, 72, 0, 0, 71, 0, 0, 67, 0, 0, 0, 64, 0, 67, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
        0, 0, 0, 0, 74, 0, 0, 76, 0, 0, 78, 0, 0, 0, 76, 0, 74, 0, 0, 0, 0, 0, 0, 0, 69, 0, 71, 0, 74, 0, 0, 0,
        0, 0, 0, 0, 71, 0, 0, 69, 0, 0, 66, 0, 0, 0, 67, 0, 71, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
};
function hallBus() {                                   // trockener Weg + Hall (Faltung mit erzeugtem Nachhall)
  if (music.hall) return music.hall;
  const dry = actx.createGain(), send = actx.createGain(), conv = actx.createConvolver();
  const len = actx.sampleRate * 2.2, ir = actx.createBuffer(2, len, actx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
  conv.buffer = ir; send.gain.value = 0.35;
  dry.connect(music.gain); dry.connect(send); send.connect(conv); conv.connect(music.gain);
  music.hall = dry; return dry;
}
function manvil(t, vol, dest) {                        // metallischer Schlag (Amboss/Schraubenschlüssel)
  [523, 1244, 1856].forEach((f, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(vol / (i + 1), t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35 - i * 0.08); o.connect(g).connect(dest); o.start(t); o.stop(t + 0.4); });
  mnoise(t, 0.06, vol * 0.8, 2500, dest);
}
function mmotor(t, dur, vol, dest) {                   // Motor: tiefer Sägezahn, dreht hoch und wieder runter
  const o = actx.createOscillator(), o2 = actx.createOscillator(), f = actx.createBiquadFilter(), g = actx.createGain();
  o.type = 'sawtooth'; o2.type = 'square';
  for (const [osc, m] of [[o, 1], [o2, 0.5]]) { osc.frequency.setValueAtTime(38 * m, t); osc.frequency.linearRampToValueAtTime(72 * m, t + dur * 0.4); osc.frequency.linearRampToValueAtTime(44 * m, t + dur); }
  f.type = 'lowpass'; f.frequency.setValueAtTime(220, t); f.frequency.linearRampToValueAtTime(520, t + dur * 0.4); f.frequency.linearRampToValueAtTime(240, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.4); g.gain.setValueAtTime(vol, t + dur - 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f); o2.connect(f); f.connect(g).connect(dest); o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
}
function hallMusicStep(st, t, sx16) {
  const M = HALL_MUSIC, ci = Math.floor(st / 32), ch = M.chords[ci], dest = hallBus();
  const sw = st % 2 ? sx16 * 0.33 : 0;                                              // Shuffle
  if (st % 8 === 0) mkick(t, 0.065, dest);
  if (st % 8 === 4) manvil(t, 0.03, dest);                                          // Schlag auf 2 und 4
  if (st % 2 === 0) mnoise(t + sw, 0.04, 0.018, 8000, dest);                        // Hi-Hat
  if (st % 8 === 0 || st % 8 === 3 || st % 8 === 6) mbassPulse(M.bass[ci], t, sx16 * 2, 0.045, 700, dest);   // gezupfter Bass
  if (st % 4 === 2) ch.forEach((m, i) => mnote(m + 12, t + sw + i * 0.012, sx16 * 1.6, 'triangle', 0.012, dest));   // Akkord-Anschlag
  const m = M.mel[st]; if (m) mnote(m, t, sx16 * 2.5, 'square', 0.014, dest);
  if (st === 16 || st === 80) mmotor(t, 3.2, 0.035, dest);                          // Motor im Hintergrund
  if (st === 118) for (let i = 0; i < 8; i++) mnoise(t + i * 0.045, 0.02, 0.03, 3000, dest);   // Ratsche
}
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function mnote(m, t, dur, type, vol, dest) {
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(mtof(m), t);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
function musicTick() {
  if (!actx || !music.on) return;
  const track = state === 'title' ? 'class' : typeof isLab === 'function' && isLab() ? 'lab' : typeof isHall === 'function' && isHall() ? 'hall' : 'class';
  const sixteenth = 60 / (track === 'lab' ? LAB_MUSIC.bpm : track === 'hall' ? HALL_MUSIC.bpm : MUSIC.bpm) / 4;
  if (music.track !== track) { music.track = track; music.step = 0; }                // Raumwechsel → Stück von vorn
  if (music.next < actx.currentTime) music.next = actx.currentTime + 0.05;
  while (music.next < actx.currentTime + 0.25) {
    if (track === 'lab') { labMusicStep(music.step % 128, music.next, sixteenth); music.next += sixteenth; music.step++; continue; }
    if (track === 'hall') { hallMusicStep(music.step % 128, music.next, sixteenth); music.next += sixteenth; music.step++; continue; }
    const st = music.step % 128, ci = Math.floor(st / 32), t = music.next, ch = MUSIC.chords[ci];
    if (st % 16 === 0) ch.forEach((m, i) => mnote(m, t + i * 0.015, sixteenth * 15, 'triangle', 0.022, music.gain));   // Pad
    if (st % 8 === 0) mnote(MUSIC.bass[ci], t, sixteenth * 6, 'sine', 0.09, music.gain);                              // Bass
    if (st % 4 === 2) mnote(ch[(st / 4 | 0) % 4] + 12, t, sixteenth * 2, 'square', 0.008, music.gain);               // Arpeggio
    const m = MUSIC.mel[st]; if (m) mnote(m, t, sixteenth * 3, 'square', 0.018, music.gain);                          // Melodie
    if (st % 4 === 0 && st % 8 !== 0) {                                                                               // leiser Shaker
      const n = actx.createBufferSource(), buf = actx.createBuffer(1, 800, actx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const g = actx.createGain(); g.gain.value = 0.02; n.buffer = buf; n.connect(g).connect(music.gain); n.start(t);
    }
    music.next += sixteenth; music.step++;
  }
}
function musicStart() {
  if (!actx || music.timer) return;
  music.gain = actx.createGain(); music.gain.gain.value = 0.5; music.gain.connect(actx.destination);
  music.next = actx.currentTime + 0.1;
  music.timer = setInterval(musicTick, 100);
}
function toggleMusic() {
  music.on = !music.on;
  try { localStorage.setItem('kig_music', music.on ? 'on' : 'off'); } catch (e) { /* egal */ }
  if (music.gain) music.gain.gain.setTargetAtTime(music.on ? 0.5 : 0, actx.currentTime, 0.1);
}

function blip(freq, dur = 0.08, type = 'square', vol = 0.04, delay = 0) {
  if (!actx) return;
  const t0 = actx.currentTime + delay;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
const sfx = {
  scold: () => { blip(880, 0.06); blip(1320, 0.08, 'square', 0.03, 0.05); },
  calm: () => blip(990, 0.05, 'triangle', 0.03),
  wrong: () => blip(160, 0.18, 'sawtooth', 0.04),
  loud: () => blip(220, 0.12, 'triangle', 0.05),
  chalk: () => blip(rand(1800, 2400), 0.02, 'square', 0.012),
  done: () => { blip(660, 0.08); blip(990, 0.12, 'square', 0.04, 0.08); },
  paper: () => { blip(1200, 0.04, 'triangle', 0.04); blip(1600, 0.05, 'triangle', 0.03, 0.04); },
  fiddle: () => blip(rand(700, 900), 0.03, 'triangle', 0.02),
  print: () => blip(500, 0.05, 'square', 0.025),
  start: () => { blip(300, 0.06, 'square', 0.03); blip(450, 0.06, 'square', 0.03, 0.07); },
  knock: (loud) => { blip(120, 0.06, 'square', loud ? 0.07 : 0.04); blip(120, 0.06, 'square', loud ? 0.07 : 0.04, 0.12); },
  door: () => { blip(260, 0.1, 'triangle', 0.05); blip(390, 0.12, 'triangle', 0.04, 0.08); },
  ring: () => { [1320, 1568, 1320, 1568].forEach((f, i) => blip(f, 0.07, 'square', 0.035, i * 0.08)); },
  buzz: () => { blip(90, 0.15, 'sawtooth', 0.03); blip(90, 0.15, 'sawtooth', 0.03, 0.25); },
  jam: () => { blip(140, 0.25, 'sawtooth', 0.05); },
  hit: () => { blip(rand(90, 130), 0.06, 'square', 0.06); },
  gong: () => { [523, 784, 1046].forEach((f, i) => blip(f, 1.2, 'sine', 0.06, i * 0.05)); },
  rattle: () => { for (let i = 0; i < 8; i++) blip(rand(80, 160), 0.05, 'square', 0.03, i * 0.15); },
  select: () => blip(1400, 0.03, 'square', 0.03),
  bell: () => { [784, 659, 523].forEach((f, i) => blip(f, 0.35, 'triangle', 0.06, i * 0.22)); },
};

/* ------------------------------------------------------------ Eingabe */
const keys = new Set();
const isHold = () => keys.has('KeyE') || keys.has('Space');

/* --------------------------------------------------- Touch-Steuerung */
// Links: Daumen irgendwo auflegen und ziehen = Stick (wandert mit, wenn man zu weit zieht).
// Rechts: E (tippen/halten), Q (Arbeitsform wechseln), Pause, ggf. Klangschale.
const touch = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
const isTouchDevice = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
const STICK = { dead: 4, max: 40 };
const pad = { active: false, x: 0, y: 0 };                      // Gamepad-Stick (gamepad.js)
// Vollbild (PC: Taste F oder Schaltfläche oben rechts, Handy: [ ]-Taste)
const isIOS = /iPhone|iPod/.test(navigator.userAgent) || (/iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 && !document.fullscreenEnabled && !document.webkitFullscreenEnabled);
const isStandalone = () => navigator.standalone === true || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
const canFullscreen = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
function toggleFullscreen() {
  const el = document.documentElement;
  const fail = () => toast(isIOS
    ? 'iPhone kann im Browser kein Vollbild. In Safari: Teilen-Knopf → „Zum Home-Bildschirm“. Von dort startet das Spiel ohne Leisten.'
    : isTouchDevice
      ? 'Vollbild klappt hier nicht (z. B. in WhatsApp oder einer Vorschau). Im Chrome öffnen oder im Chrome-Menü „Zum Startbildschirm hinzufügen“.'
      : 'Vollbild ist hier nicht erlaubt. Einmal ins Spiel klicken und nochmal F drücken.');
  if (isStandalone()) { toast('Läuft schon als App vom Startbildschirm – mehr Vollbild geht nicht.'); return; }
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else {
      const fn = el.requestFullscreen || el.webkitRequestFullscreen;
      if (!fn || !canFullscreen()) { fail(); return; }
      const r = fn.call(el);
      if (r && r.then) r.then(() => { try { if (isTouchDevice) screen.orientation.lock('landscape').catch(() => {}); } catch (err) { /* egal */ } }).catch(fail);
    }
  } catch (err) { fail(); }
}
document.addEventListener('fullscreenchange', () => setTimeout(fit, 50));
document.addEventListener('webkitfullscreenchange', () => setTimeout(fit, 50));

function setupTouch() {
  if (isTouchDevice) document.body.classList.add('touch');
  const stick = $('stick'), knob = $('knob');
  const place = () => { stick.style.left = touch.ox + 'px'; stick.style.top = touch.oy + 'px'; };
  if (isTouchDevice) { document.body.appendChild($('hud')); document.body.appendChild($('overlay')); }   // Anzeigen in die linke Spalte
  window.addEventListener('pointerdown', e => {                 // Stick: frei auf der linken Bildschirmhälfte
    if (e.pointerType === 'mouse' || touch.active || state !== 'play') return;
    if (e.target.closest('#pad, button, #overlay, #hud')) return;
    if (e.clientX > innerWidth * 0.5 || e.clientY < 70) return;        // oben links liegen die kleinen Tasten
    initAudio();
    touch.active = true; touch.id = e.pointerId; touch.ox = e.clientX; touch.oy = e.clientY; touch.x = touch.y = 0;
    place(); stick.hidden = false; knob.style.transform = 'translate(-50%, -50%)';
    e.preventDefault();
  }, { passive: false });
  window.addEventListener('pointermove', e => {
    if (!touch.active || e.pointerId !== touch.id) return;
    let dx = e.clientX - touch.ox, dy = e.clientY - touch.oy, d = Math.hypot(dx, dy);
    if (d > STICK.max) {                                          // Stick wandert mit dem Daumen mit
      touch.ox += dx / d * (d - STICK.max); touch.oy += dy / d * (d - STICK.max); place();
      dx = e.clientX - touch.ox; dy = e.clientY - touch.oy; d = STICK.max;
    }
    if (d < STICK.dead) { touch.x = touch.y = 0; } else { touch.x = dx / d; touch.y = dy / d; }
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    e.preventDefault();
  }, { passive: false });
  const end = e => { if (e.pointerId !== touch.id) return; touch.active = false; touch.x = touch.y = 0; stick.hidden = true; };
  window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);

  // Langes Drücken darf keine Textauswahl und kein Kontextmenü auslösen
  if (isTouchDevice) {
    document.addEventListener('contextmenu', e => { if (!e.target.closest('.card')) e.preventDefault(); });
    document.addEventListener('selectstart', e => { if (!e.target.closest('.card')) e.preventDefault(); });
  }
  const btn = (id, down, up) => {
    const el = $(id);
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); initAudio(); el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch (err) { /* egal */ } down(); });
    el.addEventListener('touchstart', e => e.preventDefault(), { passive: false });       // iOS: keine Lupe/Auswahl beim Halten
    const off = e => { el.classList.remove('on'); if (up) up(); };
    el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
  };
  btn('btnE', () => { keys.add('KeyE'); if (state === 'play') tap(); }, () => keys.delete('KeyE'));
  btn('btnQ', () => state === 'play' && selectForm(G.formSel + 1));
  btn('btnG', () => state === 'play' && useGong());
  btn('btnM', () => { toggleMusic(); $('btnM').textContent = music.on ? '♪' : '–'; });
  btn('btnF', () => {});                                                 // Vollbild erst beim Loslassen: Android erlaubt es nicht beim Antippen
  $('btnF').addEventListener('pointerup', e => { e.preventDefault(); toggleFullscreen(); });
  btn('btnZ', toggleView);
  $('btnZ').textContent = cam.mode === 'zoom' ? '-' : '+';
  $('fsBtn').addEventListener('click', e => { e.preventDefault(); toggleFullscreen(); $('fsBtn').blur(); });
  btn('btnP', () => { if (state === 'play') openMenu(); else if (state === 'pause') closeMenu(); });
  $('overlay').addEventListener('pointerdown', e => {
    initAudio();
    const b = e.target.closest('[data-buy]');
    if (b && state === 'shop') { buy(+b.dataset.buy); return; }
    const bb = e.target.closest('[data-build]');
    if (bb && state === 'shop') { buyBuild(bb.dataset.build); return; }
    const sv = e.target.closest('[data-save]');
    if (sv && state === 'end') { saveGame(+sv.dataset.save); return; }
    const ld = e.target.closest('[data-load]');
    if (ld && state === 'title') { loadGame(+ld.dataset.load); return; }
    const tt = e.target.closest('[data-title]');
    if (tt && state === 'title') { titleSub(tt.dataset.title); return; }
    if (state === 'titlesub') { const ld2 = e.target.closest('[data-load]'); if (ld2) { loadGame(+ld2.dataset.load); return; } if (e.target.closest('.go')) titleScreen(); return; }
    const rb = e.target.closest('[data-room]');
    if (rb && state === 'title') { pickRoom(+rb.dataset.room); return; }
    const tb = e.target.closest('[data-teacher]');
    if (tb && state === 'title') { pickTeacher(+tb.dataset.teacher); return; }
    const pr = e.target.closest('[data-prep]');
    if (pr && state === 'prep') { togglePrep(+pr.dataset.prep); return; }
    const pk = e.target.closest('[data-pick]');
    if (pk && state === 'choice') { pickChanger(+pk.dataset.pick); return; }
    if (['title', 'prep', 'end', 'shop', 'exam', 'roomev'].includes(state)) { if (e.target.closest('.go')) advance(); }   // sonst: Text scrollen
    else if (state === 'rules') { if (e.target.closest('.go')) openMenu(); }
    else if (state === 'pause') { const mb = e.target.closest('[data-menu]'); if (mb && mb.dataset.menu !== 'fs') menuAction(mb.dataset.menu); }
  });
  $('overlay').addEventListener('pointerup', e => {                          // Vollbild aus dem Menü: erst beim Loslassen (Android)
    const mb = e.target.closest('[data-menu="fs"]'); if (mb && state === 'pause') menuAction('fs');
  });
}

/* -------------------------------------------------------------- Welt */
const STATIC_BLOCKS = [
  { x0: 1.4, y0: 0.0, x1: 4.6, y1: 1.45, name: 'Lehrertisch' },
  { x0: 4.9, y0: 0.0, x1: 6.7, y1: 0.7, name: 'Regal' },
  { x0: 0.0, y0: 8.3, x1: 2.1, y1: 10, name: 'Kopierer' },
  { x0: 18.9, y0: 0.0, x1: 20, y1: 0.95, name: 'Pflanze' },
  { x0: 19.2, y0: 2.6, x1: 20, y1: 4.2, name: 'Schaltschrank' },
  { x0: 19.0, y0: 6.0, x1: 20, y1: 7.0, name: 'Werkzeugwagen' },
  { x0: 19.3, y0: 9.2, x1: 20, y1: 10, name: 'Feuerlöscher' },
];
const BOARD = { x0: 7, x1: 13, zoneY: 1.9 };
const DOOR = { x0: 16.4, x1: 18.8, zoneY: 9.0, cx: 17.6 };
const blockByName = n => STATIC_BLOCKS.find(b => b.name === n);

let state = 'title';     // title | play | pause | end
let G = null;
let debug = false;
let lessonNo = 0;
let RUN = null;            // der aktuelle Durchgang (Woche, Tag, Taler, Upgrades)
let best = 0;
try { best = +(localStorage.getItem('kig_best_weeks') || 0); } catch (e) { best = 0; }

/* Lehrkräfte zur Auswahl (Index in TEACHERS, render.js) mit kleiner Eigenschaft (ca. 10–15 %) */
const TEACHER_PICK = [
  { idx: 2, trait: 'Organisationstalent', desc: 'Kopierer wärmt 30 % schneller auf, kühlt schneller ab, kaum Papierstau. Austeilen 40 % schneller. Trägt in der Halle 4 Teile.',
    apply: C => { C.give.stackMin *= 0.6; C.give.stackMax *= 0.6; C.copier.warmup *= 0.7; C.copier.cooldown *= 0.8; C.copier.jamSkip = 0.6; C.hall.mat.carry = 4; },
    routine: 'sheets', pool: ['warm', 'board', 'calm', 'sleep'] },
  { idx: 1, trait: 'Ruhepol', desc: 'Präsenz-Kreis 15 % größer, läuft dafür 5 % langsamer.',
    apply: C => { C.presence.radius *= 1.15; C.player.speed *= 0.95; },
    routine: 'calm', pool: ['talk', 'board', 'faq', 'sheets'] },
  { idx: 3, trait: 'Flink', desc: 'Läuft 8 % schneller.',
    apply: C => { C.player.speed *= 1.08; },
    routine: 'sleep', pool: ['board', 'sheets', 'warm', 'clear'] },
  { idx: 4, trait: 'Erfahren', desc: 'Ihre Nähe beruhigt auch trödelnde Azubis. Zappelige doppelt so schnell ruhig, Fragen 30 % schneller erklärt.',
    apply: C => { C.kids.presenceCalm *= 0.5; C.events.question.explain *= 0.7; C.kids.calmIdle = true; },
    routine: 'faq', pool: ['clear', 'talk', 'calm', 'sheets'] },
];
let teacherPick = 0;
try { teacherPick = clamp(+(localStorage.getItem('kig_teacher') || 0), 0, TEACHER_PICK.length - 1); } catch (e) { teacherPick = 0; }

/* Vorbereitung vor jedem Tag: Jede Lehrkraft hat eine feste Routine (automatisch).
   Mit steigenden Tagen kommen Wahlkarten aus ihrem eigenen Stapel dazu (Mo/Di: 0, ab Mi: 1, ab Woche 2: 2). */
const PREP = {
  sheets: { name: 'Blätter vorkopiert',    desc: 'Jede Stunde startet mit 2 Blättern auf dem Pult.' },
  board:  { name: 'Tafelbild vorbereitet', desc: 'Die 1. Stunde startet mit Gruppenarbeit (die Gruppen wollen gleich ihre Blätter).' },
  sleep:  { name: 'Ausgeschlafen',         desc: 'Du läufst heute 8 % schneller.' },
  warm:   { name: 'Kopierer vorgeheizt',   desc: 'In der 1. Stunde muss der Kopierer nicht aufwärmen.' },
  calm:   { name: 'Ruhiger Einstieg',      desc: 'In den ersten 15 s jeder Stunde gibt es 30 % weniger Unruhe.' },
  faq:    { name: 'Fragen vorbereitet',    desc: 'Du erklärst Fragen doppelt so schnell, sie bringen 2 Lernpunkte extra.' },
  talk:   { name: 'Klassengespräch',       desc: 'In der 1. Stunde erholt sich die Ordnung doppelt so schnell.' },
  clear:  { name: 'Klare Ansage',          desc: 'In den ersten 30 s jeder Stunde steckt niemand andere an.' },
  // je Raum andere Bedeutung derselben Karte (Kopierer/Tafel spielen dort keine Rolle)
  labprep:   { name: 'Anlage vorbereitet',        desc: 'In der 1. Stunde gibt es an der Anlage keinen Not-Aus.' },
  pcboot:    { name: 'Rechner hochgefahren',      desc: 'Heute hängen die PCs 40 % seltener.' },
  testplan:  { name: 'Testplan vorbereitet',      desc: 'Heute laufen die Tests an der Anlage 20 % schneller.' },
  parts:     { name: 'Teile bereitgelegt',        desc: 'Jede Doppelstunde startest du mit vollen Händen Teilen.' },
  binderprep:{ name: 'Bindemittel bereitgestellt', desc: 'Heute läuft in der Halle kein Öl aus.' },
  orderplan: { name: 'Auftrag besprochen',        desc: 'Alle Arbeitspakete starten bei 15 %.' },
};
const PREP_ROOM = { lab: { sheets: 'labprep', warm: 'pcboot', board: 'testplan' }, hall: { sheets: 'parts', warm: 'binderprep', board: 'orderplan' } };
const prepCard = id => PREP[(PREP_ROOM[ROOM_ID] || {})[id] || id];
const prepPicks = () => { const lvl = (RUN.week - 1) * CONFIG.week.days.length + RUN.day; return lvl < 2 ? 0 : lvl < 5 ? 1 : 2; };
const prepOn = id => !!(RUN && (RUN.prep[id] || TEACHER_PICK[RUN.teacherPick].routine === id));

/* Spielstände: 3 Plätze im Browser (localStorage). Gespeichert wird am Ende einer Stunde. */
const SAVE_SLOTS = 3;
function readSave(n) { try { return JSON.parse(localStorage.getItem('kig_save_' + n) || 'null'); } catch (e) { return null; } }
function saveLabel(sv) {
  if (!sv) return 'leer';
  const r = sv.run, d = new Date(sv.at);
  const tn = TEACHERS[TEACHER_PICK[r.teacherPick].idx].name;
  return `Woche ${r.week}, ${CONFIG.week.days[r.day]}, nach Std. ${r.lesson + 1} · ${tn} · ${r.taler} T · ${d.toLocaleDateString('de-DE')} ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`;
}
function saveGame(n) {
  try { localStorage.setItem('kig_save_' + n, JSON.stringify({ at: Date.now(), run: RUN })); }
  catch (e) { toast('Speichern hat nicht geklappt (der Browser erlaubt hier keinen Speicher).'); return; }
  sfx.done(); toast('Gespeichert auf Platz ' + n + '.');
  const el = document.querySelector(`[data-save="${n}"] .sl`); if (el) el.textContent = saveLabel(readSave(n));
}
function loadGame(n) {
  const sv = readSave(n); if (!sv) { sfx.wrong(); return; }
  RUN = sv.run; teacherPick = RUN.teacherPick;
  RUN.kidLearn = RUN.kidLearn || new Array(12).fill(0); RUN.kidFocus = RUN.kidFocus || new Array(12).fill(1);
  applyModifiers(); newLesson();
  state = 'end'; advance();                                    // weiter mit dem, was nach der Stunde kam
}
function saveSlotsHtml(mode) {   // mode: 'save' (Ende der Stunde) oder 'load' (Titel)
  const rows = [];
  for (let n = 1; n <= SAVE_SLOTS; n++) {
    const sv = readSave(n);
    if (mode === 'load' && !sv) continue;
    rows.push(`<button class="slot" data-${mode}="${n}"><span class="k">${n}</span><span class="sl">${saveLabel(sv)}</span></button>`);
  }
  return rows.length ? `<div class="slots">${rows.join('')}</div>` : '';
}

// Meldungen an eine einbettende Seite (z. B. Lernplattform im iframe). Ohne Elternfenster passiert nichts.
function notifyHost(type, data = {}) {
  try { if (window.parent && window.parent !== window) window.parent.postMessage({ source: 'super-real-teaching-turbo', type, ...data }, '*'); } catch (e) { /* egal */ }
}
function newRun() { notifyHost('start', { room: ROOM_PICKS[roomPick], teacher: TEACHERS[TEACHER_PICK[teacherPick].idx].name }); RUN = { week: 1, day: 0, lesson: 0, taler: 0, weekLearn: 0, up: {}, ch: {}, queue: [], teacherPick, prep: {}, kidLearn: new Array(12).fill(0), kidFocus: new Array(12).fill(1), grades: [], stars: 0, roomPick, build: {} }; newDay(); }
function newDay() {
  RUN.jamLesson = randInt(0, CONFIG.week.lessonsPerDay - 1); RUN.beamerUpdate = true; RUN.prep = {};
  RUN.trainerLesson = blk().trainerDaily ? (RUN.day === CONFIG.week.days.length - 1 ? 0 : randInt(0, CONFIG.week.lessonsPerDay - 1)) : -1;
  const tp = TEACHER_PICK[RUN.teacherPick];
  RUN.prepOffer = tp.pool.filter(id => id !== tp.routine).sort(() => Math.random() - 0.5).slice(0, 3);
}   // 1× pro Tag Papierstau / Beamer-Update
const has = id => !!(RUN && RUN.ch[id]);
const blk = () => { const B = CONFIG.week.block; return B[Math.min(B.length, RUN ? RUN.week : 1) - 1]; };
const examName = () => blk().exam;
const isFinalWeek = () => RUN && RUN.week >= CONFIG.week.block.length;
const upLevel = id => (RUN && RUN.up[id]) || 0;

// Setzt CONFIG auf die Grundwerte zurück und rechnet Tages-Schwierigkeit und Upgrades ein.
function applyModifiers() {
  const base = structuredClone(BASE_CONFIG);
  for (const key of Object.keys(base)) CONFIG[key] = base[key];
  if (typeof enterRoom === 'function') enterRoom(roomFor());
  const tp = TEACHER_PICK[RUN ? RUN.teacherPick : teacherPick] || TEACHER_PICK[0];
  CONFIG.teacher = tp.idx;
  if (!RUN) return;
  tp.apply(CONFIG);
  // Vorbereitung des Tages
  if (prepOn('sleep')) CONFIG.player.speed *= 1.08;
  if (prepOn('warm') && RUN.lesson === 0) CONFIG.copier.warmup = 0;
  if (prepOn('faq')) { CONFIG.events.question.explain *= 0.5; CONFIG.events.question.bonus += 2; }
  if (prepOn('talk') && RUN.lesson === 0) CONFIG.order.recover *= 2;
  const W = CONFIG.week, lvl = Math.min(4, RUN.day) + (RUN.week - 1) * 1.5;   // Woche 1 steigt, danach nur noch leicht
  const d = 1 + W.difficultyPerDay * lvl;
  CONFIG.kids.spawnInterval /= d;
  CONFIG.copier.requestInterval /= d;
  CONFIG.events.question.every /= d;
  CONFIG.events.wc.every /= d;
  CONFIG.events.phone.chance = Math.min(0.9, CONFIG.events.phone.chance + 0.05 * lvl);
  CONFIG.events.jamChance += 0.01 * lvl;
  CONFIG.maxProblems += Math.floor(lvl / W.extraProblemEvery);
  CONFIG.door.lateMax += Math.floor(lvl / 5);
  if (!blk().phones || (RUN.week === 1 && RUN.day < 1)) CONFIG.events.phone.chance = 0;   // Handys ab Dienstag
  if (blk().nervous) CONFIG.kids.spawnInterval /= blk().nervous;
  // tägliche Upgrades
  CONFIG.player.speed *= 1 + 0.2 * upLevel('shoes');
  CONFIG.deskStashMax += 3 * upLevel('pult');                     // (alte Spielstände)
  CONFIG.events.question.explain *= Math.pow(0.8, upLevel('routine'));
  CONFIG.player.coffee = 0.15 * upLevel('coffee');
  CONFIG.give.stackMin *= Math.pow(0.75, upLevel('sort')); CONFIG.give.stackMax *= Math.pow(0.75, upLevel('sort'));
  if (has('cozy')) CONFIG.order.recover *= 1.5;
  CONFIG.copier.warmup = CONFIG.copier.warmup ? Math.max(0.5, CONFIG.copier.warmup - 0.6 * upLevel('copier')) : 0;   // vorgeheizt bleibt 0
  CONFIG.copier.cooldown = Math.max(3, CONFIG.copier.cooldown - 2.3 * upLevel('copier'));
  CONFIG.forms.forEach(f => { f.write *= Math.pow(0.8, upLevel('chalk')); });
  CONFIG.presence.radius += 0.5 * upLevel('presence');
  const pat = 1 + 0.2 * upLevel('patience');
  CONFIG.copier.patience *= pat; CONFIG.events.question.patience *= pat; CONFIG.events.wc.patience *= pat; CONFIG.door.patience *= pat;
  // Game-Changer
  if (has('opener')) CONFIG.door.autoOpen = true;
  if (has('review')) CONFIG.board.review = true;
  if (has('rules')) { CONFIG.kids.fidgetTime *= 2; CONFIG.kids.scoldWorkingPenalty *= 2; }
  if (has('beamer')) CONFIG.board.beamer = true;
  if (has('netprint')) { CONFIG.copier.auto = true; CONFIG.copier.trayMax = 4; }
  if (has('helper')) CONFIG.helper = true;
  if (isLab()) {                                                  // Labor-Upgrades und Ausbau
    const LB = CONFIG.lab;
    LB.pc.every *= Math.pow(1.25, upLevel('ssd')) * (has('labtidy') ? 1.3 : 1); LB.pc.hold *= Math.pow(0.75, upLevel('ssd'));
    LB.plc.every *= Math.pow(1.25, upLevel('diag')); CONFIG.events.question.explain *= Math.pow(0.8, upLevel('diag'));
    LB.levels.forEach(lv => { lv.estop *= Math.pow(0.6, upLevel('estopr')); lv.dur *= Math.pow(0.88, upLevel('quick')); if (has('sim')) { lv.fail *= 0.5; lv.bonus *= 0.8; } });
    LB.test.quitHold *= Math.pow(0.7, upLevel('estopr'));
    LB.net.chance *= Math.pow(0.6, upLevel('switch')); LB.net.hold *= Math.pow(0.7, upLevel('switch'));
    if (prepOn('warm')) LB.pc.every *= 1 / 0.6;                                 // Rechner hochgefahren
    if (prepOn('board')) LB.levels.forEach(lv => { lv.dur *= 0.8; });           // Testplan vorbereitet
    if (prepOn('sheets') && RUN.lesson === 0) LB.levels.forEach(lv => { lv.estop = 0; });   // Anlage vorbereitet
  }
  if (has('seating')) { CONFIG.kids.noSpread = true; CONFIG.forms[1].learn *= 0.85; }
  if (has('light')) CONFIG.forecast = true;
  if (has('tables')) { CONFIG.forms[2].groupSheets = 2; CONFIG.forms[2].noise += 0.2; }
  if (isHall()) {                                             // Praxishalle: Doppelstunde, mobile Tafel = Ansagen
    CONFIG.board.beamer = true;
    CONFIG.week.lessonsPerDay = 1;                            // 1 Doppelstunde pro Tag
    [['HELFER', 'Helfer einteilen'], ['TEMPO', 'Tempo machen'], ['FREI', 'Freies Arbeiten']].forEach(([n, l], i) =>
      Object.assign(CONFIG.forms[i], { name: n, label: 'Doppelstunde', write: 1.0, learn: 1, noise: 1, sheets: false, groupSheets: 0 }));
    const examL = RUN.day === CONFIG.week.days.length - 1;    // Freitag: Arbeit in normaler Länge
    if (!examL) {
      const f = 2; CONFIG.lessonSeconds *= f; CONFIG.phases.finalStart = CONFIG.lessonSeconds - 20;
      CONFIG.learning.stars = CONFIG.learning.stars.map(v => v * f);
      CONFIG.door.arriveTo *= f; CONFIG.events.phone.from *= f; CONFIG.events.phone.to *= f;
      CONFIG.doorEvents.from *= f; CONFIG.doorEvents.to *= f;
    }
  }
  if (isLab()) {                                              // SPS-Labor: Beamer statt Tafel, Aufgaben statt Arbeitsformen
    CONFIG.board.beamer = true;
    CONFIG.lab.levels.forEach((lv, i) => Object.assign(CONFIG.forms[i], { name: lv.name, label: lv.label, write: CONFIG.lab.switchWrite, learn: lv.seat, noise: lv.noise, sheets: false, groupSheets: 0 }));
    CONFIG.kids.spawnInterval *= CONFIG.lab.spawnMult;
    CONFIG.copier.requestInterval *= CONFIG.lab.sheetMult; CONFIG.copier.firstRequestAt *= 2;
  }
  if (has('phonebox')) { CONFIG.events.phone.chance = 0; CONFIG.kids.spawnInterval *= 0.9; }
}
// Ziel der Klassenarbeit; in Fachräumen sammelt man pro Woche weniger Lernpunkte, deshalb dort niedriger
const ROOM_EXAM = { class: 1, lab: 0.75, hall: 0.8 };
function examTarget() { return Math.round(CONFIG.week.examTarget * Math.pow(CONFIG.week.examGrowth, RUN.week - 1) * (ROOM_EXAM[ROOM_ID] || 1)); }
let totalTaler = 0;
let clockT = 0;
let gust = 0, nextGust = rand(5, 10);

/* Die Klasse Technik 1: 12 Azubis mit eigenem Look */
const SKIN = ['#f9dcc0', '#f0c39c', '#d9a07a', '#b07850', '#8a5638', '#5e3a24'];
const LOOKS = [
  { name: 'Jonas',   skin: SKIN[1], hair: '#3b2a1e', style: 'short',    jacket: '#3d4f7a', accent: '#e8823c', glasses: true },
  { name: 'Amara',   skin: SKIN[5], hair: '#1e1a1a', style: 'afro',     jacket: '#4f6b4f', accent: '#f2c14e' },
  { name: 'Lena',    skin: SKIN[0], hair: '#d9b25a', style: 'long',     jacket: '#7a5a8a', accent: '#f2e6d0' },
  { name: 'Can',     skin: SKIN[3], hair: '#2a1e1a', style: 'undercut', jacket: '#2f2f38', accent: '#e8823c', dye: '#3fb8b0' },
  { name: 'Tim',     skin: SKIN[2], hair: '#4a3a32', style: 'cap',      jacket: '#a8443c', accent: '#f2e6d0', cap: '#2f2f38', beard: true },
  { name: 'Nia',     skin: SKIN[4], hair: '#1e1a26', style: 'braids',   jacket: '#4f7fbf', accent: '#f2c14e', phones: true },
  { name: 'Mia',     skin: SKIN[0], hair: '#b5582d', style: 'bun',      jacket: '#6b7280', accent: '#9ad0e8', glasses: true },
  { name: 'Felix',   skin: SKIN[1], hair: '#5a4030', style: 'buzz',     jacket: '#2f4f5a', accent: '#e8823c', beard: true },
  { name: 'Sofia',   skin: SKIN[3], hair: '#2a1e1a', style: 'curly',    jacket: '#b8823a', accent: '#f2e6d0' },
  { name: 'Kofi',    skin: SKIN[5], hair: '#141018', style: 'buzz',     jacket: '#3d4f7a', accent: '#f2c14e', phones: true },
  { name: 'Ronja',   skin: SKIN[2], hair: '#d97aa8', style: 'ponytail', jacket: '#4f6b4f', accent: '#f2e6d0' },
  { name: 'Paul',    skin: SKIN[1], hair: '#7a4a2a', style: 'short',    jacket: '#5a4a6b', accent: '#e8823c', glasses: true },
];

function makeKids() {
  if (typeof isLab === 'function' && isLab()) return makeLabKids();
  if (typeof isHall === 'function' && isHall()) return makeHallKids();
  const kids = [];
  const K = CONFIG.kids;
  K.rows.forEach((dy, r) => K.cols.forEach((cx, c) => {
    const i = kids.length;
    kids.push({
      i, r, c, cx, dy,
      x: cx, y: dy + 1.05,
      block: { x0: cx - K.deskWidth / 2, y0: dy, x1: cx + K.deskWidth / 2, y1: dy + 1.15 },
      state: 'work', t: 0, pres: 0, spreadT: 0, knockT: 0, phase: rand(0, 6.28), annoyed: 0, calm: 0, flip: Math.random() < 0.5,
      ...LOOKS[i % LOOKS.length],
      item: i % 4,                   // Tisch: 0 Laptop, 1 Multimeter, 2 Zahnrad, 3 Messschieber
      wx: 0, wy: 0, path: null, face: 'up', walk: 0,
    });
  }));
  return kids;
}

function newLesson() {
  lessonNo++;
  G = {
    t: 0, order: CONFIG.order.start, orderInt: 0, taler: 0,
    loss: { stoerer: 0, tafel: 0, kopierer: 0, tuer: 0, fehl: 0 },
    m: { free: 0, probInt: 0, maxOpen: 0 },
    supply: 100, formIdx: CONFIG.startForm, formSel: CONFIG.startForm,
    subject: pick(teacherSubjects()), nextSubject: null,
    writing: false, writeProg: 0, writeIdle: 0, needRelease: false,
    emptyT: 0, waveT: 0,
    spawnT: CONFIG.kids.spawnInterval, sheetT: CONFIG.copier.firstRequestAt,
    copier: { tray: 0, printing: false, warm: 0, t: 0, cool: 0, jam: false, hits: 0, jobDone: false, shake: 0, jobs: 0, rattle: 0 }, carry: 0, stash: 0, give: null,
    grab: null, explainProg: 0, explaining: false, learn: 0, learnRate: 0, laughT: 0,
    qT: CONFIG.events.question.firstAt, wcT: CONFIG.events.wc.firstAt,
    phoneAt: Math.random() < CONFIG.events.phone.chance ? rand(CONFIG.events.phone.from, CONFIG.events.phone.to) : null,
    doorOpen: 0,
    p: { x: 10, y: 2.1, face: 'down', walk: 0, moving: false },
    kids: makeKids(), floats: [], parts: [],
    drainNow: { stoerer: 0, tafel: 0, kopierer: 0, tuer: 0 },
    gongLeft: has('gong') ? 1 : 0, gongFx: 0,
    exam: !!RUN && RUN.day === CONFIG.week.days.length - 1 && RUN.lesson === CONFIG.week.lessonsPerDay - 1, cheatT: 6,
    jamPlan: !!RUN && RUN.jamLesson === RUN.lesson && Math.random() >= 0.3 * upLevel('copier') + (CONFIG.copier.jamSkip || 0), forecastKid: null, beamerDelay: 0,
  };
  // Vorbereitung des Tages
  if (prepOn('sheets') && !usesNav()) G.stash = Math.min(2, CONFIG.deskStashMax);
  if (prepOn('board') && RUN.lesson === 0 && !G.exam && !usesNav()) { G.formIdx = G.formSel = 2; G.prepGroups = true; }
  if (G.exam) { G.subject = EXAM_SUBJECT; G.formIdx = G.formSel = 0; }
  if (typeof RD === 'function') { G.p.x = RD().start.x; G.p.y = RD().start.y; }
  if (isLab()) labInitLesson();
  if (isHall()) hallInitLesson();
  const DE = CONFIG.doorEvents;
  G.npc = null; G.npcProg = 0; G.tutor = null; G.trainerAt = null; G.heatT = 0;
  G.doorEvAt = RUN && !G.exam && (RUN.week > 1 || RUN.day >= 2) && Math.random() < blk().doors ? rand(DE.from, DE.to) : null;   // Tür ab Mittwoch
  if (RUN && !G.exam && RUN.trainerLesson === RUN.lesson) G.trainerAt = rand(25, 60);
  G.printerOn = G.exam && has('netprint'); G.printerOff = null; G.formFx = 0;
  // Zuspätkommer: Platz bleibt leer, später klopft es
  const late = randInt(CONFIG.door.lateMin, CONFIG.door.lateMax);
  const pool = G.kids.slice();
  for (let n = 0; n < late; n++) {
    const k = pool.splice((Math.random() * pool.length) | 0, 1)[0];
    k.state = 'away'; k.late = true; k.arriveAt = rand(CONFIG.door.arriveFrom, CONFIG.door.arriveTo);
    k.door = isLab() && Math.random() < 0.5 ? 1 : 0;              // im Labor auch über die Hintertür
  }
}

/* --------------------------------------------------------- Kollision */
function allBlocks() { return STATIC_BLOCKS.concat(G.kids.map(k => k.block)); }
function blockedAt(x, y) {
  const r = CONFIG.player.radius;
  if (x < r || x > RW - r || y < 0.35 || y > RH - r) return true;
  for (const b of allBlocks()) {
    const cx = clamp(x, b.x0, b.x1), cy = clamp(y, b.y0, b.y1);
    if ((x - cx) ** 2 + (y - cy) ** 2 < r * r) return true;
  }
  return false;
}
function distToBlock(px, py, b) {
  const cx = clamp(px, b.x0, b.x1), cy = clamp(py, b.y0, b.y1);
  return Math.hypot(px - cx, py - cy);
}

/* ------------------------------------------------------------ Regeln */
const form = () => CONFIG.forms[G.formIdx];
const isProblem = k => k.state === 'idle' || k.state === 'loud';
const isSeated = k => !['away', 'knock', 'walk'].includes(k.state);
const presenceOn = () => !G.writing || !!CONFIG.board.beamer;
const backTurned = () => G.writing && !CONFIG.board.beamer;   // Rücken zur Klasse
const inPresence = k => presenceOn() && Math.hypot(G.p.x - k.x, G.p.y - (k.y - 0.4)) <= CONFIG.presence.radius;
const inBoardZone = () => G.p.y < BOARD.zoneY && G.p.y > (BOARD.y0 || -1) && G.p.x > BOARD.x0 && G.p.x < BOARD.x1;
const inDoorZone = () => G.p.y > DOOR.zoneY && G.p.x > DOOR.x0 && G.p.x < DOOR.x1;
const inDoor2Zone = () => { const d = RD().door2; return !!d && G.p.y < d.zoneY && G.p.x > d.x0 && G.p.x < d.x1; };
const knocksAt = n => G.kids.some(k => k.state === 'knock' && (k.door || 0) === n);
const atCopier = () => distToBlock(G.p.x, G.p.y, blockByName('Kopierer')) <= CONFIG.copier.reach;
const atDesk = () => CONFIG.deskStash && distToBlock(G.p.x, G.p.y, blockByName('Lehrertisch')) <= 0.7;
function npcNear() {
  const n = G.npc;
  if (!n || n.stage !== 'stay') return null;
  return Math.hypot(G.p.x - n.x, G.p.y - n.y) <= 1.7 ? n : null;
}
function openProblems() {
  return G.kids.filter(k => ['fidget', 'idle', 'loud', 'wait', 'knock', 'question', 'wc', 'phone', 'cheat', 'pc', 'plc', 'mat', 'psa', 'climb', 'wcq', 'leak'].includes(k.state)).length + (G.supply <= 0 && !CONFIG.board.review ? 1 : 0);
}
function phaseName() {
  if (G.t < CONFIG.phases.warmupEnd) return 'Einstieg';
  if (G.t >= CONFIG.phases.finalStart) return 'Schlussspurt';
  return 'Arbeitsphase';
}

function currentTarget() {
  const lt = labTarget() || hallTarget(); if (lt) return lt;  // Labor/Halle: Stationen gehen vor
  if (inBoardZone()) return { type: 'board' };
  const nn = npcNear();
  if (nn && nn.kind === 'intruder') return { type: 'npc' };
  if (inDoorZone() && knocksAt(0)) return { type: 'door' };
  if (inDoor2Zone() && knocksAt(1)) return { type: 'door2' };
  if (nn) return { type: 'npc' };
  if (atCopier()) return { type: 'copier' };
  if (atDesk() && (G.carry > 0 || G.stash > 0)) return { type: 'desk' };
  let best = null, bs = 1e9;
  for (const k of G.kids) {
    if (!isSeated(k)) continue;
    const d = distToBlock(G.p.x, G.p.y, k.block);
    if (d > CONFIG.player.reach + CONFIG.player.issueReach) continue;
    const prio = k.state === 'wait' ? (G.carry > 0 ? 20 : 5) : (k.state === 'phone' || k.state === 'phoneSoon') ? 15 : k.state === 'cheat' ? 12 : (isProblem(k) || ['wc', 'pc', 'plc', 'mat', 'psa', 'climb', 'climbSoon', 'check', 'wcq'].includes(k.state)) ? 10 : k.state === 'test' ? 7 : (k.state === 'fidget' || k.state === 'question') ? 8 : 0;
    if (prio === 0 && d > CONFIG.player.reach) continue;               // ohne Anliegen nur in normaler Reichweite
    if (d - prio < bs) { bs = d - prio; best = k; }                    // mit Anliegen gewinnt immer (kein versehentliches Ermahnen)
  }
  return best ? { type: 'kid', kid: best } : null;
}

function float(x, y, text, color) { G.floats.push({ x, y, text, color, t: 0 }); }
function puff(x, y, color, n = 8) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, 6.28), v = rand(10, 28) * U;
    G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10 * U, t: 0, life: rand(0.3, 0.6), color });
  }
}
function flashHands() { const h = $('hands'); h.classList.remove('flash'); void h.offsetWidth; h.classList.add('flash'); }
const clipCap = () => CONFIG.clip.carry[Math.min(3, upLevel('clip'))];
function handsFull() { float(sx(G.p.x), sy(G.p.y) - 72, '!', PAL.red); sfx.wrong(); flashHands(); }
function reward(k) {
  G.taler += CONFIG.taler.perTask;
  float(sx(k ? k.x : G.p.x), sy(k ? k.y : G.p.y) - 64, '+' + CONFIG.taler.perTask, PAL.yellow);
}
function voiceCalm(k) {                       // Upgrade „Klare Ansage“: Nachbarn hören mit
  const lv = upLevel('voice'); if (!lv) return;
  const ok = ['fidget', 'idle', 'loud'].slice(0, lv);
  for (const o of spreadNeighbors(k)) if (o !== k && ok.includes(o.state)) { backToWork(o, 1.5); puff(sx(o.x), sy(o.y) - 44, PAL.white, 3); }
}
function makeIdle(k) { k.state = 'idle'; k.t = 0; k.spreadT = 0; }
function backToWork(k, calm) {
  k.state = G.supply <= 0 && !CONFIG.board.review && !isHall() ? 'done' : 'work'; k.t = 0; k.pres = 0; k.spreadT = 0; k.calm = calm;
  if (k.needsSheet && !G.exam) k.state = 'wait';                  // will immer noch sein Blatt
  if (isLab() && G.netDown && k.state !== 'wait') k.state = 'net';  // ohne Netzwerk geht am PC nichts
}

function useCopier() {
  const C = G.copier, CC = CONFIG.copier;
  if (C.busy > 0) { float(sx(CPX()), sy(CPY()) - 60, 'BESETZT', PAL.orange); sfx.wrong(); return; }   // Kollege kopiert gerade
  if (C.jam) {                                   // Papierstau: draufklopfen
    C.hits++; C.shake = 0.15; sfx.hit();
    if (C.hits >= CONFIG.events.jamHits) { C.jam = false; C.hits = 0; sfx.start(); float(sx(CPX()), sy(CPY()) - 60, 'OK', PAL.white); }
    return;
  }
  const take = Math.min(C.tray, CC.carryMax - G.carry);
  if (take > 0) { C.tray -= take; G.carry += take; sfx.paper(); }
  else if (C.tray > 0) handsFull();
  if (C.tray === 0 && C.jobDone) { C.jobDone = false; C.cool = CC.cooldown; }
  if (!C.printing && !C.jobDone && C.cool <= 0 && C.tray < CC.trayMax) { C.printing = true; C.warm = 0; C.t = 0; sfx.start(); }
  else if (take === 0 && C.cool > 0) { float(sx(CPX()), sy(CPY()) - 60, 'HEISS', PAL.orange); }
}
function sendToWC(k) {
  k.needsWC = false; k.state = 'walk'; k.leaving = true;
  k.wx = k.x; k.wy = k.y;
  const ax = k.cx + 2;
  if (isHall()) return hallSendToWC(k);
  k.path = usesNav() ? findPath(k.x, k.y, DOOR.cx, RH - 0.2) : [{ x: ax, y: k.y }, { x: ax, y: 9.1 }, { x: DOOR.cx, y: 9.8 }];
  reward(k); sfx.calm();
}
// Pult: E tippen = mit Blättern alles ablegen, ohne Blätter 1 nehmen. E halten = Blatt für Blatt aufnehmen.
function deskTap() {
  if (G.carry > 0) {
    const put = Math.min(G.carry, CONFIG.deskStashMax - G.stash);
    if (put <= 0) { handsFull(); return; }
    G.stash += put; G.carry -= put;
    sfx.paper();
  } else deskTakeOne();
}
function deskTakeOne() {
  if (G.stash <= 0 || G.carry >= CONFIG.copier.carryMax) return false;
  G.stash--; G.carry++;
  float(sx(DKX()), sy(DKY()) - 44, String(G.carry), PAL.white);
  sfx.paper();
  return true;
}
function giveSheet(k) {
  G.carry--;
  k.needsSheet = false;
  backToWork(k, 1.5);
  k.state = 'work';                     // mit Blatt hat der Azubi Arbeit, auch wenn die Tafel leer ist
  reward(k);
  puff(sx(k.x), sy(k.y) - 36, PAL.white, 6);
  sfx.paper();
}
function letIn(auto, door) {
  const knocking = G.kids.filter(k => k.state === 'knock' && (door === undefined || (k.door || 0) === door));
  knocking.forEach((k, n) => {
    k.state = 'walk';
    if (usesNav()) {
      const d2 = (k.door || 0) === 1 ? RD().door2 : null;
      k.wx = d2 ? d2.cx : DOOR.cx + n * 0.5; k.wy = d2 ? d2.cy : RH - 0.25;
      k.path = findPath(k.wx, k.wy, k.x, k.y);
    } else {
      const ax = k.cx + 2;
      k.wx = DOOR.cx + n * 0.5; k.wy = 9.75;
      k.path = [{ x: ax, y: 9.1 }, { x: ax, y: k.y }, { x: k.cx, y: k.y }];
    }
    if (!auto) reward(null);
  });
  G.doorOpen = 1.2;
  sfx.door();
}

function tap() {
  const tg = currentTarget();
  if (!tg) return;
  if (labTap(tg) || hallTap(tg)) return;
  if (tg.type === 'door2') { letIn(false, 1); return; }
  if (tg.type === 'board') { if (G.carry > clipCap()) handsFull(); return; }
  if (tg.type === 'door') { letIn(false, 0); return; }
  if (tg.type === 'npc') { npcTap(); return; }
  if (tg.type === 'copier') {
    if (G.exam) { if (G.printerOn) G.printerOff = { t: 0 }; return; }   // Klassenarbeit: Drucker ausschalten (E halten)
    useCopier(); return;
  }
  if (tg.type === 'desk') { G.deskHold = { t: 0, took: 0 }; return; }   // Entscheidung fällt beim Loslassen oder Halten
  const k = tg.kid;
  if (k.state === 'wait') {
    if (G.carry === 0) float(sx(k.x), sy(k.y) - 60, '?', PAL.blue);
    else if (G.carry === 1) giveSheet(k);
    else G.give = { k, t: 0, need: rand(CONFIG.give.stackMin, CONFIG.give.stackMax) };
    return;
  }
  if (k.state === 'phoneSoon') { backToWork(k, 2); reward(k); float(sx(k.x), sy(k.y) - 80, 'HANDY', PAL.white); sfx.scold(); return; }   // abgefangen!
  if (k.state === 'phone') { G.grab = { k, t: 0 }; return; }
  if (k.state === 'wc') {
    if (G.noWC) { k.t = Math.max(0, k.t - CONFIG.events.question.soothe); float(sx(k.x), sy(k.y) - 80, 'ZU!', '#5cc8c0'); sfx.calm(); return; }   // Toilette verstopft: nur vertrösten
    sendToWC(k); return;
  }
  if (k.state === 'cheat') { backToWork(k, 3); reward(k); float(sx(k.x), sy(k.y) - 80, 'ERWISCHT', PAL.orange); sfx.scold(); return; }
  if (k.state === 'question') {
    if ((has('tutor') || usesNav()) && !G.exam) { G.tutor = { k, t: 0 }; return; }   // im Labor immer am Platz klärbar        // Lernbegleitung: halten = am Platz erklären, tippen = vertrösten
    const gain = Math.min(k.t, CONFIG.events.question.soothe);
    k.t -= gain;
    if (G.exam && gain >= CONFIG.events.question.patience / 3 && (k.qs = (k.qs || 0) + 1) >= CONFIG.week.examQuestionSoothes) {   // Klassenarbeit: gibt auf
      k.qs = 0; backToWork(k, 2); float(sx(k.x), sy(k.y) - 80, 'DENK NOCH MAL NACH!', '#9fd39a'); puff(sx(k.x), sy(k.y) - 52, '#9fd39a', 5); sfx.done(); return;
    }
    float(sx(k.x), sy(k.y) - 80, G.exam ? ['LIES GENAU!', 'DU SCHAFFST DAS!', 'DENK NACH!'][(k.qs || 0) % 3] : 'GLEICH!', '#9fd39a'); sfx.calm(); return;
  }
  if (k.state === 'fidget') { backToWork(k, 2); puff(sx(k.x), sy(k.y) - 44, PAL.white, 4); sfx.calm(); voiceCalm(k); return; }
  if (isProblem(k)) {
    voiceCalm(k);
    backToWork(k, 0.6);
    if (k.needsSheet) { k.state = 'wait'; k.t = 0; }   // will das Blatt immer noch (auch bei leerer Tafel)
    else if (k.needsWC) { k.state = 'wc'; k.t = 0; }                     // muss immer noch
    else if (k.needsFix) { k.state = k.needsFix; k.t = 0; if (k.state === 'test') G.plant.queue.push(k); }   // Labor: Problem ist noch da
    k.needsFix = null;
    reward(k);
    puff(sx(k.x), sy(k.y) - 44, PAL.white);
    sfx.scold();
    return;
  }
  const pen = CONFIG.kids.scoldWorkingPenalty;
  G.order = Math.max(0, G.order - pen);
  G.loss.fehl += pen;
  k.annoyed = 1.2;
  float(sx(k.x), sy(k.y) - 60, '-' + pen, PAL.red);
  sfx.wrong();
}

// Klassensprecher: holt ein Blatt vom Pult und bringt es einem wartenden Azubi
const COPY_SPOT = { x: 2.6, y: 9.3 }, LANE_Y = 9.3;          // Stehplatz vor dem Kopierer, Gang hinter der letzten Reihe
const aisleX = k => (k.c === 0 ? 2.6 : k.cx - 2);
function helperTick() {
  if (!CONFIG.helper || G.kids.some(k => k.job && k.job.kind === 'helper')) return;
  const C = G.copier, fromCopier = G.stash <= 0 && has('helper2') && C.tray > 0 && !(C.busy > 0) && !C.jam;
  if (G.stash <= 0 && !fromCopier) return;
  const target = G.kids.filter(k => k.state === 'wait' && !k.helperComing).sort((a, b) => b.t - a.t)[0];
  if (!target) return;
  const h = G.kids.filter(k => k !== target && !k.job && (k.state === 'work' || k.state === 'fidget'))
    .sort((a, b) => (a.i === 0 ? -99 : Math.hypot(a.x - 3, a.y - 2)) - (b.i === 0 ? -99 : Math.hypot(b.x - 3, b.y - 2)))[0];   // am liebsten der Klassensprecher (vorne links)
  if (!h) return;
  target.helperComing = true;
  h.state = 'walk'; h.wx = h.x; h.wy = h.y;
  if (fromCopier) {                                              // Klassensprecher+: holt aus dem Kopierer
    h.job = { kind: 'helper', stage: 'copy', target, has: false };
    h.path = usesNav() ? findPath(h.x, h.y, COPY_SPOT.x, COPY_SPOT.y) : [{ x: aisleX(h), y: h.y }, { x: aisleX(h), y: LANE_Y }, { ...COPY_SPOT }];
  } else {
    h.job = { kind: 'helper', stage: 'pult', target, has: false };
    h.path = usesNav() ? findPath(h.x, h.y, RD().deskAt.ax, 1.25) : [{ x: h.cx - 2, y: h.y }, { x: h.cx - 2, y: 2.1 }, { x: 3.0, y: 2.0 }];
  }
}
function jobArrive(h) { if (h.job.kind === 'tech') techArrive(h); else if (h.job.kind === 'test' || h.job.kind === 'checker') labJobArrive(h); else helperArrive(h); }
function helperArrive(h) {
  const j = h.job, ax = h.cx - 2;
  if (usesNav()) return helperArriveLab(h);
  const home = () => { j.stage = 'home'; h.path.push({ x: ax, y: 2.1 }, { x: ax, y: h.y }, { x: h.cx, y: h.y }); };
  if (j.stage === 'copy') {
    const C = G.copier;
    if (C.tray > 0 && !(C.busy > 0)) {
      C.tray--; j.has = true; sfx.paper();
      if (C.tray === 0 && C.jobDone) { C.jobDone = false; C.cool = CONFIG.copier.cooldown; }
      j.stage = 'kid'; const tx = aisleX(j.target);
      h.path = [{ x: tx, y: LANE_Y }, { x: tx, y: j.target.y }];
    } else { j.target.helperComing = false; j.stage = 'home'; h.path = [{ x: aisleX(h), y: LANE_Y }, { x: aisleX(h), y: h.y }, { x: h.cx, y: h.y }]; }
  } else if (j.stage === 'pult') {
    if (G.stash > 0) { G.stash--; j.has = true; j.stage = 'kid'; const tx = j.target.cx - 2; h.path = [{ x: tx, y: 2.1 }, { x: tx, y: j.target.y }]; sfx.paper(); }
    else { j.target.helperComing = false; h.path = []; home(); }
  } else if (j.stage === 'kid') {
    const t = j.target; t.helperComing = false;
    if (t.state === 'wait') { t.needsSheet = false; backToWork(t, 1.5); puff(sx(t.x), sy(t.y) - 36, PAL.white, 5); sfx.paper(); }
    else G.stash = Math.min(CONFIG.deskStashMax, G.stash + 1);                       // nicht mehr nötig → zurück aufs Pult
    j.has = false; h.path = [{ x: t.cx - 2, y: 2.1 }]; home();
  } else { h.job = null; backToWork(h, 2); }
}
function helperArriveLab(h) {               // Klassensprecher im Labor: Wege über die Wegsuche
  const j = h.job, C = G.copier;
  const home = () => { j.stage = 'home'; h.path = findPath(h.wx, h.wy, h.x, h.y); };
  if (j.stage === 'copy' || j.stage === 'pult') {
    let ok = false;
    if (j.stage === 'copy' && C.tray > 0 && !(C.busy > 0)) { C.tray--; ok = true; if (C.tray === 0 && C.jobDone) { C.jobDone = false; C.cool = CONFIG.copier.cooldown; } }
    if (j.stage === 'pult' && G.stash > 0) { G.stash--; ok = true; }
    if (!ok) { j.target.helperComing = false; return home(); }
    j.has = true; j.stage = 'kid'; sfx.paper();
    const f = seatFront(j.target); h.path = findPath(h.wx, h.wy, f.x, f.y);
  } else if (j.stage === 'kid') {
    const t = j.target; t.helperComing = false;
    if (t.state === 'wait') { t.needsSheet = false; backToWork(t, 1.5); puff(sx(t.x), sy(t.y) - 36, PAL.white, 5); sfx.paper(); }
    else G.stash = Math.min(CONFIG.deskStashMax, G.stash + 1);
    j.has = false; home();
  } else { h.job = null; backToWork(h, 2); }
}
// Azubi-Technikteam: bei Papierstau läuft ein Azubi zum Kopierer und repariert
function techCall() {
  if (!has('techteam') || G.kids.some(k => k.job && k.job.kind === 'tech')) return;
  const h = G.kids.filter(k => !k.job && (k.state === 'work' || k.state === 'fidget' || k.state === 'done'))
    .sort((a, b) => Math.hypot(a.x - COPY_SPOT.x, a.y - COPY_SPOT.y) - Math.hypot(b.x - COPY_SPOT.x, b.y - COPY_SPOT.y))[0];
  if (!h) return;
  h.job = { kind: 'tech', stage: 'copier', t: 0 };
  h.state = 'walk'; h.wx = h.x; h.wy = h.y;
  h.path = usesNav() ? findPath(h.x, h.y, COPY_SPOT.x, COPY_SPOT.y) : [{ x: aisleX(h), y: h.y }, { x: aisleX(h), y: LANE_Y }, { ...COPY_SPOT }];
  float(sx(h.x), sy(h.y) - 70, 'ICH MACH DAS', '#9fd3f0');
}
function techHome(h) {
  h.job.stage = 'home';
  h.path = usesNav() ? findPath(h.wx, h.wy, h.x, h.y) : [{ x: aisleX(h), y: LANE_Y }, { x: aisleX(h), y: h.y }, { x: h.cx, y: h.y }];
  const nb = spreadNeighbors(h).filter(o => o.state === 'work');   // um ihn herum wird es kurz unruhig
  if (nb.length) { const o = pick(nb); o.state = 'fidget'; o.t = 0; o.pres = 0; }
}
function techArrive(h) {
  const j = h.job;
  if (j.stage === 'copier') { if (G.copier.jam) { j.stage = 'fix'; j.t = 0; h.face = 'left'; } else techHome(h); }
  else { h.job = null; backToWork(h, 2); }
}
function techFixTick(h, dt) {           // steht am Kopierer und schraubt
  const j = h.job, C = G.copier;
  if (!C.jam) { techHome(h); return; }
  if (Math.random() < dt * 4) { C.shake = 0.1; sfx.hit(); }
  if ((j.t += dt) >= CONFIG.tech.fix) {
    C.jam = false; C.hits = 0; sfx.start(); float(sx(CPX()), sy(CPY()) - 60, 'OK', PAL.white);
    techHome(h);
  }
}

/* --------------------------------------------------- Tür-Ereignisse */
const NEWS_TEXT = { toilet: 'WC ZU', copier: 'KOPIERER', cake: 'KUCHEN', trainer: 'AUSBILDER', heat: 'HITZEFREI?' };
function pickWeighted(w) {
  const keys = Object.keys(w), tot = keys.reduce((s, k) => s + w[k], 0);
  let r = Math.random() * tot;
  for (const k of keys) if ((r -= w[k]) <= 0) return k;
  return keys[0];
}
function npcSpawn(kind, news) {
  const DE = CONFIG.doorEvents, colleagues = [0, 1, 2, 3, 4].filter(i => i !== CONFIG.teacher);
  G.npc = {
    kind, news, look: kind === 'intruder' ? 'teen' : kind === 'trainer' ? 'trainer' : pick(colleagues),
    x: DOOR.cx, y: RH + 0.2, path: [], t: 0, walk: 0, face: 'up', moving: false, listened: false,
    stage: kind === 'intruder' ? 'in' : 'knock',
  };
  const n = G.npc;
  if (kind === 'intruder') {                        // Tür wird aufgerissen: wer draußen klopft, kommt mit rein
    n.path = [{ x: DOOR.cx, y: RH - 0.75 }];
    G.doorOpen = 1.5; sfx.door(); sfx.loud();
    letIn(true);
    for (const k of G.kids) if (k.state === 'work' && Math.hypot(k.x - DOOR.cx, k.y - RH) <= DE.intruder.radius) { k.state = 'fidget'; k.t = 0; k.pres = 0; }
  } else n.knockT = 0;
}
function npcLeave(n) {
  n.stage = 'out'; n.path = [{ x: DOOR.cx, y: RH - 0.7 }, { x: DOOR.cx, y: RH + 0.3 }];
  G.doorOpen = 1.2;
}
function npcArrived(n) {                            // am Ziel angekommen
  const NW = CONFIG.doorEvents.news;
  if (n.stage === 'out') { G.npc = null; sfx.door(); return; }
  if (n.stage === 'toCopier') { n.stage = 'copying'; n.t = 0; n.face = 'left'; G.copier.busy = NW.copierBusy; return; }
  n.stage = 'stay'; n.t = 0; n.face = 'up';
  if (n.kind === 'trainer') {                       // Ausbilder schaut kurz rein
    const ok = G.order >= NW.trainerOrder, v = ok ? NW.trainerBonus : -NW.trainerMalus;
    G.taler += v; G.trainerResult = v;
    float(sx(n.x), sy(n.y) - 90, ok ? 'TOP! +' + v : 'HMM ' + v, ok ? PAL.yellow : PAL.red);
    ok ? sfx.done() : sfx.wrong();
  }
  if (n.kind === 'news') applyNews(n);
}
function applyNews(n) {
  const NW = CONFIG.doorEvents.news;
  if (n.news === 'toilet') G.noWC = true;
  if (n.news === 'cake') G.cake = true;
  if (n.news === 'trainer') G.trainerAt = G.t + NW.trainerAfter;
  if (n.news === 'heat') {
    G.heatT = NW.heatTime;
    const c = G.kids.filter(k => k.state === 'work');
    c.sort(() => Math.random() - 0.5).slice(0, Math.round(c.length * NW.heatShare)).forEach(k => { k.state = 'fidget'; k.t = 0; k.pres = 0; });
  }
}
function npcTap() {
  const n = npcNear(), DE = CONFIG.doorEvents;
  if (!n) return;
  if (n.kind === 'intruder') {                       // rauswerfen
    G.taler += DE.intruder.reward;
    float(sx(n.x), sy(n.y) - 80, 'RAUS!  +' + DE.intruder.reward, PAL.yellow);
    sfx.scold(); npcLeave(n); n.fast = true;
  } else if (n.kind === 'news' && !n.listened) {    // zuhören
    n.listened = true; G.taler += DE.news.listen;
    float(sx(n.x), sy(n.y) - 80, 'DANKE! +' + DE.news.listen, PAL.yellow);
    sfx.calm(); n.t = Math.max(n.t, DE.news.stay - 1.2);
  } else if (n.kind === 'question') G.npcProg = Math.max(G.npcProg, 0.001);   // halten → antworten
}
function npcTick(dt, hold) {
  const DE = CONFIG.doorEvents, NW = DE.news;
  if (G.doorEvAt !== null && G.t >= G.doorEvAt && !G.npc) {
    G.doorEvAt = null;
    const w = { ...DE.weights };
    if (RUN && RUN.week === 1 && RUN.day < 3) delete w.intruder;                       // Störenfried ab Donnerstag
    const kind = pickWeighted(w);
    const kinds = NW.kinds.filter(k => !(k === 'trainer' && RUN && RUN.week === 1)); // Ausbilder nicht in Woche 1
    npcSpawn(kind, kind === 'news' ? pick(kinds) : null);
  }
  if (G.trainerAt !== null && G.t >= G.trainerAt && !G.npc) { G.trainerAt = null; npcSpawn('trainer'); }
  if (G.heatT > 0) G.heatT -= dt;
  const n = G.npc;
  G.npcDrain = 0;
  if (!n) { G.npcProg = 0; return; }
  n.moving = false;
  if (n.stage === 'knock') {                         // klopft erst an
    n.t += dt;
    if ((n.knockT -= dt) <= 0) { sfx.knock(false); n.knockT = 0.7; }
    if (n.t >= DE.knockTime) {
      n.stage = 'in'; n.t = 0; G.doorOpen = 1.2; sfx.door();
      n.path = n.kind === 'news' && n.news === 'copier'
        ? (usesNav() ? findPath(DOOR.cx, RH - 0.75, COPY_SPOT.x + 0.2, COPY_SPOT.y) : [{ x: DOOR.cx, y: LANE_Y }, { ...COPY_SPOT, x: COPY_SPOT.x + 0.2 }]) : [{ x: DOOR.cx, y: RH - 0.75 }];
      if (n.kind === 'news' && n.news === 'copier') n.stage = 'toCopier';
    }
    return;
  }
  if (n.path.length) {                               // laufen
    const wp = n.path[0], dx = wp.x - n.x, dy = wp.y - n.y, d = Math.hypot(dx, dy), v = CONFIG.door.walkSpeed * (n.fast ? 1.8 : 1.1) * dt;
    if (d <= v) { n.x = wp.x; n.y = wp.y; n.path.shift(); if (!n.path.length) npcArrived(n); }
    else {
      n.x += dx / d * v; n.y += dy / d * v; n.walk += dt * 13; n.moving = true;
      n.face = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    }
    return;
  }
  n.t += dt;
  if (n.stage === 'copying') {
    if (!(G.copier.busy > 0)) { n.stage = 'out'; n.path = usesNav() ? [...findPath(n.x, n.y, DOOR.cx, RH - 0.7), { x: DOOR.cx, y: RH + 0.3 }] : [{ x: COPY_SPOT.x + 0.2, y: LANE_Y }, { x: DOOR.cx, y: LANE_Y }, { x: DOOR.cx, y: 10.3 }]; }
    return;
  }
  if (n.stage !== 'stay') return;
  if (n.kind === 'intruder') {
    G.npcDrain = DE.intruder.drain;
    if (n.t >= DE.intruder.stay) npcLeave(n);
  } else if (n.kind === 'question') {
    const Q = DE.question, near = npcNear() === n;
    if (hold && near && G.npcProg > 0) {
      if ((G.npcProg += dt / Q.hold) >= 1) {
        G.taler += Q.reward; float(sx(n.x), sy(n.y) - 80, 'DANKE! +' + Q.reward, PAL.yellow); sfx.done();
        G.npcProg = 0; G.needRelease = true; npcLeave(n); return;
      }
    } else G.npcProg = 0;
    if (n.t >= Q.patience) {                         // ignoriert → Klasse wird unruhig
      G.npcDrain = Q.drain;
      if ((n.fidT = (n.fidT || 0) - dt) <= 0) {
        n.fidT = Q.fidgetEvery;
        const c = G.kids.filter(k => k.state === 'work' && !inPresence(k));
        if (c.length) { const k = pick(c); k.state = 'fidget'; k.t = 0; k.pres = 0; }
      }
    }
    if (n.t >= Q.stay) npcLeave(n);
  } else if (n.kind === 'news') {
    if (n.t >= NW.stay) npcLeave(n);
  } else if (n.kind === 'trainer') {
    if (n.t >= NW.trainerStay) npcLeave(n);
  }
}

function useGong() {
  if (!G.gongLeft) return;
  G.gongLeft--; G.gongFx = 1;
  for (const k of G.kids) if (['fidget', 'idle', 'loud'].includes(k.state)) {
    backToWork(k, 4);
    if (k.needsSheet) { k.state = 'wait'; k.t = 0; } else if (k.needsWC) { k.state = 'wc'; k.t = 0; }
  }
  sfx.gong();
}

function selectForm(i) {
  if (G.writing) return;
  G.formSel = (i + CONFIG.forms.length) % CONFIG.forms.length;
  if (!inBoardZone() && !isHall()) G.formFx = 1.6;     // Denkblase über der Lehrkraft
  sfx.select();
}

function finishWriting() {
  if (isHall()) { hallAction(G.formSel); return; }
  if (isLab()) {                                     // Beamer: nur Schwierigkeit umschalten, dann kurz laden
    G.formIdx = G.formSel; G.writeProg = 0; G.writing = false; G.needRelease = true; G.nextSubject = null;
    G.subject = pick(teacherSubjects()); G.labPause = CONFIG.lab.switchPause; sfx.done();
    float(sx(10), sy(0) - 60, form().name, '#9fd3f0');
    return;
  }
  G.formIdx = G.formSel;
  G.supply = 100; G.writeProg = 0; G.writing = false; G.needRelease = true;
  G.subject = G.nextSubject || pick(teacherSubjects()); G.nextSubject = null;
  G.emptyT = 0;
  G.kids.forEach(k => { if (k.state === 'done') k.state = 'work'; });
  reward(null);
  sfx.done();
  if (form().sheets) requestGroupSheets();
}
function requestGroupSheets() {          // Gruppenarbeit: pro Gruppe ein Blatt
  {
    groupsOfKids().forEach(mine => {
      if (mine.some(k => k.state === 'wait' || k.needsSheet)) return;          // Gruppe wartet schon
      const free = mine.filter(k => k.state === 'work' || k.state === 'fidget' || k.state === 'done');
      if (free.length) { const k = pick(free); k.state = 'wait'; k.t = 0; return; }
      const busy = mine.filter(k => isSeated(k));                              // alle gerade unruhig: Wunsch merken
      if (busy.length) pick(busy).needsSheet = true;
    });
  }
}

/* =========================================================== Update */
function update(dt) {
  G.t += dt;
  const P = G.p, B = CONFIG.board, K = CONFIG.kids, CC = CONFIG.copier, DR = CONFIG.door, E = CONFIG.events, W = CONFIG.week;
  const hold = isHold();

  /* --- Frage an der Tafel erklären (E halten) --- */
  const asking = G.kids.filter(k => k.state === 'question');
  G.explaining = false;
  if (hold && inBoardZone() && asking.length && !G.needRelease && !G.writing && !G.exam) {
    G.explaining = true; P.face = 'down';
    if ((G.explainProg += dt / E.question.explain) >= 1) {
      const k = asking.reduce((a, b) => (a.t > b.t ? a : b));
      backToWork(k, 2);
      G.learn += E.question.bonus;
      G.taler += CONFIG.taler.perTask;
      float(sx(k.x), sy(k.y) - 68, '+' + E.question.bonus, '#9fd39a');
      puff(sx(k.x), sy(k.y) - 52, '#9fd39a', 6);
      sfx.done();
      G.explainProg = 0; G.needRelease = true;
    }
  } else G.explainProg = 0;
  const sel = CONFIG.forms[G.formSel];

  /* --- Lernbegleitung: Frage am Platz klären (E halten) --- */
  if (G.tutor) {
    const k = G.tutor.k, tg = currentTarget();
    if (!hold || !tg || tg.kid !== k || k.state !== 'question') {
      if (G.tutor.t < 0.25 && k.state === 'question') { k.t = Math.max(0, k.t - E.question.soothe); float(sx(k.x), sy(k.y) - 80, 'GLEICH!', '#9fd39a'); sfx.calm(); }   // nur getippt = vertrösten
      G.tutor = null;
    } else if ((G.tutor.t += dt) >= CONFIG.tutor.hold * E.question.explain) {
      const b = Math.round(E.question.bonus * (usesNav() ? 1 : CONFIG.tutor.share));
      backToWork(k, 2); G.learn += b; k.learn = (k.learn || 0) + b / 12;
      G.taler += CONFIG.taler.perTask;
      float(sx(k.x), sy(k.y) - 68, '+' + b, '#9fd39a'); puff(sx(k.x), sy(k.y) - 52, '#9fd39a', 6); sfx.done();
      G.tutor = null; G.needRelease = true;
    }
  }

  /* --- Tür-Ereignisse --- */
  npcTick(dt, hold);
  if (isLab()) labFixHold(0, hold);
  if (isHall()) hallHoldTick(0, hold);

  /* --- Netzwerkdrucker in der Klassenarbeit: brummt, bis man ihn ausschaltet --- */
  if (G.printerOff) {
    if (!hold || !atCopier() || !G.printerOn) G.printerOff = null;
    else {
      if (Math.random() < dt * 8) sfx.fiddle();
      if ((G.printerOff.t += dt) >= W.printerNoise.offHold) { G.printerOn = false; G.printerOff = null; float(sx(CPX()), sy(CPY()) - 60, 'AUS', PAL.white); sfx.done(); }
    }
  }
  if (G.printerOn) { G.copier.shake = Math.max(G.copier.shake, 0.05); if (Math.random() < dt * 0.8) sfx.print(); }

  /* --- Tafel schreiben (E halten) --- */
  const canWrite = !G.exam && inBoardZone() && !G.needRelease && G.carry <= clipCap() && !asking.length && !G.explaining && (isHall() ? hallCanAct(G.formSel) : isLab() ? G.formSel !== G.formIdx && !(G.labPause > 0) : (G.supply < 99.5 || G.formSel !== G.formIdx));
  if (hold && canWrite) {
    if (!G.writing && G.writeProg === 0) {
      G.nextSubject = pick(teacherSubjects().filter(s => s !== G.subject));
      if (B.beamer && has('beamer') && RUN && RUN.beamerUpdate) { G.beamerDelay = 4; RUN.beamerUpdate = false; float(sx(10), sy(0) - 60, 'UPDATE ...', PAL.blue); }
      if (!B.beamer && Math.random() < B.backstabChance) {       // „hinter deinem Rücken“ – ohne Vorwarnung
        const c = G.kids.filter(k => k.state === 'work' && k.calm <= 0);
        if (c.length) { const k = pick(c); makeIdle(k); puff(sx(k.x), sy(k.y) - 48, PAL.yellow, 5); }
      }
    }
    G.writing = true; G.writeIdle = 0; P.face = 'up';
    if (G.beamerDelay > 0) G.beamerDelay -= dt; else G.writeProg += dt / sel.write * (G.carry > 0 ? CONFIG.clip.slow : 1);
    if (Math.random() < dt * 12) sfx.chalk();
    if (G.writeProg >= 1) finishWriting();
  } else {
    G.writing = false;
    if (G.writeProg > 0 && (G.writeIdle += dt) > B.keepProgress) { G.writeProg = 0; G.nextSubject = null; }
  }
  if (!hold) G.needRelease = false;

  /* --- Austeilen aus dem Stapel (E halten) --- */
  if (G.give) {
    const k = G.give.k, tg = currentTarget();
    if (!hold || !tg || tg.kid !== k || k.state !== 'wait' || G.carry === 0) G.give = null;
    else {
      G.give.t += dt;
      if (Math.random() < dt * 10) sfx.fiddle();
      if (G.give.t >= G.give.need) { giveSheet(k); G.give = null; }
    }
  }

  /* --- Handy einsammeln (E halten) --- */
  if (G.grab) {
    const k = G.grab.k, tg = currentTarget();
    if (!hold || !tg || tg.kid !== k || k.state !== 'phone') G.grab = null;
    else if ((G.grab.t += dt) >= E.phone.hold) {
      backToWork(k, 2);
      G.order = Math.min(100, G.order + E.phone.refund);
      reward(k); puff(sx(k.x), sy(k.y) - 44, '#b07ce8', 6); sfx.scold();
      G.grab = null;
    }
  }

  /* --- Pult: tippen oder halten --- */
  if (G.deskHold) {
    const H = G.deskHold;
    if (!atDesk()) G.deskHold = null;
    else if (hold) {
      H.t += dt;
      const due = Math.floor(H.t / CONFIG.deskTakeEvery);       // nach 0,35 s das 1. Blatt, dann alle 0,35 s eins mehr
      if (due > 0 && H.took === 0 && G.stash === 0 && G.carry > 0) { deskTap(); H.took = 1e9; }      // nichts zu nehmen → ablegen
      while (H.took < due) { if (!deskTakeOne()) { H.took = 1e9; break; } H.took++; }
    } else {
      if (H.took === 0) deskTap();
      G.deskHold = null;
    }
  }

  /* --- Laufen --- */
  let mx = 0, my = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
  P.moving = false;
  if (touch.active) { mx = touch.x; my = touch.y; }
  if (pad.active) { mx = pad.x; my = pad.y; }
  if (!G.writing && !G.give && !G.grab && !G.explaining && !G.deskHold && !G.tutor && !G.printerOff && !G.labHold && !G.hallHold && !(G.npcProg > 0) && (mx || my)) {
    const l = Math.hypot(mx, my), v = CONFIG.player.speed * dt * (G.t < 20 && CONFIG.player.coffee ? 1 + CONFIG.player.coffee : 1);
    const nx = P.x + mx / l * v, ny = P.y + my / l * v, A = CONFIG.player.cornerAssist;
    const offs = [0.1, 0.2, 0.3, A].flatMap(o => [o, -o]);
    if (!blockedAt(nx, P.y)) { P.x = nx; P.moving = true; }
    else if (!my) {                    // an einer Ecke hängen geblieben: seitlich drumherum rutschen
      for (const d of offs) if (!blockedAt(nx, P.y + d)) { const st = Math.sign(d) * Math.min(v, Math.abs(d)); if (!blockedAt(P.x, P.y + st)) { P.y += st; P.moving = true; } break; }
    }
    if (!blockedAt(P.x, ny)) { P.y = ny; P.moving = true; }
    else if (!mx) {
      for (const d of offs) if (!blockedAt(P.x + d, ny)) { const st = Math.sign(d) * Math.min(v, Math.abs(d)); if (!blockedAt(P.x + st, P.y)) { P.x += st; P.moving = true; } break; }
    }
    P.face = Math.abs(mx) > Math.abs(my) ? (mx < 0 ? 'left' : 'right') : (my < 0 ? 'up' : 'down');
  }
  if (P.moving) P.walk += dt * 13;

  /* --- Tafelvorrat --- */
  const present = G.kids.filter(isSeated).length || 1;
  const working = G.kids.filter(k => k.state === 'work' || k.state === 'fidget').length;
  if (G.exam) { /* Klassenarbeit: keine Tafel */ }
  else if (isHall()) G.supply = 100;                          // Halle: Arbeit kommt aus dem Auftrag, nicht von der Tafel
  else if (isLab()) { G.supply = 100; G.labPause = Math.max(0, (G.labPause || 0) - dt); }   // Labor: kein Aufgabenvorrat
  else if (G.supply > 0) {
    G.supply -= working / present * 100 / form().duration * dt;
    if (G.supply <= 0) {
      G.supply = 0; G.emptyT = 0; G.waveT = 0;
      if (!B.review) G.kids.forEach(k => { if (k.state === 'work' || k.state === 'fidget') k.state = 'done'; });
    }
  } else if (!B.review) {
    G.emptyT += dt;
    if (G.emptyT >= B.emptyDelay && (G.waveT -= dt) <= 0) {
      const k = G.kids.find(k => k.state === 'done');
      if (k) makeIdle(k);
      G.waveT = B.waveEvery;
    }
  }

  /* --- Kopierer --- */
  const C = G.copier;
  C.cool = Math.max(0, C.cool - dt); C.shake = Math.max(0, C.shake - dt);
  if (C.rattle > 0) {                                  // rattert … gleich ist Stau
    C.rattle -= dt; C.shake = 0.1;
    if (C.rattle <= 0) { C.jam = true; C.hits = 0; sfx.jam(); techCall(); }
  }
  if (CC.auto && !G.exam && !(C.busy > 0) && !C.printing && !C.jam && !C.jobDone && C.cool <= 0 && C.tray === 0) { C.printing = true; C.warm = 0; C.t = 0; }
  C.busy = Math.max(0, (C.busy || 0) - dt);
  if (C.printing && !C.jam && !(C.rattle > 0) && !(C.busy > 0)) {
    if (C.warm < CC.warmup) C.warm += dt;
    else if ((C.t += dt) >= CC.printEvery) {
      C.t = 0;
      if (G.jamPlan && C.tray >= 1) { G.jamPlan = false; C.rattle = 1.5; sfx.rattle(); }
      else { C.tray++; sfx.print(); if (C.tray >= CC.trayMax) { C.printing = false; C.jobDone = true; C.jobs++; } }
    }
  }

  /* --- Kinder --- */
  const esc = backTurned() ? B.writingEscalateMult : 1;
  for (const k of G.kids) {
    k.annoyed = Math.max(0, k.annoyed - dt);
    k.calm = Math.max(0, k.calm - dt);
    switch (k.state) {
      case 'fidget':
        if (inPresence(k)) {
          if ((k.pres += dt) >= K.presenceCalm) { backToWork(k, 2); puff(sx(k.x), sy(k.y) - 44, PAL.white, 3); }
        } else {
          k.pres = 0;
          if ((k.t += dt * esc) >= K.fidgetTime) makeIdle(k);
        }
        break;
      case 'idle':
        if (K.calmIdle && inPresence(k)) {                          // Frau Adeyemi: Nähe beruhigt auch Trödler (etwas langsamer)
          if ((k.pres += dt) >= K.presenceCalm * 2.5) { backToWork(k, 1.5); puff(sx(k.x), sy(k.y) - 44, PAL.white, 3); }
          break;
        }
        k.pres = 0;
        if ((k.t += dt * esc) >= K.idleToLoud) { k.state = 'loud'; k.spreadT = 0; sfx.loud(); }
        break;
      case 'loud':
        if (!K.noSpread && !(prepOn('clear') && G.t < 30) && (k.spreadT += dt) >= K.spreadEvery) {
          k.spreadT = 0;
          const ok = o => o && ['work', 'done', 'fidget', 'net'].includes(o.state) && !(CONFIG.presence.blocksSpread && inPresence(o));
          const nb = isLab() && ok(k.partner) ? [k.partner] : spreadNeighbors(k).filter(ok);   // im Labor zuerst der Partner
          if (nb.length) { const o = pick(nb); makeIdle(o); puff(sx(o.x), sy(o.y) - 48, PAL.red, 5); }
        }
        break;
      case 'wait':
        if ((k.t += dt) >= CC.patience) { makeIdle(k); k.needsSheet = true; puff(sx(k.x), sy(k.y) - 48, PAL.blue, 5); }
        break;
      case 'cheat':
        if ((k.t += dt) >= W.cheatPatience) { makeIdle(k); k.cheated = (k.cheated || 0) + 1; }
        break;
      case 'question':
        if (!inBoardZone() && (k.t += dt) >= E.question.patience) makeIdle(k);   // steht die Lehrkraft an der Tafel, wartet der Azubi
        break;
      case 'wc':
        if ((k.t += dt) >= E.wc.patience) { makeIdle(k); k.needsWC = true; }
        break;
      case 'phoneSoon':
        if ((k.t += dt) >= E.phone.warn) {
          k.state = 'phone'; k.t = 0; k.ringT = 0;
          G.order = Math.max(0, G.order - E.phone.orderHit); G.loss.stoerer += E.phone.orderHit;
          G.laughT = 2.5;
        }
        break;
      case 'phone':
        k.t += dt;
        if ((k.ringT -= dt) <= 0) { sfx.ring(); k.ringT = 1.2; }
        break;
      case 'away':
        if (G.t >= k.arriveAt) { if (k.inWC) { hallBackFromWC(k); break; } k.state = 'knock'; k.t = 0; k.knockT = 0; }
        break;
      case 'knock': {
        k.t += dt;
        const loud = k.t > DR.patience;
        if (DR.autoOpen && k.t >= DR.patience - 0.5) { letIn(true, k.door || 0); break; }      // Upgrade Türöffner
        if ((k.knockT -= dt) <= 0) { sfx.knock(loud); k.knockT = loud ? 0.9 : 1.8; }
        break;
      }
      case 'walk': {
        if (!k.path.length) { if (k.hallMove) { hallArrive(k); break; } if (k.job && k.job.stage === 'fix') techFixTick(k, dt); else if (k.job && (k.job.stage === 'run' || k.job.stage === 'stay')) { /* testet bzw. prüft an der Anlage */ } else if (k.job) jobArrive(k); else backToWork(k, 2); break; }
        const wp = k.path[0];
        const dx = wp.x - k.wx, dy = wp.y - k.wy, d = Math.hypot(dx, dy), v = DR.walkSpeed * dt;
        if (d <= v) {
          k.wx = wp.x; k.wy = wp.y; k.path.shift();
          if (!k.path.length) {
            if (k.hallMove) hallArrive(k);
            else if (k.job) jobArrive(k);
            else if (k.leaving && isHall()) hallEnterWC(k);
            else if (k.leaving) { k.leaving = false; k.state = 'away'; k.arriveAt = G.t + rand(E.wc.awayMin, E.wc.awayMax); G.doorOpen = 0.8; sfx.door(); }
            else {
              backToWork(k, 2);
              if (k.late && Math.random() < DR.wantSheetChance) { k.state = 'wait'; k.t = 0; }
              k.late = false;
            }
          }
        }
        else {
          k.wx += dx / d * v; k.wy += dy / d * v; k.walk += dt * 10;
          k.face = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
        }
        break;
      }
    }
  }

  helperTick();

  if (G.prepGroups && G.t > 2) { G.prepGroups = false; requestGroupSheets(); }

  /* --- Event-Direktor: Unruhe kündigt sich an (Vorwarnung) --- */
  const writingNow = backTurned();
  const limit = (G.t < CONFIG.phases.warmupEnd ? CONFIG.warmupMaxProblems : CONFIG.maxProblems) + (writingNow ? B.writingExtraLimit : 0);
  const mult = form().noise * (writingNow ? B.writingSpawnMult : 1) * (G.t >= CONFIG.phases.finalStart ? CONFIG.finalSpawnMult : 1) * (prepOn('calm') && G.t < 15 ? 0.7 : 1) * (G.heatT > 0 ? CONFIG.doorEvents.news.heatSpawn : 1) * (isHall() ? hallSpawnMult() : 1);
  G.spawnT -= dt * mult;
  const fidgetCands = () => G.kids.filter(k => k.state === 'work' && !inPresence(k) && k.calm <= 0);
  if (CONFIG.forecast && !G.forecastKid && G.spawnT / mult <= 3 && openProblems() < limit) { const c = fidgetCands(); if (c.length) G.forecastKid = pick(c); }
  if (G.spawnT <= 0) {
    if (openProblems() < limit) {
      const c = fidgetCands();
      const k = G.forecastKid && c.includes(G.forecastKid) ? G.forecastKid : c.length ? pick(c) : null;
      if (k) { k.state = 'fidget'; k.t = 0; k.pres = 0; }
    }
    G.forecastKid = null;
    G.spawnT = K.spawnInterval * (1 + rand(-1, 1) * K.spawnJitter);
  }
  if (G.exam && (G.cheatT -= dt * (G.printerOn ? W.printerNoise.cheatMult : 1)) <= 0) {                       // Klassenarbeit: jemand linst zum Nachbarn
    if (openProblems() < limit) {
      const c = G.kids.filter(k => k.state === 'work' && !inPresence(k) && k.calm <= 0);
      if (c.length) { const k = pick(c); k.state = 'cheat'; k.t = 0; k.cheatSide = k.c === 0 ? 1 : k.c === 3 ? -1 : (Math.random() < 0.5 ? -1 : 1); }
    }
    G.cheatT = W.cheatEvery * (1 + rand(-0.3, 0.3)) / (1 + W.difficultyPerDay * ((RUN.week - 1) * W.days.length + RUN.day));
  }
  if (!G.exam && !isHall()) G.sheetT -= dt;                    // Halle: keine Blatt-Wünsche
  if (G.sheetT <= 0) {
    if (G.t >= CC.firstRequestAt && openProblems() < limit) {
      const c = G.kids.filter(k => (k.state === 'work' || k.state === 'done') && k.calm <= 0);
      if (c.length) { const k = pick(c); k.state = 'wait'; k.t = 0; }
    }
    G.sheetT = CC.requestInterval * (1 + rand(-1, 1) * CC.requestJitter);
  }
  const workingKids = () => G.kids.filter(k => k.state === 'work' && k.calm <= 0);
  if ((G.qT -= dt * (isLab() ? labLevel().ev : 1)) <= 0) {
    if (openProblems() < limit && G.supply > 0) { const c = workingKids(); if (c.length) { const k = pick(c); k.state = 'question'; k.t = 0; k.qs = 0; } }
    G.qT = E.question.every * (1 + rand(-1, 1) * E.question.jitter);
  }
  if ((G.wcT -= dt) <= 0) {
    if (openProblems() < limit) { const c = workingKids(); if (c.length) { const k = pick(c); k.state = 'wc'; k.t = 0; } }
    G.wcT = E.wc.every * (1 + rand(-1, 1) * E.wc.jitter);
  }
  if (G.phoneAt !== null && G.t >= G.phoneAt) {
    const c = workingKids();
    if (c.length) { const k = pick(c); k.state = 'phoneSoon'; k.t = 0; sfx.buzz(); }
    G.phoneAt = null;
  }
  G.laughT = Math.max(0, G.laughT - dt);
  if (isLab()) labTick(dt, hold, limit);
  if (isHall()) hallTick(dt, hold, limit);

  /* --- Ordnung --- */
  const D = CONFIG.order.drain;
  const cnt = s => G.kids.filter(k => k.state === s).length;
  const dS = cnt('idle') * D.idle + cnt('loud') * D.loud + cnt('phone') * E.phone.drain + labDrain() + hallDrain();
  const dT = G.supply <= 0 && !CONFIG.board.review ? D.boardEmpty : 0;
  const dK = cnt('wait') * D.waiting;
  const dD = G.kids.filter(k => k.state === 'knock').reduce((s, k) => s + (k.t > DR.patience ? D.knockLoud : D.knock), 0) + cnt('wc') * D.waiting + (G.npcDrain || 0);
  const dP = G.printerOn ? W.printerNoise.drain : 0;
  G.drainNow = { stoerer: dS, tafel: dT, kopierer: dK + dP, tuer: dD };
  G.order -= (dS + dT + dK + dP + dD) * dt;
  G.loss.stoerer += dS * dt; G.loss.tafel += dT * dt; G.loss.kopierer += (dK + dP) * dt; G.loss.tuer += dD * dt;
  if (dS + dT + dK + dP + dD === 0) G.order += CONFIG.order.recover * dt;
  G.order = clamp(G.order, 0, 100);
  G.orderInt += G.order * dt;

  /* --- Lernfortschritt --- */
  const L = CONFIG.learning;
  const quality = Math.min(1, G.order / L.fullAt) * (isHall() ? CONFIG.hall.seat * (1 - CONFIG.hall.fatigue.learn * (G.fatigue || 0)) * (G.freeWork ? CONFIG.hall.free.learn : 1) : G.supply <= 0 ? 0.3 : 1) * (G.labPause > 0 ? 0 : 1);   // leere Tafel nur mit Wiederholungsaufgaben
  const learners = G.laughT > 0 || G.exam ? [] : G.kids.filter(k => k.state === 'work' || k.state === 'fidget');
  for (const k of learners) k.learn = (k.learn || 0) + L.perKid * form().learn * quality * pairMult(k) * dt;      // eigener Lernstand
  if (G.exam) for (const k of G.kids) {                                                          // Klassenarbeit: Konzentration
    k.exTime = (k.exTime || 0) + dt;
    if (k.state === 'work' || k.state === 'fidget' || k.state === 'done') k.exWork = (k.exWork || 0) + dt * (G.laughT > 0 ? 0 : 1);
  }
  G.learnRate = learners.reduce((a, k) => a + pairMult(k), 0) * L.perKid * form().learn * quality;
  G.learn += G.learnRate * dt;
  for (const k of learners) if (Math.random() < dt * 0.5 * form().learn * quality) G.parts.push({ x: sx(k.x) + rand(-8, 8), y: sy(k.y) - 50, vx: 0, vy: -28, g: 0, s: 1, t: 0, life: 0.8, color: PAL.yellow });

  /* --- Testwerte --- */
  const open = openProblems();
  G.m.probInt += open * dt;
  G.m.maxOpen = Math.max(G.m.maxOpen, open);
  if (open === 0 && G.supply > B.lowWarn * 100 && !G.writing) G.m.free += dt;

  /* --- Effekte --- */
  G.doorOpen = Math.max(0, G.doorOpen - dt);
  G.formFx = Math.max(0, (G.formFx || 0) - dt);
  G.gongFx = Math.max(0, G.gongFx - dt);
  G.floats.forEach(f => f.t += dt); G.floats = G.floats.filter(f => f.t < 1);
  G.parts.forEach(p => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g ?? 60 * U) * dt; });
  G.parts = G.parts.filter(p => p.t < p.life);

  if (G.t >= CONFIG.lessonSeconds) endLesson();
}

function endLesson() {
  if (G.exam) {                                                   // Klassenarbeit beendet → Notenspiegel
    G.kids.forEach((k, i) => { RUN.kidFocus[i] = clamp((k.exWork || 0) / Math.max(1, k.exTime || 0), 0, 1); });
    RUN.taler += G.taler; totalTaler += G.taler;
    sfx.bell();
    showExam();
    return;
  }
  const W = CONFIG.week;
  const avg = G.orderInt / Math.max(G.t, 0.001);
  const stars = CONFIG.learning.stars.filter(v => G.learn >= v).length;
  const bonus = stars * CONFIG.taler.perStar;
  G.taler += bonus;
  const NW = CONFIG.doorEvents.news, cakeWon = G.cake && avg >= NW.cakeOrder;
  if (cakeWon) G.taler += NW.cakeBonus;
  if (blk().taler) G.taler = Math.round(G.taler * blk().taler);
  RUN.stars = (RUN.stars || 0) + stars;
  totalTaler += G.taler;
  RUN.taler += G.taler;
  RUN.weekLearn += G.learn;
  notifyHost('lesson', { week: RUN.week, day: RUN.day, lesson: RUN.lesson, room: ROOM_ID, learn: Math.round(G.learn), stars });
  G.kids.forEach((k, i) => { RUN.kidLearn[i] += k.learn || 0; });
  state = 'end';
  sfx.bell();

  const lastOfDay = RUN.lesson >= W.lessonsPerDay - 1, lastOfWeek = lastOfDay && RUN.day >= W.days.length - 1;
  if (lastOfDay) { RUN.roomDays = RUN.roomDays || {}; RUN.roomDays[ROOM_ID] = (RUN.roomDays[ROOM_ID] || 0) + 1; }
  const rev = lastOfDay ? roomEventDue() : null;
  RUN.queue = lastOfWeek ? [...(rev ? ['roomev'] : []), 'exam'] : lastOfDay ? [...(rev ? ['roomev'] : []), 'shop', ...(RUN.day === W.changerAfterDay ? ['choice'] : []), 'nextDay'] : ['lesson'];
  const examNext = RUN.queue[0] === 'lesson' && RUN.day === W.days.length - 1 && RUN.lesson + 1 === W.lessonsPerDay - 1;
  const goText = examNext ? `Weiter: ${examName()}!` : { lesson: 'Weiter: nächste Stunde', shop: 'Weiter: Feierabend', exam: 'Weiter: Notenspiegel' }[RUN.queue[0]];

  const L = G.loss, sum = L.stoerer + L.tafel + L.kopierer + L.tuer + L.fehl;
  const rows = [['Störer', L.stoerer], ['Warten auf Blätter', L.kopierer], ['Tafel leer', L.tafel], ['Tür', L.tuer], ['Falsch ermahnt', L.fehl]]
    .sort((a, b) => b[1] - a[1])
    .map(([n, v]) => {
      const p = Math.round(v / (sum || 1) * 100);
      return `<div><span class="l">${n}</span><span class="b"><i style="width:${p}%"></i></span><span class="p">${p} %</span></div>`;
    }).join('');
  const starHtml = [0, 1, 2].map(i => `<span class="${i < stars ? '' : 'off'}">★</span>`).join('');
  const target = examTarget(), wp = Math.min(100, Math.round(RUN.weekLearn / target * 100));
  showCard(`
    <h2>Es klingelt! <span style="color:var(--muted);font-size:.7em">${W.days[RUN.day]}, ${RUN.lesson + 1}. Stunde</span></h2>
    <div class="stars">${starHtml}</div>
    <p>Lernfortschritt: <b style="color:var(--ink)">${Math.round(G.learn)}</b> (Sterne ab ${CONFIG.learning.stars.join(' / ')}) · Ø Ordnung ${Math.round(avg)}</p>
    ${cakeWon ? `<p>Kuchen im Lehrerzimmer: <b style="color:var(--ink)">+${NW.cakeBonus} Taler</b></p>` : G.cake ? '<p>Kuchen gab es leider nur bei ruhiger Klasse.</p>' : ''}
    ${G.trainerResult ? `<p>Besuch vom Ausbilder: <b style="color:var(--ink)">${G.trainerResult > 0 ? '+' : ''}${G.trainerResult} Taler</b></p>` : ''}
    <p>Taler: <b style="color:var(--gold)">+${G.taler}</b>${bonus ? ` (inkl. ${bonus} Sterne-Bonus)` : ''} → ${RUN.taler}</p>
    <p style="margin-top:8px;color:var(--ink)">Stoff für ${blk().exam === 'Test' ? 'den Test' : 'die ' + examName()} am Freitag: ${Math.round(RUN.weekLearn)} / ${target} Lernpunkte (Klasse)</p>
    <div class="weekbar"><i style="width:${wp}%"></i></div>
    <p style="margin-top:8px;color:var(--ink)">Woran lag's?</p>
    <div class="loss">${sum > 0.5 ? rows : '<p>Nichts verloren. Respekt!</p>'}</div>
    <p class="test">Testwerte: nichts zu tun ${Math.round(G.m.free / G.t * 100)} % · Ø gleichzeitige Probleme ${(G.m.probInt / G.t).toFixed(1)} · max ${G.m.maxOpen}</p>
    <p style="margin-top:8px;color:var(--ink)">Spielstand speichern <span class="touch-hide" style="color:var(--muted)">(Taste 1–3)</span></p>
    ${saveSlotsHtml('save')}
    <p class="go">${goText} (Enter)</p>`);
}

function shopList() { return UPGRADES.map((u, i) => ({ u, i })).filter(x => upgradeOk(x.u) && (!x.u.req || has(x.u.req))); }
function openShop() {
  state = 'shop';
  const W = CONFIG.week;
  const title = RUN.queue.includes('nextWeek') ? 'Wochenende!' : `Feierabend – ${W.days[RUN.day]}`;
  RUN.build = RUN.build || {};
  // Ausbaustufe überspringen, wenn alle Optionen schon da sind (z. B. als Belohnung gewählt)
  const B = BUILD[ROOM_ID];
  while (B && buildLevel() < B.length && B[buildLevel()].opts.every(id => has(id))) RUN.build[ROOM_ID] = buildLevel() + 1;
  const card = (x, n) => {
    const u = x.u, lv = upLevel(u.id), max = u.cost.length, cost = u.cost[lv];
    const maxed = lv >= max, afford = !maxed && RUN.taler >= cost;
    return `<button class="shopitem${maxed ? ' maxed' : ''}${afford ? '' : ' poor'}" data-buy="${x.i}" ${maxed ? 'disabled' : ''}>
      <span class="k">${n}</span><span class="n">${u.name} <small>${lv}/${max}</small></span>
      <span class="d">${u.desc}</span><span class="c">${maxed ? 'fertig' : cost + ' T'}</span></button>`;
  };
  const list = shopList();
  const gen = list.filter(x => !x.u.room), room = list.filter(x => x.u.room);
  let n = 0;
  const genHtml = gen.map(x => card(x, ++n)).join(''), roomHtml = room.map(x => card(x, ++n)).join('');
  let buildHtml = '';
  if (B) {
    const st = buildLevel();
    if (st >= B.length) buildHtml = `<p class="test">Ausbau ${RD().name}: fertig (3/3).</p>`;
    else {
      const S = B[st];
      buildHtml = `<h3 class="shophead">Ausbau ${RD().name} – Stufe ${st + 1}/3 <small>${S.cost} T</small></h3><div class="shop">${S.opts.map((id, j) => {
        const c = CHANGERS.find(x => x.id === id), own = has(id), afford = RUN.taler >= S.cost;
        return `<button class="shopitem build${own ? ' maxed' : ''}${afford ? '' : ' poor'}" data-build="${id}" ${own ? 'disabled' : ''}>
          <span class="k">${'ABC'[j]}</span><span class="n">${c.name}</span><span class="c">${own ? 'schon da' : S.cost + ' T'}</span>
          <span class="d">${c.desc}${c.catch && c.catch !== '–' ? `<br><i>Haken: ${c.catch}</i>` : ''}</span></button>`;
      }).join('')}</div>`;
    }
  }
  const owned = CHANGERS.filter(c => has(c.id)).map(c => c.name);
  showCard(`
    <h2>${title}</h2>
    <p>Du hast <b style="color:var(--gold)">${RUN.taler} Taler</b>. Was gönnst du dir?</p>
    <h3 class="shophead">Für dich (wirkt überall)</h3><div class="shop">${genHtml}</div>
    <h3 class="shophead">${RD().name}</h3><div class="shop">${roomHtml}</div>
    ${buildHtml}
    ${owned.length ? `<p class="test">Schon da: ${owned.join(' · ')}</p>` : ''}
    <p class="go">Weiter (Enter)</p>`);
}
function roomEventDue() {
  const days = (RUN.roomDays && RUN.roomDays[ROOM_ID]) || 0;
  return (ROOM_EVENTS[ROOM_ID] || []).find(ev => days >= ev.day && !(RUN.roomEv && RUN.roomEv[ev.id])) || null;
}
function showRoomEvent() {
  const ev = roomEventDue(); if (!ev) { advance(); return; }
  state = 'roomev'; RUN.roomEv = RUN.roomEv || {}; RUN.roomEv[ev.id] = true; RUN.ch[ev.id] = true;
  sfx.door(); setTimeout(() => sfx.done(), 400);
  showCard(`<h2>Nach dem Unterricht …</h2>
    <p style="color:var(--gold)"><b>${ev.who}</b> kommt noch vorbei.</p>
    <div class="weekintro"><b>${ev.title}</b><br>${ev.text}</div>
    <p class="go">Weiter (Enter)</p>`);
}
function buyBuild(id) {
  const B = BUILD[ROOM_ID], st = buildLevel(); if (!B || st >= B.length) return;
  const S = B[st]; if (!S.opts.includes(id) || has(id)) return;
  if (RUN.taler < S.cost) { sfx.wrong(); return; }
  RUN.taler -= S.cost; RUN.ch[id] = true; RUN.build[ROOM_ID] = st + 1; sfx.done();
  openShop();
}
function openChoice() {
  state = 'choice';
  const left = CHANGERS.filter(c => !has(c.id) && !c.build && (!c.room || c.room === ROOM_ID) && (!c.req || has(c.req)));
  if (!left.length) { advance(); return; }
  RUN.offer = left.sort(() => Math.random() - 0.5).slice(0, 3);
  const reason = RUN.queue.includes('nextWeek') ? 'Belohnung für die gute Klassenarbeit' : `Bergfest! Neue Idee für ${RD().name === 'Klassenraum' ? 'das Klassenzimmer' : 'das ' + RD().name}`;
  const items = RUN.offer.map((c, i) => `<button class="shopitem choice" data-pick="${i}">
      <span class="k">${i + 1}</span><span class="n">${c.name}</span><span class="c"></span>
      <span class="d">${c.desc}<br><i>Haken: ${c.catch}</i></span></button>`).join('');
  showCard(`
    <h2>${reason}</h2>
    <p>Such dir <b>eins</b> davon aus. Es bleibt für den ganzen Durchgang.</p>
    <div class="shop">${items}</div>`);
}
function pickChanger(i) {
  const c = RUN.offer && RUN.offer[i]; if (!c) return;
  RUN.ch[c.id] = true; RUN.offer = null; sfx.done();
  advance();
}

function buy(i) {
  const u = UPGRADES[i]; if (!u) return;
  const lv = upLevel(u.id), cost = u.cost[lv];
  if (cost === undefined || RUN.taler < cost) { sfx.wrong(); return; }
  RUN.taler -= cost; RUN.up[u.id] = lv + 1; sfx.done();
  openShop();
}

// Notenspiegel: Jeder Azubi bekommt eine Note aus eigenem Lernstand × Konzentration in der Klassenarbeit
function gradeOf(r) { return r >= 1.6 ? 1 : r >= 1.35 ? 2 : r >= 1.15 ? 3 : r >= 1 ? 4 : r >= 0.75 ? 5 : 6; }
function showExam() {
  state = 'exam';
  const perKid = examTarget() / 12;
  const grades = G.kids.map((k, i) => {
    const q = 0.75 + 0.35 * RUN.kidFocus[i];                     // 0,75 (abgelenkt) bis 1,1 (voll konzentriert)
    return { name: k.name, grade: gradeOf(RUN.kidLearn[i] / perKid * q), learn: RUN.kidLearn[i], focus: RUN.kidFocus[i] };
  });
  const avg = grades.reduce((a, g) => a + g.grade, 0) / grades.length;
  const pass = avg <= 4.0, reward = avg <= CONFIG.week.changerGrade;
  notifyHost('exam', { week: RUN.week, room: ROOM_ID, average: Math.round(avg * 10) / 10, passed: pass });
  const words = ['', 'sehr gut', 'gut', 'befriedigend', 'ausreichend', 'mangelhaft', 'ungenügend'];
  const colors = ['', '#7cc47a', '#9fd39a', '#f2c14e', '#f29a4e', '#e8766a', '#e8534a'];
  const dist = [1, 2, 3, 4, 5, 6].map(n => grades.filter(g => g.grade === n).length);
  const rows = grades.map(g => `<div class="grade"><span class="gn">${g.name}</span><span class="gb"><i style="width:${Math.min(100, g.learn / (examTarget() / 12) / 1.7 * 100)}%"></i></span><span class="gg" style="color:${colors[g.grade]}">${g.grade}</span></div>`).join('');
  const bars = dist.map((c, i) => `<div class="db"><i style="height:${c * 9}px;background:${colors[i + 1]}"></i><span>${i + 1}</span></div>`).join('');
  RUN.grades = RUN.grades || []; RUN.grades[RUN.week - 1] = avg;
  const done = pass && isFinalWeek();
  if (pass) {
    if (RUN.week > best) { best = RUN.week; try { localStorage.setItem('kig_best_weeks', String(best)); } catch (e) { /* egal */ } }
    RUN.queue = done ? ['final'] : [...(reward ? ['choice'] : []), 'shop', 'nextWeek'];
    sfx.done();
  } else { RUN.queue = ['over']; sfx.wrong(); }
  showCard(`
    <h2>Notenspiegel – ${examName()} <span style="color:var(--muted);font-size:.7em">Woche ${RUN.week} von ${CONFIG.week.block.length}</span></h2>
    <p style="color:var(--ink)">Klassenschnitt <b style="color:${colors[Math.round(avg)]}">${avg.toFixed(1).replace('.', ',')}</b> (${words[Math.round(avg)]})</p>
    <div class="dist">${bars}</div>
    <div class="grades">${rows}</div>
    <p class="test">Note = eigener Lernstand der Woche × Konzentration in der Arbeit (Spicken, Trödeln und Klogänge kosten Konzentration).</p>
    ${done ? `<p>Zwischenprüfung bestanden! Der Block ist geschafft.</p>`
      : pass ? `<p>Woche ${RUN.week} geschafft! Nächste Woche: <b style="color:var(--gold)">${CONFIG.week.block[RUN.week].name}</b>.${reward ? ' Für den guten Schnitt darfst du dir etwas Neues fürs Klassenzimmer aussuchen.' : ''}</p>`
           : `<p>Ein Schnitt schlechter als 4,0 … Die Schulleitung bittet zum Gespräch. Du hast ${RUN.week - 1} ${RUN.week - 1 === 1 ? 'Woche' : 'Wochen'} geschafft. Rekord: ${best}.</p>`}
    <p class="go">${done ? 'Zum Zeugnis' : pass ? 'Weiter' : 'Neuer Versuch'} (Enter)</p>`);
}
// Abschluss des Blocks: Zeugnis
function showFinal() {
  state = 'exam';
  const g = RUN.grades.filter(v => v !== undefined), avg = g.reduce((a, b) => a + b, 0) / g.length;
  const words = ['', 'sehr gut', 'gut', 'befriedigend', 'ausreichend', 'mangelhaft', 'ungenügend'];
  let bestGrade = 9; try { bestGrade = +(localStorage.getItem('kig_best_grade') || 9); } catch (e) { /* egal */ }
  const rec = avg < bestGrade;
  if (rec) try { localStorage.setItem('kig_best_grade', avg.toFixed(2)); } catch (e) { /* egal */ }
  notifyHost('final', { average: Math.round(avg * 10) / 10, grades: g.map(v => Math.round(v * 10) / 10), stars: RUN.stars || 0 });
  const rows = CONFIG.week.block.map((b, i) => `<span style="text-align:left;color:var(--ink)">${i + 1}. ${b.name}</span><span style="color:var(--muted)">${b.exam}</span><b style="text-align:right">${g[i] !== undefined ? g[i].toFixed(1).replace('.', ',') : '–'}</b>`).join('');
  sfx.done();
  RUN.queue = ['over'];
  showCard(`
    <h2>Zeugnis – Berufsschulblock Technik 1</h2>
    <p style="color:var(--ink)">Gesamtschnitt der Klasse: <b style="color:var(--gold)">${avg.toFixed(1).replace('.', ',')}</b> (${words[Math.round(avg)]})${rec ? ' · <b style="color:#9fd39a">Neuer Rekord!</b>' : ` · Bester Schnitt bisher: ${bestGrade.toFixed(1).replace('.', ',')}`}</p>
    <div style="display:grid;grid-template-columns:1fr auto auto;gap:4px 14px;max-width:380px;margin:8px auto">${rows}</div>
    <p>Sterne gesammelt: <b style="color:var(--ink)">${RUN.stars || 0}</b> · Taler verdient: <b style="color:var(--ink)">${totalTaler}</b> · Game-Changer: <b style="color:var(--ink)">${Object.keys(RUN.ch).length}</b></p>
    <p>Die Technik 1 sagt danke. Schöne Ferien!</p>
    <p class="go">Zum Start (Enter)</p>`);
}

// „Weiter“ auf allen Zwischenbildschirmen
function openPrep() {
  state = 'prep';
  const tp = TEACHER_PICK[RUN.teacherPick], T0 = TEACHERS[tp.idx], picks = prepPicks();
  const chosen = Object.keys(RUN.prep).length;
  if (typeof enterRoom === 'function') {                              // Karten passend zum Raum des Tages
    const before = ROOM_ID; enterRoom(roomFor());
    if (before !== ROOM_ID) { applyModifiers(); newLesson(); lessonNo--; }   // neuer Raum: Hintergrund mit passenden Azubis
  }
  const routine = prepCard(tp.routine);
  const items = picks ? RUN.prepOffer.map((id, i) => {
    const p = prepCard(id), on = !!RUN.prep[id], can = on || chosen < picks;
    return `<button class="shopitem${on ? ' sel' : ''}${can ? '' : ' poor'}" data-prep="${i}">
      <span class="k">${i + 1}</span><span class="n">${p.name}</span><span class="c">${on ? '✓' : ''}</span>
      <span class="d">${p.desc}</span></button>`;
  }).join('') : '';
  showCard(`
    ${RUN.week === 1 ? `<div class="weekintro"><b>Heute neu:</b> ${CONFIG.week.newToday[RUN.day] || ''}</div>` : ''}
    ${RUN.day === 0 ? `<div class="weekintro"><b>Woche ${RUN.week} von ${CONFIG.week.block.length}: ${blk().name}</b><br>${blk().news}<br><span style="color:var(--muted)">Freitag: ${examName()}</span></div>` : ''}
    <h2>Vorbereitung für ${CONFIG.week.days[RUN.day]}</h2>
    <p style="color:var(--ink)">${T0.name} macht wie immer: <b style="color:var(--gold)">${routine.name}</b>. <span style="color:var(--muted)">${routine.desc}</span></p>
    ${picks ? `<p>Dazu kannst du <b style="color:var(--gold)">${picks - chosen} von ${picks}</b> ${picks === 1 ? 'Sache' : 'Sachen'} vorbereiten:</p><div class="shop">${items}</div>`
            : `<p>Ab Mittwoch kannst du zusätzlich etwas vorbereiten.</p>`}
    <p class="go">Los geht's (Enter)</p>`);
}
function togglePrep(i) {
  const id = RUN.prepOffer[i]; if (!id || !prepPicks()) return;
  if (RUN.prep[id]) delete RUN.prep[id];
  else if (Object.keys(RUN.prep).length < prepPicks()) RUN.prep[id] = true;
  else { sfx.wrong(); return; }
  sfx.select(); openPrep();
}

function advance() {
  if (state === 'title') { newRun(); openPrep(); return; }
  if (state === 'prep') { startLesson(); return; }
  if (state === 'choice' && RUN.offer) return;                   // erst auswählen
  const next = RUN.queue.shift();
  switch (next) {
    case 'lesson': RUN.lesson++; startLesson(); break;
    case 'shop': openShop(); break;
    case 'roomev': showRoomEvent(); break;
    case 'choice': openChoice(); break;
    case 'exam': showExam(); break;
    case 'nextDay': RUN.day++; RUN.lesson = 0; newDay(); openPrep(); break;
    case 'nextWeek': RUN.week++; RUN.day = 0; RUN.lesson = 0; RUN.weekLearn = 0; RUN.kidLearn.fill(0); RUN.kidFocus.fill(1); newDay(); openPrep(); break;
    case 'final': showFinal(); break;
    case 'over': RUN = null; titleScreen(); break;
    default: break;
  }
}

/* Zeichnen: siehe render.js */

/* ================================================================ HUD */
function updateHud() {
  const o = Math.round(G.order);
  $('orderNum').textContent = o;
  $('barFill').style.width = o + '%';
  $('barFill').style.background = o > 60 ? 'var(--order)' : o > 30 ? 'var(--warn)' : 'var(--bad)';
  const left = Math.max(0, Math.ceil(CONFIG.lessonSeconds - G.t));
  $('clock').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  $('phase').textContent = RUN ? `W${RUN.week} ${CONFIG.week.days[RUN.day].slice(0, 2)} · Std. ${RUN.lesson + 1}/${CONFIG.week.lessonsPerDay} · ${G.exam ? examName().toUpperCase() : form().label}${G.gongLeft ? ' · G: Klangschale ×' + G.gongLeft : ''}` : '';
  const LS = CONFIG.learning.stars, lmax = LS[2] * 1.15;
  $('lfill').style.width = Math.min(100, G.learn / lmax * 100) + '%';
  LS.forEach((v, i) => { $('tick' + i).style.left = (v / lmax * 100) + '%'; });
  $('learnNum').textContent = Math.floor(G.learn);
  $('lstars').textContent = '★'.repeat(LS.filter(v => G.learn >= v).length);
  $('taler').textContent = (RUN ? RUN.taler : 0) + G.taler;
  $('btnG').hidden = !G.gongLeft;
  $('hands').textContent = [G.carry ? `Blätter ×${G.carry}` : '', G.mats ? `Teile ×${G.mats}` : '', G.binder ? 'Bindemittel' : ''].filter(Boolean).join(' · ') || (G.writing ? (isHall() ? 'Ansage' : 'Kreide') : 'leer');

  const dbg = $('debug');
  dbg.classList.toggle('hidden', !debug);
  if (debug) {
    const cnt = s => G.kids.filter(k => k.state === s).length;
    const limit = (G.t < CONFIG.phases.warmupEnd ? CONFIG.warmupMaxProblems : CONFIG.maxProblems) + (G.writing ? CONFIG.board.writingExtraLimit : 0);
    dbg.textContent =
      `DEBUG (F2 / ^)\n` +
      `offene Probleme: ${openProblems()}  (Limit ${limit})\n` +
      `zappelig ${cnt('fidget')}  trödeln ${cnt('idle')}  laut ${cnt('loud')}  Blatt ${cnt('wait')}  klopft ${cnt('knock')}\n` +
      `Kopierer: Fach ${G.copier.tray}/${CONFIG.copier.trayMax} ${G.copier.printing ? (G.copier.warm < CONFIG.copier.warmup ? 'wärmt auf' : 'druckt') : 'steht'}  Hände ${G.carry}  Pult ${G.stash}\n` +
      `Abzug/s  Störer ${G.drainNow.stoerer.toFixed(1)}  Tafel ${G.drainNow.tafel.toFixed(1)}  Kopierer ${G.drainNow.kopierer.toFixed(1)}  Tür ${G.drainNow.tuer.toFixed(1)}\n` +
      `Tafel: ${form().label} ${G.supply.toFixed(0)} %  Schreiben ${(G.writeProg * 100).toFixed(0)} %\n` +
      `Präsenz ${presenceOn() ? 'an' : 'AUS'} · nächste Unruhe ${Math.max(0, G.spawnT).toFixed(1)} s · nächster Blatt-Wunsch ${Math.max(0, G.sheetT).toFixed(1)} s\n` +
      `Lernen ${G.learnRate.toFixed(2)}/s (Qualität ${Math.round(Math.min(1, G.order / CONFIG.learning.fullAt) * 100)} %)  Kopierer ${G.copier.jam ? 'STAU ' + G.copier.hits : G.copier.cool > 0 ? 'kühlt ' + G.copier.cool.toFixed(0) + ' s' : 'ok'}\n` +
      `Frage in ${Math.max(0, G.qT).toFixed(0)} s · WC in ${Math.max(0, G.wcT).toFixed(0)} s · Handy ${G.phoneAt === null ? '–' : 'bei ' + G.phoneAt.toFixed(0) + ' s'}\n` +
      `nichts zu tun: ${(G.m.free / Math.max(G.t, 0.01) * 100).toFixed(0)} %  Ø Probleme: ${(G.m.probInt / Math.max(G.t, 0.01)).toFixed(1)}`;
  }
}

/* ========================================================== Screens */
/* ------------------------------------------------------- Pausenmenü */
const MENU = [['resume', 'Weiterspielen'], ['restart', 'Stunde neu starten'], ['rules', 'Regeln & Steuerung'], ['music', 'Musik'], ['fs', 'Vollbild'], ['title', 'Zum Hauptmenü']];
let menuConfirm = false;
function openMenu() {
  state = 'pause';
  const label = (id, n) => id === 'music' ? `Musik: ${music.on ? 'an' : 'aus'}` : id === 'title' && menuConfirm ? 'Wirklich? Der Stand seit dem letzten Speichern geht verloren.' : n;
  showCard(`<h2>Pause</h2>
    <div class="menu">${MENU.map(([id, n], i) => `<button class="mitem${id === 'title' && menuConfirm ? ' warn' : ''}" data-menu="${id}"><span class="k">${i + 1}</span>${label(id, n)}</button>`).join('')}</div>
    <p class="keys touch-hide">Esc oder P = weiterspielen · 1–6 auswählen</p>`);
}
function closeMenu() { menuConfirm = false; state = 'play'; hideCard(); }
function menuAction(id) {
  if (id !== 'title') menuConfirm = false;
  if (id === 'resume') return closeMenu();
  if (id === 'restart') { menuConfirm = false; sfx.select(); startLesson(); return; }
  if (id === 'rules') { state = 'rules'; showCard(`<h2>Regeln & Steuerung</h2>${rulesHtml()}<p class="go">Zurück (Esc)</p>`); return; }
  if (id === 'music') { toggleMusic(); const b = $('btnM'); if (b) b.textContent = music.on ? '♪' : '–'; return openMenu(); }
  if (id === 'fs') { toggleFullscreen(); return openMenu(); }
  if (id === 'title') {
    if (!menuConfirm) { menuConfirm = true; sfx.wrong(); return openMenu(); }
    menuConfirm = false; RUN = null; applyModifiers(); newLesson(); lessonNo = 0; titleScreen();
  }
}
function showCard(html) { $('card').innerHTML = html; $('overlay').classList.remove('hidden'); document.body.classList.add('overlay-open'); }
function hideCard() { $('overlay').classList.add('hidden'); document.body.classList.remove('overlay-open'); }

function rulesHtml() {
  return `<p class="rules">
       <b style="color:#c9c6d0">Graue Blase</b>: wird unruhig. Stell dich in die Nähe oder drück E.<br>
       <b style="color:#f7d154">Gelbe Blase</b>: trödelt. Hingehen, E. Nach 6 s wird es <b style="color:#e8534a">laut</b>.<br>
       <b>Tafel</b>: davor mit 1 / 2 / 3 (oder Q) die Arbeitsform wählen, dann E halten.<br>
       Einzel: ruhig, kurz · Partner: normal · Gruppe: lang, laut, jede Gruppe braucht ein Blatt.<br>
       <b style="color:#5ca7e8">Blaue Blase</b>: braucht ein Blatt. Kopierer unten links: wärmt auf, druckt bis zu 6.<br>
       1 Blatt in der Hand gibst du sofort, aus dem Stapel musst du E halten.<br>
       Am Pult: E tippen = alles ablegen bzw. 1 Blatt nehmen · E halten = Blatt für Blatt aufnehmen.<br>
       <b style="color:#f29a4e">Tür</b> unten rechts: Zuspätkommer klopfen. Hingehen, E. Ab Woche 2 auch Besuch: Störenfried rauswerfen (E), Kollegen-Frage beantworten (E halten), Neuigkeit anhören (E).<br>
       <b style="color:#9fd39a">?</b> Frage: an der Tafel E halten (Lernbonus). Beim Azubi E = vertrösten. · <b style="color:#5cc8c0">WC</b>: beim Azubi E<br>
       <b style="color:#b07ce8">Handy</b> vibriert: schnell hin und E. Klingelt es schon: E halten.<br>
       Kopierer: muss nach einem vollen Auftrag abkühlen. Einmal am Tag rattert er und hat Papierstau: E hämmern.<br>
       <b style="color:#9fd3f0">SPS-Labor</b>: Am Beamer die Schwierigkeit wählen (1 / 2 / 3 oder Q, dann E halten). Schwer = mehr Lernen, aber mehr Pannen. Gelernt wird vor allem an der Teststation. Drucker oben links: nur ab und zu ein Datenblatt.
       <b style="color:#e8534a">PC</b> hängt: beim Azubi E halten · <b style="color:#f29a4e">STOP</b>: SPS im Stopp, E · <b style="color:#5cc8c0">T</b>: Paar will an der Anlage testen, immer nur eins gleichzeitig. An der Anlage E halten = beim Test helfen, Not-Aus mit E halten quittieren · <b style="color:#e8534a">NET</b>: Netzwerk weg, am Netzwerkschrank E halten · Fragen klärst du im Labor am Platz (E halten).<br>
       <b style="color:#f2c14e">Praxishalle</b>: Wartungsauftrag Radlader mit 4 Paketen (Balken an den Stationen, Checkliste auf der mobilen Tafel). Bei 40 % braucht ein Paket ein Teil vom Werkzeugwagen, bei 100 % deine Abnahme (beim Azubi E halten). Wo du stehst, wird 30 % schneller gearbeitet. Doppelstunde: an der mobilen Tafel 1 HELFER (Radlader-Gruppe hilft), 2 TEMPO (schneller, aber unruhiger), 3 FREI (freies Arbeiten an/aus: ruhiger, aber langsamer) – wählen und E halten. PAUSE (1×): an der Klingel neben dem Büro E. Ölfleck: Bindemittel im Hochregal holen, dann E halten · LAUT: Motor abstellen · Radlader-Kletterer: E · nur ein WC.</p>
    <p class="keys touch-hide">WASD / Pfeile laufen · E / Leertaste · 1 2 3 / Q Arbeitsform · P Pause · M Musik · F Vollbild · F2 oder ^ Debug</p>
    <p class="keys touch-only">Handy quer halten: links mit dem Daumen ziehen zum Laufen · rechts E (tippen oder halten) und Q (Arbeitsform wechseln) · [ ] = Vollbild</p>`;
}
function titleScreen() {
  state = 'title';
  const hasSave = !!saveSlotsHtml('load');
  showCard(`
    <h1>Super Real Teaching Turbo</h1>
    <p>Berufsschule · Klasse Technik 1</p>
    <div class="teachers">${TEACHER_PICK.map((tp, i) => `<button class="tpick${i === teacherPick ? ' sel' : ''}" data-teacher="${i}">
      <img src="${teacherPortrait(tp.idx)}" alt=""><b>${TEACHERS[tp.idx].name}</b><span class="tr">${tp.trait}</span><span class="td">${tp.desc}</span></button>`).join('')}</div>
    <p class="roomrow">Raum: ${ROOM_PICKS.map((n, i) => `<button class="rpick${i === roomPick ? ' sel' : ''}" data-room="${i}">${n}</button>`).join(' ')}</p>
    <div class="titlebtns">
      <button class="bigbtn go">Neues Spiel</button>
      ${hasSave ? '<button class="bigbtn" data-title="load">Weiterspielen</button>' : ''}
      <button class="bigbtn" data-title="rules">Regeln</button>
    </div>
    <p class="keys touch-hide">Enter = Neues Spiel · ← → Lehrkraft · R Raum${hasSave ? ' · W Weiterspielen' : ''} · H Regeln</p>`);
}
function titleSub(which) {                      // Unterseiten des Startbildschirms
  state = 'titlesub';
  if (which === 'load') showCard(`<h2>Weiterspielen</h2>${saveSlotsHtml('load')}<p class="go">Zurück (Esc)</p>`);
  else showCard(`<h2>So geht's</h2>
    <p style="color:var(--ink)">Ein Berufsschulblock: 4 Wochen, jeden Freitag eine Arbeit, zum Schluss die Zwischenprüfung. Sorge für möglichst viel <b>Lernfortschritt</b>. Je mehr Ordnung, desto besser lernt die Klasse. Nach jedem Tag kaufst du Upgrades, mittwochs und nach einer guten Klassenarbeit wählst du einen Game-Changer.${best ? ` Rekord: ${best} ${best === 1 ? 'Woche' : 'Wochen'}.` : ''}</p>
    ${rulesHtml()}
    <p class="keys touch-hide">WASD / Pfeile laufen · E / Leertaste · 1 2 3 / Q Auswahl · Esc Menü · M Musik · F Vollbild</p>
    <p class="keys touch-only">Handy quer halten: links ziehen zum Laufen · rechts E (tippen oder halten) und Q</p>
    <p class="go">Zurück (Esc)</p>`);
}

function pickTeacher(i) {
  teacherPick = (i + TEACHER_PICK.length) % TEACHER_PICK.length;
  try { localStorage.setItem('kig_teacher', String(teacherPick)); } catch (e) { /* egal */ }
  applyModifiers(); sfx.select(); titleScreen();
}

function startLesson() { applyModifiers(); newLesson(); hideCard(); state = 'play'; keys.clear(); }

window.addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'F2'].includes(e.code)) e.preventDefault();
  initAudio();
  if (e.code === 'F2' || e.code === 'Backquote' || e.key === '^' || e.key === 'Dead') { debug = !debug; return; }
  if (e.code === 'KeyM') { toggleMusic(); if (state === 'pause') openMenu(); return; }
  if (e.code === 'KeyF') { toggleFullscreen(); return; }
  keys.add(e.code);
  if (e.repeat) return;
  const confirm = e.code === 'Enter' || e.code === 'KeyE' || e.code === 'Space';
  if (state === 'titlesub') { if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Backspace') titleScreen(); else { const n = +e.key; if (n >= 1 && n <= SAVE_SLOTS && saveSlotsHtml('load')) loadGame(n); } return; }
  if (state === 'title') {
    if (confirm) { advance(); return; }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { pickTeacher(teacherPick - 1); return; }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { pickTeacher(teacherPick + 1); return; }
    const n = +e.key; if (n >= 1 && n <= TEACHER_PICK.length) { pickTeacher(n - 1); return; }
    if (e.code === 'KeyR') { pickRoom(roomPick + 1); return; }
    if (e.code === 'KeyH') { titleSub('rules'); return; }
    if (e.code === 'KeyW' && saveSlotsHtml('load')) { titleSub('load'); return; }
  }
  if (state === 'prep') {
    if (e.code === 'Enter' || e.code === 'Space') { advance(); return; }
    const n = +e.key; if (n >= 1 && n <= 3) togglePrep(n - 1);
    return;
  }
  if (['end', 'shop', 'exam', 'roomev'].includes(state) && e.code === 'Enter') { advance(); return; }
  if (state === 'end') { const n = +e.key; if (n >= 1 && n <= SAVE_SLOTS) { saveGame(n); return; } }
  if (state === 'choice') { const n = +e.key; if (n >= 1 && n <= 3) pickChanger(n - 1); return; }
  if (state === 'shop') {
    const n = +e.key, L = shopList(); if (n >= 1 && n <= 9 && L[n - 1]) { buy(L[n - 1].i); return; }
    const j = { KeyA: 0, KeyB: 1, KeyC: 2 }[e.code], B = BUILD[ROOM_ID];
    if (j !== undefined && B && buildLevel() < B.length && B[buildLevel()].opts[j]) buyBuild(B[buildLevel()].opts[j]);
    return;
  }
  if (state === 'rules') { if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'KeyP') openMenu(); return; }
  if (state === 'pause') {
    if (e.code === 'KeyP' || e.code === 'Escape') { closeMenu(); return; }
    const n = +e.key; if (n >= 1 && n <= MENU.length) { menuAction(MENU[n - 1][0]); return; }
    if (e.code === 'Enter') { closeMenu(); return; }
    return;
  }
  if (state === 'play') {
    if (e.code === 'KeyP' || e.code === 'Escape') { openMenu(); return; }
    if (e.code === 'KeyE' || e.code === 'Space') tap();
    const num = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
    if (num !== undefined) selectForm(num);
    if (e.code === 'KeyQ') selectForm(G.formSel + 1);
    if (e.code === 'KeyG') useGong();
  }
});
window.addEventListener('keyup', e => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

/* ========================================================= Skalierung */
// Kamera fürs Handy: Ist das Bild größer als der Bildschirm, folgt es sanft der Lehrkraft.
const cam = { s: 1, x: 0, y: 0, mode: 'fit' };      // fit = ganzer Raum, zoom = nah dran mit Kamera
try { cam.mode = localStorage.getItem('kig_view') === 'zoom' ? 'zoom' : 'fit'; } catch (e) { /* egal */ }
function toggleView() {
  cam.mode = cam.mode === 'zoom' ? 'fit' : 'zoom';
  try { localStorage.setItem('kig_view', cam.mode); } catch (e) { /* egal */ }
  $('btnZ').textContent = cam.mode === 'zoom' ? '-' : '+';
  fit();
}
function toast(msg) {
  const el = $('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 3500);
}
const VIEW = { x0: OX - 16, x1: OX + RW * T + 16, y0: OY - WALL_H - 8, y1: SH };   // sichtbarer Raum (Wände inklusive)
function updateCamera(k) {
  if (!isTouchDevice || !G) return;
  const s = cam.s, hudH = 22;
  const hc = { x: 0, y: 0 };
  const vw = (VIEW.x1 - VIEW.x0) * s, vh = (VIEW.y1 - VIEW.y0) * s;
  const tx = vw <= innerWidth ? (innerWidth - vw) / 2 - VIEW.x0 * s
    : clamp(innerWidth / 2 - (sx(G.p.x) - hc.x) * s, innerWidth - VIEW.x1 * s, -VIEW.x0 * s);
  const ty = vh <= innerHeight - hudH ? hudH + (innerHeight - hudH - vh) / 2 - VIEW.y0 * s
    : clamp(innerHeight / 2 - (sy(G.p.y) - hc.y - 30) * s, innerHeight - VIEW.y1 * s, hudH - VIEW.y0 * s);
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
  cv.style.transform = `translate(${Math.round(cam.x)}px, ${Math.round(cam.y)}px)`;
}

function fit() {
  if (isTouchDevice) {                                          // Handy: Klassenraum füllt den ganzen Bildschirm
    const fw = innerWidth / (VIEW.x1 - VIEW.x0), fh = (innerHeight - 22) / (VIEW.y1 - VIEW.y0);
    cam.s = cam.mode === 'zoom' ? Math.max(fw, fh) : Math.min(fw, fh);
    cv.style.width = cv.width * cam.s + 'px'; cv.style.height = cv.height * cam.s + 'px';
    updateCamera(1);
    return;
  }
  const hudH = $('hud').offsetHeight;
  const availW = innerWidth - 8;
  $('wrap').style.left = innerWidth / 2 + 'px';
  const raw = Math.min(availW / cv.width, (innerHeight - hudH) / cv.height);
  const full = !!(document.fullscreenElement || document.webkitFullscreenElement);
  const s = full ? raw : raw >= 2 ? Math.floor(raw) : Math.max(0.5, raw);   // im Vollbild ganz ausfüllen
  cv.style.width = cv.width * s + 'px'; cv.style.height = cv.height * s + 'px';
  $('hud').style.width = cv.width * s + 'px';
  $('overlay').style.top = hudH + 'px';
  $('hud').style.fontSize = Math.round(clamp(cv.width * s / 80, 9, 16)) + 'px';
}
window.addEventListener('resize', fit);

/* ========================================================== Hauptloop */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  clockT += dt;
  nextGust -= dt;
  if (nextGust <= 0) { gust = 1; nextGust = rand(6, 12); }
  gust = Math.max(0, gust - dt * 0.7);
  if (state === 'play') update(dt);
  render();
  updateCamera(Math.min(1, dt * 5));
  updateHud();
  requestAnimationFrame(frame);
}

/* Start: siehe Ende von render.js */
