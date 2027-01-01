"""End-to-end assertions on the same authenticated actions used by the browser."""

import io
import uuid
import zipfile
from collections import Counter
from datetime import timedelta
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from django.utils import timezone
from ops import ai, analytics, jobs, workflow
from ops.files import image_bytes
from ops.models import Asset, Batch, Job, Purchase, Refund, Sale, Supplier, Work
from PIL import Image

from . import test_business as old


class Workspace(TestCase):
    act = old.TestOps.act
    create = old.TestOps.create

    @classmethod
    def setUpTestData(cls):
        cls.owner = old.User.objects.create_user(username="lead", is_staff=True, is_superuser=True)
        cls.review = old.User.objects.create_user(username="review", is_staff=True)
        cls.member = old.User.objects.create_user(username="worker")
        cls.other = old.User.objects.create_user(username="other")

    def actor(self, u):
        self.client.force_login(u)

    def setUp(self):
        self.actor(self.owner)
        self.base = self.create()

    def plan(self):
        self.act("sample", **self.base, note="工艺一致", approve=True)
        return self.act(
            "plan", **self.base, sku=self.sku.pk, qty=10, vendor="南区", number="B-01", deadline=old.DAY
        )["batch"]

    def stock(self):
        self.act(
            "adjust", sku=self.sku.pk, before=0, before_value=0, qty=8, cost="153.00", ref="K-01", note="实盘"
        )

    def order(self):
        return self.act(
            "order",
            sku=self.sku.pk,
            qty=2,
            ref="SO-01",
            line="D-01",
            fees=8,
            amount=818,
            channel="旗舰店",
            day=old.DAY,
        )["sale"]

    def change(self, pk, op, expect=200, note="已核对", **d):
        return self.act(
            "transition", expect, id=pk, op=op, note=note, version=Work.objects.get(pk=pk).version, **d
        )

    def photo(self, color="#e5dbc1"):
        return self.act(
            "upload",
            **self.base,
            file=SimpleUploadedFile("白外套.png", image_bytes(Image.new("RGB", (73, 120), color))),
        )["assets"][0]

    def run_job(self, key, **d):
        pk = self.act("start", **self.base, task=key, **d)["job"]
        self.assertTrue(jobs.run_next())
        j = Job.objects.get(pk=pk)
        self.assertEqual(j.status, "done", j.result.get("error"))
        return j


