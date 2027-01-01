#!/usr/bin/env python3
"""Makes everything the shop sells in App Store Connect, priced and described, and the app itself free.

    ASC_KEY_ID=… ASC_ISSUER_ID=… ASC_KEY_P8=… python3 store/connect/products.py [--apply]

What's sold is read from store/connect/products.json, which `node store/connect/products.mjs` writes from game/shop.js, so
the two can't drift. Without --apply it only says what's missing. A second run changes nothing it already did.
"""
import json
import sys
from pathlib import Path

import store_screenshots_upload as pictures
from testflight_testers import APIError, Client, find_app, private_key

HERE = Path(__file__).parent


def quiet(client, path):
    """What's at `path`, or None when there's nothing there yet."""
    try:
        return client.call("GET", path).get("data")
    except APIError as error:
        if ": 404 " in str(error):
            return None
        raise


def price_point(client, path, usd):
    points = client.call("GET", path, query={"filter[territory]": "USA", "limit": "8000"})["data"]
    return next((p["id"] for p in points if abs(float(p["attributes"]["customerPrice"]) - usd) < 0.001), None)


def schedule(client, kind, relation, parent_type, parent_id, price_kind, point_relation, point_type, point):
    client.call("POST", f"/{kind}", {"data": {"type": kind, "relationships": {
        relation: {"data": {"type": parent_type, "id": parent_id}},
        "baseTerritory": {"data": {"type": "territories", "id": "USA"}},
        "manualPrices": {"data": [{"type": price_kind, "id": "${price}"}]}}},
        "included": [{"type": price_kind, "id": "${price}", "attributes": {"startDate": None},
                      "relationships": {point_relation: {"data": {"type": point_type, "id": point}}}}]})


def product(client, app_id, item, want, territories, apply):
    sku = want["sku"]
    if item is None:
        print(f"{sku}: {'making' if apply else 'missing'}")
        if not apply:
            return
        item = client.call("POST", "/v2/inAppPurchases", {"data": {"type": "inAppPurchases", "attributes": {
            "name": want["reference"], "productId": sku, "inAppPurchaseType": want["type"], "reviewNote": want["note"]},
            "relationships": {"app": {"data": {"type": "apps", "id": app_id}}}}})["data"]
    done, pid = [], item["id"]
    if not client.call("GET", f"/v2/inAppPurchases/{pid}/inAppPurchaseLocalizations")["data"]:
        done.append("words")
        if apply:
            client.call("POST", "/inAppPurchaseLocalizations", {"data": {"type": "inAppPurchaseLocalizations", "attributes": {
                "locale": "en-US", "name": want["name"], "description": want["description"]},
                "relationships": {"inAppPurchaseV2": {"data": {"type": "inAppPurchases", "id": pid}}}}})
    if quiet(client, f"/v2/inAppPurchases/{pid}/iapPriceSchedule") is None:
        done.append(f"${want['usd']}")
        if apply:
            point = price_point(client, f"/v2/inAppPurchases/{pid}/pricePoints", want["usd"])
            if not point:
                raise APIError(f"{sku}: Apple has no price of ${want['usd']}")
            schedule(client, "inAppPurchasePriceSchedules", "inAppPurchase", "inAppPurchases", pid, "inAppPurchasePrices",
                     "inAppPurchasePricePoint", "inAppPurchasePricePoints", point)
    if quiet(client, f"/v2/inAppPurchases/{pid}/inAppPurchaseAvailability") is None:
        done.append("every country")
        if apply:
            client.call("POST", "/inAppPurchaseAvailabilities", {"data": {"type": "inAppPurchaseAvailabilities",
                "attributes": {"availableInNewTerritories": True}, "relationships": {
                    "inAppPurchase": {"data": {"type": "inAppPurchases", "id": pid}}, "availableTerritories": {"data": territories}}}})
    print(f"{sku}: {', '.join(done) or 'nothing to add'}")
    if apply:
        pictures.PRODUCT_ID = sku
        pictures.replace_review_screenshot(client, app_id, HERE / want["picture"])


def main():
    apply = "--apply" in sys.argv
    client = Client(private_key())
    app_id = find_app(client)["id"]
    have = {p["attributes"]["productId"]: p for p in client.call("GET", f"/apps/{app_id}/inAppPurchasesV2", query={"limit": "200"})["data"]}
    if quiet(client, f"/apps/{app_id}/appPriceSchedule") is None:
        print("App price: free" + ("" if apply else " (not set yet)"))
        if apply:
            schedule(client, "appPriceSchedules", "app", "apps", app_id, "appPrices", "appPricePoint", "appPricePoints",
                     price_point(client, f"/apps/{app_id}/appPricePoints", 0))
    territories = [{"type": "territories", "id": t["id"]} for t in client.call("GET", "/territories", query={"limit": "200"})["data"]]
    failed = 0
    for want in json.loads((HERE / "products.json").read_text()):
        try:
            product(client, app_id, have.get(want["sku"]), want, territories, apply)
        except APIError as error:  # the rest still go
            failed += 1
            print(f"{want['sku']}: {error}", flush=True)
    if failed:
        raise APIError(f"{failed} not finished")


if __name__ == "__main__":
    try:
        main()
    except APIError as error:
        sys.exit(f"Products: {error}")
