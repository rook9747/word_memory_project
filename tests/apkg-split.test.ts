import { describe, expect, it } from "vitest";
import { examplePairs, exampleScore, pickExamples, splitByHeadword } from "@/lib/examples";
import {
  apkgNotes,
  attachTranslations,
  buildApkgRows,
  defaultSelection,
  detectMeaningSide,
  guessRoles,
  setFieldRole,
} from "@/lib/import/apkg/rows";
import { splitMeaningAndExamples } from "@/lib/import/apkg/split";
import type { ApkgNote, ApkgParsed, ApkgSelection } from "@/lib/import/apkg/types";
import { buildPreview } from "@/lib/import/parse";

// 문제 덱(1,904장)의 '뒷면' 필드 원본 HTML (진단에서 그대로 옮김)
const RAW = {
  provide: "공급하다, 준비하다",
  inform: `<div>Please&nbsp;<strong>inform</strong>&nbsp;us&nbsp;of&nbsp;any&nbsp;changes&nbsp;of&nbsp;address.&nbsp;</div>주소가 조금이라도 변경될 경우에는 저희에게 알려 주십시오.<br><br><div>It&nbsp;fell&nbsp;to&nbsp;me&nbsp;to&nbsp;<strong>inform</strong>&nbsp;her&nbsp;of&nbsp;her&nbsp;son’s&nbsp;death.&nbsp;</div><div><div>그녀에게 아들의 사망 소식을 알리는 일이 내게 떨어졌다.</div></div><div><br></div><div><div><div><span style="color: rgb(51, 51, 51);">이제 여기 작가 누나께서 알려주실 거예요.</span></div></div><div><div><span style="color: rgb(51, 51, 51);">The&nbsp;writer&nbsp;will&nbsp;<strong>inform</strong>&nbsp;us.</span></div></div></div><br><span style="background-color: rgb(255, 255, 255);">알리다[통지하다]</span><br>`,
  individual: `<div>The&nbsp;author&nbsp;stresses&nbsp;the&nbsp;uniqueness&nbsp;of&nbsp;the&nbsp;<strong>individual</strong>.&nbsp;</div>저자는 개인의 고유성을 강조한다.<br><br><div>This&nbsp;is&nbsp;a&nbsp;matter&nbsp;of&nbsp;<strong>individual</strong>&nbsp;conscience.&nbsp;</div><div><div>이것은 개인의 양심 문제이다.</div></div><br><div><div><div><span style="color: rgb(51, 51, 51);">이번에 자기만의 콘셉트 이런 게 있어요?</span></div></div><div><div><span style="color: rgb(51, 51, 51);">our&nbsp;own&nbsp;<strong>individual</strong>&nbsp;themes?</span></div></div></div><br>개인, 개인의<br>`,
  require: `<div>Lentils&nbsp;do&nbsp;not&nbsp;<strong>require</strong>&nbsp;soaking&nbsp;before&nbsp;cooking.&nbsp;</div><div><div>렌즈콩은 요리하기 전에 물에 불릴 필요가 없다.</div></div><br><div>He&nbsp;will&nbsp;<strong>require</strong>&nbsp;surgery&nbsp;on&nbsp;his&nbsp;left&nbsp;knee.&nbsp;</div><div><div>그는 왼쪽 무릎에 수술을 받아야 할 것이다.</div></div><div><br></div><div><div>State&nbsp;clearly&nbsp;how&nbsp;many&nbsp;tickets&nbsp;you&nbsp;<strong>require</strong>.&nbsp;</div><div><div>당신이 필요로 하는 표가 몇 장인지 분명히 말하세요.</div></div></div><br>요구[필요]하다<br>`,
  // 번역이 원문 앞에 오는 쌍이 이어지는 경우 (보정 중 찾은 실패 사례)
  expense: `<div><div>Running&nbsp;a&nbsp;car&nbsp;is&nbsp;a&nbsp;big&nbsp;<strong>expense</strong>.&nbsp;</div><div><div>차를 굴리는 데는 돈이 많이 든다.</div></div></div><br><div><div><span style="color: rgb(51, 51, 51);">근데 혹시 비용을 알 수 있을까요?</span></div></div><div><div><span style="color: rgb(51, 51, 51);">Can&nbsp;we&nbsp;know&nbsp;the&nbsp;<strong>expense</strong>?</span></div></div><br><div><div><span style="color: rgb(51, 51, 51);">그게 '여름, 아이스크림' 결재 내역인가요?</span></div></div><div><div><span style="color: rgb(51, 51, 51);">Is&nbsp;it&nbsp;the&nbsp;<strong>expense</strong>&nbsp;list?</span></div></div><br>비용, 지출 , 경비<br>`,
  // 문장 부호 없는 영어 구와 짧은 번역 (the northern latitudes / 북반구 지역)
  latitude: `<div>What&nbsp;is&nbsp;the&nbsp;<strong>latitude</strong>&nbsp;of&nbsp;that&nbsp;place?&nbsp;</div><div><div>그곳의 위도는 몇 도입니까?</div></div><div><br></div><div><div>The&nbsp;district&nbsp;is&nbsp;on&nbsp;the&nbsp;same&nbsp;<strong>latitude</strong>&nbsp;as&nbsp;Seoul.&nbsp;</div><div><div>그 지역은 서울과 같은 위도상에 있다</div></div></div><div><br></div><div><div>the&nbsp;northern&nbsp;latitudes&nbsp;</div><div>북반구 지역</div></div><div><br></div><div>&lt;지리&gt; 위도</div>`,
  // 뜻이 없고 예문만 있는 경우
  examplesOnly: `<div>He&nbsp;will&nbsp;be&nbsp;difficult&nbsp;to&nbsp;<strong>replace</strong>&nbsp;when&nbsp;he&nbsp;leaves.</div><div>그가 떠나고 나면 그를 대신할 사람을 찾기는 힘들 것이다.</div>`,
  // 2차 수정에서 확인한 경우: 표제어 변화형 · 뜻이 앞 · 괄호 메모 · 괄호로 시작하는 뜻 · 뜻이 가운데
  celebrity: `<div>TV&nbsp;celebrities&nbsp;</div><div>텔레비전 유명 연예인들</div><div><br></div><div>명성 , 유명 인사</div>`,
  file: `서류철 , 컴퓨터 파일 , 제기하다<br><br><div>to&nbsp;<b>file</b>&nbsp;for&nbsp;divorce&nbsp;</div><div>이혼 소송을 제기하다</div>`,
  sake: `I'm doing it for the sake of my family<br>나는 가족을 위해 그것을 하고 있다<br><br>For&nbsp;safety's&nbsp;sake,&nbsp;never&nbsp;stand&nbsp;directly&nbsp;behind&nbsp;a&nbsp;horse.<br>안전(의 이득)을 위해 말 바로 뒤에 서있지 말 것.&nbsp;<br><br>I am studying hard for the sake of my future career<br>미래의 커리어를 위해 열심히 공부하고 있습니다.<br><br>위함 , 목적<br>(= for the sake of =&nbsp;<span style="color: rgb(51, 51, 51); background-color: rgb(255, 255, 255);">~을 위해서</span>)`,
  innocence: `<div>She&nbsp;protested&nbsp;her&nbsp;<strong>innocence</strong>.&nbsp;</div><div><div>그녀는 자신의 결백을 주장했다.<br><br><div><div><div><div><span style="color: rgb(51, 51, 51);">청순함이 대폭발하였다!</span></div></div><div><div><span style="color: rgb(51, 51, 51);"><strong>Innocence</strong>&nbsp;has&nbsp;exploded!</span>&nbsp;<br><br>결백 , 순진(순수, 청순)<br>(하얀[텅빈] 이미지로 외우자)</div></div></div></div></div></div>`,
  belonging: `<div><span style="color: rgb(51, 51, 51);">제가 Chloe의 모든 짐을 다 가지고 있습니다.</span><br></div><div><div><div><span style="color: rgb(51, 51, 51);">I&nbsp;have&nbsp;every&nbsp;<strong>belonging</strong>&nbsp;of&nbsp;Chloe.</span></div></div></div><div><br></div><div><div><div><span style="color: rgb(51, 51, 51);">본인 소장품인가요?</span></div></div><div><div><span style="color: rgb(51, 51, 51);">Is&nbsp;that&nbsp;your&nbsp;personal&nbsp;<strong>belonging</strong>?</span></div></div></div><div><br></div><div><div><div><span style="color: rgb(51, 51, 51);">[지갑에서 발견한 려욱의 시크릿 물건은?] 이거를...</span></div></div><div><div><span style="color: rgb(51, 51, 51);">[What's&nbsp;this&nbsp;secret&nbsp;<strong>belonging</strong>&nbsp;of&nbsp;RyeoWook?]&nbsp;This...</span></div></div></div><div><br></div><div>소유물 , 소지품</div><div><br></div><div>{belong+ing (<span style="background-color: rgb(255, 255, 255);">소속감을 느끼다</span>) 이랑 헷갈리지 말자}</div>`,
  instant: `<div>She&nbsp;took&nbsp;an&nbsp;<b>instant</b>&nbsp;dislike&nbsp;to&nbsp;me.&nbsp;</div><div>그녀는 즉각 나를 싫어하게 되었다.<br>(=immediate)<br><br><div>I’ll&nbsp;be&nbsp;back&nbsp;in&nbsp;an&nbsp;<b>instant</b>.&nbsp;</div><div>금방 돌아올게.</div></div><div><br></div><div>즉각적인 , 즉석의</div>`,
  commit: `<div>Why&nbsp;are&nbsp;so&nbsp;many&nbsp;men&nbsp;scared&nbsp;to&nbsp;<strong>commit</strong>?&nbsp;</div><div><div>왜 그렇게 많은 남자들이 한 사람[여자]에게만 전념하는 걸 두려워하지?<br><br><div>People&nbsp;who&nbsp;<strong>commit</strong>&nbsp;such&nbsp;crimes&nbsp;aren’t&nbsp;normal.</div><div><div>그러한 범죄를 저지르는 사람들은 정상이 아니다.</div><div><br><div><div><div>She&nbsp;<b>committed</b>&nbsp;the&nbsp;instructions&nbsp;to&nbsp;memory.</div><div>그녀는 그 지시 사항들을 기억해 두었다.<br><br>(나쁜 일을) 저지르다 , 전념하다 , ~을 마음에 새기다[기억하다]</div></div></div></div></div></div></div>`,
  dense: `<div><div>We&nbsp;fought&nbsp;our&nbsp;way&nbsp;through&nbsp;the&nbsp;<strong>dense</strong>&nbsp;vegetation.&nbsp;</div><div><div>우리는 울창한 초목을 힘겹게 뚫고 길을 나아갔다.<br><br><div><div><span style="color: rgb(51, 51, 51);">되게 약간 수분감 있으면서 쫀쫀한...</span></div></div><div><div><span style="color: rgb(51, 51, 51);">It's&nbsp;very&nbsp;moist&nbsp;and&nbsp;<strong>dense</strong>.</span>&nbsp;<br><br><div><strong>dense</strong>&nbsp;fog&nbsp;</div><div><div>짙은 안개<br><br>조밀한 , 밀집한 , 빽빽한<br><br><div>How&nbsp;can&nbsp;you&nbsp;be&nbsp;so&nbsp;<b>dense</b>?&nbsp;</div><div>넌 어쩜 그렇게 멍청할 수가 있니? (비격식)</div></div></div></div></div></div></div></div>`,
};

