import io
import json
import uuid
import zipfile
from datetime import date
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase
from django.utils import timezone
from ops.files import image_bytes
from ops.models import (
    ImportPlan,
    Job,
    Movement,
    Sale,
    Sku,
    Style,
)
from ops.report import report
from PIL import Image

User = get_user_model()
DAY = timezone.localdate().isoformat()
STYLE = {
    "name": "云纹外套",
    "code": "W001",
    "price": "499",
    "floor": "399",
    "labor": 50,
    "lead_days": 14,
    "safety_days": 3,
    "target": 100,
    "spec": "月白立领，盘扣，云纹刺绣",
    "variants": [{"code": "W001-M", "color": "月白", "size": "M"}],
    "materials": [{"name": "面料", "unit": "米", "usage": "2.2", "waste": 5, "price": 45}],
}


class TestOps(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.owner = User.objects.create_user(username="owner", is_staff=True, is_superuser=True)
        cls.member = User.objects.create_user(username="member")

    def setUp(self):
        self.client.force_login(self.owner)

    def act(self, endpoint, expected=200, nonce=None, file=None, **d):
        args = {"HTTP_X_REQUEST_ID": str(nonce or uuid.uuid4())}
        p = f"/api/act/{endpoint}"
        if file:
            res = self.client.post(p, {"payload": json.dumps(d), "file": file}, **args)
        else:
            res = self.client.post(p, json.dumps(d), content_type="application/json", **args)
        self.assertEqual(res.status_code, expected, res.content[:300].decode(errors="replace"))
        return res.json()

    def create(self):
        pk = self.act("save", **STYLE)["style"]
        self.s = Style.objects.get(pk=pk)
        self.sku = self.s.skus.get()
        return {"style": pk, "revision": 1}

    def test_chain(self):
        base = self.create()
        self.assertEqual(self.client.get("/api/state").json()["style"]["cost"], 15395)
        self.act("sample", **base, approve=True, note="通过")
        pk = self.act("plan", **base, sku=self.sku.pk, number="TEST-01", deadline=DAY, qty=10, vendor="一组")[
            "batch"
        ]
        self.act("batch", 409, id=pk, step="start", note="物料未齐")
        self.act("receive", id=pk, index=0, qty="20", paid="900", ref="001")
        self.act("receive", 409, id=pk, index=0, qty="3.1", paid="139.5", ref="001")
        self.act("receive", id=pk, index=0, qty="3.1", paid="139.5", ref="002")
        self.act("batch", id=pk, step="start", note="首件合格")
        self.act("batch", id=pk, step="inspect", labor=50, note="全批完工")
        self.act("inspect", 400, id=pk, state="inspection", good=10, rework=1, scrap=0, note="不平")
        self.act("inspect", id=pk, state="inspection", good=8, rework=2, scrap=0, note="盘扣")
        self.act("inspect", 409, id=pk, state="rework", good=1, rework=0, scrap=1, note="尚未送检")
        self.act("checkpoint", id=pk, kind="repaired", note="返修结束，申请复检", ref="QC-A")
        self.act("inspect", id=pk, state="rework", good=1, rework=0, scrap=1, note="复验")
        self.act("inspect", 409, id=pk, state="rework", good=1, rework=0, scrap=0, note="重复")
        self.sku.refresh_from_db()
        self.assertEqual((self.sku.stock, self.sku.value), (9, 9 * 15395))
        blob = image_bytes(Image.new("RGB", (100, 80), "white"))
        pic = self.act("upload", **base, file=SimpleUploadedFile("主图.png", blob))["assets"][0]
        draft = dict(**base, channel="门店", title="白外套", body="盘扣", fee=5, shipping=9, assets=[pic])
        self.act("listing", 400, **draft, price=389)
        self.act("listing", 400, **{**draft, "body": "100%防水"}, price=399)
        item = self.act("listing", **draft, price=399)["listing"]
        self.assertEqual(self.client.get(f"/api/package/{item}").status_code, 403)
        self.act("review", id=item, note="纸样核对", approve=True)
        with zipfile.ZipFile(io.BytesIO(self.client.get(f"/api/package/{item}").content)) as z:
            self.assertEqual(len(z.namelist()), 3)
        self.act("posted", id=item, ref="外部商品号001")
        order = {
            "sku": self.sku.pk,
            "qty": 3,
            "ref": "U-987",
            "day": DAY,
            "amount": 1197,
            "fees": 21,
            "channel": "门店",
        }
        nonce = uuid.uuid4()
        result = self.act("order", nonce=nonce, **order)
        self.assertEqual(result, self.act("order", nonce=nonce, **order))
        self.act("order", 409, nonce=nonce, **{**order, "amount": 1200})
        self.act("order", 400, **{**order, "qty": 7, "ref": "U-988", "amount": 2793})
        sale = result["sale"]
        self.assertEqual(report(self.s)["total"]["available"], 6)
        self.act("ship", id=sale, step="ship", proof="流水01", batch=pk)
        self.assertEqual(Sale.objects.get(pk=sale).batch_id, pk)
        self.act("ship", 409, id=sale, step="ship", proof="流水01")
        refund = self.act("refund", id=sale, ref="R-003", qty=1, amount=399, reason="尺码")["refund"]
        self.act("refund", 400, id=sale, ref="R-004", qty=1, amount=800, reason="超额")
        self.act("settle", 409, id=refund, good=1, approve=True, proof="缺验货")
        self.act("receive_return", id=refund, qty=1, good=1, note="签收完好", proof="RF-Q-001")
        self.act("settle", 400, id=refund, good=2, approve=True, proof="已退")
        self.act("settle", id=refund, good=1, approve=True, proof="已退")
        t = report(self.s)["total"]
        self.assertEqual((t["stock"], t["reserved"], t["value"]), (7, 0, 7 * 15395))
        self.assertEqual(t["contribution"], 119700 - 39900 - 2100 - 15395 * 2)
        for kind in ["sale", "stock", "daily", "refund", "movement"]:
            data = self.client.get("/api/export/" + kind).content
            self.assertGreater(len(data), 50)
        self.assertEqual(self.client.get("/api/state").json()["report"]["total"], t)

    def sample(self, kind, name=None, code=200):
        path = settings.BASE / "samples" / (name or f"test-{kind}.json")
        return self.act("preview", code, file=SimpleUploadedFile(path.name, path.read_bytes()), kind=kind)

    @patch.dict("os.environ", {"MNGATA_TRIAL": "1"})
    def test_jst(self):
        for kind in ["product", "stock", "sale", "refund"]:
            d = self.sample(kind, "test-product.csv" if kind == "product" else None)
            self.assertTrue(d["plan"], d)
            self.assertEqual(d["rows"][0]["row"], 2 if kind == "product" else 1)
            if kind == "sale":
                self.assertEqual(d["summary"], {"post": 3, "error": 0, "skip": 1, "total": 214500})
                self.assertFalse(Sale.objects.exists())
            self.act("commit", id=d["plan"])
            self.act("commit", 409, id=d["plan"])
        self.assertFalse(self.sample("sale")["plan"])
        self.sample("stock", code=409)
        t = report(None, date(2026, 10, 30), 30)["total"]
        self.assertEqual((t["stock"], t["reserved"], t["value"]), (55, 3, 55 * 18600))
        self.assertEqual((t["net"], t["contribution"]), (174600, 100200))
        sample = self.sample("product", "official-product.json")
        self.assertEqual(sample["summary"]["post"], 1)
        self.assertNotIn("receiver", str(list(ImportPlan.objects.values_list("rows", flat=True))))

    @patch.dict("os.environ", {"MNGATA_TRIAL": "0"})
    def test_examples_are_trial_only(self):
        for kind in ["product", "stock", "sale", "refund"]:
            self.sample(kind, "test-product.csv" if kind == "product" else None, 400)
        self.sample("product", "official-product.json", 400)
        self.assertEqual(ImportPlan.objects.count(), 0)

    def test_snapshot_changed(self):
        self.create()
        d = self.act(
            "preview",
            kind="stock",
            file=SimpleUploadedFile("x.csv", "SKU,库存数,成本价\nW001-M,40,12".encode()),
        )
        self.assertEqual(Movement.objects.count(), 0)
        self.act("adjust", sku=self.sku.pk, before=0, before_value=0, qty=20, cost=15, ref="01", note="盘点")
        self.act("commit", 409, id=d["plan"])
        self.assertEqual(Sku.objects.get().stock, 20)

    def test_roles_and_queue(self):
        b = self.create()
        self.assertEqual(len(self.client.get("/api/catalog").json()["tasks"]), 155)
        self.client.force_login(self.member)
        self.act("sample", 403, **b, approve=True, note="越权")
        self.act("member", 403, role="admin")
        j = self.act("start", **b, task="role-1-2", instruction="今日活动")["job"]
        self.assertEqual(Job.objects.get(pk=j).status, "queued")
        self.client.logout()
        for url in ["/api/state", f"/api/job/{j}", "/api/file/1", "/api/catalog", "/api/export/sale"]:
            self.assertEqual(self.client.get(url).status_code, 401)
        c = Client(enforce_csrf_checks=True)
        self.assertEqual(c.post("/api/act/save", data="{}", content_type="application/json").status_code, 403)

    def test_recording_and_roles(self):
        from ops.models import Batch

        base = self.create()
        self.act("adjust", sku=self.sku.pk, qty=8, before=0, before_value=0, cost=123, ref="A", note="期初")
        o = self.act("order", sku=self.sku.pk, qty=5, ref="M-998", day=DAY, amount=1995, channel="线下")[
            "sale"
        ]
        self.act(
            "adjust",
            409,
            sku=self.sku.pk,
            qty=4,
            cost=100,
            before=8,
            before_value=98400,
            ref="B",
            note="差额",
        )
        self.act("ship", id=o, step="cancel", proof="取消订单")
        self.assertEqual((Sku.objects.get().stock, Sku.objects.get().reserved), (8, 0))
        self.act("sample", **base, approve=True, note="通过")
        pk = self.act("plan", **base, sku=self.sku.pk, number="小批", deadline=DAY, qty=4, vendor="本厂")[
            "batch"
        ]
        self.act("save", 400, **base, **{**STYLE, "variants": []})
        self.act("batch", id=pk, step="cancel", note="暂停")
        self.assertEqual(Batch.objects.get(pk=pk).state, "cancelled")
        self.act("save", **base, **{**STYLE, "variants": []})
        self.assertFalse(Style.objects.get().approved)
        self.act("sample", 409, **base, approve=True, note="旧版")

    def test_receipt_retry_and_correction(self):
        self.create()
        upload = (
            "店铺编号,线上订单号,SKU,日期,订单状态,数量,分摊后实收,收件人姓名,收件人手机\n"
            "线上,ORD003,W001-M,2024-01-01,已发货,2,955.10,样例姓名,13500000000\n"
        )
        x = self.act("preview", kind="sale", file=SimpleUploadedFile("orders.csv", upload.encode("gb18030")))
        self.assertIsNotNone(x["plan"])
        posted = ImportPlan.objects.get()
        self.assertNotIn("样例姓名", str(posted.rows))
        self.assertNotIn("13500000000", str(posted.rows))
        self.act("commit", id=x["plan"])
        self.assertIsNone(report(None, date(2024, 1, 2))["total"]["contribution"])
        pk = Sale.objects.get().pk
        self.act("cost", id=pk, proof="CT003", cost=431)
        self.act("cost", 409, id=pk, proof="CT003", cost=431)
        self.assertEqual(report(None, date(2024, 1, 2))["total"]["contribution"], 52410)
        self.assertFalse(Movement.objects.exists())

    def test_imported_status_and_excel(self):
        import openpyxl

        w = openpyxl.Workbook()
        w.active.append(["商品编码", "款式编码", "商品名称", "颜色", "尺码", "销售价", "成本价"])
        w.active.append(["000123", "001", "羊毛衫", "白", "M", 600, 240])
        f = io.BytesIO()
        w.save(f)
        p = self.act("preview", kind="product", file=SimpleUploadedFile("sku.xlsx", f.getvalue()))
        self.act("commit", id=p["plan"])
        self.assertEqual(Sku.objects.get().code, "000123")
        for obj in [[], "not json", {"data": []}]:
            self.act(
                "preview",
                400,
                kind="stock",
                file=SimpleUploadedFile(
                    "e.json", json.dumps(obj).encode() if not isinstance(obj, str) else obj.encode()
                ),
            )
        p = self.act(
            "preview",
            kind="stock",
            file=SimpleUploadedFile(
                "e.csv", ("商品编码,库存数,成本价\n000123,4,245\n000123,5,245\n").encode()
            ),
        )
        self.assertEqual(p["summary"]["error"], 1)
        self.assertIsNone(p["plan"])
        self.assertEqual(Sku.objects.get().stock, 0)

    def test_ai_review_version_and_public_context(self):
        b = self.create()
        pk = self.act("start", **b, task="detail")["job"]
        job = Job.objects.get(pk=pk)
        self.assertNotIn("最低到手价元", job.context)
        self.assertNotIn("计划成本元", job.context)
        self.assertNotIn("分码前30行", job.context)
        self.assertNotIn("可售", job.context)
        job.status = "done"
        job.result = {"title": "白外套", "body": "立领"}
        job.save()
        self.act("draft", id=pk, title="外套", body="立领盘扣", edit_version=0)
        self.act("assess", 409, id=pk, approve=True, note="旧稿", edit_version=0)
        self.act("assess", id=pk, approve=True, note="核对工艺", edit_version=1)
        job.refresh_from_db()
        self.assertEqual(job.result["original"]["body"], "立领")
        self.assertEqual(job.result["body"], "立领盘扣")
        self.assertEqual(job.status, "accepted")
        self.act("draft", 409, id=pk, title="覆盖", body="不可修改", edit_version=1)

    def test_file_restrictions_and_draft_upload(self):
        from ops.models import Asset

        f = SimpleUploadedFile("sample.txt", "样衣单".encode())
        self.act("save", file=f, **STYLE)
        self.assertEqual(Asset.objects.count(), 1)
        a = Asset.objects.get()
        self.assertEqual(self.client.get(f"/api/file/{a.pk}").content.decode(), "样衣单")
        self.act("upload", 400, style=a.style_id, file=SimpleUploadedFile("source.html", b"<h1>error</h1>"))
        self.act("upload", 400, style=a.style_id, file=SimpleUploadedFile("source.png", b"not a png"))
        self.assertEqual(self.client.get("/ui/settings.py").status_code, 404)
        self.assertEqual(self.client.get("/ui/unknown").status_code, 404)

    def test_change_password_preserves_spaces(self):
        import secrets

        original = " " + secrets.token_urlsafe(18) + " "
        replacement = secrets.token_urlsafe(18)
        self.owner.set_password(original)
        self.owner.save(update_fields=["password"])
        self.client.force_login(self.owner)
        self.act("password", 400, old=original.strip(), password=replacement)
        self.act("password", old=original, password=replacement)
        self.assertEqual(self.client.get("/api/session").json()["user"]["id"], self.owner.pk)
        self.owner.refresh_from_db()
        self.assertTrue(self.owner.check_password(replacement))

    def test_first_user_and_members(self):
        import secrets

        p = secrets.token_urlsafe(18)
        self.client.logout()
        res = self.client.post(
            "/api/auth/setup", {"username": "owner2", "password": p}, content_type="application/json"
        )
        self.assertEqual(res.status_code, 409)
        self.client.force_login(self.owner)
        self.act("member", username="audit", password=p, role="review")
        u = User.objects.get(username="audit")
        self.assertTrue(u.is_staff)
        c = Client()
        self.assertTrue(c.login(username="audit", password=p))
        self.act("member", id=u.id, role="review", active=False)
        self.assertEqual(c.get("/api/state").status_code, 401)
        self.act("member", 400, id=self.owner.id, role="member", active=False)

    def test_network_permissions(self):
        from unittest.mock import patch

        from ops import network

        self.assertFalse(network.private_ipv4("0.0.0.0"))
        self.assertFalse(network.private_ipv4("8.8.8.8"))
        self.assertTrue(network.private_ipv4("192.168.42.19"))
        with (
            patch.object(network, "application", object()),
            patch.object(network, "available", return_value=["192.168.42.19"]),
        ):
            self.act("network", 400, action="enable", address="192.168.42.99")
            r = self.client.get("/api/network", REMOTE_ADDR="192.168.42.25")
            self.assertEqual(r.status_code, 403)
            self.client.force_login(self.member)
            self.assertEqual(self.client.get("/api/network").status_code, 403)
            self.act("connect", 403)

    def test_no_cross_product_photos(self):
        base = self.create()
        img = SimpleUploadedFile("coat.png", image_bytes(Image.new("RGB", (20, 30))))
        photo = self.act("upload", file=img, **base)["assets"][0]
        other = self.act(
            "save", **{**STYLE, "code": "M09", "variants": [{"code": "M09-S", "size": "S", "color": "白"}]}
        )
        self.act(
            "start",
            400,
            style=other["style"],
            revision=1,
            task="photo",
            files=[photo],
            options={"ratio": "1:1", "rooms": ["white"]},
        )
        self.assertFalse(Job.objects.exists())
        self.act("start", 400, **base, task="qa")
        self.act("start", 400, **base, task="video", files=[photo], instruction="行1\n行2")

    def test_public_copy_stays_separate_from_internal_prices(self):
        from unittest.mock import patch

        from ops import jobs

        base = self.create()
        self.act("start", **base, task="detail")
        with patch(
            "ops.ai.infer",
            return_value={"title": "衣服", "body": "内部底价399元", "checks": [], "captions": []},
        ):
            jobs.run_next()
        job = Job.objects.get()
        self.assertEqual(job.status, "failed")
        self.assertNotIn("399", str(job.result))
        self.assertIn("阻止", job.result["error"])

    def test_sales_import_reconciles_split_payment(self):
        self.create()
        self.act("variant", style=self.s.pk, revision=1, code="W001-L", size="L", color="月白")
        doc = {
            "data": {
                "orders": [
                    {
                        "so_id": "SUM-1",
                        "shop_id": "旗舰店",
                        "order_date": DAY,
                        "status": "Sent",
                        "pay": [{"amount": "600.02"}, {"amount": "100"}],
                        "freight": 10,
                        "free_amount": 100,
                        "items": [
                            {"sku_id": "W001-M", "qty": 1, "amount": 399, "cost_price": 100},
                            {"sku_id": "W001-L", "qty": 2, "amount": 798, "cost_price": 100},
                        ],
                    }
                ]
            }
        }
        p = self.act(
            "preview", kind="sale", file=SimpleUploadedFile("response.json", json.dumps(doc).encode())
        )
        self.assertEqual(p["summary"]["total"], 69002)
        self.act("commit", id=p["plan"])
        r = report(self.s)["total"]
        self.assertEqual((r["orders"], r["sold"], r["contribution"]), (1, 3, 39002))
        self.assertFalse(Movement.objects.exists())

    def test_sealed_style_changes_require_a_new_release(self):
        from ops.models import Listing

        base = self.create()
        self.act("sample", **base, approve=True, note="实测定稿")
        self.act("adjust", sku=self.sku.pk, before=0, before_value=0, qty=2, cost=153, ref="A", note="实盘")
        pic = self.act(
            "upload", **base, file=SimpleUploadedFile("商品.jpg", image_bytes(Image.new("RGB", (30, 40))))
        )["assets"][0]
        pk = self.act("start", **base, task="detail")["job"]
        Job.objects.filter(pk=pk).update(
            status="done", result={"title": "白外套", "body": "盘扣", "assets": []}
        )
        doc = dict(
            **base, channel="门店", title="白外套", body="盘扣", price=410, assets=[pic], source_job=pk
        )
        self.act("listing", 404, **doc)
        self.act("assess", id=pk, approve=True, note="核对盘扣")
        lid = self.act("listing", **doc)["listing"]
        self.act("review", id=lid, approve=True, note="通过")
        self.assertEqual(Listing.objects.get(pk=lid).sku_ids, [self.sku.pk])
        self.assertEqual(self.client.get(f"/api/package/{lid}").status_code, 200)
        f = SimpleUploadedFile(
            "sku.csv", "款号,商品编码,商品名称,颜色,尺码\nW001,W001-L,白外套,月白,L".encode()
        )
        plan = self.act("preview", kind="product", file=f)
        self.assertFalse(plan["plan"])
        self.act("variant", **base, code="W001-L", color="月白", size="L")
        versions = self.client.get(f"/api/versions/{self.s.pk}").json()
        old = versions["archive"][0]["definition"]
        self.assertEqual((old["sample_note"], old["cost"], len(old["variants"])), ("实测定稿", 15395, 1))
        self.assertEqual(versions["current"]["revision"], 2)
        self.assertFalse(versions["current"]["approved"])
        self.assertEqual(len(versions["current"]["variants"]), 2)
        self.assertEqual(self.client.get(f"/api/package/{lid}").status_code, 403)
        self.act("listing", 409, **doc)
        self.act("sample", style=self.s.pk, revision=2, approve=True, note="L 码通过")
        self.act("listing", 404, **{**doc, "revision": 2})
        self.assertEqual(self.client.get("/api/state").json()["assets"][0]["revision"], 1)

    def test_sales_and_returns_are_reachable_beyond_page_one(self):
        from ops.models import Refund

        self.create()
        Sale.objects.bulk_create(
            [
                Sale(
                    channel="线上",
                    sku=self.sku,
                    ref=f"S-{i}",
                    line="1",
                    amount=39900,
                    qty=1,
                    cost=13000,
                    day=DAY,
                    state="shipped",
                )
                for i in range(115)
            ]
        )
        Refund.objects.bulk_create(
            [
                Refund(sale=s, ref="R-" + s.ref, qty=1, amount=39900, reason="尺码", state="settled")
                for s in Sale.objects.order_by("pk")[:61]
            ]
        )
        self.act("adjust", sku=self.sku.pk, before=0, before_value=0, qty=2, cost=153, ref="A", note="实盘")
        self.act("order", sku=self.sku.pk, qty=2, ref="PENDING", day=DAY, amount=798, channel="线上")
        first = self.client.get("/api/state").json()
        last = self.client.get("/api/state?order_page=3&refund_page=2").json()
        self.assertEqual((first["order_info"]["count"], last["order_info"]["pages"]), (116, 3))
        self.assertEqual((len(last["sales"]), len(last["refunds"])), (16, 11))
        self.assertEqual(first["sales"][0]["ref"], "PENDING")
        filtered = self.client.get("/api/state?q=S-114").json()
        self.assertEqual((len(filtered["sales"]), filtered["waiting"]), (1, 1))
        self.assertEqual(filtered["pendingSales"][0]["ref"], "PENDING")

    def test_size_run_handoff_and_rollback(self):
        from openpyxl import load_workbook
        from ops.models import Batch

        ref = self.create()
        second = self.act("variant", **ref, code="W001-S", color="月白", size="S")["sku"]
        self.act("sample", **ref, approve=True, note="封样")
        payload = dict(**ref, vendor="样衣组", number="AW-11", deadline=DAY)
        a = {"sku": self.sku.pk, "qty": 9, "available": 0, "incoming": 0}
        b = {"sku": second, "qty": 6, "available": 0, "incoming": 0}
        self.act("plan_many", 400, **payload, lines=[a, a])
        self.act("plan_many", 409, **payload, lines=[a, {**b, "available": 16}])
        self.assertFalse(Batch.objects.exists())
        out = self.act("plan_many", **payload, lines=[a, b])
        self.assertEqual(len(out["batches"]), 2)
        self.act("plan_many", 409, **payload, lines=[a, b])
        self.act("plan_many", 409, **{**payload, "number": "AW-12"}, lines=[a, b])
        self.assertEqual(Batch.objects.count(), 2)

        def read():
            res = self.client.get("/api/production/" + str(out["batch"]))
            self.assertEqual(res.status_code, 200)
            return load_workbook(io.BytesIO(res.content))

        book = read()
        self.assertEqual(book.sheetnames, ["生产通知单", "分批用料"])
        self.assertEqual(book.worksheets[0]["E7"].value, 15)
        self.assertAlmostEqual(book.worksheets[1]["F8"].value, 34.65)
        for sheet in book:
            for cells in sheet:
                for cell in cells:
                    self.assertNotEqual(cell.data_type, "f")
                    self.assertNotIn("底价", str(cell.value))
        for n in out["batches"]:
            self.act("batch", id=n, step="cancel", note="修订")
        self.act("save", **ref, **{**STYLE, "variants": [], "spec": "改用新面料"})
        archived = read().worksheets[0]
        self.assertEqual(archived["A9"].value, STYLE["spec"])
        self.assertEqual(archived["E7"].value, 0)

    def test_multistyle_handoffs(self):
        self.create()
        marker = self.client.get("/api/changes").json()
        self.act("adjust", sku=self.sku.pk, before=0, before_value=0, qty=6, cost=200, ref="A", note="实盘")
        obj = self.act("order", sku=self.sku.pk, qty=2, ref="SO-1", day=DAY, amount=998, channel="门店")[
            "sale"
        ]
        self.act(
            "save", **{**STYLE, "code": "SS-2", "variants": [{"code": "SS2-M", "color": "雾", "size": "M"}]}
        )
        queue = self.client.get("/api/queues").json()
        self.assertEqual(len(queue["rows"]), 2)
        self.assertGreater(queue["marker"]["event"], marker["event"])
        self.assertEqual([i["page"] for i in queue["rows"][0]["items"]], ["style", "stock"])
        self.act("ship", id=obj, step="cancel", proof="客户申请取消")
        self.assertEqual(sum(r["count"] for r in self.client.get("/api/queues").json()["rows"]), 2)
