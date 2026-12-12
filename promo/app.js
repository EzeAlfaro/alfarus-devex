/* First Light: immersive scroll story. Plain JS, Three.js points, Lenis smooth scroll. */
{
const D = document, W = window;
const q = (s, r = D) => r.querySelector(s), qa = (s, r = D) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NARROW = () => innerWidth < 900;
const MOBILE = matchMedia('(pointer: coarse)').matches || innerWidth < 760;

/* ------------------------------------------------------------------ config */
// Set FRONT_URL to the address of the dashboard once it is online.
const FRONT_URL = '/app/';
const REPO = 'https://github.com/EzeAlfaro/alfarus-devex';
const TRAILER_ID = 'mM0G7MgYArc';
const TX = (h) => 'https://preprod.cardanoscan.io/transaction/' + h;
const AD = (a) => 'https://preprod.cardanoscan.io/address/' + a;
const POL = (p) => 'https://preprod.cardanoscan.io/tokenPolicy/' + p;
// On the public site Koios is reached through a same-origin proxy (Koios sends no CORS header for it).
const KOIOS_BASE = location.hostname.endsWith('.pages.dev') ? '/api/koios' : 'https://preprod.koios.rest/api/v1';
const KOIOS = KOIOS_BASE + '/tx_status';
// Exact bytes of x402/missions/asteroid-demo.json (its blake2b_256 is the brief hash in the shard datum).
const BRIEF_B64 = 'ewogICJzY2hlbWEiOiAiZmlyc3QtbGlnaHQvbWlzc2lvbi1icmllZi92MSIsCiAgImlkIjogImFzdGVyb2lkLWRlbW8iLAogICJ0aXRsZSI6ICJGaW5kIDIwMjYtRkw0IGluIHRoZSBhcmNoaXZlcyIsCiAgImNhdGVnb3J5IjogInBsYW5ldGFyeS1kZWZlbnNlIiwKICAic3VtbWFyeSI6ICJBIHNpbXVsYXRlZCBuZWFyLUVhcnRoIG9iamVjdCwgMjAyNi1GTDQsIGhhcyBhIHBvc3NpYmxlIGltcGFjdC4gUHJlLWRpc2NvdmVyeSBpbWFnZXMgcmVmaW5lIGl0cyBvcmJpdC4gRXZlcnkgYXJjaGl2YWwgZnJhbWUgd2hlcmUgdGhlIG9iamVjdCBhcHBlYXJzIGNvdW50cy4iLAogICJvcmdhbml6ZXIiOiB7ICJuYW1lIjogIkFsZmFydXMgKGRlbW8pIiwgImNvbnRhY3QiOiAiaHR0cHM6Ly9naXRodWIuY29tL0V6ZUFsZmFyby9hbGZhcnVzLWRldmV4IiB9LAogICJ1bml0IjogewogICAgImRlc2NyaXB0aW9uIjogIm9uZSBhcmNoaXZhbCBmcmFtZSB3aGVyZSAyMDI2LUZMNCBhcHBlYXJzIiwKICAgICJmb3JtYXQiOiAiYXN0ZXJvaWQtZGVtb3w8YXJjaGl2ZT58PGZyYW1lIGlkPnw8dGltZSBJU08gODYwMT58PHJhIGRlZz58PGRlYyBkZWc+IiwKICAgICJkdXBsaWNhdGVzIjogImZpcnN0LXNlYWxlZCIKICB9LAogICJ2ZXJpZmljYXRpb24iOiB7CiAgICAia2luZCI6ICJzY3JpcHQiLAogICAgInNjcmlwdCI6ICJ4NDAyL3NyYy92ZXJpZmllci50cyIsCiAgICAianVkZ2VzIjogWyJBbGZhcnVzIGNvbW1pdHRlZSJdLAogICAgIng0MDIiOiB7ICJ1cmwiOiAiL21pc3Npb25zL2FzdGVyb2lkLWRlbW8vdmVyaWZ5IiwgInByaWNlIjogIjEwMDAwMDAiLCAiY3VycmVuY3kiOiAiQURBIiB9CiAgfSwKICAicmV3YXJkcyI6IHsKICAgICJjdXJyZW5jeSI6ICJBREEiLAogICAgInRpZXJzIjogW3sgIm5hbWUiOiAiZGV0ZWN0aW9uIiwgImFtb3VudCI6IDIwMDAwMDAgfV0sCiAgICAicG9vbCI6IDIwMDAwMDAwCiAgfSwKICAiZGVwb3NpdCI6IDIwMDAwMDAsCiAgInRpbWVsaW5lIjogewogICAgIm9wZW5zIjogIjIwMjYtMTItMTFUMDA6MDA6MDBaIiwKICAgICJyZXZlYWxfdW50aWwiOiAiMjAyNi0xMi0xN1QwMDowMDowMFoiLAogICAgImRlYWRsaW5lIjogIjIwMjYtMTItMThUMDA6MDA6MDBaIgogIH0sCiAgInJlc291cmNlcyI6IFsKICAgIHsKICAgICAgImxhYmVsIjogImVwaGVtZXJpcyBhbmQgYXJjaGl2YWwgZnJhbWVzIChzaW11bGF0ZWQpIiwKICAgICAgInVybCI6ICIvbWlzc2lvbnMvYXN0ZXJvaWQtZGVtby9kYXRhIiwKICAgICAgIng0MDIiOiAiNTAwMDAwIGxvdmVsYWNlIHBlciBjYWxsIgogICAgfSwKICAgIHsgImxhYmVsIjogInNwZWMiLCAidXJsIjogImh0dHBzOi8vZ2l0aHViLmNvbS9FemVBbGZhcm8vYWxmYXJ1cy1kZXZleC9ibG9iL21haW4vc3BlYy9taXNzaW9uLWJyaWVmLm1kIiB9CiAgXSwKICAibGljZW5zZSI6ICJDQy1CWS00LjAgZm9yIHJldmVhbGVkIGRldGVjdGlvbnMiLAogICJvbmNoYWluIjogewogICAgIm5ldHdvcmsiOiAicHJlcHJvZCIsCiAgICAicHJvZ3JhbV9vcl9wb29sIjogIm1pc3Npb25fcG9vbCwgc2VlIGRvY3MvREVQTE9ZLVBSRVBST0QubWQiLAogICAgInNldHRpbmdzIjogIiIKICB9Cn0K';
const BRIEF_HASH = '835d29fc8c037e8cff50c37e5c70d696e8d9d622bd17322c7424c4730e0eaeda';
const X402 = {
  report: 'asteroid-demo|PanSTARRS-DR2|panstarrs-1000|2026-01-01T11:00:00.000Z|152.537457|12.704864',
  salt: 'b7edf2655614f9137973407b14242d40535b231f70f3562ff06607e2fd2eade0',
  commitment: '2bd8d611e69175ab6e526f02656ae3a4f317d38d7b8cdee7a15d0ba777c76e0f'
};

/* Every hash below comes from off-chain/deployment-preprod.json and docs/DEPLOY-PREPROD.md (repo, Dec 11 2026). */
const T = {
  econ: 'de187a8146b75d42c820dd201a65db67d72b51fa157308ba9fc8089c3156ce19',
  program: 'f36e481fd994fc240d5cfef759f0bfd0f811e729ff2070ddb499e62761b0b87d',
  commit: '68a8a8e8cd3b3c3abd90b86e38b7b97816720803a87c609115b84d42c409ba18',
  reveal: '900e46133e61527b059c04377d737522323d2d857044ffbce24082b562356f89',
  pauseP: '3756b3bde84d3b1969ac71b60a7495b3f86278be4bf55b15151259f761d06902',
  pauseA: '3acb7b3373adcb00ba86f61cd806dd26133fc12ef5fb8fd5fa72869d699a0266',
  accept: 'bf7ffb9248a39f6da8d3f113806518160fda245c434e22d9613a2a9305da3359',
  arm: '28bce0c4237b8105fc78c30af62793fb46105b3098456486393a56ec88b60ada',
  move: '1b448c3dfd18959d9ca9e06fe803d4b6ad542cbeaf54c596a1e346a5f0c19fa3',
  brk: 'dab4abf50d3dece852122249b91d14a5d711157e87f07490e37532541c42faab',
  gcCommit: '52f2ab4b1a1a627b82c81f9d693eff9e5a9c0c41b2979d6abb15b01f4df2dd91',
  gcPause: '70f1998779e6e42a6a922c0b9390581af5f51179516631a0aba85bfcb2feea1a',
  gcUnpause: '024156e2679e470436f02405dbf9acd5fda340e0bbf794cbd406fcfd6fd772c2',
  gcRedeem: '901e6d24bacde9942e080014a93654f923d64ab989b585daaa2c23403cb9aec9',
  mOpen: '799e7174acbad37b417bca20cd71b5a422ca4c48269708a13081941c85ead818',
  mPublish: 'f71debcc4607cb7e624262827d03510b01e72710de0cf514c4054e87dce2f433',
  mClaim1: '82f9f4957bd167e4299c053a6b603b753be887494e425641f76458c67c4c2e5c',
  mClaim2: '93d9b47f27856a8cb84c781931e921a0a2b7d070561f8a51a8d462be9b513c6e',
  xData: '0040d34be700d25d31eb1770ca4285e2a0114fe5a3e006f6514ebc2555cd5aa3',
  xVerify: '16ea16fb22ffdddb2f0bd306d36a20d52e279469b921f108d905a3cb91ae3d72',
  cbOpen: '8051225c6860948e05a88590767916152f88ca0afd0468564fcce3a46cfee141',
  cbPublish: 'f4fde44095aa064073a6b47da9a8ebd4b38c8d222d24524f25e96325885a66f1',
  cbClaim: '6c05a1e94b9900852052cb66959154b19b63c906b6baed1d5536912cb9185514',
  cbData: '0cec3e12780ad7d25a5be4d8c9f1296cd8a82c1c48f7e2e4d8b9dbda6db16d59',
  cbVerify: '2ca9d905dfe9796fb74ca7b9c046a05748d17c066d7bd7f616420f52e839559a',
  abOpen: 'f558dc102ff6cb25bc678a373a2ca4957e97c5afcd826f2ff2e4172c670a6f21',
  abPublish: 'c678130b7a2d0c79d2799e73b5c0e1274acd1e382f9b3d11064beca816ac7ce2',
  abClaim: '030ad6eac643c854c94a9e2e65cf5af8faaec7f0d326b3bc11c5bfc719673964',
  abData: '5b5cfdd8a0ae64c8b67bc22cd380bc51b4284d194d4da7d1bf4f9899b16f84ab',
  abVerify: '4083389f6898c806758da0e95ec91cb437e92f419c16d1e22cd5a08e11c2e551'
};

/* three missions live on preprod, each a mission_pool of 2 shards x 10 ADA (off-chain/deployment-preprod.json) */
const MISSIONS = [
  { id: 'crypto-break', cat: 'Security', title: 'Break the hash before an attacker does',
    what: 'Prove that a deliberately weakened blake2b_256 breaks: two different inputs whose digests share their first 3 bytes. The same kind of proof burns ALIVE on the breaker.',
    result: 'An agent found one: both digests start with b6215d.', check: true,
    addr: 'addr_test1wqa0g8jlg66dlsecuctfpu2s4skks8c4uv4fnu54gfv5nggwzvrv9',
    tx: [['Open', T.cbOpen], ['Publish', T.cbPublish], ['Claim', T.cbClaim], ['x402 data', T.cbData], ['x402 verify', T.cbVerify]],
    run: { brief: 'Break the hash before an attacker does', bh: '94cd775880b80702', data: 'challenge parameters', search: '1 candidate collision',
      verify: 'collision: both digests start with b6215d',
      report: 'crypto-break|66697273742d6c696768742d32383337|66697273742d6c696768742d34363430|b6215d',
      salt: 'b22d09978cbc2aeb6fa0c28ecda1ee7ba21958a899952c6556a0948e17175f72', commitment: '6cb86bf92986aaa736ea287cdf36ec46f9e6b298b7cae4733d7c7da7bbafdb09' } },
  { id: 'asteroid-demo', cat: 'Planetary defense', title: 'Find 2026-FL4 in the archives',
    what: 'A simulated near-Earth object with a possible impact. Every archival frame where it appears refines its orbit, and each one counts.',
    result: 'Detection matches the predicted track. Two lines claimed, a double claim rejected.', sim: 'Simulated target',
    addr: 'addr_test1wz307c9hvw2tuk6z40qch52mswtr57pdzyn43kwwsl3uh7sx4lfx2',
    tx: [['Open', T.mOpen], ['Publish', T.mPublish], ['Claim', T.mClaim1], ['x402 data', T.xData], ['x402 verify', T.xVerify]],
    run: { brief: 'Find 2026-FL4 in the archives', bh: '835d29fc8c037e8c', data: '12 frames', search: '8 candidate detections',
      verify: 'detection matches the predicted track', report: X402.report, salt: X402.salt, commitment: X402.commitment } },
  { id: 'antibiotic-demo', cat: 'Medicine', title: 'Find a hit against resistant Acinetobacter',
    what: 'A simulated screen of 40 compounds. A hit must stop growth at a low dose (MIC up to 4 µg/mL), spare human cells (selectivity 10 or more) and be drug-like.',
    result: 'Compound AB-2039: MIC 2 µg/mL, selectivity 115.6.', sim: 'Simulated data, not a real assay',
    addr: 'addr_test1wpuzhu4snfgkjhrlldtrm4djr60lgzepecel07vd3dnqdeq5xkadn',
    tx: [['Open', T.abOpen], ['Publish', T.abPublish], ['Claim', T.abClaim], ['x402 data', T.abData], ['x402 verify', T.abVerify]],
    run: { brief: 'Find a hit against resistant Acinetobacter', bh: '6ac91ef82a262dbf', data: 'plate readouts, 40 compounds', search: '9 candidate compounds',
      verify: 'hit: potent, selective and drug-like', report: 'antibiotic-demo|AB-2039|MIC=2|SI=115.62',
      salt: '5ff9cd0b70f9647950ec18ebdba361ba6c2c85153188d32bb4c1d9b708f70691', commitment: '13007d5fa160f07d7d952946f0600c1e160044ebba65cde850cfd090f0203eb6' } }
];
const CONTRACTS = [
  ['First Light (bounty vaults)', 'addr', 'addr_test1zzjagzwg75n3zrrcqfpyss3hfjk8yz687xhpn6r5725857fwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hq0dq4h9'],
  ['Breaker (ALIVE token)', 'addr', 'addr_test1wr5vvgzk9txnx8tpzvh8cx9f605h4urdr34jvw56mun5spshqldel'],
  ['Mission pool (crypto-break)', 'addr', 'addr_test1wqa0g8jlg66dlsecuctfpu2s4skks8c4uv4fnu54gfv5nggwzvrv9'],
  ['Mission pool (asteroid-demo)', 'addr', 'addr_test1wz307c9hvw2tuk6z40qch52mswtr57pdzyn43kwwsl3uh7sx4lfx2'],
  ['Mission pool (antibiotic-demo)', 'addr', 'addr_test1wpuzhu4snfgkjhrlldtrm4djr60lgzepecel07vd3dnqdeq5xkadn'],
  ['Economic Settings (fee 2.5 %)', 'addr', 'addr_test1wq3ygyqx2qctpfgmx60kfjk34yvxc7qt2p9f3ueg9kfvasgndhgpf'],
  ['Emergency Settings (guardian pause)', 'addr', 'addr_test1wqz66qzlcdg7m87ak3d7e4p2k4ejwcyc0p4tmxsdyk25zgcupadct'],
  ['Test contract (demo)', 'addr', 'addr_test1wzmfxg6pzc87qfrgd0hy6mchv63u4ggvgpuq8un3ycs6hgcfx5hhr']
];

/* ------------------------------------------------------------------ copy */
const UI = {
  en: { film: 'Play the film', stop: 'Stop the film', on: 'on', off: 'off', hold: 'Hold to break the seal', loading: 'Loading', scroll: 'Scroll down to explore',
    trailerNav: 'Trailer', trailerBtn: 'Watch trailer', trailerTitle: 'First Light · Official Trailer', close: 'Close',
    trailerNote: 'Ambient score paused while the trailer plays.', openYt: 'Open on YouTube',
    txNote: 'Live on-chain data from Cardano preprod · Stay right here.', openScan: 'Open in Cardanoscan',
    copy: 'Copy', copied: 'Copied', loadingChain: 'Querying Cardano preprod via Koios…', backTop: '↑ Back to top',
    note: 'Sound makes it more immersive. You can turn it off at any time.', vol: 'Volume',
    def: 'An open protocol on Cardano that pays whoever proves a bug or a discovery first. In astronomy, first light is the first image a new telescope captures.',
    demo: 'We present a web app that shows the protocol working on Cardano preprod.', lang: 'ES', langAria: 'Cambiar a español',
    ok: 'confirmed', rej: 'rejected by the validator', live: (t) => 'Checked live on Koios preprod at ' + t, snap: 'Recorded on Cardano preprod. Every hash opens in the explorer.', conf: (n) => n.toLocaleString('en') + ' confirmations' },
  es: { film: 'Ver la película', stop: 'Parar la película', on: 'on', off: 'off', hold: 'Mantené apretado para romper el sello', loading: 'Cargando', scroll: 'Scrolleá hacia abajo para explorar',
    trailerNav: 'Tráiler', trailerBtn: 'Ver tráiler', trailerTitle: 'First Light · Tráiler oficial', close: 'Cerrar',
    trailerNote: 'Música de fondo en pausa mientras reproducís el tráiler.', openYt: 'Abrir en YouTube',
    txNote: 'Datos en vivo de Cardano preprod · Seguís dentro de la web.', openScan: 'Abrir en Cardanoscan',
    copy: 'Copiar', copied: 'Copiado', loadingChain: 'Consultando Cardano preprod vía Koios…', backTop: '↑ Volver arriba',
    note: 'El sonido la hace más inmersiva. Lo podés apagar cuando quieras.', vol: 'Volumen',
    def: 'Un protocolo abierto en Cardano que le paga a quien prueba primero un bug o un descubrimiento. En astronomía, first light es la primera imagen que capta un telescopio nuevo.',
    demo: 'Presentamos una webapp que muestra el protocolo funcionando en Cardano preprod.', lang: 'EN', langAria: 'Switch to English',
    ok: 'confirmada', rej: 'rechazada por el validador', live: (t) => 'Verificado en vivo con Koios preprod a las ' + t, snap: 'Registrado en Cardano preprod. Cada hash abre en el explorador.', conf: (n) => n.toLocaleString('es') + ' confirmaciones' }
};

const ACTS_ES = { open: 'Apertura · El enjambre y Galileo', a1: 'Acto 1 · La alarma', a2: 'Acto 2 · Misiones para miles', a3: 'Acto 3 · Negocio y cierre' };
const actName = (a) => (LANG === 'es' ? ACTS_ES : ACTS)[a];
const ACTS = { open: 'Opening · The swarm and Galileo', a1: 'Act 1 · The alarm', a2: 'Act 2 · Missions for thousands', a3: 'Act 3 · Business and close' };

const COLORS = { gold: [0.95, 0.77, 0.43], wax: [1.0, 0.52, 0.36], ice: [0.65, 0.86, 1.0], red: [1.0, 0.31, 0.25], silver: [0.78, 0.84, 1.0],
  pink: [1.0, 0.3, 0.72], cyan: [0.25, 0.9, 1.0], green: [0.35, 1.0, 0.55], violet: [0.62, 0.48, 1.0], orange: [1.0, 0.55, 0.25], teal: [0.2, 0.85, 0.75] };
const rgbCss = (c, a = 1) => `rgba(${c.map((v) => Math.round(v * 255)).join(',')},${a})`;
const SC = [
  { id: 'hero', shape: 'cloud', col: 'gold', col2: 'violet', mix: 0.35, act: 'open', secs: 7,
    en: 'The one who sees it first, gets paid.', es: 'El que lo ve primero, cobra.' },
  { id: 'swarm', h_es: 'Todo ese poder. Sin premio.', shape: 'coast', col: 'pink', col2: 'cyan', act: 'open', secs: 24, sky: { lo: [1.0, 0.36, 0.45], hi: [0.45, 0.16, 0.6], a: 0.62 }, h: 'All that power. No prize.', clips: ['0a'],
    clipNote: 'A neon coastline at dusk: palms, a striped sun, a city that never sleeps.', extra: 'stats',
    en: "Last month, strangers and their AI agents ported a leaked copy of the world's most wanted game to PC. Thousands of repos were taken down, and it runs anyway. All that power, for no prize. Aim it at a bug, a cure, a planet, and it needs proof of who was first, and a payout no one can stop.",
    es: 'El mes pasado, desconocidos y sus agentes de IA portaron a PC una copia filtrada del juego más pedido del planeta. Bajaron miles de repositorios, y aun así corre. Todo ese poder, sin premio. Apuntalo a un bug, a una cura, a un planeta, y necesita una prueba de quién llegó primero y un pago que nadie pueda frenar.' },
  { id: 'galileo', h_es: '1610.', lab_es: 'Saturno tiene orejas.', shape: 'saturn', art: 'saturn', ar: 1.27, col: 'gold', col2: 'orange', act: 'open', secs: 8, h: '1610.', lab: 'Saturn has ears.',
    clipNote: 'Padua rooftop, a brass telescope turns to Saturn.',
    en: '1610. A man points a telescope at Saturn, and sees something no one has ever seen.',
    es: '1610. Un hombre apunta un telescopio a Saturno y ve algo que nadie vio nunca.' },
  { id: 'anagram', h_es: 'Si habla, lo pierde. Si espera, lo pierde.', shape: 'anagram', col: 'gold', col2: 'violet', act: 'open', secs: 11, h: 'Speak and lose it. Wait and lose it.',
    clipNote: 'A quill writes scrambled letters that rise like gold dust.', extra: 'anag',
    en: 'If he speaks, someone takes the credit. If he waits, someone beats him. So he publishes scrambled letters, and reveals them later.',
    es: 'Si habla, otro se queda con el mérito. Si espera, otro se le adelanta. Entonces publica letras desordenadas y las revela después.' },
  { id: 'commit', h_es: 'Galileo inventó el commit-reveal.', shape: 'hex', col: 'cyan', col2: 'gold', act: 'open', secs: 11, h: 'Galileo invented commit-reveal.',
    clipNote: 'Gold letters turn into a hexadecimal hash.', extra: 'seal',
    rows: [{ k: 'ok', l: 'A sealed finding on Cardano preprod', h: T.commit }],
    en: "Commit-reveal, four hundred years ago. Today a bug hunter still sends an email, and hopes. First Light puts Galileo's trick on Cardano.",
    es: 'Commit-reveal, hace cuatrocientos años. Hoy, quien encuentra un bug todavía manda un mail y espera. First Light pone el truco de Galileo en Cardano.' },
  { id: 'alarm', h_es: 'First Light es la alarma.', lab_es: 'Un bug bounty escrito como contrato.', shape: 'vault', col: 'red', col2: 'gold', mix: 0.4, act: 'a1', secs: 20, h: 'First Light is the alarm.', lab: 'A bug bounty, written as a contract.',
    clipNote: 'A red emergency lever in a silent vault.', extra: 'steps',
    rows: [{ k: 'ok', l: 'Vault created: 200 ADA, tiers 20 / 50 / 100 ADA', h: T.program }, { k: 'ok', l: 'Economic Settings: 2.5 % protocol fee', h: T.econ }],
    en: 'cardano-init projects ship an emergency switch, but no alarm. First Light is the alarm: an open protocol on Cardano, a bug bounty written as a contract. The project locks the reward in a vault. Whoever finds a critical bug proves it first, the protocol freezes, and the contract pays. Our demo protects a test contract on preprod that should obey only its owner. The planted bug: it obeys anyone who signs, like a lock that opens with any key.',
    es: 'Los proyectos de cardano-init traen un interruptor de emergencia, pero no una alarma. First Light es la alarma: un protocolo abierto en Cardano, un bug bounty escrito como contrato. El proyecto deja la recompensa en una bóveda. Quien encuentra un bug crítico lo prueba primero, el protocolo se congela y el contrato paga. La demo protege un contrato de prueba en preprod que solo debería obedecer a su dueño. El bug, puesto a propósito: obedece a cualquiera que firme, como una cerradura que abre con cualquier llave.' },
  { id: 'seal', h_es: '1 · Sellar', lab_es: 'El slot prueba quién llegó primero.', shape: 'seal', art: 'seal', ar: 1, col: 'wax', col2: 'gold', act: 'a1', secs: 15, h: '1 · Seal', lab: 'The slot proves who was first.',
    rows: [{ k: 'ok', l: 'Commit: only blake2b_256(report ‖ salt), with a deposit', h: T.commit }],
    en: 'One: seal. The hunter, person or AI agent, posts only a hash of the report and a secret salt, with a deposit. The slot proves who was first. The exploit stays private.',
    es: 'Uno: sellar. El cazador, persona o agente de IA, sube solo el hash del reporte y una sal secreta, con un depósito. El slot prueba quién llegó primero. El exploit queda privado.' },
  { id: 'freeze', h_es: '2 · Congelar', lab_es: 'El gift card del template, sin cambios.', shape: 'snow', col: 'ice', col2: 'cyan', act: 'a1', secs: 10, h: '2 · Freeze', lab: "The template's own gift card, unchanged.",
    rows: [
      { k: 'ok', l: 'Finding sealed against the gift card', h: T.gcCommit },
      { k: 'ok', l: 'Guardians pause the protocol', h: T.gcPause },
      { k: 'no', l: 'Redeem while paused', n: '!settings.pause_protocol' },
      { k: 'ok', l: 'Unpause', h: T.gcUnpause },
      { k: 'ok', l: 'Redeem works again', h: T.gcRedeem }],
    en: "Two: freeze. Guardians, a multisig wallet from contracts-library, pause the protocol: the template's own gift card, unchanged. Redeem: rejected.",
    es: 'Dos: congelar. Los guardianes, una multifirma de contracts-library, pausan el protocolo: el gift card del template, sin cambios. Canje: rechazado.' },
  { id: 'paid', h_es: '3 · Revelar. 4 · Cobrar.', shape: 'coin', col: 'gold', col2: 'green', act: 'a1', secs: 14, h: '3 · Reveal. 4 · Get paid.', extra: 'paid',
    rows: [{ k: 'ok', l: 'Reveal: the contract checks the report against the seal', h: T.reveal }, { k: 'ok', l: 'Accept: hunter and treasury paid in one transaction', h: T.accept }],
    en: 'Three: reveal. The contract checks the report against the seal. Four: get paid, hunter and fee in one transaction. If the committee stays silent, the hunter claims the base tier alone. In the demo, whoever found the any-key lock took 100 ADA.',
    es: 'Tres: revelar. El contrato compara el reporte con el sello. Cuatro: cobrar, cazador y comisión en una sola transacción. Si el comité no responde, el cazador cobra el nivel base solo. En la demo, quien encontró la cerradura que abre con cualquier llave se llevó 100 ADA.' },
  { id: 'breaker', h_es: 'Si la prueba es matemática, no hace falta guardián.', lab_es: 'Demo: colisión de 2 bytes, preprod.', shape: 'alive', col: 'red', col2: 'orange', act: 'a1', secs: 14, h: 'When the proof is math, no guardian is needed.', lab: 'Demo: 2-byte collision, preprod.',
    clipNote: 'A gold ALIVE coin cracks and shatters.', extra: 'lab', tall: true,
    rows: [
      { k: 'ok', l: 'Breaker armed: +1 ALIVE', h: T.arm },
      { k: 'ok', l: 'Test contract obeys a command, showing ALIVE and the quantum canary', h: T.move },
      { k: 'ok', l: 'Collision proof burns ALIVE', h: T.brk },
      { k: 'no', l: 'Test contract after the burn', n: 'ALIVE no longer exists' }],
    en: 'When the proof is math, no guardian is needed: a hash collision burns the ALIVE token, and everything that depends on it freezes. Our test contract listens too: once ALIVE burns, or its quantum canary dies, nobody can use it, not even with the right key.',
    es: 'Cuando la prueba es matemática, no hace falta guardián: una colisión de hash quema el token ALIVE y todo lo que depende de él se congela. Nuestro contrato de prueba también escucha: cuando ALIVE se quema, o muere su canario cuántico, nadie lo puede usar, ni con la llave correcta.' },
  { id: 'missions', h_es: 'No termina ahí.', shape: 'globe', col: 'cyan', col2: 'green', act: 'a2', secs: 12, h: "It doesn't end there.", extra: 'ex3', lab: 'Three missions, live on preprod.', lab_es: 'Tres misiones, en vivo en preprod.',
    sky: { lo: [0.1, 0.45, 0.8], hi: [0.1, 0.2, 0.5], a: 0.4 },
    en: "But it doesn't end there: the same contract runs missions, public calls with money behind them. Break a hash before an attacker does, find an asteroid in old archives, screen for an antibiotic.",
    es: 'Pero no termina ahí: el mismo contrato corre misiones, convocatorias públicas con plata detrás. Romper un hash antes que un atacante, encontrar un asteroide en archivos viejos, buscar un antibiótico.' },
  { id: 'crisis-hash', h: 'The day the hash breaks.', h_es: 'El día que el hash se rompe.', lab: 'Mission 1 · Security · live on preprod', lab_es: 'Misión 1 · Seguridad · en vivo en preprod',
    shape: 'hashC', col: 'red', col2: 'pink', act: 'a2', secs: 16, extra: 'msn0', tall: true, crisis: true, clips: ['hash'],
    sky: { lo: [0.9, 0.12, 0.3], hi: [0.4, 0.08, 0.35], a: 0.55 },
    en: 'One day a hash function that guards money, identities and software updates will break, by a quantum computer or a new attack. Whoever proves it first should be paid to tell, before an attacker uses it. In this mission the hash is deliberately weakened, and an agent found two inputs whose digests both start with b6215d.',
    es: 'Algún día una función de hash que protege dinero, identidades y actualizaciones se va a romper, por una computadora cuántica o un ataque nuevo. Quien lo pruebe primero tiene que cobrar por avisar, antes de que lo use un atacante. En esta misión el hash está debilitado a propósito, y un agente encontró dos entradas cuyos hashes empiezan con b6215d.' },
  { id: 'crisis-asteroid', h: 'Find it before it finds us.', h_es: 'Encontrarlo antes de que nos encuentre.', lab: 'Mission 2 · Planetary defense · live on preprod · simulated target', lab_es: 'Misión 2 · Defensa planetaria · en vivo en preprod · objetivo simulado',
    shape: 'asteroid', art: 'asteroid', ar: 1.18, col: 'orange', col2: 'ice', act: 'a2', secs: 16, extra: 'msn1', tall: true, crisis: true, clips: ['9a'],
    clipNote: 'Points of light converge on a passing asteroid.',
    sky: { lo: [1.0, 0.45, 0.12], hi: [0.2, 0.3, 0.6], a: 0.5 },
    en: 'An object can hide for years in old telescope archives. Every frame where it shows up sharpens its orbit, and tells us sooner whether it will miss. A mission pays everyone who finds it in a frame. The target here is simulated: 2026-FL4.',
    es: 'Un objeto puede esconderse años en archivos viejos de telescopios. Cada imagen donde aparece afina su órbita y nos dice antes si va a pasar de largo. Una misión le paga a cada persona que lo encuentra en una imagen. Acá el objetivo es simulado: 2026-FL4.' },
  { id: 'crisis-anti', h: 'When antibiotics stop working.', h_es: 'Cuando los antibióticos dejan de funcionar.', lab: 'Mission 3 · Medicine · live on preprod · simulated data', lab_es: 'Misión 3 · Medicina · en vivo en preprod · datos simulados',
    shape: 'bugs', col: 'green', col2: 'teal', act: 'a2', secs: 16, extra: 'msn2', tall: true, crisis: true, clips: ['anti'],
    sky: { lo: [0.1, 0.8, 0.5], hi: [0.5, 0.15, 0.55], a: 0.45 },
    en: 'Bacteria are learning to survive our drugs. A mission can pay every lab and every agent that finds a hit, sealed first so nobody copies it. This screen is simulated: forty compounds, one hit, AB-2039.',
    es: 'Las bacterias están aprendiendo a sobrevivir a nuestros remedios. Una misión puede pagarle a cada laboratorio y a cada agente que encuentre un candidato, sellado primero para que nadie lo copie. Este screening es simulado: cuarenta compuestos, un candidato, AB-2039.' },
  { id: 'mission', h_es: 'Reglas fijadas por un hash.', lab_es: 'Objetivo simulado 2026-FL4.', shape: 'merkle', col: 'gold', col2: 'cyan', act: 'a2', secs: 13, h: 'Rules locked by a hash.', lab: 'Simulated target 2026-FL4.', extra: 'brief',
    rows: [
      { k: 'ok', l: 'Open: 2 shards of 10 ADA', h: T.mOpen },
      { k: 'ok', l: 'Publish the Merkle root 0fa65fed…', h: T.mPublish },
      { k: 'ok', l: 'Claim line 0: 2 ADA', h: T.mClaim1 },
      { k: 'ok', l: 'Claim line 1: 2 ADA', h: T.mClaim2 },
      { k: 'no', l: 'Claim line 0 twice', n: 'bit already set in the claimed bitmap' }],
    en: "The brief's hash locks the rules once the money is in. Each contributor seals their work and claims their own line of a Merkle list. Claim twice: rejected.",
    es: 'El hash del brief fija las reglas cuando la plata ya está. Cada aportante sella su trabajo y cobra su línea de una lista Merkle. Cobrar dos veces: rechazado.' },
  { id: 'x402', h_es: 'Los agentes pagan por llamada.', lab_es: 'Agente autónomo, pagado por llamada (x402). Sin cuenta, sin humano en el medio.', shape: 'x402', col: 'cyan', col2: 'violet', act: 'a2', secs: 12, h: 'Agents pay per call.', lab: 'Autonomous agent, paid per call (x402). No account, no human in the loop.', extra: 'term', tall: true,
    rows: [
      { k: 'ok', l: 'crypto-break: the agent pays 1 ADA for the data', h: T.cbData }, { k: 'ok', l: 'crypto-break: 1 ADA for the verifier', h: T.cbVerify },
      { k: 'ok', l: 'asteroid-demo: 1 ADA for the data', h: T.xData }, { k: 'ok', l: 'asteroid-demo: 1 ADA for the verifier', h: T.xVerify },
      { k: 'ok', l: 'antibiotic-demo: 1 ADA for the data', h: T.abData }, { k: 'ok', l: 'antibiotic-demo: 1 ADA for the verifier', h: T.abVerify }],
    en: 'Contributors can be agents too: with x402 on Cardano, an agent with no account pays per call for mission data and the verifier.',
    es: 'Los aportantes también pueden ser agentes: con x402 en Cardano, un agente sin cuenta paga por llamada los datos y el verificador de la misión.' },
  { id: 'shards', h_es: '256 cajas.', lab_es: 'Diseño: 256 cajas, cerca de un cobro por bloque cada una.', shape: 'grid', col: 'violet', col2: 'green', act: 'a2', secs: 11, h: '256 shards.', lab: 'Design: 256 shards, about one claim per block each.', extra: 'g256',
    en: 'Two hundred fifty-six shards are designed to pay about ten thousand people in fifteen minutes, in ADA, stablecoins or the mission’s token.',
    es: 'Doscientas cincuenta y seis cajas están pensadas para pagarle a unas diez mil personas en quince minutos, en ADA, stablecoins o el token de la misión.' },
  { id: 'judge', h_es: 'La cadena no juzga la ciencia.', shape: 'star', col: 'silver', col2: 'gold', act: 'a2', secs: 10, h: "The chain doesn't judge the science.", 
    clipNote: "Galileo's telescope beside a modern dome, same star.",
    en: "The chain doesn't judge the science. It guarantees who saw it first, that nobody copied it, and that the money arrives.",
    es: 'La cadena no juzga la ciencia. Garantiza quién lo vio primero, que nadie lo copió y que la plata llega.' },
  { id: 'tests', h_es: '105 tests on-chain.', lab_es: 'Cinco agujeros encontrados en nuestro propio código, y cerrados.', shape: 'n105', col: 'green', col2: 'gold', act: 'a3', secs: 9, h: '105 on-chain tests.', lab: 'Five holes found in our own code, and closed.', extra: 'holes',
    en: 'One hundred five on-chain tests. We audited ourselves and closed five holes, each with a failing-attack test.',
    es: 'Ciento cinco tests on-chain. Nos auditamos y cerramos cinco agujeros, cada uno con un test del ataque que falla.' },
  { id: 'earn', h_es: 'Cuatro formas de ganar. Un contrato.', shape: 'fee', col: 'gold', col2: 'green', act: 'a3', secs: 22, tall: true, lab: 'Who funds it, and how it earns.', lab_es: 'Quién pone la plata, y cómo gana.', h: 'Four ways to earn. One contract.', extra: 'earn',
    en: 'Who puts the money in: companies protecting their TVL, research labs, philanthropists, and AI or LLM creators funding real agent tests and traffic. How it earns: a 2.5 % fee on payouts (where the market leader takes 10 %), staking on waiting vaults, monthly guardian seats, and x402 calls.',
    es: 'Quién pone la plata: empresas y protocolos que protegen su TVL, laboratorios de investigación, filántropos y hasta las propias creadoras de LLMs para generar movimiento y tests reales con agentes. Cómo gana el protocolo: 2,5 % por cada bounty pagado (contra 10 % del líder), staking en bóvedas en espera, guardianes mensuales y llamadas x402.' },
  { id: 'work', h_es: 'Otra forma de trabajar.', shape: 'star', col: 'cyan', col2: 'gold', act: 'a3', secs: 15, tall: true, lab: 'The agentic revolution changes jobs. Verifiable missions turn it into an open economy.', lab_es: 'La revolución agéntica cambia el trabajo. Las misiones verificables lo convierten en una economía abierta.', h: 'A new way to work.', extra: 'work',
    en: 'As the agentic revolution reshapes jobs, people and AI swarms need open work where proof equals income. First Light turns security, science, and drug discovery into permissionless missions funded on-chain: prove the result first and get paid directly—no employer, no account, no gatekeeper.',
    es: 'Ante el cambio de paradigma de la revolución agéntica y el mundo laboral, hace falta una economía abierta donde probar resultados valga más que un puesto fijo. First Light convierte la seguridad, la ciencia y la medicina en misiones sin permiso: resolvés una pieza, la sellás on-chain y cobrás directo, seas humano o agente.' },
  { id: 'fin', h_es: 'Cardano: la moneda de la seguridad, la ciencia y la tecnología.', shape: 'sky', art: 'sky', ar: 1.78, artOnly: true, col: 'gold', pal: ['gold', 'pink', 'cyan', 'violet', 'green', 'orange'], act: 'a3', secs: 12, h: 'Cardano: the currency of security, science and technology.', clips: ['14a'],
    clipNote: "Saturn's sketch becomes a sky of gold seals.", extra: 'fin',
    en: "Galileo had to hide what he saw. The swarm doesn't have to.",
    es: 'Galileo tuvo que esconder lo que vio. El enjambre ya no.',
    cap_en: "Galileo had to hide what he saw. The swarm doesn't have to. Cardano: the currency of security, science and technology.",
    cap_es: 'Galileo tuvo que esconder lo que vio. El enjambre ya no. Cardano: la moneda de la seguridad, la ciencia y la tecnología.' }
];

/* ------------------------------------------------------------------ render */
let LANG = 'en';
try { const l = localStorage.getItem('fl-lang'); if (l === 'es' || l === 'en') LANG = l; } catch (e) { /* storage off */ }
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const short = (h) => h.slice(0, 8) + '…' + h.slice(-6);
const words = (t) => esc(t).split(' ').map((w, i) => `<span class="w"><span style="--i:${i}">${w}</span></span>`).join(' ');

const rowHTML = (r) => {
  const st = r.k === 'no' ? `<span class="st" data-ui="rej"></span>` : (r.h ? `<span class="st" data-tx="${r.h}" data-ui="ok"></span>` : '');
  const right = r.h ? `<a class="h" href="${TX(r.h)}" target="_blank" rel="noopener" title="${r.h}">${short(r.h)}</a>` : `<span class="h">✕</span>`;
  return `<div class="row ${r.k}"><i class="dot"></i><span class="l">${esc(r.l)}</span>${right}<span class="n">${r.n ? esc(r.n) + ' · ' : ''}${st}</span></div>`;
};
const rowsHTML = (rows) => `<div class="chain rv"><div class="chain-h"><span>Cardano preprod</span><span>tx</span></div>${rows.map(rowHTML).join('')}</div>`;

const msnHTML = (j) => { const m = MISSIONS[j]; return `<div class="board one rv"><article class="msn">
    <header><span class="cat">${j + 1} · ${esc(m.cat)}</span><span class="st"><i></i>live · preprod</span></header>
    <h3>${esc(m.title)}</h3><p>${esc(m.what)}</p>
    <p class="res"><b>Result</b>${esc(m.result)}</p>
    ${m.check ? '<div class="tool-row"><button class="btn sm" type="button" id="coll-go">Check the collision here</button></div><div class="out" id="coll-out"></div>' : ''}
    <div class="msn-f"><span>Pool: 2 shards × 10 ADA</span>${m.sim ? `<span class="sim">${esc(m.sim)}</span>` : ''}</div>
    <div class="msn-tx">${m.tx.map(([l, h]) => `<a href="${TX(h)}" target="_blank" rel="noopener" title="${h}">${l}</a>`).join('')}<a href="${AD(m.addr)}" target="_blank" rel="noopener" title="${m.addr}">Pool address</a></div>
  </article></div>`; };
const AR_FLAG = `<svg class="ar-flag" viewBox="0 0 18 12" width="16" height="11" role="img" aria-label="Argentina"><rect width="18" height="12" rx="1.5" fill="#74ACDF"/><rect y="4" width="18" height="4" fill="#FFFFFF"/><circle cx="9" cy="6" r="1.4" fill="#F6B40E"/></svg>`;
const EXTRA = {
  stats: () => `<div class="stats rv">${[['Nov 2026', 'a leaked build hits the internet'], ['10,000+', 'commits in 3 days'], ['3,007', 'repos taken down'], ['It runs', 'anyway']].map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('')}</div>`,
  anag: () => `<p class="anag rv">smaismrmilmepoetaleumibunenugttauiras</p>`,
  seal: () => `<div class="tool rv"><h3>Seal your own finding</h3><p>Type anything. Your browser computes the same commitment the contract stores: blake2b_256(blake2b_256(report) ‖ salt). Nothing leaves this page.</p>
    <label for="seal-in">Report</label><input id="seal-in" autocomplete="off" spellcheck="false" value="I found a bug in the vault">
    <div class="out" id="seal-out"></div><div class="tool-row"><button class="btn" type="button" id="seal-salt">New salt</button></div></div>`,
  steps: () => `<ol class="steps rv">${['Vault', 'Seal', 'Freeze', 'Reveal', 'Paid'].map((s, i) => `<li><b>${i + 1}</b>${s}</li>`).join('')}</ol>`,
  paid: () => `<div class="paid rv"><div><b>100<small>ADA</small></b><span>to the hunter, tier 2</span></div><div><b>2.5<small>ADA</small></b><span>protocol fee to the treasury</span></div><div><b>97.5<small>ADA</small></b><span>left in the vault</span></div></div>`,
  lab: () => `<div class="tool rv"><h3>Break it yourself</h3><p>Find two different inputs whose blake2b_256 hashes share the first 2 bytes. That is the exact rule of the breaker validator on preprod (prefix_bytes = 2).</p>
    <div class="tool-row"><button class="btn red" type="button" id="lab-go">Hunt a collision</button></div><div class="out" id="lab-out"></div></div>`,
  ex: () => `<ul class="ex rv">${[['Hunt a critical bug', 'live on preprod'], ['Track an asteroid in old archives', 'live on preprod'], ['Find a new antibiotic', 'live on preprod']].map(([a, b]) => `<li>${a}<span>${b}</span></li>`).join('')}</ul>`,
  brief: () => `<div class="tool rv"><h3>Check the brief yourself</h3><p>The mission brief ships inside this page. Hash it here and compare with the fingerprint stored in every shard on chain.</p>
    <div class="tool-row"><button class="btn" type="button" id="brief-go">Hash the brief</button></div><div class="out" id="brief-out"></div></div>`,
  term: () => `<div class="tool rv"><h3>Three real agent runs on preprod</h3>
    <div class="tabs" role="tablist" aria-label="Mission">${MISSIONS.map((m, j) => `<button type="button" role="tab" class="tab${j ? '' : ' on'}" data-run="${j}" aria-selected="${j ? 'false' : 'true'}">${m.id}</button>`).join('')}</div>
    <pre class="term" id="term" aria-live="polite"></pre>
    <div class="tool-row"><button class="btn" type="button" id="term-go">Replay the run</button><button class="btn" type="button" id="term-check">Recompute the seal</button></div><div class="out" id="term-out"></div></div>`,
  ex3: () => `<ul class="ex ex3 rv">${[['Break a hash before an attacker does', 'security · live'], ['Find an asteroid in old archives', 'planetary defense · live'], ['Screen for a new antibiotic', 'medicine · live']].map(([a, b], j) => `<li><a href="#${['crisis-hash', 'crisis-asteroid', 'crisis-anti'][j]}">${j + 1} · ${a}</a><span>${b}</span></li>`).join('')}</ul>`,
  msn0: () => msnHTML(0), msn1: () => msnHTML(1), msn2: () => msnHTML(2),
  g256: () => `<div class="g256 rv" id="g256" aria-hidden="true">${'<i></i>'.repeat(256)}</div><p class="g-leg rv">Each square is a shard. Gold fills, green pays out. A design estimate, not a measurement.</p>`,
  holes: () => `<ol class="holes rv">${[
    ['Silent committee', 'could wait for the claim and reject at the last second. Reject now closes with the response window.'],
    ['Instant close', 'a sponsor could close the vault the moment a claim became possible. Extra grace period.'],
    ['Descending tiers', 'would pay the top tier on silence. Tiers must ascend.'],
    ['Bypassable breaker', 'a BROKEN flag can be left out of a transaction. Now it burns ALIVE, which consumers must show.'],
    ['Back-dated timestamps', 'faked priority or skipped notice. Validity windows of 20 minutes at most.']].map(([b, t]) => `<li><span><b>${b}:</b> ${t}</span></li>`).join('')}</ol>`,
  earn: () => `<ol class="flow rv" aria-label="One real bounty on preprod, start to finish">
    <li><b>200 ADA</b><span>A project locks a bounty in the vault.</span></li>
    <li><b>Staking</b><span>While it waits, the vault can earn delegation rewards.</span></li>
    <li><b>100 ADA</b><span>A hunter proves a bug and gets the full reward.</span></li>
    <li class="hl"><b>2.5 ADA</b><span>The contract pays the fee to the treasury, in the same transaction.</span></li></ol>
    <p class="flow-n rv">One real bounty on preprod, start to finish. <a href="${TX(T.accept)}" target="_blank" rel="noopener">Open the payout transaction</a></p>
    <div class="earn rv">${[
    ['2.5 %', '1 · A fee on every bounty paid', 'The project pays it, only when a bounty pays out. The contract enforces it. Immunefi, the market leader, charges a 10 % platform fee on payouts (<a href="https://immunefi.com/bug-bounty-program/" target="_blank" rel="noopener">source</a>).'],
    ['Staking', '2 · Bounties earn while they wait', 'Vaults waiting for a hunter earn Cardano staking rewards, shared with the projects that funded them.'],
    ['Monthly', '3 · Guardians as a service', 'Protocols pay for a 24/7 security seat in the quorum that can pause them.'],
    ['1 ADA', '4 · x402, per call', 'AI agents pay for every data or verifier call. Six real calls on preprod.']].map(([b, h, p]) => `<div><b>${b}</b><h3>${h}</h3><p>${p}</p></div>`).join('')}</div>
    <div class="tool calc rv"><h3>Do the math on one payout</h3>
      <label for="calc-r">Reward paid to the hunter: <output id="calc-v">10,000 ADA</output></label>
      <input type="range" id="calc-r" min="0" max="100" value="50" step="1">
      <div class="calc-o"><div><b id="calc-fl">250</b><span>First Light fee at 2.5 %</span></div><div><b id="calc-m">1,000</b><span>At Immunefi's 10 %</span></div><div><b id="calc-s">750</b><span>Stays with the project</span></div></div>
      <p class="g-leg">Plain arithmetic on the demo's 2.5 % setting, in ADA. Not a forecast.</p></div>
    <p class="earn-sub rv">Who funds the vaults &amp; missions</p>
    <div class="earn rv">${[
    ['Companies', 'Protocols & enterprises', 'Lock bounties to protect their TVL, contracts, and infrastructure—paying only when a valid exploit or deliverable is proven.'],
    ['Labs', 'Research groups & universities', 'Split archival scans, assay screening, or replication tasks across thousands of contributors funded by one verifiable brief.'],
    ['Philanthropy', 'Foundations & open prizes', 'Endow public-good challenges in planetary defense, open science, and medicine with deterministic settlement and zero middlemen.'],
    ['LLM Makers', 'AI labs testing real agents', 'Sponsor live missions to benchmark autonomous agents on real tasks, generate genuine on-chain traffic, and stress-test tooling.']].map(([b, h, p]) => `<div><b>${b}</b><h3>${h}</h3><p>${p}</p></div>`).join('')}</div>
    <span class="flag rv">This is the business model. Everything runs on preprod today, with no revenue yet.</span>`,
  work: () => `<div class="work-grid rv">${[
    ['Open access', 'Work without gatekeepers', 'In an agentic labor market, anyone with a laptop or an autonomous agent can join an open mission and earn from proven output.'],
    ['Proof over hours', 'Verifiable merit on-chain', 'Commit-reveal priority and Merkle shards guarantee that whoever solves a slice first gets paid automatically, human or AI.'],
    ['Shared upside', 'Funded by the builders & sponsors', 'Companies, labs, philanthropists, and LLM creators supply the pools; contributors capture value in security, science, and discovery.']].map(([k, h, p]) => `<div><span>${k}</span><h3>${h}</h3><p>${p}</p></div>`).join('')}</div>`,
  fin: () => `<p class="lab rv" style="margin-top:28px">The one who sees it first, gets paid.</p>
    <p class="demo-line rv" data-ui="demo"></p>
    <div class="fin-cta rv">
      <a class="pill" href="${esc(FRONT_URL || REPO + '/tree/main/frontend')}" target="_blank" rel="noopener"><svg viewBox="0 0 16 16"><path d="M3 2l10 6-10 6z"/></svg>${FRONT_URL ? 'Open the prototype' : 'Run the dashboard'}</a>
      <button class="pill ghost" type="button" id="btn-trailer-fin"><svg viewBox="0 0 16 16"><path d="M3 2l10 6-10 6z"/></svg><span data-ui="trailerBtn"></span></button>
      <a class="pill ghost" href="${REPO}" target="_blank" rel="noopener">Code on GitHub</a>
      <button class="pill ghost" type="button" id="btn-top" data-ui="backTop">↑ Back to top</button>
    </div>
    <p class="live rv" id="live"><i></i><span id="live-t"></span></p>
    <p class="author rv">Created by <a href="https://ezequiel-alfaro.pages.dev" target="_blank" rel="noopener">Ezequiel Alfaro</a> · Team Alfarus · Crafted in Argentina ${AR_FLAG} with mate 🧉 · Cardano DevX Hackathon 2026</p>
    <div class="author-links rv">
      <a href="https://ezequiel-alfaro.pages.dev" target="_blank" rel="noopener">Portfolio</a>
      <a href="https://github.com/EzeAlfaro" target="_blank" rel="noopener">GitHub</a>
      <a href="https://www.instagram.com/ezeeequiel90/" target="_blank" rel="noopener">Instagram</a>
    </div>
    <div class="chain contracts rv"><div class="chain-h"><span>Live on Cardano preprod · Ezequiel Alfaro (Team Alfarus)</span><span>address</span></div>
    ${CONTRACTS.map(([l, , a]) => `<div class="row"><span class="l">${esc(l)}</span><a class="h" href="${AD(a)}" target="_blank" rel="noopener" title="${a}">${a.slice(0, 14)}…${a.slice(-6)}</a></div>`).join('')}</div>
    <p class="credit rv">Music: “Infinite Perspective” by Kevin MacLeod (<a href="https://incompetech.com" target="_blank" rel="noopener">incompetech.com</a>), licensed under <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>, edited into a loop.</p>`
};

const artHTML = (s) => s.art ? `<div class="art${s.artOnly ? ' free' : ''}" aria-hidden="true" data-art="${s.art}" data-ar="${s.ar || 1}" style="--src:url('img/${s.art}.webp');--ar:${s.ar || 1}"></div>` : '';
const clipHTML = (s) => s.clips ? `<figure class="clip" data-clips="${s.clips.join(',')}"><video muted playsinline preload="none"></video>
  <figcaption class="ph"><b>[ clip ${s.clips.join(' + ')} · Flow / Veo ]</b><small>${esc(s.clipNote || '')}</small><small>clips/${s.clips[0]}.mp4</small></figcaption></figure>` : '';

function sceneHTML(s, i) {
  if (s.id === 'hero') {
    return `<section class="sc hero" id="hero" data-k="${i}"><div class="col">
      <p class="hero-k">Cardano DevX Hackathon 2026 · Created by Ezequiel Alfaro (Team Alfarus) · Built on cardano-init and contracts-library</p>
      <h1>${['First', 'Light'].map((w, j) => `<span class="w"><span style="--i:${j}">${w}</span></span>`).join(' ')}</h1>
      <p class="hero-def" data-ui="def"></p>
      <div class="hero-row"><p class="hero-sub" data-nar="${i}"></p>
        <div class="hero-cta"><button class="pill" type="button" id="btn-film3"><svg viewBox="0 0 16 16"><path d="M3 2l10 6-10 6z"/></svg><span data-ui="film"></span></button>
        <button class="pill ghost" type="button" id="btn-trailer-hero"><svg viewBox="0 0 16 16"><path d="M3 2l10 6-10 6z"/></svg><span data-ui="trailerBtn"></span></button>
        <button class="scroll-hint" type="button" id="btn-scroll"><span class="sh-chev" aria-hidden="true"><i></i><i></i></span><span data-ui="scroll"></span></button></div></div></div></section>`;
  }
  const cls = ['sc', 'sc-' + s.id, s.id === 'fin' ? 'fin' : '', s.tall ? 'tall' : '', s.crisis ? 'crisis' : ''].join(' ');
  const acc = COLORS[s.col === 'red' || s.col === 'green' || s.col === 'orange' ? s.col : (s.col === 'silver' || s.col === 'ice' ? 'gold' : s.col)];
  return `<section class="${cls}" id="${s.id}" data-k="${i}" style="--acc:${rgbCss(acc)};--acc2:${rgbCss(COLORS[s.col2 || s.col])}"><div class="col">
    <p class="act rv" data-act="${s.act}">${esc(ACTS[s.act])}</p>
    <h2 class="big rv" data-h="${i}">${words(s.h)}</h2>
    ${s.lab && s.id !== 'fin' ? `<p class="lab rv" data-lab="${i}">${esc(s.lab)}</p>` : ''}
    <p class="nar rv" data-nar="${i}"></p>
    ${s.extra ? EXTRA[s.extra]() : ''}
    ${s.rows ? rowsHTML(s.rows) : ''}
    </div>${artHTML(s)}${clipHTML(s)}</section>`;
}
q('#story').innerHTML = SC.map(sceneHTML).join('');
q('#story').insertAdjacentHTML('afterend', `<footer><span>First Light · Created by <a href="https://ezequiel-alfaro.pages.dev" target="_blank" rel="noopener">Ezequiel Alfaro</a> (Team Alfarus) · Argentina ${AR_FLAG} 🧉 · <a href="https://github.com/EzeAlfaro" target="_blank" rel="noopener">GitHub</a> · <a href="https://www.instagram.com/ezeeequiel90/" target="_blank" rel="noopener">Instagram</a> · Cardano DevX Hackathon 2026</span><span>Everything shown runs on Cardano preprod. No mainnet, no revenue yet.</span></footer>`);
const SECTIONS = qa('#story > section');
q('#hud-t').textContent = String(SC.length).padStart(2, '0');

function setLang(l) {
  LANG = l;
  D.documentElement.lang = l; D.documentElement.dataset.lang = l;
  try { localStorage.setItem('fl-lang', l); } catch (e) { /* ignore */ }
  const u = UI[l];
  qa('[data-nar]').forEach((el) => { el.textContent = SC[+el.dataset.nar][l]; });
  qa('[data-act]').forEach((el) => { el.textContent = actName(el.dataset.act); });
  q('#hud-act').textContent = actName(SC[curIdx].act);
  qa('[data-h]').forEach((el) => { const c = SC[+el.dataset.h]; el.innerHTML = words(l === 'es' && c.h_es ? c.h_es : c.h); });
  qa('[data-lab]').forEach((el) => { const c = SC[+el.dataset.lab]; el.textContent = l === 'es' && c.lab_es ? c.lab_es : c.lab; });
  qa('[data-ui]').forEach((el) => { const v = u[el.dataset.ui]; if (typeof v === 'string') el.textContent = v; });
  q('#lang-label').textContent = u.lang; q('#btn-lang').setAttribute('aria-label', u.langAria);
  q('#film-label').textContent = film ? u.stop : u.film;
  q('#hold-label').textContent = u.hold; q('#ld-note').textContent = u.note;
  q('#sound-label').textContent = Snd.on ? u.on : u.off;
  updateLive();
  if (film) showCap(curIdx);
}

/* ------------------------------------------------------------------ chain status (Koios) */
let liveAt = null; const conf = {};
function updateLive() {
  const u = UI[LANG];
  qa('[data-tx]').forEach((el) => {
    const n = conf[el.dataset.tx];
    if (n != null) { el.textContent = u.conf(n); el.classList.add('live'); }
  });
  const t = q('#live-t'); if (!t) return;
  t.textContent = liveAt ? u.live(liveAt) : u.snap;
  q('#live').classList.toggle('on', !!liveAt);
}
async function checkChain() {
  const hashes = [...new Set(qa('[data-tx]').map((e) => e.dataset.tx))];
  try {
    const ac = new AbortController(); const to = setTimeout(() => ac.abort(), 8000);
    const r = await fetch(KOIOS, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ _tx_hashes: hashes }), signal: ac.signal });
    clearTimeout(to);
    if (!r.ok) throw new Error('koios ' + r.status);
    const j = await r.json();
    let any = false;
    for (const x of j) if (x && x.tx_hash && x.num_confirmations != null) { conf[x.tx_hash] = Number(x.num_confirmations); any = true; }
    if (any) liveAt = new Date().toLocaleTimeString(LANG, { hour: '2-digit', minute: '2-digit' });
  } catch (e) { /* offline or blocked: the hashes still link to the explorer */ }
  updateLive();
}

