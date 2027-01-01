"""Summarise actual ticket history, retaining only links recorded by the workflow."""

from collections import defaultdict

from django.db.models import Count, Q
from django.utils import timezone

from .common import require
from .models import Work

HEADINGS = ["样衣研发", "备料与采购", "生产质检", "图文备货", "渠道上架", "销售售后", "经营改进"]
PHASES = [
    ("sample", "amend"),
    ("vendor", "kit", "buy", "place", "inbound"),
    ("start", "make", "hold", "inspect", "repair", "recheck"),
    ("artwork", "stock_ready"),
    ("compose", "audit", "revise", "post"),
    ("ship", "return", "refund", "confirm"),
    ("retrospect", "analysis"),
]
LOOKUP = {s: i for i, steps in enumerate(PHASES) for s in steps}
DEPT_PHASE = {
    "design": 0,
    "supply": 1,
    "make": 2,
    "quality": 2,
    "studio": 3,
    "store": 4,
    "warehouse": 5,
    "support": 5,
    "finance": 6,
    "lead": 6,
}


def phase(step, dept):
    return LOOKUP.get(step, DEPT_PHASE.get(dept, 6))


def selection(qs, cell):
    dept, _, column = cell.partition(":")
    require(dept in DEPT_PHASE and column in {str(n) for n in range(len(PHASES))}, "请选择泳道节点。")
    step = Q(step__in=PHASES[int(column)])
    if DEPT_PHASE[dept] == int(column):
        step |= ~Q(step__in=list(LOOKUP))
    return qs.filter(step, department=dept).exclude(state="void").order_by("due", "-pk")


def matrix(style):
    qs = Work.objects.exclude(state="void")
    if style:
        qs = qs.filter(style_id=style)
    now = timezone.now()
    cells = {}
    links = defaultdict(lambda: {"count": 0, "active": 0})
    source = qs.values(
        "department", "step", "previous__department", "previous__step", "previous__state"
    ).annotate(
        count=Count("pk"),
        done=Count("pk", filter=Q(state="done")),
        late=Count("pk", filter=~Q(state="done") & Q(due__lt=now)),
        hold=Count("pk", filter=Q(state="hold")),
    )
    for row in source:
        dept, step = row["department"], row["step"]
        column = phase(step, dept)
        name = f"{dept}:{column}"
        cell = cells.setdefault(
            name,
            {
                "key": name,
                "department": dept,
                "col": column,
                "count": 0,
                "done": 0,
                "late": 0,
                "hold": 0,
                "steps": {},
                "pending": {},
            },
        )
        for k in ("count", "done", "late", "hold"):
            cell[k] += row[k]
        cell["steps"][step] = cell["steps"].get(step, 0) + row["count"]
        if row["count"] > row["done"]:
            cell["pending"][step] = cell["pending"].get(step, 0) + row["count"] - row["done"]
        prev = row["previous__department"]
        if prev and row["previous__state"] != "void":
            frm = f"{prev}:{phase(row['previous__step'], prev)}"
            if frm != name:
                link = links[(frm, name)]
                link["count"] += row["count"]
                link["active"] += row["count"] - row["done"]
    return {
        "headings": HEADINGS,
        "cells": list(cells.values()),
        "links": [{"start": a, "end": b, **v} for (a, b), v in links.items() if a in cells],
        "total": sum(c["count"] for c in cells.values()),
        "done": sum(c["done"] for c in cells.values()),
    }
