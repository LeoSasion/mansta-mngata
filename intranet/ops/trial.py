"""Reproducible, clearly synthetic store populated only in the loopback trial instance."""

import json
import os
import re
from datetime import timedelta
from random import Random

from django.conf import settings
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import transaction
from django.utils import timezone

from . import imports, production, trading
from .common import event, require, yuan
from .files import save_asset
from .models import Sale, Sku, Style

COLLECTION = [
    ("LH-02", "轻量绗缝短夹克", "银灰", 559, 429, 183, "短款，立体绗缝，立领拉链，侧插袋。"),
    ("YS-06", "廓形百褶连衣裙", "珍珠灰", 629, 499, 211, "收腰剪裁，百褶裙摆，短袖。"),
    (
        "YW-01",
        "云纹外套",
        "月白",
        499,
        399,
        176,
        "立领，三组手工盘扣，右侧下摆有云纹刺绣。样衣 M 码胸围 106 cm，后中长 87 cm。",
    ),
]


def require_trial():
    require(
        os.environ.get("MNGATA_TRIAL") == "1" and settings.RUNTIME.name == "trial",
        "岗位练习仅在试用库提供。",
        403,
    )


PRACTICE_SHOP = "跟单练习"


def drop_reference(ref, task, style, instruction):
    """An offline statement describes another lot, even with the same style code."""
    require_trial()
    require(os.environ.get("MNGATA_PRACTICE") == "1", "整款复盘只在本机岗位练习库提供。", 403)
    require(task == "action_plan" and style.code == "YW-01", "首单来源与款式或工具不一致。")
    require(
        isinstance(ref, str) and re.fullmatch(r"[0-9A-Z]{8}", ref) and ref in instruction,
        "请保留首单演练编号，再核对交付要求。",
    )
    return ref


def review_reference(code, task, style):
    """Save a routing hint for a reviewed fixture, never a department or a free-form instruction."""
    require_trial()
    require(os.environ.get("MNGATA_PRACTICE") == "1", "仅在本机岗位练习库复核。", 403)
    require(task == "reviews" and style.code == "YW-01", "复核来源与款式或工具不一致。")
    require(
        isinstance(code, str)
        and re.fullmatch(r"lot/[0-2]/[0-2]|order/MN-[A-Z0-9]{8}-[0-9]{3}/(?:S|M|L|XL)/[0-2]", code)
        and code != "lot/2/0" and "-000/" not in code,
        "请从有反馈的原单打开。",
    )
    return code


def practice_order(draft):
    """Read a code-only sales draft. We never trust client totals, stock, actor or prior approval."""
    require_trial()
    require(os.environ.get("MNGATA_PRACTICE") == "1", "仅限本机岗位练习库。", 403)
    match = isinstance(draft, str) and re.fullmatch(
        r"(MN-[A-Z0-9]{8}-[0-9]{3})/([0-3])/([1-9][0-9]{0,2})/([1-9][0-9]{0,7})"
        r"/([0-9]{1,6})/([0-9]{1,6})/([0-9]{1,6})", draft,
    )
    require(match, "跟单参数不完整，请从演示原单重新打开。")
    ref = match[1]
    index, qty, price, fee, ad, freight = map(int, match.groups()[1:])
    require(
        not ref.endswith("-000") and qty <= 240 and price * qty <= 9999999900
        and max(fee, ad, freight) <= 100000, "练习件数或金额超出范围。",
    )
    code = "YW-01-" + ("S", "M", "L", "XL")[index]
    sku = Sku.objects.select_related("style").filter(style__code="YW-01", code=code).first()
    require(sku, "练习款或尺码不存在。", 404)
    original = Sale.objects.filter(channel=PRACTICE_SHOP, ref=ref).first()
    fees = (fee + ad) * qty + freight
    if original:
        require(
            original.sku_id == sku.pk and original.qty == qty and original.amount == price * qty
            and original.fees == fees and original.line == "01" and original.source == "local",
            "原单已有不同明细，请到销售订单核对，不能再次锁库。", 409,
        )
    return {
        "ref": ref, "code": code, "sku": sku.pk, "qty": qty, "price": price,
        "fee": fee, "ad": ad, "freight": freight, "fees": fees,
        "available": sku.stock - sku.reserved, "floor": sku.style.floor, "sale": original.pk if original else None,
    }