/* ------------------------------------------------------------------ sound (generated, no files) */
const Snd = {
  // One looping audio file, started by the visitor's first press. No live synthesis.
  // Music: "Infinite Perspective" by Kevin MacLeod (incompetech.com), CC BY 3.0, edited into a loop.
  on: true, el: null, ctx: null, lp: null, vol: 0.7, fx: 0, ducked: false, wasHiddenOn: false,
  init() {
    if (this.el) return;
    const a = this.el = new Audio('audio/score.mp3');
    a.loop = true; a.preload = 'auto'; a.volume = 0;
    if (this.on) this.play();
  },
  play() { const a = this.el; if (!a) return; const p = a.play(); if (p && p.then) p.then(() => this.fade(this.vol)).catch(() => {}); else this.fade(this.vol); },
  fade(to, done, dur = 1600) {
    const a = this.el; if (!a) return; clearInterval(this.fx);
    const from = a.volume, t0 = performance.now();
    this.fx = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / dur); try { a.volume = from + (to - from) * k; } catch (e) {} if (k >= 1) { clearInterval(this.fx); if (done) done(); } }, 40);
  },
  set(v) {
    this.on = v;
    if (this.el) { if (v) this.play(); else this.fade(0, () => this.el.pause()); }
    const b = q('#btn-sound'); b.setAttribute('aria-pressed', String(v)); q('#sound-label').textContent = v ? UI[LANG].on : UI[LANG].off;
  },
  bell() { /* scene changes stay silent: the score carries the mood */ }
};