const EN_KO = { langFront: "en", langBack: "ko" };
const lines = (text: string) => (text ? text.split("\n") : []);

describe("뜻과 예문 분리 (영어 → 한국어)", () => {
  it("inform → 뜻 '알리다[통지하다]', 예문 6줄 (번역이 앞에 오는 쌍 포함)", () => {
    const result = splitMeaningAndExamples(RAW.inform, { ...EN_KO, headword: "inform" });
    expect(result.meaning).toBe("알리다[통지하다]");
    expect(lines(result.example)).toEqual([
      "Please inform us of any changes of address.",
      "주소가 조금이라도 변경될 경우에는 저희에게 알려 주십시오.",
      "It fell to me to inform her of her son’s death.",
      "그녀에게 아들의 사망 소식을 알리는 일이 내게 떨어졌다.",
      "이제 여기 작가 누나께서 알려주실 거예요.",
      "The writer will inform us.",
    ]);
    expect(result).toMatchObject({ split: true, needsReview: false });
  });

  it("individual → 뜻 '개인, 개인의', 예문 6줄", () => {
    const result = splitMeaningAndExamples(RAW.individual, { ...EN_KO, headword: "individual" });
    expect(result.meaning).toBe("개인, 개인의");
    expect(lines(result.example)).toHaveLength(6);
    expect(lines(result.example).at(-1)).toBe("our own individual themes?");
  });

  it("require → 뜻 '요구[필요]하다', 예문 6줄", () => {
    const result = splitMeaningAndExamples(RAW.require, { ...EN_KO, headword: "require" });
    expect(result.meaning).toBe("요구[필요]하다");
    expect(lines(result.example)).toHaveLength(6);
  });

  it("provide → 뜻 그대로, 예문 없음", () => {
    expect(splitMeaningAndExamples(RAW.provide, { ...EN_KO, headword: "provide" })).toEqual({
      meaning: "공급하다, 준비하다",
      example: "",
      split: false,
      needsReview: false,
      side: null,
    });
  });

  it("번역이 원문 앞에 오는 쌍이 이어져도 뜻을 번역으로 잘못 가져가지 않는다", () => {
    const result = splitMeaningAndExamples(RAW.expense, { ...EN_KO, headword: "expense" });
    expect(result.meaning).toBe("비용, 지출 , 경비");
    expect(lines(result.example)).toHaveLength(6);
  });

  it("문장 부호 없는 영어 구와 그 짧은 번역도 예문으로 보낸다", () => {
    const result = splitMeaningAndExamples(RAW.latitude, { ...EN_KO, headword: "latitude" });
    expect(result.meaning).toBe("<지리> 위도");
    expect(lines(result.example)).toContain("북반구 지역");
  });

  it("뜻 줄이 없으면 원래 텍스트를 뜻에 두고 확인 필요", () => {
    const result = splitMeaningAndExamples(RAW.examplesOnly, { ...EN_KO, headword: "replace" });
    expect(result.needsReview).toBe(true);
    expect(result.example).toBe("");
    expect(result.meaning).toContain("He will be difficult to replace");
  });

  it("표제어 변화형(celebrities)이 든 짧은 영어 구도 예문으로", () => {
    const result = splitMeaningAndExamples(RAW.celebrity, { ...EN_KO, headword: "celebrity" });
    expect(result.meaning).toBe("명성 , 유명 인사");
    expect(lines(result.example)).toEqual(["TV celebrities", "텔레비전 유명 연예인들"]);
  });

  it("뜻이 앞에 있으면 뜻 목록 줄을 뒤의 영어와 묶지 않는다", () => {
    const result = splitMeaningAndExamples(RAW.file, { ...EN_KO, headword: "file" });
    expect(result.meaning).toBe("서류철 , 컴퓨터 파일 , 제기하다");
    expect(lines(result.example)).toEqual(["to file for divorce", "이혼 소송을 제기하다"]);
  });

  it("뜻 뒤의 괄호 메모는 뜻에, 예문 사이의 괄호 메모는 예문에 둔다", () => {
    const sake = splitMeaningAndExamples(RAW.sake, { ...EN_KO, headword: "sake" });
    expect(sake.meaning).toBe("위함 , 목적\n(= for the sake of = ~을 위해서)");
    expect(lines(sake.example)).toHaveLength(6);
    const instant = splitMeaningAndExamples(RAW.instant, { ...EN_KO, headword: "instant" });
    expect(instant.meaning).toBe("즉각적인 , 즉석의");
    expect(lines(instant.example)).toEqual([
      "She took an instant dislike to me.",
      "그녀는 즉각 나를 싫어하게 되었다.",
      "(=immediate)",
      "I’ll be back in an instant.",
      "금방 돌아올게.",
    ]);
  });

  it("괄호로 시작만 하는 뜻 줄('(나쁜 일을) 저지르다 …[기억하다]')은 메모로 보지 않는다", () => {
    const result = splitMeaningAndExamples(RAW.commit, { ...EN_KO, headword: "commit" });
    expect(result.meaning).toBe("(나쁜 일을) 저지르다 , 전념하다 , ~을 마음에 새기다[기억하다]");
    expect(lines(result.example)).toHaveLength(6);
  });

  it("빈 줄로 나뉜 블록: 마지막 블록이 뜻이고 나머지 블록마다 영어가 있으면 마지막 블록 전체가 뜻", () => {
    const innocence = splitMeaningAndExamples(RAW.innocence, { ...EN_KO, headword: "innocence" });
    expect(innocence.meaning).toBe("결백 , 순진(순수, 청순)\n(하얀[텅빈] 이미지로 외우자)");
    expect(lines(innocence.example)).toHaveLength(4);
    const belonging = splitMeaningAndExamples(RAW.belonging, { ...EN_KO, headword: "belonging" });
    expect(belonging.meaning).toBe("소유물 , 소지품\n{belong+ing (소속감을 느끼다) 이랑 헷갈리지 말자}");
    expect(lines(belonging.example)).toHaveLength(6);
    expect(lines(belonging.example).at(-1)).toBe("[What's this secret belonging of RyeoWook?] This...");
  });

  it("뜻 위치를 직접 고르면 그쪽에서만 나누고, 안 되면 확인 필요", () => {
    const atEnd = splitMeaningAndExamples(RAW.file, { ...EN_KO, headword: "file", sides: ["end"] });
    expect(atEnd).toMatchObject({ split: false, needsReview: true, side: null });
    const atStart = splitMeaningAndExamples(RAW.file, { ...EN_KO, headword: "file", sides: ["start"] });
    expect(atStart).toMatchObject({ meaning: "서류철 , 컴퓨터 파일 , 제기하다", split: true, side: "start" });
    expect(splitMeaningAndExamples(RAW.celebrity, { ...EN_KO, headword: "celebrity" }).side).toBe("end");
  });

  it("뜻이 예문 사이에 끼어 있으면 잘못 나누지 않고 확인 필요", () => {
    expect(splitMeaningAndExamples(RAW.dense, { ...EN_KO, headword: "dense" })).toMatchObject({ split: false, needsReview: true });
  });

  it("다른 언어 조합은 구조(강조 표시)로만 나눈다", () => {
    const html = "<div>彼は<b>学生</b>です。</div>학생<br>";
    expect(splitMeaningAndExamples(html, { langFront: "ja", langBack: "ko" })).toMatchObject({
      meaning: "학생",
      example: "彼は学生です。",
      split: true,
    });
    // 강조 표시가 없으면 나누지 않는다
    expect(splitMeaningAndExamples("<div>彼は学生です。</div>학생", { langFront: "ja", langBack: "ko" }).split).toBe(false);
  });
});

