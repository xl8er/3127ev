# 차량운행일지 (Vercel 배포용)

여러 명이 각자 휴대폰으로 입력해도 **같은 기록을 공유**하도록 만든 버전입니다.
기록과 사진은 Redis(Vercel 마켓플레이스)에 저장되고, 접속 코드를 아는 사람만 열 수 있습니다.

## 폴더 구성
- `index.html` : 화면 전체(입력, 기록표, 월간 차량 현황, PDF 출력)
- `api/` : 저장·불러오기용 서버 함수 (records, status, photo, auth)
- `package.json`, `vercel.json` : 배포 설정

## 배포 순서
1. 이 폴더 전체를 GitHub 저장소에 올립니다. (또는 컴퓨터에서 `npx vercel` 로 바로 배포)
2. Vercel 대시보드 → **Add New → Project** → 방금 올린 저장소를 Import → Deploy
   (Framework Preset 은 `Other` 그대로 두면 됩니다)
3. 배포된 프로젝트에서 **Storage 탭 → Marketplace → Redis(또는 Upstash Redis)** 를 만들고
   이 프로젝트에 **Connect** 합니다. (무료 요금제로 충분합니다. `REDIS_URL` 환경변수가 자동으로 생깁니다)
4. **Settings → Environment Variables** 에 아래 값을 추가합니다.
   - 이름: `ACCESS_CODE`
   - 값: 직원들만 아는 접속 코드 (8자 이상 권장)
5. **Deployments 탭 → 가장 위 배포의 ⋯ → Redeploy** 로 다시 배포합니다. (환경변수 적용)
6. Settings → Domains 에 보이는 **운영(Production) 주소**를 열어서 접속 코드를 입력해 보세요.
   - 주소를 열었는데 Vercel 로그인을 요구하면 Settings → Deployment Protection 에서
     운영 주소는 보호 대상에서 빼야 합니다. (미리보기 주소만 보호하도록 설정)

## QR 코드
- 6번의 **운영 주소**(예: `https://프로젝트이름.vercel.app`)로 QR을 만들어 차에 붙입니다.
- 배포할 때마다 바뀌는 임시 주소(`...-abc123-...vercel.app`)로 만들면 안 됩니다.
- 휴대폰에서 처음 열 때 접속 코드를 한 번 입력하면 그 폰에 기억됩니다.
  홈 화면에 추가해 두면 QR 없이도 바로 열 수 있습니다.

## 사용 메모
- 접속 코드를 바꾸려면 `ACCESS_CODE` 값을 바꾸고 Redeploy 하세요. 모든 폰에서 다시 입력을 요구합니다.
- 같은 IP 에서 코드를 10분에 10번 틀리면 잠시 차단됩니다.
- 월간 현황의 글자 칸을 두 사람이 동시에 고치면 마지막에 저장한 내용이 남습니다.
- 사진은 올릴 때 자동으로 줄여서 저장하며, 새로 올리기 전까지는 직전 달 사진이 대신 쓰입니다.
- PDF 는 휴대폰/PC 에서 만들어 바로 내려받습니다. 월말에 한 번 저장해 두면 백업도 됩니다.