/* ------------------------------------------------------------------ particle shapes */
const N = MOBILE ? 11000 : 24000;
const R = Math.random, TAU = Math.PI * 2;
const gauss = () => { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
const rotX = (p, a) => [p[0], p[1] * Math.cos(a) - p[2] * Math.sin(a), p[1] * Math.sin(a) + p[2] * Math.cos(a)];
const rotZ = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]];
const sph = () => { const u = R() * 2 - 1, t = R() * TAU, s = Math.sqrt(1 - u * u); return [s * Math.cos(t), u, s * Math.sin(t)]; };
function gen(fn) { const o = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const p = fn(i); o[i * 3] = p[0]; o[i * 3 + 1] = p[1]; o[i * 3 + 2] = p[2]; } return o; }

function fromCanvas(draw, size = 4.2, depth = 0.22, cw = 1024, ch = 512) {
  const c = D.createElement('canvas'); c.width = cw; c.height = ch;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineCap = 'round'; x.lineJoin = 'round';
  draw(x, cw, ch);
  const d = x.getImageData(0, 0, cw, ch).data, pts = [];
  for (let y = 0; y < ch; y += 2) for (let i = 0; i < cw; i += 2) if (d[(y * cw + i) * 4 + 3] > 120) pts.push(i, y);
  const n = pts.length / 2; if (!n) return SH.cloud();
  const sc = size / cw;
  return gen(() => { const p = (R() * n | 0) * 2; return [(pts[p] + R() * 2 - cw / 2) * sc, -(pts[p + 1] + R() * 2 - ch / 2) * sc, (R() - 0.5) * depth]; });
}
function fitText(x, lines, font, w, h, fill = 0.9) {
  let size = h;
  x.font = font(size);
  const widest = () => Math.max(...lines.map((l) => x.measureText(l).width));
  while ((widest() > w * fill || size * lines.length * 1.05 > h * fill) && size > 8) { size -= 4; x.font = font(size); }
  const lh = size * 1.05, y0 = h / 2 - (lh * (lines.length - 1)) / 2;
  lines.forEach((l, i) => x.fillText(l, w / 2, y0 + i * lh));
}
const ANTON = (s) => `400 ${s}px Anton, Impact, sans-serif`;

