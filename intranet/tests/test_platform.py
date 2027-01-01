"""Isolated platform rehearsal. No real merchant configuration, platform I/O, or model."""

import copy
import csv
import hashlib
import io
import json
import os
import uuid
from datetime import timedelta
from pathlib import Path
from unittest.mock import patch
from urllib.parse import parse_qs

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from ops import (
    ai,
    bridge,
    bridge_export,
    jst_checks,
    jst_sample,
    offline_checks,
    offline_samples,
)
from ops import jst_gateway as jst
from ops.accounts import User
from ops.common import Problem
from ops.models import (
    Job,
    Movement,
    PlatformCase,
    PlatformRun,
    Refund,
    RequestLog,
    Sale,
    Sku,
    Style,
    Work,
    WorkLog,
)
from ops.platform_catalog import JST, PLANS, role
from ops.platform_data import DATE_FORMAT, clock


@override_settings(RUNTIME=Path("in-memory/trial"))
class PlatformChecks(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.owner = User.objects.create_user(username="review", is_staff=True)
        cls.member = User.objects.create_user(username="member")
        cls.style = Style.objects.create(
            code="YW-01",
            name="云纹外套",
            floor=39900,
            materials=[{"name": "主面料", "unit": "米", "usage": "2", "price": 5000, "waste": 800}],
        )
        for i, size in enumerate(("S", "M", "L", "XL")):
            Sku.objects.create(
                style=cls.style,
                code="YW-01-" + size,
                color="云白",
                size=size,
                stock=10 + i,
                reserved=1 if not i else 0,
            )

    def setUp(self):
        p = patch.dict(os.environ, {"MNGATA_TRIAL": "1"})
        p.start()
        self.addCleanup(p.stop)
        self.client.force_login(self.owner)
        self.base = {"style": self.style.pk, "revision": 1}
        self.now = clock()
        self.doc = jst_sample.sample(self.style, self.now)
        self.inputs = {
            k: v[0]["response"]["data"][jst.METHODS[k][2]] for k, v in self.doc["responses"].items()
        }

    def post(self, action="platform_check", expected=200, upload=None, nonce=None, **kwargs):
        data = {**self.base, **kwargs}
        opts = {"HTTP_X_REQUEST_ID": str(nonce or uuid.uuid4())}
        url = "/api/act/" + action
        if upload is None:
            r = self.client.post(url, data, content_type="application/json", **opts)
        else:
            r = self.client.post(url, {"payload": json.dumps(data), "file": upload}, **opts)
        self.assertEqual(r.status_code, expected, r.content[:160])
        return r.json()

    def inspect(self, code="jst"):
        return jst_checks.run(self.style, self.doc, code, self.now)[0]

    def case(self, code, item):
        return next(r for r in self.inspect(code) if item in r["ref"])

    def normal(self, code="jst", origin="initial"):
        return self.post(code=code, origin=origin)["run"]

    def inject(self, doc):
        return self.post(
            code="jst",
            origin="file",
            synthetic=True,
            upload=SimpleUploadedFile("data.json", json.dumps(doc).encode()),
        )["run"]

    def test_manifest_exactly_matches_catalog(self):
        doc = self.client.get("/api/platform").json()
        self.assertSetEqual(
            {t["key"] for t in doc["entries"]}, {k for k, i in ai.catalogue().items() if i["mode"] == "X"}
        )
        self.assertEqual({role(k) for k in PLANS}, {t["key"] for t in doc["entries"]})
        self.assertEqual(set(PLANS), set(JST) | set(offline_samples.FIELDS))
        self.assertEqual((len(JST), len(offline_samples.FIELDS), len(jst.METHODS)), (7, 20, 8))
        self.assertEqual(set(jst.METHODS), {method for keys in JST.values() for method in keys})
        data = list(csv.reader(io.StringIO(bridge_export.catalog_csv().decode("utf-8-sig"))))
        self.assertEqual(len(data), 28)
        self.assertEqual({len(row) for row in data}, {10})
        self.assertEqual({x[0] for x in data[1:]}, set(PLANS))

    def test_all_cases_local_and_ledger_neutral(self):
        def state():
            return (
                [*Sku.objects.values()],
                *[m.objects.count() for m in (Sale, Refund, Movement, Job, Work)],
            )

        before = state()
        with (
            patch("socket.socket.connect", side_effect=AssertionError("network not allowed")),
            patch.object(ai, "infer", side_effect=AssertionError("no inference")),
        ):
            a = self.normal("all")
            data = self.client.get(f"/api/platform/{a}").json()
        self.assertEqual(before, state())
        self.assertEqual(set(PLANS), {r["code"] for r in data["rows"]})
        self.assertEqual(data["counts"], {"hold": 36, "unknown": 5, "watch": 15, "ok": 44})
        self.assertEqual(len(data["sources"]), 8)
        self.assertFalse(any(k in json.dumps(data) for k in ("access_token", "app_secret", "app_key")))
        result = self.client.get(f"/api/platform/export/results?run={a}")
        self.assertEqual(101, len(list(csv.reader(io.StringIO(result.content.decode("utf-8-sig"))))))

    def test_every_template_roundtrip(self):
        original = bridge.detail(self.normal("all"))
        for code in PLANS:
            with self.subTest(code=code):
                response = self.client.get(
                    "/api/platform/export/sample", {"style": self.style.id, "code": code}
                )
                self.assertEqual(200, response.status_code)
                f = SimpleUploadedFile("input." + ("json" if code in JST else "csv"), response.content)
                run = self.post(origin="file", code=code, upload=f, synthetic=True)["run"]
                def pick(rows, selected=code):
                    return [(x["ref"], x["state"], x["title"], x["next"]) for x in rows if x["code"] == selected]
                self.assertEqual(pick(original["rows"]), pick(bridge.detail(run)["rows"]))

    def test_production_isolated_and_auth_checks(self):
        run = self.normal()
        self.client.force_login(self.member)
        self.post("platform_assign", run=run, i=0, expected=403)
        self.post(
            origin="file",
            code="jst",
            synthetic=True,
            upload=SimpleUploadedFile("s.json", b"{}"),
            expected=403,
        )
        self.client.force_login(self.owner)
        self.post(origin="file", code="jst", upload=SimpleUploadedFile("s.json", b"{}"), expected=400)
        with patch.dict(os.environ, {"MNGATA_TRIAL": "0"}):
            self.post(code="jst", origin="initial", expected=403)
            self.post("platform_assign", run=run, i=0, expected=403)
            self.assertEqual(self.client.get("/api/platform/" + str(run)).status_code, 403)
            self.assertEqual(self.client.get("/api/platform/export/results", {"run": run}).status_code, 403)
            self.assertFalse(self.client.get("/api/platform").json()["trial"])
            self.assertEqual(self.client.get("/api/platform/export/catalog").status_code, 200)
        with override_settings(RUNTIME=Path("in-memory/operations")):
            self.post(code="jst", origin="initial", expected=403)
        self.client.logout()
        self.assertEqual(self.client.get("/api/platform").status_code, 401)
        self.assertEqual(self.client.get(f"/api/platform/{run}").status_code, 401)
        self.post(code="all", origin="initial", expected=401)

    def test_offline_protocol_exact_fields(self):
        scope = self.doc["scope"]
        scope["sku_ids"] = ["货号-A", "货号-B"]
        path, data = jst.form(
            "sku",
            scope,
            1,
            app_key="test app",
            app_secret="fake",
            access_token="virtual+value",
            timestamp=1700000000,
        )
        form = {k: v[0] for k, v in parse_qs(data.decode("ascii")).items()}
        self.assertEqual(path, "/open/sku/query")
        biz = '{"page_index":1,"page_size":20,"sku_ids":"货号-A,货号-B"}'
        self.assertEqual(form["biz"], biz)
        material = (
            "fakeaccess_tokenvirtual+valueapp_keytest appbiz"
            + biz
            + "charsetutf-8timestamp1700000000version2"
        )
        self.assertEqual(form["sign"], hashlib.md5(material.encode(), usedforsecurity=False).hexdigest())
        self.assertEqual(form["access_token"], "virtual+value")
        self.assertEqual(
            jst.business("bom", scope, 2),
            {"sku_ids": scope["sku_ids"], "page": {"current_page": 2, "page_size": 20}},
        )
        self.assertEqual(jst.business("inbound", scope)["po_ids"], [81001])
        self.assertEqual(jst.business("purchase", scope)["po_ids"], ["81001"])
        self.assertEqual(jst.business("map", scope)["sku_ids"], ",".join(scope["online_skus"]))
        self.assertTrue(jst.business("inventory", scope)["has_lock_qty"])
        for method in ["upload", "cancel", "https://example.invalid"]:
            with self.assertRaises(Problem):
                jst.business(method, scope)
        for method, field in [
            ("sku", "sku_ids"),
            ("map", "online_skus"),
            ("order", "so_ids"),
            ("refund", "so_ids"),
            ("purchase", "po_ids"),
        ]:
            with self.assertRaises(Problem):
                jst.business(method, {**scope, field: []})

    def test_complete_pagination_only(self):
        scope = self.doc["scope"]
        first = self.doc["responses"]["inventory"][0]
        first["response"]["data"]["has_next"] = True
        self.assertTrue(all(x["state"] == "unknown" for x in self.inspect("11.05")))
        second = copy.deepcopy(first)
        second["biz"]["page_index"] = 2
        second["response"]["data"]["has_next"] = False
        with self.assertRaises(Problem):
            jst.replay("inventory", scope, [first, second])
        second["response"]["data"]["inventorys"] = self.inputs["inventory"][2:]
        del self.inputs["inventory"][2:]
        self.assertEqual(len(jst.replay("inventory", scope, [first, second])), 4)
        second["response"]["data"]["page_index"] = 1
        with self.assertRaises(Problem):
            jst.replay("inventory", scope, [first, second])
        with self.assertRaises(Problem):
            jst.replay("inventory", scope, [second])
        self.assertTrue(any(r["state"] == "ok" for r in self.inspect("11.06")))

    def test_error_shop_mismatch_and_private_fields_omitted(self):
        order = self.inputs["order"][0]
        order["receiver_name"] = "private-should-never-appear"
        order["receiver_mobile"] = "private-should-never-appear"
        packet = self.doc["responses"]["inventory"][0]["response"]
        packet.update(code=401, msg="private-should-never-appear")
        report = PlatformRun.objects.get(pk=self.inject(self.doc))
        self.assertNotIn(
            "private-should-never-appear",
            json.dumps(
                [report.rows, report.sources, list(RequestLog.objects.values_list("reply", flat=True))]
            ),
        )
        self.assertEqual(next(f["n"] for f in report.sources if f["key"] == "inventory"), None)
        order["shop_id"] += 1
        self.assertEqual(self.inspect("10.03")[0]["state"], "unknown")
        self.doc["responses"]["refund"][0]["response"]["code"] = False
        self.assertTrue(all(r["state"] == "unknown" for r in self.inspect("09.16")))

    def test_reconciliation_not_planned_or_double_locked(self):
        self.assertIn("18米", self.case("11.05", "81001")["title"])
        self.assertIn("+3", self.case("11.05", "YW-01-S")["title"])
        self.inputs["inventory"][0]["qty"] = 10
        self.assertEqual(self.case("11.05", "YW-01-S")["state"], "watch")
        r = self.inputs["inbound"][0]
        r["items"][0]["qty"] = 60
        self.assertEqual(self.case("11.05", "81001")["state"], "ok")
        r["status"] = "WaitConfirm"
        self.assertEqual(self.case("11.05", "81001")["state"], "unknown")
        r["status"] = "Confirmed"
        r["items"][0]["unit"] = "千克"
        self.assertEqual(self.case("11.05", "81001")["state"], "unknown")
        r["items"][0]["unit"] = "米"
        self.inputs["inbound"].append(copy.deepcopy(r))
        self.assertEqual(self.case("11.05", "81001")["state"], "unknown")

    def test_bom_and_missing_mapping_not_zero_or_delisted(self):
        self.assertEqual(self.case("05.05", "SIM-SKU-1")["state"], "hold")
        self.assertEqual(self.case("05.05", "SIM-SKU-3")["state"], "unknown")
        self.inputs["map"][0]["enabled"] = "false"
        self.assertEqual(self.case("05.05", "SIM-SKU-1")["state"], "unknown")
        self.assertIn("单耗不符", self.case("11.06", "SIM-M01")["title"])
        self.inputs["bom"][0]["boms"] = []
        self.assertTrue(any(r["state"] == "unknown" and r["ref"] == "YW-01-S" for r in self.inspect("11.06")))
        self.inputs["inventory"].clear()
        self.assertEqual(self.case("11.05", "YW-01-M")["state"], "unknown")

    def test_refund_uses_platform_success_and_actual_not_application(self):
        self.assertEqual(self.case("09.16", "-02")["state"], "hold")
        r = self.case("09.16", "-03")
        self.assertEqual(r["state"], "watch")
        self.assertIn("419.00", r["next"])
        self.assertNotIn("429", r["next"])
        refund = self.inputs["refund"][2]
        refund["seller_real_refund"] = "429"
        refund.pop("receive_refund")
        self.assertEqual(self.case("09.16", "-03")["state"], "unknown")
        refund["receive_refund"] = "119"
        self.assertEqual(self.case("09.16", "-03")["state"], "unknown")
        refund["receive_refund"] = "419"
        refund["shop_status"] = "SYNC_SUCCESS"
        self.assertEqual(self.case("09.16", "-03")["state"], "unknown")

    def test_not_an_intercept_just_because_an_order_was_cancelled(self):
        self.assertIn("承运商", self.case("10.03", "-02")["title"])
        self.assertIn("已出库", self.case("10.05", "-02")["title"])
        self.inputs["order"][0]["status"] = "Cancelled"
        self.assertEqual(self.case("10.05", "-01")["state"], "unknown")
        ack = {
            "so_id": "SIM-ORDER-01",
            "package": "SIM-PK-1",
            "warehouse": "WH-01",
            "receipt": "W1",
            "state": "已停发",
        }
        self.doc["supplement"]["stops"].append(ack)
        self.assertEqual(self.case("10.05", "-01")["state"], "ok")
        ack["package"] = "SIM-PK-5"
        self.assertEqual(self.case("10.05", "-01")["state"], "unknown")

    def test_partial_refund_never_treat_as_full_stop(self):
        first = self.case("10.05", "-06")
        self.assertIn("禁止整单取消", first["title"])
        self.assertIn("SIM-ORDER-06-A", first["next"])
        self.assertNotIn("SIM-ORDER-06-B", first["next"])
        self.doc = jst_sample.sample(self.style, self.now, True)
        self.assertEqual(self.case("10.05", "-06")["state"], "ok")
        ack = self.doc["supplement"]["stops"][-1]
        ack["stopped_lines"] = [dict(ack["stopped_lines"][0], outer_oi_id="SIM-ORDER-06-B")]
        self.assertEqual(self.case("10.05", "-06")["state"], "unknown")
        ack["state"] = "已停发"
        self.doc["responses"]["order"][0]["response"]["data"]["orders"][-1]["status"] = "Cancelled"
        self.assertEqual(self.case("10.03", "-06")["state"], "unknown")

    def test_inflight_unknown_and_duplicate_receipts(self):
        self.inputs["refund"][0]["intercept_status"] = "处理中"
        self.assertEqual(self.case("10.03", "-01")["state"], "unknown")
        self.inputs["refund"][1]["as_id"] = self.inputs["refund"][2]["as_id"]
        self.assertEqual(self.case("09.16", "-03")["state"], "unknown")
        self.inputs["refund"][-1]["items"] = [{**self.inputs["refund"][-1]["items"][0], "qty": 0}]
        self.assertEqual(self.case("10.05", "-06")["state"], "unknown")
        self.inputs["order"][3]["l_id"] = self.inputs["order"][4]["l_id"]
        self.assertEqual(self.case("10.06", "-04")["state"], "unknown")

    def test_delivery_stale_unknown_and_open_ticket(self):
        self.assertEqual(self.case("10.06", "-04")["state"], "hold")
        self.assertIn("原工单", self.case("10.06", "-05")["next"])
        self.assertEqual(self.case("10.06", "-03")["state"], "ok")
        self.doc["supplement"]["tracking"].clear()
        self.assertEqual(self.case("10.06", "-04")["state"], "unknown")
        self.doc["at"] = (self.now - timedelta(hours=25)).strftime(DATE_FORMAT)
        self.assertTrue(all(x["state"] == "unknown" for x in self.inspect()))

    def test_idempotent_handoffs_and_links_to_new_evidence(self):
        nonce = uuid.uuid4()
        first = self.post(code="jst", origin="initial", nonce=nonce)
        self.assertEqual(first, self.post(code="jst", origin="initial", nonce=nonce))
        self.post(code="jst", origin="recheck", nonce=nonce, expected=409)
        run = first["run"]
        result = bridge.detail(run)
        match = lambda code: next(
            x["i"] for x in result["rows"] if x["code"] == code and x["ref"] == "SIM-ORDER-01"
        )
        job = self.post("platform_assign", run=run, i=match("10.03"))["ticket"]
        self.assertEqual(job, self.post("platform_assign", run=run, i=match("10.05"))["ticket"])
        self.assertEqual(Work.objects.count(), 1)
        task = Work.objects.get(pk=job)
        self.assertEqual(task.department, "warehouse")
        self.assertTrue(task.external)
        new = self.normal(origin="recheck")
        self.assertEqual(WorkLog.objects.filter(task=task, action="核对更新").count(), 1)
        self.normal(origin="recheck")
        self.assertEqual(WorkLog.objects.filter(task=task, action="核对更新").count(), 1)
        self.assertTrue(all(not row["current"] for row in bridge.detail(run)["rows"]))
        self.post("platform_assign", run=run, i=match("10.03"), expected=409)
        task.refresh_from_db()
        self.assertEqual(task.state, "open")
        self.assertTrue(
            any(
                r["ticket"] == job and r["was"] == "hold" and r["state"] == "ok"
                for r in bridge.detail(new)["rows"]
            )
        )
        self.post("transition", id=task.pk, op="claim", version=task.version)
        task.refresh_from_db()
        self.post("transition", id=task.pk, op="submit", version=task.version, note="已核实", expected=400)
        self.post(
            "transition", id=task.pk, op="submit", version=task.version, note="已核实", proof="合成凭据-W1"
        )
        task.refresh_from_db()
        self.post("transition", id=task.pk, op="accept", version=task.version, note="确认凭据")
        self.assertEqual(Work.objects.get(pk=job).state, "done")
        # A later recurrence can open a new case but cannot replace the original report trail.
        later = self.normal()
        origin_index = match("10.03")
        new_ticket = self.post("platform_assign", run=later, i=origin_index)["ticket"]
        self.assertNotEqual(new_ticket, job)
        for historical in (run, new):
            links = [
                r
                for r in bridge.detail(historical)["rows"]
                if r["code"] in ("10.03", "10.05") and r["ref"] == "SIM-ORDER-01"
            ]
            self.assertEqual(len(links), 2)
            self.assertTrue(all(r["ticket"] == job for r in links))
        self.assertEqual(bridge.detail(later)["rows"][origin_index]["ticket"], new_ticket)

    def test_newer_results_win_and_style_version_must_match(self):
        run = self.normal()
        self.doc["at"] = (self.now - timedelta(hours=2)).strftime(DATE_FORMAT)
        old = self.inject(self.doc)
        self.assertTrue(all(x["latest"] == run and not x["current"] for x in bridge.detail(old)["rows"]))
        self.post("platform_assign", run=old, i=0, expected=409)
        Style.objects.filter(pk=self.style.id).update(revision=2)
        self.post("platform_assign", run=run, i=0, expected=409)
        self.post(code="jst", origin="initial", expected=409)
        self.assertTrue(all(not x["current"] for x in bridge.detail(run)["rows"]))

    def test_malformed_and_oversize_inputs_have_no_side_effect(self):
        for content in [
            b"[]",
            b'{"test":NaN}',
            b'{"test":false,"test":true}',
            b'{"missing":1}',
            b"\x00",
            b"x" * (2 * 1024 * 1024 + 1),
        ]:
            self.post(
                code="jst",
                origin="file",
                synthetic=True,
                upload=SimpleUploadedFile("sim.json", content),
                expected=400,
            )
        self.post(
            code="12.03",
            origin="file",
            synthetic=True,
            upload=SimpleUploadedFile("sim.csv", b"col,col\n1,1"),
            expected=400,
        )
        self.assertFalse(PlatformRun.objects.exists())
        self.assertFalse(PlatformCase.objects.exists())

    def other(self, code, patches, idx=0):
        data = offline_samples.synthetic(self.style, code, self.now)
        for i, values in patches.items():
            data[i].update(values)
        return offline_checks.run(code, data, self.style, self.now)[idx]

    def test_promotion_and_commission_constraints(self):
        self.assertEqual(self.other("01.02", {0: {"最低到手": "0", "券额": "51"}})["state"], "hold")
        self.assertEqual(self.other("01.02", {0: {"可叠加": "否", "券额": "51"}})["state"], "ok")
        self.assertEqual(self.other("01.05", {0: {"佣金率百分比": "105"}})["state"], "unknown")
        self.assertEqual(self.other("01.09", {0: {"素材版本": "V1"}})["state"], "hold")
        self.assertEqual(self.other("02.04", {0: {"计划件数": "0"}})["state"], "unknown")
        self.assertEqual(self.other("02.06", {0: {"新卖点": "单件成本 200 元"}})["state"], "hold")

    def test_opt_in_expiry_frequency_and_fanout(self):
        for code in ("08.02", "08.06", "09.05"):
            for patch_row in (
                {"已退订": "是"},
                {"授权凭证": ""},
                {"授权用途": "其他"},
                {"最近触达": ""},
                {"最近触达": (self.now - timedelta(hours=71)).strftime(DATE_FORMAT)},
                {"授权到期": self.now.strftime(DATE_FORMAT)},
            ):
                self.assertEqual(self.other(code, {0: patch_row})["state"], "hold")
            self.assertEqual(self.other(code, {1: {"对象代号": "SIM-C1"}})["state"], "unknown")
            self.assertEqual(
                self.other(code, {0: {"最近触达": (self.now - timedelta(hours=72)).strftime(DATE_FORMAT)}})[
                    "state"
                ],
                "ok",
            )
        self.assertEqual(self.other("08.06", {0: {"签收凭证": ""}})["state"], "hold")
        self.assertEqual(self.other("09.05", {0: {"优惠凭证": ""}})["state"], "hold")

    def test_budget_and_bill_matching(self):
        alarm = self.other("12.02", {})
        self.assertIn("¥800.00", alarm["next"])
        self.assertEqual(self.other("12.02", {0: {"近七天消耗": "0"}})["state"], "unknown")
        self.assertEqual(self.other("12.03", {0: {"申请主体": "主体乙"}})["state"], "hold")
        self.assertEqual(self.other("12.03", {0: {"本次申请": "2301"}})["state"], "hold")
        self.assertEqual(self.other("12.04", {}, 1)["state"], "hold")
        self.assertIn("-5.00", self.other("12.04", {}, 1)["evidence"])
        self.assertEqual(self.other("12.04", {0: {"流水号": "SIM-B2"}})["state"], "unknown")

    def test_original_request_and_receipt_have_to_match(self):
        for changed in ({"回执对象": "another"}, {"回执请求号": "wrong"}, {"终态": "处理中"}, {"回执号": ""}):
            self.assertEqual(self.other("14.15", {0: changed})["state"], "unknown")
        self.assertEqual(self.other("14.15", {1: {"回执号": "SIM-ACK1"}})["state"], "unknown")
        self.assertEqual(self.other("14.15", {0: {"终态": "失败"}})["state"], "hold")

    def test_calendar_only_future_nonoverlap_and_escaped_text(self):
        run = self.normal("13.02")
        a = bridge.detail(run)
        self.assertEqual(a["counts"]["hold"], 2)
        ev = next(i["event"] for i in a["rows"] if "event" in i)
        ev["label"] = "测试,;\\\nATTENDEE:invalid\n" + "合成" * 60
        out = bridge_export.ical(a)
        self.assertEqual(out.count(b"BEGIN:VEVENT"), 1)
        self.assertNotIn(b"\r\nATTENDEE", out)
        self.assertNotIn(b"METHOD:REQUEST", out)
        for line in out.split(b"\r\n"):
            line.decode()
            self.assertLessEqual(len(line), 75)
        self.normal("13.02")
        self.assertEqual(self.client.get("/api/platform/export/schedule", {"run": run}).status_code, 400)

    def test_forecast_missing_day_and_stale_issue(self):
        self.assertEqual(self.other("03.08", {}, 8)["state"], "unknown")
        with self.assertRaises(Problem):
            self.other(
                "03.08",
                {i: {"发布时间": (self.now - timedelta(hours=25)).strftime(DATE_FORMAT)} for i in range(14)},
            )

    def prefilled(self, key):
        import zipfile

        download = self.client.get("/api/platform/export/prefill", {"run": key})
        self.assertEqual(download.status_code, 200)
        with zipfile.ZipFile(io.BytesIO(download.content)) as z:
            self.assertIsNone(z.testzip())
            return list(csv.DictReader(io.StringIO(z.read("14.15-回查模板.csv").decode("utf-8-sig"))))

    def input_receipts(self, rows):
        from ops.tabular import csv_bytes

        fields = offline_samples.FIELDS["14.15"]
        blob = csv_bytes([fields, *[[r[f] for f in fields] for r in rows]])
        r = self.post(code="14.15", origin="file", synthetic=True, upload=SimpleUploadedFile("v.csv", blob))
        return bridge.detail(r["run"])

    def test_prefill_and_roundtrip_no_resubmit(self):
        run = self.normal("all")
        recorded = self.prefilled(run)
        self.assertEqual(len(recorded), 3)
        self.assertEqual(self.prefilled(run), recorded)
        self.assertEqual({x["来源"] for x in recorded}, {"预填-01.01", "预填-01.05", "预填-01.10"})
        pre = recorded[0]
        self.assertEqual(pre["来源"], "预填-01.01")
        self.assertEqual(self.input_receipts([pre])["counts"]["unknown"], 1)
        self.assertEqual(len(self.prefilled(run)), 2)
        pre.update(回执请求号=pre["请求号"], 回执对象=pre["业务对象"], 回执号="SIM-OK1", 终态="成功")
        evidence = self.input_receipts([pre])
        self.assertEqual(evidence["counts"]["ok"], 1)
        self.assertEqual(self.input_receipts([pre])["counts"]["ok"], 1)
        refreshed = self.normal("01.01")
        item = next(r for r in bridge.detail(refreshed)["rows"] if r.get("tracking"))
        self.assertEqual(item["tracking"], pre["请求号"])
        self.assertEqual(item["track_state"], "回执相符")
        self.assertFalse(item["can_prepare"])
        self.assertEqual(self.client.get("/api/platform/export/prefill", {"run": refreshed}).status_code, 400)
        other = {**pre, "回执号": "DIFFERENT"}
        conflicting = self.input_receipts([other])
        self.assertEqual(conflicting["counts"]["unknown"], 1)
        self.assertEqual(self.input_receipts([pre])["counts"]["unknown"], 1)

    def test_no_borrowed_receipts_or_mismatched_business_key(self):
        rows = self.prefilled(self.normal("all"))
        for r in rows:
            r.update(回执请求号=r["请求号"], 回执对象=r["业务对象"], 回执号="SIM-ONE", 终态="成功")
        self.assertEqual(self.input_receipts([rows[0]])["counts"]["ok"], 1)
        self.assertEqual(self.input_receipts([rows[1]])["counts"]["unknown"], 1)
        rows[2].update(业务对象="changed", 回执对象="changed", 回执号="SIM-TWO")
        self.assertEqual(self.input_receipts([rows[2]])["counts"]["unknown"], 1)

    def test_same_sheet_shared_receipt_freezes_every_affected_request(self):
        run = self.normal("all")
        rows = self.prefilled(run)[:2]
        for r in rows:
            r.update(回执请求号=r["请求号"], 回执对象=r["业务对象"], 回执号="SIM-SHARED", 终态="成功")
        self.assertEqual(self.input_receipts(rows)["counts"]["unknown"], 2)
        self.assertEqual(len(self.prefilled(run)), 1)
        self.assertEqual(self.input_receipts(rows[:1])["counts"]["unknown"], 1)

    def test_attended_form_preserves_nonce_checks_original_and_yields_receipt(self):
        run = self.normal("all")
        rows = [r for r in bridge.detail(run)["rows"] if r.get("can_prepare")]
        self.assertEqual(len(rows), 3)
        for row, state, outcome in zip(
            rows, ["ok", "hold", "unknown"], ["成功", "失败", "待查"], strict=True
        ):
            args = {
                "run": run,
                "i": row["i"],
                "values": row["prefill"],
                "request": row["tracking"],
                "outcome": outcome,
            }
            call = "platform_rehearse"
            self.post(call, expected=409, **{**args, "request": "unrelated"})
            self.post(call, expected=400, **{**args, "values": {}})
            self.post(call, expected=400, **{**args, "outcome": "ignored"})
            nonce = uuid.uuid4()
            result = self.post(call, nonce=nonce, **args)
            self.assertEqual(self.post(call, nonce=nonce, **args), result)
            self.assertEqual(bridge.detail(result["run"])["counts"][state], 1)
            self.assertEqual(bridge.detail(result["run"])["origin"], "form")
            self.post(call, expected=409, **args)
        self.assertFalse(any(x["can_prepare"] for x in bridge.detail(run)["rows"]))
        self.post(origin="form", code="14.15", expected=400)

    def test_form_rejects_superseded_rows_changed_prices_and_unauthorized_roles(self):
        run = self.normal("01.01")
        row = bridge.detail(run)["rows"][0]
        args = {"run": run, "i": 0, "values": row["prefill"], "request": row["tracking"], "outcome": "成功"}
        call = "platform_rehearse"
        self.client.force_login(self.member)
        self.post(call, expected=403, **args)
        self.client.force_login(self.owner)
        with patch.dict(os.environ, {"MNGATA_TRIAL": "0"}):
            self.post(call, expected=403, **args)
        data = offline_samples.synthetic(self.style, "01.01", self.now)
        data[0]["报名价"] = "420"
        blob = bridge_export.sample_csv("01.01", data[:1])
        newer = self.post(
            code="01.01", origin="file", synthetic=True, upload=SimpleUploadedFile("new.csv", blob)
        )
        latest = bridge.detail(newer["run"])["rows"][0]
        self.assertEqual(latest["state"], "unknown")
        self.assertFalse(latest["can_prepare"])
        self.post(call, expected=409, **args)

    def test_scope_guard_for_inventory_and_large_styles(self):
        self.inputs["inventory"][0]["wms_co_id"] = 880098
        self.assertTrue(all(x["state"] == "unknown" for x in self.inspect("11.05")))
        Sku.objects.bulk_create(
            [Sku(style=self.style, color="合成", size="S" + str(i), code="A-" + str(i)) for i in range(17)]
        )
        with self.assertRaises(Problem):
            jst_sample.sample(self.style, self.now)

    def test_warehouse_and_shop_match_the_supplement(self):
        self.doc = jst_sample.sample(self.style, self.now, True)
        self.doc["supplement"]["stops"][0]["warehouse"] = "OTHER"
        self.assertEqual(self.case("10.05", "-01")["state"], "unknown")
        self.doc["supplement"]["shop_id"] += 1
        with self.assertRaises(Problem):
            self.inspect("10.03")

    def test_dated_pack_is_trial_only_and_recovers_from_missing_and_unrelated_pages(self):
        from zipfile import ZipFile

        base = "/api/platform/export/exercises"
        q = {"style": self.style.id}
        with patch.dict(os.environ, {"MNGATA_TRIAL": "0"}):
            self.assertEqual(self.client.get(base, q).status_code, 403)
        with ZipFile(io.BytesIO(self.client.get(base, q).content)) as pack:
            self.assertIsNone(pack.testzip())
            self.assertEqual(len(pack.namelist()), 25)
            for code in offline_samples.FIELDS:
                self.assertTrue(offline_checks.intake(code, "test.csv", pack.read(f"合成表/{code}.csv")))

            def execute(file):
                return bridge.detail(self.inject(json.loads(pack.read("聚水潭/" + file + ".json"))))

            self.assertEqual(len(execute("01-初检")["rows"]), 41)
            self.assertEqual(execute("02-补证")["counts"]["hold"], 0)
            missing = execute("03-订单缺页")
            self.assertEqual(sum(i["title"] == "回放不完整" for i in missing["rows"]), 4)
            bad = execute("04-映射跨店")
            self.assertIn("范围外", next(i for i in bad["rows"] if i["code"] == "05.05")["evidence"])
            self.assertIn("ok", {i["state"] for i in bad["rows"]})

    def test_attended_checkback_on_same_request_requires_final_evidence(self):
        original = self.normal("01.05")
        row = bridge.detail(original)["rows"][0]
        op = "platform_rehearse"
        first = self.post(
            op, run=original, i=row["i"], request=row["tracking"], values=row["prefill"], outcome="待查"
        )
        unresolved = bridge.detail(first["run"])["rows"][0]
        self.assertEqual(unresolved["followup"]["object"], row["ref"])
        args = {
            "run": first["run"],
            "i": 0,
            "request": row["tracking"],
            "object": row["ref"],
            "outcome": "成功",
            "ack": "SIM-APP-A",
        }
        self.post(op, expected=409, **{**args, "object": "other"})
        self.post(op, expected=400, **{**args, "ack": "nope"})
        self.post(op, expected=400, **{**args, "outcome": "待查"})
        closed = self.post(op, **args)
        self.assertEqual(bridge.detail(closed["run"])["counts"]["ok"], 1)
        self.assertNotIn("followup", bridge.detail(first["run"])["rows"][0])
        self.post(op, expected=409, **args)
        state = bridge.detail(original)["rows"][0]
        self.assertEqual(state["response_run"], closed["run"])
        self.assertFalse(state["can_prepare"])
