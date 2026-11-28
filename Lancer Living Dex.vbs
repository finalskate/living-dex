' ============================================================================
' Lancer Living Dex.vbs - double-clic = l'appli s'ouvre, sans terminal.
'  1. Demarre le serveur local (cache, en arriere-plan) s'il ne tourne pas deja.
'  2. Ouvre l'appli dans une fenetre Chrome dediee (mode "application").
' Version FIGEE (dossier stable\, publiee par "npm run release") : on peut
' developper (npm run dev, port 5190) sans casser l'appli. Le port reste 5180 : c'est lui qui "porte" tes donnees (IndexedDB est lie a
' l'adresse http://localhost:5180). Ne pas le changer.
' Le serveur s'arrete tout seul quand tu eteins / redemarres le PC.
' ============================================================================
Option Explicit
Dim sh, fso, dir, url, chrome, candidates, c, i

Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
url = "http://localhost:5180/"

Function ServerUp()
  Dim http
  On Error Resume Next
  Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  http.setTimeouts 800, 800, 800, 800
  http.open "GET", url, False
  http.send
  ServerUp = (Err.Number = 0)
  If ServerUp Then ServerUp = (http.status = 200)
  Err.Clear
  On Error GoTo 0
End Function

If Not ServerUp() Then
  ' Premiere fois sur ce PC : installation des dependances et construction de
  ' la version figee (fenetre visible).
  If Not fso.FolderExists(dir & "\node_modules") Then
    sh.Run "cmd /c cd /d """ & dir & """ && npm install", 1, True
  End If
  If Not fso.FileExists(dir & "\stable\index.html") Then
    sh.Run "cmd /c cd /d """ & dir & """ && npm run release", 1, True
  End If
  ' Version figee (stable\) : elle ne bouge pas pendant le developpement.
  ' Journal du serveur (en cas de souci) : %TEMP%\living-dex-serveur.log
  sh.CurrentDirectory = dir
  sh.Run "cmd /c node scripts\serve-stable.mjs > ""%TEMP%\living-dex-serveur.log"" 2>&1", 0, False
  For i = 1 To 80
    WScript.Sleep 250
    If ServerUp() Then Exit For
  Next
  If Not ServerUp() Then
    MsgBox "Le serveur de Living Dex n'a pas demarre." & vbCrLf & _
           "Ouvre un terminal dans ce dossier et tape : npm run stable", vbExclamation, "Living Dex"
    WScript.Quit 1
  End If
End If

' Service vocal (si installe : dossier voice\.venv). Une seule instance : s'il
' tourne deja, le script Python s'arrete tout seul. Journal : %TEMP%\living-dex-voix.log
Dim py
py = dir & "\voice\.venv\Scripts\python.exe"
If fso.FileExists(py) Then
  sh.CurrentDirectory = dir
  sh.Run "cmd /c """"" & py & """ voice\living_dex_voix.py > ""%TEMP%\living-dex-voix.log"" 2>&1""", 0, False
End If

candidates = Array( _
  sh.ExpandEnvironmentStrings("%ProgramFiles%") & "\Google\Chrome\Application\chrome.exe", _
  sh.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\Google\Chrome\Application\chrome.exe", _
  sh.ExpandEnvironmentStrings("%LocalAppData%") & "\Google\Chrome\Application\chrome.exe", _
  sh.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\Microsoft\Edge\Application\msedge.exe")
chrome = ""
For Each c In candidates
  If chrome = "" And fso.FileExists(c) Then chrome = c
Next

If chrome <> "" Then
  sh.Run """" & chrome & """ --app=" & url & " --window-size=1600,980", 1, False
Else
  sh.Run url, 1, False
End If