describe("필드 이름으로 기본 매핑", () => {
  it("이름으로 단어·뜻·예문을 정한다", () => {
    expect(guessRoles(["Front", "Back", "Example"])).toEqual(["front", "back", "example"]);
    expect(guessRoles(["Expression", "Reading", "Meaning", "Sentence"])).toEqual(["front", "none", "back", "example"]);
    expect(guessRoles(["뜻", "단어", "예문"])).toEqual(["back", "front", "example"]);
  });

  it("이름으로 정할 수 없으면 1번째 → 단어, 2번째 → 뜻", () => {
    expect(guessRoles(["Kanji", "Reading", "English"])).toEqual(["front", "back", "none"]);
    expect(guessRoles(["앞면", "뒷면", "해석"])).toEqual(["front", "back", "none"]);
  });

  it("'Definition'은 뜻, 번호·이미지·소리 필드는 단어·뜻으로 자동 지정하지 않는다", () => {
    const fields = ["Id", "Word", "Transcription", "Part of Speech", "Definition", "Image", "Example", "Type Answer", "Word Audio", "Definition Audio", "Example Audio"];
    expect(guessRoles(fields)).toEqual(["none", "front", "none", "none", "back", "none", "example", "none", "none", "none", "none"]);
    expect(guessRoles(["Id", "Kanji", "Reading"])).toEqual(["none", "front", "back"]);
    expect(guessRoles(["Image", "Word Audio", "Kanji", "English"])).toEqual(["none", "none", "front", "back"]);
  });

  it("단어·뜻은 한 필드만 (같은 이름이 둘이면 첫 필드만)", () => {
    expect(guessRoles(["Front", "Front", "Back"])).toEqual(["front", "none", "back"]);
  });

  it("매핑 화면에서 다른 필드를 단어로 고르면 기존 단어 필드는 사용 안 함, 예문은 여러 개 가능", () => {
    expect(setFieldRole(["front", "back", "none"], 2, "front")).toEqual(["none", "back", "front"]);
    expect(setFieldRole(["front", "back", "example"], 1, "example")).toEqual(["front", "example", "example"]);
  });
});

