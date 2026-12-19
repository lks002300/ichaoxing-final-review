"""Parse Chaoxing (学习通) exam detail pages into question dictionaries."""
from __future__ import annotations

import html
import re
import zipfile
from pathlib import Path

import lxml.html

OBJECTIVE_LABELS = ("单选题", "多选题", "判断题", "填空题")
_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
_BLOCK_TAGS = {
    "p", "div", "li", "ul", "ol", "tr", "td", "th", "table",
    "h1", "h2", "h3", "h4", "h5", "h6", "dl", "dt", "dd", "section",
}
_TYPE_SCORE_RE = re.compile(r"[(（]\s*([^,，()（）]+?)\s*[,，]\s*([\d.]+)\s*分\s*[)）]")
_SUB_TYPE_SCORE_RE = re.compile(r"[(（]\s*([^,，()（）]+?)\s+([\d.]+)\s*分\s*[)）]")
_OPTION_PREFIX_RE = re.compile(r"^\s*([A-Za-z])\s*[\.、．\)）:：]\s*")
_OPTION_PREFIX_SPACE_RE = re.compile(r"^\s*([A-Za-z])\s+(?=\S)")
_FILL_MARK_RE = re.compile(r"^\s*[(（]\s*1\s*[)）]")
_FILL_SPLIT_RE = re.compile(r"\s*[(（]\s*\d+\s*[)）]\s*")


class BankImportError(Exception):
    """Raised when a zip cannot be turned into a question bank."""


def _cls(name: str) -> str:
    return f"contains(concat(' ', normalize-space(@class), ' '), ' {name} ')"


