"""Public practice IDs resolve only to the local, synthetic trial instance."""
import json
import os
import uuid
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from ops import ai, analytics, bridge_export, offline_samples, trial
from ops.platform_catalog import JST
from ops.tabular import csv_bytes
from ops.accounts import User
from ops.common import Problem
from ops.models import PlatformCase, PlatformRun, Sale, Sku, Style, Work


@override_settings(RUNTIME=Path("in-memory/trial"))
class Exercises(TestCase):
    def setUp(self):
        mode = patch.dict(os.environ, {"MNGATA_TRIAL": "1"})
        mode.start()
        self.addCleanup(mode.stop)
        self.owner = User.objects.create_superuser(username="case-review")
        self.client.force_login(self.owner)

    def test_order_draft_is_read_only_and_practice_only(self):
        trial.seed(self.owner)
        url = "/api/practice/order"
        code = "MN-12AB34CD-003/1/2/41900/2000/6800/1200"
        for trial_on, practice in [("0", "0"), ("1", "0"), ("0", "1")]:
            with patch.dict(os.environ, MNGATA_TRIAL=trial_on, MNGATA_PRACTICE=practice):
                self.assertEqual(self.client.get(url, {"draft": code}).status_code, 403)
                with self.assertRaises(Problem):
                    trial.reserve_practice_order(code)
        before = Sale.objects.count()
        with patch.dict(os.environ, MNGATA_PRACTICE="1"):
            for invalid in (None, "", code + "/str", code.replace("003", "000"), code.replace("/2/", "/241/"),
                            code.replace("/1/", "/4/"), code.replace("1200", "100001"), code.replace("6800", "-1")):
                with self.assertRaises(Problem):
                    trial.practice_order(invalid)
            for _ in range(2):
                reply = self.client.get(url, {"draft": code}).json()
                self.assertEqual(reply["code"], "YW-01-M")
                self.assertIsNone(reply["sale"])
                self.assertEqual(reply["fees"], 18800)
            self.assertEqual(Sale.objects.count(), before)

    @patch.dict(os.environ, MNGATA_PRACTICE="1")
    def test_practice_order_loads_native_stock_and_idempotent_work(self):
        trial.seed(self.owner)
        draft = "MN-8E9712DF-005/1/2/41900/2000/6800/1200"
        sku = Sku.objects.get(code="YW-01-M")
        reserved, stock = sku.reserved, sku.stock

        def create(code, nonce=None):
            return self.client.post(
                "/api/act/order",
                {"practice_order": code, "qty": 45, "amount": 1, "sku": "YW-01-S", "channel": "ignored"},
                content_type="application/json", HTTP_X_REQUEST_ID=str(nonce or uuid.uuid4()),
            )

        before = Sale.objects.count()
        self.assertEqual(create(draft.replace("41900", "3999")).status_code, 400)
        self.assertEqual(create(draft.replace("/2/", "/240/")).status_code, 400)
        self.assertEqual(Sale.objects.count(), before)
        request_id = uuid.uuid4()
        response = create(draft, request_id).json()
        self.assertIn("sale", response, response)
        self.assertEqual(create(draft, request_id).json(), response)
        self.assertEqual(create(draft).status_code, 409)
        self.assertEqual(create(draft.replace("/1/", "/3/")).status_code, 409)
        sale = Sale.objects.get(pk=response["sale"])
        self.assertTrue(Work.objects.filter(subject="sale", ref=sale.pk, step="ship").exists())
        self.assertEqual(trial.practice_order(draft)["sale"], sale.pk)
        self.assertEqual((sale.amount, sale.fees, sale.qty, sale.sku), (83800, 18800, 2, sku))
        sku.refresh_from_db()
        self.assertEqual((sku.reserved, sku.stock), (reserved + 2, stock))

    def test_offline_drop_uses_only_its_own_statement(self):
        from ops import jobs
        from ops.models import Job

        trial.seed(self.owner)
        s = Style.objects.get(code="YW-01")
        request = {
            "style": s.pk,
            "revision": s.revision,
            "instruction": "云纹外套首单 AABBCCDD，可售 237 件。交运营核对推广预算。",
            "task": "action_plan",
            "options": {"drop_ref": "AABBCCDD"},
        }
        with patch.dict(os.environ, MNGATA_PRACTICE="0"), self.assertRaises(Problem):
            jobs.start_job(self.owner, request)
        with patch.dict(os.environ, MNGATA_PRACTICE="1"):
            with patch.object(jobs, "snapshot", side_effect=AssertionError("unrelated stock")):
                result = jobs.start_job(self.owner, request)
            job = Job.objects.get(pk=result["job"])
            self.assertEqual(job.context, {"款号": "YW-01", "独立合成首单": "AABBCCDD"})
            self.assertEqual(job.options["drop_ref"], "AABBCCDD")
            for mismatch in ({"instruction": "其他批次"}, {"source": 1}, {"basis": 1}, {"task": "reviews"}):
                with self.assertRaises(Problem):
                    jobs.start_job(self.owner, {**request, **mismatch})

    def test_review_routing_hint(self):
        style = SimpleNamespace(code="YW-01")
        with patch.dict(os.environ, MNGATA_PRACTICE="0"), self.assertRaises(Problem):
            trial.review_reference("lot/0/1", "reviews", style)
        with patch.dict(os.environ, MNGATA_PRACTICE="1"):
            for source in ("lot/0/1", "lot/2/2", "order/MN-22891BAA-003/XL/2"):
                self.assertEqual(trial.review_reference(source, "reviews", style), source)
            for source in (None, "lot/2/0", "order/MN-AABBCCDD-000/M/0", "lot/0/0/1", "user/order"):
                with self.assertRaises(Problem):
                    trial.review_reference(source, "reviews", style)
            with self.assertRaises(Problem):
                trial.review_reference("lot/0/1", "qa", style)

    def test_catalog(self):
        tasks = ai.catalogue()
        self.assertNotIn("exercises", self.client.get("/api/catalog").json())
        cases = self.client.get("/api/catalog?exercises=1").json()["exercises"]
        self.assertEqual(len(cases), 155)
        self.assertEqual({row["key"] for row in cases.values()}, set(tasks))
        for case in cases.values():
            self.assertEqual(len(set(case["values"])), 2)
            self.assertEqual(set(case), {"key", "source", "values", "rule", "prompt", "links"})
            self.assertIn(len(case["links"]), (1, 2))
            for k in case["links"]:
                self.assertIn(k, cases)
        self.assertEqual(cases["01-01"]["values"][1], "报名 250 件")
        self.assertFalse(Work.objects.exists())

    def test_isolation(self):
        urls = ("/api/catalog?exercises=1", "/api/exercise/01-04-A")
        with patch.dict(os.environ, {"MNGATA_TRIAL": "0"}):
            for path in urls:
                self.assertEqual(self.client.get(path).status_code, 403)
        with override_settings(RUNTIME=Path("in-memory/operations")):
            for path in urls:
                self.assertEqual(self.client.get(path).status_code, 403)
        self.assertEqual(self.client.get("/api/exercise/01-04-Z").status_code, 400)
        self.assertEqual(self.client.get("/api/exercise/01-03-A").status_code, 404)
        self.client.logout()
        for path in urls:
            self.assertEqual(self.client.get(path).status_code, 401)

    def test_exercise_files_match_the_real_calculators(self):
        trial.seed(self.owner)
        style = Style.objects.get(code="YW-01")
        examples = trial.exercises()
        files = 0
        for code, example in examples.items():
            key = example["key"]
            kind = ai.catalogue()[key]["target"]
            if kind not in {*analytics.SHEETS, "price_watch"} or ai.catalogue()[key]["mode"] != "R":
                continue
            for b in "AB":
                packet = self.client.get(f"/api/exercise/{code}-{b}").json()
                file = SimpleNamespace(name=packet["name"], data=packet["csv"].encode())
                settings = analytics.prepare(
                    kind, {"task": key}, {"field": "明细号"}, [{"mime": "text/csv"}]
                )
                document = analytics.sheet_tool(style, kind, file, settings)
                self.assertTrue(document["tables"], code)
                rows = document["tables"][0]["rows"]
                if kind == "reconcile":
                    self.assertGreater(len(rows), 30)
                    problems = [r[0] for r in rows if r[0] != "一致"]
                    self.assertEqual(problems, [] if b == "A" else ["账单重复" if code == "12-05" else "金额不符"])
                if kind == "duplicates":
                    self.assertEqual(len(rows), int(b == "A"))
                files += 1
        self.assertEqual(files, 16)

    def test_result_link_checks_the_branch_role_and_trial(self):
        style = SimpleNamespace(code="YW-01")
        check = trial.validate_exercise
        self.assertEqual(check("01-01-B", "role-1-1", style), "01-01-B")
        for key, role, code in (
            ("01-01-B", "role-1-2", "YW-01"), ("01-01-A", "role-1-1", "OTHER"),
            ("01-01-C", "role-1-1", "YW-01"), ("77-06-B", "role-1-1", "YW-01"),
        ):
            with self.assertRaises(Problem):
                check(key, role, SimpleNamespace(code=code))
        with patch.dict(os.environ, {"MNGATA_TRIAL": "0"}), self.assertRaises(Problem):
            check("01-01-B", "role-1-1", style)

    def test_platform_carries_the_selected_scenario(self):
        trial.seed(self.owner)
        style = Style.objects.get(code="YW-01")
        url = "/api/platform/preview"
        base = {"style": style.pk, "revision": style.revision, "synthetic": True}
        for code in offline_samples.FIELDS:
            for letter in "AB":
                case = code.replace(".", "-") + "-" + letter
                params = {**base, "exercise": case, "code": code}
                response = self.client.post(url, params, content_type="application/json")
                self.assertEqual(response.status_code, 200, (case, response.content[:120]))
                data = response.json()
                issues = [r for r in data["rows"] if r["state"] != "ok"]
                if case == "03-08-A":
                    self.assertEqual(len(data["rows"]), 15)
                    self.assertTrue(all(r["state"] in ("watch", "ok") for r in data["rows"]))
                else:
                    self.assertEqual(bool(issues), letter == "B", (case, data["rows"][:2]))
                fields = data["fields"]
                rows = [[r[k] for k in fields] for r in data["records"]]
                upload = SimpleUploadedFile("example.csv", csv_bytes([fields, *rows]))
                check = self.client.post(url, {"payload": json.dumps(params), "file": upload})
                if case == "03-08-B":
                    self.assertEqual(check.status_code, 400)
                    continue
                self.assertEqual(check.status_code, 200, (case, check.content[:120]))
                self.assertEqual(check.json()["rows"], data["rows"], case)
        invalid = {**base, "code": "01.01", "exercise": "01-02-B"}
        self.assertEqual(self.client.post(url, invalid, content_type="application/json").status_code, 400)
        self.assertFalse(PlatformRun.objects.exists())

    def test_individual_erp_samples(self):
        trial.seed(self.owner)
        style = Style.objects.get(code="YW-01")
        cases = {
            "05.05": ("SIM-OFF-M", "无对应记录"), "09.16": ("实退 ¥369", "请求超时"),
            "10.03": ("SIM-STOP-02", "未收到"), "10.05": ("SIM-WMS-01", "SIM-EXP-01"),
            "10.06": ("已签收", "待核催派"), "11.05": ("600 米", "560 米"), "11.06": ("PLM V3", "PLM V2"),
        }
        self.assertEqual(set(cases), set(JST))
        for code, values in cases.items():
            for branch, value in zip("AB", values):
                exercise = code.replace(".", "-") + "-" + branch
                payload = {"style": style.pk, "revision": style.revision, "synthetic": True,
                           "code": code, "exercise": exercise}
                reply = self.client.post("/api/platform/preview", payload, content_type="application/json")
                self.assertEqual(reply.status_code, 200, (exercise, reply.content[:160]))
                pair, = reply.json()["pairs"]
                before, after = pair["before"], pair["after"]
                self.assertIn(value, before["evidence"] + before["title"], exercise)
                self.assertEqual(before["ref"], after["ref"], exercise)
                if exercise == "10-05-B":
                    self.assertEqual(after["state"], "hold")
                else:
                    self.assertIn(values[0], after["evidence"] + after["title"], exercise)
        self.assertFalse(PlatformRun.objects.exists())

    def test_platform_previews_are_non_committing(self):
        trial.seed(self.owner)
        style = Style.objects.get(code="YW-01")
        url = "/api/platform/preview"
        params = {"style": style.pk, "revision": style.revision, "synthetic": True}
        work = Work.objects.count()
        for code in offline_samples.FIELDS:
            payload = {**params, "code": code}
            template = self.client.post(url, payload, content_type="application/json").json()
            self.assertEqual(template["fields"], offline_samples.FIELDS[code])
            self.assertTrue(template["rows"])
            upload = SimpleUploadedFile("synthetic.csv", bridge_export.sample_csv(code, template["records"]))
            preview = self.client.post(url, {"payload": json.dumps(payload), "file": upload})
            self.assertEqual(preview.status_code, 200, preview.content[:180])
            self.assertEqual(preview.json()["counts"], template["counts"], code)
        for code in [*JST, "jst"]:
            response = self.client.post(url, {**params, "code": code}, content_type="application/json")
            self.assertEqual(response.status_code, 200)
            self.assertTrue(response.json()["pairs"])
            for pair in response.json()["pairs"]:
                if pair["after"]:
                    for field in ("shop", "ref", "code", "warehouse"):
                        self.assertEqual(pair["before"].get(field), pair["after"].get(field))
        self.assertFalse(PlatformRun.objects.exists())
        self.assertFalse(PlatformCase.objects.exists())
        self.assertEqual(Work.objects.count(), work)
        self.assertEqual(self.client.post(url, {**payload, "revision": 0}, content_type="application/json").status_code, 409)
        self.assertEqual(self.client.post(url, {**payload, "synthetic": False}, content_type="application/json").status_code, 400)
        with patch.dict(os.environ, {"MNGATA_TRIAL": "0"}):
            self.assertEqual(self.client.post(url, payload, content_type="application/json").status_code, 403)
        self.client.force_login(User.objects.create_user(username="practitioner"))
        self.assertEqual(self.client.post(url, payload, content_type="application/json").status_code, 403)
