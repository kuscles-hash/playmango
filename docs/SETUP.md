# 로그인 · 실시간 날씨 · 길찾기 켜는 방법

세 기능은 **키를 넣어야 켜져요.** 키가 없으면 사이트는 지금처럼 동작해요 (리뷰는 브라우저에만 저장, 날씨는 직접 선택, 이동 시간은 어림값).

순서대로 하시면 되고, 하나씩 따로 켜도 괜찮아요.

> ⚠️ 발급받은 키는 채팅이나 GitHub에 붙여넣지 마세요. **Vercel 설정 화면에만** 넣어요.

---

## 1. 로그인 + 공유 리뷰 + 인증 사진 (Supabase)

### 1-1. 프로젝트 만들기
1. https://supabase.com → **Start your project** → GitHub 계정으로 가입
2. **New project**
   - Name: `playmango`
   - Database Password: **Generate a password** 누르고, 안전한 곳에 적어두기
   - Region: **Northeast Asia (Seoul)**
3. **Create new project** → 1~2분 기다리기

### 1-2. 데이터베이스 설정 (복사 → 붙여넣기 한 번)
1. 왼쪽 메뉴 **SQL Editor** → **New query**
2. 저장소의 `supabase/schema.sql` 파일 내용을 **전부** 복사해서 붙여넣기
3. 오른쪽 아래 **Run** → `Success. No rows returned` 가 나오면 끝

### 1-3. 사이트 주소 등록
1. **Authentication → URL Configuration**
2. Site URL: `https://play-mango.vercel.app`
3. Redirect URLs → **Add URL**: `https://play-mango.vercel.app/**`

### 1-4. 카카오 로그인
카카오 개발자 사이트와 Supabase 양쪽에 설정해요.

