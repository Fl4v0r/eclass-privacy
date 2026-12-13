<p align="center">
  <img src="syu-eclass-fullscreen/icons/icon-128.png" width="88" height="88" alt="e-Class 영상 도구 아이콘">
</p>
<h1 align="center">e-Class 영상 도구 (삼육대용)</h1>
<p align="center">삼육대 e-Class 강의 영상의 화면, 배속, 자막을 키보드로 조절하는 Chrome 확장 프로그램</p>

<p align="center"><a href="https://chromewebstore.google.com/detail/nllddommegopoefcbhcifjeblgcfhgnb"><strong>Chrome 웹 스토어에서 설치</strong></a> · <a href="https://fl4v0r.github.io/eclass-privacy/">개인정보 처리방침</a> · <a href="#english">English</a></p>
<p align="center"><code>v1.5.2</code> · <code>Chrome 119+</code> · <code>Manifest V3</code></p>

이 프로젝트는 삼육대 e-Class의 강의 플레이어를 조금 더 편하게 사용하기 위해 시작했습니다. 영상 위 버튼이나 단축키로 화면을 확대하고, 배속을 바꾸거나 자막을 전환할 수 있습니다. **삼육대학교와 공식적인 관련이 없는 개인 개발 프로젝트입니다.**

## 주요 기능

- **전체화면과 높이 맞춤** — 브라우저 전체화면을 우선 사용합니다. 사용할 수 없으면 CSS로 영상 영역을 확대합니다. 높이 맞춤에서는 영상의 좌우 가장자리가 일부 잘릴 수 있습니다.
- **배속 조절** — 영상 위 배속 메뉴에서 0.5×~3.0×를 0.1×씩 조절하거나 프리셋을 선택합니다.
- **자막 전환** — 지원되는 Video.js 강의에서 마지막으로 사용한 자막 언어를 복원합니다. 선택 이력이 없으면 한국어를 우선합니다.
- **키 설정** — Chrome 툴바 팝업에서 다섯 가지 키를 각각 변경할 수 있습니다. 같은 출처의 강의 프레임과 페이지 내 영상 전환도 지원합니다.

## 기본 단축키

| 키 | 동작 |
| --- | --- |
| <kbd>F</kbd> | 전체화면 켜기 / 끄기 |
| <kbd>Z</kbd> | 전체화면에서 높이 맞춤 전환 |
| <kbd>C</kbd> | 지원되는 강의에서 자막 켜기 / 끄기 |
| <kbd>−</kbd> | 배속 0.1× 낮추기 |
| <kbd>+</kbd> | 배속 0.1× 높이기. <kbd>=</kbd>, <kbd>Shift</kbd>+<kbd>=</kbd>, 숫자 키패드 <kbd>+</kbd> 지원 |
| <kbd>Esc</kbd> | 전체화면 또는 CSS 확대 종료 |

전체화면에서 마우스를 화면 맨 위로 올리면 종료 버튼 **×**가 나타납니다.

## 화면 예시

![확장 프로그램의 CSS 확대 모드와 배속 메뉴. 오른쪽 위에 현재 배속, 증감 버튼 및 프리셋이 보인다.](docs/playback-controls.png)

v1.5.2 확장 UI를 합성 강의에서 캡처했습니다. 실제 강의 화면이나 학생 정보는 포함하지 않습니다.

## 설치

