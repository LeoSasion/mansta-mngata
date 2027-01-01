"""All money in integer fen, garment quantities in pieces. Media belongs to the same backup."""

from django.conf import settings
from django.db import models as m
from django.utils import timezone

User = settings.AUTH_USER_MODEL
fk = lambda model, **kw: m.ForeignKey(model, on_delete=m.PROTECT, **kw)


class Style(m.Model):
    code = m.CharField(max_length=60, unique=True)
    name = m.CharField(max_length=120)
    season = m.CharField(max_length=60, blank=True)
    spec = m.TextField(blank=True)
    target = m.PositiveIntegerField(default=0)
    lead_days = m.PositiveIntegerField(default=14)
    safety_days = m.PositiveIntegerField(default=3)
    price = m.PositiveBigIntegerField(default=0)
    floor = m.PositiveBigIntegerField(default=0)
    labor = m.PositiveBigIntegerField(default=0)
    materials = m.JSONField(default=list)
    revision = m.PositiveIntegerField(default=1)
    approved = m.BooleanField(default=False)
    sample_note = m.TextField(blank=True)
    created = m.DateTimeField(auto_now_add=True)


class StyleRecord(m.Model):
    """Immutable style definition as it stood immediately before a revision."""

    style = fk(Style)
    revision = m.PositiveIntegerField()
    definition = m.JSONField()
    archived_by = fk(User)
    created = m.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [m.UniqueConstraint(fields=["style", "revision"], name="style_revision")]


class Sku(m.Model):
    style = fk(Style, related_name="skus")
    code = m.CharField(max_length=100, unique=True)
    color = m.CharField(max_length=60, blank=True)
    size = m.CharField(max_length=60, blank=True)
    stock = m.PositiveIntegerField(default=0)
    reserved = m.PositiveIntegerField(default=0)
    external_hold = m.PositiveIntegerField(default=0)
    value = m.PositiveBigIntegerField(default=0)
    # An explicit import cost is used for historical sales when supplied.
    cost = m.PositiveBigIntegerField(default=0)

    class Meta:
        constraints = [
            m.CheckConstraint(condition=m.Q(stock__gte=m.F("reserved")), name="reserved_lte_stock")
        ]


class Launch(m.Model):
    """Coordinates a single store release. Stock targets are checks, not reservations."""

    style = fk(Style)
    revision = m.PositiveIntegerField()
    channel = m.CharField(max_length=100)
    deadline = m.DateField()
    targets = m.JSONField(default=list)
    state = m.CharField(max_length=16, default="open")
    stock_evidence = m.CharField(max_length=400, blank=True)
    source_job = fk("Job", null=True)
    pictures = m.JSONField(default=list)
    video = fk("Asset", null=True)
    title = m.CharField(max_length=120, blank=True)
    body = m.TextField(blank=True)
    note = m.TextField(blank=True)
    creator = fk(User)
    version = m.PositiveIntegerField(default=1)
    created = m.DateTimeField(auto_now_add=True)
    posted_at = m.DateTimeField(null=True)

    class Meta:
        constraints = [
            m.UniqueConstraint(
                fields=["style", "channel"], condition=m.Q(state="open"), name="one_open_release"
            )
        ]


class Batch(m.Model):
    launch = fk(Launch, null=True, related_name="batches")
    work_order = m.CharField(max_length=80, blank=True, db_index=True)
    number = m.CharField(max_length=80, unique=True)
    sku = fk(Sku)
    qty = m.PositiveIntegerField()
    revision = m.PositiveIntegerField()
    vendor = m.CharField(max_length=100, blank=True)
    deadline = m.DateField()
    # Snapshot of planned requirements, purchase receipts and actual spend for this batch.
    materials = m.JSONField(default=list)
    labor = m.PositiveBigIntegerField()
    state = m.CharField(max_length=16, default="purchase")
    good = m.PositiveIntegerField(default=0)
    rework = m.PositiveIntegerField(default=0)
    scrap = m.PositiveIntegerField(default=0)
    first_good = m.PositiveIntegerField(default=0)
    reported = m.PositiveIntegerField(default=0)
    quality_hold = m.BooleanField(default=False)
    note = m.TextField(blank=True)
    finished = m.DateTimeField(null=True)
    created = m.DateTimeField(auto_now_add=True)


