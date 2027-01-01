"""Column contracts for non-ERP checks, with intentionally contrasting synthetic cases."""

from datetime import timedelta

from .platform_data import DATE_FORMAT

CONTACT = "对象代号 授权用途 授权凭证 授权到期 已退订 最近触达 最小间隔小时"
SLOTS = "事项编号 日程资源 开始时间 结束时间"
FIELDS = {
    "01.01": "店铺 活动 款号 资质齐全 报名截止 可用件数 要求件数 报名价 最低价",
    "01.02": "方案编号 标价 活动直减 满减门槛 券额 可叠加 最低到手",
    "01.05": "渠道 推广位 线上商品 成交价 佣金率百分比 佣金上限百分比 证据编号",
    "01.09": "店铺 文件名 宽像素 高像素 目标宽 目标高 素材版本 确认版本 授权凭证",
    "01.10": SLOTS + " 预计交付 可用件数 目标件数 可改档",
    "02.03": "形象编号 形象授权 声音授权 到期日 训练素材组 接管人代号 接管演练 紧急停播演练",
    "02.04": "直播场次 商品编号 审核通过 链接已核对 可用件数 计划件数 讲解价 最低价",
    "02.06": "商品编号 现行版本 编辑基线 原卖点 新卖点 证据编号 字数上限",
    "03.08": "地区 发布时间 日期 最低温 最高温 天气",
    "07.01": SLOTS + " 成片编号 授权凭证 人工审核",
    "08.01": "群名 群主代号 建群授权 预计人数 容量 入群方式",
    "08.02": CONTACT + " 主动意愿",
    "08.04": SLOTS + " 渠道 素材编号 授权凭证 可见范围 人工审核",
    "08.06": CONTACT + " 签收时间 签收凭证",
    "09.05": CONTACT + " 优惠凭证 活动有效至",
    "12.02": "钱包编号 可用余额 近七天消耗 预警天数 目标天数 剩余预算",
    "12.03": "提现申请号 店铺 结算主体 申请主体 余额 冻结额 已申请未结 本次申请 限额 审批依据",
    "12.04": "商家代号 账期 流水号 记账日期 收入 支出 手续费 内部净额",
    "13.02": SLOTS + " 候选人代号 同意邀约 岗位",
    "14.15": "来源 请求号 业务对象 回执请求号 回执对象 回执号 终态",
}
FIELDS = {k: v.split() for k, v in FIELDS.items()}


