# AGENTS.md — 공통 개발 지시사항

모든 웹 프로젝트에 공통으로 적용한다. 프로젝트별 범위·기능·도메인 규칙은 `docs/spec.md`에 있으며, 전체를 읽지 말고 필요한 섹션만 검색해서 읽는다.
작업 전에는 `wiki/단어암기웹페이지_개발개요`의 '현재 상태'·'주요 결정'만 읽고, 기능을 끝내면 두 섹션을 갱신한다.

## 0. 최우선 규칙

1. **요청한 것만 만든다.** 지시에 없는 기능·화면·버튼·안내 문구·목업 데이터·애니메이션을 추가하지 않는다.
2. **한 번에 한 단계만 한다.** 지시받은 단계가 끝나면 멈추고 보고한 뒤 다음 지시를 기다린다. 다음 단계를 미리 구현하지 않는다.
3. **추가 아이디어는 제안만 한다.** 작업 중 떠오른 개선점은 구현하지 말고, 단계 완료 보고 끝의 '추가 기능 제안' 표로 제시한다(10번 형식). 내가 승인한 것만 이후에 구현한다.
4. "아직 구현하지 않음", "디자인만", "로직만"처럼 범위를 정한 지시는 정확히 지킨다. 범위 밖의 화면·로직은 수정하지 않는다.
5. 모든 출력(계획, 보고, 아티팩트)은 한국어로 쓴다.

## 1. 작업 방식

- **새 기능 단계**: 구현 전에 계획을 10줄 이내로 제시한다(바꿀 파일, 새 파일, DB 변경, 설치할 패키지). 내가 "진행"이라고 하면 구현한다.
- **작은 작업**(오류 수정, 문구·스타일 수정): 계획 없이 바로 처리한다.
- 요구가 모호하면 추측해서 크게 만들지 말고, 짧은 질문 1개로 확인한다.
- 같은 오류를 2번 고쳐도 해결되지 않으면 멈추고 원인 가설과 선택지를 보고한다.

## 2. 토큰 절약 규칙

- 파일은 필요한 것만 연다. 먼저 파일명·키워드 검색으로 위치를 찾고, 큰 파일은 필요한 부분만 읽는다.
- 변경이 없는 파일을 다시 읽지 않는다.
- 응답에 파일 전체 코드를 출력하지 않는다. 수정은 파일 편집으로 하고, 보고에는 경로와 한 줄 요약만 쓴다.
- 일반 개념 설명, 코드 해설, 사과, 같은 내용의 반복 요약을 쓰지 않는다.
- 터미널 출력이 길면 핵심 오류 줄만 인용한다.
- `npm run dev`가 이미 실행 중이면 다시 실행하지 않는다. 검증은 단계 끝에 `npm run build` 1회로 한다.
- 패키지는 계획에서 승인받은 것만 설치한다. 같은 역할의 라이브러리를 중복 설치하지 않는다.
- 요청 없이 리팩터링, 포맷 변경, 이름 변경을 하지 않는다. 변경은 최소 범위로 한다.
- 주석은 이유가 필요한 곳에만 1줄. README 등 문서 파일은 요청 없이 만들거나 고치지 않는다.

## 3. 기본 스택과 코드 규칙

- **스택**: Next.js(App Router) + TypeScript, Tailwind CSS, shadcn/ui(아이콘은 lucide-react), Supabase(`@supabase/supabase-js`, `@supabase/ssr`), GitHub, Vercel. 이 밖의 라이브러리는 프로젝트 명세에 있거나 내가 승인한 것만 쓴다.
- 프로젝트 폴더·저장소 이름은 영문 소문자로 한다.
- 전역 상태는 Context(AuthContext 등)로 관리한다. 상태 관리 라이브러리를 추가하지 않는다.
- 고정 값(메뉴 항목, 상태 값, 수치 한도 등)은 `lib/constants.ts`에 상수로 두고, DB에서 매번 조회·계산하지 않는다.
- 상태 값 같은 enum은 `lib/constants.ts`에 한 번만 정의하고, DB check 제약과 화면 표시가 같은 값을 쓴다. 화면에 보일 한글 이름은 상수에서 매핑한다.

## 4. Supabase 규칙 (반드시 적용)

- 클라이언트는 `lib/supabase/client.ts`(클라이언트 컴포넌트용), `lib/supabase/server.ts`(서버 컴포넌트용) 두 파일만 쓴다. 이미 있으면 재사용하고 새로 만들지 않는다.
- 테이블을 생성할 때와 기존 테이블에 액세스할 때 항상, anon과 authenticated 역할이 PostgREST API로 접근할 수 있도록 명시적인 GRANT 문(SELECT, INSERT, UPDATE, DELETE 등)을 반드시 포함한다. 기존 테이블에 GRANT가 없으면 추가한다.
- RLS를 활성화하고, 인증된 사용자(authenticated)만 읽고 쓸 수 있는 Policy를 함께 작성한다. 기존 테이블에 RLS·Policy가 없으면 추가한다. 사용자 데이터는 `auth.uid() = user_id`인 행만 허용한다.
- 사용자 테이블의 `user_id`는 `default auth.uid()`, `auth.users(id)` 외래키, `on delete cascade`로 만든다.
- 여러 테이블을 함께 바꾸거나 조작되면 안 되는 값(금액, 포인트 등)을 바꾸는 작업은 DB 함수(RPC)로 만든다: `security definer`, `set search_path = public`, public에서 execute를 revoke하고 authenticated에만 grant, 하나의 트랜잭션으로 처리.
- 스키마 변경은 supabase MCP로 하고, 끝나면 테이블 구조·외래키·RLS 정책·함수 목록을 출력해서 확인한다.
- 기존 테이블의 실제 컬럼명·기본키는 추측하지 말고 MCP로 먼저 확인한 뒤 연결한다.

