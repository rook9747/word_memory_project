# VocaQuest — 단어 암기 웹서비스

내 단어 덱을 FSRS 간격 반복으로 복습하는 웹 서비스입니다.
Next.js(App Router) + TypeScript + Tailwind CSS + shadcn/ui, Supabase(Postgres·Auth·RLS·DB 함수), ts-fsrs, Papa Parse, SheetJS.

## 로컬 실행

1. Node.js 22 이상을 설치합니다.
2. 패키지를 설치합니다.
   ```bash
   npm install
   ```
3. `.env.example`을 `.env.local`로 복사하고 Supabase 값을 채웁니다.
4. 아래 'Supabase 설정'의 마이그레이션을 적용합니다.
5. 개발 서버를 실행합니다.
   ```bash
   npm run dev
   ```
   http://localhost:3000 을 엽니다.

| 명령 | 하는 일 |
| ---- | ------- |
| `npm run dev` | 개발 서버 |
| `npm run build` | 프로덕션 빌드(타입 검사 포함) |
| `npm test` | Vitest 단위 테스트(가져오기 파서·FSRS 연동·복습 큐) |

## Supabase 설정

### 1. 스키마

`supabase/migrations/`의 SQL을 파일 이름 순서대로 적용합니다(Supabase MCP, Supabase CLI `supabase db push`, 또는 SQL Editor에 붙여넣기).

| 파일 | 내용 |
| ---- | ---- |
| `…_profiles.sql` | profiles, 가입 시 프로필 자동 생성 트리거, 컬럼 단위 UPDATE 권한 |
| `…_decks_cards.sql` | folders, decks, cards (덱 안 단어 중복 금지) |
| `…_study.sql` | card_states, review_logs, study_sessions, `toggle_star` 함수 |
| `…_economy.sql` | reward_config(보상 수치), wallet_transactions, items, user_items |
| `…_submit_review.sql` | 복습 저장 + 보상 지급 함수 `submit_review` |

모든 테이블에 RLS가 켜져 있고, 재화·복습 기록은 DB 함수로만 쓸 수 있습니다. 보상 수치·상한은 `reward_config` 테이블 한 행에서 바꿉니다.

### 2. 로그인(이메일·구글)

- **익명 로그인(필수, 로그인 화면을 넣기 전까지):** Authentication → Sign In / Providers → 'Allow anonymous sign-ins'를 켭니다. 처음 방문하면 게스트 계정이 자동으로 만들어져 바로 메인 화면이 열립니다. 게스트 데이터는 그 브라우저에서만 이어집니다.
- **이메일:** Authentication → Sign In / Providers → Email을 켭니다. 가입 확인 메일은 기본으로 켜 둡니다. 무료 기본 메일 발송은 시간당 보낼 수 있는 양이 적어서, 테스트 중 막히면 'Confirm email'을 잠시 끕니다.
- **구글:**
  1. Google Cloud Console → API 및 서비스 → 사용자 인증 정보에서 OAuth 클라이언트 ID(웹 애플리케이션)를 만듭니다.
  2. 승인된 리디렉션 URI에 `https://<프로젝트-ref>.supabase.co/auth/v1/callback`을 넣습니다.
  3. 승인된 JavaScript 원본에 `http://localhost:3000`과 배포 주소를 넣습니다(끝에 `/` 없이).
  4. Supabase → Authentication → Sign In / Providers → Google에 Client ID·Client Secret을 넣습니다. 이 값은 코드와 `.env.local`에 넣지 않습니다.
- **URL 설정:** Authentication → URL Configuration
  - Site URL: 배포 주소(로컬만 쓸 때는 `http://localhost:3000`)
  - Redirect URLs: `http://localhost:3000/auth/callback`, `<배포 주소>/auth/callback`

## Vercel 배포

1. GitHub 저장소를 Vercel에 가져옵니다(Framework: Next.js).
2. Environment Variables에 아래 이름을 등록합니다. `.env.local`을 가져오기(Import)로 한 번에 넣을 수 있습니다.
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
3. 배포 후 할 일:
   - Google Cloud Console → 승인된 JavaScript 원본에 배포 주소 추가(끝에 `/` 없이)
   - Supabase → Authentication → URL Configuration → Redirect URLs에 `<배포 주소>/auth/callback` 추가, Site URL을 배포 주소로

## 폴더 구조

```
app/(app)/        헤더·사이드바가 있는 화면 (/, /decks, /decks/[id], /decks/[id]/edit, /settings)
app/(study)/      전체 화면 학습 (/study/review, /study/flashcards)
app/auth/callback 구글 로그인·가입 확인 메일 처리
components/       화면 조각 (layout, deck, import, study, settings, common, ui=shadcn)
contexts/         AuthContext(로그인·프로필), LibraryContext(폴더·덱)
lib/              constants, fsrs, queue, import(parse·files), data(Supabase 호출), tts, day(Asia/Seoul)
supabase/migrations/  DB 스키마
tests/            Vitest
```
