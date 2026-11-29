/* Pilot Logbook for Windows 2.0.
   First run (from Downloads): installs itself for this Windows user, no admin rights needed:
   %LOCALAPPDATA%\Programs\Pilot Logbook, Start menu and desktop shortcuts, and Settings > Apps.
   Every run: starts the logbook's own small server (core.c) and opens it in an Edge app window.
   The logbook is kept in %LOCALAPPDATA%\Pilot Logbook\data, one file per document, and the whole
   folder is copied to Backups\<date> once a day (the last 10 days are kept). */
typedef unsigned short WCHAR;
typedef unsigned long DWORD;
typedef int BOOL;
typedef long HRESULT;
typedef void *HANDLE;
typedef unsigned long long SIZE_T;
typedef unsigned long long u64;
typedef long long SOCKH;
typedef void (*ListFn)(void *ctx, const char *file);
#define IMP __declspec(dllimport)

/* kernel32 */
IMP DWORD GetModuleFileNameW(HANDLE, WCHAR *, DWORD);
IMP WCHAR *GetCommandLineW(void);
IMP BOOL CreateDirectoryW(const WCHAR *, void *);
IMP BOOL RemoveDirectoryW(const WCHAR *);
IMP BOOL CopyFileW(const WCHAR *, const WCHAR *, BOOL);
IMP BOOL DeleteFileW(const WCHAR *);
IMP BOOL MoveFileExW(const WCHAR *, const WCHAR *, DWORD);
IMP int lstrcmpiW(const WCHAR *, const WCHAR *);
IMP void ExitProcess(unsigned);
IMP HANDLE GetModuleHandleW(const WCHAR *);
IMP void *GetProcAddress(HANDLE, const char *);
IMP HANDLE CreateFileW(const WCHAR *, DWORD, DWORD, void *, DWORD, DWORD, HANDLE);
IMP BOOL ReadFile(HANDLE, void *, DWORD, DWORD *, void *);
IMP BOOL WriteFile(HANDLE, const void *, DWORD, DWORD *, void *);
IMP BOOL FlushFileBuffers(HANDLE);
IMP BOOL CloseHandle(HANDLE);
IMP BOOL GetFileSizeEx(HANDLE, long long *);
typedef struct { DWORD attr; DWORD t[6]; DWORD sizeHi, sizeLo, r0, r1; WCHAR name[260]; WCHAR alt[14]; DWORD x[3]; } FINDW;
IMP HANDLE FindFirstFileW(const WCHAR *, FINDW *);
IMP BOOL FindNextFileW(HANDLE, FINDW *);
IMP BOOL FindClose(HANDLE);
IMP HANDLE GetProcessHeap(void);
IMP void *HeapAlloc(HANDLE, DWORD, SIZE_T);
IMP BOOL HeapFree(HANDLE, DWORD, void *);
IMP u64 GetTickCount64(void);
IMP void Sleep(DWORD);
IMP HANDLE FindResourceW(HANDLE, const WCHAR *, const WCHAR *);
IMP HANDLE LoadResource(HANDLE, HANDLE);
IMP void *LockResource(HANDLE);
IMP DWORD SizeofResource(HANDLE, HANDLE);
IMP int WideCharToMultiByte(unsigned, DWORD, const WCHAR *, int, char *, int, const char *, BOOL *);
typedef struct { unsigned short y, mo, wd, d, h, mi, s, ms; } SYSTIME;
IMP void GetLocalTime(SYSTIME *);
/* user32, shell32, ole32, advapi32 */
IMP int MessageBoxW(HANDLE, const WCHAR *, const WCHAR *, unsigned);
typedef struct { long left, top, right, bottom; } RECT;
IMP BOOL SystemParametersInfoW(unsigned, unsigned, void *, unsigned);
IMP HANDLE ShellExecuteW(HANDLE, const WCHAR *, const WCHAR *, const WCHAR *, const WCHAR *, int);
IMP HRESULT SHGetFolderPathW(HANDLE, int, HANDLE, DWORD, WCHAR *);
IMP HRESULT CoInitialize(void *);
IMP HRESULT CoCreateInstance(const void *, void *, DWORD, const void *, void **);
IMP void CoUninitialize(void);
IMP long RegCreateKeyExW(HANDLE, const WCHAR *, DWORD, WCHAR *, DWORD, DWORD, void *, HANDLE *, DWORD *);
IMP long RegSetValueExW(HANDLE, const WCHAR *, DWORD, DWORD, const void *, DWORD);
IMP long RegCloseKey(HANDLE);
IMP long RegDeleteTreeW(HANDLE, const WCHAR *);
IMP unsigned char SystemFunction036(void *, unsigned long);   /* RtlGenRandom */
/* ws2_32 */
typedef SIZE_T SOCKET;
typedef struct { short family; unsigned short port; unsigned addr; char zero[8]; } SADDR;
typedef struct { unsigned count; SOCKET fd[64]; } FDSET;
typedef struct { long sec, usec; } TV;
IMP int WSAStartup(unsigned short, void *);
IMP SOCKET socket(int, int, int);
IMP int bind(SOCKET, const SADDR *, int);
IMP int listen(SOCKET, int);
IMP SOCKET accept(SOCKET, void *, int *);
IMP int connect(SOCKET, const SADDR *, int);
IMP int recv(SOCKET, char *, int, int);
IMP int send(SOCKET, const char *, int, int);
IMP int closesocket(SOCKET);
IMP int select(int, FDSET *, FDSET *, FDSET *, const TV *);
IMP int setsockopt(SOCKET, int, int, const char *, int);
#define BADSOCK ((SOCKET)~0ULL)

