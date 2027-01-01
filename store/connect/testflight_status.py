#!/usr/bin/env python3
"""Says what Apple knows about the newest TestFlight build and who can install it, and sends the owner's invitation again
if they haven't taken it. Addresses are printed with most letters hidden."""
import re

from testflight_testers import APIError, Client, find_app, private_key


def hide(text):
    return re.sub(r"([\w.+-]{1,3})[\w.+-]*@([\w-]+\.[\w.]+)", r"\1…@\2", str(text))


def tell(what, ask):
    """`ask()`, or None with the reason: one refused question doesn't hide the other answers."""
    try:
        return ask()
    except APIError as error:
        print(f"{what}: {hide(error)}")
        return None


def main():
    client = Client(private_key())
    get = lambda path, **query: client.call("GET", path, query=query or None)["data"]
    app = find_app(client)
    print(f"App: {app['attributes']['name']}")
    for build in get("/builds", **{"filter[app]": app["id"], "sort": "-uploadedDate", "limit": "5"}):
        a = build["attributes"]
        print(f"Build {a['version']}: {a['processingState']}, expired {a['expired']}, needs iOS {a.get('minOsVersion')}, "
              f"encryption answer {a.get('usesNonExemptEncryption')}, uploaded {a['uploadedDate']}")
        detail = tell("  its testing state", lambda: get(f"/builds/{build['id']}/buildBetaDetail"))
        if detail:
            print(f"  testing: {detail['attributes'].get('internalBuildState')} (inside), {detail['attributes'].get('externalBuildState')} (outside)")
    owners = {u["attributes"]["username"].lower() for u in get("/users", limit="200") if "ACCOUNT_HOLDER" in (u["attributes"].get("roles") or [])}
    for user in get("/users", limit="200"):
        a = user["attributes"]
        print(f"Account user {hide(a['username'])}: {', '.join(a.get('roles') or [])}")
    for group in get(f"/apps/{app['id']}/betaGroups", limit="50"):
        a = group["attributes"]
        builds = tell("  builds", lambda: get(f"/betaGroups/{group['id']}/builds", limit="20")) or []
        print(f"Group {a['name']}: internal {a.get('isInternalGroup')}, every build {a.get('hasAccessToAllBuilds')}, builds {[b['attributes']['version'] for b in builds]}")
        for tester in get(f"/betaGroups/{group['id']}/betaTesters", limit="50"):
            t = tester["attributes"]
            print(f"  {hide(t.get('email'))}: {t.get('state')}, came by {t.get('inviteType')}")
            if (t.get("email") or "").lower() in owners and t.get("state") not in ("ACCEPTED", "INSTALLED"):
                sent = tell("  invitation", lambda: client.call("POST", "/betaTesterInvitations", {"data": {
                    "type": "betaTesterInvitations", "relationships": {
                        "app": {"data": {"type": "apps", "id": app["id"]}},
                        "betaTester": {"data": {"type": "betaTesters", "id": tester["id"]}}}}}))
                print("  invitation sent again" if sent is not None else "  invitation not sent")


if __name__ == "__main__":
    main()
