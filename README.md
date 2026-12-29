# 🧭 문화산책 (Culture Walk)

한국관광공사 **TourAPI(공공데이터포털 KorService2)**, **서울 열린데이터광장 문화행사 정보**, **KOPIS 공연예술통합전산망**, **대구 공연·전시 정보**의 전국 문화행사·축제·공연·전시·체험 데이터를 수집하여, **카카오 지도(Kakao Maps SDK)** 위에서 위치 기반으로 직관적으로 탐색할 수 있는 반응형 웹 애플리케이션입니다.

Next.js 16 App Router, Cloudflare Workers, Cloudflare D1(SQLite), Cloudflare KV를 기반으로 엣지(Edge) 환경에서 초고속 응답과 높은 안정성을 제공하도록 설계되었습니다.

---

공연이나 축제를 보려면 지도에서 지역을 이동하거나 검색·카테고리로 범위를 좁힐 수 있습니다. 개발 환경을 처음 설정하는 경우 아래 **로컬 개발 환경 구축**의 환경 변수와 로컬 D1 마이그레이션 절차를 먼저 확인하세요. 테스트에는 [npm 스크립트](package.json)와 [tests/](tests/)를 참고하세요.

## 📌 주요 특징 및 기능

### 1. 지도 기반 실시간 문화행사 탐색
- **카카오 지도 연동**: 지도 뷰포트에 맞춘 마커 시각화, 부드러운 지도 이동 및 줌 컨트롤
- **카테고리 필터**: 축제, 공연, 전시, 교육·체험 등 테마별 즉시 필터링
- **지역 필터**: 현재 행사 데이터에 포함된 광역 지역(예: 서울, 부산 등)을 자동 추출해 필터링
- **날짜 필터**: 오늘·이번 주말·이번 달에 열리는 행사만 모아보기(한국 날짜 기준)
- **무료 행사 필터**: 무료 행사만 모아보기 토글 지원
- **키워드 실시간 검색**: 행사 제목, 장소, 설명 대상 즉시 검색
- **내 위치 기반 거리 계산**: Geolocation API를 통해 현재 위치로부터의 거리를 계산하고 거리순/최신순 정렬 지원
- **SDK 안정성 보장**: Kakao Maps JavaScript SDK의 단일 플라이트(Single-flight) 로딩, 타임아웃 감지 및 실패 시 자동 복구/재시도 처리

### 2. 반응형 바텀시트 & 대시보드 인터페이스
- **모바일/데스크톱 대응**: 모바일에서는 스와이프 가능한 Bottom Sheet, 데스크톱에서는 쾌적한 사이드 패널 제공
- **가상화 리스트(`@tanstack/react-virtual`)**: 긴 행사 목록에서도 렌더링 대상을 제한해 스크롤 부하를 줄이는 무한 스크롤 구성
- **상세 정보 시트 (`/map/[id]`)**: 행사 개요, 기간, 장소, 요금, 주최/주관, 이용 대상, 이미지 갤러리, 공식 홈페이지 및 예매 링크 제공
- **무장애 정보**: 한국관광공사 무장애 여행정보에서 행사 또는 행사장(이름이 같고 1km 이내)의 휠체어, 시각·청각 장애, 영유아 동반 편의 정보를 찾아 보여줍니다. 정보가 없는 행사는 "등록된 정보 없음"으로 표시하며 이용 가능 여부를 추측하지 않습니다.
- **찜한 행사 (`/saved`)**: 로그인 없이 브라우저 `localStorage`에 저장하고, 화면을 열 때 최신 일정으로 갱신
- **캘린더 추가**: 방문 날짜를 골라 iCalendar 파일(전날 오전 9시 알림 포함) 또는 구글 캘린더로 추가
- **탐색 상태 보존 (`exploreState`)**: 행사 상세 페이지 진입 후 목록으로 복귀해도 검색어, 카테고리, 지역 필터, 정렬 모드, 스크롤 위치 완벽 복원