extern u64 core_idle_ms, core_grace_ms;
int core_run(int openWindow);
void core_stop_running(void);

/* the compiler may call these */
void *memset(void *d, int c, SIZE_T n) { unsigned char *p = d; while (n--) *p++ = (unsigned char)c; return d; }
void *memcpy(void *d, const void *s, SIZE_T n) { unsigned char *p = d; const unsigned char *q = s; while (n--) *p++ = *q++; return d; }
int _fltused = 0;

#define HKCU ((HANDLE)(SIZE_T)0x80000001)
static const WCHAR TITLE[] = L"Pilot Logbook";
static const WCHAR UNINST[] = L"Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\PilotLogbook";
static WCHAR self[1024], dir[1024], exe[1024], lnk1[1024], lnk2[1024], root[1024], tmp[4096];

static void cpy(WCHAR *d, const WCHAR *s) { while ((*d++ = *s++)) ; }
static void cat(WCHAR *d, const WCHAR *s) { while (*d) d++; cpy(d, s); }
static void cata(WCHAR *d, const char *s) { while (*d) d++; while ((*d++ = (WCHAR)(unsigned char)*s++)) ; }
static DWORD len(const WCHAR *s) { DWORD n = 0; while (s[n]) n++; return n; }
static int has(const WCHAR *s, const WCHAR *w) {
  for (; *s; s++) { DWORD i = 0; while (w[i] && s[i] && ((s[i] | 32) == (w[i] | 32))) i++; if (!w[i]) return 1; }
  return 0;
}
static void num(WCHAR *d, long v) { WCHAR b[16]; int i = 0; if (v < 0) v = 0; do { b[i++] = (WCHAR)('0' + v % 10); v /= 10; } while (v); while (*d) d++; while (i) *d++ = b[--i]; *d = 0; }
static void path(WCHAR *out, const char *name) { cpy(out, root); cat(out, L"\\"); cata(out, name); for (WCHAR *p = out; *p; p++) if (*p == '/') *p = '\\'; }

/* ---------- platform for core.c ---------- */
static HANDLE heap;
void *plat_alloc(u64 n) { return HeapAlloc(heap, 0, n ? n : 1); }
void plat_free(void *p) { if (p) HeapFree(heap, 0, p); }
u64 plat_ms(void) { return GetTickCount64(); }
void plat_random(unsigned char *b, int n) { if (!SystemFunction036(b, (unsigned long)n)) { u64 t = GetTickCount64(); for (int i = 0; i < n; i++) b[i] = (unsigned char)(t >> (i % 8 * 8)) ^ (unsigned char)(i * 37); } }
void plat_log(const char *s) { (void)s; }

