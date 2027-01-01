# portfolio
이승현 포트폴리오

- 사이트: https://seung000313-oss.github.io/portfolio/
- KATRI 지원용 화면: https://seung000313-oss.github.io/portfolio/?job=katri
- 이력서형 화면: https://seung000313-oss.github.io/portfolio/resume.html
- 3D 지도 화면: https://seung000313-oss.github.io/portfolio/world/

활동 내용은 `data.js`에서 수정한다. 활동 사진은 `assets/photos/`에 넣고 항목에 `img`를 지정한다.

## 다른 사이트 주소

| 사이트 | 내용 | 주소 |
|---|---|---|
| 학습 게임 마을 | 체험형 학습 게임 포털(이 저장소 `games/`) | https://seung000313-oss.github.io/portfolio/games/ |
| 산업안전시뮬레이터 | 산업안전 학습 게임 | https://seung000313-oss.github.io/safety-sim/ |
| 한국사 복구반 | 한국사능력검정시험 심화 학습 게임 | https://seung000313-oss.github.io/history-sim/ |
| 투자 복기실 | 투자 장부와 훈련장 | https://seung000313-oss.github.io/stock-sim/ |
| 자비스 작업실 | AI 활용 실전 교재 1~3권을 프로젝트 19개로 체험하는 학습 게임(Opus 5.6·GPT-6.3 Astra 특별편 포함, 2026-12-29 기준) | https://seung000313-oss.github.io/aiedu/ |
| 시그니처 나인 | 야구 게임 | https://seung000313-oss.github.io/Bb/ |
| 시그니처 나인 PC판 | 야구 게임 PC 화면 | https://seung000313-oss.github.io/Bb/pc.html |
| 시그니처 스포츠 | 스포츠 게임 모음 | https://seung000313-oss.github.io/Bb/sports/ |
| 시그니처 파이브 | 농구 게임 | https://seung000313-oss.github.io/Bb/sports/five/ |
| 시그니처 일레븐 | 축구 게임 | https://seung000313-oss.github.io/Bb/sports/eleven/ |

## 학습 게임 마을(`games/`)

지도 위 건물을 누르면 각 게임으로 간다. 게임을 더할 때는 `games/games.json`의 `games` 목록에 한 덩어리를 추가한다. `building`은 `factory`, `palace`, `exchange`, `arcade`, `lab`, `library`, `tower`, `house` 중 하나다. 이 포털을 홈 화면에 추가하면 같은 사이트(seung000313-oss.github.io)의 게임이 포털 창 안에서 열린다.

## 홀로그램 작업대

`hologram/`은 웹캠에 손을 비춰 3D 물체를 분해하고 결합하고 돌리는 화면이다. 빌드 없이 정적 파일로 동작한다. 카메라 영상은 브라우저 안에서만 처리하고 저장하거나 보내지 않는다.

시작 화면에는 3D 고리 메뉴만 나온다. 편 손을 옆으로 휘둘러 넘기고, 엄지와 검지로 집어 연다. 마우스는 끌기와 누르기, 키보드는 화살표와 Enter, Esc를 쓴다.

| 손동작 | 결과 | 마우스·키보드 |
|---|---|---|
| 손 펴기, 빈 곳에서 주먹 쥐기 | 분해, 결합 | 스페이스 |
| 결합된 물체 앞에서 주먹 쥐기 | 메뉴로 돌아가기 | Esc |
| 검지를 펴고 움직이기, 집고 움직이기 | 물체 회전 | 끌기 |
| 두 손으로 집고 벌리기, 비틀기 | 물체 크기, 기울기 | 휠(크기) |
| 브이, 세 손가락, 엄지 세우기 | 다음 물체, 재질 바꾸기, 처음 위치 | |
| 분해된 부품을 집거나 온 손으로 쥐기 | 그 부품만 옮기기. 손을 내밀면 앞으로 오고 손목을 비틀면 돈다 | 끌기 |
| 부품을 살짝 집었다 놓기 | 앞으로 꺼내 보기. 다시 하면 돌아간다 | 누르기 |
| 부품을 검지로 짚고 움직이기 | 그 부품만 회전 | 오른쪽 단추로 끌기 |
| 부품을 두 손으로 집기 | 그 부품만 크기와 회전 | 부품 위에서 휠 |
| 부품을 제자리 가까이 놓기 | 그 부품만 결합 | 끌어다 놓기 |

- 물체는 `hologram/models.js`의 `OBJECTS`에 더한다. 부품마다 이름과 분해 방향을 적으면 고리 메뉴에 자동으로 나온다.
- '내 프로그램'을 열면 다른 저장소에서 만든 프로그램 아이콘이 공중에 뜬다. 그림을 색 조각으로 나누고 안쪽 조각일수록 앞으로 세워 입체로 만든다. 아이콘을 집거나 누르거나 "자비스, 시그니처 나인 시작"이라고 말하면 그 게임으로 들어간다. 아이콘과 주소는 `hologram/icons.js`의 `ICONS`에 더한다.
- 시그니처 나인은 3D 야구장에서 몸으로 한다. 3이닝이며 공은 실제보다 2.5배 느리게 온다. 카메라가 없으면 마우스로 한다. 규칙과 판정은 `hologram/ball.mjs`, 경기장은 `hologram/nine.js`에 있다.
  - 투구: 한 손으로 겨누고 다른 손으로 던진다. 팔 각도로 오버핸드, 스리쿼터, 사이드암, 언더핸드를 가르고 구속과 꺾임을 다르게 준다. 고개를 아래로 까딱이면 다음 구종, 위로 들면 이전 구종이다.
  - 타격: 두 손을 모아 휘두른다. 좌타와 우타는 단추나 말로 고르거나, 두 손을 한쪽 어깨에 모으고 서서 고른다.
  - 선수 모델과 유니폼은 같은 사이트의 시그니처 나인(`/Bb/engine/`)에서 불러오고 이 저장소에는 복사하지 않는다. 열리지 않으면 선으로 그린 사람이 나온다. 원래 게임의 선수, 육성, 저장 기록은 가져오지 않는다.