def reserve_practice_order(draft):
    # Inside the normal request transaction, before workflow, audit and request receipt.
    o = practice_order(draft)
    require(not o["sale"], "该单已锁过库存，请按原单回查。", 409)
    return {
        "channel": PRACTICE_SHOP, "ref": o["ref"], "line": "01", "sku": o["sku"], "qty": o["qty"],
        "day": timezone.localdate().isoformat(), "amount": yuan(o["price"] * o["qty"]), "fees": yuan(o["fees"]),
    }


def exercises():
    """Return synthetic input and handoff metadata, never the expected answer or a user's draft."""
    from .ai import role_rows

    require_trial()
    text = (settings.BASE.parent / "case-checks.js").read_text(encoding="utf-8-sig")
    plans = {}
    for line in text.split("`")[1].splitlines():
        code, title, links, prompt, *_ = line.split("|")
        plans[code] = (title, links.split("/"), prompt)
    samples = {}
    for i, j, _, (name, source, a, b, rule, _, _) in role_rows():
        code = f"{i:02}-{j:02}"
        plan = plans.get(code)
        require(plan and plan[0] == name, "岗位练习与目录版本不符，请更新本机文件。", 409)
        samples[code] = {
            "key": f"role-{i}-{j}",
            "source": source,
            "values": [a, b],
            "rule": rule,
            "prompt": plan[2],
            "links": plan[1],
        }
    return samples


def validate_exercise(key, origin, style):
    """Persist a reference to an input; it is never a review or sign-off."""
    require_trial()
    require(isinstance(key, str) and re.fullmatch(r"[0-9]{2}-[0-9]{2}-[AB]", key), "请核对练习编号。")
    info = exercises().get(key[:5])
    require(style.code == "YW-01" and info and info["key"] == origin, "样本与当前款式或岗位不符。")
    return key


def exercise_sheet(key):
    """Small input files built from the same deterministic fixtures as a new trial."""
    from .analytics import BILL_FIELDS, PRICE_FIELDS
    from .campaign import FIELDS
    from .tabular import csv_bytes

    require_trial()
    require(re.fullmatch(r"[0-9]{2}-[0-9]{2}-[AB]", key), "请核对练习编号。")
    code, alternate = key[:5], key[-1] == "B"
    today = timezone.localdate()
    day = today.isoformat()
    if code in ("01-04", "01-08", "04-06"):
        previous = (today - timedelta(days=30)).isoformat()
        ad = 210 if alternate and code == "01-04" else 68
        rows = [
            FIELDS,
            [previous, "YW-01", "试用店", "秋冬", "立领外套", "客群 A", 1600, 85, 4, 280, 1556],
            [day, "YW-01", "试用店", "秋冬", "立领外套", "客群 A", 2100, 120, 5, ad * 5, 1945],
        ]
        if alternate and code in ("01-08", "04-06"):
            label = "直播引流" if code == "01-08" else "不同归因期"
            rows.append([day, "YW-01", label, "秋冬", "立领外套", "客群 A", 680, 96, 2, 150, 778])
    elif code in ("05-04", "05-08"):
        if code == "05-04":
            price = 389 if alternate else 409
        else:
            price = 359 if alternate else 409
        rows = [
            PRICE_FIELDS,
            [day, "YW-01", "试用分销", "已审基准", 409, 409, 20, 12],
            [day, "YW-01", "试用分销", "核价样本", price, price, 20, 12],
        ]
    elif code == "14-16":
        rows = [
            ["订单号", "明细号", "数量"],
            ["SIM-01", "SIM-01-1", 1],
            ["SIM-01", "SIM-01-2" if alternate else "SIM-01-1", 1],
        ]
    elif code in ("12-05", "12-07"):
        # Re-create the seed export, never copy actual user-entered sales into a sample.
        fixture = sample_docs(today)
        start = (today - timedelta(days=29)).isoformat()
        values = {}
        for o in fixture["sale"]["orders"]:
            line = o["items"][0]
            if line["sku_id"].startswith("YW-01-") and o["order_date"] >= start:
                values[o["so_id"]] = [o["shop_id"], o["so_id"], line["oi_id"], o["pay_amount"] - line["fees"]]
        for refund in fixture["refund"]["datas"]:
            line = refund["items"][0]
            if line["sku_id"].startswith("YW-01-") and refund["as_date"] >= start:
                ref = refund["so_id"]
                values.setdefault(ref, [refund["shop_id"], ref, line["oi_id"], 0])[3] -= refund["refund"]
        rows = [BILL_FIELDS, *values.values()]
        if alternate and code == "12-05":
            rows.append(rows[1].copy())
        elif alternate:
            rows[1][3] += 30
    else:
        require(False, "此任务没有练习表。", 404)
    return {"name": f"合成练习-{key}-{day}.csv", "csv": csv_bytes(rows).decode("utf-8-sig")}


