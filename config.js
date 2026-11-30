// ---------------------------------------------------------------------------
// MOS listening-test configuration.  Edit this file only; index.html reads it.
// ---------------------------------------------------------------------------
window.MOS_CONFIG = {
  // Google Apps Script web-app URL (apps_script/Code.gs 배포 후 받은 /exec 주소).
  // 비워 두면 서버 전송 없이 CSV 다운로드만 제공합니다.
  APPS_SCRIPT_URL: "",

  // Manifest written by tools/build_stimuli.py
  MANIFEST_URL: "stimuli/stimuli.json",

  // Test identifier written into every result row (bump when stimuli change).
  TEST_ID: "foley-tta-mos-v1",

  // Rating buttons stay disabled until the clip has been played to the end once.
  REQUIRE_FULL_PLAY: true,

  // Randomize request order and the A/B/C... order of systems inside each request.
  SHUFFLE_REQUESTS: true,
  SHUFFLE_SYSTEMS: true,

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
      ko: { name: "요청 일치도 (REL)", q: "이 소리는 요청 문장과 얼마나 일치합니까? 소리 종류, 사건의 순서·겹침·반복 횟수, 그리고 세기·크기·밝기·잔향 같은 속성을 모두 고려하세요.",
            labels: ["1 · 전혀 불일치", "2 · 대부분 불일치", "3 · 일부 일치", "4 · 대부분 일치", "5 · 완전히 일치"] },
      en: { name: "Relevance to text (REL)", q: "How well does this sound match the request? Consider the sound sources, the order / overlap / count of events, and attributes such as attack, size, brightness, and reverberation.",
            labels: ["1 · Not at all", "2 · Mostly not", "3 · Partly", "4 · Mostly", "5 · Completely"] }
    }
  ]
};