def extract_text(el) -> str:
    """Extract readable text from an lxml element, keeping paragraphs/line breaks."""
    if el is None:
        return ""
    buf: list[str] = []

    def walk(node) -> None:
        tag = node.tag.lower() if isinstance(node.tag, str) else ""
        if tag == "br":
            buf.append("\n")
        elif tag in _BLOCK_TAGS:
            buf.append("\n")
        if node.text:
            buf.append(node.text)
        for child in node:
            if isinstance(child.tag, str):
                walk(child)
            if child.tail:
                buf.append(child.tail)
        if tag in _BLOCK_TAGS:
            buf.append("\n")

    walk(el)
    text = "".join(buf).replace("\xa0", " ").replace("\r\n", "\n").replace("\r", "\n")
    lines = [re.sub(r"[ \t\f\v]+", " ", line).strip() for line in text.split("\n")]
    text = "\n".join(lines)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _one_line(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


_DROP_TAGS = {
    "script", "style", "iframe", "object", "embed", "link", "meta", "img",
    "canvas", "video", "audio", "form", "input", "button", "textarea", "select",
    "noscript", "template",
}
_KEEP_TAGS = {
    "p", "br", "strong", "b", "em", "i", "u", "s", "span", "code", "pre",
    "sub", "sup", "ul", "ol", "li", "table", "thead", "tbody", "tr", "td", "th",
    "div", "blockquote", "hr", "font", "h1", "h2", "h3", "h4", "h5", "h6",
}
_ALLOWED_CSS = {
    "color", "background-color", "font-weight", "font-style", "font-family",
    "text-decoration", "white-space", "text-align", "margin-left", "line-height",
}


def _clean_style(style: str) -> str:
    out: list[str] = []
    for decl in (style or "").split(";"):
        if ":" not in decl:
            continue
        prop, val = decl.split(":", 1)
        prop, val = prop.strip().lower(), val.strip()
        if prop not in _ALLOWED_CSS or not val:
            continue
        if re.search(r"url\s*\(|expression\s*\(|javascript:|@import|behavior\s*:", val, re.I):
            continue
        out.append(f"{prop}:{val}")
    return ";".join(out)


def _serialize_children(el) -> str:
    parts: list[str] = []
    if el.text:
        parts.append(html.escape(el.text))
    for child in el:
        if not isinstance(child.tag, str):
            continue
        parts.append(_serialize_node(child))
        if child.tail:
            parts.append(html.escape(child.tail))
    return "".join(parts)


def _serialize_node(node) -> str:
    tag = node.tag.lower().split("}")[-1]
    if tag in _DROP_TAGS:
        return ""
    inner = _serialize_children(node)
    if tag not in _KEEP_TAGS:
        return inner
    if tag == "br":
        return "<br>"
    if tag == "hr":
        return "<hr>"
    style = _clean_style(node.get("style") or "")
    attrs = f' style="{html.escape(style, quote=True)}"' if style else ""
    if tag in ("td", "th"):
        for span_attr in ("colspan", "rowspan"):
            v = node.get(span_attr)
            if v and v.isdigit():
                attrs += f' {span_attr}="{v}"'
    return f"<{tag}{attrs}>{inner}</{tag}>"


def sanitize_html(el) -> str:
    """Return a safe HTML fragment (inline formatting preserved, scripts/styles stripped)."""
    if el is None:
        return ""
    return _serialize_children(el)


def _strip_leading_tree(root, patterns: tuple[str, ...]) -> None:
    """Remove a leading prefix (e.g. option letter or question number) from the first text node."""
    for node in root.iter():
        if not isinstance(node.tag, str):
            continue
        if node.text and node.text.strip():
            for pat in patterns:
                new = re.sub(pat, "", node.text, count=1)
                if new != node.text:
                    node.text = new
                    return
            return


def decode_html_bytes(data: bytes) -> str:
    if data.startswith(b"\xef\xbb\xbf"):
        return data.decode("utf-8-sig", errors="replace")
    if data.startswith((b"\xff\xfe", b"\xfe\xff")):
        return data.decode("utf-16", errors="replace")
    head = data[:4096].decode("ascii", errors="ignore")
    m = re.search(r"charset\s*=\s*[\"']?\s*([\w-]+)", head, re.I)
    encodings = ([m.group(1)] if m else []) + ["utf-8", "gb18030"]
    for enc in encodings:
        try:
            return data.decode(enc)
        except (UnicodeDecodeError, LookupError):
            continue
    return data.decode("utf-8", errors="replace")


def _canonical_type(raw_label: str) -> tuple[str, str | None]:
    label = re.sub(r"\s+", "", raw_label or "")
    if "单选" in label:
        return "单选题", "single"
    if "多选" in label or "不定项" in label:
        return "多选题", "multiple"
    if "判断" in label:
        return "判断题", "judge"
    if "填空" in label:
        return "填空题", "fill"
    return label or "其他题", None


def _infer_type(stem: str, option_texts: list[str], raw_answer: str) -> tuple[str, str | None]:
    """Infer the type when the source page does not state it."""
    ans = raw_answer.strip()
    if option_texts:
        joined = "".join(option_texts)
        if len(option_texts) == 2 and "对" in joined and "错" in joined:
            return "判断题", "judge"
        if ans and re.fullmatch(r"[A-Za-z](?:[\s,，、;；/]*[A-Za-z])+", ans):
            letters = {c.upper() for c in ans if c.isalpha()}
            if len(letters) >= 2:
                return "多选题", "multiple"
        return "单选题", "single"
    if re.search(r"_{2,}|（\s*）|\(\s*\)", stem):
        if raw_answer:
            return "填空题", "fill"
    return "其他题", None


def parse_fill_answers(raw: str) -> list[str]:
    s = _one_line(raw)
    if not s:
        return []
    if _FILL_MARK_RE.match(s):
        parts = [p.strip() for p in _FILL_SPLIT_RE.split(s) if p.strip()]
        if parts:
            return parts
    return [s]


def _parse_choice_answer(raw: str, objective_type: str, option_keys: list[str], options: list[dict]) -> list[str] | None:
    text = raw.strip()
    if not text:
        return None
    upper = text.upper()
    if objective_type == "judge":
        m = re.fullmatch(r"([A-Z])", upper)
        if m and m.group(1) in option_keys:
            return [m.group(1)]
        compact = re.sub(r"\s+", "", text)
        if compact in ("对", "正确", "√", "✓", "T", "TRUE", "是", "Y", "YES"):
            target = "对"
        elif compact in ("错", "错误", "×", "✗", "X", "F", "FALSE", "否", "N", "NO"):
            target = "错"
        else:
            for o in options:
                if compact == re.sub(r"\s+", "", o["text"]):
                    return [o["key"]]
            return None
        for o in options:
            t = o["text"]
            if target == "对" and ("对" in t or "正确" in t):
                return [o["key"]]
            if target == "错" and ("错" in t):
                return [o["key"]]
        return None
    if objective_type == "single":
        for ch in upper:
            if "A" <= ch <= "Z" and ch in option_keys:
                return [ch]
        for o in options:
            if _one_line(text) == _one_line(o["text"]):
                return [o["key"]]
        return None
    # multiple
    found = sorted({ch for ch in upper if "A" <= ch <= "Z"})
    if found and all(k in option_keys for k in found):
        return found
    return None


def _extract_options(node) -> list[dict]:
    option_els = node.xpath(f".//ul[{_cls('qtDetail')}]/li")
    if not option_els:
        option_els = node.xpath(f".//ul[{_cls('mark_letter')}]/li")
    options: list[dict] = []
    for li in option_els:
        text = _one_line(extract_text(li))
        if not text:
            continue
        m = _OPTION_PREFIX_RE.match(text) or _OPTION_PREFIX_SPACE_RE.match(text)
        if m and len(text) > m.end():
            text = text[m.end():].strip()
        if text:
            clone = lxml.html.fromstring(lxml.html.tostring(li, encoding="unicode"))
            _strip_leading_tree(clone, (r"^\s*[A-Za-z]\s*[\.、．\)）:：]\s*", r"^\s*[A-Za-z]\s+"))
            options.append({
                "key": _LETTERS[len(options)],
                "text": text,
                "textHtml": sanitize_html(clone).strip(),
            })
    return options


def _extract_raw_answer(node) -> str:
    answer_els = node.xpath(f".//*[{_cls('rightAnswerContent')}]")
    if answer_els:
        return "\n".join(t for t in (extract_text(el) for el in answer_els) if t)
    # Newer pages omit rightAnswerContent and put the answer in <dl class="... colorGreen"><dd>…</dd></dl>.
    parts: list[str] = []
    for dd in node.xpath(f".//dl[{_cls('colorGreen')}]/dd"):
        t = extract_text(dd)
        if t:
            parts.append(t)
    return "\n".join(parts)


def _node_qid(node, index: int) -> str:
    qid = (node.get("data") or "").strip()
    if not qid:
        node_id = node.get("id") or ""
        qid = node_id[len("question"):] if node_id.startswith("question") else f"q{index}"
    return qid


def _parse_type_score(h3) -> tuple[str, float]:
    if h3 is None:
        return "", 0.0
    shallow = h3.xpath(f".//span[{_cls('colorShallow')}]")
    meta_text = _one_line(extract_text(shallow[0])) if shallow else _one_line(extract_text(h3))
    m = (
        _TYPE_SCORE_RE.search(meta_text)
        or _TYPE_SCORE_RE.search(_one_line(extract_text(h3)))
        or _SUB_TYPE_SCORE_RE.search(meta_text)
    )
    if not m:
        return "", 0.0
    raw_label = m.group(1).strip()
    try:
        score = float(m.group(2))
    except ValueError:
        score = 0.0
    return raw_label, score


def _extract_question(
    node,
    seen_ids: set[str],
    index: int,
    *,
    sub_question: bool = False,
    qid_base: str | None = None,
) -> tuple[dict | None, list[str]]:
    warnings: list[str] = []
    h3 = node.xpath(f".//h3[{_cls('mark_name')}]")
    h3 = h3[0] if h3 else None

    raw_label, score = _parse_type_score(h3)
    type_label, objective_type = _canonical_type(raw_label)

    stem_el = node.xpath(f".//span[{_cls('qtContent')}]")
    stem_html = ""
    if stem_el:
        stem = extract_text(stem_el[0])
        stem_html = sanitize_html(stem_el[0])
    elif sub_question:
        clone = lxml.html.fromstring(lxml.html.tostring(node, encoding="unicode"))
        for el in clone.xpath(f".//*[{_cls('mark_answer')}]"):
            el.drop_tree()
        for el in clone.xpath(f".//h3[{_cls('mark_name')}]"):
            el.drop_tree()
        stem = extract_text(clone)
        stem_html = sanitize_html(clone).strip()
    elif h3 is not None:
        clone = lxml.html.fromstring(lxml.html.tostring(h3, encoding="unicode"))
        for sh in clone.xpath(f".//span[{_cls('colorShallow')}]"):
            sh.drop_tree()
        stem = re.sub(r"^\s*\d+\s*[\.、．]?\s*", "", extract_text(clone))
        _strip_leading_tree(clone, (r"^\s*\d+\s*[\.、．]?\s*",))
        stem_html = sanitize_html(clone).strip()
    else:
        stem = ""
    if not stem:
        warnings.append(f"第 {index} 题缺少题干，已跳过")
        return None, warnings

    options = _extract_options(node)
    option_texts = [o["text"] for o in options]
    raw_answer = _extract_raw_answer(node)

    if not type_label or type_label == "其他题":
        type_label, objective_type = _infer_type(stem, option_texts, raw_answer)

    analysis_el = node.xpath(f".//*[{_cls('qtAnalysis')}]")
    analysis = extract_text(analysis_el[0]) if analysis_el else ""

    knowledge: list[str] = []
    for a in node.xpath(f".//*[{_cls('know-point')}]//a"):
        k = _one_line(a.get("title") or extract_text(a))
        if k and k not in knowledge:
            knowledge.append(k)

    kind = "objective" if objective_type else "subjective"
    answer: list[str] = []
    reference = ""
    note_warning = None

    if objective_type in ("single", "multiple", "judge"):
        if not options:
            if objective_type == "judge":
                options = [{"key": "A", "text": "对"}, {"key": "B", "text": "错"}]
            else:
                note_warning = "缺少选项"
        if not note_warning:
            option_keys = [o["key"] for o in options]
            parsed = _parse_choice_answer(raw_answer, objective_type, option_keys, options)
            if parsed:
                answer = parsed
            else:
                note_warning = "未识别到有效正确答案" if raw_answer.strip() else "未找到正确答案"
    elif objective_type == "fill":
        parsed_fill = parse_fill_answers(raw_answer)
        if parsed_fill:
            answer = parsed_fill
        else:
            note_warning = "未找到正确答案"
    else:
        reference = raw_answer.strip()
        if not reference:
            note_warning = "原页面未提供参考答案"
            reference = "（原页面未提供参考答案）"
        objective_type = None
        options = []

    if note_warning:
        warnings.append(f"第 {index} 题（{type_label}）{note_warning}，已按主观题处理")
        kind = "subjective"
        objective_type = None
        options = []
        answer = []
        reference = raw_answer.strip() or "（原页面未提供参考答案）"

    qid = qid_base if qid_base is not None else _node_qid(node, index)
    base_qid, n = qid, 1
    while qid in seen_ids:
        n += 1
        qid = f"{base_qid}-{n}"
    seen_ids.add(qid)

    return {
        "id": qid,
        "type": type_label,
        "kind": kind,
        "objectiveType": objective_type,
        "score": score,
        "stem": stem,
        "stemHtml": stem_html,
        "options": options,
        "answer": answer,
        "reference": reference,
        "analysis": analysis,
        "knowledge": knowledge,
    }, warnings


def _extract_composite(node, seen_ids: set[str], index: int) -> tuple[dict | None, list[str]]:
    """Composite (阅读理解/综合题): shared material + several sub-questions on one page."""
    warnings: list[str] = []
    items = node.xpath(f".//div[{_cls('mark_item')}][.//h3[{_cls('mark_name')}]]")
    stem_el = node.xpath(f".//span[{_cls('qtContent')}]")
    material = extract_text(stem_el[0]) if stem_el else ""
    material_html = sanitize_html(stem_el[0]) if stem_el else ""

    def inside_subitem(el) -> bool:
        for anc in el.xpath(f"ancestor::div[{_cls('mark_item')}]"):
            if any(p is node for p in anc.iterancestors()):
                return True
        return False

    parent_h3 = None
    for h in node.xpath(f".//h3[{_cls('mark_name')}]"):
        if not inside_subitem(h):
            parent_h3 = h
            break
    raw_label, score = _parse_type_score(parent_h3)
    type_label = raw_label or "综合题"

    base_qid = _node_qid(node, index)
    qid, n = base_qid, 1
    while qid in seen_ids:
        n += 1
        qid = f"{base_qid}-{n}"
    seen_ids.add(qid)

    sub_questions: list[dict] = []
    for sub_no, item in enumerate(items, 1):
        sub, warns = _extract_question(
            item, seen_ids, index, sub_question=True, qid_base=f"{qid}-{sub_no}"
        )
        warnings.extend(warns)
        if sub is None:
            continue
        sub_questions.append({
            "id": sub["id"],
            "no": len(sub_questions) + 1,
            "type": sub["type"],
            "kind": sub["kind"],
            "objectiveType": sub["objectiveType"],
            "score": sub["score"],
            "stem": sub["stem"],
            "stemHtml": sub.get("stemHtml", ""),
            "options": sub["options"],
            "answer": sub["answer"],
            "reference": sub["reference"],
            "analysis": sub["analysis"],
        })
    if not sub_questions:
        warnings.append(f"第 {index} 题缺少子题，已跳过")
        return None, warnings

    analysis = ""
    for el in node.xpath(f".//*[{_cls('qtAnalysis')}]"):
        if not inside_subitem(el):
            analysis = extract_text(el)
            break
    knowledge: list[str] = []
    for a in node.xpath(f".//*[{_cls('know-point')}]//a"):
        if inside_subitem(a):
            continue
        k = _one_line(a.get("title") or extract_text(a))
        if k and k not in knowledge:
            knowledge.append(k)
    return {
        "id": qid,
        "type": type_label,
        "kind": "composite",
        "objectiveType": None,
        "score": score,
        "stem": material,
        "stemHtml": material_html,
        "options": [],
        "answer": [],
        "reference": "",
        "analysis": analysis,
        "knowledge": knowledge,
        "subQuestions": sub_questions,
    }, warnings


def parse_html(text: str | bytes) -> dict:
    """Parse one saved Chaoxing exam page."""
    if isinstance(text, bytes):
        text = decode_html_bytes(text)
    text = re.sub(r"^\s*<\?xml[^>]*\?>", "", text, count=1)
    try:
        doc = lxml.html.fromstring(text)
    except (lxml.etree.ParserError, ValueError) as exc:
        raise BankImportError(f"页面解析失败：{exc}") from exc

    nodes = doc.xpath(f"//div[{_cls('questionLi')}]")
    questions: list[dict] = []
    warnings: list[str] = []
    seen_ids: set[str] = set()
    for node in nodes:
        items = node.xpath(f".//div[{_cls('mark_item')}][.//h3[{_cls('mark_name')}]]")
        if items:
            index = len(questions) + 1
            question, warns = _extract_composite(node, seen_ids, index)
            warnings.extend(warns)
            if question is not None:
                questions.append(question)
            continue
        index = len(questions) + 1
        question, warns = _extract_question(node, seen_ids, index)
        warnings.extend(warns)
        if question is not None:
            questions.append(question)
    return {"questions": questions, "warnings": warnings}


def parse_zip(zip_path: str | Path) -> dict:
    """Read a zip archive and extract every question from its HTML pages."""
    path = Path(zip_path)
    if not path.exists():
        raise BankImportError("找不到所选文件，请重新选择")
    if not path.is_file() or not zipfile.is_zipfile(path):
        raise BankImportError("不是有效的 ZIP 压缩包，请重新打包后再导入")

    questions: list[dict] = []
    warnings: list[str] = []
    html_files: list[str] = []
    seen_ids: set[str] = set()
    try:
        with zipfile.ZipFile(path) as zf:
            infos = [
                i for i in zf.infolist()
                if not i.is_dir()
                and i.filename.lower().endswith((".html", ".htm"))
                and "__MACOSX" not in i.filename.replace("\\", "/").split("/")
            ]
            if not infos:
                raise BankImportError("压缩包中没有 HTML 页面，请确认打包的是学习通「查看详情」页面")
            for info in infos:
                if info.file_size > 80 * 1024 * 1024:
                    continue
                try:
                    data = zf.read(info)
                except (zipfile.BadZipFile, RuntimeError, OSError):
                    continue
                text = decode_html_bytes(data)
                if "questionLi" not in text:
                    continue
                parsed = parse_html(text)
                if not parsed["questions"]:
                    continue
                html_files.append(info.filename)
                for q in parsed["questions"]:
                    qid, n = q["id"], 1
                    while qid in seen_ids:
                        n += 1
                        qid = f"{q['id']}-{n}"
                    q["id"] = qid
                    seen_ids.add(qid)
                    questions.append(q)
                warnings.extend(parsed["warnings"])
    except BankImportError:
        raise
    except zipfile.BadZipFile as exc:
        raise BankImportError("压缩包已损坏或格式不受支持") from exc

    if not questions:
        raise BankImportError("未能从压缩包中识别出题目，请确认 ZIP 内是学习通考试的「查看详情」页面源代码")
    return {
        "questions": questions,
        "warnings": warnings,
        "html_files": html_files,
    }


def type_counts(questions: list[dict]) -> list[dict]:
    """Return [{type, count}] in canonical order (objective types first)."""
    counts: dict[str, int] = {}
    for q in questions:
        counts[q["type"]] = counts.get(q["type"], 0) + 1
    ordered: list[dict] = []
    for label in OBJECTIVE_LABELS:
        if label in counts:
            ordered.append({"type": label, "count": counts.pop(label)})
    for label, count in counts.items():
        ordered.append({"type": label, "count": count})
    return ordered
