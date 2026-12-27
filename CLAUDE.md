# 작업 기억

## 3D 조형물을 고칠 때 쓰는 용어
| 용어 | 뜻 |
|---|---|
| Silhouette readability (실루엣 가독성) | 멀리서도 물체의 형태와 윤곽이 뚜렷한지 |
| Edge definition / bevel (모서리 선명도·베벨) | 경계가 흐릿하거나 지나치게 각진 부분을 정리 |
| Mesh fidelity / topology (메시 정밀도·토폴로지) | 실제 입체 형상과 면 구조의 완성도 |
| Surface detail / normal mapping (표면 디테일·노멀 맵) | 표면의 요철, 문양, 미세한 질감 표현 |
| Material separation (재질 분리) | 나무·금속·벽돌처럼 서로 다른 면이 명확히 구분되는지 |
| Contact shadows / ambient occlusion (접촉 그림자·AO) | 물체 사이의 틈과 접합부에 깊이감 부여 |
| LOD / texel density (거리별 디테일·텍스처 밀도) | 원거리에서도 형태 유지, 가까이서는 질감 선명도 확보 |

기본 지시: 실루엣 가독성과 경계부 edge definition을 강화하고, 적절한 bevel과 접촉 그림자로 구조 분리감을 살려라. 근거리에서 mesh fidelity 및 표면 디테일을 높이되 LOD를 유지하라.

참고: Unreal 모델링 도구, Blender 베벨

## 이 저장소에서 쓰는 곳
- 베벨과 재질: `world/app/kit.js`의 `Kit.box`, `Kit.mat`
- 건물 입체 부재와 풀의 거리별 표시: `world/app/detail.js`
- 장소별 상세 건축: `world/app/sites.js`
- 검사: `node --test world/tests/*.test.mjs`

## `/식추 {식당명}` (식당 추가)
사용자가 `/식추 식당명`을 쓰면 묻지 않고 아래를 끝까지 한 뒤 `main`에 푸시한다. 괄호 안의 말은 위치 단서다. 같은 이름이 여럿이고 단서로 가릴 수 없을 때만 묻는다.
1. 네이버 지도에서 주소, 좌표, 업종, 공개된 메뉴 이름을 확인한다. 메뉴가 적으면 방문 후기에서 확인하고, 확인하지 못한 메뉴는 넣지 않는다. 전화번호와 가격은 저장소에 적지 않는다.
2. 자리는 `world/geo/<지역>/extra.json`의 `shop`과 `world/tools/extra.py`에 함께 넣는다. 마지막 칸은 카카오맵 번호이고, 모르면 비운다.
3. 메뉴 네 가지를 `world/core/menu.mjs`의 `OWN`에 넣고 `SHOPS`를 1 늘린다. 업종이 새로우면 `KIND`에 더한다.
4. 음식이 메뉴와 다른 모양으로 나오면 `world/app/diner.js`의 `dish`에 모양을 더한다.
5. `docs/GAME.md`의 가게 수와 `docs/CREDITS.md`의 가게 이름을 고친다.
6. 단위 검사를 돌리고, 가게로 이동해 주문하고 먹는 화면을 직접 본다.
7. 커밋하고 `main`에 푸시한 뒤 공개 사이트의 파일이 같은지 확인한다. 위치, 메뉴, 영업시간을 짧게 알린다.
