/* Pilot Logbook for Windows 2.0: the part shared by the Windows build (win.c) and the test build (posix.c).
   A small web server on 127.0.0.1 that serves the logbook pages built into the program and keeps every
   logbook document as a file in the data folder. The pages talk to it with a secret key, so other
   websites in the browser cannot read or change the logbook. No C library is used. */
typedef unsigned long long u64;
typedef long long SOCKH;

/* ---- given by the platform file ---- */
SOCKH plat_listen(int port);                     /* -1 if the port is taken */
SOCKH plat_accept(SOCKH ls, int ms);             /* -1 on timeout */
int plat_recv(SOCKH s, char *b, int n);
int plat_send(SOCKH s, const char *b, int n);
void plat_close(SOCKH s);
int plat_probe(int port, const char *req, char *out, int max); /* sends req, returns bytes read or -1 */
char *plat_read(const char *name, int *len);     /* name below the data root, "/" separated */
int plat_write(const char *name, const char *b, int n);
int plat_remove(const char *name);
typedef void (*ListFn)(void *ctx, const char *file);
void plat_list(const char *dir, ListFn f, void *ctx);
u64 plat_ms(void);
void *plat_alloc(u64 n);
void plat_free(void *p);
void plat_random(unsigned char *b, int n);
const char *plat_resource(const char *name, int *len);
void plat_launch(const char *url);
void plat_open_folder(void);
int plat_root_utf8(char *out, int max);
void plat_log(const char *s);

#define FIRST_PORT 47821
#define LAST_PORT 47830
#define VERSION "2.0"
u64 core_idle_ms = 150000, core_grace_ms = 120000;

/* ---- small helpers ---- */
static int slen(const char *s) { int n = 0; while (s[n]) n++; return n; }
static void mcpy(char *d, const char *s, int n) { while (n-- > 0) *d++ = *s++; }
static int starts(const char *s, const char *p) { while (*p) if (*s++ != *p++) return 0; return 1; }
static int eqn(const char *a, const char *b, int n) { while (n-- > 0) if (*a++ != *b++) return 0; return 1; }
static int lower(int c) { return c >= 'A' && c <= 'Z' ? c + 32 : c; }
static int ieq(const char *a, const char *b, int n) { while (n-- > 0) if (lower(*a++) != lower(*b++)) return 0; return 1; }
static char *find(char *h, int hn, const char *nd) { int n = slen(nd); for (int i = 0; i + n <= hn; i++) if (eqn(h + i, nd, n)) return h + i; return 0; }
static void itoa10(char *d, u64 v) { char b[24]; int i = 0; do { b[i++] = (char)('0' + v % 10); v /= 10; } while (v); while (i) *d++ = b[--i]; *d = 0; }

typedef struct { char *p; int n, cap; } Buf;
static void badd(Buf *b, const char *s, int n) {
  if (b->n + n + 1 > b->cap) { int c = b->cap ? b->cap : 4096; while (c < b->n + n + 1) c *= 2; char *q = plat_alloc((u64)c); if (b->p) { mcpy(q, b->p, b->n); plat_free(b->p); } b->p = q; b->cap = c; }
  mcpy(b->p + b->n, s, n); b->n += n; b->p[b->n] = 0;
}
static void bstr(Buf *b, const char *s) { badd(b, s, slen(s)); }

static char token[40];
static int port;
static u64 lastPing, started;
static int quit;

static void load_token(void) {
  int n = 0; char *k = plat_read("app.key", &n);
  if (k && n >= 32) { mcpy(token, k, 32); token[32] = 0; plat_free(k); return; }
  if (k) plat_free(k);
  unsigned char r[16]; plat_random(r, 16);
  for (int i = 0; i < 16; i++) { token[i * 2] = "0123456789abcdef"[r[i] >> 4]; token[i * 2 + 1] = "0123456789abcdef"[r[i] & 15]; }
  token[32] = 0; plat_write("app.key", token, 32);
}
const char *core_token(void) { load_token(); return token; }

static void url(char *out) {
  char *o = out; mcpy(o, "http://127.0.0.1:", 17); o += 17; itoa10(o, (u64)port); o += slen(o);
  mcpy(o, "/?t=", 4); o += 4; mcpy(o, token, 33);
}

static void reply(SOCKH c, int code, const char *type, const char *body, int n) {
  Buf h = {0};
  bstr(&h, code == 200 ? "HTTP/1.1 200 OK\r\n" : code == 404 ? "HTTP/1.1 404 Not Found\r\n" : code == 403 ? "HTTP/1.1 403 Forbidden\r\n" : code == 413 ? "HTTP/1.1 413 Too Large\r\n" : code == 500 ? "HTTP/1.1 500 Not Saved\r\n" : "HTTP/1.1 400 Bad Request\r\n");
  bstr(&h, "Content-Type: "); bstr(&h, type); bstr(&h, "\r\nContent-Length: ");
  char num[24]; itoa10(num, (u64)n); bstr(&h, num);
  bstr(&h, "\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n");
  plat_send(c, h.p, h.n); if (n) plat_send(c, body, n); plat_free(h.p);
}
static void text(SOCKH c, int code, const char *s) { reply(c, code, "text/plain; charset=utf-8", s, slen(s)); }