function note(notetypeId: string, fields: string[], html = fields): ApkgNote {
  return { deckId: "d", notetypeId, fields, html, media: 0, tags: [], cloze: false };
}

describe("노트 타입별 매핑 적용", () => {
  const parsed: ApkgParsed = {
    schema: "legacy",
    collectionFile: "collection.anki21",
    decks: [{ id: "d", path: ["덱"], label: "덱", noteCount: 2 }],
    notetypes: [
      { id: "A", name: "단어장", fields: ["Word", "Meaning"], samples: [], noteCount: 1 },
      { id: "B", name: "뒤집힌", fields: ["Meaning", "Word", "Example"], samples: [], noteCount: 1 },
    ],
    notes: [note("A", ["apple", "사과"]), note("B", ["빌리다", "borrow", "Can I borrow it?"])],
  };

  it("노트 타입마다 이름으로 정한 매핑을 따로 적용한다", () => {
    expect(buildApkgRows(parsed, defaultSelection(parsed)).rows).toEqual([
      ["apple", "사과", "", ""],
      ["borrow", "빌리다", "Can I borrow it?", ""],
    ]);
  });
});

describe("행 만들기에서 분리 적용", () => {
  const parsed: ApkgParsed = {
    schema: "legacy",
    collectionFile: "collection.anki21",
    decks: [{ id: "d", path: ["덱"], label: "덱", noteCount: 2 }],
    notetypes: [{ id: "T", name: "기본", fields: ["앞면", "뒷면", "해석"], samples: [], noteCount: 2 }],
    notes: [
      note("T", ["inform", "(정리된 값)", ""], ["inform", RAW.inform, ""]),
      note("T", ["provide", "공급하다, 준비하다", ""], ["provide", RAW.provide, ""]),
    ],
  };

  it("예문이 섞인 노트가 있으면 분리 스위치가 켜진 채로 시작한다", () => {
    expect(defaultSelection(parsed, EN_KO).splitExamples).toBe(true);
  });

  it("분리하면 뜻은 뜻만, 예문은 예문 칸으로", () => {
    const result = buildApkgRows(parsed, defaultSelection(parsed, EN_KO), EN_KO);
    expect(result.rows[0][1]).toBe("알리다[통지하다]");
    // 기본은 카드당 예문 2쌍
    expect(lines(result.rows[0][2])).toHaveLength(4);
    expect(result.examplePairs).toEqual({ before: 3, after: 2 });
    expect(result.meaningSide).toBe("end");
    expect(result.rows[1]).toEqual(["provide", "공급하다, 준비하다", "", ""]);
    expect(result.splitFlags).toEqual([true, false]);
    expect(result.reviewFlags).toEqual([false, false]);
  });

  it("카드당 예문 '전체'면 모두 남기고 원문 → 번역 순으로 맞춘다", () => {
    const selection: ApkgSelection = { ...defaultSelection(parsed, EN_KO), maxExamples: null };
    const result = buildApkgRows(parsed, selection, EN_KO);
    expect(lines(result.rows[0][2])).toHaveLength(6);
    expect(lines(result.rows[0][2]).slice(4)).toEqual(["The writer will inform us.", "이제 여기 작가 누나께서 알려주실 거예요."]);
    expect(result.examplePairs).toEqual({ before: 3, after: 3 });
  });

  it("스위치를 끄면 예전처럼 정리된 값을 그대로 쓴다", () => {
    const selection: ApkgSelection = { ...defaultSelection(parsed, EN_KO), splitExamples: false };
    expect(buildApkgRows(parsed, selection, EN_KO).rows[0][1]).toBe("(정리된 값)");
  });

  it("확인 필요 카드 빼기를 켜면 그 카드는 행에서 빠지고 뺀 장수를 센다", () => {
    const withReview: ApkgParsed = { ...parsed, notes: [...parsed.notes, note("T", ["replace", "(정리된 값)", ""], ["replace", RAW.examplesOnly, ""])] };
    const kept = buildApkgRows(withReview, defaultSelection(withReview, EN_KO), EN_KO);
    expect(kept.rows.map((row) => row[0])).toEqual(["inform", "provide", "replace"]);
    expect(kept.reviewFlags).toEqual([false, false, true]);
    expect(kept.reviewSkipped).toBe(0);
    const skipped = buildApkgRows(withReview, { ...defaultSelection(withReview, EN_KO), skipReview: true }, EN_KO);
    expect(skipped.rows.map((row) => row[0])).toEqual(["inform", "provide"]);
    expect(skipped.reviewFlags).toEqual([false, false]);
    expect(skipped.reviewSkipped).toBe(1);
    expect(apkgNotes(0, 0, skipped.reviewSkipped)).toEqual(["확인 필요 1장 제외"]);
  });

  it("다른 언어 조합은 예문을 고르지 않는다", () => {
    const jaKo = { langFront: "ja", langBack: "ko" };
    const japanese: ApkgParsed = {
      ...parsed,
      notetypes: [{ id: "T", name: "기본", fields: ["Front", "Back", "Example"], samples: [], noteCount: 1 }],
      notes: [note("T", ["学生", "학생", "彼は学生です。\n그는 학생입니다.\n私は学生です。\n저는 학생입니다.\n学生が来た。\n학생이 왔다."])],
    };
    const result = buildApkgRows(japanese, defaultSelection(japanese, jaKo), jaKo);
    expect(lines(result.rows[0][2])).toHaveLength(6);
    expect(result.examplePairs).toEqual({ before: 0, after: 0 });
  });
});