class Asset(m.Model):
    generated_by = fk("Job", null=True, related_name="output_assets")
    style = fk(Style)
    revision = m.PositiveIntegerField(default=1)
    name = m.CharField(max_length=180)
    mime = m.CharField(max_length=90)
    kind = m.CharField(max_length=16)
    size = m.PositiveIntegerField()
    data = m.BinaryField()
    note = m.TextField(blank=True)
    creator = fk(User)
    created = m.DateTimeField(auto_now_add=True)


class Listing(m.Model):
    launch = fk(Launch, null=True, related_name="listings")
    style = fk(Style)
    channel = m.CharField(max_length=100)
    revision = m.PositiveIntegerField()
    title = m.CharField(max_length=120)
    body = m.TextField()
    price = m.PositiveBigIntegerField()
    fee_bp = m.PositiveIntegerField(default=0)
    shipping = m.PositiveBigIntegerField(default=0)
    assets = m.JSONField(default=list)
    sku_ids = m.JSONField(default=list)
    video = fk(Asset, null=True)
    replaces = fk("self", null=True)
    source_job = fk("Job", null=True)
    evidence = m.TextField(blank=True)
    state = m.CharField(max_length=20, default="pending")
    note = m.TextField(blank=True)
    reference = m.CharField(max_length=150, blank=True)
    creator = fk(User)
    created = m.DateTimeField(auto_now_add=True)


class Sale(m.Model):
    sku = fk(Sku)
    batch = fk(Batch, null=True)
    channel = m.CharField(max_length=100)
    ref = m.CharField(max_length=100)
    line = m.CharField(max_length=120)
    qty = m.PositiveIntegerField()
    amount = m.PositiveBigIntegerField()
    fees = m.PositiveBigIntegerField(default=0)
    # None means missing cost, never silently count it as zero.
    cost = m.PositiveBigIntegerField(null=True)
    cost_basis = m.CharField(max_length=20, default="actual")
    day = m.DateField()
    state = m.CharField(max_length=20)
    fulfillment = m.CharField(max_length=120, blank=True)
    flag = m.CharField(max_length=12, blank=True)
    memo = m.TextField(blank=True)
    mark_version = m.PositiveIntegerField(default=0)
    source = m.CharField(max_length=20, default="local")
    created = m.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [m.UniqueConstraint(fields=["channel", "ref", "line"], name="order_line")]


class Refund(m.Model):
    sale = fk(Sale, related_name="refunds")
    ref = m.CharField(max_length=120)
    qty = m.PositiveIntegerField()
    amount = m.PositiveBigIntegerField()
    reinstate = m.PositiveIntegerField(default=0)
    # Value actually recovered on return; physical movement only for local receipts.
    value = m.PositiveBigIntegerField(default=0)
    reason = m.CharField(max_length=220)
    state = m.CharField(max_length=20, default="pending")
    receipt = m.CharField(max_length=120, blank=True)
    inspection = m.JSONField(default=dict)
    followup = m.JSONField(default=dict)
    originator = fk(User, null=True)
    day = m.DateField(default=timezone.localdate)
    source = m.CharField(max_length=20, default="local")
    created = m.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [m.UniqueConstraint(fields=["sale", "ref"], name="refund_line")]


class Movement(m.Model):
    sku = fk(Sku)
    reason = m.CharField(max_length=40)
    ref = m.CharField(max_length=160)
    delta = m.IntegerField()
    value = m.BigIntegerField()
    balance = m.PositiveIntegerField()
    balance_value = m.PositiveBigIntegerField()
    actor = fk(User)
    created = m.DateTimeField(auto_now_add=True)


