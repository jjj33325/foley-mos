# Foley TTA — MOS listening test

텍스트 기반 Foley 생성 논문(*Text-Driven Compositional Foley Sound Generation With Measured-Attribute Captions and Conditional Flow Matching*)의 주관 평가(MOS) 페이지입니다.
GitHub Pages 정적 사이트 + Google Apps Script(→ Google Sheet) 수집 구조입니다.

**Test page:** https://jjj33325.github.io/foley-mos/

## 구조

```
index.html              평가 페이지 (KO/EN, 블라인드, 무작위 순서, 끝까지 재생해야 점수 활성화, 이어하기)
config.js               설정: Apps Script URL, 평가 축(OVL/REL), TEST_ID
stimuli/                build_stimuli.py가 생성 (익명 파일명 .wav + stimuli.json)
apps_script/Code.gs     결과 수집용 Apps Script
tools/build_stimuli.py  음원 → 평가 자극 (모노·44.1 kHz·5 s·-23 LUFS·익명화)
tools/analyze_mos.py    결과 CSV → MOS 표, 95% CI, Wilcoxon(Holm)
private/                시스템 매핑 키 (gitignore — 절대 커밋 금지)
```

## 1. 음원 준비

```
raw/<system>/<rid>.wav      # system 폴더명 예: reference, foleybridge, mmaudio, tangoflux, audioldm2, meanaudio_id
mos_requests.csv            # columns: rid,type,text[,practice]   type ∈ single|sequential|overlap|repeated
```

`rid`·`text`는 FoleyComp test split의 요청 그대로 사용합니다. 모든 시스템은 같은 요청·같은 seed로 생성합니다.

## 2. 자극 빌드

```bash
pip install soundfile pyloudnorm scipy numpy
python tools/build_stimuli.py --requests mos_requests.csv --raw raw \
  --systems reference,foleybridge,mmaudio,tangoflux,audioldm2,meanaudio_id \
  --sample-per-type 4 --practice 1 --seed 0 --site . --key private/system_key.json
```

- `--sample-per-type 4`: 조합 유형별 4개씩 층화 추출 → 본 평가 16문항, 연습 1문항(본 평가와 겹치지 않음)
- 모든 클립: 모노 다운믹스, 44.1 kHz 리샘플, 5.0 s로 자르기/패딩, ITU-R BS.1770 적분 라우드니스 −23 LUFS, 샘플 피크 −1 dBFS 상한(초과 시 라우드니스를 낮추고 경고 출력)
- 파일명은 `sha256(salt|system|rid)` 16자리, manifest에는 `S1…Sn` 코드만 기록 → 매핑은 `private/system_key.json`에만 존재

## 3. 수집 서버 (Google Sheet)

1. 빈 Google Sheet → 확장 프로그램 → Apps Script → `apps_script/Code.gs` 붙여넣기 → 저장
2. 배포 → 새 배포 → 웹 앱 / 실행: 나 / 액세스: 모든 사용자 → `/exec` URL 복사
3. `config.js`의 `APPS_SCRIPT_URL`에 붙여넣기. 비워두면 참가자가 CSV를 내려받아 이메일로 보내는 방식만 동작합니다.

## 4. GitHub Pages 배포

```bash
git init && git add . && git commit -m "MOS listening test" && git branch -M main
gh repo create JJJ33325/foley-mos --public --source=. --push
gh api -X POST repos/JJJ33325/foley-mos/pages -f "source[branch]=main" -f "source[path]=/"
```

(`gh` 없이: github.com에서 `foley-mos` 저장소 생성 → push → Settings → Pages → Branch `main` / root)

## 5. 분석

```bash
python tools/analyze_mos.py results/*.csv --key private/system_key.json --target foleybridge
# 선택: --min-ref 3.0  (reference REL 평균 3.0 미만 청취자 제외; 사용 시 논문에 기준 명시)
```

출력: 시스템별 N, 평균 ± SD, 청취자 단위 cluster bootstrap 95% CI, 조합 유형별 평균, target 대비 Wilcoxon signed-rank(청취자×요청 쌍, Holm 보정).

## 설계 근거

| 항목 | 선택 | 근거 |
|---|---|---|
| 척도 | 5점 ACR, Bad–Excellent | [ITU-T P.800](https://www.itu.int/rec/T-REC-P.800-199608-I) |
| 평가 축 | OVL(전반 품질), REL(텍스트 일치도) | AudioLDM·Make-An-Audio·TangoFlux 등 TTA 주관평가 관례 |
| 라우드니스 | −23 LUFS 정규화 | [ITU-R BS.1770](https://www.itu.int/rec/R-REC-BS.1770), [EBU R128](https://tech.ebu.ch/publications/r128) |
| 블라인드 | 익명 파일명 + S코드, 시스템명 비공개 | 라벨 편향 방지 |
| 순서 | 청취자별 seed로 문항·시스템 순서 무작위 | 순서 효과 상쇄 |
| 재생 강제 | 실제 재생 시간 ≥ 90%일 때만 점수 활성화 (끝으로 seek해도 해제 안 됨) | 미청취 평가 방지 |
| Hidden reference | `reference`(원 녹음)를 같은 조건으로 포함 | 상한 기준, 청취자 선별 기준 |
