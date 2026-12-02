"""Skip main validation only when the same tree passed both heavy jobs before."""

import json
import os
import subprocess

API_CALL_COUNT = 0


def gh_api(path):
    global API_CALL_COUNT
    API_CALL_COUNT += 1
    result = subprocess.run(
        ["gh", "api", "-H", "Accept: application/vnd.github+json", path],
        capture_output=True,
        text=True,
        check=True,
    )
    return json.loads(result.stdout)


def pages(path, key=None):
    for page in range(1, 12):
        data = gh_api(f"{path}{'&' if '?' in path else '?'}per_page=100&page={page}")
        items = data[key] if key else data
        if not isinstance(items, list):
            raise TypeError(f"Expected a list from {path}")
        yield from items
        if len(items) < 100:
            return
    # GitHub limits filtered workflow-run searches to 1,000 results. An
    # incomplete result set cannot establish that no validated run exists.
    raise ValueError(f"Pagination limit reached for {path}")


def validated_tree():
    event = os.environ["GITHUB_EVENT_NAME"]
    ref = os.environ["GITHUB_REF"]
    sha = os.environ["GITHUB_SHA"]
    print(f"Current SHA: {sha}; event: {event}; ref: {ref}", flush=True)
    if event != "push" or ref != "refs/heads/main":
        print("Full validation required for this event.", flush=True)
        return False

    tree = subprocess.run(
        ["git", "rev-parse", "HEAD^{tree}"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.strip()
    print(f"Current tree: {tree}", flush=True)

    repo = os.environ["GITHUB_REPOSITORY"]
    prs = list(pages(f"repos/{repo}/commits/{sha}/pulls"))
    if not prs:
        print("No associated PR; no matching validated tree; full validation will run.", flush=True)
        return False
    print(
        "Associated PRs: "
        + ", ".join(f"#{pr['number']} head={pr['head']['sha']}" for pr in prs),
        flush=True,
    )

    merged_prs = [pr for pr in prs if pr["merged_at"] is not None]
    if not merged_prs:
        print("No associated merged PR; no matching validated tree; full validation will run.", flush=True)
        return False

    checked_heads = set()
    for pr in merged_prs:
        head_sha = pr["head"]["sha"]
        if head_sha in checked_heads:
            continue
        checked_heads.add(head_sha)
        for run in pages(
            f"repos/{repo}/actions/workflows/validate-site.yml/runs"
            f"?head_sha={head_sha}&status=completed",
            "workflow_runs",
        ):
            if run["head_sha"] != head_sha:
                raise ValueError(f"Unexpected head SHA in run {run['id']}")
            jobs = list(pages(f"repos/{repo}/actions/runs/{run['id']}/jobs", "jobs"))
            required_jobs = {"build", "production-readiness"}
            heavy_jobs = [job for job in jobs if job["name"] in required_jobs]
            # A successful workflow gate can coexist with skipped heavy jobs.
            if (
                {job["name"] for job in heavy_jobs} != required_jobs
                or any(job["conclusion"] != "success" for job in heavy_jobs)
            ):
                continue
            candidate_tree = gh_api(f"repos/{repo}/git/commits/{head_sha}")["tree"]["sha"]
            if candidate_tree == tree:
                print(
                    f"Matching validated tree: PR #{pr['number']} run={run['id']} "
                    f"head_sha={head_sha}",
                    flush=True,
                )
                return True
            # Every run of this head SHA has the same tree.
            break

    print("No matching validated tree; full validation will run.", flush=True)
    return False


def main():
    should_validate = "true"
    try:
        if validated_tree():
            should_validate = "false"
    except Exception as error:
        # Every unexpected lookup or parse failure must retain full validation.
        print(f"Lookup failed ({error}); full validation will run.", flush=True)
    finally:
        print(f"Total GitHub API calls: {API_CALL_COUNT}", flush=True)
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
        output.write(f"should_validate={should_validate}\n")
    print(f"should_validate={should_validate}", flush=True)


if __name__ == "__main__":
    main()