**카카오 개발자 (https://developers.kakao.com)**
1. 로그인 → **내 애플리케이션 → 애플리케이션 추가하기** (앱 이름: playmango)
2. **앱 키**에서 **REST API 키** 확인 (아래 Supabase와 4번 길찾기에 써요)
3. **카카오 로그인** → 활성화 **ON**
4. **카카오 로그인 → Redirect URI** 에 추가:
   `https://<Supabase 프로젝트 주소>.supabase.co/auth/v1/callback`
   (Supabase → Project Settings → API 의 Project URL 뒤에 `/auth/v1/callback` 을 붙인 것)
5. **카카오 로그인 → 보안 → Client Secret** → 코드 생성 → 활성화 상태 **사용함**
6. **동의항목**: 닉네임 **필수 동의**. 이메일은 비즈 앱 전환이 필요할 수 있어서 처음엔 안 받아도 돼요.
7. **플랫폼 → Web** → 사이트 도메인에 `https://play-mango.vercel.app` 추가

**Supabase**
1. **Authentication → Sign In / Providers → Kakao** 켜기
2. REST API Key 칸에 카카오 **REST API 키**, Client Secret 칸에 위 5번 **Client Secret** 입력
3. 이메일을 받지 않았다면 **Allow users without an email** 켜기
4. **Save**

### 1-5. (선택) 구글 로그인
카카오만 쓰려면 Vercel에 `NEXT_PUBLIC_LOGIN_PROVIDERS=kakao` 를 넣으면 구글 버튼이 숨겨져요.
구글도 쓰려면 Supabase → Authentication → Providers → **Google** 화면의 안내대로 Google Cloud에서 OAuth 클라이언트를 만들어 넣어요.

### 1-6. 내 계정을 운영자로 등록 (인증 사진 검토용)
1. 사이트를 다시 배포한 뒤(3번), 사이트에서 **로그인 한 번**
2. Supabase → **Authentication → Users** → 내 계정의 **User UID** 복사
3. **SQL Editor → New query** 에 아래를 붙여넣고, UID 부분만 바꿔서 **Run**
   ```sql
   insert into public.admins (user_id) values ('여기에-User-UID');
   ```
4. 사이트를 새로고침하면 위쪽에 **인증 검토** 버튼이 생겨요 (주소: `/admin`)

---

## 2. 실시간 날씨 (기상청)

1. https://www.data.go.kr 가입·로그인
2. 검색창에 **기상청_단기예보** 검색 → **기상청_단기예보 ((구)_동네예보) 조회서비스** → **활용신청**
3. 활용 목적 간단히 적고 신청 → 보통 바로 승인돼요
4. **마이페이지 → 데이터활용 → Open API → 활용신청 현황** → 해당 서비스 클릭
5. **일반 인증키 (Decoding)** 값을 복사 → 아래 3번에서 `KMA_SERVICE_KEY` 로 넣어요

> 승인 직후 1시간 정도는 키가 동작하지 않을 수 있어요. 그동안 사이트는 직접 고른 날씨를 써요.

---

## 3. 길찾기 이동 시간 (카카오모빌리티)

1. 1-4에서 만든 카카오 앱의 **REST API 키**를 그대로 써요
2. https://developers.kakaomobility.com 에 카카오 계정으로 로그인해서 **길찾기 API 사용 조건과 무료 사용량**을 확인하세요. 사용 신청이 필요하면 신청해요.
3. 아래 Vercel 설정에서 `KAKAO_REST_API_KEY` 로 넣어요

> 사이트는 같은 동네(약 1km)에서 같은 시간대에 다시 계산하지 않도록 30분 동안 결과를 저장해서 호출 수를 줄여요. 그래도 이용자가 아주 많아지면 무료 사용량을 넘을 수 있으니 콘솔에서 사용량을 가끔 확인해주세요.

---

## 4. Vercel에 키 넣기 → 다시 배포

1. Vercel → `playmango` 프로젝트 → **Settings → Environment Variables**
2. 아래 값을 하나씩 **Add** (Environment는 Production, Preview 모두 체크)

| 이름 | 값 | 어디서 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://xxxx.supabase.co` | Supabase → Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJ...` 또는 `sb_publishable_...` | 같은 화면의 anon / publishable 키 (**service_role 키는 절대 넣지 마세요**) |
| `NEXT_PUBLIC_LOGIN_PROVIDERS` | `kakao` 또는 `kakao,google` | 쓰는 로그인만 |
| `KMA_SERVICE_KEY` | 일반 인증키 (Decoding) | 공공데이터포털 |
| `KAKAO_REST_API_KEY` | REST API 키 | 카카오 개발자 |

3. **Deployments** → 맨 위 배포의 **⋯ → Redeploy**
   (`NEXT_PUBLIC_` 값은 다시 배포해야 반영돼요)

---

## 5. 전국 장소 불러오기 (한국관광공사)

1. 공공데이터포털에서 **한국관광공사_국문 관광정보 서비스_GW** 와 **한국관광공사_무장애 여행 정보_GW** 를 활용신청해요. 날씨와 같은 계정이면 키도 같아서 Vercel 에 새로 넣을 건 없어요. (다른 키를 쓰려면 `TOUR_API_KEY` 로 넣어요.)
2. Supabase SQL Editor 에서 `supabase/schema.sql` 전체를 **한 번 더** 실행해요. 장소를 담는 `places` 표가 생겨요. 여러 번 실행해도 안전해요.
3. 사이트에 운영자로 로그인 → **인증 검토** → 아래 **장소 불러오기** 에서
   - **1. 목록 불러오기**: 지역(또는 전국)을 골라 누르면 아이와 갈 만한 곳을 저장해요.
   - **2. 상세 정보 채우기**: 운영 시간·요금·주차·유모차·수유실을 채워요. 공공데이터는 하루 1,000번까지라 며칠에 나눠 눌러요.
4. 장소가 하나라도 저장되면 홈 화면이 예시 장소 대신 공공데이터 장소로 바뀌어요.

## 잘 켜졌는지 확인

| 기능 | 확인 방법 |
|---|---|
| 실시간 날씨 | 오른쪽 위에 `3°C 추운 날`처럼 **기온**이 보이고, 맨 아래에 "날씨: 기상청" |
| 길찾기 | 출발 위치를 고르고 찾기 → 결과 위 안내가 "카카오 길찾기 기준이에요" |
| 로그인 | 위쪽에 **로그인** 버튼 → 카카오 로그인 → 돌아오면 **로그아웃** 버튼 |
| 공유 리뷰 | 다른 기기(휴대폰)에서도 내가 쓴 리뷰가 보여요 |
| 인증 사진 | 사진을 올리면 "인증 확인 중" → `/admin` 에서 승인 → "✓ 방문 인증" |
