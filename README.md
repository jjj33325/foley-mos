# Foley TTA — MOS listening test

텍스트 기반 Foley 생성 논문의 주관 평가(MOS) 페이지입니다. GitHub Pages 정적 사이트이고, 결과는 Google Apps Script를 거쳐 Google Sheet에 저장합니다.

- **평가 페이지 (참가자용):** https://jjj33325.github.io/foley-mos/
- **점검 페이지 (연구자용, 시스템 이름이 보이므로 참가자에게 보내지 말 것):** https://jjj33325.github.io/foley-mos/check.html

## 구성
- 7문항(조합 유형 7종), 문항마다 요청 문장과 소리 6개(A–F)를 제시합니다.
- 요청 문장은 국문을 크게, 그 아래에 모델에 실제로 입력한 영문 프롬프트를 작게 표시합니다.
- Table 9 그룹: 1–3번 문항은 Eval1(single type), 4–7번 문항은 Eval2(combined)입니다(`config.js`의 `group`).
- 6개 소리는 위에서부터 `Original → AudioLDM2 → MMAudio → MeanAudio → TangoFlux → SB-CFM` 순서로 모든 문항에서 고정입니다(`config.js`의 `SYSTEMS` 순서).
- 참가자에게는 "소리 A–F"만 보이고 시스템 이름은 보이지 않습니다.
- 평가 축은 OVL(전반 품질)과 REL(문장 일치도: 소리 유무, 순서·겹침·반복 횟수)이며, 둘 다 5점 척도입니다.

## 올릴 파일

```
foley-mos/
├── config.js                 ← ITEMS[].ko / .en / .group (입력 완료)
└── audio/
    ├── Original/   Original_1_sequence.wav … Original_7_seq_overlap_rep.wav
    ├── AudioLDM2/  AudioLDM2_1_sequence.wav …
    ├── MMAudio/    MMAudio_1_sequence.wav …
    ├── MeanAudio/  MeanAudio_1_sequence.wav …
    ├── TangoFlux/  TangoFlux_1_sequence.wav …
    └── SB-CFM/     SB-CFM_1_sequence.wav …
```

파일 경로 규칙은 `audio/<시스템>/<시스템>_<문항 id>.wav`이고, 폴더·파일 이름은 대소문자까지 정확히 일치해야 합니다(GitHub Pages는 대소문자를 구분합니다).
- 문항 id: `1_sequence`, `2_overlap`, `3_repetition`, `4_seq_overlap`, `5_seq_rep`, `6_overlap_rep`, `7_seq_overlap_rep`
- 확장자가 `.wav`가 아니면 `config.js`의 `AUDIO_EXT`를 바꾸면 됩니다.

### (권장) 라우드니스 정규화
시스템마다 출력 크기가 다르면 큰 소리가 더 좋게 들리는 편향이 생깁니다. 원본을 `raw_audio/`에 같은 구조로 두고 다음을 실행하세요.

```bash
pip install soundfile pyloudnorm numpy
python tools/normalize_audio.py --in raw_audio --out audio      # -23 LUFS, 피크 -1 dBFS 상한
```
gain만 바꾸며 샘플레이트·채널·길이는 그대로 둡니다. `raw_audio/`는 `.gitignore`에 들어 있어 올라가지 않습니다.

### 업로드 확인
1. GitHub 웹에서 `Add file → Upload files`로 `audio/` 폴더를 끌어다 놓고 Commit합니다. 또는 `git add audio config.js && git commit && git push`로 올립니다.
2. 1–2분 뒤 `check.html`을 열어 "정상 42, 없음/오류 0, 빈 문장 0"인지 확인합니다.

## 결과 수집 (Google Sheet) — 한 번만 설정
1. [sheets.new](https://sheets.new)로 빈 Google Sheet를 만듭니다(이름 예: `Foley MOS results`).
2. 메뉴 **확장 프로그램 → Apps Script**를 열고, 기본 `Code.gs` 내용을 지운 뒤 `apps_script/Code.gs` 전체를 붙여넣고 저장합니다.
3. **배포 → 새 배포** → 톱니바퀴에서 **웹 앱** 선택 → 실행: **나** / 액세스 권한: **모든 사용자** → 배포합니다. 권한 승인 화면에서 "고급 → (안전하지 않음)으로 이동"을 누릅니다. 본인이 만든 스크립트라서 나오는 경고입니다.
4. `https://script.google.com/macros/s/…/exec` 주소를 복사해 `config.js`의 `APPS_SCRIPT_URL`에 넣습니다.

시트 동작:
- 참가자가 제출할 때마다 `foley-tta-mos-v3` 탭에 한 클립당 1행(1인 42행)이 쌓입니다. 기존 행은 덮어쓰지 않습니다.
- 제출 때마다 `Table9` 탭이 다시 계산됩니다. 내용은 Table 9 형식(Eval1/Eval2 × OVL/REL, mean ± 95% CI), 완료 청취자 수, LaTeX 행, 셀별 N·SD입니다. 시트 메뉴 **MOS → Table 9 갱신**으로 직접 다시 계산할 수도 있습니다.
- 집계 규칙:
  - 42개 클립을 모두 평가한 세션만 포함합니다.
  - 같은 세션이 다시 제출하면 마지막 값만 씁니다.
  - CI는 평가값 단위 t-구간입니다: t(0.975, N−1) · SD / √N. 30명이면 N = Eval1 90, Eval2 120입니다.

## 분석
```bash
python tools/analyze_mos.py results/*.csv --target SB-CFM
```
시트에서 **파일 → 다운로드 → CSV**로 `foley-tta-mos-v3` 탭을 받아 넣으면 됩니다.

출력:
- Table 9: 시트 `Table9` 탭과 같은 규칙이라 교차검증용입니다. LaTeX 행 포함.
- 시스템별 N, 평균 ± SD, 청취자 단위 cluster bootstrap 95% CI(청취자 내 상관을 고려한 보수적 구간, 참고용)
- 조합 유형별 평균
- SB-CFM 대 나머지 시스템의 Wilcoxon signed-rank 검정(청취자×문항 쌍, Holm 보정)

## 설계와 한계
| 항목 | 선택 | 비고 |
|---|---|---|
| 척도 | 5점 ACR | [ITU-T P.800](https://www.itu.int/rec/T-REC-P.800-199608-I) |
| 참가자 정보 | 자동 발급 무작위 ID, 오디오 경력·청취 장치만 수집 | 이름·연령 미수집 |
| 재생 강제 | 실제 재생 시간이 90% 이상일 때만 점수 활성화 | 끝으로 건너뛰어도 활성화되지 않음 |
| 순서 | 문항·소리 순서 고정 | `SHUFFLE_*`를 `true`로 바꾸면 청취자별 무작위 |
| 블라인드 | 화면에는 A–F만 표시, 오디오 우클릭 메뉴 차단 | 아래 한계 참고 |

**한계 (논문에 적을 때 고려할 것):**
- **고정 순서:** 매 문항 A가 원본이라는 것을 청취자가 몇 문항 만에 학습할 수 있고, 위치에 따른 순서 효과가 시스템 효과와 섞입니다.
- **파일 이름 노출:** 파일 이름에 시스템명이 들어 있어서 개발자 도구나 공개 저장소를 열면 확인할 수 있습니다. 일반 참가자가 화면에서 볼 수는 없습니다.