describe("덱 뜻 위치 감지", () => {
  const parsed = (htmls: string[]): ApkgParsed => ({
    schema: "legacy",
    collectionFile: "collection.anki21",
    decks: [{ id: "d", path: ["덱"], label: "덱", noteCount: htmls.length }],
    notetypes: [{ id: "T", name: "기본", fields: ["앞면", "뒷면"], samples: [], noteCount: htmls.length }],
    notes: htmls.map((html) => note("T", [html === RAW.file ? "file" : "celebrity", html])),
  });

  it("맨 위에서만 나뉘는 노트가 더 많으면 '맨 위'로 감지해 그쪽으로 나눈다", () => {
    const deck = parsed([RAW.file, RAW.file, RAW.celebrity]);
    const selection = defaultSelection(deck, EN_KO);
    expect(detectMeaningSide(deck, selection, EN_KO)).toEqual({ side: "start", end: 1, start: 2 });
    expect(buildApkgRows(deck, selection, EN_KO).meaningSide).toBe("start");
  });

  it("자동이면 감지한 쪽에서 안 나뉘는 노트는 반대쪽도 시도, 직접 고르면 그쪽만", () => {
    const deck = parsed([RAW.celebrity, RAW.file]);
    const auto = buildApkgRows(deck, defaultSelection(deck, EN_KO), EN_KO);
    expect(auto.splitFlags).toEqual([true, true]);
    const endOnly = buildApkgRows(deck, { ...defaultSelection(deck, EN_KO), meaningPosition: "end" }, EN_KO);
    expect(endOnly.splitFlags).toEqual([true, false]);
    expect(endOnly.reviewFlags).toEqual([false, true]);
  });
});

