// 들은 말을 명령으로 바꾼다. 화면과 무관해 node로 검사할 수 있다.
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆ-ㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅐㅓㅐㅕㅖㅗㅘㅙㅙㅛㅜㅝㅙㅟㅠㅡㅢㅣ', JONG = '-ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
// 소리가 같은 ㅐ와 ㅔ는 한 글자로 본다
export const jamo = s => [...s].map(c => { const k = c.charCodeAt(0) - 0xac00; return k < 0 || k > 11171 ? (/[\da-z]/i.test(c) ? c.toLowerCase() : '') : CHO[k / 588 | 0] + JUNG[(k % 588) / 28 | 0] + JONG[k % 28]; }).join('').replace(/-/g, '');
// 긴 말 안에서 낱말과 가장 비슷한 자리의 차이. free가 거짓이면 전체끼리 잰다
export function apart(word, text, free = true) {
  let row = Array.from({ length: text.length + 1 }, (_, i) => free ? 0 : i);
  for (let i = 1; i <= word.length; i++) { const next = [i]; for (let j = 1; j <= text.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + +(word[i - 1] !== text[j - 1])); row = next; }
  return free ? Math.min(...row) : row.at(-1);
}
const NAME = jamo('자비스'), near = (w, t, most) => apart(jamo(w), t) <= most;

// 이름을 부르고 시작했는지. loose는 이름이 뭉개졌지만 뒤가 분명한 명령이면 받아들일 수 있다는 뜻
export function wake(text) {
  const w = text.replace(/[.,?!]/g, ' ').trim().split(/\s+/).filter(Boolean); let best = null;
  for (let n = 1; n <= Math.min(2, w.length); n++) { const d = apart(NAME, jamo(w.slice(0, n).join('')), false); if (d <= 1 && (!best || d < best.d)) best = { d, rest: w.slice(n).join(' ') }; }
  if (best) return { called: true, rest: best.rest };
  const j = jamo(w[0] || ''); if (j.startsWith(NAME)) return { called: true, rest: w.join(' ').replace(/^자비스/, '').trim() };
  return { called: false, loose: w.length > 1 && apart(NAME, j, false) <= 3, rest: w.join(' ') };
}