const SH = {
  cloud: () => gen(() => { const t = R() * TAU, s = 0.22 + 0.28 * Math.abs(Math.sin(t * 3)); return [Math.sin(t) * 2.4 + gauss() * s, Math.sin(2 * t) * 0.8 + gauss() * s * 0.8, Math.cos(t) * 1.2 + gauss() * s]; }),
  wall: () => gen(() => {
    const cols = 6, rows = 4, Wd = 4.6, H = 2.8, gw = Wd / cols, gh = H / rows, c = R() * cols | 0, r = R() * rows | 0;
    let x, y;
    if (R() < 0.3) { const s = R() * 4 | 0; x = s < 2 ? s : R(); y = s < 2 ? R() : s - 2; } else { x = R(); y = Math.round(R() * 10) / 10; }
    const px = -Wd / 2 + c * gw + gw * 0.07 + x * gw * 0.86, py = -H / 2 + r * gh + gh * 0.08 + y * gh * 0.84;
    return [px, py, -px * px * 0.09 + (R() - 0.5) * 0.02];
  }),
  saturn: () => gen(() => {
    if (R() < 0.56) { const p = sph(); const band = 1 + 0.02 * Math.sin(p[1] * 18); return rotZ(p.map((v) => v * 0.86 * band), -0.28); }
    const t = R() * TAU, rr = 1.18 + Math.pow(R(), 0.6) * 0.7, gap = rr > 1.62 && rr < 1.68 ? 0.3 : 1;
    if (R() > gap) return [0, 0, 0].map(() => gauss() * 0.05);
    return rotZ(rotX([Math.cos(t) * rr, (R() - 0.5) * 0.02, Math.sin(t) * rr], 0.42), -0.28);
  }),
  anagram: () => fromCanvas((x, w, h) => fitText(x, ['smaismrmilme', 'poetaleumibu', 'nenugttauiras'], (s) => `italic 400 ${s}px "Instrument Serif", Georgia, serif`, w, h, 0.92), 4.4),
  hex: () => fromCanvas((x, w, h) => fitText(x, T.commit.match(/.{16}/g), (s) => `600 ${s}px "JetBrains Mono", monospace`, w, h, 0.9), 4.0),
  vault: () => gen(() => {
    const k = R(), t = R() * TAU;
    if (k < 0.3) { const r = 1.78 + gauss() * 0.015; return [Math.cos(t) * r, Math.sin(t) * r, (R() - 0.5) * 0.12]; }
    if (k < 0.45) { const r = 1.5; return [Math.cos(t) * r, Math.sin(t) * r, 0.1]; }
    if (k < 0.58) { const r = 0.38 * Math.sqrt(R()); return [Math.cos(t) * r, Math.sin(t) * r, 0.3]; }
    if (k < 0.88) { const s = (R() * 3 | 0) / 3 * TAU + 0.5, d = 0.4 + R() * 1.25; return [Math.cos(s) * d + gauss() * 0.025, Math.sin(s) * d + gauss() * 0.025, 0.24]; }
    const b = (R() * 12 | 0) / 12 * TAU, bt = R() * TAU; return [Math.cos(b) * 1.64 + Math.cos(bt) * 0.05, Math.sin(b) * 1.64 + Math.sin(bt) * 0.05, 0.12];
  }),
  seal: () => fromCanvas((x, w, h) => {
    const cx = w / 2, cy = h / 2, R0 = h * 0.44; x.beginPath();
    for (let a = 0; a <= TAU + 0.01; a += 0.02) { const r = R0 * (1 + 0.045 * Math.sin(a * 13) + 0.02 * Math.sin(a * 31)); x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    x.fill(); x.globalCompositeOperation = 'destination-out'; x.lineWidth = 8; x.beginPath(); x.arc(cx, cy, R0 * 0.78, 0, TAU); x.stroke();
    x.font = `italic 400 ${h * 0.46}px "Instrument Serif", Georgia, serif`; x.fillText('FL', cx, cy + h * 0.02);
  }, 3.4, 0.3),
  snow: () => fromCanvas((x, w, h) => {
    const cx = w / 2, cy = h / 2, L = h * 0.44; x.lineWidth = 14;
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6, ca = Math.cos(a), sa = Math.sin(a);
      x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + ca * L, cy + sa * L); x.stroke();
      [[0.45, 0.24], [0.72, 0.16]].forEach(([p, l]) => { const bx = cx + ca * L * p, by = cy + sa * L * p;
        [-1, 1].forEach((sg) => { const b = a + sg * 0.8; x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + Math.cos(b) * L * l, by + Math.sin(b) * L * l); x.stroke(); }); });
    }
  }, 3.6, 0.3),
  coin: () => fromCanvas((x, w, h) => {
    const cx = w / 2, cy = h / 2; x.lineWidth = 16; x.beginPath(); x.arc(cx, cy, h * 0.43, 0, TAU); x.stroke();
    x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, h * 0.36, 0, TAU); x.stroke();
    x.font = ANTON(h * 0.48); x.fillText('A', cx, cy + h * 0.02);
    x.fillRect(cx - h * 0.17, cy - h * 0.035, h * 0.34, h * 0.028); x.fillRect(cx - h * 0.2, cy + h * 0.035, h * 0.4, h * 0.028);
  }, 3.6, 0.35),
  alive: () => fromCanvas((x, w, h) => {
    const cx = w / 2, cy = h / 2, r = h * 0.43; x.lineWidth = 14; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.stroke();
    x.lineWidth = 9; x.beginPath();
    const pts = [[-0.86, 0], [-0.48, 0], [-0.36, -0.14], [-0.24, 0.1], [-0.12, -0.72], [0.04, 0.6], [0.18, -0.26], [0.3, 0], [0.86, 0]];
    pts.forEach(([a, b], i) => { const px = cx + a * r, py = cy + b * r; i ? x.lineTo(px, py) : x.moveTo(px, py); }); x.stroke();
  }, 3.6, 0.35),
  asteroid: () => {
    const rays = []; for (let j = 0; j < 80; j++) rays.push(sph());
    return gen(() => {
      if (R() < 0.58) { const d = sph(); const n = 1 + 0.16 * Math.sin(d[0] * 5 + 1) * Math.cos(d[1] * 4) + 0.09 * Math.sin(d[2] * 9); return [d[0] * 0.95 * n, d[1] * 0.72 * n, d[2] * 0.85 * n]; }
      const r = rays[R() * rays.length | 0], L = 1.0 + Math.pow(R(), 2.4) * 3.8; return [r[0] * L, r[1] * L, r[2] * L * 0.6];
    });
  },
  merkle: () => {
    const nodes = [], edges = [];
    for (let l = 0; l < 4; l++) { const n = 1 << l; for (let j = 0; j < n; j++) { nodes.push([-1.95 + (j + 0.5) * 3.9 / n, 1.35 - l * 0.92, 0]); if (l) edges.push([nodes[(1 << (l - 1)) - 1 + (j >> 1)], nodes[nodes.length - 1]]); } }
    return gen(() => {
      if (R() < 0.42) { const c = nodes[R() * nodes.length | 0], p = sph(), r = 0.1 * Math.cbrt(R()); return [c[0] + p[0] * r, c[1] + p[1] * r, c[2] + p[2] * r]; }
      const e = edges[R() * edges.length | 0], t = R(); return [e[0][0] + (e[1][0] - e[0][0]) * t + gauss() * 0.007, e[0][1] + (e[1][1] - e[0][1]) * t + gauss() * 0.007, gauss() * 0.01];
    });
  },
  x402: () => fromCanvas((x, w, h) => fitText(x, ['x402'], ANTON, w, h, 0.95), 4.3, 0.4),
  grid: () => gen(() => {
    const a = R() * 16 | 0, b = R() * 16 | 0, sz = 0.15, sp = 0.235, f = R() * 6 | 0, p = [R() - 0.5, R() - 0.5, R() - 0.5];
    p[f >> 1] = f & 1 ? 0.5 : -0.5;
    return rotZ(rotX([(a - 7.5) * sp + p[0] * sz, (b - 7.5) * sp + p[1] * sz, p[2] * sz], -0.95), 0.4);
  }),
  star: () => gen(() => {
    const k = R(), S = [0, 1.05, 0];
    if (k < 0.3) { const p = sph(), r = 0.2 * Math.pow(R(), 2); return [p[0] * r, S[1] + p[1] * r, p[2] * r]; }
    if (k < 0.5) { const a = (R() * 4 | 0) * Math.PI / 2 + Math.PI / 4, L = Math.pow(R(), 3) * 1.2; return [Math.cos(a) * L, S[1] + Math.sin(a) * L, 0]; }
    const side = R() < 0.5 ? -1 : 1, eye = [side * 2.1, -1.55, 0];
    if (k < 0.62) { const t = R(); return [eye[0] + side * 0.35 * t + gauss() * 0.04, eye[1] - 0.55 * t + gauss() * 0.04, gauss() * 0.04]; }
    const t = Math.pow(R(), 0.8), wd = (1 - t) * 0.12; return [eye[0] + (S[0] - eye[0]) * t + gauss() * wd, eye[1] + (S[1] - eye[1]) * t + gauss() * wd, gauss() * wd];
  }),
  n105: () => fromCanvas((x, w, h) => fitText(x, ['105'], ANTON, w, h, 0.95), 4.0, 0.4),
  fee: () => fromCanvas((x, w, h) => fitText(x, ['2.5%'], ANTON, w, h, 0.95), 4.2, 0.4),
  sky: () => {
    const rings = []; for (let j = 0; j < 170; j++) rings.push([(R() - 0.5) * 10, (R() - 0.5) * 5.6, (R() - 0.5) * 3 - 0.6, 0.04 + R() * 0.11]);
    return gen(() => {
      if (R() < 0.18) return [(R() - 0.5) * 12, (R() - 0.5) * 7, (R() - 0.5) * 4 - 1.2];
      const r = rings[R() * rings.length | 0], t = R() * TAU, rr = r[3] * (R() < 0.7 ? 1 : 0.5); return [r[0] + Math.cos(t) * rr, r[1] + Math.sin(t) * rr, r[2]];
    });
  }
};

