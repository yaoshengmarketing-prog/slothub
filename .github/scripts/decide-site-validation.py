"""Skip main validation only when the same tree passed both heavy jobs before."""

import json
import os
import subprocess


def gh_api(path):
    result = subprocess.run(
        ["gh", "api", path], capture_output=True, text=True, check=True
    )
    return json.loads(result.stdout)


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
    # A bounded search can cause extra validation, but can never cause an unsafe skip.
    for page in range(1, 4):
        runs = gh_api(
            f"repos/{repo}/actions/workflows/validate-site.yml/runs"
            f"?status=completed&per_page=100&page={page}"
        )["workflow_runs"]
        for run in runs:
            run_id = run["id"]
            jobs = gh_api(
                f"repos/{repo}/actions/runs/{run_id}/jobs?per_page=100"
            )["jobs"]
            successful = {
                job["name"]
                for job in jobs
                if job["name"] in {"build", "production-readiness"}
                and job["conclusion"] == "success"
            }
            # The workflow conclusion alone is insufficient: a skipped main run
            # can have a successful gate without either heavy job running.
            if successful != {"build", "production-readiness"}:
                continue
            head_sha = run["head_sha"]
            candidate_tree = gh_api(f"repos/{repo}/git/commits/{head_sha}")[
                "tree"
            ]["sha"]
            if candidate_tree == tree:
                print(
                    f"Matching validated tree: run={run_id} "
                    f"head_sha={head_sha} event={run['event']}",
                    flush=True,
                )
                return True
        if len(runs) < 100:
            break

    # A replayed squash merge with a different tree must reach this path.
    print("No matching validated tree; full validation will run.", flush=True)
    return False


def main():
    should_validate = "true"
    try:
        if validated_tree():
            should_validate = "false"
    except (OSError, subprocess.CalledProcessError, ValueError, KeyError, TypeError) as error:
        print(f"Lookup failed ({error}); full validation will run.", flush=True)
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
        output.write(f"should_validate={should_validate}\n")
    print(f"should_validate={should_validate}", flush=True)


if __name__ == "__main__":
    main()
