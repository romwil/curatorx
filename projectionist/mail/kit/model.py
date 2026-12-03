"""Plain data for the email kit: what a layout takes and what it returns."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import List, Optional, Sequence, Tuple

# Email can't read CSS tokens. This fixed map is 01-tokens.css, Lights Down
# (design/specs/email.md, "Literal colours"). Nothing else is used, and this is
# the only place a colour literal lives: when the brand palette changes, this
# map is the one thing to swap (ACCENT_RGB is ACCENT as "r,g,b" for rgba()).
PAGE = "#0D0D0D"
CARD = "#111318"
PANEL = "#171A22"
RAISED = "#1C2029"
HAIRLINE = "#22262F"
BORDER = "#2C313C"
TEXT = "#E6E2D6"
MUTED = "#9A958A"
ACCENT = "#FFB800"
ACCENT_RGB = "255,184,0"
ON_ACCENT = "#1A1208"
ACCENT_PANEL = "#2A2414"
SUCCESS = "#7DBA98"

SERIF = "'Fraunces',Georgia,'Times New Roman',serif"
SANS = "'DM Sans',Helvetica,Arial,sans-serif"

# Inline image budget (design/specs/email.md, "Posters").
IMAGE_MAX_BYTES = 60 * 1024
EMAIL_MAX_BYTES = 1024 * 1024

HOUSE = "house"
PERSONAL = "personal"


@dataclass(frozen=True)
class InlineImage:
    """An image attached to the email and shown by ``cid:`` (nothing loads remotely)."""

    cid: str
    data: bytes
    content_type: str = "image/jpeg"
    filename: str = ""
    # Lower numbers are dropped first when the email is over budget.
    priority: int = 1


@dataclass(frozen=True)
class Curator:
    """Who signs a personal-tier email."""

    name: str
    tagline: str = ""
    accent: str = ACCENT
    opener: str = ""
    sign_off: str = ""
    chat_url: str = ""

    @property
    def monogram(self) -> str:
        cleaned = (self.name or "").strip()
        if cleaned.lower().startswith("the ") and len(cleaned) > 4:
            cleaned = cleaned[4:]
        return (cleaned[:1] or "?").upper()


@dataclass(frozen=True)
class Title:
    """A title as an email shows it. ``poster_cid`` is set once its image is attached."""

    title: str
    year: Optional[int] = None
    facts: str = ""
    reason: str = ""
    synopsis: str = ""
    url: str = ""
    play_url: str = ""
    poster_cid: str = ""
    rating_key: str = ""
    detail: str = ""
    aside: str = ""

    @property
    def label(self) -> str:
        return f"{self.title} ({self.year})" if self.year else self.title


@dataclass(frozen=True)
class Footer:
    """Why you got it, then the links. ``security`` emails have no unsubscribe."""

    why: str
    links: Sequence[Tuple[str, str]] = ()
    unsubscribe_url: str = ""
    one_click: bool = False
    security: bool = False


@dataclass(frozen=True)
class Stat:
    value: str
    label: str


@dataclass(frozen=True)
class HealthLine:
    text: str
    ok: bool = True
    link_label: str = ""
    link_url: str = ""


@dataclass(frozen=True)
class LiveLine:
    channel: str
    when: str
    note: str = ""


@dataclass
class RenderedEmail:
    """One finished email: what the transport sends and what Apprise borrows."""

    subject: str
    preheader: str
    html: str
    text: str
    images: List[InlineImage] = field(default_factory=list)
    tier: str = HOUSE
    list_unsubscribe: str = ""
    one_click: bool = False
    # Apprise (push, Discord, Telegram): a title and at most three short lines.
    push_title: str = ""
    push_lines: List[str] = field(default_factory=list)
    push_link: str = ""
    security: bool = False

    def total_bytes(self) -> int:
        return len(self.html.encode("utf-8")) + len(self.text.encode("utf-8")) + sum(
            len(image.data) for image in self.images
        )
