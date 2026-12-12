"""Split a bundle of tool snippets ('#####FILE <name>' headers) into <dir>/<name>.txt files."""
import io, os, re, sys

bundle, out = sys.argv[1], os.path.dirname(os.path.abspath(sys.argv[1]))
text = io.open(bundle, encoding="utf-8").read()
parts = re.split(r"^#####FILE (\S+)\n", text, flags=re.M)
names = []
for i in range(1, len(parts), 2):
    io.open(os.path.join(out, parts[i] + ".txt"), "w", encoding="utf-8").write(parts[i + 1])
    names.append(parts[i])
print("wrote", " ".join(names))
