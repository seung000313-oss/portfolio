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
