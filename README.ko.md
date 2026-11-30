# gemini-cli-autonomy-kit

[English README](README.md)

[Gemini CLI](https://github.com/google-gemini/gemini-cli)가 Claude Code처럼 코딩 작업을 스스로 끝까지 하게 만드는 설정 모음입니다. `ls`, `git diff`, `npm test` 같은 명령을 하나하나 승인하지 않아도 됩니다. 파일 삭제, push, 배포, 비밀 파일 접근은 여전히 사용자에게 묻거나 막습니다.

Gemini CLI 사용자 폴더에 넣는 파일 3개와 설치 스크립트로 되어 있습니다.

| 파일 | 설치 위치 | 하는 일 |
|---|---|---|
| `policies/autonomy.toml` | `~/.gemini/policies/` | 정책 엔진 규칙. 읽기·테스트·빌드 명령은 허용하고, 삭제·원격 작업은 묻고, 위험한 명령과 비밀 파일은 막습니다 |
| `config/settings.json` | `~/.gemini/settings.json`에 병합 | `auto_edit` 모드(파일 수정은 묻지 않음)로 시작하고 YOLO 모드를 끕니다 |
| `config/GEMINI.md` | `~/.gemini/GEMINI.md` | 작업 규칙. 고치기 전에 읽기, 필요한 만큼만 고치기, 실행해서 확인하기, 실패해도 이어가기, 솔직하게 보고하기 |

## 묻지 않고 실행되는 것

| 결정 | 예시 |
|---|---|
| **허용** | `ls`, `cat`, `grep`, `rg`, `find`, `git status/diff/log/show/add/commit`, `git checkout -b`, `npm test`, `npm run lint/build`, `npm ci`, `pytest`, `go test`, `cargo test`, `npx tsc`, PowerShell `Get-ChildItem`, `Select-String` |
| **묻기** | `rm`, `mv`, `Remove-Item`, `git push`, `git reset`, `git clean`, `git rebase`, `npm install <패키지>`, `pip install`, `npm publish`, `docker`, `kill`, `ssh`, `find … -delete`, `>` 리다이렉션이 들어간 명령, 목록에 없는 명령 |
| **차단** | `sudo`, `rm -rf /`, `rm -rf ~`, `git push --force`, `curl … \| bash`, `irm … \| iex`, `dd`, `mkfs`, `shutdown`, `chmod -R 777`, `env`, `printenv`, `.env`·`oauth_creds.json`·`credentials.json`·개인 키 읽기와 수정 |

Gemini CLI는 `a && b`처럼 이어 붙인 명령을 부분마다 따로 검사합니다. 그래서 `git status && rm -rf build`도 묻습니다.

## 설치

Node.js 20 이상과 Gemini CLI가 필요합니다.

```bash
git clone https://github.com/clicksye/gemini-cli-autonomy-kit
cd gemini-cli-autonomy-kit
node install.mjs           # 무엇이 바뀌는지 보여 줌
node install.mjs --apply   # 설치. 기존 파일은 *.bak-<시각>으로 백업
```

Gemini CLI를 다시 켜고 `/policies list`로 규칙이 들어왔는지 확인하세요.

- 이미 `~/.gemini/GEMINI.md`가 있으면 내용은 그대로 두고, 규칙을 `autonomy-kit.md`에 쓴 뒤 기존 파일 끝에 `@./autonomy-kit.md` 한 줄을 붙입니다.
- 기존 `settings.json`의 다른 설정은 유지하고 위의 두 항목만 넣습니다.
- `node install.mjs --remove`는 정책 파일과 규칙 파일을 지웁니다. 설정을 되돌리려면 `settings.json.bak-*` 파일을 복원하세요.

> **왜 사용자 폴더인가요?** 지금 Gemini CLI는 프로젝트의 `.gemini/policies` 폴더에 둔 정책을 읽지 않습니다([이슈 #18186](https://github.com/google-gemini/gemini-cli/issues/18186)). 그래서 규칙은 `~/.gemini/policies`에 있어야 합니다.

## 선택: 깨끗한 환경으로 실행

터미널에는 다른 서비스의 키(`OPENAI_API_KEY`, `GITHUB_TOKEN`, 클라우드 인증 정보)가 들어 있을 수 있고, 에이전트의 셸이 이를 그대로 물려받습니다. `bin/gemini-clean-env.mjs`는 이런 변수를 빼고 Gemini CLI를 실행합니다.

```bash
node bin/gemini-clean-env.mjs --check                 # 빠질 변수 이름만 보여 줌
node bin/gemini-clean-env.mjs                         # Gemini CLI 실행
node bin/gemini-clean-env.mjs -- --model <이름>   # -- 뒤는 Gemini CLI 인자
```

`GEMINI_API_KEY`는 남깁니다. 셸 프로필에도 두고 싶지 않다면 프로젝트 폴더 밖인 `~/.config/gemini-autonomy/gemini.env`에 `GEMINI_API_KEY=...`를 적거나 `--key-file <경로>`로 지정하세요.

## 바꾸기

`~/.gemini/policies/autonomy.toml`을 고치면 됩니다. `priority`가 높은 규칙이 이깁니다. 이 키트는 차단 950/900, 묻기 800, 허용 100을 씁니다. 예를 들어 `npm install`을 항상 허용하려면:

```toml
[[rule]]
toolName = "run_shell_command"
commandPrefix = "npm install"
decision = "allow"
priority = 850
```

모든 항목은 [정책 엔진 문서](https://github.com/google-gemini/gemini-cli/blob/main/docs/reference/policy-engine.md)에 있습니다.

## 테스트

테스트는 `autonomy.toml`을 임시 사용자 폴더에 넣고 Gemini CLI의 실제 정책 엔진(`@google/gemini-cli-core`)으로 불러와, 명령 60여 개와 비밀 파일 경로 15개가 예상한 결정을 받는지 확인합니다.

```bash
npm install
npm test
```

## 한계

- 이건 안전장치이지 샌드박스가 아닙니다. `npm test`처럼 허용된 명령도 프로젝트 코드를 실행하고, 그 코드는 무엇이든 할 수 있습니다. 믿을 수 없는 저장소에서는 Gemini CLI의 샌드박스(`--sandbox`)를 쓰세요.
- 접두어 규칙은 명령의 시작 부분만 봅니다. 별칭이나 스크립트 파일로 우회할 수 있습니다. 작업 규칙에서 우회하지 말라고 지시하고, 목록에 없는 명령은 여전히 묻습니다.

## 라이선스

MIT