class Collaboration(Workspace):
    def test_ownership_rejection_routing_and_reciprocal_links(self):
        self.act("route", department="quality", owner=self.review.pk, hours=36)
        self.actor(self.member)
        file = self.photo()
        pk = self.act(
            "work", route="quality", title="扣子偏移", body="追根到车间", files=[file], **self.base
        )["ticket"]
        self.assertEqual(Work.objects.get(pk=pk).department, "support")
        self.change(pk, "claim")
        self.actor(self.other)
        self.act("transition", 409, id=pk, version=1, op="claim")
        self.change(pk, "assign", 403, owner=self.other.pk)
        self.change(pk, "submit", 403)
        self.actor(self.member)
        self.change(pk, "hold")
        self.change(pk, "submit", 409)
        self.change(pk, "resume")
        self.change(pk, "submit", files=[file])
        self.change(pk, "accept", 403)
        self.actor(self.review)
        self.change(pk, "return", note="需补规格")
        self.actor(self.member)
        self.change(pk, "submit", note="实测偏移 4mm", files=[file])
        self.actor(self.review)
        self.change(pk, "accept")
        second = Work.objects.get(previous_id=pk, subject="manual")
        self.assertEqual(
            (second.state, second.owner_id, second.department), ("working", self.review.pk, "quality")
        )
        self.assertEqual(second.entries.get(action="上游交付").files, [file])
        self.change(second.pk, "submit")
        self.change(second.pk, "accept")
        third = Work.objects.get(previous=second)
        self.actor(self.member)
        self.change(third.pk, "claim")
        self.change(third.pk, "submit")
        self.actor(self.review)
        self.change(third.pk, "accept")
        fourth = Work.objects.get(previous=third)
        self.change(fourth.pk, "submit")
        self.change(fourth.pk, "accept")
        detail = self.client.get(f"/api/work/{fourth.pk}").json()
        self.assertEqual(
            [x["department"] for x in detail["history"]], ["support", "quality", "make", "quality"]
        )
        self.assertEqual(detail["status"], "done")
        self.assertFalse(workflow.active().filter(subject="manual").exists())
        self.assertIn("偏移", self.client.get("/api/export/work?mode=archive").content.decode("utf-8-sig"))
        self.assertEqual(self.client.get("/api/work?mode=archive").json()["page"]["count"], 4)

    def test_cannot_sign_source_by_hand_or_bypass_hold(self):
        task = workflow.active().get(step="sample")
        self.actor(self.member)
        self.change(task.pk, "claim", 403)
        self.actor(self.review)
        self.change(task.pk, "claim")
        self.change(task.pk, "submit", 400)
        self.change(task.pk, "hold")
        self.actor(self.owner)
        self.act("sample", 409, **self.base, approve=True, note="封样")
        self.change(task.pk, "resume")
        self.actor(self.member)
        self.act("sample", 403, **self.base, approve=True, note="封样")
        self.actor(self.review)
        self.act("sample", **self.base, approve=False, note="重测")
        self.assertEqual(workflow.active().get().step, "amend")
        self.act("save", **self.base, **{**old.STYLE, "variants": []})
        self.assertEqual(workflow.active().get().revision, 2)
        self.assertEqual(workflow.active().get().step, "sample")

    def test_external_proof_and_assignment_changes(self):
        self.actor(self.member)
        self.act("route", 403, department="store", owner=self.review.pk, hours=30)
        id = self.act(
            "work",
            **self.base,
            route="external",
            department="store",
            title="渠道回查",
            body="回执",
            owner=self.other.pk,
        )["ticket"]
        self.actor(self.other)
        self.change(id, "submit", 400)
        self.change(id, "submit", proof="外部回执号 SM-3")
        self.actor(self.owner)
        self.act("member", id=self.other.pk, role="member", active=False)
        self.change(id, "return")
        self.assertEqual(Work.objects.get(pk=id).state, "open")
        self.change(id, "claim")
        self.change(id, "submit", proof="SM-7")
        self.change(id, "accept")
        self.assertIn("SM-7", Work.objects.get(pk=id).outcome)

    def test_purchase_split_delivery_ownership_and_amount(self):
        self.act("route", department="supply", owner=self.member.pk, hours=12)
        b = self.plan()
        d = {
            "number": "PO-1",
            "supplier": "银色面料",
            "amount": 1000,
            "deadline": old.DAY,
            "index": 0,
            "id": b,
        }
        self.actor(self.other)
        self.act("buy", 403, **d)
        self.actor(self.member)
        p = self.act("buy", **d)["purchase"]
        self.act("buy", 409, **{**d, "number": "PO-2"})
        self.act("buy_review", 403, id=p, note="自审", approve=True)
        self.act("receive", 400, id=b, index=0, qty=1, paid=10, ref="R1")
        self.actor(self.review)
        self.act("buy_review", id=p, note="报价正确", approve=True)
        self.actor(self.member)
        self.act("buy_post", id=p, proof="S-03")
        inbound = workflow.active().get(step="inbound")
        self.change(inbound.pk, "assign", owner=self.other.pk)
        args = {"id": b, "index": 0, "qty": 10, "paid": 450, "purchase": p, "ref": "R1"}
        self.act("receive", 403, **args)
        self.actor(self.other)
        nonce = uuid.uuid4()
        self.act("receive", nonce=nonce, **args)
        self.act("receive", nonce=nonce, **args)
        self.actor(self.owner)
        self.act("buy_cancel", 400, id=p, note="已经部分交货")
        self.actor(self.other)
        self.act("receive", 400, id=b, index=0, qty=13.10, paid=400, purchase=p, ref="R2")
        self.act("receive", id=b, index=0, qty=13.10, paid=550, purchase=p, ref="R2")
        self.assertEqual(Purchase.objects.get(pk=p).state, "received")
        self.assertEqual(workflow.active().get().step, "start")
        self.assertEqual(Batch.objects.get(pk=b).materials[0]["spent"], 100000)
        self.assertEqual(Work.objects.get(step="inbound").state, "done")
        self.assertEqual(
            self.client.get("/api/work?mode=trail&subject=buy&ref=" + str(p)).json()["page"]["count"], 3
        )

    def test_vendor_admission_pause_and_hold(self):
        b = self.plan()
        self.actor(self.member)
        v = self.act(
            "vendor",
            action="new",
            name="银色面料",
            category="主料",
            lead_days=3,
            evidence="样布确认",
            **self.base,
        )["vendor"]
        po = {
            "number": "PO-1",
            "supplier": "银色面料",
            "amount": 1000,
            "deadline": old.DAY,
            "index": 0,
            "id": b,
        }
        self.act("buy", 400, **po)
        self.act("vendor", 403, id=v, version=1, action="accept", note="核准")
        self.actor(self.review)
        self.act("vendor", id=v, version=1, action="accept", note="核准")
        p = self.act("buy", **po)["purchase"]
        self.act("vendor", 409, id=v, version=1, action="pause", note="暂停")
        self.act("vendor", id=v, version=2, action="pause", note="暂停")
        self.act("buy_review", 400, id=p, approve=True, note="未核准")
        self.assertEqual(Supplier.objects.get(pk=v).state, "paused")
        self.act("buy_review", id=p, approve=False, note="重选供应商")
        self.act("receive", 400, id=b, index=0, qty=1, paid=1, ref="I")
        self.act("receive", id=b, index=0, qty=1, paid=1, ref="I", own_stock=True)

    def test_workshop_pause_and_multiround_repair(self):
        b = self.plan()
        self.act("receive", id=b, index=0, qty="23.1", paid=1039.50, ref="D-01")
        self.act("batch", id=b, step="start", note="首件确认")
        self.act("checkpoint", id=b, kind="progress", qty=4, ref="P01", note="报工4件")
        self.act("batch", 409, id=b, step="inspect", note="送检", labor=50)
        self.act("checkpoint", 400, id=b, kind="progress", qty=7, ref="P02", note="报工超数")
        self.actor(self.member)
        self.act("checkpoint", 403, id=b, kind="stop", ref="S-01", qty=3, defects=1, note="盘扣偏位")
        self.actor(self.review)
        self.act("checkpoint", id=b, kind="stop", ref="S-01", qty=3, defects=1, note="盘扣偏位")
        self.assertEqual(workflow.active().get().step, "hold")
        self.act("checkpoint", 409, id=b, kind="progress", qty=6, ref="P02", note="暂停期间")
        self.act("checkpoint", id=b, kind="clear", ref="Q-01", note="修正工位")
        self.act("checkpoint", id=b, kind="progress", qty=6, ref="P02", note="复工后完成")
        self.act("checkpoint", 409, id=b, kind="progress", qty=6, ref="P02", note="重复")
        self.act("batch", id=b, step="inspect", note="送检", labor=50)
        self.act("inspect", id=b, state="inspection", good=6, rework=4, scrap=0, note="四件返修")
        for i, (good, left) in enumerate([(2, 2), (2, 0)]):
            self.assertEqual(workflow.active().get().step, "repair")
            self.act("inspect", 409, id=b, state="rework", good=good, rework=left, scrap=0, note="缺凭证")
            self.act("checkpoint", id=b, kind="repaired", ref=f"RP{i}", note="返修交接")
            self.assertEqual(workflow.active().get().step, "recheck")
            self.act("inspect", id=b, state="rework", good=good, rework=left, scrap=0, note="复检")
        self.assertFalse(workflow.active().exists())
        self.sku.refresh_from_db()
        self.assertEqual(self.sku.stock, 10)
        saved = Work.objects.count()
        workflow.initialize(self.owner)
        self.assertEqual(saved, Work.objects.count())

    def test_order_paused_return_physical_then_finance_then_service(self):
        self.stock()
        o = self.order()
        self.actor(self.member)
        self.act("mark_order", id=o, version=0, note="地址待核", flag="block")
        self.act("ship", 409, id=o, step="ship", proof="暂缓")
        self.act("mark_order", 403, id=o, version=1, note="自行解除", flag="")
        self.actor(self.review)
        self.act("mark_order", 409, id=o, version=0, note="旧数据", flag="")
        self.act("mark_order", id=o, version=1, note="已更正", flag="")
        self.act("ship", id=o, step="ship", proof="SF001")
        self.actor(self.member)
        pk = self.act("refund", id=o, ref="AF-1", qty=2, amount=818, reason="尺码")["refund"]
        self.actor(self.review)
        self.act("settle", 409, id=pk, approve=True, good=2, proof="平台")
        self.actor(self.other)
        self.act("receive_return", 409, id=pk, qty=1, good=1, note="少收", proof="W1")
        self.act("receive_return", id=pk, qty=2, good=1, note="隔离一件", proof="W1")
        self.act("settle", 403, id=pk, approve=True, proof="P101")
        self.actor(self.review)
        self.act("settle", 409, id=pk, approve=True, good=2, proof="P101")
        self.act("settle", id=pk, approve=True, proof="P101")
        self.assertEqual(workflow.active().get(subject="refund").owner_id, self.member.pk)
        self.actor(self.member)
        self.act("followup", id=pk, kind="平台已通知", note="回执 MSG1001")
        self.act("followup", 409, id=pk, kind="平台已通知", note="重复")
        self.sku.refresh_from_db()
        self.assertEqual((self.sku.stock, self.sku.value), (7, 7 * 15300))
        t = Work.objects.get(step="confirm")
        self.assertEqual(
            [k["step"] for k in workflow.detail(t.pk)["history"]], ["ship", "return", "refund", "confirm"]
        )
        self.assertEqual(Refund.objects.get(pk=pk).reinstate, 1)