def synthetic(s, code, now):
    ts = lambda h: (now + timedelta(hours=h)).strftime(DATE_FORMAT)
    dt = lambda d: (now + timedelta(days=d)).date().isoformat()

    def slot(i, who, start, duration=1):
        return (f"SIM-E{i}", who, ts(start), ts(start + duration))

    def user(i, use, recent="无", stop="否"):
        return (f"SIM-C{i}", use, f"SIM-OPT{i}", ts(200), stop, recent, 72)

    # Stable day-specific IDs keep a replay of the same campaign on the same request.
    def campaign(i, days):
        start = (now + timedelta(days=days)).replace(hour=10, minute=0)
        return (
            f"SIM-AD-{start:%Y%m%d}-{i}",
            "模拟店",
            start.strftime(DATE_FORMAT),
            (start + timedelta(hours=24)).strftime(DATE_FORMAT),
        )

    p = max(100, s.floor // 100)
    examples = {
        "01.01": [
            ("模拟店", "A1", s.code, "是", ts(24), 52, 30, p + 10, p),
            ("模拟店", "A2", s.code, "否", ts(-1), 9, 20, p - 5, p),
        ],
        "01.02": [("SIM-C01", p + 100, 50, p + 10, 20, "是", p), ("SIM-C02", p + 90, 60, p, 50, "是", p)],
        "01.05": [
            ("模拟渠道", "SIM-P1", "SIM-S1", p + 10, 8, 10, "SIM-PROOF-1"),
            ("模拟渠道", "SIM-P2", "SIM-S2", p, 15, 10, "SIM-PROOF-2"),
        ],
        "01.09": [
            ("模拟店", "主图.png", 1080, 1440, 3, 4, "V3", "V3", "SIM-LICENSE"),
            ("模拟店", "详情.jpg", 800, 900, 1, 1, "V2", "V3", "SIM-LICENSE"),
        ],
        "01.10": [
            campaign(1, 2) + (ts(24), 50, 40, "是"),
            campaign(2, 4) + (ts(120), 17, 40, "是"),
        ],
        "02.03": [
            ("SIM-AV1", "SIM-F1", "SIM-V1", dt(7), "SIM-PACK1", "S01", "通过", "通过"),
            ("SIM-AV2", "SIM-F2", "", dt(-1), "SIM-PACK2", "S02", "未通过", "未通过"),
        ],
        "02.04": [
            ("SIM-L1", "SIM-I1", "是", "是", 30, 15, p, p),
            ("SIM-L1", "SIM-I2", "否", "是", 0, 15, p - 8, p),
        ],
        "02.06": [
            ("SIM-I1", "V3", "V3", "立领", "立领配手工盘扣", "SIM-SHEET1", 30),
            ("SIM-I2", "V4", "V2", "云纹", "绣花云纹", "SIM-SHEET2", 30),
        ],
        "03.08": [
            ("合成地区", ts(-2), dt(i), 4 + i % 8, 12 + i % 8, ["小雨", "晴", "阴"][i % 3])
            for i in range(15)
            if i != 8
        ],
        "07.01": [
            slot(1, "模拟账号", 12) + ("SIM-V1", "SIM-R1", "通过"),
            slot(2, "模拟账号", 26) + ("SIM-V2", "", "未通过"),
        ],
        "08.01": [
            ("合成新款群", "S01", "SIM-A1", 45, 50, "自愿入群"),
            ("合成同款群", "S02", "SIM-A2", 91, 80, "直接拉人"),
        ],
        "08.02": [
            user(1, "好友邀请") + ("是",),
            user(2, "好友邀请", ts(-5)) + ("否",),
            user(3, "好友邀请", stop="是") + ("是",),
        ],
        "08.04": [
            slot(1, "模拟账号", 24) + ("企微朋友圈", "SIM-PIC1", "SIM-A1", "模拟分组", "通过"),
            slot(2, "模拟账号", 48) + ("视频号", "SIM-MOV1", "", "未确认", "待审"),
        ],
        "08.06": [
            user(1, "签收关怀") + (ts(-10), "SIM-SIGNED"),
            user(2, "签收关怀", ts(-24)) + (ts(-2), "SIM-SIGNED2"),
            user(3, "签收关怀", stop="是") + (ts(-6), "SIM-SIGNED3"),
        ],
        "09.05": [
            user(1, "营销活动") + ("SIM-C1", ts(36)),
            user(2, "签收关怀") + ("", ts(-1)),
            user(3, "营销活动", stop="是") + ("SIM-C3", ts(36)),
        ],
        "12.02": [
            ("SIM-W1", 350, 2450, 2, 5, 800),
            ("SIM-W2", 1500, 1400, 2, 5, 5000),
            ("SIM-W3", 0, 0, 2, 5, 300),
        ],
        "12.03": [
            ("SIM-A1", "模拟店", "主体甲", "主体甲", 3000, 500, 200, 2000, 2500, "SIM-AP1"),
            ("SIM-A2", "模拟分店", "主体乙", "主体甲", 2500, 200, 500, 2200, 1800, "SIM-AP2"),
        ],
        "12.04": [
            ("SIM-M1", dt(-1), "SIM-B1", dt(-1), 419, 0, 5, 414),
            ("SIM-M1", dt(-1), "SIM-B2", dt(-1), 0, 150, 0, -145),
        ],
        "13.02": [
            slot(1, "A01", 4) + ("SIM-C1", "是", "样衣师"),
            slot(2, "A01", 6) + ("SIM-C2", "是", "设计师"),
            slot(3, "A01", 6) + ("SIM-C3", "是", "运营"),
        ],
        "14.15": [
            ("模拟仓", "SIM-REQ1", "SIM-PK-1", "SIM-REQ1", "SIM-PK-1", "SIM-ACK1", "成功"),
            ("模拟仓", "SIM-REQ2", "SIM-PK-2", "SIM-REQ2", "SIM-PK-3", "SIM-ACK2", "成功"),
            ("模拟仓", "SIM-REQ3", "SIM-PK-3", "SIM-REQ3", "SIM-PK-3", "", "处理中"),
        ],
    }
    return [dict(zip(FIELDS[code], map(str, row), strict=True)) for row in examples[code]]

# Some course scenarios carry one more piece of evidence than the standard
# template. Keep it visible and editable, including on the saved CSV path.
EXERCISE_EXTRA = {
    "01.10": "验收天数",
    "02.03": "口播已审核",
    "02.04": "旧活动已结束",
    "02.06": "核准商品编号",
    "08.06": "售后有争议",
    "12.04": "应核账期",
}


def exercise(s, code, now, alternate):
    """Same YW-01 numbers as the selected training branch, evaluated by the normal importer."""
    base = synthetic(s, code, now)
    row = base[0]
    stamp = lambda h: (now + timedelta(hours=h)).strftime(DATE_FORMAT)
    date = lambda days: (now + timedelta(days=days)).date().isoformat()
    approval = "否" if alternate else "是"
    if code == "01.01":
        row.update(活动="SIM-秋冬专场", 可用件数="236", 要求件数="250" if alternate else "236")
    elif code == "01.02":
        row.update(标价="499", 活动直减="0", 满减门槛="399", 券额="110" if alternate else "100", 最低到手="399")
    elif code == "01.05":
        row.update(佣金率百分比="12" if alternate else "6", 佣金上限百分比="8")
    elif code == "01.09":
        if alternate:
            row["授权凭证"] = ""
    elif code == "01.10":
        day = 3 if alternate else 6
        row.update(开始时间=stamp(day * 24), 结束时间=stamp(day * 24 + 12), 预计交付=stamp(120), 验收天数="1")
    elif code == "02.03":
        row["口播已审核"] = approval
    elif code == "02.04":
        row.update(商品编号="SIM-07", 旧活动已结束=approval)
    elif code == "02.06":
        row.update(商品编号="SIM-ZZ-01" if alternate else "SIM-YW-01", 核准商品编号="SIM-YW-01")
    elif code == "03.08":
        # One issue time covers all 15 days. Stale sets stay editable but cannot be saved.
        base.insert(8, {**row, "日期": date(8)})
        for r in base:
            r["发布时间"] = stamp(-48 if alternate else 0)
        return base
    elif code == "07.01":
        return [
            {**row, "事项编号": f"SIM-FRAME-{i}", "开始时间": stamp(12 + i),
             "结束时间": stamp(13 + i), "成片编号": f"镜头-{i}",
             "授权凭证": "" if alternate and i == 3 else f"SIM-LIC-{i}"}
            for i in range(1, 6)
        ]
    elif code == "08.01":
        row.update(群名="合成秋冬试穿群", 建群授权="" if alternate else "SIM-JOIN-01")
    elif code == "08.02":
        row["主动意愿"] = approval
    elif code == "08.04":
        other = {**row, "渠道": "视频号", "事项编号": "SIM-E2"}
        if not alternate:
            other.update(开始时间=stamp(48), 结束时间=stamp(49))
        return [row, other]
    elif code == "08.06":
        row["售后有争议"] = "是" if alternate else "否"
    elif code == "09.05":
        row["授权用途"] = "订单通知" if alternate else "营销活动"
    elif code == "12.02":
        row.update(可用余额="400" if alternate else "1500", 近七天消耗="3500", 预警天数="1", 目标天数="2")
    elif code == "12.03":
        row.update(余额="1320" if alternate else "1620", 本次申请="800")
    elif code == "12.04":
        row.update(应核账期=date(-1), 账期=date(-2 if alternate else -1))
        row["记账日期"] = row["账期"]
    elif code == "13.02":
        other = {**row, "岗位": "版师", "候选人代号": "SIM-C2", "事项编号": "SIM-E2"}
        if not alternate:
            other.update(开始时间=stamp(6), 结束时间=stamp(7))
        return [row, other]
    elif code == "14.15":
        if alternate:
            row.update(回执号="", 终态="处理中")
    else:
        raise ValueError("未定义岗位表格")
    return [row]
