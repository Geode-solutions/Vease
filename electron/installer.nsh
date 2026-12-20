; Custom NSIS hooks, included by electron-builder (see "nsis.include" in electron-builder.json)

; Before replacing the files, the installer and the uninstaller close every process running from
; $INSTDIR. electron-builder's own check runs PowerShell without a timeout, and PowerShell sometimes
; never exits: a stuck or interrupted update then leaves Vease half removed, without icudtl.dat
; ("Invalid file descriptor to ICU data"), see electron-userland/electron-builder#10359.
; This replacement gives every PowerShell call a timeout, and falls back to checking the Vease
; executables by name when PowerShell fails or times out.
!define VEASE_POWERSHELL_TIMEOUT_MS 20000
!define VEASE_INSTDIR_PROCESSES "Get-CimInstance -ClassName Win32_Process | ? {$$_.Path -and $$_.Path.StartsWith('$INSTDIR\', 'OrdinalIgnoreCase')}"
!define VEASE_POWERSHELL `"$PowerShellPath" -NoProfile -NonInteractive -C`

; Sets _RESULT to 0 when a Vease process is running, to 1 otherwise
!macro veaseFindProcess _RESULT
  nsExec::Exec /TIMEOUT=${VEASE_POWERSHELL_TIMEOUT_MS} `${VEASE_POWERSHELL} "if (@(${VEASE_INSTDIR_PROCESSES}).Count -gt 0) { exit 0 } else { exit 1 }"`
  Pop ${_RESULT}
  ${if} ${_RESULT} != 0
  ${andIf} ${_RESULT} != 1
    ; PowerShell is missing, blocked or timed out ("timeout" result)
    nsExec::Exec `"$CmdPath" /C tasklist /FI "USERNAME eq %USERNAME%" /FO CSV /NH | "$SYSDIR\findstr.exe" /B /I /C:"\"${APP_EXECUTABLE_FILENAME}\"" /C:"\"vease-back.exe\"" /C:"\"vease-viewer.exe\""`
    Pop ${_RESULT}
    ${if} ${_RESULT} != 0
      StrCpy ${_RESULT} 1
    ${endIf}
  ${endIf}
!macroend

!macro veaseKillProcesses
  Push $0
  nsExec::Exec /TIMEOUT=${VEASE_POWERSHELL_TIMEOUT_MS} `${VEASE_POWERSHELL} "${VEASE_INSTDIR_PROCESSES} | % { Stop-Process -Id $$_.ProcessId -Force }"`
  Pop $0
  ${if} $0 != 0
    nsExec::Exec `"$CmdPath" /C taskkill /F /T /FI "USERNAME eq %USERNAME%" /IM "${APP_EXECUTABLE_FILENAME}" /IM "vease-back.exe" /IM "vease-viewer.exe"`
    Pop $0
  ${endIf}
  Pop $0
!macroend

!macro customCheckAppRunning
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
