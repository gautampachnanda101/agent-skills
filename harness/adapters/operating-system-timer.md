# Run a scheduled check from an operating system timer

Any timer that can run one command can run a scheduled check. Each recipe
calls `node scripts/run-scheduled-check.mjs <check>` from the repository root
and nothing else. The exit code is 0 when there is no blocking finding, 1 when
there is one, and 2 when the check could not run. The report is written to
`harness/reports/<check>.md`.

## cron

```text
17 6 * * 1  cd /path/to/repository && node scripts/run-scheduled-check.mjs dependency-review
```

## systemd

```text
# scheduled-check.service
[Service]
Type=oneshot
WorkingDirectory=/path/to/repository
ExecStart=node scripts/run-scheduled-check.mjs dependency-review

# scheduled-check.timer
[Timer]
OnCalendar=Mon *-*-* 06:17:00
[Install]
WantedBy=timers.target
```

## launchd

```text
<key>ProgramArguments</key>
<array><string>node</string><string>scripts/run-scheduled-check.mjs</string><string>dependency-review</string></array>
<key>WorkingDirectory</key><string>/path/to/repository</string>
<key>StartCalendarInterval</key><dict><key>Weekday</key><integer>1</integer><key>Hour</key><integer>6</integer><key>Minute</key><integer>17</integer></dict>
```