### 3. SEO & 웹 표준 & 접근성 최적화
- **동적 메타데이터 & SNS 공유**: 각 행사별 상세 페이지(`/map/[id]`) 고유 OpenGraph 태그 및 Twitter Card 자동 생성
- **구조화 데이터 (JSON-LD)**: 검색엔진 크롤러를 위한 Schema.org `Event`, `WebSite`, `Organization` 구조화 데이터 내장
- **사이트맵 자동 생성**: `/sitemap.xml`을 통한 전체 행사 페이지 색인 지원
- **다크 모드 / 라이트 모드**: 프로젝트 전용 `ThemeProvider`가 light/dark/system 선택과 OS 테마 변경, `localStorage` 동기화를 관리합니다. 지도 캔버스는 다크 모드에서 별도 명도 보정을 적용합니다.
- **자체 호스팅 한글 폰트**: 본문용 Wanted Sans Variable과 포스터 제목용 Gasoek One을 `/public/assets/fonts`에서 직접 제공해 런타임 외부 CDN 의존성을 제거했습니다.
- **접근성(A11y)**: 다이얼로그 포커스 트랩(`useDialogFocusTrap`), WAI-ARIA 속성 준수 및 키보드 네비게이션 대응

### 4. 고신뢰성 데이터 동기화 엔진
- **스냅샷 기반 격리 동기화**: TourAPI의 `searchFestival2` API로 현재·예정 행사를 수집하여 스테이징(Staging) 테이블에서 검증 후 무중단 반영
- **공연·전시·교육 보강**: 서울시 문화행사 정보(`culturalEventInfo`)와 KOPIS 전국 공연(`pblprfr`)을 각각 별도 스냅샷으로 반영합니다. KOPIS 목록에는 좌표가 없어, 시간별 상세 갱신이 공연시설 좌표를 채운 뒤 공개됩니다. 대구 공연·전시(`cultural-events`)는 인증키 없이 수집하며, 좌표가 없어 TourAPI 문화시설·관광지와 KOPIS 공연장에서 같은 이름을 찾은 행사만 공개합니다. 출처마다 급감 보호와 종료 처리가 독립적이라 한 출처가 실패해도 TourAPI 동기화는 계속되고, 여러 출처에 있는 행사는 TourAPI, 서울, KOPIS, 대구 순으로 하나만 남깁니다.
- **급감 방지 안전장치**: 수집된 데이터가 기존 활성 행사의 70% 미만으로 급감할 경우 운영 DB 반영을 중단하여 데이터 유실 원천 차단
- **좌표 및 날짜 보정**:
  - 한국 경위도 범위(위도 33~39.8, 경도 124~132) 밖이거나 위경도가 역전(Swapped)된 데이터 자동 감지 및 보정
  - KST(한국 표준시, UTC+9) 15:00 UTC 날짜 경계선 기준의 정확한 당일 행사 판별
- **분산 락 & 하트비트**: D1 데이터베이스 기반 소유권 락(`acquireInitializeLock`)과 하트비트 갱신을 통해 동시 동기화 충돌 방지
- **KV 우선 read model + D1 read-through 복구**: 평상시 공개 조회는 KV read model에서 처리하고 D1은 TourAPI 동기화와 영구 저장소 역할에 집중합니다. 다만 KV read model이 비어 있거나 상세 캐시가 누락·구버전이면 Paid D1을 안전한 read-through 소스로 사용하고 성공 결과를 KV에 다시 게시하여 사용자 503과 정보 누락을 줄입니다.
- **2단계 상세 수집**: 목록 수집 시에는 기본 정보만 빠르게 적재하고, 1시간 단위 백그라운드 크론에서 `detailCommon2`, `detailIntro2`, `detailInfo2`, `detailImage2`를 점진적으로 동기화합니다. 상세 KV cache miss 시에는 해당 행사 1건만 D1에서 읽어 풍부한 상세를 즉시 제공하고 KV에 write-through합니다.
- **원본 수집과 캐시 복구 분리**: 스케줄러는 D1 실행 이력으로 원본의 최신성을 판단합니다. DB 반영 후 KV 게시만 실패하면 D1과 공개 캐시를 비교하여 캐시만 복구하고, 누락 행사 횟수를 다시 증가시키지 않습니다. 필수 상세가 비거나 페이지 ID가 중복된 외부 응답은 정상 스냅샷으로 반영하지 않습니다.

---

## 🛠 기술 스택 (Tech Stack)

| 구분 | 사용 기술 |
| :--- | :--- |
| **Framework** | Next.js 16 (App Router, webpack mode), React 19, TypeScript |
| **Styling** | Tailwind CSS 3, Sass (SCSS), Framer Motion, Lucide React |
| **Platform** | Cloudflare Workers, OpenNext (`@opennextjs/cloudflare` 1.21.2) |
| **Database** | Cloudflare D1 (Serverless SQLite), Drizzle schema and row types |
| **Caching** | Cloudflare KV (`CULTURE_CACHE`), Cloudflare Workers Cache, Cloudflare Images (`IMAGES`) |
| **External APIs** | 공공데이터포털 한국관광공사 TourAPI (KorService2), 카카오 지도 SDK |
| **Virtualization** | @tanstack/react-virtual |
| **Testing** | Node.js Test Runner with `tsx` (TypeScript 기반 테스트 러너) |

