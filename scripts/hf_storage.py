#!/usr/bin/env python3
"""Keep the Hugging Face account under its private storage limit (owner, Dec 11 2026: "start clearing as soon as we reach 90GB").

  python3 scripts/hf_storage.py            # report: stored GB per private dataset repo, of it old versions (orphaned), account total
  python3 scripts/hf_storage.py check      # if the account total >= the threshold: delete the old versions now (what uploads call)
  python3 scripts/hf_storage.py clean      # delete the old versions now, whatever the total

"Old versions" = large (LFS) objects no file on any branch points to any more: earlier renders replaced by a re-upload, files
deleted from the repo, history squashed away. Hugging Face keeps billing them until they are deleted outright (a deleted or
replaced file does NOT free space by itself). Only these are removed; every file in use stays. A repo with branches other
than main, tags or open PR refs is skipped (an object may still be needed there).
Threshold: channel.json → infra.hf_clean_at_gb (default 90; the free plan's private limit is 100 GB).
masters.py and audiopack.py run `check` before every upload. The token is injected by the environment proxy."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from channel import C
os.environ.setdefault("HF_TOKEN", "hf_proxyinjected000000000000000000000")
from huggingface_hub import HfApi

AT_GB = float(C.get("infra", {}).get("hf_clean_at_gb", 90))
api = HfApi()


def repos():
    me = api.whoami()["name"]
    return [d.id for d in api.list_datasets(author=me) if d.private] + [m.id for m in api.list_models(author=me) if m.private]


def scan(rid):
    kind = "dataset" if any(d == rid for d in DATASETS) else "model"
    refs = api.list_repo_refs(rid, repo_type=kind, include_pull_requests=True)
    in_use = set()
    for b in refs.branches:
        in_use |= {f.lfs.sha256 for f in api.list_repo_tree(rid, repo_type=kind, recursive=True, revision=b.name) if getattr(f, "lfs", None)}
    lfs = list(api.list_lfs_files(rid, repo_type=kind))
    orphan = [x for x in lfs if x.file_oid not in in_use]
    safe = [b.name for b in refs.branches] == ["main"] and not refs.tags and not refs.pull_requests
    return kind, lfs, orphan, safe


def gb(objs): return sum(x.size for x in objs) / 1e9


def main(mode):
    global DATASETS
    me = api.whoami()["name"]; DATASETS = [d.id for d in api.list_datasets(author=me) if d.private]
    rows = [(rid,) + scan(rid) for rid in repos()]
    total = sum(gb(lfs) for _, _, lfs, _, _ in rows)
    print(f"Hugging Face private storage: {total:.1f} GB (clear old versions at {AT_GB:.0f} GB)")
    for rid, _, lfs, orphan, safe in rows:
        print(f"  {rid}: {gb(lfs):.1f} GB, of it old versions {gb(orphan):.1f} GB ({len(orphan)} objects){'' if safe else '  [skipped: has other refs]'}")
    if mode == "report" or (mode == "check" and total < AT_GB):
        return 0
    freed = 0.0
    for rid, kind, lfs, orphan, safe in rows:
        if not orphan or not safe: continue
        api.permanently_delete_lfs_files(rid, orphan, repo_type=kind, rewrite_history=False)
        freed += gb(orphan); print(f"  cleared {len(orphan)} old versions from {rid} ({gb(orphan):.1f} GB)")
    left = total - freed
    print(f"freed {freed:.1f} GB → {left:.1f} GB stored")
    if left >= AT_GB:
        print(f"STILL ABOVE {AT_GB:.0f} GB with no old versions left: the owner must choose what to remove (e.g. masters of posted reels) or upgrade the plan")
        return 2
    return 0


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "report"
    if mode not in ("report", "check", "clean"): sys.exit(__doc__)
    sys.exit(main(mode))
