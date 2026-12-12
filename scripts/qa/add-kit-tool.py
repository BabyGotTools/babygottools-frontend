"""Append one kit tool's pieces to the four kit files.
Usage: python addtool.py <repo> <category> <snippet-file>
The snippet file has four sections separated by lines '=====ENGINE', '=====SPEC', '=====DEF', '=====TEST'
(SPEC/DEF may also carry an import line after '=====SPEC-IMPORT')."""
import sys, re, io, os

repo, cat, snip = sys.argv[1], sys.argv[2], sys.argv[3]
text = io.open(snip, encoding="utf-8").read()
parts = dict(re.findall(r"^=====([A-Z-]+)\n(.*?)(?=^=====|\Z)", text, re.S | re.M))

def rw(path, fn, allow_same=False):
    p = os.path.join(repo, path)
    s = io.open(p, encoding="utf-8").read()
    s2 = fn(s)
    assert allow_same or s2 != s, f"no change to {path}"
    io.open(p, "w", encoding="utf-8", newline="\n").write(s2)

if "ENGINE" in parts:
    rw(f"features/kit/{cat}/engines.ts", lambda s: s.rstrip() + "\n\n" + parts["ENGINE"].rstrip() + "\n")
if "SPEC-IMPORT" in parts:
    names = [n.strip() for n in parts["SPEC-IMPORT"].split(",") if n.strip()]
    def add_imp(s):
        m = re.search(r'import \{([^}]*)\} from "\./engines";', s)
        have = [n.strip() for n in m.group(1).split(",") if n.strip()]
        allnames = have + [n for n in names if n not in have]
        return s[: m.start()] + "import { " + ", ".join(allnames) + ' } from "./engines";' + s[m.end():]
    rw(f"features/kit/{cat}/specs.ts", add_imp, allow_same=True)
if "SPEC" in parts:
    rw(f"features/kit/{cat}/specs.ts", lambda s: re.sub(r"\n\};\s*$", lambda m: "\n" + parts["SPEC"].rstrip() + "\n};\n", s))
if "DEF" in parts:
    rw(f"data/kit/{cat}.ts", lambda s: re.sub(r"\n\];\s*$", lambda m: "\n" + parts["DEF"].rstrip() + "\n];\n", s))
if "TEST-IMPORT" in parts:
    names = [n.strip() for n in parts["TEST-IMPORT"].split(",") if n.strip()]
    def add_timp(s):
        m = re.search(r'import \{([^}]*)\} from "@/features/kit/' + cat + '/engines";', s)
        have = [n.strip() for n in m.group(1).split(",") if n.strip()]
        allnames = have + [n for n in names if n not in have]
        return s[: m.start()] + "import { " + ", ".join(allnames) + ' } from "@/features/kit/' + cat + '/engines";' + s[m.end():]
    rw(f"tests/kit/{cat}.test.ts", add_timp, allow_same=True)
if "TEST" in parts:
    rw(f"tests/kit/{cat}.test.ts", lambda s: s.rstrip() + "\n\n" + parts["TEST"].rstrip() + "\n")
print("added:", ", ".join(k for k in parts))
