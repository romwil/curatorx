"""Email building blocks: tables and inline styles only (design/specs/email.md).

Each component returns a ``Part``: the HTML for the email and the matching
plain text. Every value from outside is escaped here, so layouts pass raw
strings. No template engine, no CSS variables, no layout ``<style>``.
"""

from __future__ import annotations

import html
from dataclasses import dataclass
from typing import Iterable, Optional, Sequence, Tuple

from projectionist.mail.kit.model import (
    ACCENT,
    ACCENT_PANEL,
    ACCENT_RGB,
    BRAND_HEADER_CID,
    CARD,
    HAIRLINE,
    MUTED,
    ON_ACCENT,
    PAGE,
    PANEL,
    RAISED,
    SANS,
    SERIF,
    SUCCESS,
    TEXT,
    Curator,
    Footer,
    HealthLine,
    LiveLine,
    Stat,
    Title,
)


@dataclass(frozen=True)
class Part:
    html: str
    text: str = ""


def esc(value: object) -> str:
    return html.escape(str(value if value is not None else ""), quote=True)


def _font(size: int, *, color: str = TEXT, weight: int = 400, serif: bool = False, margin: str = "0") -> str:
    family = SERIF if serif else SANS
    return (
        f"font-family:{family};font-size:{size}px;line-height:1.55;color:{color};"
        f"font-weight:{weight};margin:{margin}"
    )


def row(inner: str, *, padding: str = "28px 32px 0") -> str:
    """One section of the card."""
    return f'<tr><td class="pj-pad" style="padding:{padding}">{inner}</td></tr>'


def text_link(label: str, url: str, *, color: str = ACCENT, size: int = 14) -> Part:
    if not url:
        return Part(f'<span style="color:{color};font-family:{SANS};font-weight:600;font-size:{size}px">{esc(label)}</span>', label)
    markup = (
        f'<a href="{esc(url)}" style="color:{color};font-family:{SANS};font-weight:600;'
        f'font-size:{size}px;text-decoration:none">{esc(label)}</a>'
    )
    return Part(markup, f"{label.rstrip(' →')}: {url}")


def button(label: str, url: str, *, large: bool = False) -> Part:
    padding = "12px 22px" if large else "9px 16px"
    size = 15 if large else 14
    style = (
        f"display:inline-block;background:{ACCENT};color:{ON_ACCENT};font-family:{SANS};"
        f"font-weight:700;font-size:{size}px;text-decoration:none;padding:{padding};border-radius:10px"
    )
    if not url:
        return Part(f'<span style="{style}">{esc(label)}</span>', "")
    return Part(f'<a href="{esc(url)}" style="{style}">{esc(label)}</a>', f"{label}: {url}")


def brand_header(*, aside: str = "", logo_cid: str = "") -> Part:
    """The brand header picture (projector + wordmark). ``logo_cid`` replaces it with the owner's logo."""
    if logo_cid:
        mark = (
            f'<img src="cid:{esc(logo_cid)}" alt="Projectionist" height="28" '
            'style="height:28px;max-width:200px;border:0;vertical-align:middle">'
        )
        markup = (
            f'<tr><td class="pj-pad" style="padding:24px 32px;border-bottom:1px solid {HAIRLINE}">'
            '<table width="100%" role="presentation" cellpadding="0" cellspacing="0"><tr>'
            f'<td style="font-family:{SERIF};font-weight:600;font-size:21px;color:{TEXT}">{mark}</td>'
            f'<td align="right" style="font-family:{SANS};font-size:12px;color:{MUTED}">{esc(aside)}</td>'
            "</tr></table></td></tr>"
        )
    else:
        aside_row = (
            f'<tr><td class="pj-pad" align="right" style="padding:0 32px 16px;font-family:{SANS};font-size:12px;'
            f'color:{MUTED}">{esc(aside)}</td></tr>'
            if aside
            else ""
        )
        markup = (
            f'<tr><td style="padding:0;background:{PAGE};font-family:{SERIF};font-weight:600;font-size:21px;color:{TEXT}">'
            f'<!--pj-mark--><img src="cid:{BRAND_HEADER_CID}" width="600" height="150" alt="Projectionist" '
            'style="display:block;width:100%;max-width:600px;height:auto;border:0"><!--/pj-mark--></td></tr>'
            f"{aside_row}"
            f'<tr><td style="font-size:0;line-height:0;border-bottom:1px solid {HAIRLINE}">&nbsp;</td></tr>'
        )
    return Part(markup, f"PROJECTIONIST{(' · ' + aside) if aside else ''}")


