Unicode true
!include MUI2.nsh
!include x64.nsh
Name "Watchlist"
OutFile "dist\Watchlist-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Watchlist"
RequestExecutionLevel user
SetCompressor /SOLID lzma
ManifestDPIAware true
!define MUI_ICON "dist\icon.ico"
!define MUI_UNICON "dist\icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Watchlist.exe"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Hebrew"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Watchlist"
Section
  nsExec::Exec 'taskkill /F /IM Watchlist.exe'
  Sleep 500
  SetOutPath "$INSTDIR"
  File /r "dist\win-unpacked\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\Watchlist.lnk" "$INSTDIR\Watchlist.exe"
  CreateShortcut "$SMPROGRAMS\Watchlist.lnk" "$INSTDIR\Watchlist.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "Watchlist"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "1.0.0"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Watchlist.exe"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section Uninstall
  nsExec::Exec 'taskkill /F /IM Watchlist.exe'
  Sleep 500
  Delete "$DESKTOP\Watchlist.lnk"
  Delete "$SMPROGRAMS\Watchlist.lnk"
  RMDir /r "$LOCALAPPDATA\Programs\Watchlist"
  DeleteRegKey HKCU "${KEY}"
SectionEnd
