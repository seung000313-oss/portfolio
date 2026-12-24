# portfolio
이승현 포트폴리오

- 사이트: https://seung000313-oss.github.io/portfolio/
- KATRI 지원용 화면: https://seung000313-oss.github.io/portfolio/?job=katri
- 이력서형 화면: https://seung000313-oss.github.io/portfolio/resume.html
- 3D 지도 화면: https://seung000313-oss.github.io/portfolio/world/

활동 내용은 `data.js`에서 수정한다. 활동 사진은 `assets/photos/`에 넣고 항목에 `img`를 지정한다.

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
