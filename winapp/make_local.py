# Makes the page built into the Windows program from the website's index.html (run by the GitHub workflow).
import re, sys
src = open(sys.argv[1], encoding='utf-8').read()
def sub(a, b):
    global src
    assert a in src, a
    src = src.replace(a, b)
sub('<script src="config.js"></script>\n<script src="cloud.js"></script>\n<script src="https://cdn.paddle.com/paddle/v2/paddle.js"></script>\n<script id="app">', '<script src="local.js"></script>\n<script id="app">')
# no sign-in in the program, so no splash
src, n = re.subn(r'<script id="bootGate">.*?</script>\n', '', src, flags=re.S)
assert n == 1
src = re.sub(r'<link rel="manifest"[^>]*>\n?', '', src)
for a, b in [('Saved to the cloud', 'Saved on this computer'), ('Connected to the cloud', 'Logbook ready on this computer'),
             ('Still waiting for the cloud', 'Still opening the logbook'), ('Cloud storage unavailable', 'Logbook storage unavailable')]:
    sub(a, b)
src = re.sub(r'This view cannot reach cloud storage[^"]*', 'The logbook files could not be opened. Close the window and open Pilot Logbook again.', src)
src = re.sub(r'Your entries cannot be reached yet\.[^"]*', 'Your entries are still opening. If this stays, close the window and open Pilot Logbook again.', src)
src = src.replace('<title>Pilot Flight Logbook</title>', '<title>Pilot Logbook</title>')
open(sys.argv[2], 'w', encoding='utf-8').write(src)
print('local page', len(src))
