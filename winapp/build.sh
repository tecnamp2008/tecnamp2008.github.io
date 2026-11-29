#!/bin/sh
# Builds PilotLogbook.exe from this folder and the website (run by .github/workflows/build-windows-app.yml).
set -e
cd "$(dirname "$0")"
tool() { for n in "$@"; do command -v "$n" >/dev/null 2>&1 && { echo "$n"; return; }; done; ls /usr/bin/$1-[0-9]* 2>/dev/null | sort -V | tail -1; }
CLANG=$(tool clang); LLD=$(tool lld-link); RC=$(tool llvm-rc); DT=$(tool llvm-dlltool)
mkdir -p res out
python3 make_local.py ../index.html res/index.html
cp local.js res/local.js; cp ../favicon.png res/favicon.png; cp ../airports.json res/airports.json
python3 make_icon.py ../icon-192.png ../favicon.png app.ico
python3 - <<'PY'
libs={'kernel32':'GetModuleFileNameW GetCommandLineW CreateDirectoryW RemoveDirectoryW CopyFileW DeleteFileW MoveFileExW lstrcmpiW ExitProcess GetModuleHandleW GetProcAddress CreateFileW ReadFile WriteFile FlushFileBuffers CloseHandle GetFileSizeEx FindFirstFileW FindNextFileW FindClose GetProcessHeap HeapAlloc HeapFree GetTickCount64 Sleep FindResourceW LoadResource LockResource SizeofResource WideCharToMultiByte GetLocalTime',
'user32':'MessageBoxW SystemParametersInfoW','shell32':'ShellExecuteW SHGetFolderPathW','ole32':'CoInitialize CoCreateInstance CoUninitialize',
'advapi32':'RegCreateKeyExW RegSetValueExW RegCloseKey RegDeleteTreeW SystemFunction036','ws2_32':'WSAStartup socket bind listen accept connect recv send closesocket select setsockopt'}
for l,f in libs.items(): open('out/'+l+'.def','w').write('LIBRARY %s.dll\nEXPORTS\n'%l+''.join('  %s\n'%x for x in f.split()))
PY
for l in kernel32 user32 shell32 ole32 advapi32 ws2_32; do $DT -m i386:x86-64 -d out/$l.def -l out/$l.lib; done
$RC /FO out/app.res app.rc
for f in core win; do $CLANG --target=x86_64-pc-windows-msvc -O2 -ffreestanding -fno-stack-protector -fno-builtin -mno-stack-arg-probe -c $f.c -o out/$f.obj; done
$LLD /nologo /subsystem:windows /entry:start /nodefaultlib /out:../PilotLogbook.exe out/core.obj out/win.obj out/app.res out/kernel32.lib out/user32.lib out/shell32.lib out/ole32.lib out/advapi32.lib out/ws2_32.lib /stack:2097152,2097152
rm -rf out res app.ico
ls -l ../PilotLogbook.exe
