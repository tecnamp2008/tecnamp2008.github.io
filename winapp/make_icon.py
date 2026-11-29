# Makes app.ico from PNG files (Windows Vista and later read PNG images inside icons).
import struct, sys
out, pngs = sys.argv[-1], sys.argv[1:-1]
imgs = []
for p in pngs:
    d = open(p, 'rb').read(); w, h = struct.unpack('>II', d[16:24]); imgs.append((w, h, d))
head = struct.pack('<HHH', 0, 1, len(imgs)); off = 6 + 16 * len(imgs); dirs = b''; body = b''
for w, h, d in imgs:
    dirs += struct.pack('<BBBBHHII', w % 256, h % 256, 0, 0, 1, 32, len(d), off + len(body)); body += d
open(out, 'wb').write(head + dirs + body)
print('icon', out, [(w, h) for w, h, _ in imgs])