class Workbench(Workspace):
    def test_registry_no_demo_values_and_all_native_targets(self):
        items = self.client.get("/api/catalog").json()["tasks"]
        self.assertEqual(len(items), 155)
        self.assertEqual(len({i["group"] for i in items.values()}), 18)
        self.assertEqual(len(set(i["brief"] for i in items.values())), 155)
        self.assertEqual(
            Counter(i["mode"] for i in items.values()), Counter(R=37, M=6, B=24, W=13, X=27, A=48)
        )
        for k, v in items.items():
            self.assertIn(v["department"], workflow.DEPARTMENTS)
            self.assertIn(v["brief"], ai.task(k)[1])
            self.assertNotIn("result", v)
            if v["mode"] in ("M", "R"):
                self.assertIn(v["target"], ai.TASKS)
        self.act("start", 400, **self.base, task="role-4-2")
        self.act("start", 400, **self.base, task="role-17-99")
        self.assertEqual(self.run_job("role-3-4").task, "stock_review")

    def test_deterministic_reports_do_not_call_model(self):
        b = self.plan()
        self.stock()
        o = self.order()
        Sale.objects.filter(pk=o).update(created=timezone.now() - timedelta(hours=25))
        file = self.photo()
        file2 = self.photo("#ccdd11")
        sheet = self.act(
            "upload",
            **self.base,
            file=SimpleUploadedFile(
                "表格.csv",
                "渠道,订单号,明细号,净收金额\n旗舰店,SO-01,D-01,780\n旗舰店,SO-01,D-02,100.01".encode(),
            ),
        )["assets"][0]
        fields = self.client.get("/api/export/campaign_template").content.decode("utf-8-sig").strip()
        ads = self.act(
            "upload",
            **self.base,
            file=SimpleUploadedFile(
                "投放.csv",
                (fields + f"\n{old.DAY},{self.s.code},旗舰店,新品,立领,新客,850,239,5,500.01,2068").encode(),
            ),
        )["assets"][0]
        with patch("ops.ai.generate", side_effect=AssertionError("应读取原始单据")):
            for key in analytics.REPORTS:
                opts = {
                    "target": "6000",
                    "plan": 6,
                    "field": "订单号",
                    "vendor": "南区",
                    "capacity": "4",
                    "add": "5",
                    "outsource": "1",
                    "delivery": old.DAY,
                }
                files = (
                    [file, file2] if key in analytics.PICTURES else [sheet] if key in analytics.SHEETS else []
                )
                j = self.run_job(key, options=opts, files=[ads] if key == "campaign" else files)
                self.assertEqual(j.engine, "本机核算")
                tbl = j.result["tables"][0]
                self.assertEqual(len(tbl["rows"]), len(tbl["refs"]))
                download = self.client.get(f"/api/job/{j.pk}/download")
                self.assertEqual(download.status_code, 200)
                self.assertIn(tbl["columns"][0], download.content.decode("utf-8-sig"))
                self.act("draft", 400, id=j.pk, body="改原始值")
                if key == "duplicates":
                    self.assertEqual(tbl["rows"][0][1], 2)
                if key == "late_orders":
                    self.assertEqual(tbl["refs"][0], ["sale", o])
                if key == "schedule":
                    self.assertEqual(tbl["rows"][0][6], 1)
                if key == "material":
                    self.assertEqual(tbl["refs"][0], ["batch", b])
                if key == "color_check":
                    self.assertEqual(tbl["rows"][1][-1], "#CCDD11")
        self.assertFalse(workflow.active().filter(subject="job").exists())

    def test_reconciliation_exact_keys_partial_refund_and_duplicates(self):
        self.stock()
        o = self.order()
        self.act("ship", id=o, step="ship", proof="SF001")
        pk = self.act("refund", id=o, ref="T-01", qty=0, amount="8.37", reason="补差")["refund"]
        self.act("settle", id=pk, approve=True, proof="ZX-002")

        def calc(text):
            sheet = self.act(
                "upload",
                **self.base,
                file=SimpleUploadedFile("表格.csv", ("渠道,订单号,明细号,净收金额\n" + text).encode()),
            )["assets"][0]
            return self.run_job("reconcile", files=[sheet]).result["tables"][0]["rows"]

        self.assertEqual(calc("旗舰店,SO-01,D-01,801.63")[0][0], "一致")
        self.assertEqual(calc("旗舰店,SO-01,D-01,801.62")[0][-1], "-0.01")
        self.assertEqual(calc("旗舰店,SO-01,D-01,801.62\n旗舰店,SO-01,D-01,801.62")[0][0], "账单重复")
        self.assertEqual(set(x[0] for x in calc("旗舰店,SO-01,D-99,801.63")), {"本机缺行", "账单缺行"})

    def test_evidence_rejection_retry_stale_and_signed_knowledge(self):
        self.act("knowledge", **self.base, title="领型", facts="实测立领高度 4 厘米", source="样衣工艺卡 V1")
        self.actor(self.member)
        pk = self.act(
            "work",
            **self.base,
            department="support",
            title="尺码说明",
            body="内部底价399。核对领高",
            owner=self.member.pk,
        )["ticket"]
        params = dict(**self.base, task="qa", instruction="领子多高", work=pk)
        task = self.act("start", **params)["job"]
        j = Job.objects.get(pk=task)
        self.assertNotIn("399", str(j.context))
        self.assertIn("实测立领", str(j.context))
        self.assertNotIn("单据贡献元", j.context)
        self.actor(self.other)
        self.act("start", 403, **params)
        self.actor(self.member)
        self.act("cancel_job", id=task)
        self.assertFalse(jobs.run_next())
        self.assertFalse(workflow.active().filter(subject="job").exists())
        self.act("knowledge", 403, **self.base, retire=1)
        mock = {"title": "领型", "body": "实测立领 4 厘米。", "checks": [], "captions": []}
        with patch("ops.ai.infer", return_value=mock.copy()):
            j = self.run_job("qa", instruction="领子多高", work=pk)
        self.actor(self.review)
        self.act("assess", id=j.pk, note="补测量口径", approve=False)
        correction = workflow.active().get(step="redo")
        self.assertEqual(correction.owner_id, self.member.pk)
        self.actor(self.member)
        with patch("ops.ai.infer", return_value=mock.copy()):
            new = self.run_job("qa", instruction="领高", redoes=j.pk, work=pk)
        self.assertEqual(new.context["修订意见"], "补测量口径")
        self.act("start", 409, redoes=j.pk, **params)
        self.actor(self.review)
        self.act("assess", id=new.pk, approve=True, note="核对通过")
        self.assertFalse(workflow.active().filter(subject="job").exists())
        self.assertTrue(Work.objects.get(pk=pk).entries.filter(job_id=new.pk, action="已采纳成果").exists())
        self.act("knowledge", **self.base, retire=1)
        new_pk = self.act("start", **params)["job"]
        self.assertNotIn("实测立领", str(Job.objects.get(pk=new_pk).context))
        self.act("save", **self.base, **{**old.STYLE, "variants": []})
        self.act("start", 404, style=self.s.pk, revision=2, task="qa", work=pk, instruction="领高")

    def test_poster_crop_resize_and_approved_listing(self):
        self.stock()
        self.act("sample", **self.base, note="已封样", approve=True)
        pic = self.photo()
        for k, n in (("role-7-5", 1), ("role-7-6", 1), ("role-7-11", 3)):
            j = self.run_job(
                k, files=[pic], options={"ratio": "3:4", "headline": "月白外套", "layout": "night"}
            )
            self.assertEqual(len(j.result["assets"]), n)
            with Image.open(io.BytesIO(Asset.objects.get(pk=j.result["assets"][0]).data)) as im:
                self.assertEqual(im.width, 1080)
        params = dict(
            **self.base, channel="门店", title="外套", body="立领", price=429, assets=j.result["assets"]
        )
        self.act("listing", 409, **params)
        self.act("assess", id=j.pk, note="逐张核对", approve=True)
        first = self.act("listing", **params)["listing"]
        self.act("review", id=first, note="重排", approve=False)
        second = self.act("listing", **params, replaces=first)["listing"]
        self.act("listing", 409, **params, replaces=first)
        self.act("review", id=second, note="核准", approve=True)
        with zipfile.ZipFile(io.BytesIO(self.client.get(f"/api/package/{second}").content)) as bundle:
            self.assertIsNone(bundle.testzip())
            self.assertEqual(len(bundle.namelist()), 5)
        self.assertEqual(Work.objects.get(step="revise").state, "done")