static void sockAddr(SADDR *a, int port) { memset(a, 0, sizeof *a); a->family = 2; a->port = (unsigned short)(((port & 255) << 8) | ((port >> 8) & 255)); a->addr = 0x0100007f; }
SOCKH plat_listen(int port) {
  SOCKET s = socket(2, 1, 6); SADDR a; int ex = 1;
  if (s == BADSOCK) return -1;
  setsockopt(s, 0xffff, -5 /* SO_EXCLUSIVEADDRUSE */, (const char *)&ex, 4);
  sockAddr(&a, port);
  if (bind(s, &a, sizeof a) || listen(s, 16)) { closesocket(s); return -1; }
  return (SOCKH)s;
}
SOCKH plat_accept(SOCKH ls, int ms) {
  FDSET f; TV tv = { ms / 1000, (ms % 1000) * 1000 }; f.count = 1; f.fd[0] = (SOCKET)ls;
  if (select(0, &f, 0, 0, &tv) <= 0) return -1;
  SOCKET c = accept((SOCKET)ls, 0, 0); if (c == BADSOCK) return -1;
  DWORD to = 10000; setsockopt(c, 0xffff, 0x1006 /* SO_RCVTIMEO */, (const char *)&to, 4);
  return (SOCKH)c;
}
int plat_recv(SOCKH s, char *b, int n) { return recv((SOCKET)s, b, n, 0); }
int plat_send(SOCKH s, const char *b, int n) { int d = 0; while (d < n) { int r = send((SOCKET)s, b + d, n - d, 0); if (r <= 0) return -1; d += r; } return d; }
void plat_close(SOCKH s) { closesocket((SOCKET)s); }
int plat_probe(int port, const char *req, char *out, int max) {
  SOCKET s = socket(2, 1, 6); SADDR a; DWORD to = 2000; int n = 0, r, rl = 0;
  if (s == BADSOCK) return -1;
  setsockopt(s, 0xffff, 0x1006, (const char *)&to, 4); setsockopt(s, 0xffff, 0x1005 /* SO_SNDTIMEO */, (const char *)&to, 4);
  sockAddr(&a, port);
  if (connect(s, &a, sizeof a)) { closesocket(s); return -1; }
  while (req[rl]) rl++;
  send(s, req, rl, 0);
  while (n < max && (r = recv(s, out + n, max - n, 0)) > 0) n += r;
  closesocket(s); return n;
}
char *plat_read(const char *name, int *outLen) {
  WCHAR p[2048]; long long sz = 0; DWORD got = 0; path(p, name);
  HANDLE f = CreateFileW(p, 0x80000000 /* GENERIC_READ */, 1 | 2, 0, 3 /* OPEN_EXISTING */, 0x80, 0);
  if (f == (HANDLE)(SIZE_T)-1) return 0;
  if (!GetFileSizeEx(f, &sz) || sz > 64 * 1024 * 1024) { CloseHandle(f); return 0; }
  char *b = plat_alloc((u64)sz + 1);
  if (!ReadFile(f, b, (DWORD)sz, &got, 0) || got != (DWORD)sz) { CloseHandle(f); plat_free(b); return 0; }
  CloseHandle(f); b[sz] = 0; *outLen = (int)sz; return b;
}
int plat_write(const char *name, const char *b, int n) {
  WCHAR p[2048], t[2100], d[2048]; DWORD put = 0; int ok;
  path(p, name); cpy(t, p); cat(t, L".tmp");
  cpy(d, root); CreateDirectoryW(d, 0); cat(d, L"\\data"); CreateDirectoryW(d, 0);
  HANDLE f = CreateFileW(t, 0x40000000 /* GENERIC_WRITE */, 0, 0, 2 /* CREATE_ALWAYS */, 0x80, 0);
  if (f == (HANDLE)(SIZE_T)-1) return 0;
  ok = WriteFile(f, b, (DWORD)n, &put, 0) && put == (DWORD)n;
  FlushFileBuffers(f); CloseHandle(f);
  if (!ok) { DeleteFileW(t); return 0; }
  return MoveFileExW(t, p, 1 | 8 /* REPLACE_EXISTING | WRITE_THROUGH */) != 0;
}
int plat_remove(const char *name) { WCHAR p[2048]; path(p, name); return DeleteFileW(p) != 0; }
void plat_list(const char *sub, ListFn fn, void *ctx) {
  WCHAR p[2048]; FINDW fd; char nm[300];
  path(p, sub); cat(p, L"\\*");
  HANDLE h = FindFirstFileW(p, &fd); if (h == (HANDLE)(SIZE_T)-1) return;
  do {
    if (fd.attr & 0x10) continue;
    int i = 0; for (; fd.name[i] && i < 299; i++) { if (fd.name[i] > 127) break; nm[i] = (char)fd.name[i]; }
    if (fd.name[i]) continue;
    nm[i] = 0; fn(ctx, nm);
  } while (FindNextFileW(h, &fd));
  FindClose(h);
}
const char *plat_resource(const char *name, int *n) {
  WCHAR w[40]; int i = 0;
  const char *id = name[0] == 'i' ? "INDEX" : name[0] == 'l' ? "LOCALJS" : name[0] == 'a' ? "AIRPORTS" : "FAVICON";
  for (; id[i]; i++) w[i] = (WCHAR)id[i]; w[i] = 0;
  HANDLE r = FindResourceW(0, w, (const WCHAR *)(SIZE_T)10 /* RT_RCDATA */); if (!r) return 0;
  HANDLE g = LoadResource(0, r); if (!g) return 0;
  *n = (int)SizeofResource(0, r); return LockResource(g);
}
int plat_root_utf8(char *out, int max) { return WideCharToMultiByte(65001, 0, root, -1, out, max, 0, 0) > 0; }
void plat_open_folder(void) { ShellExecuteW(0, L"open", root, 0, 0, 1); }

