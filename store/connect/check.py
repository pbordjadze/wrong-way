#!/usr/bin/env python3
"""What App Store Connect has for this app. Registers the bundle id when it's missing; changes nothing else."""
import os
import sys

from testflight_testers import BUNDLE_ID, APIError, Client, find_app, private_key, summarize


def main():
    missing = [n for n in ("ASC_KEY_ID", "ASC_ISSUER_ID", "ASC_KEY_P8", "APPLE_TEAM_ID") if not os.environ.get(n)]
    print("Secrets: " + (f"missing {', '.join(missing)}" if missing else "all four are here"))
    if missing:
        sys.exit(1)
    client = Client(private_key())
    found = [b for b in client.call("GET", "/bundleIds", query={"filter[identifier]": BUNDLE_ID, "limit": 50})["data"]
             if b["attributes"]["identifier"] == BUNDLE_ID]
    if found:
        print(f"Bundle id {BUNDLE_ID}: registered.")
    else:
        client.call("POST", "/bundleIds", {"data": {"type": "bundleIds", "attributes": {
            "identifier": BUNDLE_ID, "name": "Wrong Way", "platform": "IOS"}}})
        print(f"Bundle id {BUNDLE_ID}: registered now.")
    try:
        app = find_app(client)
    except APIError as error:
        print(f"App record: none yet ({error}). It's made by hand: App Store Connect > Apps > + > New App.")
        return
    print(f"App record: {app['attributes']['name']}, SKU {app['attributes'].get('sku')}.")
    for path, what in ((f"/apps/{app['id']}/appStoreVersions", "Version"), (f"/apps/{app['id']}/inAppPurchasesV2", "Product")):
        for x in client.call("GET", path, query={"limit": "50"})["data"]:
            a = x["attributes"]
            print(f"{what}: {a.get('versionString') or a.get('productId')} {a.get('appVersionState') or a.get('state')}")
    summarize(["The app's record is there."])


if __name__ == "__main__":
    try:
        main()
    except APIError as error:
        sys.exit(f"App Store Connect refused: {error}")
