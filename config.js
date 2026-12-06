// ---------------------------------------------------------------------------
// MOS listening-test configuration.  Edit this file only; index.html reads it.
// ---------------------------------------------------------------------------
window.MOS_CONFIG = {
  // Google Apps Script web-app URL (apps_script/Code.gs 배포 후 받은 /exec 주소).
  // 비워 두면 서버 전송 없이 CSV 다운로드만 제공합니다.
  APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbxTymIXKC-4GT00MaR2FoTQPoyRCByEz5tGbJkhBryJuZWxHQ1xJirpkk6i1Zt2_J3Jvw/exec",

  // Test identifier written into every result row (bump when audio or sentences change).
  // Must also be listed in ALLOWED_TEST_IDS in apps_script/Code.gs.
  TEST_ID: "foley-tta-mos-v4",

  // ---- audio files ---------------------------------------------------------
  // Path of every clip:  audio/<SYSTEM>/<SYSTEM>_<ITEM id><AUDIO_EXT>
  //   e.g. audio/SB-CFM/SB-CFM_1_sequence.wav
  AUDIO_DIR: "audio",
  AUDIO_EXT: ".wav",

  // Folder names under audio/, in the order they appear on every page (top → bottom).
  // Model names are never shown on the test page.
  SYSTEMS: ["Original", "AudioLDM2", "MMAudio", "MeanAudio", "TangoFlux", "SB-CFM"],

  // Shown at the top as "A · 원본 (Reference)" for listening only — NOT rated.
  // The remaining systems are rated, labelled B, C, D, E, F in the SYSTEMS order above.
  REFERENCE: "Original",

  // One page per item, shown in this order.
  //   ko    : main sentence shown to listeners (large)
  //   en    : the prompt actually given to the models (shown small underneath)
  //   group : column group of Table 9 — "Eval1" (single type) or "Eval2" (combined)
  ITEMS: [
    { id: "1_sequence", group: "Eval1",
      ko: "열쇠 꾸러미를 든 누군가가 열쇠를 짤랑이며 잠긴 문을 열고 들어와, 실내등 스위치를 한 번 켠다.",
      en: "Small keys jingle, then a door is unlocked and opened, then a light switch clicks once." },
    { id: "2_overlap", group: "Eval1",
      ko: "조용한 사무실. 가까운 곳에서 마우스를 딸깍이는 소리가 들리고, 동시에 먼 곳에서 키보드를 빠르게 치는 소리가 작게 이어진다.",
      en: "Fast keyboard typing continues quietly in the background, while a computer mouse clicks up close." },
    { id: "3_repetition", group: "Eval1",
      ko: "누군가 문 앞에 서서 나무로 된 문을 일정한 간격으로 세 번 노크한다.",
      en: "Someone knocks on a door three times." },
    { id: "4_seq_overlap", group: "Eval2",
      ko: "누군가 빠르게 뛰다가 무언가에 쿵 부딪힌다. 부딪힘과 거의 동시에 유리잔이 바닥에 떨어져 깨진다.",
      en: "Fast running footsteps, then a loud thud as a glass shatters at the same moment." },
    { id: "5_seq_rep", group: "Eval2",
      ko: "여자가 재채기를 두 번 한 뒤, 입고 있는 옷의 지퍼를 빠르게 올린다.",
      en: "A woman sneezes twice, then a zipper is zipped up quickly." },
    { id: "6_overlap_rep", group: "Eval2",
      ko: "수도꼭지에서 물이 잔잔하게 계속 흐르는 동안, 숟가락으로 유리컵을 톡톡톡 세 번 일정하게 두드린다.",
      en: "Water runs from a faucet in the background, while someone taps a cup with a spoon three times." },
    { id: "7_seq_overlap_rep", group: "Eval2",
      ko: "남자가 걸어가는 발소리가 계속 이어지는 가운데, 우산을 펼치고, 이어서 동전을 두 번 짤랑 흔든다.",
      en: "Footsteps continue in the background; over them, an umbrella is opened, then coins jingle twice." }
  ],

  // Volume-calibration clip shown before the test.
  CALIBRATION: { system: "Original", item: "1_sequence" },

  // Used only for the "estimated time" shown on the intro page.
  CLIP_SECONDS: 5,

  // false = fixed order above (requested).  true = randomize per listener.
  SHUFFLE_REQUESTS: false,
  SHUFFLE_SYSTEMS: false,

  // Rating buttons stay disabled until the clip has actually been played (≥ 90 % of its length).
  REQUIRE_FULL_PLAY: true,

  // Contact shown in the footer.
  CONTACT_EMAIL: "jjj333@chosun.ac.kr",
  AFFILIATION: "Chosun University · Department of Computer Engineering",

  // Rating axes.  Five-point absolute category rating (ACR), ITU-T P.800 labels.
  // key (OVL / REL) is what the Sheet and CSV columns are called; listeners only see name / short.
  AXES: [
    {
      key: "OVL",
      ko: { name: "음질", short: "음질", q: "이 소리는 녹음된 실제 소리로서 얼마나 자연스럽고 깨끗합니까? 요청 문장은 고려하지 마세요.",
            labels: ["1 · 나쁨", "2 · 부족", "3 · 보통", "4 · 좋음", "5 · 매우 좋음"] },
      en: { name: "Sound quality", short: "Quality", q: "How natural and clean is this sound as a recording? Ignore the text request.",
            labels: ["1 · Bad", "2 · Poor", "3 · Fair", "4 · Good", "5 · Excellent"] }
    },
    {
      key: "REL",
      ko: { name: "문장 정확도", short: "문장 정확도", q: "이 소리는 요청 문장과 얼마나 일치합니까? 요청된 소리가 모두 들리는지, 그리고 사건의 순서·겹침·반복 횟수가 문장과 맞는지 판단하세요.",
            labels: ["1 · 전혀 불일치", "2 · 대부분 불일치", "3 · 일부 일치", "4 · 대부분 일치", "5 · 완전히 일치"] },
      en: { name: "Text accuracy", short: "Text accuracy", q: "How well does this sound match the request? Judge whether every requested sound is present and whether the order, overlap, and number of repetitions match the text.",
            labels: ["1 · Not at all", "2 · Mostly not", "3 · Partly", "4 · Mostly", "5 · Completely"] }
    }
  ]
};
