"""Map JP (mhp2g-decomp ULJM05500) eboot functions to EU ULES01213 by matching runs of function sizes,
then filling gaps by function order. Reads the player's own executable; writes addresses only.

usage: python3 -I map_eu2.py <eu executable.elf> <mhp2g-decomp dir> <MHForever regions dir> <out.tsv>
"""
import sys, struct, re, os

elf_path, decomp, regions, out_path = sys.argv[1:5]
elf = open(elf_path, 'rb').read()
shoff = struct.unpack_from('<I', elf, 0x20)[0]
shnum, shstrndx = struct.unpack_from('<HH', elf, 0x30)
secs = [struct.unpack_from('<10I', elf, shoff + i * 40) for i in range(shnum)]
strtab = secs[shstrndx][4]
name = lambda s: elf[strtab + s[0]:elf.index(b'\0', strtab + s[0])].decode()
S = {name(s): s for s in secs}
TBASE, TOFF, TSIZE = S['.text'][3], S['.text'][4], S['.text'][5]
N = TSIZE // 4
W = struct.unpack_from('<%dI' % N, elf, TOFF)

def branch_target(i):
    w = W[i]; op = w >> 26
    if op in (4, 5, 6, 7, 20, 21, 22, 23) or (op == 1 and ((w >> 16) & 31) in (0, 1, 2, 3, 16, 17, 18, 19)) \
       or (op == 0x11 and ((w >> 21) & 31) == 8) or (op == 0x12 and ((w >> 21) & 31) == 8):
        off = (w & 0xFFFF) - ((w & 0x8000) << 1)
        return i + 1 + off
    if op == 2:  # j (used for tail calls and in-function jumps)
        return None
    return None

# jal targets: definite function starts
jal = set()
for i, w in enumerate(W):
    if w >> 26 == 3:
        t = ((((TBASE + i * 4 + 4) & 0xF0000000) | ((w & 0x3FFFFFF) << 2)) - TBASE) // 4
        if 0 <= t < N: jal.add(t)

# linear splitter
starts = [0]
i = 0; maxt = 0; fstart = 0
while i < N:
    t = branch_target(i)
    if t is not None and t > maxt: maxt = t
    w = W[i]
    if w >> 26 == 2:  # j: in-function if target within (fstart, ...]
        t2 = ((w & 0x3FFFFFF) << 2 | ((TBASE + i * 4) & 0xF0000000)) - TBASE
        t2 //= 4
        if fstart < t2 < N and t2 > maxt and t2 - i < 0x400: maxt = t2
    end = None
    if w == 0x03E00008 and i + 1 >= maxt:
        end = i + 2
    elif w >> 26 == 2 and i + 1 >= maxt:  # tail jump closes the function
        end = i + 2
    if end is not None:
        # skip nop padding
        while end < N and W[end] == 0 and end not in jal: end += 1
        if end < N:
            starts.append(end)
        fstart = end; maxt = end; i = end; continue
    i += 1
    if i in jal and i != fstart and i >= maxt:
        starts.append(i); fstart = i; maxt = i
starts = sorted(set(starts) | jal)
eu = [TBASE + 4 * s for s in starts]
eu_size = {eu[k]: (eu[k + 1] if k + 1 < len(eu) else TBASE + TSIZE) - eu[k] for k in range(len(eu))}

# JP starts with exact sizes (named symbols + INCLUDE_ASM)
jp = {}
for l in open(os.path.join(decomp, 'config/eboot.symbol_addrs.txt')):
    m = re.match(r'(\S+)\s*=\s*0x([0-9A-Fa-f]+);\s*//\s*type:func', l)
    if m: jp[int(m[2], 16)] = m[1]
for root, _, files in os.walk(os.path.join(decomp, 'src/eboot')):
    for f in files:
        for m in re.finditer(r'INCLUDE_ASM\("[^"]+",\s*(\w+)\)', open(os.path.join(root, f), errors='ignore').read()):
            mm = re.search(r'([0-9A-F]{8})$', m[1])
            if mm: jp.setdefault(int(mm[1], 16), m[1])