**Chrome 웹 스토어** — [스토어 페이지](https://chromewebstore.google.com/detail/nllddommegopoefcbhcifjeblgcfhgnb)에서 **Chrome에 추가**를 선택합니다. e-Class에 로그인하고 강의 탭을 새로고침합니다.

**소스에서 설치** — 이 저장소를 복제하거나 **Code → Download ZIP**으로 내려받아 압축을 풉니다. Chrome에서 `chrome://extensions`를 열고 **개발자 모드 → 압축해제된 확장 프로그램을 로드합니다**를 선택한 뒤, `manifest.json`이 있는 `syu-eclass-fullscreen/` 폴더를 지정합니다.

## 기술과 저장소 구조

Chrome Manifest V3, 순수 JavaScript, HTML, CSS를 사용합니다. 확장과 개인정보처리방침 모두 별도의 프레임워크나 빌드 과정 없이 실행됩니다. 확장 확인에는 Chrome 119 이상과 e-Class의 지원되는 HTML5 강의 플레이어가 필요합니다.

```text
.
├── README.md
├── index.html                  # GitHub Pages 개인정보 처리방침
├── docs/
│   └── playback-controls.png
└── syu-eclass-fullscreen/
    ├── README.md
    ├── manifest.json
    ├── background.js           # 최상위 탭 출처 확인
    ├── captions.js             # 지원되는 Video.js 자막 토글
    ├── content.js
    ├── content.css
    ├── settings.js
    ├── popup.html
    ├── popup.css
    ├── popup.js
    └── icons/
```

## 개인정보 보호

확장은 `lms.suwings.syu.ac.kr`에만 접근합니다. LMS 탭을 확인할 때 최상위 URL을 일시적으로 사용하고, 영상 요소와 배속은 기기에서 처리합니다. 사용자 지정 단축키는 Chrome 로컬 저장소에 저장됩니다. 계정 정보·학번·출석 기록을 수집하지 않으며, 광고·분석 도구나 사용자 데이터의 외부 전송도 없습니다. 출석 인정은 해당 강의의 기준을 따릅니다. [개인정보 처리방침](https://fl4v0r.github.io/eclass-privacy/)

## 업데이트

| 버전 | 변경 사항 |
| --- | --- |
| [1.5.2](https://github.com/Fl4v0r/eclass-privacy/releases/tag/v1.5.2) | 자막 토글, 배속·자막 단축키 설정, 팝업 항목 순서와 간격 조정 |
| 1.4.2 | `+` 키 인식 보완 |
| 1.4.1 | 배속 증감 단축키 추가 |
| 1.4.0 | 0.5×~3.0× 배속 패널과 프리셋 추가 |

## 제보와 문의

- 오류와 기능 제안은 [GitHub Issues](https://github.com/Fl4v0r/eclass-privacy/issues)에 남겨 주세요. 확장·Chrome 버전과 재현 단계를 적고, 계정 정보와 강의 식별 정보는 가려 주세요.
- 개발자: [Fl4v0r](https://github.com/Fl4v0r) · 문의: [jinu5842@naver.com](mailto:jinu5842@naver.com)
- **라이선스:** 별도로 명시된 라이선스 파일이 없습니다.

## English

**e-Class Video Tools for SYU** is an independently developed Chrome extension for Sahmyook University's e-Class lecture videos. It is not affiliated with or endorsed by the university. The repository is at **v1.5.2**, with **Chrome 119+** and **Manifest V3**.

[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/nllddommegopoefcbhcifjeblgcfhgnb) · [Privacy Policy](https://fl4v0r.github.io/eclass-privacy/#en) · [Release v1.5.2](https://github.com/Fl4v0r/eclass-privacy/releases/tag/v1.5.2)

### Features and shortcuts

| Default key | Action |
| --- | --- |
| <kbd>F</kbd> | Toggle fullscreen. If browser fullscreen is unavailable, the extension uses CSS expansion. |
| <kbd>Z</kbd> | Toggle fit-to-height in fullscreen. The sides of the video may be cropped. |
| <kbd>C</kbd> | Toggle captions on supported Video.js lessons. Restores the last language or prefers Korean on first use. |
| <kbd>−</kbd> / <kbd>+</kbd> | Adjust speed by 0.1× from 0.5× to 3.0×. <kbd>=</kbd>, <kbd>Shift</kbd>+<kbd>=</kbd> and numpad <kbd>+</kbd> work for speed up. |
| <kbd>Esc</kbd> | Exit fullscreen or CSS expansion. In fullscreen, you can also reveal the close button by moving the pointer to the top edge. |

The on-video menu includes speed presets. The toolbar popup lets you assign the first five shortcuts individually. The screenshot above shows the extension on a synthetic lesson using v1.5.2.

### Installation and development

Choose **Add to Chrome** on the [store listing](https://chromewebstore.google.com/detail/nllddommegopoefcbhcifjeblgcfhgnb), then sign in to e-Class and reload the lesson tab. For source installation, clone or unzip this repository, open `chrome://extensions`, enable **Developer mode**, and select **Load unpacked → syu-eclass-fullscreen/**.

The extension uses plain JavaScript, HTML, and CSS with Manifest V3. No build is required. `syu-eclass-fullscreen/` contains the extension. The root `index.html` is the privacy page, and `docs/` contains the screenshot.

### Privacy, releases and support

The extension accesses only `lms.suwings.syu.ac.kr`. It checks the top-level URL transiently, processes the video element and playback speed on-device, and saves shortcut preferences in Chrome local storage. It does not collect account details, student IDs, or attendance records, and includes no external user-data transfer, ads, or analytics. Attendance follows the course rules. [Read the privacy policy](https://fl4v0r.github.io/eclass-privacy/#en)

Version 1.5.2 includes captions, configurable speed and caption shortcuts, and updated popup spacing and order. Earlier versions introduced the speed panel and fixed speed-up key handling. [Release notes](https://github.com/Fl4v0r/eclass-privacy/releases)

Report bugs or request features via [GitHub Issues](https://github.com/Fl4v0r/eclass-privacy/issues). Include version numbers and steps to reproduce, leaving out personal or course identifiers. Maintainer: [Fl4v0r](https://github.com/Fl4v0r) · [Email](mailto:jinu5842@naver.com). No license file is specified.