def sample_docs(today):
    rng = Random(418)
    products, stock, orders, refunds = [], [], [], []
    for i, (code, name, color, price, floor, cost, _) in enumerate(COLLECTION):
        for j, size in enumerate(["S", "M", "L", "XL"]):
            sku = f"{code}-{size}"
            products.append(
                {
                    "sku_id": sku,
                    "i_id": code,
                    "name": name,
                    "color": color,
                    "size": size,
                    "sale_price": price,
                    "cost_price": cost,
                }
            )
            stock.append({"sku_id": sku, "qty": [11, 9, 26, 17][j] + i, "order_lock": 0, "cost_price": cost})
        for n in range(42):
            date = (today - timedelta(days=n)).isoformat()
            for _ in range(rng.randint(1, 5 + i * 2)):
                shop = rng.choice(["天猫 · 试用店", "抖音 · 试用店", "线下 · 试用店"])
                ref = f"T-{len(orders) + 1:05d}"
                sku = code + "-" + rng.choice(["S", "M", "M", "M", "L", "L", "XL"])
                qty = rng.choice([1, 1, 1, 1, 2])
                amount = rng.choice([floor, floor + 20, price])
                line = {
                    "oi_id": ref + "-1",
                    "sku_id": sku,
                    "qty": qty,
                    "amount": qty * price,
                    "cost_price": cost,
                    "fees": 12 + qty * 18,
                }
                orders.append(
                    {
                        "shop_id": shop,
                        "so_id": ref,
                        "order_date": date,
                        "status": "Sent",
                        "items": [line],
                        "free_amount": qty * (price - amount),
                        "pay_amount": amount * qty,
                        "freight": 0,
                    }
                )
                if n >= 6 and rng.random() < 0.16:
                    refunds.append(
                        {
                            "shop_id": shop,
                            "so_id": ref,
                            "as_id": "AS-" + ref,
                            "as_date": (today - timedelta(days=n - 5)).isoformat(),
                            "status": "Confirmed",
                            "question_type": rng.choice(
                                ["尺码偏小", "袖长不符", "下摆色差", "盘扣松动" if i == 2 else "面料手感"]
                            ),
                            "refund": amount,
                            "payment": 0,
                            "freight": 0,
                            "items": [
                                {
                                    "oi_id": ref + "-1",
                                    "sku_id": sku,
                                    "qty": 1,
                                    "amount": amount,
                                    "r_qty": 1,
                                    "defective_qty": 0,
                                }
                            ],
                        }
                    )
    return {
        "product": {"datas": products},
        "stock": {"inventorys": stock},
        "sale": {"orders": orders},
        "refund": {"datas": refunds},
    }