---

## 📂 프로젝트 구조 (Project Structure)

```text
culture-walk/
├── src/
│   ├── app/                    # Next.js App Router (페이지 및 API 엔드포인트)
│   │   ├── about/              # 서비스 소개 페이지
│   │   ├── api/
│   │   │   ├── cultures/       # 행사 목록/상세 조회 API (KV 우선 + D1 read-through 복구)
│   │   │   │   └── [id]/       # 행사 상세 조회 API (KV 상세 캐시 + D1 read-through + 목록 요약 fallback)
│   │   │   ├── health/         # KV read model freshness 기반 경량 헬스체크 API
│   │   │   └── initialize/     # TourAPI 데이터 수동 동기화 엔드포인트
│   │   ├── contact/            # 문의 페이지
│   │   ├── map/                # 메인 지도 탐색 화면
│   │   │   └── [id]/           # 행사 상세 모달/시트 및 SEO 메타데이터
│   │   ├── privacy/            # 개인정보처리방침
│   │   ├── layout.tsx          # 루트 레이아웃 (SEO 메타데이터, 폰트, 공급자)
│   │   ├── page.tsx            # 메인 문화행사 피드
│   │   └── sitemap.ts          # 동적 sitemap.xml 생성기
│   ├── cache/                  # Cloudflare KV 캐시 유틸리티 (목록/상세 캐싱)
│   ├── components/             # UI 컴포넌트
│   │   ├── BottomSheet/        # 하단 시트 컴포넌트 (모바일/데스크톱 반응형)
│   │   ├── Header/             # 상단 내비게이션 바 & 로고 & 테마 토글
│   │   ├── Map/                # 카카오맵 뷰, 마커, 줌/위치 컨트롤, 대시보드
│   │   ├── SideMenu/           # 사이드 드로어 메뉴
│   │   └── Toast/              # 전역 토스트 알림
│   ├── context/                # 전역 상태 (CultureContext, BottomSheetContext 등)
│   ├── db/                     # D1 repository에서 사용하는 Drizzle 스키마와 row 타입
│   ├── hooks/                  # 커스텀 훅 (API 에러, 다이얼로그 포커스 등)
│   ├── server/                 # Cloudflare 바인딩 및 SQLite 에러 핸들러
│   ├── services/               # 핵심 도메인 로직 (동기화, 정규화, 분산 락, TourAPI 통신)
│   ├── styles/                 # 전역 엔트리 + foundation/info/map/component SCSS 모듈
│   ├── types/                  # 전역 TypeScript 타입 정의
│   └── utils/                  # 순수 유틸리티 (좌표 변환, 날짜, 정렬, Kakao SDK 로더)
├── db/
│   ├── migrations/             # D1 데이터베이스 마이그레이션 SQL 파일들
│   └── schema.sql              # 전체 스키마 참조본
├── tests/                      # 단위 및 통합 테스트 파일
├── worker.js                   # Cloudflare Worker 진입점 (OpenNext 연동 + Cron 트리거)
├── wrangler.jsonc              # Cloudflare Workers / D1 / KV / Cron 설정 파일
└── open-next.config.ts         # OpenNext Cloudflare 어댑터 설정
```

---

## 🚀 로컬 개발 환경 구축 (Getting Started)

### 1. 요구 사항
- **Node.js**: `v22.13.0` 이상의 22.x 또는 `v24.0.0` 이상
- **npm**: `v10.0.0` 이상
- **Windows 개발자**: 일반 Next.js 개발/테스트는 Windows에서 지원합니다. `cf:build`는 Docker의 Linux 엔진이 실행 중이면 전용 Linux 볼륨에서 의존성 설치와 빌드를 수행하고 검증된 Worker 결과만 가져옵니다. 의존성과 Next.js 빌드 캐시는 다음 빌드에 재사용합니다. Docker가 없으면 네이티브 Windows의 best-effort 경로를 사용하며, `CULTURE_BUILD_BACKEND=native` 또는 `docker`로 명시할 수도 있습니다. 실제 CI/CD는 기존 Ubuntu runner에서 직접 빌드합니다.