/* a landscape window, centred: 92% of the screen width (at most 1680), 16:10 */
static void windowSize(WCHAR *t) {
  RECT r; unsigned dpi = 96; long W, H, X, Y, w, h;
  unsigned (*sysDpi)(void) = (unsigned (*)(void))GetProcAddress(GetModuleHandleW(L"user32.dll"), "GetDpiForSystem");
  if (sysDpi) dpi = sysDpi();
  if (!dpi) dpi = 96;
  if (!SystemParametersInfoW(0x0030, 0, &r, 0)) return;
  W = (r.right - r.left) * 96 / dpi; H = (r.bottom - r.top) * 96 / dpi; X = r.left * 96 / dpi; Y = r.top * 96 / dpi;
  if (W < 640 || H < 400) return;
  w = W * 92 / 100; if (w > 1680) w = 1680;
  h = w * 10 / 16; if (h > H * 92 / 100) h = H * 92 / 100;
  cat(t, L" --window-size="); num(t, w); cat(t, L","); num(t, h);
  cat(t, L" --window-position="); num(t, X + (W - w) / 2); cat(t, L","); num(t, Y + (H - h) / 2);
}
void plat_launch(const char *u) {
  WCHAR url[256]; url[0] = 0; cata(url, u);
  cpy(tmp, L"--app="); cat(tmp, url); cat(tmp, L" --user-data-dir=\""); cat(tmp, root); cat(tmp, L"\\Browser\" --no-first-run --no-default-browser-check");
  windowSize(tmp);
  if ((SIZE_T)ShellExecuteW(0, L"open", L"msedge.exe", tmp, 0, 1) > 32) return;
  if ((SIZE_T)ShellExecuteW(0, L"open", L"chrome.exe", tmp, 0, 1) > 32) return;
  ShellExecuteW(0, L"open", url, 0, 0, 1);
}