describe("예문 고르기 (B안)", () => {
  const expense =
    "Running a car is a big expense.\n차를 굴리는 데는 돈이 많이 든다.\n근데 혹시 비용을 알 수 있을까요?\nCan we know the expense?\n그게 '여름, 아이스크림' 결재 내역인가요?\nIs it the expense list?";

  it("점수 순으로 max쌍만 남기고, 원래 순서대로 원문 → 번역으로 적는다", () => {
    expect(lines(pickExamples(expense, "expense", 2))).toEqual([
      "Running a car is a big expense.",
      "차를 굴리는 데는 돈이 많이 든다.",
      "Can we know the expense?",
      "근데 혹시 비용을 알 수 있을까요?",
    ]);
    expect(lines(pickExamples(expense, "expense", 1))).toEqual(["Running a car is a big expense.", "차를 굴리는 데는 돈이 많이 든다."]);
    expect(lines(pickExamples(expense, "expense", null)).slice(4)).toEqual(["Is it the expense list?", "그게 '여름, 아이스크림' 결재 내역인가요?"]);
  });

  it("번역 있는 사전식 예문 > 대사형 > 번역 없는 메모", () => {
    const score = (sentence: string, translation: string | null, translationFirst = false) =>
      exampleScore({ sentence, translation, translationFirst }, "gather");
    expect(score("A crowd soon gathered.", "곧 군중이 모였다.")).toBeGreaterThan(score("Gather up! - Okay...", "모여! - 알았어...", true));
    expect(score("Gather up! - Okay...", "모여! - 알았어...", true)).toBeGreaterThan(score("(= collect)", null));
  });
});