class Release(Workspace):
    def open_plan(self, qty=8):
        self.act("sample", **self.base, approve=True, note="样衣 V1")
        self.stock()
        self.picture = self.photo()
        self.channel = "旗舰店"
        self.pk = self.act(
            "launch",
            action="new",
            **self.base,
            deadline=old.DAY,
            channel=self.channel,
            lines=[{"sku": self.sku.pk, "qty": qty}],
        )["launch"]
        self.copy = {"assets": [self.picture], "title": "云纹外套", "body": "月白立领，盘扣"}
        self.pack = {
            **self.base,
            **self.copy,
            "channel": self.channel,
            "launch": self.pk,
            "price": 419,
            "fee": 5,
            "shipping": 7,
        }
        return self.get()

    def get(self):
        return self.client.get(f"/api/launch/{self.pk}").json()

    def actp(self, action, shown=None, expected=200, **d):
        shown = shown or self.get()
        step = {"content": "artwork", "stock": "stock_ready", "plan": "stock_ready"}.get(action)
        t = shown["tickets"].get(step, {})
        return self.act(
            "launch",
            expected,
            id=self.pk,
            action=action,
            version=shown["version"],
            ticket=t.get("id"),
            ticket_version=t.get("version"),
            **d,
        )

    def test_parallel_work_with_inventory_invalidation(self):
        self.act("route", department="supply", owner=self.member.pk, hours=48)
        self.act("route", department="studio", owner=self.other.pk, hours=12)
        before = self.open_plan()
        self.assertEqual(set(before["tickets"]), {"artwork", "stock_ready"})
        self.actor(self.member)
        self.actp("content", before, 403, **self.copy)
        self.actp("stock", before, note="盘点单 1", available=[8])
        self.act("listing", 409, **self.pack)
        self.actor(self.other)
        self.actp("content", before, **self.copy)
        self.actp("content", before, 409, **self.copy)
        self.assertEqual(set(self.get()["tickets"]), {"compose"})
        order = self.order()
        self.assertEqual(set(self.get()["tickets"]), {"stock_ready"})
        self.act("listing", 409, **self.pack)
        self.actor(self.owner)
        self.act("ship", id=order, step="cancel", proof="客户取消")
        self.actp("stock", before, 409, note="旧页面", available=[8])
        self.actp("stock", note="复核库存", available=[8])
        lid = self.act("listing", **self.pack)["listing"]
        self.act("review", id=lid, approve=False, note="标题缺颜色")
        revised = self.act("listing", **{**self.pack, "title": "月白云纹外套", "replaces": lid})["listing"]
        self.act("review", id=revised, approve=True, note="已复核")
        self.assertEqual(self.client.get(f"/api/package/{revised}").status_code, 200)
        self.act("posted", id=revised, ref="商品页验证-01")
        self.assertEqual(set(self.get()["tickets"]), {"retrospect"})
        sale = self.act(
            "order",
            sku=self.sku.pk,
            qty=1,
            ref="SO-02",
            amount=419,
            channel=self.channel,
            fees=9,
            day=old.DAY,
        )["sale"]
        self.act("ship", id=sale, step="ship", proof="物流单 002")
        self.assertEqual(self.get()["performance"]["net"], 41900)
        self.actp("close", note="少量补单，再观察一周")
        self.assertEqual(self.get()["state"], "closed")
        self.assertFalse(self.get()["tickets"])

    def test_gap_order_is_calculated_once_on_live_skus(self):
        plan = self.open_plan(13)
        self.assertEqual(plan["missing"], 5)
        self.actp("stock", plan, 409, note="无货", available=[8])
        rows = [{"sku": self.sku.pk, "qty": 5, "available": 8, "incoming": 0}]
        params = {"lines": rows, "number": "B-202", "deadline": old.DAY, "vendor": "厂区 A"}
        self.actp("content", **self.copy)
        self.actp("plan", plan, **params)
        self.actp("plan", plan, 409, **params)
        self.actp("plan", None, 409, **params)
        updated = self.get()
        self.assertEqual(updated["goods"][0]["needed"], 0)
        self.assertEqual(updated["goods"][0]["incoming"], 5)
        self.assertEqual(updated["batches"][0]["qty"], 5)
        self.assertEqual(
            workflow.active().get(subject="batch").previous_id, plan["tickets"]["stock_ready"]["id"]
        )
        self.actp("cancel", note="渠道取消")
        self.assertEqual(self.get()["state"], "cancelled")
        self.assertTrue(workflow.active().filter(subject="batch").exists())

    def test_hold_and_release_recheck(self):
        p = self.open_plan()
        self.actp("content", p, **self.copy)
        self.actp("stock", p, note="已点数", available=[8])
        wh = self.get()["tickets"]["compose"]
        self.change(wh["id"], "hold")
        self.act("listing", 409, **self.pack)
        self.change(wh["id"], "resume")
        lid = self.act("listing", **self.pack)["listing"]
        self.act("review", id=lid, approve=True, note="通过")
        self.order()
        self.act("posted", 409, id=lid, ref="库存已不足")
        self.assertEqual(self.client.get(f"/api/package/{lid}").status_code, 409)
        self.actp("cancel", note="暂停计划")
        self.assertFalse(workflow.active().filter(subject="listing").exists())

    def test_media_and_public_context_require_evidence(self):
        p = self.open_plan()
        self.act("knowledge", 400, **self.base, title="内部底价", source="核价", facts="419")
        photo = self.run_job(
            "poster", files=[self.picture], options={"ratio": "3:4", "headline": "云纹", "layout": "night"}
        )
        self.act("assess", id=photo.pk, note="需重排", approve=False)
        self.actp("content", p, 409, **{**self.copy, "assets": photo.result["assets"]})
        self.act(
            "listing",
            409,
            **{**self.pack, "assets": photo.result["assets"], "launch": None, "channel": "其他门店"},
        )
        self.act("knowledge", **self.base, title="SKU M", source="吊牌", facts="尺码 M")
        for _ in range(9):
            self.act("knowledge", **self.base, title="用途", source="测试", facts="日常穿搭")
        task = self.act(
            "start", **self.base, task="detail", work=p["tickets"]["artwork"]["id"], instruction="sku m"
        )["job"]
        j = Job.objects.get(pk=task)
        self.assertEqual(j.context["本版核准知识"][0]["标题"], "SKU M")
        self.assertNotIn("分码备货", j.context["本次任务依据"])
        self.assertEqual(j.context["本次任务依据"]["上新渠道"], "旗舰店")