/* ---------- daily backup of the data folder ---------- */
static void two(WCHAR *d, int v) { while (*d) d++; d[0] = (WCHAR)('0' + v / 10 % 10); d[1] = (WCHAR)('0' + v % 10); d[2] = 0; }
static void rmtree(const WCHAR *d) {
  WCHAR p[2048], f[2048]; FINDW fd; cpy(p, d); cat(p, L"\\*");
  HANDLE h = FindFirstFileW(p, &fd);
  if (h != (HANDLE)(SIZE_T)-1) { do { if (!(fd.attr & 0x10)) { cpy(f, d); cat(f, L"\\"); cat(f, fd.name); DeleteFileW(f); } } while (FindNextFileW(h, &fd)); FindClose(h); }
  RemoveDirectoryW(d);
}
static void backup(void) {
  SYSTIME st; WCHAR bdir[1024], day[1024], p[2048], from[2048], to[2048]; FINDW fd; HANDLE h;
  GetLocalTime(&st);
  cpy(bdir, root); cat(bdir, L"\\Backups"); CreateDirectoryW(bdir, 0);
  cpy(day, bdir); cat(day, L"\\"); num(day, st.y); cat(day, L"-"); two(day, st.mo); cat(day, L"-"); two(day, st.d);
  if (!CreateDirectoryW(day, 0)) return;            /* already made today */
  cpy(p, root); cat(p, L"\\data\\*");
  h = FindFirstFileW(p, &fd);
  if (h != (HANDLE)(SIZE_T)-1) { do { if (!(fd.attr & 0x10) && len(fd.name) > 5) { cpy(from, root); cat(from, L"\\data\\"); cat(from, fd.name); cpy(to, day); cat(to, L"\\"); cat(to, fd.name); CopyFileW(from, to, 0); } } while (FindNextFileW(h, &fd)); FindClose(h); }
  /* keep the newest 10 */
  static WCHAR names[64][16]; int n = 0;
  cpy(p, bdir); cat(p, L"\\*");
  h = FindFirstFileW(p, &fd);
  if (h != (HANDLE)(SIZE_T)-1) { do { if ((fd.attr & 0x10) && len(fd.name) == 10 && fd.name[4] == '-' && n < 64) cpy(names[n++], fd.name); } while (FindNextFileW(h, &fd)); FindClose(h); }
  while (n > 10) {
    int o = 0; for (int i = 1; i < n; i++) if (lstrcmpiW(names[i], names[o]) < 0) o = i;
    cpy(p, bdir); cat(p, L"\\"); cat(p, names[o]); rmtree(p);
    cpy(names[o], names[--n]);
  }
}