## 5. 구글 로그인 규칙

- 로그인은 Supabase Auth의 Google 로그인만 쓴다. 명세에 없으면 이메일 로그인·회원가입 화면을 따로 만들지 않는다.
- 로그인 상태는 전역 AuthContext로 관리하고, 모든 화면은 AuthContext에서 사용자 정보를 가져온다.
- 로그인한 사용자는 `public.users` 테이블에 자동으로 저장되게 한다(auth.users 트리거 방식). 이미 있으면 재사용한다.
- OAuth 콜백 경로는 `/auth/callback`으로 통일하고, 로그인 후에는 메인 페이지로 보낸다.
- 구글 Client ID·Client Secret은 Supabase 대시보드에만 입력한다. 코드와 `.env.local`에 넣지 않는다.
- 로그인이 필요한 페이지에 비로그인으로 접근하면 메인 페이지로 redirect한다.

## 6. 보안·환경 변수

- 키는 `.env.local`에만 둔다. 코드·프롬프트·커밋에 키를 쓰지 않는다.
- `NEXT_PUBLIC_` 접두사는 공개돼도 되는 값(Supabase URL, publishable/anon key, 결제 client key 등)에만 붙인다. secret key에는 절대 붙이지 않는다.
- service role key 같은 비밀 키는 `import 'server-only'`를 넣은 서버 전용 파일이나 API Route에서만 쓴다.
- 관리자 비밀번호 같은 값은 클라이언트 코드에 하드코딩하지 않고 서버 환경변수로만 비교한다.
- 토큰·비밀번호를 채팅으로 요구하지 않는다.

## 7. GitHub 업로드 규칙

- 커밋·푸시는 내가 요청할 때만 한다.
- 푸시 전에 확인한다: `.gitignore`에 `.env*`, `node_modules`, `.next`, `.agents/`(MCP 설정에 액세스 토큰이 들어 있음)가 포함돼 있는지, 올라갈 파일에 키 형태의 문자열이 없는지.
- 푸시 전에 `npm run build`가 통과해야 한다.
- git 인증(Personal access token 등)은 내가 터미널에서 직접 설정한다. 토큰을 프롬프트나 파일에 받지 않는다.
- 커밋 메시지는 한국어 한 줄로, 그 단계에서 한 일을 쓴다.

## 8. Vercel 배포 규칙

- 배포 단계 보고에는 Vercel에 등록해야 할 환경 변수 **이름** 목록을 넣는다(값은 쓰지 않는다). `.env.local`을 import해서 한 번에 등록할 수 있다고 안내한다.
- 배포 후 내가 직접 할 설정을 체크리스트로 넣는다:
  - Google Cloud Console → 승인된 JavaScript 원본에 배포 URL 추가(끝에 `/` 없이)
  - Supabase → Authentication → URL Configuration → Redirect URLs에 `[배포주소]/auth/callback` 추가
  - 그 밖에 외부 서비스의 콜백·리디렉션 URL이 있으면 함께 표시

## 9. UI 규칙

- 디자인 기준은 `DESIGN.md`와 첨부 이미지가 있으면 그것을 따른다. 없으면 아래 기본값을 쓴다.
- shadcn/ui 컴포넌트를 먼저 쓴다. 헤더, 페이지네이션, 토스트, 모달은 만들어 둔 것을 재사용한다.
- 폰트 Pretendard + Noto Sans, 라이트/다크 모드, 모바일 반응형.
- 이모지 대신 lucide-react 아이콘을 쓴다.
- 비동기 작업에는 로딩 표시, 중복 클릭 방지, 성공·실패 토스트를 넣는다.
- 애니메이션, 그라데이션, 장식 효과 같은 디자인 다듬기는 요청이 있을 때만 한다.

## 10. 완료 보고 형식 (매 단계 끝, 이 형식만 사용)

```
## 완료: <단계명>
- 변경: `경로` — 한 줄 요약 (파일마다 1줄)
- DB: 변경 내용 또는 "없음"
- 검증: npm run build 통과 / 실패(원인 1줄)
- 직접 확인할 것: 시나리오 1~3개
- 남은 문제: 없음 / 내용

## 추가 기능 제안 (구현하지 않음 — 있을 때만, 최대 3개)
| # | 제안 | 이유 | 작업량(S/M/L) | 넣을 단계 |
| - | ---- | ---- | ------------ | -------- |
```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
