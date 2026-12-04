# 개인정보처리방침 (Privacy Policy)

**디시 사진 뷰어 (Disagall Viewer)** 오픈소스 프로젝트는 사용자의 개인정보 보호를 최우선으로 생각합니다.

---

### 1. 개인정보 수집 및 이용 (No Data Collection)
본 확장 프로그램은 사용자의 어떠한 개인식별정보(PII), 식별자, 위치 정보, 통신 및 브라우징 기록도 수집, 저장, 또는 외부 서버로 전송하지 않습니다. 모든 작업은 사용자의 브라우저 로컬 내에서만 100% 작동합니다.

### 2. 로컬 데이터 보관 (`chrome.storage.sync` 및 탭 `sessionStorage`)
사용자가 설정한 뷰어 환경설정 값(기본 여백(패딩) 크기 `defaultPadding`, UI 자동 숨김 `autoHideUi`, 자동 전체화면 `autoFullscreen`, UI 숨김 시 사진 넘김 버튼 유지 `keepNavButtonsOnHide`)은 브라우저 동기화 저장소(`chrome.storage.sync`)에만 보관됩니다. 또한 게시글 간 연속 감상 전환을 위한 일회성 상태(`disagall_auto_open`)는 현재 브라우저 탭의 `sessionStorage`에만 임시 저장되며, 어떠한 외부 서버와도 공유되지 않습니다.

### 3. 타사 분석 도구 및 원격 코드 미사용
본 프로젝트는 외부 분석 도구(Google Analytics 등), 트래커, 또는 원격 코드를 일체 포함하지 않습니다.

---

**시행일자**: 2026년 8월 1일  
**최종 수정일**: 2026년 12월 4일  
**라이선스**: MIT License  
**문의 및 GitHub 오픈소스 리포지토리**: [GitHub Issues](https://github.com/widegather1216/disagall_viewer/issues) (본 프로젝트는 100% 투명하게 공개된 오픈소스입니다.)