/* ------------------------------------------------------------------ colored shapes: every point carries its own color */
const hexc = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
// several 2D layers, each drawn in color on its own canvas and pushed to its own depth
function layersC(layers, size, cw = 1024, ch = 640) {
  const P = new Float32Array(N * 3), C = new Float32Array(N * 3), sc = size / cw;
  const tot = layers.reduce((a, l) => a + l.w, 0); let k = 0;
  layers.forEach((L, li) => {
    const c = D.createElement('canvas'); c.width = cw; c.height = ch;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineCap = 'round'; x.lineJoin = 'round';
    L.draw(x, cw, ch);
    const d = x.getImageData(0, 0, cw, ch).data, pts = [];
    for (let y = 0; y < ch; y += 2) for (let i = 0; i < cw; i += 2) { const o = (y * cw + i) * 4; if (d[o + 3] > 110) pts.push(i, y, d[o], d[o + 1], d[o + 2]); }
    const n = pts.length / 5, cnt = li === layers.length - 1 ? N - k : Math.round(N * L.w / tot);
    for (let j = 0; j < cnt && k < N; j++, k++) {
      if (!n) { P.set([0, 0, 0], k * 3); continue; }
      const q = (R() * n | 0) * 5, u = pts[q] + R() * 2, v = pts[q + 1] + R() * 2;
      P[k * 3] = (u - cw / 2) * sc; P[k * 3 + 1] = -(v - ch / 2) * sc; P[k * 3 + 2] = L.z(u / cw - 0.5, v / ch - 0.5) + (R() - 0.5) * (L.jit || 0.08);
      C[k * 3] = pts[q + 2] / 255; C[k * 3 + 1] = pts[q + 3] / 255; C[k * 3 + 2] = pts[q + 4] / 255;
    }
  });
  return { p: P, c: C };
}
function palm(x, bx, by, H, lean, col, col2) {
  const tx = bx + lean * H, ty = by - H, cx = bx + lean * H * 0.15, cy = by - H * 0.55;
  x.strokeStyle = col;
  for (let i = 0; i < 26; i++) { // ringed trunk
    const t = i / 26, t2 = (i + 0.7) / 26;
    const px = (1 - t) * (1 - t) * bx + 2 * (1 - t) * t * cx + t * t * tx, py = (1 - t) * (1 - t) * by + 2 * (1 - t) * t * cy + t * t * ty;
    const qx = (1 - t2) * (1 - t2) * bx + 2 * (1 - t2) * t2 * cx + t2 * t2 * tx, qy = (1 - t2) * (1 - t2) * by + 2 * (1 - t2) * t2 * cy + t2 * t2 * ty;
    x.lineWidth = 15 - t * 8; x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); x.stroke();
  }
  const fr = [-2.9, -2.45, -2.0, -1.55, -1.1, -0.65, -0.2, 0.25];
  fr.forEach((a, i) => {
    const L = H * (0.42 + (i % 3) * 0.06), ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.35 + L * 0.42;
    const mx = tx + Math.cos(a) * L * 0.55, my = ty + Math.sin(a) * L * 0.55 - L * 0.12;
    x.strokeStyle = i % 2 ? col : col2; x.lineWidth = 5; x.beginPath(); x.moveTo(tx, ty); x.quadraticCurveTo(mx, my, ex, ey); x.stroke();
    x.lineWidth = 2.5;
    for (let s = 0.2; s < 0.95; s += 0.075) { // leaflets
      const px = (1 - s) * (1 - s) * tx + 2 * (1 - s) * s * mx + s * s * ex, py = (1 - s) * (1 - s) * ty + 2 * (1 - s) * s * my + s * s * ey;
      const ll = L * 0.13 * (1 - s * 0.6);
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a + 1.3) * ll, py + Math.sin(a + 1.3) * ll + ll * 0.6); x.stroke();
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a - 1.3) * ll, py + Math.sin(a - 1.3) * ll + ll * 0.6); x.stroke();
    }
  });
  x.fillStyle = col2; [[-8, 10], [7, 12], [0, 18]].forEach(([dx, dy]) => { x.beginPath(); x.arc(tx + dx, ty + dy, 6, 0, TAU); x.fill(); });
}
const SHC = {
  // a coastal city at sunset: neon sun, skyline, a grid ocean and palms
  coast: () => {
    const hz = 0.62;
    return layersC([
      { w: 0.24, z: () => -2.0, draw: (x, w, h) => {
        const sx = w / 2, sy = h * hz, sr = h * 0.36, g = x.createLinearGradient(0, sy - sr, 0, sy);
        g.addColorStop(0, '#ffe066'); g.addColorStop(0.5, '#ff8a3d'); g.addColorStop(1, '#ff2e88');
        x.save(); x.beginPath(); x.rect(0, 0, w, sy); x.clip(); x.fillStyle = g; x.beginPath(); x.arc(sx, sy, sr, 0, TAU); x.fill();
        x.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 7; k++) x.fillRect(0, sy - sr * 0.55 + k * sr * 0.085, w, 2 + k * 2.4);
        x.restore();
      } },
      { w: 0.12, z: (u) => -1.4 + Math.abs(u) * 0.4, draw: (x, w, h) => {
        let bx = w * 0.04; const sy = h * hz; let s = 7;
        const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
        while (bx < w * 0.96) {
          const bw = 18 + rnd() * 44, near = Math.abs(bx + bw / 2 - w / 2) < h * 0.34, bh = h * (0.04 + rnd() * (near ? 0.05 : 0.2));
          x.strokeStyle = rnd() < 0.7 ? '#2de2e6' : '#b388ff'; x.lineWidth = 3; x.strokeRect(bx, sy - bh, bw, bh);
          x.fillStyle = rnd() < 0.5 ? '#ff9ee8' : '#7df9ff';
          for (let wy = sy - bh + 8; wy < sy - 6; wy += 11) for (let wx = bx + 6; wx < bx + bw - 6; wx += 9) if (rnd() < 0.45) x.fillRect(wx, wy, 3, 4);
          bx += bw + 5 + rnd() * 16;
        }
      } },
      { w: 0.26, z: (u, v) => -1.6 + Math.max(0, v - 0.12) / 0.38 * 3.0, jit: 0.04, draw: (x, w, h) => {
        const sy = h * hz, sx = w / 2, sr = h * 0.36;
        for (let k = -9; k <= 9; k++) { x.strokeStyle = '#6a4cff'; x.lineWidth = 2; x.beginPath(); x.moveTo(sx + k * 14, sy); x.lineTo(sx + k * 170, h); x.stroke(); }
        for (let k = 1; k < 13; k++) {
          const t = k / 13, yy = sy + Math.pow(t, 1.8) * (h - sy - 4);
          x.strokeStyle = '#8c6bff'; x.lineWidth = 1.5 + t * 2.5; x.beginPath(); x.moveTo(0, yy); x.lineTo(w, yy); x.stroke();
          x.fillStyle = k % 2 ? '#ff4fa3' : '#ffb36b'; const rw = sr * 1.6 * (1 - t * 0.55); x.fillRect(sx - rw / 2, yy - 2, rw, 3 + t * 4);
        }
      } },
      { w: 0.36, z: (u) => (u < -0.1 ? 0.9 : u < 0.3 ? 0.2 : 0.8), jit: 0.12, draw: (x, w, h) => {
        palm(x, w * 0.16, h * 1.0, h * 0.66, 0.16, '#ff5fd2', '#ffb0ea');
        palm(x, w * 0.74, h * 1.0, h * 0.5, 0.1, '#ff7ad9', '#ff5fd2');
        palm(x, w * 0.88, h * 1.0, h * 0.72, -0.22, '#36f9f6', '#9ffcff');
      } }
    ], 5.2);
  },
  // the Earth, its cities lit, ringed by the paths of what could hit it
  globe: () => {
    const P = new Float32Array(N * 3), C = new Float32Array(N * 3), cities = [];
    for (let j = 0; j < 46; j++) cities.push(sph());
    const tilt = (p) => rotZ(rotX(p, 0.35), -0.25), cy = hexc('#36f9f6'), cd = hexc('#3a6bff'), cg = hexc('#ffd36b'), co = hexc('#ff8a3d'), cp = hexc('#ff5fd2');
    for (let k = 0; k < N; k++) {
      const r = 1.35, q = R(); let p, c;
      if (q < 0.32) { // latitude and longitude lines
        if (R() < 0.5) { const la = ((R() * 9 | 0) - 4) * 0.33, t = R() * TAU; p = [Math.cos(la) * Math.cos(t) * r, Math.sin(la) * r, Math.cos(la) * Math.sin(t) * r]; }
        else { const lo = (R() * 12 | 0) / 12 * Math.PI, t = R() * TAU; p = [Math.cos(t) * Math.cos(lo) * r, Math.sin(t) * r, Math.cos(t) * Math.sin(lo) * r]; }
        c = cy;
      } else if (q < 0.55) { const s = sph(); p = s.map((v) => v * r); c = cd; }
      else if (q < 0.72) { const s = cities[R() * cities.length | 0], g = [s[0] + gauss() * 0.06, s[1] + gauss() * 0.06, s[2] + gauss() * 0.06], l = Math.hypot(...g); p = g.map((v) => v / l * r * 1.01); c = R() < 0.8 ? cg : cp; }
      else { // three orbits: the threats
        const o = R() * 3 | 0, t = R() * TAU, rr = [1.9, 2.15, 2.4][o], tl = [0.5, -0.35, 1.1][o];
        p = rotZ(rotX([Math.cos(t) * rr, (R() - 0.5) * 0.02, Math.sin(t) * rr], tl), o * 0.6);
        c = [cp, co, cy][o];
      }
      P.set(tilt(p), k * 3); C.set(c, k * 3);
    }
    return { p: P, c: C };
  },
  // two inputs, one shared prefix: the hash breaks
  hashC: () => layersC([
    { w: 0.78, z: (u, v) => (v < 0 ? 0.25 : -0.25), draw: (x, w, h) => {
      x.font = `600 ${h * 0.12}px "JetBrains Mono", monospace`; x.textAlign = 'left';
      ['b6215d257b3e4dbd', 'b6215d2261e4a6f4'].forEach((s, i) => {
        const y = h * (0.36 + i * 0.28), full = x.measureText(s).width, x0 = (w - full) / 2, pw = x.measureText('b6215d').width;
        x.fillStyle = '#ff3d7f'; x.fillText('b6215d', x0, y); x.fillStyle = '#8c6bff'; x.fillText(s.slice(6), x0 + pw, y);
      });
    } },
    { w: 0.22, z: () => 0, jit: 0.3, draw: (x, w, h) => {
      x.strokeStyle = '#ffd0e0'; x.lineWidth = 5; x.beginPath(); let px = w * 0.08, py = h * 0.5; x.moveTo(px, py);
      let s = 3; const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
      while (px < w * 0.92) { px += 30 + rnd() * 50; py = h * 0.5 + (rnd() - 0.5) * h * 0.16; x.lineTo(px, py); } x.stroke();
    } }
  ], 4.6),
  // drug-resistant bacteria, and the molecule that stops them
  bugs: () => {
    const P = new Float32Array(N * 3), C = new Float32Array(N * 3), rods = [];
    for (let j = 0; j < 11; j++) { const a = sph(); rods.push({ c: [(R() - 0.5) * 3.4, (R() - 0.5) * 2.2, (R() - 0.5) * 1.6], a, L: 0.32 + R() * 0.28, r: 0.17 + R() * 0.05, hit: j < 3 }); }
    const cg = hexc('#3dff9a'), ct = hexc('#2de2e6'), cdim = hexc('#1f8a6a'), cp = hexc('#ff5fd2'), cw = hexc('#ffe6f6');
    const ring = []; // three fused hexagons
    [[0, 0], [1.5, 0.866], [1.5, -0.866]].forEach(([ox, oy]) => { for (let e = 0; e < 6; e++) { const a0 = e / 6 * TAU, a1 = (e + 1) / 6 * TAU; ring.push([[ox + Math.cos(a0), oy + Math.sin(a0)], [ox + Math.cos(a1), oy + Math.sin(a1)]]); } });
    for (let k = 0; k < N; k++) {
      let p, c;
      if (R() < 0.8) {
        const rd = rods[R() * rods.length | 0], t = (R() * 2 - 1) * rd.L, s = sph();
        const ax = rd.a, q = [s[0] * rd.r, s[1] * rd.r, s[2] * rd.r];
        p = [rd.c[0] + ax[0] * t + q[0], rd.c[1] + ax[1] * t + q[1], rd.c[2] + ax[2] * t + q[2]];
        c = rd.hit ? cdim : (R() < 0.7 ? cg : ct);
        if (R() < 0.04) { const fl = R() * 0.5; p = [p[0] + ax[0] * (rd.L + fl) * Math.sign(t), p[1] + ax[1] * (rd.L + fl) * Math.sign(t) + gauss() * 0.03, p[2]]; } // flagella
      } else {
        const e = ring[R() * ring.length | 0], t = R(), sc = 0.42;
        p = [(e[0][0] + (e[1][0] - e[0][0]) * t - 0.75) * sc + 0.2 + gauss() * 0.012, (e[0][1] + (e[1][1] - e[0][1]) * t) * sc + 0.1 + gauss() * 0.012, 1.1 + gauss() * 0.01];
        c = R() < 0.85 ? cp : cw;
      }
      P.set(p, k * 3); C.set(c, k * 3);
    }
    return { p: P, c: C };
  }
};
Object.assign(SH, SHC);

// scenes without their own colors take a palette: a main color, a second one and a little white sparkle
function paint(pos, s, byLum) {
  const C = new Float32Array(N * 3), A = COLORS[s.col], B = COLORS[s.col2 || s.col], wh = [1, 0.97, 0.92], pal = s.pal && s.pal.map((k) => COLORS[k]);
  for (let k = 0; k < N; k++) {
    let c;
    if (pal) c = pal[R() * pal.length | 0];
    else if (byLum) { const l = Math.min(1, Math.max(0, pos[k * 3 + 2] / 0.3 + 0.5)); c = [B[0] + (A[0] - B[0]) * l, B[1] + (A[1] - B[1]) * l, B[2] + (A[2] - B[2]) * l]; }
    else c = R() < (s.mix || 0.3) ? B : A;
    const w = R() < 0.05 ? 0.6 : R() * 0.12;
    C[k * 3] = c[0] + (wh[0] - c[0]) * w; C[k * 3 + 1] = c[1] + (wh[1] - c[1]) * w; C[k * 3 + 2] = c[2] + (wh[2] - c[2]) * w;
  }
  return C;
}

function fromImage(url, size, depth = 0.3) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      const cw = 512, ch = Math.round(512 * im.naturalHeight / im.naturalWidth);
      const c = D.createElement('canvas'); c.width = cw; c.height = ch;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, cw, ch);
      const d = x.getImageData(0, 0, cw, ch).data, cdf = new Float32Array(cw * ch); let tot = 0;
      for (let i = 0; i < cw * ch; i++) {
        const px = i % cw / cw - 0.5, py = (i / cw | 0) / ch - 0.5, edge = Math.max(0, 1 - Math.pow(Math.hypot(px, py * ch / cw) * 2, 6));
        let l = (0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]) / 255; l = l < 0.16 ? 0 : Math.pow(l, 1.7) * edge;
        tot += l; cdf[i] = tot;
      }
      if (!tot) return res(null);
      const sc = size / cw;
      res(gen(() => {
        const r = R() * tot; let lo = 0, hi = cdf.length - 1;
        while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < r) lo = m + 1; else hi = m; }
        const lum = Math.min(1, (cdf[lo] - (lo ? cdf[lo - 1] : 0)) * 1.4);
        return [(lo % cw + R() - cw / 2) * sc, -((lo / cw | 0) + R() - ch / 2) * sc, (lum - 0.5) * depth + (R() - 0.5) * 0.06];
      }));
    };
    im.onerror = () => res(null);
    im.src = url;
  });
}

/* ------------------------------------------------------------------ world: a path of stations you fly through */
const D3 = 13, EYE_Z = 7, FLOOR = -2.9;
const pathAt = (k) => [Math.sin(k * 0.62) * 3.2, Math.sin(k * 0.41 + 1) * 0.55, -k * D3];
function off(i) {
  const id = SC[i].id, center = id === 'hero' || id === 'fin';
  if (NARROW()) return center ? { x: 0, y: id === 'hero' ? 0.95 : 0.6, s: id === 'hero' ? 0.78 : 0.71, a: id === 'hero' ? 1 : 0.8 } : { x: 0, y: 1.35, s: 0.64, a: 0.85 };
  if (id === 'hero') return { x: 0, y: 0.35, s: 1.25, a: 1 };
  if (id === 'fin') return { x: 0, y: 0, s: 1.15, a: 0.8 };
  if (id === 'swarm') return { x: 2.1, y: -0.05, s: 1.05, a: 1 };
  return { x: id === 'missions' || id === 'judge' ? 2.0 : 2.3, y: 0, s: 1, a: 1 };
}
let ST = [], narrowNow = null;
function buildStations() {
  narrowNow = NARROW();
  ST = SC.map((s, i) => { const p = pathAt(i), o = off(i); return { eye: [p[0], p[1], p[2] + EYE_Z], look: [p[0], p[1] - 0.1, p[2]], obj: [p[0] + o.x, p[1] + o.y, p[2]], s: o.s, a: o.a }; });
}
buildStations();