class FulfillmentImport(Workspace):
    def intake(self, kind, lines, expected=200):
        from ops.imports import template

        content = template(kind) + ("\r\n".join(lines) + "\r\n").encode()
        return self.act("preview", expected, file=SimpleUploadedFile("授权导出.csv", content), kind=kind)

    def ready(self, result):
        self.assertEqual(result["summary"]["error"], 0, result["rows"])
        return result["plan"]

    def test_open_order_xlsx_acknowledgement_return(self):
        from openpyxl import load_workbook

        self.stock()
        self.act("route", department="warehouse", owner=self.member.pk, hours=24)
        order = [
            f"店A,0021001,0001,W001-M,{old.DAY},待发货,2,812,8,新增锁定",
            f"店A,0021002,0002,W001-M,{old.DAY},待出库,3,1245,17,新增锁定",
        ]
        pid = self.ready(self.intake("reserve", order))
        self.assertFalse(Sale.objects.exists())
        self.assertFalse(workflow.active().filter(subject="sale").exists())
        self.act("commit", id=pid)
        self.sku.refresh_from_db()
        self.assertEqual((self.sku.stock, self.sku.reserved), (8, 5))
        self.assertEqual(self.intake("reserve", order)["summary"]["skip"], 2)
        self.assertEqual(workflow.active().filter(subject="sale", owner=self.member).count(), 2)
        self.actor(self.other)
        self.assertEqual(self.client.get("/api/export/picking").status_code, 400)
        unauthorized = self.intake("dispatch", ["店A,0021001,0001,W001-M,2,发货,000831,"])
        self.assertEqual(unauthorized["summary"]["error"], 1)
        self.actor(self.member)
        self.intake("reserve", order, 403)
        raw = self.client.get("/api/export/picking").content
        book = load_workbook(io.BytesIO(raw))
        self.assertEqual(book.worksheets[1]["F2"].value, 5)
        sheet = book.active
        self.assertEqual(sheet["C2"].value, "0001")
        sheet["F2"], sheet["G2"] = "发货", "000831"
        sheet["F3"], sheet["G3"] = "取消", "顾客撤单"
        out = io.BytesIO()
        book.save(out)
        book.close()

        def read():
            return self.act(
                "preview", kind="dispatch", file=SimpleUploadedFile("仓库回执.xlsx", out.getvalue())
            )

        pid = self.ready(read())
        self.sku.refresh_from_db()
        self.assertEqual(self.sku.stock, 8)
        self.act("commit", id=pid)
        self.sku.refresh_from_db()
        self.assertEqual((self.sku.stock, self.sku.reserved), (6, 0))
        self.assertEqual(Sale.objects.get(state="shipped").fulfillment, "000831")
        self.assertFalse(workflow.active().filter(subject="sale").exists())
        self.actor(self.owner)
        self.assertEqual(read()["summary"]["skip"], 2)
        pp = self.ready(
            self.intake("request", [f"店A,0021001,0001,W001-M,R-01,{old.DAY},申请中,1,406,尺码偏大"])
        )
        self.act("commit", id=pp)
        ticket = workflow.active().get(subject="refund")
        self.assertEqual((ticket.step, ticket.owner_id), ("return", self.member.pk))
        self.assertEqual(Refund.objects.get().state, "pending")
        self.act("settle", 409, id=ticket.ref, proof="不能越过验货", approve=True)
        self.sku.refresh_from_db()
        self.assertEqual(self.sku.stock, 6)

    def test_transfer_lock_preview_conflict_and_snapshot_scope(self):
        self.act("commit", id=self.ready(self.intake("stock", ["W001-M,10,7,150,仅外部"])))
        row = f"店A,1001,01,W001-M,{old.DAY},待发货,6,2412,0,转入占用"
        stale = self.ready(self.intake("reserve", [row]))
        self.order()
        self.act("commit", 409, id=stale)
        self.assertEqual(Sale.objects.count(), 1)
        self.act("commit", id=self.ready(self.intake("reserve", [row])))
        self.sku.refresh_from_db()
        self.assertEqual((self.sku.stock, self.sku.reserved, self.sku.external_hold), (10, 9, 1))
        self.assertEqual(self.intake("stock", ["W001-M,10,9,150,全部锁定"])["summary"]["skip"], 1)
        self.assertEqual(self.intake("stock", ["W001-M,10,7,150,全部锁定"])["summary"]["error"], 1)
        self.assertEqual(self.intake("reserve", [row.replace("1001", "1002")])["summary"]["error"], 1)
        self.assertEqual(self.intake("reserve", [row.replace("待发货", "未付款")])["summary"]["error"], 1)

    def test_dispatch_cannot_skip_lock_or_partial_commit(self):
        self.stock()
        sid = self.order()
        lines = ["旗舰店,SO-01,D-01,W001-M,2,发货,00-1,"]
        bad = self.intake("dispatch", lines + ["旗舰店,SO-02,D-01,W001-M,2,发货,00-2,"])
        self.assertEqual((bad["summary"]["error"], bad["plan"]), (1, None))
        pid = self.ready(self.intake("dispatch", lines))
        t = workflow.active().get(subject="sale", ref=sid)
        self.change(t.pk, "hold")
        self.act("commit", 409, id=pid)
        self.assertEqual(self.intake("dispatch", lines)["summary"]["error"], 1)
        self.sku.refresh_from_db()
        self.assertEqual(self.sku.stock, 8)