/* ---------- install, shortcuts, removal ---------- */
typedef struct { DWORD a; unsigned short b, c; unsigned char d[8]; } GUID;
static const GUID CLSID_ShellLink = {0x00021401, 0, 0, {0xC0,0,0,0,0,0,0,0x46}};
static const GUID IID_IShellLinkW = {0x000214F9, 0, 0, {0xC0,0,0,0,0,0,0,0x46}};
static const GUID IID_IPersistFile = {0x0000010b, 0, 0, {0xC0,0,0,0,0,0,0,0x46}};
typedef HRESULT (*FN)(void *, ...);
#define CALL(o, i) ((FN)((*(void ***)(o))[i]))
static int shortcut(const WCHAR *p) {
  void *sl = 0, *pf = 0; int ok = 0;
  if (CoCreateInstance(&CLSID_ShellLink, 0, 1, &IID_IShellLinkW, &sl) < 0 || !sl) return 0;
  CALL(sl, 20)(sl, exe); CALL(sl, 9)(sl, dir); CALL(sl, 7)(sl, L"Your EASA pilot logbook, kept on this computer"); CALL(sl, 17)(sl, exe, 0);
  if (CALL(sl, 0)(sl, &IID_IPersistFile, &pf) >= 0 && pf) { ok = CALL(pf, 6)(pf, p, 1) >= 0; CALL(pf, 2)(pf); }
  CALL(sl, 2)(sl);
  return ok;
}
static void setstr(HANDLE k, const WCHAR *name, const WCHAR *v) { RegSetValueExW(k, name, 0, 1, v, (len(v) + 1) * 2); }
static void paths(void) {
  SHGetFolderPathW(0, 0x1c, 0, 0, dir); cpy(root, dir); cat(root, L"\\Pilot Logbook"); CreateDirectoryW(root, 0);
  cat(dir, L"\\Programs\\Pilot Logbook");
  cpy(exe, dir); cat(exe, L"\\Pilot Logbook.exe");
  SHGetFolderPathW(0, 0x02, 0, 0, lnk1); cat(lnk1, L"\\Pilot Logbook.lnk");
  SHGetFolderPathW(0, 0x10, 0, 0, lnk2); cat(lnk2, L"\\Pilot Logbook.lnk");
}
static void uninstall(void) {
  cpy(tmp, L"Remove Pilot Logbook from this computer?\n\nYour logbook files are kept in:\n"); cat(tmp, root);
  cat(tmp, L"\nDelete that folder yourself if you no longer need it (make a backup first).");
  if (MessageBoxW(0, tmp, TITLE, 0x4 | 0x30) != 6) return;
  core_stop_running(); Sleep(800);
  DeleteFileW(lnk1); DeleteFileW(lnk2);
  RegDeleteTreeW(HKCU, UNINST);
  cpy(tmp, L"/c ping -n 3 127.0.0.1 >nul & rmdir /s /q \""); cat(tmp, dir); cat(tmp, L"\"");
  ShellExecuteW(0, L"open", L"cmd.exe", tmp, 0, 0);
  MessageBoxW(0, L"Pilot Logbook has been removed. Your logbook files were kept.", TITLE, 0x40);
}
static int install(void) {
  WCHAR parent[1024]; DWORD n; HANDLE k = 0; DWORD one = 1;
  cpy(parent, dir); n = len(parent); while (n && parent[n] != '\\') n--; parent[n] = 0; CreateDirectoryW(parent, 0); CreateDirectoryW(dir, 0);
  core_stop_running(); Sleep(600);                 /* an older copy may still be running */
  int tries = 0; while (!CopyFileW(self, exe, 0)) { if (++tries > 10) return 0; Sleep(500); }
  CoInitialize(0); shortcut(lnk1); shortcut(lnk2); CoUninitialize();
  if (RegCreateKeyExW(HKCU, UNINST, 0, 0, 0, 0x20006, 0, &k, 0) == 0) {
    setstr(k, L"DisplayName", TITLE); setstr(k, L"DisplayIcon", exe); setstr(k, L"DisplayVersion", L"2.0");
    setstr(k, L"Publisher", L"Nahin Sarker"); setstr(k, L"InstallLocation", dir); setstr(k, L"URLInfoAbout", L"https://tecnamp2008.github.io/");
    cpy(tmp, L"\""); cat(tmp, exe); cat(tmp, L"\" /uninstall"); setstr(k, L"UninstallString", tmp);
    RegSetValueExW(k, L"NoModify", 0, 4, &one, 4); RegSetValueExW(k, L"NoRepair", 0, 4, &one, 4);
    RegCloseKey(k);
  }
  return 1;
}

void start(void) {
  char wsa[512];
  heap = GetProcessHeap();
  GetModuleFileNameW(0, self, 1024);
  paths();
  WSAStartup(0x0202, wsa);
  if (has(GetCommandLineW(), L"/uninstall")) { uninstall(); ExitProcess(0); }
  if (lstrcmpiW(self, exe) != 0) {
    if (install())
      MessageBoxW(0, L"Pilot Logbook 2.0 is installed.\n\nIt keeps your logbook on this computer and works without the internet. Open it any time from the Start menu or the desktop icon.\n\nTo bring in your entries from the website: on the website, Pilot details > Download full backup; then in this program, Pilot details > Import.", TITLE, 0x40);
    else
      MessageBoxW(0, L"Pilot Logbook could not be installed in your user folder, but it will open now.", TITLE, 0x30);
  }
  backup();
  int r = core_run(1);
  if (r == 2) MessageBoxW(0, L"Pilot Logbook could not start its local server (ports 47821 to 47830 are in use).", TITLE, 0x10);
  ExitProcess(0);
}