/* ------------------------------------------------------------------ three */
let gl = null;
const PSHADE = {
  vert: `
    attribute vec3 aA; attribute vec3 aB; attribute vec3 cA; attribute vec3 cB; attribute float aR;
    uniform float uMix, uTime, uSize, uPix, uBurst, uSA, uSB, uRot, uMirror, uFloor;
    uniform vec3 uCA, uCB;
    varying float vT; varying float vF; varying vec3 vC;
    void main(){
      float d = clamp(uMix*1.6 - aR*0.6, 0.0, 1.0);
      float e = d*d*(3.0-2.0*d);
      vec3 p = mix(aA*uSA, aB*uSB, e);
      vC = mix(cA, cB, e);
      float turb = sin(3.14159*e);
      vec3 n = vec3(sin(aR*91.0+uTime*0.7+p.y*1.3), cos(aR*57.0+uTime*0.6+p.z*1.1), sin(aR*33.0+uTime*0.5+p.x*1.2));
      p += n*(0.012 + 0.45*turb);
      float c = cos(uRot), s = sin(uRot);
      p = vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z);
      vec3 dir = normalize(p + vec3(0.0001, 0.0002, 0.0003));
      p += dir*uBurst*(0.6 + aR*3.2) + vec3(0.0, -1.0, 0.0)*uBurst*uBurst*aR*1.5;
      vec3 ctr = mix(uCA, uCB, e) + vec3(sin(aR*40.0)*1.6, cos(aR*23.0)*0.8 + 0.7, sin(aR*17.0)*1.2)*turb;
      p += ctr;
      vF = 1.0;
      if (uMirror > 0.5) { vF = exp(-max(p.y - uFloor, 0.0)*0.55); p.y = 2.0*uFloor - p.y; }
      vec4 mv = modelViewMatrix*vec4(p, 1.0);
      gl_Position = projectionMatrix*mv;
      gl_PointSize = uSize*uPix*(0.35 + aR*0.75)/(-mv.z);
      vT = 0.55 + 0.45*sin(uTime*1.7 + aR*40.0);
      vF *= 1.0 - smoothstep(26.0, 50.0, -mv.z);
    }`,
  frag: `
    uniform float uAlpha, uRefl;
    varying float vT; varying float vF; varying vec3 vC;
    void main(){
      float r = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.0, r);
      gl_FragColor = vec4(vC*(0.75 + 0.5*vT), a*a*uAlpha*uRefl*vF*(0.45 + 0.55*vT));
    }`
};
function initGL() {
  if (!W.THREE) return null;
  const THREE = W.THREE;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: q('#gl'), antialias: false, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, MOBILE ? 1.5 : 2));
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x000000, 9, 44); // everything is additive, so fog fades to nothing
  // add light without touching the canvas alpha, so the page's night sky shows through
  // Additive light that stays valid premultiplied output: rgb is multiplied by alpha in the shader and alpha
  // accumulates as the brightest channel. Leaving alpha at 0 (the old way) made real GPUs drop the 3D entirely.
  const PMFIX = '\n  gl_FragColor.rgb *= gl_FragColor.a; gl_FragColor.a = clamp(max(max(gl_FragColor.r, gl_FragColor.g), gl_FragColor.b), 0.0, 1.0);\n';
  const ADD = {
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    onBeforeCompile: (sh) => { const i = sh.fragmentShader.lastIndexOf('}'); sh.fragmentShader = sh.fragmentShader.slice(0, i) + PMFIX + sh.fragmentShader.slice(i); }
  };
  const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 120); cam.position.set(...ST[0].eye);
  const geo = new THREE.BufferGeometry();
  const A = new Float32Array(N * 3), B = new Float32Array(N * 3), Rn = new Float32Array(N);
  for (let i = 0; i < N; i++) Rn[i] = R();
  const aA = new THREE.BufferAttribute(A, 3), aB = new THREE.BufferAttribute(B, 3);
  aA.setUsage(THREE.DynamicDrawUsage); aB.setUsage(THREE.DynamicDrawUsage);
  const CA = new Float32Array(N * 3), CB = new Float32Array(N * 3), cA = new THREE.BufferAttribute(CA, 3), cB = new THREE.BufferAttribute(CB, 3);
  cA.setUsage(THREE.DynamicDrawUsage); cB.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('cA', cA); geo.setAttribute('cB', cB);
  geo.setAttribute('position', aA); geo.setAttribute('aA', aA); geo.setAttribute('aB', aB); geo.setAttribute('aR', new THREE.BufferAttribute(Rn, 1));
  const V3 = (a) => new THREE.Vector3(...a);
  const U = {
    uMix: { value: 0 }, uTime: { value: 0 }, uSize: { value: MOBILE ? 30 : 26 }, uPix: { value: renderer.getPixelRatio() }, uBurst: { value: 0 },
    uAlpha: { value: 0 }, uRefl: { value: 1 }, uMirror: { value: 0 }, uFloor: { value: FLOOR },
    uCA: { value: V3(ST[0].obj) }, uCB: { value: V3(ST[0].obj) }, uSA: { value: 1 }, uSB: { value: 1 }, uRot: { value: 0 }
  };
  const mkMat = (u) => new THREE.ShaderMaterial({ ...ADD, transparent: true, depthWrite: false, uniforms: u, vertexShader: PSHADE.vert, fragmentShader: PSHADE.frag });
  const mat = mkMat(U);
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  // reflection of the swarm on the floor
  let mirror = null;
  if (!MOBILE) { mirror = new THREE.Points(geo, mkMat(Object.assign({}, U, { uMirror: { value: 1 }, uRefl: { value: 0.16 } }))); mirror.frustumCulled = false; scene.add(mirror); }

  const LEN = SC.length * D3 + 60, ZC = -(SC.length - 1) * D3 / 2;
  const gold = new THREE.Color(0.95, 0.77, 0.43);

  // floor: a gold grid that fades into the fog, with a glow under the swarm
  const floorMat = new THREE.ShaderMaterial({
    ...ADD, transparent: true, depthWrite: false, extensions: { derivatives: true },
    uniforms: { uCam: { value: new THREE.Vector3() }, uGlow: { value: new THREE.Vector3() }, uCol: { value: new THREE.Vector3(0.95, 0.77, 0.43) }, uTime: { value: 0 } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `
      uniform vec3 uCam, uGlow, uCol; uniform float uTime; varying vec3 vW;
      void main(){
        vec2 g = vW.xz/1.6;
        vec2 gd = abs(fract(g - 0.5) - 0.5)/fwidth(g);
        float line = 1.0 - min(min(gd.x, gd.y), 1.0);
        vec2 g2 = vW.xz/8.0;
        vec2 gd2 = abs(fract(g2 - 0.5) - 0.5)/fwidth(g2);
        float line2 = 1.0 - min(min(gd2.x, gd2.y), 1.0);
        float d = length(vW.xz - uCam.xz);
        float fade = exp(-d*0.05)*smoothstep(0.0, 3.0, d);
        float gr = length(vW.xz - uGlow.xz);
        float glow = exp(-gr*gr*0.09);
        float pulse = 0.5 + 0.5*sin(gr*2.2 - uTime*1.6);
        vec3 col = uCol*(line*0.16*fade + line2*0.22*fade + glow*(0.13 + 0.05*pulse));
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, LEN), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, FLOOR, ZC); scene.add(floor);

  // dust drifting through the whole hall
  const DN = MOBILE ? 1400 : 3200, dp = new Float32Array(DN * 3);
  for (let i = 0; i < DN; i++) { const z = 16 - R() * LEN, k = -z / D3, p = pathAt(k); dp[i * 3] = p[0] + (R() - 0.5) * 34; dp[i * 3 + 1] = FLOOR + Math.pow(R(), 1.6) * 12; dp[i * 3 + 2] = z; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dr = new Float32Array(DN); for (let i = 0; i < DN; i++) dr[i] = R();
  dg.setAttribute('aR', new THREE.BufferAttribute(dr, 1));
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({
    ...ADD, transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uPix: U.uPix },
    vertexShader: `attribute float aR; uniform float uTime, uPix; varying float vA;
      void main(){ vec3 p = position + vec3(sin(uTime*0.15 + aR*60.0), sin(uTime*0.11 + aR*20.0)*0.6, cos(uTime*0.13 + aR*40.0))*0.35;
        vec4 mv = modelViewMatrix*vec4(p, 1.0); gl_Position = projectionMatrix*mv; float d = -mv.z;
        gl_PointSize = min(6.0, (1.4 + aR*2.2)*uPix*8.0/d);
        vA = (0.25 + 0.5*aR)*smoothstep(0.8, 3.0, d)*(1.0 - smoothstep(18.0, 44.0, d))*(0.6 + 0.4*sin(uTime*2.0 + aR*80.0)); }`,
    fragmentShader: `varying float vA; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(0.95, 0.91, 0.84, smoothstep(0.5, 0.1, r)*vA); }`
  }));
  dust.frustumCulled = false;
  scene.add(dust);

  // colonnade of thin light pillars on both sides
  const cols = [];
  for (let z = 14; z > -LEN + 20; z -= 6.5) { const p = pathAt(-z / D3); for (const side of [-1, 1]) { const x = p[0] + side * 10.5; cols.push(x, FLOOR, z, x, FLOOR + 9, z); } }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cols), 3));
  const colLines = new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ ...ADD, color: gold, transparent: true, opacity: 0.22, fog: true, depthWrite: false }));
  scene.add(colLines);
  const lineMats = [colLines.material];

  // gates between stations: rings you fly through
  const gates = [];
  const ringGeo = (r, seg, ticks) => {
    const v = [];
    for (let j = 0; j < seg; j++) { const a0 = j / seg * TAU, a1 = (j + 1) / seg * TAU; v.push(Math.cos(a0) * r, Math.sin(a0) * r, 0, Math.cos(a1) * r, Math.sin(a1) * r, 0); }
    for (let j = 0; j < ticks; j++) { const a = j / ticks * TAU, l = j % 6 === 0 ? 0.7 : 0.3; v.push(Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(a) * (r + l), Math.sin(a) * (r + l), 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); return g;
  };
  const gGeo = ringGeo(5.4, 160, 72), gGeo2 = ringGeo(4.9, 96, 0);
  for (let i = 0; i < SC.length - 1; i++) {
    const p = pathAt(i + 0.5), grp = new THREE.Group();
    const m = new THREE.LineBasicMaterial({ ...ADD, color: gold, transparent: true, opacity: 0.3, fog: true, depthWrite: false });
    grp.add(new THREE.LineSegments(gGeo, m), new THREE.LineSegments(gGeo2, m)); lineMats.push(m);
    grp.position.set(p[0], p[1] + 0.4, p[2] + EYE_Z * 0.35); scene.add(grp); gates.push(grp);
  }

  // plinths: rings on the floor under every station
  const plGeo = ringGeo(1.9, 96, 36), plGeo2 = ringGeo(2.6, 120, 0);
  const plinths = SC.map(() => {
    const m = new THREE.LineBasicMaterial({ ...ADD, color: gold, transparent: true, opacity: 0.3, fog: true, depthWrite: false });
    const g = new THREE.Group(); g.add(new THREE.LineSegments(plGeo, m), new THREE.LineSegments(plGeo2, m)); g.rotation.x = -Math.PI / 2; scene.add(g); return g;
  });

  // ghosts: every station shows a dim preview of its shape, waiting in the fog
  const ghostMat = new THREE.ShaderMaterial({
    ...ADD, transparent: true, depthWrite: false,
    uniforms: { uS: { value: 0 }, uTime: { value: 0 }, uPix: { value: renderer.getPixelRatio() } },
    vertexShader: `
      attribute float aI; attribute float aR; attribute vec3 aC;
      uniform float uS, uTime, uPix; varying float vA; varying vec3 vC;
      void main(){
        vec3 p = position + vec3(sin(uTime*0.4 + aR*50.0), cos(uTime*0.3 + aR*30.0), 0.0)*0.04;
        vec4 mv = modelViewMatrix*vec4(p, 1.0); gl_Position = projectionMatrix*mv;
        float dist = -mv.z;
        gl_PointSize = 22.0*uPix*(0.4 + aR*0.6)/dist;
        vA = smoothstep(0.3, 1.0, abs(aI - uS))*(1.0 - smoothstep(24.0, 50.0, dist))*smoothstep(1.0, 4.0, dist)*(0.16 + 0.08*sin(uTime*1.3 + aR*30.0));
        vC = aC;
      }`,
    fragmentShader: `varying float vA; varying vec3 vC; void main(){ float r = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(vC, a*a*vA); }`
  });
  const ghosts = new THREE.Points(new THREE.BufferGeometry(), ghostMat); ghosts.frustumCulled = false; scene.add(ghosts);

  // engravings hang in space behind the particles that draw them
  const arts = [];
  const tl = new THREE.TextureLoader();
  SC.forEach((s, i) => {
    if (!s.art || s.artOnly) return;
    const tc = COLORS[s.col].map((v) => 0.45 + 0.55 * v);
    const mat2 = new THREE.MeshBasicMaterial({ ...ADD, color: new THREE.Color(...tc), transparent: true, opacity: 0, depthWrite: false, fog: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6 / (s.ar || 1)), mat2); mesh.visible = false; scene.add(mesh);
    tl.load('img/' + s.art + '.webp', (t) => { mat2.map = t; mat2.needsUpdate = true; mesh.geometry.dispose(); mesh.geometry = new THREE.PlaneGeometry(4.6, 4.6 * t.image.height / t.image.width); mesh.visible = true; });
    arts.push({ i, mesh });
  });

  const curve = (key) => new THREE.CatmullRomCurve3(ST.map((s) => V3(s[key])), false, 'centripetal');
  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 58 : 45; cam.updateProjectionMatrix(); };
  resize(); addEventListener('resize', resize);
  return { THREE, renderer, scene, cam, mat, U, aA, aB, A, B, cA, cB, CA, CB, lineMats, floorMat, dust, gates, plinths, ghosts, ghostMat, arts, eyeC: curve('eye'), lookC: curve('look'), ve: new THREE.Vector3(), vl: new THREE.Vector3(), vt: new THREE.Vector3() };
}
function placeWorld() {
  if (!gl) return;
  gl.plinths.forEach((g, i) => { g.position.set(ST[i].obj[0], FLOOR + 0.01, ST[i].obj[2]); g.children[0].material.color.setRGB(...COLORS[SC[i].col2 || SC[i].col]); });
  gl.arts.forEach((a) => { const s = ST[a.i]; a.mesh.position.set(s.obj[0], s.obj[1], s.obj[2] - 0.05); a.mesh.scale.setScalar(s.s); });
  // ghost previews
  const GN = MOBILE ? 420 : 1100, n = SC.length * GN, pos = new Float32Array(n * 3), ai = new Float32Array(n), ar = new Float32Array(n), ac = new Float32Array(n * 3);
  for (let i = 0; i < SC.length; i++) {
    const sh = shapes[i], st = ST[i], cc = cols[i];
    for (let j = 0; j < GN; j++) {
      const o = (i * GN + j), src = (R() * N | 0) * 3;
      pos[o * 3] = st.obj[0] + sh[src] * st.s; pos[o * 3 + 1] = st.obj[1] + sh[src + 1] * st.s; pos[o * 3 + 2] = st.obj[2] + sh[src + 2] * st.s;
      ai[o] = i; ar[o] = R(); ac[o * 3] = cc[src]; ac[o * 3 + 1] = cc[src + 1]; ac[o * 3 + 2] = cc[src + 2];
    }
  }
  const T3 = gl.THREE, g = gl.ghosts.geometry;
  g.setAttribute('position', new T3.BufferAttribute(pos, 3)); g.setAttribute('aI', new T3.BufferAttribute(ai, 1)); g.setAttribute('aR', new T3.BufferAttribute(ar, 1)); g.setAttribute('aC', new T3.BufferAttribute(ac, 3));
}
addEventListener('resize', () => { if (NARROW() !== narrowNow) { buildStations(); placeWorld(); } });

let shapes = [], cols = [];
let pair = [-1, -1];
function setPair(a, b) {
  if (!gl || (pair[0] === a && pair[1] === b)) return;
  pair = [a, b];
  gl.A.set(shapes[a]); gl.B.set(shapes[b]); gl.CA.set(cols[a]); gl.CB.set(cols[b]);
  gl.aA.needsUpdate = true; gl.aB.needsUpdate = true; gl.cA.needsUpdate = true; gl.cB.needsUpdate = true;
}

/* ------------------------------------------------------------------ scroll mapping */
let anchors = [];
function measure() { anchors = SECTIONS.map((el) => el.offsetTop + el.offsetHeight / 2 - innerHeight / 2); anchors[0] = 0; }
function progress(y) {
  if (y <= anchors[0]) return 0;
  for (let k = 0; k < anchors.length - 1; k++) if (y < anchors[k + 1]) return k + (y - anchors[k]) / (anchors[k + 1] - anchors[k]);
  return anchors.length - 1;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

/* ------------------------------------------------------------------ main loop */
let lenis = null, curIdx = 0, mouse = [0, 0], ms = [0, 0], burst = 0, burstV = 0, autoBroke = false, alphaIn = 0, lastTilt = '';
addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; mouse = [e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5]; }, { passive: true });

/* ------------------------------------------------------------------ sky glow behind the hall, one per scene */
const SKY_EL = q('#sky');
let skyKey = '';
const skyOf = (s) => s.sky || { lo: COLORS[s.col].map((v) => v * 0.6), hi: COLORS[s.col2 || s.col].map((v) => v * 0.45), a: 0.26 };
function skyAt(k, b, m) {
  if (!SKY_EL) return;
  const A = skyOf(SC[k]), B = skyOf(SC[b]), mx = (x, y) => x.map((v, j) => lerp(v, y[j], m));
  const lo = mx(A.lo, B.lo), hi = mx(A.hi, B.hi), a = lerp(A.a, B.a, m);
  const key = lo.concat(hi, a).map((v) => v.toFixed(2)).join(',');
  if (key === skyKey) return; skyKey = key;
  SKY_EL.style.background = `radial-gradient(120% 70% at 62% 100%, ${rgbCss(lo, a)} 0%, ${rgbCss(hi, a * 0.55)} 45%, transparent 75%)`;
}

function frame(time) {
  requestAnimationFrame(frame);
  if (lenis) lenis.raf(time);
  const y = lenis ? lenis.scroll : scrollY;
  const s = progress(y), k = Math.min(Math.floor(s), SC.length - 1), f = s - k, b = Math.min(k + 1, SC.length - 1);
  const m = smooth(0.28, 0.72, f);
  const idx = Math.round(s);
  if (idx !== curIdx) onScene(idx);
  const bi = SC.findIndex((x) => x.id === 'breaker');
  if (!autoBroke && s > bi + 0.18 && s < bi + 0.7) { autoBroke = true; shatter(); }
  if (s < bi - 0.6 || s > bi + 1.2) autoBroke = false;
  const t = time / 1000;
  ms[0] += (mouse[0] - ms[0]) * 0.05; ms[1] += (mouse[1] - ms[1]) * 0.05;
  if (MOBILE) { ms[0] = Math.sin(t * 0.21) * 0.18; ms[1] = Math.sin(t * 0.17) * 0.1; }
  const tilt = ms[0].toFixed(3) + ',' + ms[1].toFixed(3);
  if (tilt !== lastTilt && SECTIONS[idx]) { lastTilt = tilt; SECTIONS[idx].style.setProperty('--mx', ms[0].toFixed(3)); SECTIONS[idx].style.setProperty('--my', ms[1].toFixed(3)); }
  if (!gl) return;
  setPair(k, b);
  const u = gl.U, A = ST[k], Bs = ST[b];
  u.uMix.value = k === b ? 0 : m;
  u.uTime.value = t;
  burstV += (-burst) * 0.02; burstV *= 0.9; burst += burstV; if (burst < 0) { burst = 0; burstV = 0; }
  u.uBurst.value = burst;
  const ca = COLORS[SC[k].col], cb = COLORS[SC[b].col], hc = [0, 1, 2].map((j) => lerp(ca[j], cb[j], m) * 0.7 + COLORS.gold[j] * 0.3);
  gl.floorMat.uniforms.uCol.value.set(...hc); gl.lineMats.forEach((lm) => lm.color.setRGB(...hc));
  skyAt(k, b, m);
  alphaIn = Math.min(1, alphaIn + 0.012);
  u.uAlpha.value = lerp(A.a, Bs.a, m) * alphaIn;
  u.uCA.value.set(...A.obj); u.uCB.value.set(...Bs.obj); u.uSA.value = A.s; u.uSB.value = Bs.s;
  const rot = Math.sin(t * 0.12) * 0.28 + ms[0] * 0.35 + (f - 0.5) * 0.25;
  u.uRot.value = rot;

  // fly the camera along the path: it lingers at each station and glides between them
  const tt = k === b ? 0 : lerp(f, smooth(0.06, 0.94, f), 0.6);
  const p = (k + tt) / (SC.length - 1);
  gl.eyeC.getPoint(p, gl.ve); gl.lookC.getPoint(p, gl.vl); gl.eyeC.getTangent(p, gl.vt);
  const cam = gl.cam;
  cam.position.set(gl.ve.x + ms[0] * 0.9, gl.ve.y - ms[1] * 0.55 + Math.sin(t * 0.5) * 0.06, gl.ve.z);
  cam.lookAt(gl.vl.x + ms[0] * 0.2, gl.vl.y - ms[1] * 0.15, gl.vl.z);
  cam.rotateZ(-gl.vt.x * 0.35);

  gl.floorMat.uniforms.uCam.value.copy(cam.position);
  gl.floorMat.uniforms.uGlow.value.set(lerp(A.obj[0], Bs.obj[0], m), 0, lerp(A.obj[2], Bs.obj[2], m));
  gl.floorMat.uniforms.uTime.value = t;
  gl.ghostMat.uniforms.uS.value = s; gl.ghostMat.uniforms.uTime.value = t;
  gl.gates.forEach((g, i) => { g.rotation.z = t * (i % 2 ? 0.04 : -0.04); });
  gl.dust.position.y = Math.sin(t * 0.1) * 0.15;
  const ao = NARROW() ? 0.42 : 0.6;
  gl.arts.forEach((a) => {
    const near = Math.max(0, 1 - Math.abs(s - a.i) * 1.7);
    const dist = Math.abs(cam.position.z - a.mesh.position.z);
    a.mesh.material.opacity = (ao * near + 0.12 * (1 - near) * (1 - smooth(14, 40, dist))) * alphaIn;
    a.mesh.rotation.y = near > 0 ? rot : 0;
  });
  gl.renderer.render(gl.scene, cam);
}

function onScene(i) {
  curIdx = i;
  SECTIONS.forEach((el, j) => el.classList.toggle('on', j === i));
  q('#hud-n').textContent = String(i + 1).padStart(2, '0');
  q('#hud-act').textContent = actName(SC[i].act);
  Snd.bell(i);
  if (film) showCap(i);
}
function shatter() {
  burstV = 0.42;
  const fl = q('#flash'); fl.classList.add('on'); setTimeout(() => fl.classList.remove('on'), 60);
}

/* ------------------------------------------------------------------ reveal on view */
const ioRv = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); ioRv.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
qa('.rv').forEach((el) => ioRv.observe(el));

/* ------------------------------------------------------------------ clips */
function setupClips() {
  // Loaded clips move to a fixed backdrop behind the 3D canvas, so the particles stay on top.
  const bd = q('#bd');
  const ioV = new IntersectionObserver((es) => es.forEach((e) => { const v = e.target.__v; if (!v) return; if (e.isIntersecting) { v.classList.add('on'); v.play().catch(() => {}); } else { v.classList.remove('on'); setTimeout(() => { if (!v.classList.contains('on')) v.pause(); }, 1300); } }), { threshold: 0.35 });
  qa('.clip').forEach((fig) => {
    const ids = fig.dataset.clips.split(','), v = q('video', fig); let n = 0;
    const tryNext = () => { if (n >= ids.length) return; v.src = 'clips/' + ids[n++] + '.mp4'; v.load(); };
    v.addEventListener('loadeddata', () => { fig.classList.add('ok'); if (bd) { v.muted = true; v.playsInline = true; bd.appendChild(v); fig.__v = v; ioV.unobserve(fig); ioV.observe(fig); } }, { once: true });
    v.addEventListener('error', () => { if (!fig.classList.contains('ok')) tryNext(); });
    let k = 0; v.addEventListener('ended', () => { if (ids.length > 1) { k = (k + 1) % ids.length; v.src = 'clips/' + ids[k] + '.mp4'; v.play().catch(() => {}); } else { v.currentTime = 0; v.play().catch(() => {}); } });
    v.preload = 'metadata'; tryNext(); ioV.observe(fig);
  });
}

/* ------------------------------------------------------------------ tools */
const { b256, hex, unhex, utf8, cat } = W.B2;
const randHex = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return hex(a); };
function setupTools() {
  // seal your own
  let salt = randHex(32);
  const sIn = q('#seal-in'), sOut = q('#seal-out');
  const seal = () => {
    const c = hex(b256(cat(b256(utf8(sIn.value)), unhex(salt))));
    sOut.innerHTML = `<span class="k">salt</span> ${salt.slice(0, 24)}…<br><span class="k">commitment</span> ${c}`;
  };
  if (sIn) { sIn.addEventListener('input', seal); q('#seal-salt').addEventListener('click', () => { salt = randHex(32); seal(); }); seal(); }

  // collision lab
  const go = q('#lab-go'), out = q('#lab-out');
  if (go) go.addEventListener('click', () => {
    go.disabled = true; const seen = new Map(); let tries = 0;
    const step = () => {
      for (let j = 0; j < 40; j++) {
        const inp = randHex(8), h = hex(b256(unhex(inp))), key = h.slice(0, 4); tries++;
        const prev = seen.get(key);
        if (prev && prev[0] !== inp) {
          out.innerHTML = `<span class="ok">Collision after ${tries} tries.</span><br><span class="k">first</span> ${prev[0]} → <mark>${prev[1].slice(0, 4)}</mark>${prev[1].slice(4, 28)}…<br><span class="k">second</span> ${inp} → <mark>${h.slice(0, 4)}</mark>${h.slice(4, 28)}…<br><span class="k">On preprod this proof burned ALIVE in</span> ${short(T.brk)}`;
          go.disabled = false; go.textContent = 'Hunt another'; shatter(); return;
        }
        seen.set(key, [inp, h]);
      }
      out.innerHTML = `<span class="k">hashing…</span> ${tries} tries`;
      requestAnimationFrame(step);
    };
    step();
  });

  // brief fingerprint
  const bGo = q('#brief-go');
  if (bGo) bGo.addEventListener('click', () => {
    const bytes = Uint8Array.from(atob(BRIEF_B64), (c) => c.charCodeAt(0));
    const h = hex(b256(bytes)), ok = h === BRIEF_HASH;
    let title = ''; try { title = JSON.parse(new TextDecoder().decode(bytes)).title || ''; } catch (e) { /* ignore */ }
    q('#brief-out').innerHTML = `<span class="k">brief</span> ${esc(title)} (${bytes.length} bytes)<br><span class="k">in your browser</span> ${h}<br><span class="k">in the shard datum</span> ${BRIEF_HASH}<br>${ok ? '<span class="ok">Match. The rules are the ones locked on chain.</span>' : '<span class="bad">No match.</span>'}`;
  });

  // x402 terminal: replays the three runs logged in docs/x402-agent-run*.txt (agent address shortened)
  const term = q('#term');
  let run = 0, playing = 0;
  const linesOf = (m) => { const r = m.run; return [
    ['m', '$ just -f x402/Justfile agent ' + m.id],
    ['', 'agent  addr_test1qpk64adz3pp3…77jfmr'],
    ['', 'brief  ' + r.brief + '  (blake2b_256 ' + r.bh + '…)'],
    ['m', '402 Payment Required · 1 ADA · pay with x402'],
    ['g', 'data   ' + r.data + '  (paid, tx ' + m.tx[3][1].slice(0, 16) + '…)'],
    ['', 'search ' + r.search],
    ['m', '402 Payment Required · 1 ADA · pay with x402'],
    ['v', 'verify valid: ' + r.verify + '  (paid, tx ' + m.tx[4][1].slice(0, 16) + '…)'],
    ['', ''],
    ['g', 'Seal it with First Light (commit now, reveal later):'],
    ['', '  report      ' + r.report],
    ['', '  salt        ' + r.salt.slice(0, 32) + '…'],
    ['g', '  commitment  ' + r.commitment]]; };
  const play = async () => {
    if (!term) return;
    const my = ++playing; term.innerHTML = ''; q('#term-out').innerHTML = '';
    for (const [c, l] of linesOf(MISSIONS[run])) {
      const span = D.createElement('span'); if (c) span.className = c; term.appendChild(span);
      for (let i = 0; i <= l.length; i += 3) { if (my !== playing) return; span.textContent = l.slice(0, i); await new Promise((r) => setTimeout(r, RM ? 0 : 8)); }
      span.textContent = l;
      term.appendChild(D.createTextNode('\n')); term.scrollTop = term.scrollHeight;
      await new Promise((r) => setTimeout(r, RM ? 0 : c === 'm' ? 380 : 140));
      if (my !== playing) return;
    }
    const cur = D.createElement('span'); cur.className = 'cur'; term.appendChild(cur);
  };
  if (term) {
    q('#term-go').addEventListener('click', play);
    qa('.tab[data-run]').forEach((b) => b.addEventListener('click', () => {
      run = +b.dataset.run; qa('.tab[data-run]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); }); play();
    }));
    new IntersectionObserver((es, o) => es.forEach((e) => { if (e.isIntersecting) { play(); o.disconnect(); } }), { threshold: 0.4 }).observe(term);
    q('#term-check').addEventListener('click', () => {
      const r = MISSIONS[run].run, c = hex(b256(cat(b256(utf8(r.report)), unhex(r.salt))));
      q('#term-out').innerHTML = `<span class="k">recomputed here</span> ${c}<br>${c === r.commitment ? '<span class="ok">Same commitment the agent printed. Ready to seal on First Light.</span>' : '<span class="bad">Different.</span>'}`;
    });
  }

  // crypto-break: check the agent's collision in the browser
  const cg = q('#coll-go');
  if (cg) cg.addEventListener('click', () => {
    const parts = MISSIONS[0].run.report.split('|'), a = hex(b256(unhex(parts[1]))), b = hex(b256(unhex(parts[2])));
    const txt = (h) => new TextDecoder().decode(unhex(h));
    const ok = parts[1] !== parts[2] && a.slice(0, 6) === b.slice(0, 6);
    q('#coll-out').innerHTML = `<span class="k">"${esc(txt(parts[1]))}"</span> ${a.slice(0, 6)}<span class="dim">${a.slice(6, 24)}…</span><br><span class="k">"${esc(txt(parts[2]))}"</span> ${b.slice(0, 6)}<span class="dim">${b.slice(6, 24)}…</span><br>${ok ? '<span class="ok">Different inputs, same first 3 bytes. Valid under the mission rule.</span>' : '<span class="bad">Not a collision.</span>'}`;
  });

  // business: fee arithmetic on one payout
  const cr = q('#calc-r');
  if (cr) {
    const fmt = (n) => Math.round(n).toLocaleString('en');
    const upd = () => {
      const raw = Math.pow(10, 2 + 4 * (+cr.value) / 100), mag = Math.pow(10, Math.floor(Math.log10(raw)) - 1), v = Math.round(raw / mag) * mag;
      q('#calc-v').textContent = fmt(v) + ' ADA'; q('#calc-fl').textContent = fmt(v * 0.025); q('#calc-m').textContent = fmt(v * 0.1); q('#calc-s').textContent = fmt(v * 0.075);
    };
    cr.addEventListener('input', upd); upd();
  }

  // 256 shards fill and pay out
  const g = q('#g256');
  if (g) {
    const cells = [...g.children]; let on = false, tick = 0;
    new IntersectionObserver((es) => es.forEach((e) => { on = e.isIntersecting; }), { threshold: 0.2 }).observe(g);
    setInterval(() => {
      if (!on || RM) return; tick++;
      const phase = tick % 48;
      cells.forEach((c, i) => {
        const r = (i * 7919) % 256 / 256;
        c.className = phase < 20 ? (r < phase / 20 ? 'f' : '') : phase < 40 ? (r < (phase - 20) / 20 ? 'p' : 'f') : '';
      });
    }, 110);
  }
}

/* ------------------------------------------------------------------ film mode */
let film = false, filmTimer = null;
const caps = q('#cap');
function showCap(i) { caps.textContent = SC[i]['cap_' + LANG] || SC[i][LANG]; caps.classList.add('on'); }
function stopFilm() {
  if (!film) return; film = false; clearTimeout(filmTimer);
  D.body.classList.remove('film'); caps.classList.remove('on');
  q('#film-label').textContent = UI[LANG].film;
}
function goTo(i, dur) {
  const y = anchors[i];
  if (lenis) lenis.scrollTo(y, { duration: dur, easing: (t) => 1 - Math.pow(1 - t, 3), force: true, lock: false });
  else scrollTo({ top: y, behavior: RM ? 'auto' : 'smooth' });
}
function startFilm(from) {
  if (!D.body.classList.contains('ready')) return;
  Snd.init(); if (Snd.on) Snd.ctx && Snd.ctx.resume();
  film = true; D.body.classList.add('film'); q('#film-label').textContent = UI[LANG].stop;
  let i = from == null ? 0 : from;
  const next = () => {
    if (!film) return;
    if (i >= SC.length) { stopFilm(); return; }
    goTo(i, i === 0 ? 1.6 : 2.6); showCap(i);
    filmTimer = setTimeout(() => { i++; next(); }, (SC[i].secs + (i === 0 ? 0 : 2)) * 1000);
  };
  next();
}
['wheel', 'touchstart', 'keydown'].forEach((ev) => addEventListener(ev, (e) => { if (!film) return; if (ev === 'keydown' && e.target && e.target.closest && e.target.closest('button')) return; stopFilm(); }, { passive: true }));
const filmBtn = () => (film ? stopFilm() : startFilm(curIdx >= SC.length - 1 ? 0 : curIdx));
q('#btn-film').addEventListener('click', filmBtn);
q('#btn-film3').addEventListener('click', () => startFilm(0));
q('#btn-scroll').addEventListener('click', () => { if (film) stopFilm(); goTo(1, 1.4); });
addEventListener('scroll', () => { D.body.classList.toggle('scrolled', scrollY > 60); }, { passive: true });
q('#btn-top').addEventListener('click', () => { if (film) stopFilm(); goTo(0, 1.4); });
let trailerOpen = false, trailerWasSoundOn = false, trailerLastFocus = null;
function openTrailer() {
  if (trailerOpen) return;
  trailerOpen = true;
  trailerLastFocus = D.activeElement;
  if (film) stopFilm();
  trailerWasSoundOn = Snd.on;
  Snd.ducked = true;
  if (Snd.el && !Snd.el.paused) Snd.fade(0, () => { if (Snd.el) Snd.el.pause(); }, 300);
  if (lenis) lenis.stop();
  D.body.classList.add('modal-open');
  const stage = q('#trailer-stage');
  stage.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${TRAILER_ID}?autoplay=1&rel=0&modestbranding=1&playsinline=1" title="First Light — Official Trailer" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
  const modal = q('#trailer-modal');
  modal.hidden = false;
  requestAnimationFrame(() => modal.classList.add('open'));
  const closeBtn = q('#btn-trailer-close');
  if (closeBtn) closeBtn.focus({ preventScroll: true });
}
function closeTrailer() {
  if (!trailerOpen) return;
  trailerOpen = false;
  const stage = q('#trailer-stage');
  if (stage) stage.innerHTML = '';
  const modal = q('#trailer-modal');
  modal.classList.remove('open');
  setTimeout(() => { if (!trailerOpen) modal.hidden = true; }, 260);
  D.body.classList.remove('modal-open');
  if (lenis && !txOpen) lenis.start();
  Snd.ducked = false;
  if (trailerWasSoundOn && Snd.on) Snd.play();
  if (trailerLastFocus && trailerLastFocus.focus) trailerLastFocus.focus({ preventScroll: true });
}
['#btn-trailer', '#btn-trailer-hero', '#btn-trailer-fin'].forEach((sel) => {
  const el = q(sel); if (el) el.addEventListener('click', openTrailer);
});
q('#btn-trailer-close').addEventListener('click', closeTrailer);
q('#trailer-modal').addEventListener('click', (e) => { if (e.target === q('#trailer-modal')) closeTrailer(); });
const trExt = q('#trailer-modal .tr-ext');
if (trExt) trExt.addEventListener('click', () => { trailerWasSoundOn = false; });

let txOpen = false, txLastFocus = null, txReqId = 0;
const fmtAda = (lv) => (Number(lv || 0) / 1e6).toLocaleString(LANG === 'es' ? 'es' : 'en', { minimumFractionDigits: 2, maximumFractionDigits: 6 }) + ' ADA';
async function openTxModal({ kind, value, label, href }) {
  txOpen = true;
  txLastFocus = D.activeElement;
  if (film) stopFilm();
  if (lenis) lenis.stop();
  D.body.classList.add('tx-open');
  const u = UI[LANG];
  const typeLabel = kind === 'tx' ? (LANG === 'es' ? 'Transacción' : 'Transaction') : (LANG === 'es' ? 'Dirección' : 'Address');
  q('#tx-title').textContent = `${label} · ${typeLabel}`;
  const ext = q('#tx-ext');
  if (ext) ext.href = href;
  const body = q('#tx-body');
  body.innerHTML = `<div class="tx-hash-row"><code>${esc(value)}</code><button type="button" class="bk tx-copy" id="btn-tx-copy"><span class="br">[</span><span>${esc(u.copy)}</span><span class="br">]</span></button></div><div class="tx-status" id="tx-live-box"><p class="tx-loading">${esc(u.loadingChain)}</p></div>`;
  const cp = q('#btn-tx-copy');
  if (cp) cp.addEventListener('click', () => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(value).then(() => {
        cp.querySelector('span:nth-child(2)').textContent = UI[LANG].copied;
        setTimeout(() => { if (cp.isConnected) cp.querySelector('span:nth-child(2)').textContent = UI[LANG].copy; }, 1400);
      }).catch(() => {});
    }
  });
  const modal = q('#tx-modal');
  modal.hidden = false;
  requestAnimationFrame(() => modal.classList.add('open'));
  const closeBtn = q('#btn-tx-close');
  if (closeBtn) closeBtn.focus({ preventScroll: true });

  const req = ++txReqId;
  const liveBox = q('#tx-live-box');
  try {
    const ac = new AbortController();
    const to = setTimeout(() => ac.abort(), 8000);
    const endpoint = kind === 'tx' ? '/tx_info' : '/address_info';
    const payload = kind === 'tx' ? { _tx_hashes: [value] } : { _addresses: [value] };
    const r = await fetch(KOIOS_BASE + endpoint, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(payload), signal: ac.signal });
    clearTimeout(to);
    if (req !== txReqId || !liveBox) return;
    if (!r.ok) throw new Error('koios ' + r.status);
    const rows = await r.json();
    const d = Array.isArray(rows) ? rows[0] : null;
    if (!d) throw new Error('empty');
    if (kind === 'tx') {
      const cCount = conf[value];
      const statusText = cCount != null ? u.conf(cCount) : u.ok;
      const dtStr = d.tx_timestamp ? new Date(d.tx_timestamp * 1000).toLocaleString(LANG === 'es' ? 'es' : 'en', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
      const plutusN = Array.isArray(d.plutus_contracts) ? d.plutus_contracts.length : 0;
      const mintN = Array.isArray(d.assets_minted) ? d.assets_minted.length : 0;
      const outs = Array.isArray(d.outputs) ? d.outputs : [];
      liveBox.innerHTML = `<div class="tx-badges"><span class="tx-badge ok">● ${esc(statusText)}</span>${plutusN ? `<span class="tx-badge">${plutusN} Plutus script${plutusN > 1 ? 's' : ''}</span>` : ''}${mintN ? `<span class="tx-badge">${mintN} minted</span>` : ''}</div>
        <div class="tx-grid">
          <div><span>${LANG === 'es' ? 'Bloque / Época' : 'Block / Epoch'}</span><b>#${d.block_height ?? '—'} · E${d.epoch_no ?? '—'}</b></div>
          <div><span>${LANG === 'es' ? 'Fecha' : 'Timestamp'}</span><b>${esc(dtStr)}</b></div>
          <div><span>${LANG === 'es' ? 'Salida total' : 'Total output'}</span><b>${esc(fmtAda(d.total_output))}</b></div>
          <div><span>${LANG === 'es' ? 'Comisión' : 'Network fee'}</span><b>${esc(fmtAda(d.fee))}</b></div>
          <div><span>${LANG === 'es' ? 'Tamaño' : 'Tx size'}</span><b>${d.tx_size ?? '—'} B</b></div>
          <div><span>${LANG === 'es' ? 'Salidas / Entradas' : 'Outputs / Inputs'}</span><b>${outs.length} / ${Array.isArray(d.inputs) ? d.inputs.length : 0}</b></div>
        </div>
        ${outs.length ? `<div class="tx-list"><div class="tx-list-h">${LANG === 'es' ? 'Salidas principales' : 'Outputs'} (${outs.length})</div>${outs.slice(0, 5).map((o) => {
          const addr = (o.payment_addr && o.payment_addr.bech32) || '';
          const tok = Array.isArray(o.asset_list) && o.asset_list.length ? ` + ${o.asset_list.length} tok` : '';
          return `<div class="tx-item"><span>${esc(short(addr) || 'output')}</span><b>${esc(fmtAda(o.value))}${esc(tok)}</b></div>`;
        }).join('')}</div>` : ''}`;
    } else {
      const utxos = Array.isArray(d.utxo_set) ? d.utxo_set : [];
      liveBox.innerHTML = `<div class="tx-badges"><span class="tx-badge ok">● ${d.script_address ? 'Plutus Script' : 'Payment Address'}</span><span class="tx-badge">${utxos.length} UTxO${utxos.length === 1 ? '' : 's'}</span></div>
        <div class="tx-grid">
          <div><span>${LANG === 'es' ? 'Saldo en contrato/cuenta' : 'On-chain balance'}</span><b>${esc(fmtAda(d.balance))}</b></div>
          <div><span>${LANG === 'es' ? 'UTxOs activos' : 'Active UTxOs'}</span><b>${utxos.length}</b></div>
        </div>
        ${utxos.length ? `<div class="tx-list"><div class="tx-list-h">${LANG === 'es' ? 'UTxOs activos' : 'Active UTxOs'} (${utxos.length})</div>${utxos.slice(0, 5).map((ut) => {
          const tok = Array.isArray(ut.asset_list) && ut.asset_list.length ? ` + ${ut.asset_list.length} tok` : '';
          return `<div class="tx-item"><span>${esc((ut.tx_hash || '').slice(0, 12))}…#${ut.tx_index ?? 0}</span><b>${esc(fmtAda(ut.value))}${esc(tok)}</b></div>`;
        }).join('')}</div>` : ''}`;
    }
  } catch (e) {
    if (req !== txReqId || !liveBox) return;
    liveBox.innerHTML = `<p class="tx-fallback">${LANG === 'es' ? 'No se pudo consultar Koios en vivo ahora mismo. Podés copiar el hash arriba o abrirlo en Cardanoscan.' : 'Live Koios lookup unavailable right now — copy the hash above or open in Cardanoscan.'}</p>`;
  }
}
function closeTxModal() {
  if (!txOpen) return;
  txOpen = false;
  txReqId++;
  const modal = q('#tx-modal');
  modal.classList.remove('open');
  setTimeout(() => { if (!txOpen) modal.hidden = true; }, 240);
  D.body.classList.remove('tx-open');
  if (lenis && !trailerOpen) lenis.start();
  if (txLastFocus && txLastFocus.focus) txLastFocus.focus({ preventScroll: true });
}
q('#btn-tx-close').addEventListener('click', closeTxModal);
q('#tx-modal').addEventListener('click', (e) => { if (e.target === q('#tx-modal')) closeTxModal(); });
D.addEventListener('click', (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
  if (!a || a.dataset.external) return;
  const m = a.href.match(/^https:\/\/preprod\.cardanoscan\.io\/(transaction|address)\/([^/?#]+)/);
  if (!m) return;
  e.preventDefault();
  openTxModal({
    kind: m[1] === 'transaction' ? 'tx' : 'addr',
    value: m[2],
    label: (a.textContent || '').trim() || (m[1] === 'transaction' ? 'Transaction' : 'Address'),
    href: a.href
  });
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (txOpen) closeTxModal();
    else if (trailerOpen) closeTrailer();
  }
});
q('#btn-lang').addEventListener('click', () => setLang(LANG === 'en' ? 'es' : 'en'));
q('#btn-sound').addEventListener('click', () => { Snd.init(); Snd.set(!Snd.on); });
// Phones only let audio start inside a gesture that ends (touchend, pointerup, click),
// not on the press itself, so the score started on the hold's pointerdown stays silent
// there. Retry it on every such gesture until it plays (cheap: it stops once playing).
const unlockAudio = () => { if (!Snd.on || Snd.ducked) return; Snd.init(); if (Snd.el && Snd.el.paused) Snd.play(); };
['pointerup', 'touchend', 'click', 'keydown'].forEach((t) => addEventListener(t, unlockAudio, { passive: true }));
// volume slider: sets the music level; moving it up from silence turns the sound back on
q('#vol').addEventListener('input', (e) => {
  const v = +e.target.value / 100; Snd.vol = v;
  Snd.init();
  if (v > 0 && !Snd.on) Snd.set(true);
  else if (v === 0 && Snd.on) Snd.set(false);
  else if (Snd.el) { clearInterval(Snd.fx); try { Snd.el.volume = v; } catch (err) {} }
  e.target.style.setProperty('--v', (v * 100) + '%');
});

/* ------------------------------------------------------------------ boot: loader + hold */
const fill = q('#ld-fill'), pct = q('#ld-pct');
const setP = (p) => { fill.style.width = (p * 100).toFixed(1) + '%'; pct.textContent = Math.round(p * 100); };
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

async function boot() {
  setLang(LANG);
  setP(0.04);
  try { await Promise.race([Promise.all(['400 100px Anton', 'italic 400 100px "Instrument Serif"', '600 100px "JetBrains Mono"'].map((f) => D.fonts.load(f))), new Promise((r) => setTimeout(r, 3500))]); } catch (e) { /* fonts optional */ }
  setP(0.15);
  gl = initGL();
  if (gl) {
    const cache = {};
    for (let i = 0; i < SC.length; i++) {
      const useArt = SC[i].art && !SC[i].artOnly, key = useArt ? 'art:' + SC[i].art : SC[i].shape;
      if (!cache[key] && useArt) cache[key] = await fromImage('img/' + SC[i].art + '.webp', 4.6);
      const r = cache[key] || (cache[key] = SH[SC[i].shape]());
      if (r.p) { shapes[i] = r.p; cols[i] = r.c; } else { shapes[i] = r; cols[i] = paint(r, SC[i], useArt); }
      setP(0.15 + 0.8 * (i + 1) / SC.length); await nextFrame();
    }
    placeWorld(); D.body.classList.add('gl3d');
  } else { D.body.classList.add('nogl'); }
  setupTools(); setupClips(); measure(); setP(1);
  addEventListener('resize', measure);
  if (W.ResizeObserver) new ResizeObserver(measure).observe(q('#story'));
  requestAnimationFrame(frame);
  checkChain();
  const hold = q('#hold'); hold.disabled = false;
  armHold(hold);
}

function enter() {
  const ld = q('#loader'); ld.classList.add('out');
  D.body.classList.remove('locked'); D.body.classList.add('ready');
  if (!RM && W.Lenis) { try { lenis = new W.Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.9 }); } catch (e) { lenis = null; } }
  measure(); onScene(0);
  setTimeout(() => { ld.remove(); }, 1350);
}
function createSealParticles(canvas) {
  if (!canvas || !canvas.getContext) return null;
  const ctx = canvas.getContext('2d');
  const grains = [];

  // Outer orbital ring dots that illuminate clockwise while charging
  const arcCount = MOBILE ? 160 : 260;
  for (let i = 0; i < arcCount; i++) {
    const a = -Math.PI / 2 + (i / arcCount) * TAU;
    const r = 1.07 + (Math.random() - 0.5) * 0.016;
    grains.push({
      hx: Math.cos(a) * r, hy: Math.sin(a) * r, x: Math.cos(a) * r, y: Math.sin(a) * r,
      vx: 0, vy: 0, rad: r, ang: a, shard: i % 7,
      size: 1.5,
      phase: Math.random() * TAU,
      color: '#f2c46d',
      arc: true,
      arcFrac: i / arcCount
    });
  }

  const addFallbackGrains = () => {
    const S = 360, half = 180, R0 = 140;
    const off = D.createElement('canvas'); off.width = S; off.height = S;
    const ox = off.getContext('2d');
    ox.strokeStyle = '#f2c46d';
    ox.lineWidth = 5;
    ox.beginPath(); ox.arc(half, half, R0 * 0.94, 0, TAU); ox.stroke();
    ox.lineWidth = 2.5;
    ox.beginPath(); ox.arc(half, half, R0 * 0.78, 0, TAU); ox.stroke();
    ox.textAlign = 'center'; ox.textBaseline = 'middle';
    ox.font = 'italic 400 112px "Instrument Serif", Georgia, serif';
    ox.lineWidth = 3;
    ox.strokeText('FL', half, half + 6);
    const img = ox.getImageData(0, 0, S, S).data;
    const targetCount = MOBILE ? 1800 : 3200;
    let added = 0, attempts = 0;
    while (added < targetCount && attempts < targetCount * 24) {
      attempts++;
      const px = Math.random() * S | 0, py = Math.random() * S | 0;
      if (img[(py * S + px) * 4 + 3] < 80) continue;
      const nx = (px - half) / R0, ny = (py - half) / R0;
      const rad = Math.hypot(nx, ny), ang = Math.atan2(ny, nx);
      grains.push({
        hx: nx, hy: ny, x: nx, y: ny, vx: 0, vy: 0, rad, ang,
        shard: Math.floor(((ang + Math.PI) / TAU) * 7) % 7,
        size: 1.1, phase: Math.random() * TAU, color: '#f2c46d', arc: false
      });
      added++;
    }
  };

  const im = new Image();
  im.onload = () => {
    try {
      const S = 360, half = 180, N = S * S;
      const off = D.createElement('canvas'); off.width = S; off.height = S;
      const ox = off.getContext('2d');
      ox.drawImage(im, 0, 0, S, S);
      const img = ox.getImageData(0, 0, S, S).data;

      // Pass 1: bounding radius of pixels with lum >= 0.14 so seal fills normalized radius 1.0
      let maxR = 0;
      for (let py = 0; py < S; py++) {
        for (let px = 0; px < S; px++) {
          const idx = (py * S + px) * 4;
          const lum = (0.3 * img[idx] + 0.59 * img[idx + 1] + 0.11 * img[idx + 2]) / 255;
          if (lum >= 0.14) {
            const d = Math.hypot(px - half, py - half);
            if (d > maxR) maxR = d;
          }
        }
      }
      if (maxR < 40) maxR = 140;

      // Pass 2: build luminosity CDF
      const cdf = new Float64Array(N);
      let acc = 0;
      for (let i = 0; i < N; i++) {
        const idx = i * 4;
        const lum = (0.3 * img[idx] + 0.59 * img[idx + 1] + 0.11 * img[idx + 2]) / 255;
        const w = lum < 0.14 ? 0 : Math.pow(lum, 1.55);
        acc += w;
        cdf[i] = acc;
      }
      if (acc <= 0) { addFallbackGrains(); return; }

      const targetCount = MOBILE ? 2400 : 4800;
      for (let k = 0; k < targetCount; k++) {
        const rVal = Math.random() * acc;
        let lo = 0, hi = N - 1;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (cdf[mid] < rVal) lo = mid + 1;
          else hi = mid;
        }
        const rawX = lo % S, rawY = (lo / S) | 0;
        const px = rawX + (Math.random() - 0.5) * 0.85;
        const py = rawY + (Math.random() - 0.5) * 0.85;
        const nx = (px - half) / maxR, ny = (py - half) / maxR;
        const rad = Math.hypot(nx, ny);
        const ang = Math.atan2(ny, nx);
        const shard = Math.floor(((ang + Math.PI) / TAU) * 7) % 7;
        const idx = lo * 4;
        const cr = Math.min(255, Math.round(img[idx] * 1.15));
        const cg = Math.min(255, Math.round(img[idx + 1] * 1.15));
        const cb = Math.min(255, Math.round(img[idx + 2] * 1.15));
        grains.push({
          hx: nx, hy: ny, x: nx, y: ny, vx: 0, vy: 0, rad, ang, shard,
          size: 0.9 + Math.random() * 0.95,
          phase: Math.random() * TAU,
          color: `rgb(${cr},${cg},${cb})`,
          arc: false
        });
      }
    } catch (e) {
      addFallbackGrains();
    }
  };
  im.onerror = addFallbackGrains;
  im.src = 'img/seal.webp';

  let w = 0, h = 0, dpr = 1, radius = 90;
  let progress = 0, shattered = false, shatterTime = 0, stopped = false;
  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = Math.round(rect.width * dpr);
    h = Math.round(rect.height * dpr);
    canvas.width = w; canvas.height = h;
    radius = (Math.min(rect.width, rect.height) / 2.2) * 0.45;
  };
  resize();
  addEventListener('resize', resize);

  const shatter = () => {
    if (shattered) return;
    shattered = true; shatterTime = performance.now();
    for (const g of grains) {
      const a = g.ang + (Math.random() - 0.5) * 0.75;
      const spd = (0.9 + g.rad * 1.5 + Math.random() * 2.1) * (g.shard === 0 ? 1.25 : 1.0);
      g.vx = Math.cos(a) * spd - Math.sin(a) * (0.45 + Math.random() * 0.4);
      g.vy = Math.sin(a) * spd + Math.cos(a) * (0.35 + Math.random() * 0.3) - 0.35 * Math.random();
    }
  };

  let last = performance.now();
  const draw = (now) => {
    if (stopped || !canvas.isConnected) { removeEventListener('resize', resize); return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!w) resize();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cssW = w / dpr, cssH = h / dpr;
    ctx.clearRect(0, 0, cssW, cssH);
    const cx = cssW / 2, cy = cssH / 2;
    const t = now * 0.0018;
    const pressScale = shattered ? 1 : (1 - progress * 0.035);
    const fadeOut = shattered ? Math.max(0, 1 - (now - shatterTime) / 1250) : 1;

    if (fadeOut <= 0.01) { stopped = true; removeEventListener('resize', resize); return; }

    ctx.globalCompositeOperation = 'source-over';
    for (const g of grains) {
      if (shattered) {
        g.vx *= 0.985;
        g.vy = g.vy * 0.985 - 0.14 * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
      } else {
        const shardAngle = (g.shard + 0.5) * (TAU / 7) - Math.PI;
        const crackPush = progress * progress * 0.07;
        const jitter = progress * progress * 0.018;
        const idleBreath = Math.sin(t + g.phase) * 0.0035;
        const tx = (g.hx + Math.cos(shardAngle) * crackPush) * pressScale + Math.cos(t * 1.3 + g.phase) * idleBreath + (Math.random() - 0.5) * jitter;
        const ty = (g.hy + Math.sin(shardAngle) * crackPush) * pressScale + Math.sin(t * 1.1 + g.phase) * idleBreath + (Math.random() - 0.5) * jitter;
        g.x += (tx - g.x) * Math.min(1, dt * 16);
        g.y += (ty - g.y) * Math.min(1, dt * 16);
      }

      const sz = g.arc ? (g.arcFrac <= progress ? 1.9 : 1.2) : g.size;
      const a = (g.arc ? (g.arcFrac <= progress ? 0.96 : 0.16) : (0.76 + 0.22 * Math.sin(t * 1.3 + g.phase))) * fadeOut;
      ctx.globalAlpha = Math.min(1, Math.max(0.05, a));
      ctx.fillStyle = g.color;
      ctx.fillRect(cx + g.x * radius - sz * 0.5, cy + g.y * radius - sz * 0.5, sz, sz);
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);

  return {
    setProgress(p) { progress = Math.max(0, Math.min(1, p)); },
    shatter,
    destroy() { stopped = true; removeEventListener('resize', resize); }
  };
}
function armHold(btn) {
  const NEED = RM ? 1 : 1100;
  const sealFx = createSealParticles(q('#seal-fx'));
  let t0 = 0, raf = 0, relaxRaf = 0, done = false, curP = 0;
  const tick = () => {
    const p = Math.min(1, (performance.now() - t0) / NEED);
    curP = p;
    if (sealFx) sealFx.setProgress(p);
    if (Snd.ctx && Snd.lp) Snd.lp.frequency.setTargetAtTime(600 + p * 2000, Snd.ctx.currentTime, 0.05);
    if (p >= 1) {
      done = true;
      btn.classList.remove('pressing');
      btn.classList.add('shattered');
      if (sealFx && !RM) sealFx.shatter();
      Snd.bell(4);
      setTimeout(enter, RM ? 0 : 240);
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  const relax = () => {
    if (done || curP <= 0.005) { curP = 0; if (sealFx) sealFx.setProgress(0); return; }
    curP = Math.max(0, curP - 0.06);
    if (sealFx) sealFx.setProgress(curP);
    relaxRaf = requestAnimationFrame(relax);
  };
  const down = (e) => {
    if (done || btn.disabled) return;
    if (e.cancelable) e.preventDefault();
    cancelAnimationFrame(relaxRaf);
    Snd.init(); if (Snd.ctx) Snd.ctx.resume();
    t0 = performance.now() - curP * NEED;
    btn.classList.add('pressing');
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  };
  const up = () => {
    if (done) return;
    cancelAnimationFrame(raf);
    btn.classList.remove('pressing');
    cancelAnimationFrame(relaxRaf);
    relaxRaf = requestAnimationFrame(relax);
  };
  btn.addEventListener('pointerdown', down); addEventListener('pointerup', up); btn.addEventListener('pointerleave', up); btn.addEventListener('pointercancel', up);
  btn.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) down(e); });
  btn.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') up(); });
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  btn.focus({ preventScroll: true });
}

boot();
}