- 나머지 게임은 원래 화면을 홀로그램 창에 띄우고 손으로 누르고 넘긴다. 화학 골목 오락실은 새 창에서 열린다.
- 메뉴의 '사진을 3D로'에서 GLB와 그림을 열 수 있다. 사진은 물체를 누르면 오려 내고 깊이를 재어 입체로 세운다. 단색 그림은 아이콘처럼 색 조각으로 나눈다. 부품이 나뉜 GLB는 그대로 쓰고, 한 덩어리 파일은 8조각으로 나눈다.
- '실시간 스캔'은 작은 화면의 네모 안에 있는 물체 하나만 입체로 띄운다. 사람(머리, 피부, 옷)과 물체보다 훨씬 뒤에 있는 것은 뺀다. 손을 펴거나 '이 모습으로 굳히기'를 누르면 8조각으로 분해할 수 있다. 뒷면은 카메라에 보이지 않아 짐작으로 채운다.
- 설정에서 부품 이름, 소리 대답, 시작할 때 카메라와 음성 켜기를 바꾼다. 앱으로 설치하면 윈도우에 로그인할 때 자동으로 띄울 수 있다.
- 실시간 스캔은 WebGPU가 되는 그래픽카드를 쓰고, 안 되면 CPU로 느리게 돈다. 모델은 `hologram/lib/depth/`에 있다. 깊이는 Depth Anything V2 Small(Apache-2.0), 오려 내기는 MediaPipe MagicTouch, 사람 찾기는 MediaPipe Selfie Multiclass(둘 다 Apache-2.0)를 ONNX로 바꾼 것, 실행은 ONNX Runtime Web(MIT)이다.
- 스캔한 물체에는 사진 색을 입히지 않는다. 속이 비치는 격자로 그리고, 사진에서는 윤곽선만 뽑아 쓴다. 격자·교차점·테두리 빛·뒷면·윤곽선의 세기는 `hologram/main.js`의 `fx`에서, 격자 촘촘함은 `net`에서 바꾼다.
- 홀로그램은 표면의 삼각 그물, 점구름, 윤곽선, 앞뒤 색 차이를 겹쳐 그린다. 둘레의 돔과 바닥은 `stage`와 `base`다.
- 페이지의 외부 연결은 `index.html`의 보안 정책(CSP)으로 막았다. 손 인식 라이브러리가 보내는 사용 기록도 나가지 않는다.
- 마이크 단추를 누르고 "자비스, 엔진 분해해 줘"처럼 이름을 부르면 말로 움직인다. 대답한 뒤 8초 동안은 이름을 다시 부르지 않아도 된다. 명령은 `hologram/command.mjs`에 더한다.
- 목소리는 브라우저 안에서 글자로 바꾸고 저장하거나 보내지 않는다. 대답은 컴퓨터에 설치된 한국어 목소리로 읽고, 없으면 글자로만 보인다. 인식 모델은 `hologram/lib/voice/`의 k2-fsa 한국어 Zipformer(Apache-2.0), 말소리 구간 찾기는 Silero VAD(MIT)다.
- 손 인식은 MediaPipe Hand Landmarker, 몸 인식은 MediaPipe Pose Landmarker Lite(둘 다 Apache-2.0)를 `hologram/lib/hand/`에 넣어 쓴다.
- 카메라는 https 주소나 localhost에서만 켜진다.

```
python3 -m http.server            # 저장소 폴더에서 실행하고 http://localhost:8000/hologram/ 을 연다
node --test hologram/tests/*.test.mjs
```

## 3D 지도 화면

`world/`는 서울·하남·평택을 실제 지도 자료로 만든 화면이다. 빌드 없이 정적 파일로 동작한다. 거점과 활동의 연결은 `world/core/stops.mjs`에서 고친다. 자세한 내용은 `world/docs/GAME.md`에 있다.

```
python3 -m http.server            # 저장소 폴더에서 실행하고 /world/ 를 연다
node --test world/tests/*.test.mjs
```

## 오픈월드 포트폴리오 프로젝트 목록

- [사이트 서랍 프로젝트 데이터](site-shelf.json): 공개용으로 가공한 39개 항목(게시 사이트 36개 + 본게임 3개)
- [연동 안내](SITE-SHELF.md): 카테고리·프로젝트 노드·공개 범위 및 사용 방법
- [원본 사이트 서랍](https://my-site-shelf.seung000313.chatgpt.site/#site-map) (본인 전용)