@transaction.atomic
def seed(user):
    require(
        os.environ.get("MNGATA_TRIAL") == "1"
        and settings.RUNTIME.name == "trial"
        and not Style.objects.exists(),
        "仅可初始化独立试用库。",
    )
    today = timezone.localdate()
    for kind, doc in sample_docs(today).items():
        f = SimpleUploadedFile(f"合成演练-{kind}.json", json.dumps(doc, ensure_ascii=False).encode())
        result = imports.preview(user, kind, f)
        require(result["plan"], "试用单据验证未通过。")
        imports.commit(user, {"id": result["plan"]})
    from . import launch, workflow

    for code, _name, _color, _price, floor, cost, spec in COLLECTION:
        s = Style.objects.get(code=code)
        s.season = "秋冬 · 试用系列"
        s.spec = spec
        s.target = 240
        s.floor = floor * 100
        workflow.style(user, s)
        s.labor = (cost - 108) * 100
        s.materials = [{"name": "主面料", "unit": "米", "usage": "2", "price": 5000, "waste": 800}]
        s.save()
        production.sample(
            user,
            {
                "style": s.pk,
                "revision": s.revision,
                "approve": True,
                "note": "合成演练，实物和定价以正式档案为准。",
            },
        )
        s.refresh_from_db()
        workflow.style(user, s, "合成样衣已封样")
    s = Style.objects.get(code="YW-01")
    img = (settings.BASE.parent / "docs" / "stage.webp").read_bytes()
    save_asset(user, s, "云纹外套-原图.webp", "image/webp", "original", img)
    sku = s.skus.get(size="S")
    b = production.plan(
        user,
        {
            "style": s.pk,
            "revision": 1,
            "sku": sku.pk,
            "number": "TEST-01",
            "qty": 20,
            "deadline": (today + timedelta(days=2)).isoformat(),
            "vendor": "试用一组",
        },
    )["batch"]
    batch = production.Batch.objects.get(pk=b)
    workflow.after(user, "plan", {}, {"batch": b})

    def record(message):
        batch.refresh_from_db()
        workflow.batch(user, batch, message)

    production.receive(user, {"id": b, "index": 0, "qty": "43.2", "paid": "2160", "ref": "T-IN-001"})
    record("到料 T-IN-001")
    production.batch_step(user, {"id": b, "step": "start", "note": "试用样衣首件通过"})
    record("首件确认")
    production.batch_step(user, {"id": b, "step": "inspect", "labor": 68, "note": "试用批次完工"})
    record("试用批次完工")
    production.inspect(
        user,
        {
            "id": b,
            "state": "inspection",
            "good": 17,
            "rework": 3,
            "scrap": 0,
            "note": "盘扣偏移，返修后复检。",
        },
    )
    record("合格 17 件 · 返修 3 件")
    trading.order(
        user,
        {
            "sku": sku.pk,
            "day": today,
            "qty": 2,
            "amount": 838,
            "fees": 50,
            "channel": "线下 · 试用店",
            "ref": "T-LOCAL-01",
        },
    )
    workflow.initialize(user)
    launch.start(
        user,
        {
            "style": s.pk,
            "revision": s.revision,
            "channel": "秋冬新品 · 试用店",
            "deadline": (today + timedelta(days=5)).isoformat(),
            "lines": [{"sku": x.pk, "qty": 10} for x in s.skus.all()],
        },
    )
    event(user, None, "试用数据", "独立合成样本，不代表聚水潭商家真实业绩。")


def archive(today):
    """Re-create the source fixtures without copying any subsequent user business data."""
    import io
    import zipfile

    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_DEFLATED) as zip_file:
        for n, (kind, content) in enumerate(sample_docs(today).items(), 1):
            marked = {"sample_origin": "MNGATA_TRIAL", **content}
            zip_file.writestr(f"0{n}-模拟-{kind}.json", json.dumps(marked, ensure_ascii=False, indent=2))
        zip_file.writestr(
            "说明.txt",
            f"截至 {today} 的 42 天合成演练数据，按聚水潭字段组织。不是聚水潭商家真实记录。"
            "文件顺序为商品、库存快照、历史销售、历史售后。试用库初始化时已经装入这四份数据，"
            "另外登记了待复检批次和待发货订单。正式库不接收带试用标记的文件。",
        )
    return out.getvalue()