static int goodId(const char *s, int n) {
  if (n < 1 || n > 80) return 0;
  for (int i = 0; i < n; i++) { char ch = s[i]; if (!((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || (ch >= '0' && ch <= '9') || ch == '-' || ch == '_')) return 0; }
  return 1;
}
static void docName(char *out, const char *id, int n) { mcpy(out, "data/", 5); mcpy(out + 5, id, n); mcpy(out + 5 + n, ".json", 6); }

typedef struct { Buf *b; int first; } ListCtx;
static void addDoc(void *ctx, const char *file) {
  ListCtx *l = ctx; int n = slen(file);
  if (n < 6 || !eqn(file + n - 5, ".json", 5) || starts(file, "zf-") || !goodId(file, n - 5)) return;
  char name[100]; docName(name, file, n - 5);
  int len = 0; char *d = plat_read(name, &len);
  if (!d) return;
  if (len < 2 || d[0] != '{') { plat_free(d); return; }
  bstr(l->b, l->first ? "\"" : ",\""); badd(l->b, file, n - 5); bstr(l->b, "\":"); badd(l->b, d, len);
  l->first = 0; plat_free(d);
}

static const char *typeOf(const char *path) {
  int n = slen(path);
  if (n > 3 && eqn(path + n - 3, ".js", 3)) return "text/javascript; charset=utf-8";
  if (n > 4 && eqn(path + n - 4, ".png", 4)) return "image/png";
  if (n > 5 && eqn(path + n - 5, ".json", 5)) return "application/json";
  return "text/html; charset=utf-8";
}

static void handle(SOCKH c) {
  char head[16384]; int hn = 0; char *end = 0; u64 t0 = plat_ms();
  while (hn < (int)sizeof(head) - 1) {
    int r = plat_recv(c, head + hn, (int)sizeof(head) - 1 - hn);
    if (r <= 0) return;
    hn += r; head[hn] = 0;
    if ((end = find(head, hn, "\r\n\r\n"))) break;
    if (plat_ms() - t0 > 5000) return;
  }
  if (!end) { text(c, 400, "Bad request"); return; }
  int hlen = (int)(end - head) + 4;
  /* request line */
  char *sp1 = find(head, hlen, " "); if (!sp1) return;
  char *sp2 = find(sp1 + 1, hlen - (int)(sp1 + 1 - head), " "); if (!sp2) return;
  int mlen = (int)(sp1 - head); char *path = sp1 + 1; int plen = (int)(sp2 - path);
  char method[8] = {0}; if (mlen > 7) return; mcpy(method, head, mlen);
  /* headers */
  long long clen = 0; int hostOk = 0; char want[40], want2[40];
  mcpy(want, "127.0.0.1:", 10); itoa10(want + 10, (u64)port); mcpy(want2, "localhost:", 10); itoa10(want2 + 10, (u64)port);
  for (char *l = find(head, hlen, "\r\n") + 2; l < end; ) {
    char *e = find(l, (int)(end + 2 - l), "\r\n"); if (!e) break;
    int ln = (int)(e - l);
    if (ln > 15 && ieq(l, "content-length:", 15)) { char *v = l + 15; while (*v == ' ') v++; clen = 0; while (*v >= '0' && *v <= '9') clen = clen * 10 + (*v++ - '0'); }
    if (ln > 5 && ieq(l, "host:", 5)) { char *v = l + 5; while (*v == ' ') v++; int vn = (int)(e - v); if ((vn == slen(want) && eqn(v, want, vn)) || (vn == slen(want2) && eqn(v, want2, vn))) hostOk = 1; }
    l = e + 2;
  }
  if (!hostOk) { text(c, 403, "Wrong host"); return; }
  if (clen > 12 * 1024 * 1024) { text(c, 413, "Too large"); return; }
  /* body */
  char *body = 0; int bn = 0;
  if (clen > 0) {
    body = plat_alloc((u64)clen + 1);
    bn = hn - hlen; if (bn > clen) bn = (int)clen; mcpy(body, head + hlen, bn);
    while (bn < clen) { int r = plat_recv(c, body + bn, (int)(clen - bn)); if (r <= 0) break; bn += r; }
    body[bn] = 0;
    if (bn < clen) { plat_free(body); return; }
  }
  /* split path and query */
  char *q = find(path, plen, "?"); int pn = q ? (int)(q - path) : plen;
  int tokOk = 0;
  if (q) { char *t = find(q, plen - (int)(q - path), "t="); if (t && plen - (int)(t + 2 - path) >= 32 && eqn(t + 2, token, 32) && (t == q + 1 || t[-1] == '&')) tokOk = 1; }
  #define IS(m, p) (eqn(method, m, slen(m) + 1) && pn == slen(p) && eqn(path, p, pn))
  if (IS("GET", "/") || IS("GET", "/index.html") || IS("GET", "/local.js") || IS("GET", "/favicon.png")) {
    char name[32]; int n = pn == 1 ? 0 : pn - 1; if (!n) mcpy(name, "index.html", 11); else { mcpy(name, path + 1, n); name[n] = 0; }
    int len = 0; const char *r = plat_resource(name, &len);
    if (r) reply(c, 200, typeOf(name), r, len); else text(c, 404, "Not found");
  } else if (IS("GET", "/airports.json")) {
    int len = 0; char *d = plat_read("airports.json", &len);
    if (d) { reply(c, 200, "application/json", d, len); plat_free(d); }
    else { const char *r = plat_resource("airports.json", &len); if (r) reply(c, 200, "application/json", r, len); else text(c, 404, "No airport list saved yet"); }
  } else if (IS("GET", "/api/hello")) {
    text(c, 200, "PilotLogbook-local " VERSION);
  } else if (starts(path, "/api/")) {
    if (!tokOk) text(c, 403, "Key needed");
    else if (IS("GET", "/api/ping")) { lastPing = plat_ms(); text(c, 200, "ok"); }
    else if (IS("GET", "/api/docs")) {
      Buf b = {0}; ListCtx l = { &b, 1 }; bstr(&b, "{"); plat_list("data", addDoc, &l); bstr(&b, "}");
      reply(c, 200, "application/json", b.p, b.n); plat_free(b.p); lastPing = plat_ms();
    } else if (pn > 9 && starts(path, "/api/doc/") && goodId(path + 9, pn - 9)) {
      char name[100]; docName(name, path + 9, pn - 9);
      if (eqn(method, "GET", 4)) { int len = 0; char *d = plat_read(name, &len); if (d) { reply(c, 200, "application/json", d, len); plat_free(d); } else text(c, 404, "No such document"); }
      else if (eqn(method, "PUT", 4)) {
        if (!body || bn < 2 || body[0] != '{') text(c, 400, "Not a document");
        else if (plat_write(name, body, bn)) text(c, 200, "saved"); else text(c, 500, "Not saved");
      } else if (eqn(method, "DELETE", 7)) { plat_remove(name); text(c, 200, "deleted"); }
      else text(c, 400, "Method");
    } else if (IS("PUT", "/api/cache/airports")) {
      if (body && bn > 100 && body[0] == '{' && plat_write("airports.json", body, bn)) text(c, 200, "saved"); else text(c, 400, "Not saved");
    } else if (IS("GET", "/api/info")) {
      char dir[2048]; Buf b = {0}; bstr(&b, "{\"version\":\"" VERSION "\",\"dir\":\"");
      if (plat_root_utf8(dir, sizeof dir)) for (char *p = dir; *p; p++) { if (*p == '\\' || *p == '"') badd(&b, "\\", 1); badd(&b, p, 1); }
      bstr(&b, "\"}"); reply(c, 200, "application/json", b.p, b.n); plat_free(b.p);
    } else if (IS("POST", "/api/folder")) { plat_open_folder(); text(c, 200, "ok"); }
    else if (IS("POST", "/api/quit")) { text(c, 200, "bye"); quit = 1; }
    else text(c, 404, "Unknown");
  } else text(c, 404, "Not found");
  if (body) plat_free(body);
}

/* another copy already running? then it opens a window for it and returns 1 */
static int already(const char *action) {
  for (int p = FIRST_PORT; p <= LAST_PORT; p++) {
    char req[256], out[512], *o = req; int n;
    const char *a = "GET /api/hello HTTP/1.0\r\nHost: 127.0.0.1:";
    mcpy(o, a, slen(a)); o += slen(a); itoa10(o, (u64)p); o += slen(o); mcpy(o, "\r\n\r\n", 5);
    n = plat_probe(p, req, out, sizeof out - 1);
    if (n > 0) { out[n] = 0; if (find(out, n, "PilotLogbook-local")) {
      port = p;
      if (action && action[0] == 'q') {
        o = req; a = "POST /api/quit?t="; mcpy(o, a, slen(a)); o += slen(a); mcpy(o, token, 32); o += 32;
        a = " HTTP/1.0\r\nContent-Length: 0\r\nHost: 127.0.0.1:"; mcpy(o, a, slen(a)); o += slen(a); itoa10(o, (u64)p); o += slen(o); mcpy(o, "\r\n\r\n", 5);
        plat_probe(p, req, out, sizeof out - 1);
      } else { char u[128]; url(u); plat_launch(u); }
      return 1;
    } }
  }
  return 0;
}
/* stops a running copy (before an update or removal) */
void core_stop_running(void) { load_token(); already("quit"); }

int core_run(int openWindow) {
  load_token();
  if (already(0)) return 0;
  SOCKH ls = -1;
  for (port = FIRST_PORT; port <= LAST_PORT && ls < 0; port++) ls = plat_listen(port);
  port--;
  if (ls < 0) return 2;
  started = plat_ms(); lastPing = 0;
  if (openWindow) { char u[128]; url(u); plat_launch(u); }
  while (!quit) {
    SOCKH c = plat_accept(ls, 1000);
    if (c >= 0) { handle(c); plat_close(c); }
    u64 now = plat_ms();
    if (lastPing ? now - lastPing > core_idle_ms : now - started > core_grace_ms) break;
  }
  plat_close(ls);
  return 0;
}