describe("이미 있는 단어 갱신", () => {
  const mapping = { front: 0, back: 1, example: 2, note: 3 };
  const existingCards = new Map([
    ["inform", { id: "card-inform", back: "옛 뜻과 예문이 섞인 값", example: null, note: null }],
    ["provide", { id: "card-provide", back: "공급하다, 준비하다", example: null, note: null }],
  ]);
  const rows = [
    ["inform", "알리다[통지하다]", "Please inform us.", ""],
    ["provide", "공급하다, 준비하다", "", ""],
    ["new", "새", "", ""],
  ];

  it("옵션을 켜면 내용이 달라진 기존 단어는 갱신(기존 카드 id 유지), 같으면 건너뜀", () => {
    const preview = buildPreview(rows, mapping, { existingCards, updateExisting: true });
    expect(preview.valid.map((row) => row.front)).toEqual(["new"]);
    expect(preview.updates).toHaveLength(1);
    expect(preview.updates[0]).toMatchObject({
      front: "inform",
      back: "알리다[통지하다]",
      status: "update",
      previous: { id: "card-inform", back: "옛 뜻과 예문이 섞인 값" },
    });
    expect(preview.skippedCount).toBe(1);
  });

  it("옵션을 끄면(기본) 기존 단어는 모두 건너뜀", () => {
    const preview = buildPreview(rows, mapping, { existingCards });
    expect(preview.updates).toHaveLength(0);
    expect(preview.skippedCount).toBe(2);
  });

  it("같은 기존 단어가 파일에 두 번 나오면 두 번째는 오류 (한 카드를 두 번 갱신하지 않음)", () => {
    const preview = buildPreview([...rows, ["inform", "또 다른 뜻", "", ""]], mapping, { existingCards, updateExisting: true });
    expect(preview.updates).toHaveLength(1);
    expect(preview.rows.at(-1)?.issues).toEqual(["duplicate_in_file"]);
  });
});

describe("예문 표시 묶음", () => {
  it("영어 줄과 바로 앞·뒤 한국어 줄을 한 쌍으로, 번역이 먼저 적혀 있어도 원문을 앞에", () => {
    const example = splitMeaningAndExamples(RAW.inform, { ...EN_KO, headword: "inform" }).example;
    expect(examplePairs(example)).toEqual([
      { sentence: "Please inform us of any changes of address.", translation: "주소가 조금이라도 변경될 경우에는 저희에게 알려 주십시오." },
      { sentence: "It fell to me to inform her of her son’s death.", translation: "그녀에게 아들의 사망 소식을 알리는 일이 내게 떨어졌다." },
      { sentence: "The writer will inform us.", translation: "이제 여기 작가 누나께서 알려주실 거예요." },
    ]);
    expect(examplePairs(null)).toEqual([]);
  });

  it("짝 없는 괄호 메모는 한 줄짜리 묶음", () => {
    const example = splitMeaningAndExamples(RAW.instant, { ...EN_KO, headword: "instant" }).example;
    expect(examplePairs(example)).toEqual([
      { sentence: "She took an instant dislike to me.", translation: "그녀는 즉각 나를 싫어하게 되었다." },
      { sentence: "(=immediate)", translation: null },
      { sentence: "I’ll be back in an instant.", translation: "금방 돌아올게." },
    ]);
  });

  it("예문 속 표제어와 변화형을 강조할 부분으로 나눈다 (불규칙 변화는 제외)", () => {
    expect(splitByHeadword("A crowd soon gathered.", "gather")).toEqual([
      { text: "A crowd soon ", match: false },
      { text: "gathered", match: true },
      { text: ".", match: false },
    ]);
    const matched = (sentence: string, headword: string) =>
      splitByHeadword(sentence, headword).filter((part) => part.match).map((part) => part.text);
    expect(matched("TV celebrities", "celebrity")).toEqual(["celebrities"]);
    expect(matched("Is it the Expense list?", "expense")).toEqual(["Expense"]);
    expect(matched("All the windows broke.", "break")).toEqual([]);
  });
});