def eyebrow(label: str) -> Part:
    style = (
        f"font-family:{SANS};font-size:12px;letter-spacing:.16em;text-transform:uppercase;"
        f"font-weight:700;color:{ACCENT};margin:0 0 12px"
    )
    return Part(f'<div style="{style}">{esc(label)}</div>', label.upper())


def heading(value: str, *, size: int = 24, year: Optional[int] = None, margin: str = "0 0 8px") -> Part:
    year_markup = f" <span style=\"font-weight:400;color:{MUTED}\">({esc(year)})</span>" if year else ""
    style = f"font-family:{SERIF};font-weight:600;font-size:{size}px;line-height:1.15;color:{TEXT};margin:{margin}"
    text = f"{value} ({year})" if year else value
    return Part(f'<div style="{style}">{esc(value)}{year_markup}</div>', text)


def paragraph(value: str, *, size: int = 15, color: str = TEXT, margin: str = "0", serif: bool = False) -> Part:
    escaped = esc(value).replace("\n", "<br>")
    return Part(f'<div style="{_font(size, color=color, margin=margin, serif=serif)}">{escaped}</div>', value)


def rich(markup: str, text: str, *, size: int = 15, color: str = TEXT, margin: str = "0") -> Part:
    """A paragraph whose markup the caller already escaped (for <b> inside a line)."""
    return Part(f'<div style="{_font(size, color=color, margin=margin)}">{markup}</div>', text)


def poster(item: Title, *, width: int, height: int, radius: int = 10) -> Part:
    """An inline (cid:) poster, or a quiet block with the title when there is none."""
    if item.poster_cid:
        markup = (
            f'<img src="cid:{esc(item.poster_cid)}" width="{width}" height="{height}" alt="{esc(item.label)}" '
            f'style="display:block;width:{width}px;height:{height}px;border-radius:{radius}px;border:0;'
            f'background:{PANEL};color:{MUTED};font-family:{SANS};font-size:12px">'
        )
    else:
        markup = (
            f'<table role="presentation" cellpadding="0" cellspacing="0" width="{width}" '
            f'style="width:{width}px;height:{height}px;background:{PANEL};border-radius:{radius}px">'
            f'<tr><td valign="bottom" style="padding:8px;font-family:{SERIF};font-weight:600;'
            f'font-size:{12 if width < 120 else 14}px;line-height:1.2;color:{MUTED};height:{height - 16}px">'
            f"{esc(item.title) if width >= 60 else ''}</td></tr></table>"
        )
    return Part(markup, "")


def curator_card(curator: Curator) -> Part:
    monogram = (
        f'<div style="width:40px;height:40px;border-radius:50%;background:{esc(curator.accent)};color:{ON_ACCENT};'
        f'font-family:{SERIF};font-weight:600;font-size:19px;line-height:40px;text-align:center">'
        f"{esc(curator.monogram)}</div>"
    )
    tagline = (
        f'<div style="{_font(12, color=MUTED)}">{esc(curator.tagline)}</div>' if curator.tagline else ""
    )
    markup = (
        '<table role="presentation" cellpadding="0" cellspacing="0"><tr>'
        f'<td valign="middle">{monogram}</td>'
        f'<td valign="middle" style="padding-left:12px"><div style="{_font(14)}"><b>{esc(curator.name)}</b> '
        f'<span style="color:{MUTED}">· your curator</span></div>{tagline}</td></tr></table>'
        f'<div style="height:3px;width:56px;border-radius:2px;background:{esc(curator.accent)};margin:18px 0 18px"></div>'
    )
    text = f"{curator.name} · your curator" + (f"\n{curator.tagline}" if curator.tagline else "")
    return Part(markup, text)