class Job(m.Model):
    style = fk(Style)
    revision = m.PositiveIntegerField()
    creator = fk(User)
    task = m.CharField(max_length=80)
    label = m.CharField(max_length=140)
    instruction = m.TextField(blank=True)
    files = m.JSONField(default=list)
    options = m.JSONField(default=dict)
    context = m.JSONField(default=dict)
    status = m.CharField(max_length=20, default="queued")
    result = m.JSONField(default=dict)
    redoes = fk("self", null=True)
    work = fk("Work", null=True, related_name="created_jobs")
    progress = m.CharField(max_length=100, blank=True)
    engine = m.CharField(max_length=160, blank=True)
    review = m.TextField(blank=True)
    created = m.DateTimeField(auto_now_add=True)
    updated = m.DateTimeField(auto_now=True)


class ImportPlan(m.Model):
    kind = m.CharField(max_length=20)
    name = m.CharField(max_length=160)
    digest = m.CharField(max_length=64)
    planned = m.CharField(max_length=64, default="")
    rows = m.JSONField()
    creator = fk(User)
    committed = m.BooleanField(default=False)
    created = m.DateTimeField(auto_now_add=True)


class Event(m.Model):
    style = fk(Style, null=True)
    actor = fk(User)
    action = m.CharField(max_length=40)
    note = m.CharField(max_length=500)
    subject = m.CharField(max_length=120, blank=True)
    created = m.DateTimeField(auto_now_add=True)


class RequestLog(m.Model):
    actor = fk(User)
    nonce = m.UUIDField()
    digest = m.CharField(max_length=64)
    reply = m.JSONField()
    created = m.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [m.UniqueConstraint(fields=["actor", "nonce"], name="actor_request")]


class Route(m.Model):
    department = m.CharField(max_length=20, unique=True)
    owner = fk(User, null=True)
    hours = m.PositiveIntegerField(default=24)


class Work(m.Model):
    """A handoff belongs to a document or a signed, user-created assignment."""

    style = fk(Style)
    revision = m.PositiveIntegerField()
    subject = m.CharField(max_length=18)
    ref = m.PositiveIntegerField(default=0)
    step = m.CharField(max_length=24)
    department = m.CharField(max_length=20)
    title = m.CharField(max_length=160)
    body = m.TextField(blank=True)
    creator = fk(User, related_name="initiated_work")
    owner = fk(User, null=True, related_name="assigned_work")
    state = m.CharField(max_length=16, default="open")
    due = m.DateTimeField()
    created = m.DateTimeField(auto_now_add=True)
    changed = m.DateTimeField(auto_now=True)
    version = m.PositiveIntegerField(default=1)
    previous = fk("self", null=True, related_name="successors")
    job = fk(Job, null=True, related_name="assigned_tasks")
    # Manual follow-ups can be multi-step. Business actions are resolved only by their source documents.
    itinerary = m.JSONField(default=list)
    external = m.BooleanField(default=False)
    outcome = m.TextField(blank=True)
    urgency = m.BooleanField(default=False)

    class Meta:
        constraints = [
            m.UniqueConstraint(
                fields=["subject", "ref", "step"],
                condition=~m.Q(subject="manual")
                & m.Q(state__in=["open", "working", "hold", "review", "returned"]),
                name="active_source_step",
            )
        ]
        indexes = [m.Index(fields=["state", "owner", "due"]), m.Index(fields=["style", "step"])]


class WorkLog(m.Model):
    task = fk(Work, related_name="entries")
    actor = fk(User)
    action = m.CharField(max_length=40)
    note = m.TextField(blank=True)
    files = m.JSONField(default=list)
    job = fk(Job, null=True)
    at = m.DateTimeField(auto_now_add=True)


class Supplier(m.Model):
    style = fk(Style)
    name = m.CharField(max_length=120, unique=True)
    category = m.CharField(max_length=100)
    lead_days = m.PositiveIntegerField()
    evidence = m.TextField()
    state = m.CharField(max_length=20, default="pending")
    version = m.PositiveIntegerField(default=1)
    note = m.TextField(blank=True)
    creator = fk(User)
    changed = m.DateTimeField(auto_now=True)