### 2. 의존성 설치
```bash
npm install
```

### 3. 환경 변수 설정
프로젝트 루트에 `.env.local` (또는 `.env`) 파일을 생성하고 다음 변수를 입력합니다:

```bash
cp .env.example .env.local
```

#### 필수 환경 변수
| 변수명 | 설명 | 예시 |
| :--- | :--- | :--- |
| `TOUR_API_BASE_URL` | 한국관광공사 TourAPI 엔드포인트 | `https://apis.data.go.kr/B551011/KorService2` |
| `TOUR_API_KEY` | 공공데이터포털 일반 인증키 (Decoding 키 권장) | `YOUR_TOUR_API_KEY` |
| `SEOUL_OPEN_API_KEY` | [서울 열린데이터광장](https://data.seoul.go.kr/together/mypage/actkeyMain.do) 일반 인증키. 없으면 서울 공연·전시 수집만 건너뜁니다 | `YOUR_SEOUL_OPEN_API_KEY` |
| `KOPIS_API_KEY` | [KOPIS](https://kopis.or.kr/por/cs/openapi/openApiInfo.do?menuId=MNU_00074) 인증키(PC에서 발급). 없으면 KOPIS 공연 수집만 건너뜁니다 | `YOUR_KOPIS_API_KEY` |
| `KAKAO_MAP_APP_KEY` | 카카오 개발자 콘솔의 **JavaScript 키** | `YOUR_KAKAO_JAVASCRIPT_KEY` |
| `SYNC_TOKEN` | 동기화 API(`/api/initialize`) 보호용 비밀 토큰 | `임의의_보안_토큰` |

> 무장애 정보도 `TOUR_API_KEY`로 하루 한 번 수집하며 [무장애 여행 정보](https://www.data.go.kr/data/15101897/openapi.do) 활용신청이 필요합니다.

#### 선택 환경 변수 (SEO 및 부가 기능)
| 변수명 | 설명 | 예시 |
| :--- | :--- | :--- |
| `SITE_URL` | 서비스 기본 도메인 | `https://culturewalk.gangmin.dev` |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Google Analytics 4 측정 ID | `G-XXXXXXXXXX` |
| `GOOGLE_SITE_VERIFICATION` | 구글 서치 콘솔 소유권 확인 토큰 | `검증_토큰` |
| `NAVER_SITE_VERIFICATION` | 네이버 서치어드바이저 소유권 확인 토큰 | `검증_토큰` |
| `NEXT_PUBLIC_ADSENSE_CLIENT_ID` | 구글 애드센스 클라이언트 ID | `ca-pub-xxxxxxxxxxxxxxxx` |
| `NEXT_PUBLIC_CONTACT_EMAIL` | 문의 페이지 노출용 이메일 | `contact@yourdomain.com` |

### 4. 로컬 D1 데이터베이스 마이그레이션
Cloudflare D1 로컬 SQLite 인스턴스에 테이블 스키마를 적용합니다:

```bash
npm run db:migrate:local
```

`wrangler.jsonc`의 D1/KV 바인딩은 로컬 개발에서 로컬 에뮬레이터를 사용하도록 설정되어 있습니다. 목록·지도·상세 UI 개발에 필요한 샘플 데이터를 운영 D1에서 명시적으로 한 번 추출하고, 이후에는 저장된 로컬 스냅샷만 사용합니다:

```bash
npm run db:migrate:local
npm run db:seed:local:from-production
npm run dev
```

`db:seed:local:from-production`은 기본 200건의 행사와 연결된 `culture_tour_api_details`를 운영 D1에서 읽어 `.local/culture-walk-sample.sql`로 저장한 뒤 로컬 D1에 적용합니다. 운영 샘플을 다시 갱신할 때만 이 명령을 실행합니다. 샘플 크기는 다음처럼 바꿀 수 있습니다:

```bash
npm run db:seed:local:from-production -- --limit 100 --per-category 25
```

이후에는 다음 명령만 사용하며 운영 네트워크에 접근하지 않습니다:

```bash
npm run db:seed:local
```

로컬 seed는 저장된 스냅샷으로 로컬 `cultures`와 `culture_tour_api_details`를 갱신하고, 로컬 동기화 보조 테이블과 KV 캐시를 정리합니다. `from-production` 실행 시에도 운영 D1에는 읽기만 수행하며 운영 KV, 운영 동기화 이력·락은 변경하지 않습니다. `.local/`은 로컬 전용 샘플 파일이므로 Git에 커밋하지 않습니다.

### 5. 개발 서버 실행
```bash
npm run dev
```
브라우저에서 [http://localhost:3000](http://localhost:3000)으로 접속하면 문화행사 피드가 표시되고, 지도 탐색은 `/map`에서 확인할 수 있습니다.

---

## ⚙️ 실행 스크립트 (NPM Scripts)

| 명령어 | 설명 |
| :--- | :--- |
| `npm run dev` | 로컬 개발 서버 실행 (`next dev --webpack`) |
| `npm run build` | 프로덕션 Next.js 빌드 (`next build --webpack`) |
| `npm run start` | 빌드된 Next.js 서버 실행 |
| `npm test` | 전체 테스트 스위트 실행 (`tsx --test tests/**/*.test.ts`) |
| `npm run security:audit` | 의존성 보안 검사. 검토된 개발 전용 예외를 제외한 중간 이상 취약점과 검사 실패는 CI/CD 차단 |
| `npm run security:worker` | 검토 예외 패키지가 Worker 빌드에 포함되면 CI/CD 차단 |
| `npm run test:changed` | 변경과 연결된 단위 테스트만 실행. 공통 설정이나 추적할 수 없는 변경은 전체 테스트로 전환 |
| `npm run typecheck` | TypeScript 정적 타입 검사 (`tsc --noEmit`) |
| `npm run lint` | ESLint 코드 스타일 및 규칙 검사 |
| `npm run test:e2e:run` | 격리된 로컬 D1/KV와 Playwright Chromium으로 모바일/데스크톱 브라우저 회귀 테스트 실행 |
| `npm run test:e2e` | 앱·설정·의존성·환경이 같으면 기존 로컬 Worker 빌드를 재사용하고 격리된 D1/KV를 새로 준비해 E2E 실행 |
| `npm run smoke:production` | 운영 도메인의 health/feed/detail/map/sitemap 및 Edge cache 응답 시간을 검증 |
| `npm run db:migrate:local` | 로컬 Cloudflare D1 인스턴스에 마이그레이션 적용 |
| `npm run db:migrations:check` | D1 마이그레이션 파일명·번호 중복·연속성을 검증 |
| `npm run db:seed:local` | 저장된 로컬 샘플 스냅샷을 운영 접근 없이 로컬 D1에 적용 |
| `npm run db:seed:local:from-production` | 운영 D1에서 샘플과 상세 데이터를 추출해 로컬 스냅샷 갱신 |
| `npm run db:migrate:remote` | 원격 Cloudflare D1 프로덕션 DB에 마이그레이션 적용 |
| `npm run cf:build` | Windows에서는 가능한 경우 Linux 볼륨으로, Linux CI에서는 직접 Cloudflare Workers 빌드 |
| `npm run preview` | OpenNext 빌드 후 Wrangler 로컬 에뮬레이터 실행 |
| `npm run deploy` | 플랫폼 preflight 후 OpenNext 빌드 및 Cloudflare Workers 프로덕션 배포 |
| `npm run deploy:verified` | CI/CD 전용: 성공한 CI에서 받은 동일 커밋의 Worker 빌드를 재빌드 없이 배포 |
| `npm run cf:typegen` | Cloudflare Worker 환경변수/바인딩 타입 정의 갱신 |

개발 중에는 `npm run test:changed`로 현재 작업 변경과 관련된 단위 테스트만 실행합니다.
커밋 전에는 전체 테스트를 실행하며 CI에서도 항상 전체 테스트와 브라우저 검증을 유지합니다.
검사 대상만 확인하려면 `npm run test:changed -- --list`, 다른 기준 커밋과 비교하려면
`npm run test:changed -- --base origin/main`을 사용합니다. Windows PowerShell에서 옵션을
전달할 때는 `npm.cmd run test:changed -- --list`처럼 `npm.cmd`를 사용합니다.

E2E 목록 확인은 `npm.cmd run test:e2e -- --list`로 빌드·DB 준비 없이 실행할 수 있습니다.
특정 검사만 실행하려면 `npm.cmd run test:e2e -- e2e/feed.spec.ts --project=mobile-chromium`을
사용합니다. 선택 옵션은 Playwright에 그대로 전달됩니다. 빌드를 강제로 새로 만들려면
`--force-build`를 추가합니다. `test:e2e:run`은 CI처럼 별도로 Worker를 빌드한 뒤 실행하는
명령이며, 매번 로컬 D1/KV를 초기화합니다. API 응답 계약 3개는 브라우저를 열지 않는
`api-contracts` 프로젝트에서 한 번씩 검사하고, 사용자 화면은 기존 브라우저·화면 크기별
검사를 유지합니다.
CI는 테스트에 통과한 Worker 빌드를 커밋 SHA와 함께 저장하고, CD는 같은 CI 실행에서
받은 빌드의 SHA를 확인한 뒤 재빌드 없이 배포합니다.

보안 예외는 `security/dependency-audit-policy.json`에 보안 권고 URL, 패키지·버전,
개발 전용 범위, 검토 사유와 만료일을 명시합니다. 현재 예외는 패치가 없는
`braces@3.0.3` 한 건이며, 2026-11-06 한국 시간 0시부터 CI가 차단합니다.
운영 의존성, 새 취약점, 예외 버전 변경, 위험도 상승은 이 예외로 통과할 수 없습니다.

새 D1 마이그레이션은 기존 마지막 번호 다음의 4자리 번호를 사용합니다. 과거에 이미
운영에 적용된 `0001_add_source_key_and_upsert_index.sql`과 `0001_sync_tables.sql`은
호환성을 위해 이름을 변경하지 않으며, 이 두 파일만 역사적 중복으로 허용됩니다.
현재 이후의 신규 마이그레이션은 번호를 재사용하거나 건너뛰지 않습니다.

---

## 📡 API 및 운영 가이드 (Operations)

### 1. 헬스체크 (`GET /api/health`)
헬스체크 자체가 D1 row read를 소비하지 않도록 공개 API는 KV read model의 존재 여부와 게시 시각만 검사합니다. 데이터베이스 심층 진단은 전체 동기화의 검증·로그에서 수행합니다.
- **응답 상태**:
  - `200 healthy`: KV read model이 존재하고 게시 후 36시간 이내인 경우
  - `200 degraded`: 사용 가능한 KV read model은 있지만 게시 시각을 알 수 없거나 36시간보다 오래된 경우
  - `503 unavailable`: 서비스에 사용할 KV read model 자체가 없는 경우
- `databaseStatus`는 의도적으로 `not-probed`이며, public health 요청은 D1 상태를 조회하지 않습니다.

### 2. 문화행사 피드 조회 (`GET /api/cultures/feed`)
- 전체 동기화에서 생성한 KV read model에 검색·카테고리·지역·무료 조건을 적용하고 20건 단위 커서 페이지네이션으로 반환합니다.
- 요청별 page cache를 KV에 쓰지 않고 HTTP shared cache와 Worker 계산을 사용합니다. KV read model이 없을 때만 D1에서 현재 목록을 1회 read-through하고 KV를 다시 채우며, 동일 Worker 인스턴스의 동시 cold miss는 하나의 in-flight rebuild를 공유합니다.
- 브라우저에는 짧은 TTL을 제공하고 Workers Cache에는 별도의 긴 Edge TTL과 `stale-while-revalidate`/`stale-if-error`를 적용합니다. snapshot 갱신 직후 관련 cache tag를 purge해 오래된 목록 응답을 즉시 제거합니다.
- 응답의 `Server-Timing` 헤더에 read model 조회, feed 계산, 전체 처리 시간을 노출하여 cold/MISS 병목을 운영에서 구분할 수 있습니다.

### 3. 지도 뷰포트 조회 (`GET /api/cultures/viewport`)
- KV read model에서 현재 지도 영역만 계산하며 축소 상태에서는 Worker 격자 집계, 확대 상태에서는 행사 마커 데이터를 반환합니다.
- 클라이언트에서 요청 영역을 그리드에 맞춰 정규화해 인접한 지도 이동의 캐시 재사용률을 높입니다.
- 요청별 viewport 결과를 KV에 쓰지 않고 HTTP cache 재사용과 Worker 계산을 사용합니다. KV read model이 없을 때만 목록과 동일한 D1 read-through 복구 경로를 사용합니다.
- 정규화된 viewport URL별 응답은 Workers Cache에서 재사용하므로 같은 영역을 다시 보는 요청은 Worker 계산과 KV 조회 전에 Edge에서 처리될 수 있습니다.

### 4. 문화행사 상세 조회 (`GET /api/cultures/[id]`)
- 특정 행사의 상세 정보(프로그램 소개, 추가 이미지, 예매처, 주최측 정보 등)를 반환합니다.
- 풍부한 상세 KV cache가 있고 행사 revision이 일치하면 이를 사용합니다. 캐시가 없거나 오래됐으면 D1에서 해당 행사 1건과 유효한 상세 레코드를 읽고 즉시 응답한 뒤 KV에 write-through합니다.
- 목록 read model이 사용 가능한 경우 목록에 없는 ID는 D1 상세 read-through 없이 즉시 404로 종료하여 잘못된 ID 요청의 유료 row read를 막습니다.
- D1 read-through까지 실패한 경우에도 목록 read model의 제목·일정·장소·이미지·요금 정보로 안전하게 fallback합니다. 공개 요청은 D1 원본 데이터를 수정하지 않습니다.
- 상세 Edge cache는 상세 동기화가 실제 데이터를 갱신했을 때 cache tag purge로 무효화합니다. 평상시 재요청은 가까운 Cloudflare Edge에서 바로 반환할 수 있습니다.
- 상세 API도 `Server-Timing`에 KV/D1 상세 읽기 시간을 노출하고, D1 read-through가 발생하면 구조화 로그에 query/cache-write 시간을 기록합니다.

### 5. 호환용 전체 목록 스냅샷 (`GET /api/cultures`)
- 기존 연동 호환성을 위해 유지하는 KV read model 전체 목록 엔드포인트입니다. 앱 UI는 피드/뷰포트 API를 사용합니다.

### 6. 수동 데이터 동기화 (`POST /api/initialize`)
- 헤더에 `x-sync-token: <SYNC_TOKEN>`을 포함하여 호출하면 TourAPI로부터 최신 행사를 즉시 동기화합니다.
- 프로덕션과 외부 호스트에서는 `SYNC_TOKEN`이 없으면 fail-closed로 `503`을 반환합니다. 토큰 없는 호출은 로컬 개발의 loopback 주소(`localhost`, `127.0.0.1`, `::1`)에서만 허용됩니다.
- 분산 락에 의해 이미 동기화가 진행 중인 경우 `409 Conflict`를 반환합니다.

---

## ☁️ Cloudflare 배포 및 스케줄러 (Deployment & Crons)

본 프로젝트는 Cloudflare Workers 환경에서 OpenNext 어댑터를 통해 구동됩니다.

### 1. 배포 전 리소스 구성
1. Cloudflare 대시보드 또는 CLI로 D1 데이터베이스 생성:
   ```bash
   npx wrangler d1 create culture-walk-db
   ```
2. Cloudflare KV 네임스페이스 생성:
   ```bash
   npx wrangler kv namespace create CULTURE_CACHE
   npx wrangler kv namespace create CULTURE_CACHE --preview
   ```
3. `wrangler.jsonc` 파일에 생성된 `database_id`와 KV `id`를 반영합니다.

4. 프로덕션 시크릿(Secret) 등록:
   ```bash
   npx wrangler secret put TOUR_API_KEY
   npx wrangler secret put SEOUL_OPEN_API_KEY
   npx wrangler secret put KOPIS_API_KEY
   npx wrangler secret put SYNC_TOKEN
   ```

5. 원격 D1 데이터베이스에 마이그레이션 적용:
   ```bash
   npm run db:migrate:remote
   ```

### 2. 애플리케이션 배포
```bash
npm run deploy
```

GitHub Actions에서는 `main`에 대한 CI가 성공하면 `.github/workflows/cd.yml`이 다음 순서로 실행됩니다.

1. `production-migrations` 환경 승인을 거친 뒤 원격 D1 마이그레이션 적용
2. `production` 환경에서 Cloudflare Worker 배포
3. `/api/health`, feed/detail, map, sitemap production smoke gate 실행

자동 CD를 사용하려면 저장소 또는 해당 GitHub Environment에 다음 값을 설정합니다.

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN` (Workers 배포 및 D1 마이그레이션 권한)
- `KAKAO_MAP_APP_KEY` (`wrangler.jsonc`의 Worker 공개 변수; Kakao 개발자 콘솔에서 운영 도메인을 허용 목록으로 제한)

`production-migrations`에는 required reviewer를 설정해 스키마 변경을 별도 승인 단계로 유지하는 것을 권장합니다. `TOUR_API_KEY`와 `SYNC_TOKEN`은 배포 로그에 노출되지 않도록 기존처럼 Cloudflare Worker secret으로 관리합니다.

### 3. 백그라운드 Cron 트리거 (`wrangler.jsonc`, `worker.js`)
Cloudflare Worker 진입점(`worker.js`)에 의해 다음 스케줄 작업이 자동으로 수행됩니다:
- **전체 스냅샷 동기화 (`10 0,1 * * *`)**:
  - UTC 00:10 (KST 09:10): Cloudflare 일일 무료 사용량 리셋 직후 정기 전체 행사 스냅샷 동기화
  - UTC 01:10 (KST 10:10): 이전 동기화가 실패했거나 누락된 경우를 위한 자동 복구(Recovery) 동기화
- **시간당 복구 점검 및 상세 갱신 (`17 * * * *`)**:
  - D1 동기화 이력이 실패했거나 성공한 원본 수집이 26시간을 넘겼으면 원본 수집을 재시도합니다. 정상 운영에서는 기존 하루 한 번 수집을 유지합니다.
  - 원본이 최신이면 D1과 실제 공개 read model을 비교합니다. 캐시 누락·내용 불일치·동기화 시각 누락만 복구하고, 정상인 경우에는 락 쓰기와 KV 재게시를 하지 않습니다.
  - 1시간 주기 Cron으로 캐시되지 않았거나 원본 수정일이 변경된 행사의 상세 데이터(`detailCommon2` 등)를 최대 12건씩 갱신합니다. 성공한 항목은 KV 상세 read model에도 즉시 게시합니다.
  - 전체 snapshot 성공 시 현재 유효한 상세 레코드도 KV와 비교하여 누락되었거나 변경된 항목만 다시 게시하므로, 평상시 KV write 수를 낮게 유지합니다.

---

## 🧪 테스트 (Testing)

220개 이상의 단위/통합/구조 회귀 테스트와 Playwright 브라우저 회귀 테스트를 통해 데이터 정합성, 캐시/보안 정책, 사용자 플로우를 검증합니다.

```bash
npm test
```

### 주요 테스트 범위
- **좌표 및 정규화 (`geo.test.ts`, `cultureSyncNormalize.test.ts`)**: 위경도 역전 좌표 보정, 대한민국 영역 검증, 이상 날짜 제외
- **동기화 파이프라인 (`cultureSyncRepository.test.ts`, `cultureSyncLock.test.ts`)**: 스테이징 삽입, 변경분만 갱신, 소프트 삭제, 분산 락 획득/반환/하트비트
- **스케줄 및 복구 (`cultureSyncSchedule.test.ts`, `cultureScheduledJobs.test.ts`)**: 정기 복구 2시간 기준, 시간당 복구 26시간 기준, D1 이력 기반 판단, 캐시만 복구할 때 누락 횟수 보존, 정상 점검의 쓰기·외부 호출 생략
- **외부 응답 정합성 (`cultureSyncSource.test.ts`, `cultureSyncDetailRepository.test.ts`)**: 중복 페이지·잘린 목록·페이지별 전체 건수 변경 차단, 필수 상세 누락 시 기존 설명·요금 보존, ISO/SQLite 형식 재시도 시각의 실제 SQL 비교
- **Kakao Maps SDK 라이프사이클 (`kakaoMapsSdk.test.ts`)**: 단일 프로미스 공유, 타임아웃, 네트워크 실패 시 리셋
- **Kakao Maps SDK 장애 E2E (`e2e/kakao-failure.spec.ts`)**: SDK 네트워크 실패 시 오류 안내, 재시도 버튼, 지도 내 목록 계속 보기 경로 검증
- **탐색 상태 보존 (`exploreState.test.ts`, `mapRoute.test.ts`)**: URL 직렬화/역직렬화 및 검색/필터 복원
- **SEO & 테마 (`jsonLd.test.ts`, `themeTokens.test.ts`)**: JSON-LD 문자열 이스케이프 및 다크모드 대비율
- **운영 캐시/관측성 (`edgeCache.test.ts`, `serverTiming.test.ts`, `readModelTelemetry.test.ts`)**: Edge cache tag, 상세 문서 캐시, read-model 용량 및 처리시간 계측 검증

---

## 📄 라이선스 (License)

This project is licensed under the MIT License.
공공데이터는 [공공데이터포털](https://www.data.go.kr) 및 [한국관광공사 TourAPI](https://knto.or.kr)의 이용 약관을 준수합니다.