class Proposals(Workspace):
    def test_confirmed_fanout_is_atomic_and_not_repeatable(self):
        example = {
            "title": "产销决议",
            "summary": "复核领口问题",
            "actions": [
                {
                    "department": dept,
                    "title": title,
                    "hours": 24,
                    "body": title + "并附验收凭据",
                    "evidence": "工艺记录与原片",
                }
                for dept, title in [("design", "更新版型"), ("quality", "复核落位"), ("store", "检查渠道")]
            ],
        }
        with patch("ops.ai.infer", return_value=example):
            j = self.run_job("action_plan", instruction="会议决定拆为三项工作")
        params = dict(**self.base, id=j.pk)
        lines = j.result["actions"]
        self.act("dispatch", 404, **params, lines=lines)
        self.assertEqual(Work.objects.filter(subject="manual").count(), 0)
        self.act("assess", id=j.pk, note="已复核", approve=True)
        self.act("dispatch", 409, **params, lines=[lines[0], lines[0]])
        self.assertEqual(Work.objects.filter(subject="manual").count(), 0)
        self.act("dispatch", 400, **params, lines=[lines[0], {**lines[1], "department": "xx"}])
        self.assertEqual(j.dispatches.count(), 0)
        nonce = uuid.uuid4()
        selection = [{**lines[0], "owner": self.member.pk, "hours": 48}, {**lines[2], "external": True}]
        before = self.act("dispatch", **params, lines=selection, nonce=nonce)
        self.assertEqual(before, self.act("dispatch", **params, lines=selection, nonce=nonce))
        self.assertTrue(Work.objects.get(pk=before["tickets"][1]).external)
        self.assertEqual(j.dispatches.count(), 2)
        self.act("dispatch", 409, **params, lines=[lines[1], lines[0]])
        self.assertEqual(j.dispatches.count(), 2)
        self.act("dispatch", **params, lines=[lines[1]])
        self.actor(self.member)
        self.change(before["tickets"][0], "submit")
        self.actor(self.review)
        self.change(before["tickets"][0], "accept")
        final = self.client.get(f"/api/job/{j.pk}").json()["dispatches"]
        self.assertEqual([r["status"] for r in final], ["done", "open", "open"])
        self.assertEqual(self.client.get(f"/api/work/{final[0]['id']}").json()["origin_plan"], j.pk)

    def test_vision_is_opt_in_to_local_files_and_observations_remain_separate(self):
        pic = self.photo()
        with patch("ops.ai.can_see", return_value=False):
            self.act("start", 400, **self.base, task="vision", files=[pic])
        with patch("ops.ai.can_see", return_value=True), patch("ops.ai.infer") as infer:
            result = {"title": "比图", "body": "观察结果待复核", "checks": [], "captions": []}
            infer.return_value = result.copy()
            j = self.run_job("vision", files=[pic])
            self.assertEqual(len(infer.call_args.args[1]), 1)
            self.assertNotIn("底价", str(j.context))
            infer.side_effect = [{"images": ["盘扣图案候选"]}, result.copy(), result.copy()]
            d = self.run_job("detail", files=[pic])
            self.assertIn("待人工核对", d.result["sources"][0]["excerpt"])
            self.assertNotIn("盘扣图案候选", str(d.context))


class CustomRoutes(Workspace):
    def test_matrix_matches_every_cell_and_inbox_filter(self):
        self.plan()
        self.stock()
        self.order()
        self.act("work", **self.base, department="quality", title="改进盘扣", body="核对样衣")
        hold = self.act("work", **self.base, department="quality", title="拍摄", body="对照原单")["ticket"]
        self.change(hold, "hold")
        Work.objects.filter(pk=hold).update(due=timezone.now() - timedelta(hours=1))
        gone = self.act("work", **self.base, department="quality", title="不再需要", body="取消")["ticket"]
        self.change(gone, "cancel")
        m = self.client.get("/api/work?view=lanes").json()
        cells = m["matrix"]["cells"]
        self.assertTrue(cells)
        self.assertEqual(m["matrix"]["total"], Work.objects.exclude(state="void").count())
        self.assertEqual(m["matrix"]["total"] - m["matrix"]["done"], m["totals"]["open"])
        home = self.client.get("/api/state").json()["work_counts"]
        self.assertEqual(home["total"], m["totals"]["open"])
        self.assertEqual(home["late"], 1)
        grouped = self.client.get("/api/queues").json()["rows"]
        self.assertEqual(sum(x["count"] for x in grouped), home["total"])
        for row in grouped:
            for item in row["items"]:
                result = self.client.get("/api/work", {"style": row["style"], "kind": item["subject"]}).json()
                self.assertEqual(result["page"]["count"], item["count"])
        for cell in cells:
            for scope in ("active", "done", "late", "hold"):
                query = {"mode": "lane", "cell": cell["key"], "scope": scope}
                expected = cell["count"] - cell["done"] if scope == "active" else cell[scope]
                self.assertEqual(self.client.get("/api/work", query).json()["page"]["count"], expected)
        self.assertEqual(self.client.get("/api/work?mode=lane&cell=bad").status_code, 400)

    def test_dynamic_steps_assign_only_on_accept_and_need_proof(self):
        self.act("route", department="supply", owner=self.other.pk, hours=32)
        seq = [
            {"department": "design", "title": "确认样衣"},
            {"department": "supply", "title": "供应商承诺", "external": True},
            {"department": "quality", "title": "实物复核"},
        ]
        data = dict(
            **self.base,
            route="custom",
            title="工艺改良 · 盘扣",
            body="核对盘扣位置和拉力",
            owner=self.member.pk,
        )
        for invalid in [[], seq[:1], seq * 3, [1, 2], [seq[0], {"department": "bad", "title": "试验"}]]:
            self.act("work", 400, stages=invalid, **data)
        first = self.act("work", stages=seq, **data)["ticket"]
        self.actor(self.member)
        p = self.photo()
        self.change(first, "submit", files=[p], note="对照第三版样衣")
        self.assertFalse(Work.objects.filter(previous_id=first).exists())
        self.actor(self.review)
        second = self.change(first, "accept")["next"]
        w = Work.objects.get(pk=second)
        self.assertTrue(w.external)
        self.assertEqual(w.owner_id, self.other.pk)
        self.assertEqual(w.entries.get(action="上游交付").files, [p])
        self.assertIn("工艺改良 · 盘扣", w.title)
        self.assertGreater(w.due, timezone.now() + timedelta(hours=31))
        self.assertFalse(Work.objects.filter(previous_id=second).exists())
        self.actor(self.other)
        self.change(second, "submit", 400)
        self.change(second, "submit", proof="供应商回单 A12")
        self.actor(self.review)
        third = self.change(second, "accept")["next"]
        self.assertFalse(Work.objects.get(pk=third).external)
        self.assertEqual(Work.objects.get(pk=third).state, "open")
        self.change(second, "accept", 409)
        self.assertEqual(Work.objects.filter(previous_id=second).count(), 1)
        self.change(third, "claim")
        self.change(third, "submit")
        self.assertIsNone(self.change(third, "accept")["next"])
        chain = self.client.get("/api/work/" + str(third)).json()
        self.assertEqual([r["id"] for r in chain["history"]], [first, second, third])
        self.assertIn("供应商回单 A12", str(chain["logs"]))

    def test_document_uses_only_supplied_evidence(self):
        self.act("knowledge", **self.base, title="面料", facts="立领和手工盘扣", source="样衣")
        w = self.act("work", **self.base, department="supply", title="核准单据", body="不要混入本条记录")[
            "ticket"
        ]
        for key in ("document", "reviews", "sizes"):
            self.act("start", 400, **self.base, task=key, work=w)
            j = self.act("start", **self.base, task=key, work=w, instruction="月白 M 2 件")["job"]
            self.assertEqual(Job.objects.get(pk=j).context, {})
            self.assertEqual(Job.objects.get(pk=j).work_id, w)

    def test_material_index_and_archived_job(self):
        first = self.photo()
        j = Job.objects.create(
            style=self.s,
            revision=1,
            creator=self.owner,
            task="detail",
            label="验收过的早期文稿",
            files=[first],
            status="accepted",
        )
        Job.objects.bulk_create(
            [
                Job(
                    style=self.s,
                    revision=1,
                    creator=self.owner,
                    task="quality",
                    label="后续任务",
                    status="done",
                )
                for _ in range(90)
            ]
        )
        Asset.objects.bulk_create(
            [
                Asset(
                    style=self.s,
                    creator=self.owner,
                    revision=1,
                    name=str(i) + ".txt",
                    data=b"s",
                    size=1,
                    mime="text/plain",
                    kind="file",
                )
                for i in range(195)
            ]
        )
        m = self.client.get("/api/state").json()
        self.assertEqual(m["signed_count"], 1)
        self.assertEqual(m["asset_total"], 196)
        self.assertEqual(m["cover"]["id"], first)
        self.assertEqual(len(m["assets"]), 180)
        self.assertNotIn(j.pk, [x["id"] for x in m["jobs"]])
        self.assertIn(j.pk, [x["id"] for x in m["approvals"]])
        self.assertEqual(self.client.get(f"/api/job/{j.pk}").json()["materials"][0]["id"], first)
        rows = self.client.get("/api/assets", {"style": self.s.pk}).json()["rows"]
        self.assertEqual(len(rows), 196)
        self.assertFalse(any("data" in r for r in rows))
        self.assertEqual(rows[-1]["id"], first)