def sign_off(curator: Curator) -> Part:
    line = curator.sign_off.strip()
    talk = text_link(f"Talk to {curator.name} →", curator.chat_url)
    monogram = (
        f'<div style="width:32px;height:32px;border-radius:50%;background:{esc(curator.accent)};color:{ON_ACCENT};'
        f'font-family:{SERIF};font-weight:600;font-size:15px;line-height:32px;text-align:center">'
        f"{esc(curator.monogram)}</div>"
    )
    markup = (
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid {HAIRLINE}"><tr>'
        f'<td style="padding-top:22px" width="40" valign="top">{monogram}</td>'
        f'<td style="padding:22px 0 0 12px" valign="top">'
        + (f'<div style="{_font(15, serif=True, margin="0 0 2px")}">{esc(line)}</div>' if line else "")
        + f'<div style="{_font(13, color=MUTED)}">— {esc(curator.name)}. Tell me what you thought: {talk.html}</div>'
        "</td></tr></table>"
    )
    text_lines = [line] if line else []
    text_lines.append(f"— {curator.name}. Tell me what you thought: {curator.chat_url or 'in chat'}")
    return Part(markup, "\n".join(text_lines))


def panel(inner: str, *, accent: bool = False) -> str:
    background = ACCENT_PANEL if accent else PANEL
    shadow = f";box-shadow:inset 0 0 0 1px rgba({ACCENT_RGB},.25)" if accent else ""
    return (
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
        f'style="background:{background};border-radius:12px{shadow}"><tr><td style="padding:18px 20px">{inner}</td></tr></table>'
    )


def facts_panel(rows: Sequence[Tuple[str, str]]) -> Part:
    cells = "".join(
        f'<tr><td style="padding:7px 0;font-family:{SANS};font-size:13px;color:{MUTED};width:120px">{esc(k)}</td>'
        f'<td style="padding:7px 0;font-family:{SANS};font-size:14px;color:{TEXT}">{esc(v)}</td></tr>'
        for k, v in rows
    )
    markup = (
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{PANEL};border-radius:12px">'
        f'<tr><td style="padding:10px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">{cells}'
        "</table></td></tr></table>"
    )
    return Part(markup, "\n".join(f"{k}: {v}" for k, v in rows))


def stat_tiles(stats: Sequence[Stat]) -> Part:
    cells = []
    for index, stat in enumerate(stats):
        pad = "0" if index == len(stats) - 1 else "10px"
        cells.append(
            f'<td class="pj-stack" width="33%" style="padding-right:{pad}">'
            f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{PANEL};border-radius:12px">'
            f'<tr><td style="padding:16px 18px"><div style="{_font(28, weight=600, serif=True)}">{esc(stat.value)}</div>'
            f'<div style="{_font(12, color=MUTED)}">{esc(stat.label)}</div></td></tr></table></td>'
        )
    markup = f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>{"".join(cells)}</tr></table>'
    return Part(markup, " · ".join(f"{s.value} {s.label}" for s in stats))


def storage_bar(sentence: str, percent: Optional[float]) -> Part:
    bar = ""
    if percent is not None:
        width = max(0, min(100, int(round(percent))))
        bar = (
            f'<div style="height:8px;border-radius:4px;background:{RAISED};overflow:hidden">'
            f'<div style="width:{width}%;height:8px;background:{ACCENT}"></div></div>'
        )
    return Part(f'<div style="{_font(14, margin="0 0 10px")}">{esc(sentence)}</div>{bar}', sentence)


