// ---------------------------------------------------------------------------
// MOS listening-test configuration.  Edit this file only; index.html reads it.
// ---------------------------------------------------------------------------
window.MOS_CONFIG = {
  // Google Apps Script web-app URL (apps_script/Code.gs 배포 후 받은 /exec 주소).
  // 비워 두면 서버 전송 없이 CSV 다운로드만 제공합니다.
  APPS_SCRIPT_URL: "",

  // Test identifier written into every result row (bump when audio or sentences change).
  // Must also be listed in ALLOWED_TEST_IDS in apps_script/Code.gs.
  TEST_ID: "foley-tta-mos-v2",

  // ---- audio files ---------------------------------------------------------
  // Path of every clip:  audio/<SYSTEM>/<SYSTEM>_<ITEM id><AUDIO_EXT>
  //   e.g. audio/SB-CFM/SB-CFM_1_sequence.wav
  AUDIO_DIR: "audio",
  AUDIO_EXT: ".wav",

  // Folder names under audio/, in the order they appear on every page (top → bottom).
  // Listeners only see "Sound A … F"; these names are never shown on the test page.
  SYSTEMS: ["Original", "AudioLDM2", "MMAudio", "MeanAudio", "TangoFlux", "SB-CFM"],

  // One page per item, shown in this order.  Put the text prompt in "text".
  ITEMS: [
    { id: "1_sequence",          text: "" },
    { id: "2_overlap",           text: "" },
    { id: "3_repetition",        text: "" },
    { id: "4_seq_overlap",       text: "" },
    { id: "5_seq_rep",           text: "" },
    { id: "6_overlap_rep",       text: "" },
    { id: "7_seq_overlap_rep",   text: "" }
  ],

  // Volume-calibration clip shown before the test.
  CALIBRATION: { system: "Original", item: "1_sequence" },

  // Used only for the "estimated time" shown on the intro page.
  CLIP_SECONDS: 10,

  // false = fixed order above (requested).  true = randomize per listener.
  SHUFFLE_REQUESTS: false,
  SHUFFLE_SYSTEMS: false,

  // Rating buttons stay disabled until the clip has actually been played (≥ 90 % of its length).
  REQUIRE_FULL_PLAY: true,

  // Contact shown in the footer.
  CONTACT_EMAIL: "jjj333@chosun.ac.kr",
  AFFILIATION: "Chosun University · Department of Computer Engineering",

  // Rating axes.  Five-point absolute category rating (ACR), ITU-T P.800 labels.
  AXES: [
    {
      key: "OVL",
      ko: { name: "전반적 품질 (OVL)", q: "이 소리는 녹음된 실제 소리로서 얼마나 자연스럽고 깨끗합니까? 요청 문장은 고려하지 마세요.",
            labels: ["1 · 나쁨", "2 · 부족", "3 · 보통", "4 · 좋음", "5 · 매우 좋음"] },
      en: { name: "Overall quality (OVL)", q: "How natural and clean is this sound as a recording? Ignore the text request.",
            labels: ["1 · Bad", "2 · Poor", "3 · Fair", "4 · Good", "5 · Excellent"] }
    },
    {
      key: "REL",
      ko: { name: "요청 일치도 (REL)", q: "이 소리는 요청 문장과 얼마나 일치합니까? 요청된 소리가 모두 들리는지, 그리고 사건의 순서·겹침·반복 횟수가 문장과 맞는지 판단하세요.",
            labels: ["1 · 전혀 불일치", "2 · 대부분 불일치", "3 · 일부 일치", "4 · 대부분 일치", "5 · 완전히 일치"] },
      en: { name: "Relevance to text (REL)", q: "How well does this sound match the request? Judge whether every requested sound is present and whether the order, overlap, and number of repetitions match the text.",
            labels: ["1 · Not at all", "2 · Mostly not", "3 · Partly", "4 · Mostly", "5 · Completely"] }
    }
  ]
};