describe("예문 뜻 필드", () => {
  const deck = (fields: string[], notes: string[][]): ApkgParsed => ({
    schema: "legacy",
    collectionFile: "collection.anki21",
    decks: [{ id: "d", path: ["덱"], label: "덱", noteCount: notes.length }],
    notetypes: [{ id: "T", name: "기본", fields, samples: [], noteCount: notes.length }],
    notes: notes.map((values) => note("T", values)),
  });

  it("이름이 '예문 뜻'·'Sentence Translation'이면 예문 뜻으로, '해석'·'Translation'만으로는 정하지 않는다", () => {
    expect(guessRoles(["Front", "뜻", "예문", "예문 뜻"])).toEqual(["front", "back", "example", "exampleTranslation"]);
    expect(guessRoles(["Word", "Meaning", "Sentence", "Sentence Translation"])).toEqual(["front", "back", "example", "exampleTranslation"]);
    expect(guessRoles(["Word", "Translation"])).toEqual(["front", "back"]);
    expect(guessRoles(["앞면", "뒷면", "해석"])).toEqual(["front", "back", "none"]);
  });

  it("이름이 달라도 예문과 줄 수가 같고 한글로 적힌 필드는 내용으로 감지한다", () => {
    const parsed = deck(
      ["Word", "Meaning", "Example", "Korean", "Memo"],
      [
        ["apple", "사과", "I ate an apple.", "나는 사과를 먹었다.", "과일 단원"],
        ["borrow", "빌리다", "Can I borrow it?\nShe borrowed a pen.", "빌려도 돼?\n그녀는 펜을 빌렸다.", ""],
        ["cry", "울다", "He cries when he is sad.", "그는 슬플 때 운다.", "중요\n시험 범위"],
      ],
    );
    expect(defaultSelection(parsed).mappings.T).toEqual(["front", "back", "example", "exampleTranslation", "none"]);
  });

  it("예문 필드가 없으면(수능영단어 덱의 '해석' 메모처럼) 감지하지 않는다", () => {
    const parsed = deck(["앞면", "뒷면", "해석"], [["provide", "공급하다", "{단어책에서 중요하다고 표시함}"]]);
    expect(defaultSelection(parsed).mappings.T).toEqual(["front", "back", "none"]);
  });

  it("예문과 같은 문자(영어)로 적힌 필드는 예문 뜻으로 보지 않는다", () => {
    const parsed = deck(["Word", "Meaning", "Example", "Definition"], [["cry", "울다", "He cries when he is sad.", "to produce tears"]]);
    expect(defaultSelection(parsed).mappings.T).toEqual(["front", "back", "example", "none"]);
  });

  it("줄 수가 같으면 한 줄씩 번갈아 짝짓고, 다르면 예문 뒤에 이어 붙인다", () => {
    expect(attachTranslations("A cat.\nA dog.", "고양이.\n개.")).toBe("A cat.\n고양이.\nA dog.\n개.");
    expect(attachTranslations("A cat.\nA dog.", "고양이와 개.")).toBe("A cat.\nA dog.\n고양이와 개.");
    expect(attachTranslations("A cat.", "")).toBe("A cat.");
  });

  it("행을 만들면 예문 칸에 원문 → 뜻 순으로 들어간다", () => {
    const parsed = deck(["Front", "뜻", "예문", "예문 뜻"], [["résumé", "n. 이력서", "Send in your resume by tomorrow.", "이력서를 내일까지 제출하세요."]]);
    const result = buildApkgRows(parsed, defaultSelection(parsed));
    expect(result.rows[0]).toEqual(["résumé", "n. 이력서", "Send in your resume by tomorrow.\n이력서를 내일까지 제출하세요.", ""]);
    expect(result.examplePairs).toEqual({ before: 1, after: 1 });
  });
});