class BusinessReview(Workspace):
    def test_channel_evidence_is_calculated_and_deduplicated(self):
        from ops import campaign
        from ops.common import Problem

        start = (timezone.localdate() - timedelta(days=7)).isoformat()
        date = timezone.localdate().isoformat()

        def sheet(lines):
            raw = "\n".join([",".join(campaign.FIELDS), *lines])
            return self.act("upload", **self.base, file=SimpleUploadedFile("投放.csv", raw.encode()))[
                "assets"
            ][0]

        current = [
            f"{date},{self.s.code},自营店,甲,盘扣,新客,1200,36,2,100,400.00",
            f"{date},{self.s.code},自营店,乙,盘扣,老客,800,14,3,60.05,750.00",
            f"{start},{self.s.code},自营店,乙,盘扣,老客,200,10,1,32,228",
        ]
        j = self.run_job(
            "role-1-8", options={"roas": "5", "window": "点击七日"}, days=7, files=[sheet(current)]
        )
        self.assertEqual(j.options["dimension"], "搜索词")
        summary, detail = j.result["tables"]
        self.assertEqual(
            summary["rows"][0], ["本期", 2000, 50, 5, "160.05", "1150.00", "2.5%", "10.0%", "3.20", "7.19"]
        )
        self.assertEqual(detail["rows"][0][3], "4.60")
        self.assertEqual(detail["rows"][0][-1], 1)
        for bad in (current[:1] * 2, [current[0].replace(self.s.code, "款号错误")]):
            obj = Asset.objects.get(pk=sheet(bad))
            with self.assertRaises(Problem):
                analytics.sheet_tool(self.s, j.task, obj, j.options)

    def test_copy_rechecked_after_manual_edit_and_one_clean_pass(self):
        def text(value):
            return {"title": "上新", "body": value, "checks": [], "captions": []}

        with patch(
            "ops.ai.infer", side_effect=[text("草稿"), text("内部底价说明"), text("欢迎咨询版型。")]
        ) as use:
            j = self.run_job("role-2-5", instruction="请问衣长是多少")
            self.assertEqual(use.call_count, 3)
            self.assertNotIn("底价", str(j.result))
        self.act("draft", 400, id=j.pk, title="上新", body="最低到手399")
        img = self.photo()
        self.act(
            "start",
            400,
            **self.base,
            task="poster",
            files=[img],
            options={"headline": "毛利率", "ratio": "1:1"},
        )
        self.act("start", 400, **self.base, task="video", files=[img], instruction="单件贡献50")

    def test_batch_settlement_signoff_balance_and_no_partial_commits(self):
        self.stock()
        sale = self.order()
        self.act("ship", id=sale, step="ship", proof="A1")

        def refund(ref, n):
            return self.act("refund", id=sale, ref=ref, qty=n, amount="150.50", reason="客户确认")["refund"]

        one = refund("T-01", 1)
        two = refund("T-02", 0)

        def queue():
            return self.client.get("/api/settlement", {"style": self.s.pk})

        self.assertEqual(queue().json()["queue"], 1)
        self.act("receive_return", id=one, qty=1, good=1, proof="IN1", note="检验完好")
        result = queue().json()
        self.assertEqual(result["queue"], 2)
        lines = [{**x, "proof": "AFTER-" + str(i)} for i, x in enumerate(result["rows"])]
        self.assertEqual([x["id"] for x in lines], [one, two])
        body = {**self.base, "lines": lines, "amount": 30100, "good": 1}
        self.actor(self.member)
        self.assertEqual(queue().status_code, 403)
        self.act("settle_many", 403, **body)
        self.actor(self.review)
        self.act("settle_many", 409, **{**body, "amount": 30101})
        self.act("settle_many", 400, **{**body, "lines": [lines[0], {**lines[1], "proof": ""}]})
        self.act("settle_many", 400, **{**body, "lines": [lines[0], {**lines[1], "proof": "AFTER-0"}]})
        self.change(lines[1]["ticket"], "hold")
        self.act("settle_many", 409, **body)
        self.change(lines[1]["ticket"], "resume")
        self.act("settle_many", 409, **body)
        self.sku.refresh_from_db()
        self.assertEqual(self.sku.stock, 6)
        self.assertEqual(Refund.objects.filter(state="pending").count(), 2)
        for line, item in zip(lines, queue().json()["rows"]):
            line["version"] = item["version"]
        nonce = uuid.uuid4()
        self.act("settle_many", nonce=nonce, **body)
        self.act("settle_many", nonce=nonce, **body)
        self.act("settle_many", 409, **body)
        self.sku.refresh_from_db()
        self.assertEqual(self.sku.stock, 7)
        self.assertEqual(Refund.objects.filter(state="settled").count(), 2)
        self.assertEqual(workflow.active().filter(step="confirm").count(), 2)
        self.assertEqual(queue().json()["queue"], 0)

    def test_partial_delivery_preserves_cost_and_fills_shortfall(self):
        b = self.plan()

        def buy(name, amount):
            p = self.act(
                "buy", id=b, index=0, supplier="面料组", number=name, deadline=old.DAY, amount=amount
            )["purchase"]
            self.act("buy_review", id=p, approve=True, note="审批原件")
            self.act("buy_post", id=p, proof="确认-" + name)
            return p

        p = buy("P-12", 1000)
        params = {
            "id": p,
            "count": 1,
            "spent": 49000,
            "last": "REC1",
            "proof": "停供确认回单",
            "note": "余量停供",
        }
        self.act("stop_supply", 400, **params)
        self.act("receive", id=b, index=0, ref="REC1", qty=10, paid=490, purchase=p)
        self.actor(self.member)
        self.act("stop_supply", 403, **params)
        self.actor(self.owner)
        self.act("stop_supply", 409, **{**params, "count": 0})
        self.act("stop_supply", **params)
        self.act("stop_supply", 409, **params)
        po = Purchase.objects.get(pk=p)
        self.assertEqual(po.note, "审批原件")
        self.assertEqual(po.closure["spent"], 49000)
        self.assertEqual(po.state, "short")
        new = (timezone.localdate() + timedelta(days=4)).isoformat()
        self.act("reschedule", id=b, before=old.DAY, deadline=new, note="工厂改交期")
        self.act("reschedule", 409, id=b, before=old.DAY, deadline=new, note="工厂改交期")
        self.assertIn(new, workflow.active().get(step="kit").body)
        new_p = buy("P-13", 805)
        self.assertEqual(str(Purchase.objects.get(pk=new_p).quantity), "13.100")
        self.act("receive", id=b, index=0, ref="REC2", qty=13.1, paid=805, purchase=new_p)
        batch = Batch.objects.get(pk=b)
        self.assertEqual(batch.state, "ready")
        self.assertEqual(batch.materials[0]["spent"], 129500)
        self.assertEqual(workflow.active().get().step, "start")

    def test_price_watch_subsidized_low_price(self):
        self.plan()
        doc = self.client.get("/api/export/price_template").content.decode("utf-8-sig").strip()
        doc += f"\n{old.DAY},{self.s.code},自营店,01,389,429,20,8"
        doc += f"\n{old.DAY},{self.s.code},直播分销,02,419,120,30,6"
        f = self.act("upload", **self.base, file=SimpleUploadedFile("渠道.csv", doc.encode()))["assets"][0]
        j = self.run_job("role-5-4", files=[f])
        rows = j.result["tables"][0]["rows"]
        self.assertIn("低于底价", rows[0][0])
        self.assertEqual(rows[0][-1], "247.05")
        self.assertIn("负贡献", rows[1][0])
        self.assertEqual(rows[1][-1], "-69.95")

    def test_request_receipt_and_work_detachment(self):
        key = uuid.uuid4()
        data = {**self.base, "title": "上新拍摄", "body": "请核对领型", "department": "studio"}
        ack = "/api/ack/" + str(key)
        self.assertFalse(self.client.get(ack).json()["found"])
        sent = self.act("work", nonce=key, **data)
        self.assertEqual(self.client.get(ack).json()["reply"], sent)
        self.assertEqual(self.act("work", nonce=key, **data), sent)
        self.assertEqual(Work.objects.filter(subject="manual").count(), 1)
        self.actor(self.member)
        self.assertEqual(self.client.get(ack).json(), {"found": False})
        self.actor(self.owner)

        def attached():
            return self.client.get(
                "/api/state", {"style": self.s.pk, "attached_work": sent["ticket"]}
            ).json()["attached_work"]

        self.assertTrue(attached())
        self.change(sent["ticket"], "cancel")
        self.assertFalse(attached())

    def test_retry_invalid_model_json_but_cap_attempts(self):
        from types import SimpleNamespace

        from ops.common import Problem

        broken = SimpleNamespace(returncode=0, stdout=b'{"body":"broken')
        good = SimpleNamespace(returncode=0, stdout=b'{"body":"ok"}')
        with (
            patch("ops.ai.token", return_value=None),
            patch("ops.ai.cli_path", return_value=__file__),
            patch("ops.ai.subprocess.run", side_effect=[broken, good, broken, broken]) as used,
        ):
            self.assertEqual(ai.infer("整理")["body"], "ok")
            self.assertEqual(used.call_count, 2)
            with self.assertRaises(Problem):
                ai.infer("整理")
            self.assertEqual(used.call_count, 4)

    def test_promotion_claim_cannot_reappear_in_draft(self):
        def result(body):
            return {"title": "新品", "body": body, "checks": [], "captions": []}

        with patch(
            "ops.ai.infer", side_effect=[result("现已开售"), result("限时开抢"), result("可了解立领款式。")]
        ):
            j = self.run_job("role-6-2", instruction="未确认营销授权，不能发送")
            self.assertNotIn("已开售", str(j.result))
        self.act("draft", 400, id=j.pk, title="活动", body="活动正式生效，立即领取优惠")
        self.act("draft", id=j.pk, title="待核对", body="活动时间与资格待核对。")

    def test_linked_reports_use_original_row_unless_a_search_is_supplied(self):
        self.stock()
        one = self.order()
        self.act(
            "order",
            sku=self.sku.pk,
            qty=1,
            ref="SO-01",
            line="D-02",
            fees=1,
            amount=420,
            channel="旗舰店",
            day=old.DAY,
        )

        def source(subject, pk):
            return workflow.active().get(subject=subject, ref=pk).pk

        ticket = source("sale", one)
        j = self.run_job("orders", work=ticket, options={"originRecord": {"sale": 12345}})
        self.assertEqual(j.result["tables"][0]["refs"], [["sale", one]])
        j = self.run_job("orders", work=ticket, options={"term": "SO-01"})
        self.assertEqual(len(j.result["tables"][0]["refs"]), 2)
        self.act("ship", id=one, step="ship", proof="运单123")
        target = self.act("refund", id=one, ref="A-1", qty=1, amount=100, reason="扣子")["refund"]
        self.act("refund", id=one, ref="A-10", qty=1, amount=110, reason="版型")
        claim = source("refund", target)
        j = self.run_job("returns", work=claim)
        self.assertEqual(j.result["tables"][0]["refs"], [["refund", target]])
        other = self.run_job("orders", work=claim)
        self.assertEqual(len(other.result["tables"][0]["refs"]), 2)
        batch = self.plan()
        po = self.act(
            "buy", id=batch, index=0, supplier="面料组", number="A-1", deadline=old.DAY, amount=1000
        )["purchase"]
        report = self.run_job("material", work=source("buy", po))
        self.assertEqual(report.result["tables"][1]["refs"], [["buy", po]])