def load(p):
    d = {}
    for l in open(p):
        m = re.match(r'(\w+)\s*=\s*(0x[0-9A-Fa-f]+)', l)
        if m: d[m[1]] = int(m[2], 16)
    return d
A = load(os.path.join(regions, 'ULJM05500/symbols.toml')); B = load(os.path.join(regions, 'ULES01213/symbols.toml'))
anchors = {A[k]: B[k] for k in set(A) & set(B) if 0x08804000 <= A[k] < 0x0890E000}
for _a in anchors: jp.setdefault(_a, 'ANCHOR_%08X' % _a)
ja = sorted(a for a in jp if 0x08804000 <= a < 0x0890E000)
jsize = {ja[k]: ja[k + 1] - ja[k] for k in range(len(ja) - 1)}

# index EU size runs of length K
K = 3
from collections import defaultdict
idx = defaultdict(list)
for k in range(len(eu) - K):
    idx[tuple(eu_size[eu[k + j]] for j in range(K))].append(k)
res = {}
for k in range(len(ja) - K):
    run = tuple(jsize[ja[k + j]] for j in range(K))
    if len(set(run)) == 1 and run[0] <= 16: continue
    c = idx.get(run, [])
    near = [x for x in c if abs(eu[x] - ja[k]) < 0x8000]
    if len(near) == 1:
        e = eu[near[0]]
        for j in range(K):
            res.setdefault(ja[k + j], set()).add(eu[near[0] + j])
final = {a: next(iter(v)) for a, v in res.items() if len(v) == 1}
print('EU functions:', len(eu), 'JP functions:', len(ja), 'mapped:', len(final))
hit = [(hex(j), hex(e), hex(final[j]) if j in final else '-') for j, e in anchors.items()]
print('anchors (JP, EU expected, got):', hit)
with open(out_path, 'w') as f:
    f.write('jp_name\tjp_addr\teu_addr\tjp_size\teu_size\n')
    for a in ja:
        e = final.get(a)
        f.write('%s\t%08X\t%s\t%s\t%s\n' % (jp[a], a, '%08X' % e if e else '-', jsize.get(a, ''), eu_size.get(e, '') if e else ''))

# --- gap filling: between two size-run matches, assign by order when the function counts agree
import bisect
eu_index = {a: k for k, a in enumerate(eu)}
for a, e in anchors.items():
    if a in jp and a not in final: final[a] = e
conf = {a: 'size-run' for a in final}
for a, e in anchors.items(): conf[a] = 'mhforever'
mapped = sorted(a for a in ja if a in final)
filled = 0
for p, q in zip(mapped, mapped[1:]):
    jgap = [a for a in ja if p < a < q]
    if not jgap: continue
    ep, eq = final[p], final[q]
    if ep not in eu_index or eq not in eu_index or eq <= ep: continue
    egap = eu[eu_index[ep] + 1:eu_index[eq]]
    if len(egap) == len(jgap):
        for a, e in zip(jgap, egap):
            final[a] = e; conf[a] = 'order' + ('+size' if jsize.get(a) == eu_size[e] else ''); filled += 1
    elif len(jgap) == 1 and egap and jsize.get(p) == eu_size[ep]:
        # first JP function after p starts where p ends in EU
        e = ep + eu_size[ep]
        if e in eu_index: final[jgap[0]] = e; conf[jgap[0]] = 'after-prev'; filled += 1
print('gap-filled:', filled, 'total mapped:', len(final))
with open(out_path, 'w') as f:
    f.write('jp_name\tjp_addr\teu_addr\tjp_size\teu_size\tmethod\n')
    for a in ja:
        e = final.get(a)
        f.write('%s\t%08X\t%s\t%s\t%s\t%s\n' % (jp[a], a, '%08X' % e if e else '-', jsize.get(a, ''), eu_size.get(e, '') if e else '', conf.get(a, 'none')))

if os.environ.get('DUMP'):
    lo,hi=[int(x,16) for x in os.environ['DUMP'].split('-')]
    print('EU:', ' '.join('%08X:%d'%(a,eu_size[a]) for a in eu if lo<=a<hi))