class Purchase(m.Model):
    batch = fk(Batch, related_name="purchases")
    position = m.PositiveIntegerField()
    number = m.CharField(max_length=80, unique=True)
    supplier = m.CharField(max_length=120)
    amount = m.PositiveBigIntegerField()
    quantity = m.DecimalField(max_digits=16, decimal_places=3)
    deadline = m.DateField()
    created = m.DateTimeField(auto_now_add=True)
    creator = fk(User)
    note = m.CharField(max_length=500, blank=True)
    state = m.CharField(max_length=16, default="pending")
    evidence = m.CharField(max_length=200, blank=True)
    closure = m.JSONField(default=dict)

    class Meta:
        constraints = [
            m.UniqueConstraint(
                fields=["batch", "position"],
                condition=m.Q(state__in=["pending", "approved", "ordered"]),
                name="one_current_purchase",
            )
        ]


class Checkpoint(m.Model):
    batch = fk(Batch, related_name="checks")
    actor = fk(User)
    kind = m.CharField(max_length=18)
    count = m.PositiveIntegerField()
    defects = m.PositiveIntegerField(default=0)
    note = m.TextField()
    ref = m.CharField(max_length=100)
    created = m.DateTimeField(auto_now_add=True)
    files = m.JSONField(default=list)

    class Meta:
        constraints = [m.UniqueConstraint(fields=["batch", "ref"], name="checkpoint_ref")]


class Knowledge(m.Model):
    style = fk(Style)
    revision = m.PositiveIntegerField()
    title = m.CharField(max_length=100)
    facts = m.TextField()
    source = m.CharField(max_length=210)
    job = fk(Job, null=True)
    actor = fk(User)
    active = m.BooleanField(default=True)
    created = m.DateTimeField(auto_now_add=True)


class WorkProposal(m.Model):
    """Each line of an accepted action plan can be dispatched once."""

    source = fk(Job, related_name="dispatches")
    position = m.PositiveSmallIntegerField()
    work = m.OneToOneField(Work, on_delete=m.PROTECT, related_name="proposal")

    class Meta:
        constraints = [m.UniqueConstraint(fields=["source", "position"], name="one_dispatch_per_proposal")]


class PlatformRun(m.Model):
    """Immutable offline findings, not external receipts. Never stores a response body."""

    style = fk(Style)
    revision = m.PositiveIntegerField()
    actor = fk(User)
    code = m.CharField(max_length=12)
    origin = m.CharField(max_length=16)
    observed = m.CharField(max_length=22)
    digest = m.CharField(max_length=64)
    counts = m.JSONField()
    sources = m.JSONField(default=list)
    rows = m.JSONField()
    created = m.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [m.Index(fields=["style", "code", "id"], name="platform_history")]


class PlatformCase(m.Model):
    """The same package stop cannot spawn two tickets from two different views."""

    style = fk(Style)
    revision = m.PositiveIntegerField()
    fingerprint = m.CharField(max_length=64)
    latest = fk(PlatformRun, related_name="latest_cases")
    ticket = fk(Work, null=True)

    class Meta:
        constraints = [
            m.UniqueConstraint(fields=["style", "revision", "fingerprint"], name="platform_one_case")
        ]


class PlatformReview(m.Model):
    """Bind each report to the ticket it actually contributed to, even after acceptance."""

    run = fk(PlatformRun)
    case = fk(PlatformCase)
    ticket = fk(Work)

    class Meta:
        constraints = [m.UniqueConstraint(fields=["run", "case"], name="one_review_per_report_case")]


class RehearsalRequest(m.Model):
    """Stable per object, even if the operator downloads or checks the same file again."""

    case = m.OneToOneField(PlatformCase, on_delete=m.PROTECT)
    number = m.CharField(max_length=60, unique=True)
    source = m.CharField(max_length=12)
    object_ref = m.CharField(max_length=160)
    field_digest = m.CharField(max_length=64)
    state = m.CharField(max_length=16, default="ready")
    receipt = m.CharField(max_length=120, blank=True)
    checked_by = fk(PlatformRun, null=True)
