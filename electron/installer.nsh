; Custom NSIS hooks, included by electron-builder (see "nsis.include" in electron-builder.json)

; Before replacing the files, the installer and the uninstaller close every process running from
; $INSTDIR. electron-builder's own check runs PowerShell without a timeout, and PowerShell sometimes
; never exits: a stuck or interrupted update then leaves Vease half removed, without icudtl.dat
; ("Invalid file descriptor to ICU data"), see electron-userland/electron-builder#10359.
; This replacement gives every PowerShell call a timeout. When PowerShell fails or times out, it
; stops using it and checks the Vease executables by name instead. That fallback is broader: it
; also matches Vease processes of the same user running from another folder (another install, a
; development build), which is acceptable as a last resort.
!define VEASE_POWERSHELL_TIMEOUT_MS 20000
; $INSTDIR goes through an environment variable: pasted in the command, a quote in the path (a user
; name like O'Brien) would break it
!define VEASE_INSTDIR_PROCESSES "Get-CimInstance -ClassName Win32_Process -ErrorAction Stop | ? {$$_.Path -and $$_.Path.StartsWith($$env:VEASE_INSTDIR, 'OrdinalIgnoreCase')}"
!define VEASE_POWERSHELL `"$PowerShellPath" -NoProfile -NonInteractive -C`
; Exit codes of the PowerShell check: anything else (an error, "timeout") means it failed
!define VEASE_RUNNING_EXIT_CODE 10
!define VEASE_NOT_RUNNING_EXIT_CODE 11

; Sets _RESULT to 0 when a Vease process is running, to 1 otherwise
!macro veaseFindProcess _RESULT
  ${if} $veasePowerShellFailed != 1
    nsExec::Exec /TIMEOUT=${VEASE_POWERSHELL_TIMEOUT_MS} `${VEASE_POWERSHELL} "if (@(${VEASE_INSTDIR_PROCESSES}).Count -gt 0) { exit ${VEASE_RUNNING_EXIT_CODE} } else { exit ${VEASE_NOT_RUNNING_EXIT_CODE} }"`
    Pop ${_RESULT}
    ${if} ${_RESULT} == ${VEASE_RUNNING_EXIT_CODE}
      StrCpy ${_RESULT} 0
    ${elseIf} ${_RESULT} == ${VEASE_NOT_RUNNING_EXIT_CODE}
      StrCpy ${_RESULT} 1
    ${else}
      StrCpy $veasePowerShellFailed 1
    ${endIf}
  ${endIf}
  ${if} $veasePowerShellFailed == 1
    nsExec::Exec `"$CmdPath" /C tasklist /FI "USERNAME eq %USERNAME%" /FO CSV /NH | "$SYSDIR\findstr.exe" /B /I /C:"\"${APP_EXECUTABLE_FILENAME}\"" /C:"\"vease-back.exe\"" /C:"\"vease-viewer.exe\""`
    Pop ${_RESULT}
    ; findstr exits with 0 when a line matches
    ${if} ${_RESULT} != 0
      StrCpy ${_RESULT} 1
    ${endIf}
  ${endIf}
!macroend

!macro veaseKillProcesses
  Push $0
  ${if} $veasePowerShellFailed != 1
    nsExec::Exec /TIMEOUT=${VEASE_POWERSHELL_TIMEOUT_MS} `${VEASE_POWERSHELL} "${VEASE_INSTDIR_PROCESSES} | % { Stop-Process -Id $$_.ProcessId -Force -ErrorAction SilentlyContinue }; exit 0"`
    Pop $0
    ${if} $0 != 0
      StrCpy $veasePowerShellFailed 1
    ${endIf}
  ${endIf}
  ${if} $veasePowerShellFailed == 1
    nsExec::Exec `"$CmdPath" /C taskkill /F /T /FI "USERNAME eq %USERNAME%" /IM "${APP_EXECUTABLE_FILENAME}" /IM "vease-back.exe" /IM "vease-viewer.exe"`
    Pop $0
  ${endIf}
  Pop $0
!macroend

!macro customCheckAppRunning
  ; Set after the first PowerShell failure, so that a hung PowerShell costs one timeout, not one per call
  Var /GLOBAL veasePowerShellFailed
  StrCpy $veasePowerShellFailed 0
  System::Call 'Kernel32::SetEnvironmentVariable(t "VEASE_INSTDIR", t "$INSTDIR\")'
  !insertmacro veaseFindProcess $R0
  ${if} $R0 == 0
  ${andIf} ${isUpdated}
    ; Lets the app finish quitting by itself
    Sleep 2000
    !insertmacro veaseFindProcess $R0
  ${endIf}
  ${if} $R0 == 0
    ${ifNot} ${isUpdated}
      MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION "$(appRunning)" /SD IDOK IDOK +2
      Quit
    ${endIf}
    DetailPrint "$(appClosing)"
    StrCpy $R1 0
    ${do}
      !insertmacro veaseKillProcesses
      Sleep 1000
      !insertmacro veaseFindProcess $R0
      ${if} $R0 == 0
        IntOp $R1 $R1 + 1
        ${if} $R1 >= 3
          ; Most likely running with elevated rights: only the user can close it
          MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(appCannotBeClosed)" /SD IDCANCEL IDRETRY +2
          Quit
          StrCpy $R1 0
        ${endIf}
      ${endIf}
    ${loopUntil} $R0 != 0
  ${endIf}
!macroend

; electron-builder's "keepShortcuts" mechanism skips shortcut creation whenever a previous
; Vease install is found, so reinstalling after the shortcuts were deleted (or after an install
; that never created them) leaves the user without any way to launch the app.
; This hook runs after the default shortcut handling and creates the missing ones.
!macro customInstall
  ${ifNot} ${FileExists} "$newStartMenuLink"
    CreateShortCut "$newStartMenuLink" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
    ClearErrors
    WinShell::SetLnkAUMI "$newStartMenuLink" "${APP_ID}"
  ${endIf}

  ; On auto-updates, respect a desktop shortcut the user removed on purpose
  ${ifNot} ${isUpdated}
  ${AndIfNot} ${FileExists} "$newDesktopLink"
    CreateShortCut "$newDesktopLink" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
    ClearErrors
    WinShell::SetLnkAUMI "$newDesktopLink" "${APP_ID}"
    System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
  ${endIf}
!macroend