def health_lines(lines: Sequence[HealthLine]) -> Part:
    parts = []
    texts = []
    for index, line in enumerate(lines):
        dot = SUCCESS if line.ok else ACCENT
        margin = "0" if index == len(lines) - 1 else "0 0 6px"
        link = ""
        if line.link_label:
            link = " " + text_link(line.link_label, line.link_url).html
        parts.append(
            f'<div style="{_font(14, margin=margin)}"><span style="display:inline-block;width:8px;height:8px;'
            f'border-radius:50%;background:{dot}"></span>&nbsp; {esc(line.text)}{link}</div>'
        )
        texts.append(("✓ " if line.ok else "! ") + line.text + (f" {line.link_url}" if line.link_url else ""))
    return Part("".join(parts), "\n".join(texts))


def live_lines(lines: Sequence[LiveLine]) -> Part:
    parts = []
    for index, line in enumerate(lines):
        margin = "0" if index == len(lines) - 1 else "0"
        note = f" · {esc(line.note)}" if line.note else ""
        parts.append(f'<div style="{_font(14, margin=margin)}"><b>{esc(line.channel)}</b> · {esc(line.when)}{note}</div>')
    text = "\n".join(f"{ln.channel} · {ln.when}" + (f" · {ln.note}" if ln.note else "") for ln in lines)
    return Part("".join(parts), text)


def footer(info: Footer) -> Part:
    links = list(info.links)
    if info.unsubscribe_url and not info.security:
        links.append(("Unsubscribe", info.unsubscribe_url))
    link_markup = " · ".join(
        (f'<a href="{esc(url)}" style="color:{MUTED}">{esc(label)}</a>' if url else esc(label)) for label, url in links
    )
    why = info.why.strip()
    if info.security and "can't be turned off" not in why:
        why = (why + " " if why else "") + "Security emails are always sent; they can't be turned off."
    markup = (
        f'<tr><td style="padding:24px 0 0"></td></tr>'
        f'<tr><td class="pj-pad" style="padding:22px 32px 26px;border-top:1px solid {HAIRLINE};font-family:{SANS};'
        f'font-size:12px;line-height:1.6;color:{MUTED}">{esc(why)}'
        + "<!--pj-footer-extra-->"
        + (f"<br>{link_markup}" if link_markup else "")
        + "</td></tr>"
    )
    text_links = "\n".join(f"{label}: {url}" for label, url in links if url)
    return Part(markup, why + ("\n" + text_links if text_links else ""))


STACK_CSS = (
    "@media only screen and (max-width:480px){"
    ".pj-card{width:100%!important;border-radius:0!important}"
    ".pj-pad{padding-left:20px!important;padding-right:20px!important}"
    ".pj-stack{display:block!important;width:100%!important;padding:0 0 18px 0!important}"
    ".pj-hide{display:none!important}"
    "}"
)


def document(*, subject: str, preheader: str, rows: Iterable[str]) -> str:
    """The full email: dark page, 600px card. The media query only stacks columns."""
    filler = "&zwnj;&nbsp;" * 40
    return (
        '<!doctype html><html lang="en"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">'
        f"<title>{esc(subject)}</title><style>{STACK_CSS}</style></head>"
        f'<body style="margin:0;padding:0;background:{PAGE}">'
        f'<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:{PAGE}">{esc(preheader)}{filler}</div>'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="{PAGE}" style="background:{PAGE}">'
        '<tr><td align="center" style="padding:24px 0">'
        f'<table class="pj-card" role="presentation" width="600" cellpadding="0" cellspacing="0" '
        f'style="width:600px;max-width:600px;background:{CARD};border-radius:16px;overflow:hidden;border-collapse:separate">'
        + "".join(rows)
        + "</table></td></tr></table></body></html>"
    )