// things: [{ id, names:[…] }]. 돌려주는 값 { act, id } 또는 null. sure는 이름 없이 이어 말해도 명령으로 볼 만하다는 뜻
export function parse(rest, things = []) {
  const s = rest.replace(/[^가-힣a-z\d]/gi, ''), j = jamo(s), has = r => r.test(s); if (!s) return null;
  if (has(/그만들|듣지마|음성(인식)?(꺼|끄|거$)|마이크(꺼|끄|거$)/)) return { act: 'deaf', sure: true };
  if (has(/(이름|설명|글자).{0,3}(켜|켰|보여|띄|꺼|껐|끄|거$|숨겨|없애|지워|빼)/)) return { act: 'names', on: has(/켜|켰|보여|띄/), sure: true };
  if (has(/사진(?!기)/) || has(/그림.{0,4}(변환|바꿔|만들)/)) return { act: 'photo', sure: true };
  if (has(/설정/)) return { act: 'settings', sure: true };
  if (has(/배경/) && !has(/배경(이|은)?뭐/)) return { act: 'backdrop', on: !has(/꺼|끄|빼|없/), sure: true };
  if (has(/(카메라|손인식).{0,3}(켜|켰|작동)/)) return { act: 'camera', on: true, sure: true };
  if (has(/(카메라|손인식)(를|을|좀)?(꺼|껐|끄|거)/)) return { act: 'camera', on: false, sure: true };
  if (has(/굳혀|굳히/)) return { act: 'freeze', sure: true };
  if (has(/스캔|스킨시작/)) return { act: 'scan', sure: true };

  let hit = null; for (const t of things) for (const n of t.names) { const w = jamo(n), d = apart(w, j), most = w.length < 6 ? 0 : w.length < 12 ? 1 : w.length / 4 | 0; if (d <= most) { const p = w.length - d * 2; if (!hit || p > hit.p) hit = { id: t.id, p }; } }
  const id = hit?.id, apartOn = near('분해', j, 1) || has(/펼쳐|펼치|벌려|뜯어|떼어|나눠|^보내(줘|죠|져)/), join = near('결합', j, 1) || near('합쳐', j, has(/다시/) ? 1 : 0) || has(/조립|붙여|붙이|합체|닫아/);
  if (has(/몇개|몇게/)) return { act: 'count' };
  if (has(/부품.{0,3}(뭐|무엇|이름|머야)/)) return { act: 'part' };
  if (has(/(이거|이건|이게|이것은?|지금).{0,4}(뭐|무엇|이름)/)) return { act: 'what' };
  if (has(/할수있|도와|도움|명령어|사용법/)) return { act: 'help' };
  if (has(/나가|종료|그만할|돌아가/)) return { act: 'exit', sure: true };
  if (has(/실행|들어가|플레이|게임(을|좀)?(시작|하자|할래|해)/) || (id?.startsWith('i-') && has(/시작|하자|할래|열어|켜/))) return { act: 'enter', id, sure: true };
  if (has(/좌타|왼손타|왼쪽타/)) return { act: 'hand', hand: 'L', sure: true }; if (has(/우타|오른손타|오른쪽타/)) return { act: 'hand', hand: 'R', sure: true };
  const ball = [['fast', /직구|포심|빠른공/], ['slider', /슬라이더/], ['curve', /커브/], ['change', /체인지업|체인접/]].find(([, r]) => has(r)); if (ball) return { act: 'ball', kind: ball[0], sure: true };
  if (join && !(apartOn && has(/분해/))) return { act: 'join', id, sure: true };
  if (apartOn) return { act: 'split', id, sure: true };
  if (id) return { act: 'show', id, sure: has(/보여|보이|띄|띠|열어|꺼내|바꿔|켜|골라|불러/) };
  if (has(/프로그램|아이콘/) && !has(/홀로그램/)) return { act: 'apps', sure: true };
  if (has(/재질|진짜처럼|실물/)) return { act: 'look', on: 'solid', sure: true };
  if (near('홀로그램', j, 2)) return { act: 'look', on: 'holo', sure: true };
  if (has(/메뉴|(처음|첫|시작|홈)화면/)) return { act: 'menu', sure: true };
  if (has(/뒤로(?!돌)/)) return { act: 'back', sure: true };
  if (has(/열어|선택|골라/)) return { act: 'enter', id, sure: true };
  if (has(/처음|원래|원위치|제자리|초기화|리셋/)) return { act: 'home', sure: true };
  if (has(/계속(돌|회전)/)) return { act: 'spin', sure: true };
  if (has(/왼쪽|왼편|좌측/)) return { act: 'turn', x: 0, y: -1, sure: true };
  if (has(/오른쪽|오른편|우측/)) return { act: 'turn', x: 0, y: 1, sure: true };
  if (has(/뒤집|뒷면|뒤쪽|반대|뒤로돌/)) return { act: 'turn', x: 0, y: 4, sure: true };
  if (has(/위로|위쪽/)) return { act: 'turn', x: -1, y: 0, sure: true };
  if (has(/아래로|아래쪽|밑으로/)) return { act: 'turn', x: 1, y: 0, sure: true };
  if (has(/멈춰|멈추|멈처|정지|그만|스톱|스탑/)) return { act: 'stop', sure: true };
  if (has(/크게|키워|키우|확대|가까이/)) return { act: 'zoom', k: 1.4, sure: true };
  if (has(/작게|줄여|줄이|축소|멀리/)) return { act: 'zoom', k: 1 / 1.4, sure: true };
  if (has(/돌려|돌리|회전/)) return { act: 'spin', sure: true };
  if (has(/다음/)) return { act: 'step', by: 1, sure: true };
  if (has(/이전|앞에거|아까거/)) return { act: 'step', by: -1, sure: true };
  if (has(/고마|고맙|감사|수고|잘했/)) return { act: 'thanks' };
  if (has(/안녕|반가/)) return { act: 'hello' };
  return null;
}
const tail = s => { const k = s.charCodeAt(s.length - 1) - 0xac00; return k >= 0 && k < 11172 ? k % 28 : 0; };
export const josa = (s, a, b) => s + (tail(s) ? a : b); // josa('엔진','을','를') → 엔진을
