"""Persistent question-bank service: banks, study sessions, exams and wrong books."""
from __future__ import annotations

import copy
import json
import os
import random
import re
import sys
import time
import unicodedata
import uuid
from pathlib import Path

from .parser import OBJECTIVE_LABELS, BankImportError, parse_zip, type_counts

_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"


class AppError(Exception):
    """A user-facing error (shown as-is in the UI)."""


def _default_data_dir() -> Path:
    """Portable data folder: <folder containing the exe (or app.py)>/data."""
    if getattr(sys, "frozen", False):
        base = Path(sys.executable).resolve().parent
    else:
        base = Path(__file__).resolve().parent.parent
    return base / "data"


def _new_id(prefix: str) -> str:
    return prefix + uuid.uuid4().hex[:12]


def _norm_fill(text: str) -> str:
    s = unicodedata.normalize("NFKC", str(text or "")).casefold().strip()
    return re.sub(r"\s+", " ", s)


def _ordered_types(questions) -> list[str]:
    labels: list[str] = []
    counts: dict[str, int] = {}
    for q in questions:
        counts[q["type"]] = counts.get(q["type"], 0) + 1
    for label in OBJECTIVE_LABELS:
        if label in counts:
            labels.append(label)
    for label in counts:
        if label not in labels:
            labels.append(label)
    return labels


class BankService:
    def __init__(self, data_dir: str | Path | None = None, rng: random.Random | None = None, clock=None):
        self.data_dir = Path(data_dir) if data_dir else _default_data_dir()
        self.data_file = self.data_dir / "data.json"
        self.rng = rng or random.Random()
        self.clock = clock or (lambda: int(time.time() * 1000))
        self.load_warning: str | None = None
        self.state = self._load()

    # ------------------------------------------------------------------ storage
    def _default_state(self) -> dict:
        return {
            "version": 1,
            "banks": [],
            "activeBankId": None,
            "wrongBooks": {},
            "study": {},
            "wrongPractice": {},
            "exam": {"current": None, "draft": None, "history": []},
        }

    def _load(self) -> dict:
        state = self._default_state()
        if not self.data_file.exists():
            return state
        try:
            raw = json.loads(self.data_file.read_text(encoding="utf-8"))
            if not isinstance(raw, dict) or not isinstance(raw.get("banks"), list):
                raise ValueError("bad data shape")
        except Exception:
            backup = self.data_file.with_name(f"data.corrupt-{int(time.time())}.json")
            try:
                os.replace(self.data_file, backup)
            except OSError:
                pass
            self.load_warning = "本地数据文件损坏，已备份并重新开始"
            return state
        state.update({k: v for k, v in raw.items() if k in state})
        for key, factory in (("wrongBooks", dict), ("study", dict), ("wrongPractice", dict)):
            if not isinstance(state.get(key), dict):
                state[key] = factory()
        exam = state.get("exam")
        if not isinstance(exam, dict):
            state["exam"] = {"current": None, "draft": None, "history": []}
        else:
            exam.setdefault("current", None)
            exam.setdefault("draft", None)
            exam.setdefault("history", [])
            if not isinstance(exam["history"], list):
                exam["history"] = []
        bank_ids = [b.get("id") for b in state["banks"] if isinstance(b, dict)]
        if state.get("activeBankId") not in bank_ids:
            state["activeBankId"] = bank_ids[0] if bank_ids else None
        return state

    def _save(self) -> None:
        try:
            self.data_dir.mkdir(parents=True, exist_ok=True)
            tmp = self.data_file.with_name("data.json.tmp")
            tmp.write_text(json.dumps(self.state, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            os.replace(tmp, self.data_file)
        except OSError as exc:
            raise AppError("无法写入程序目录下的 data 文件夹，请确认程序所在目录可写（不要放在 Program Files 或只读位置）") from exc

    # ------------------------------------------------------------------ lookups
    def _bank(self, bank_id: str) -> dict:
        for bank in self.state["banks"]:
            if bank.get("id") == bank_id:
                return bank
        raise AppError("题库不存在或已被删除")

    def _study_rec(self, bank_id: str) -> dict:
        rec = self.state["study"].setdefault(
            bank_id,
            {"settings": {"shuffleQuestions": False, "shuffleOptions": False}, "session": None, "lastStudy": None},
        )
        rec.setdefault("settings", {"shuffleQuestions": False, "shuffleOptions": False})
        rec.setdefault("session", None)
        rec.setdefault("lastStudy", None)
        return rec

    def _wrong_practice_rec(self, bank_id: str) -> dict:
        defaults = {"shuffleQuestions": True, "shuffleOptions": True}
        rec = self.state["wrongPractice"].setdefault(
            bank_id,
            {"settings": dict(defaults), "session": None, "lastPractice": None},
        )
        if not isinstance(rec.get("settings"), dict):
            rec["settings"] = dict(defaults)
        for key, value in defaults.items():
            rec["settings"].setdefault(key, value)
        rec.setdefault("session", None)
        rec.setdefault("lastPractice", None)
        return rec

    def _wrong_list(self, bank_id: str) -> list:
        return self.state["wrongBooks"].setdefault(bank_id, [])

    @staticmethod
    def _find_question(bank: dict, qid: str) -> dict:
        for q in bank["questions"]:
            if q["id"] == qid:
                return q
        raise AppError("题目不存在")

    @staticmethod
    def _clean_name(name) -> str:
        return re.sub(r"\s+", " ", str(name or "")).strip()

    def get_state(self) -> dict:
        return copy.deepcopy(self.state)

    # ------------------------------------------------------------------ banks
    def import_bank(self, name, zip_path) -> dict:
        name = self._clean_name(name)
        if not name:
            raise AppError("请输入题库名称")
        if len(name) > 40:
            raise AppError("题库名称不能超过 40 个字符")
        if any(b["name"] == name for b in self.state["banks"]):
            raise AppError("已存在同名题库，请换一个名称")
        parsed = parse_zip(zip_path)
        bank_id = _new_id("b")
        bank = {
            "id": bank_id,
            "name": name,
            "createdAt": self.clock(),
            "source": Path(str(zip_path)).name,
            "questions": parsed["questions"],
            "importWarnings": parsed["warnings"][:50],
        }
        self.state["banks"].append(bank)
        self.state["activeBankId"] = bank_id
        self.state["wrongBooks"][bank_id] = []
        self.state["study"][bank_id] = {
            "settings": {"shuffleQuestions": False, "shuffleOptions": False},
            "session": None,
            "lastStudy": None,
        }
        self.state["wrongPractice"][bank_id] = {
            "settings": {"shuffleQuestions": True, "shuffleOptions": True},
            "session": None,
            "lastPractice": None,
        }
        self._save()
        return {"bank_id": bank_id, "typeCounts": type_counts(bank["questions"]), "warnings": parsed["warnings"][:20]}

    def rename_bank(self, bank_id: str, name) -> None:
        bank = self._bank(bank_id)
        name = self._clean_name(name)
        if not name:
            raise AppError("请输入题库名称")
        if len(name) > 40:
            raise AppError("题库名称不能超过 40 个字符")
        if any(b["name"] == name and b["id"] != bank_id for b in self.state["banks"]):
            raise AppError("已存在同名题库，请换一个名称")
        bank["name"] = name
        self._save()

    def delete_bank(self, bank_id: str) -> dict:
        self._bank(bank_id)
        self.state["banks"] = [b for b in self.state["banks"] if b["id"] != bank_id]
        self.state["wrongBooks"].pop(bank_id, None)
        self.state["study"].pop(bank_id, None)
        self.state["wrongPractice"].pop(bank_id, None)
        exam = self.state["exam"]
        exam_discarded = False
        current = exam.get("current")
        if current and bank_id in current.get("bankIds", []):
            exam["current"] = None
            exam_discarded = True
        draft = exam.get("draft")
        if isinstance(draft, dict):
            ids = [i for i in draft.get("bankIds", []) if i != bank_id]
            draft["bankIds"] = ids
        ids = [b["id"] for b in self.state["banks"]]
        if self.state["activeBankId"] == bank_id or self.state["activeBankId"] not in ids:
            self.state["activeBankId"] = ids[0] if ids else None
        self._save()
        return {"exam_discarded": exam_discarded}

    def set_active_bank(self, bank_id: str) -> None:
        self._bank(bank_id)
        self.state["activeBankId"] = bank_id
        self._save()

    # ------------------------------------------------------------------ study
    def save_study_settings(self, bank_id: str, shuffle_questions, shuffle_options) -> None:
        self._bank(bank_id)
        rec = self._study_rec(bank_id)
        rec["settings"] = {"shuffleQuestions": bool(shuffle_questions), "shuffleOptions": bool(shuffle_options)}
        self._save()

    def _shuffled_by_type(self, questions: list[dict]) -> list[str]:
        """Shuffle inside each question type; types stay grouped in canonical order."""
        groups: dict[str, list[str]] = {}
        for q in questions:
            groups.setdefault(q["type"], []).append(q["id"])
        order: list[str] = []
        for label in _ordered_types(questions):
            ids = groups.get(label, [])
            self.rng.shuffle(ids)
            order.extend(ids)
        return order

    def _build_session(self, prefix: str, questions: list[dict], sq: bool, so: bool) -> dict:
        if sq and len(questions) > 1:
            order = self._shuffled_by_type(questions)
        else:
            order = [q["id"] for q in questions]
        option_orders: dict[str, list[str]] = {}
        if so:
            by_id = {q["id"]: q for q in questions}
            for qid in order:
                q = by_id[qid]
                if q.get("objectiveType") in ("single", "multiple") and len(q.get("options", [])) > 1:
                    keys = [o["key"] for o in q["options"]]
                    self.rng.shuffle(keys)
                    option_orders[qid] = keys
        return {
            "id": _new_id(prefix),
            "startedAt": self.clock(),
            "config": {"shuffleQuestions": sq, "shuffleOptions": so},
            "order": order,
            "optionOrders": option_orders,
            "index": 0,
            "answers": {},
        }

    def start_study(self, bank_id: str, shuffle_questions, shuffle_options) -> dict:
        bank = self._bank(bank_id)
        if not bank["questions"]:
            raise AppError("题库中没有题目")
        rec = self._study_rec(bank_id)
        sq, so = bool(shuffle_questions), bool(shuffle_options)
        rec["settings"] = {"shuffleQuestions": sq, "shuffleOptions": so}
        session = self._build_session("s", bank["questions"], sq, so)
        rec["session"] = session
        self._save()
        return {"session": copy.deepcopy(session)}

    def update_study_index(self, bank_id: str, index) -> None:
        rec = self._study_rec(bank_id)
        session = rec.get("session")
        if not session:
            raise AppError("当前没有进行中的背题")
        try:
            idx = int(index)
        except (TypeError, ValueError):
            idx = 0
        session["index"] = max(0, min(idx, max(0, len(session["order"]) - 1)))
        self._save()

    @staticmethod
    def _is_composite(q: dict) -> bool:
        return bool(q.get("subQuestions"))

    def _is_objective(self, q: dict) -> bool:
        if q.get("objectiveType"):
            return True
        if self._is_composite(q):
            return any(sub.get("objectiveType") for sub in q["subQuestions"])
        return False

    def _normalize_response(self, q: dict, response) -> list | str:
        if self._is_composite(q):
            raw = list(response) if isinstance(response, (list, tuple)) else []
            return [
                self._normalize_response(sub, raw[i] if i < len(raw) else None)
                for i, sub in enumerate(q["subQuestions"])
            ]
        ot = q.get("objectiveType")
        if ot in ("single", "multiple", "judge"):
            keys = [o["key"] for o in q.get("options", [])]
            if isinstance(response, (list, tuple)):
                raw = list(response)
            elif response in (None, ""):
                raw = []
            else:
                raw = [response]
            vals = {str(x).strip().upper() for x in raw if x is not None}
            return sorted(v for v in vals if v in keys)
        if ot == "fill":
            blanks = len(q.get("answer", []))
            if isinstance(response, (list, tuple)):
                raw = list(response)
            elif response is None:
                raw = []
            else:
                raw = [response]
            return [str(raw[i]).strip() if i < len(raw) and raw[i] is not None else "" for i in range(blanks)]
        if response is None:
            return ""
        return str(response)[:50000]

    @staticmethod
    def _is_answered(q: dict, resp) -> bool:
        subs = q.get("subQuestions")
        if subs:
            pairs = [(sub, resp[i] if isinstance(resp, (list, tuple)) and i < len(resp) else None) for i, sub in enumerate(subs)]
            obj_pairs = [(sub, r) for sub, r in pairs if sub.get("objectiveType")]
            if obj_pairs:
                return all(BankService._is_answered(sub, r) for sub, r in obj_pairs)
            return any(BankService._is_answered(sub, r) for sub, r in pairs)
        ot = q.get("objectiveType")
        if ot in ("single", "multiple", "judge"):
            return bool(resp)
        if ot == "fill":
            return any(str(x).strip() for x in resp)
        return bool(str(resp).strip())

    def _evaluate(self, q: dict, response) -> dict:
        resp = self._normalize_response(q, response)
        if self._is_composite(q):
            sub_results = []
            any_obj = False
            obj_answered_all = True
            obj_all_correct = True
            for sub, sub_resp in zip(q["subQuestions"], resp):
                ev = self._evaluate(sub, sub_resp)
                sub_results.append({
                    "id": sub["id"],
                    "response": sub_resp,
                    "answered": ev["answered"],
                    "status": ev["status"],
                })
                if sub.get("objectiveType"):
                    any_obj = True
                    if not ev["answered"]:
                        obj_answered_all = False
                    if ev["status"] != "correct":
                        obj_all_correct = False
            if any_obj:
                answered = obj_answered_all
                status = "correct" if (obj_answered_all and obj_all_correct) else "wrong"
            else:
                answered = any(sr["answered"] for sr in sub_results)
                status = "ungraded"
            return {"response": resp, "answered": answered, "status": status, "subResults": sub_results}
        ot = q.get("objectiveType")
        answered = self._is_answered(q, resp)
        if ot in ("single", "multiple", "judge"):
            correct = answered and set(resp) == set(q.get("answer", []))
            return {"response": resp, "answered": answered, "status": "correct" if correct else "wrong"}
        if ot == "fill":
            expected = q.get("answer", [])
            correct = (
                answered
                and len(resp) == len(expected)
                and all(_norm_fill(a) == _norm_fill(b) for a, b in zip(resp, expected))
            )
            return {"response": resp, "answered": answered, "status": "correct" if correct else "wrong"}
        return {"response": resp, "answered": answered, "status": "ungraded"}

    def study_submit_answer(self, bank_id: str, qid: str, response) -> dict:
        bank = self._bank(bank_id)
        rec = self._study_rec(bank_id)
        session = rec.get("session")
        if not session:
            raise AppError("当前没有进行中的背题")
        if qid not in session["order"]:
            raise AppError("题目不在本轮背题中")
        existing = session["answers"].get(qid)
        if existing is not None:
            return {"answer": copy.deepcopy(existing), "wrongAdded": False, "wrongId": None, "already": True}
        q = self._find_question(bank, qid)
        ev = self._evaluate(q, response)
        if self._is_objective(q) and not ev["answered"]:
            raise AppError("请先作答后再确认")
        record = {"response": ev["response"], "answered": ev["answered"], "status": ev["status"], "submittedAt": self.clock()}
        if ev.get("subResults") is not None:
            record["subResults"] = ev["subResults"]
        session["answers"][qid] = record
        wrong_id = None
        wrong_added = False
        if ev["status"] == "wrong":
            entry, _created = self._add_wrong_snapshot(bank, q, source="study", increment_existing=True)
            wrong_id = entry["id"]
            wrong_added = True
        self._save()
        return {"answer": copy.deepcopy(record), "wrongAdded": wrong_added, "wrongId": wrong_id, "already": False}

    def _summarize_session(self, session: dict, by_id: dict) -> dict:
        total = 0
        correct = wrong = ungraded = answered = 0
        for qid in session["order"]:
            q = by_id.get(qid)
            if not q:
                continue
            total += 1
            ans = session["answers"].get(qid)
            if not ans:
                continue
            answered += 1
            if ans.get("status") == "correct":
                correct += 1
            elif ans.get("status") == "wrong":
                wrong += 1
            else:
                ungraded += 1
        objective_answered = correct + wrong
        return {
            "total": total,
            "answered": answered,
            "correct": correct,
            "wrong": wrong,
            "ungraded": ungraded,
            "unanswered": total - answered,
            "objectiveAnswered": objective_answered,
            "accuracy": round(correct * 100.0 / objective_answered, 1) if objective_answered else None,
            "finishedAt": self.clock(),
        }

    def finish_study(self, bank_id: str) -> dict:
        bank = self._bank(bank_id)
        rec = self._study_rec(bank_id)
        session = rec.get("session")
        if not session:
            raise AppError("当前没有进行中的背题")
        by_id = {q["id"]: q for q in bank["questions"]}
        summary = self._summarize_session(session, by_id)
        rec["lastStudy"] = summary
        rec["session"] = None
        self._save()
        return {"summary": summary}

    # ------------------------------------------------------------------ wrong-book practice
    def _wrong_entries_by_qid(self, bank_id: str) -> dict[str, dict]:
        result: dict[str, dict] = {}
        for entry in self._wrong_list(bank_id):
            if not isinstance(entry, dict):
                continue
            q = entry.get("question")
            if isinstance(q, dict) and q.get("id") and q["id"] not in result:
                result[q["id"]] = entry
        return result

    def save_wrong_practice_settings(self, bank_id: str, shuffle_questions, shuffle_options) -> None:
        self._bank(bank_id)
        rec = self._wrong_practice_rec(bank_id)
        rec["settings"] = {"shuffleQuestions": bool(shuffle_questions), "shuffleOptions": bool(shuffle_options)}
        self._save()

    def start_wrong_practice(self, bank_id: str, shuffle_questions=True, shuffle_options=True) -> dict:
        self._bank(bank_id)
        questions = [entry["question"] for entry in self._wrong_entries_by_qid(bank_id).values()]
        if not questions:
            raise AppError("错题本中还没有错题")
        rec = self._wrong_practice_rec(bank_id)
        sq, so = bool(shuffle_questions), bool(shuffle_options)
        rec["settings"] = {"shuffleQuestions": sq, "shuffleOptions": so}
        session = self._build_session("wp", questions, sq, so)
        rec["session"] = session
        self._save()
        return {"session": copy.deepcopy(session)}

    def update_wrong_practice_index(self, bank_id: str, index) -> None:
        self._bank(bank_id)
        rec = self._wrong_practice_rec(bank_id)
        session = rec.get("session")
        if not session:
            raise AppError("当前没有进行中的错题刷题")
        try:
            idx = int(index)
        except (TypeError, ValueError):
            idx = 0
        session["index"] = max(0, min(idx, max(0, len(session["order"]) - 1)))
        self._save()

    def wrong_practice_submit_answer(self, bank_id: str, qid: str, response) -> dict:
        self._bank(bank_id)
        rec = self._wrong_practice_rec(bank_id)
        session = rec.get("session")
        if not session:
            raise AppError("当前没有进行中的错题刷题")
        if qid not in session["order"]:
            raise AppError("题目不在本轮错题刷题中")
        existing = session["answers"].get(qid)
        if existing is not None:
            return {"answer": copy.deepcopy(existing), "wrongAdded": False, "wrongId": None, "already": True}
        entry = self._wrong_entries_by_qid(bank_id).get(qid)
        if not entry:
            raise AppError("题目已不在错题本中")
        q = entry["question"]
        ev = self._evaluate(q, response)
        if self._is_objective(q) and not ev["answered"]:
            raise AppError("请先作答后再确认")
        record = {"response": ev["response"], "answered": ev["answered"], "status": ev["status"], "submittedAt": self.clock()}
        if ev.get("subResults") is not None:
            record["subResults"] = ev["subResults"]
        # Already in the wrong book: practicing never adds, removes or re-counts entries.
        session["answers"][qid] = record
        self._save()
        return {"answer": copy.deepcopy(record), "wrongAdded": False, "wrongId": entry.get("id"), "already": False}

    def finish_wrong_practice(self, bank_id: str) -> dict:
        self._bank(bank_id)
        rec = self._wrong_practice_rec(bank_id)
        session = rec.get("session")
        if not session:
            raise AppError("当前没有进行中的错题刷题")
        by_id = {qid: entry["question"] for qid, entry in self._wrong_entries_by_qid(bank_id).items()}
        summary = self._summarize_session(session, by_id)
        rec["lastPractice"] = summary
        rec["session"] = None
        self._save()
        return {"summary": summary}

    # ------------------------------------------------------------------ wrong book
    def _add_wrong_snapshot(self, bank: dict, question: dict, source: str, increment_existing: bool = True):
        now = self.clock()
        entries = self._wrong_list(bank["id"])
        for entry in entries:
            if entry.get("questionId") == question["id"]:
                if increment_existing:
                    entry["wrongCount"] = int(entry.get("wrongCount", 1)) + 1
                    entry["lastWrongAt"] = now
                    entry["updatedAt"] = now
                return entry, False
        entry = {
            "id": _new_id("w"),
            "questionId": question["id"],
            "bankId": bank["id"],
            "source": source,
            "wrongCount": 1,
            "addedAt": now,
            "lastWrongAt": now,
            "updatedAt": now,
            "note": "",
            "question": copy.deepcopy(question),
        }
        entries.append(entry)
        return entry, True

    def add_wrong_from_question(self, bank_id: str, qid: str, source: str = "study") -> dict:
        bank = self._bank(bank_id)
        q = self._find_question(bank, qid)
        src = source if source in ("study", "manual", "exam") else "manual"
        entry, created = self._add_wrong_snapshot(bank, q, source=src, increment_existing=False)
        self._save()
        return {"wrong_id": entry["id"], "created": created}

    def add_wrongs_from_bank(self, bank_id: str, qids) -> dict:
        bank = self._bank(bank_id)
        if not isinstance(qids, (list, tuple)):
            raise AppError("请选择要添加的题目")
        added = 0
        for qid in qids:
            q = self._find_question(bank, str(qid))
            _entry, created = self._add_wrong_snapshot(bank, q, source="manual", increment_existing=False)
            if created:
                added += 1
        self._save()
        return {"added": added}

    def _validate_stem(self, value) -> str:
        stem = str(value or "").strip()
        if not stem:
            raise AppError("请填写题干")
        if len(stem) > 8000:
            raise AppError("题干过长，请控制在 8000 字以内")
        return stem

    @staticmethod
    def _validate_note(value) -> str:
        note = str(value or "").strip()
        if len(note) > 5000:
            raise AppError("笔记过长，请控制在 5000 字以内")
        return note

    @staticmethod
    def _validate_analysis(value) -> str:
        return str(value or "").strip()

    def _choice_fields(self, raw_options, raw_answer, objective_type: str) -> tuple[list[dict], list[str]]:
        if not isinstance(raw_options, (list, tuple)):
            raise AppError("选项格式不正确")
        options: list[dict] = []
        old_to_new: dict[str, str] = {}
        for item in raw_options:
            if isinstance(item, dict):
                old_key = str(item.get("key", "")).strip().upper()
                text = str(item.get("text", "") or "").strip()
            else:
                old_key, text = "", str(item or "").strip()
            if not text:
                continue
            if len(options) >= 8:
                raise AppError("选项最多 8 个")
            new_key = _LETTERS[len(options)]
            if old_key:
                old_to_new[old_key] = new_key
            options.append({"key": new_key, "text": text})
        if len(options) < 2:
            raise AppError("选择题至少需要两个非空选项")
        if not isinstance(raw_answer, (list, tuple)):
            raw_answer = [raw_answer]
        mapped = set()
        for a in raw_answer:
            k = str(a or "").strip().upper()
            if not k:
                continue
            if k in old_to_new:
                mapped.add(old_to_new[k])
            elif k in {o["key"] for o in options}:
                mapped.add(k)
        keys = [o["key"] for o in options]
        mapped = {k for k in mapped if k in keys}
        if not mapped:
            raise AppError("请设置正确答案")
        if objective_type == "single" and len(mapped) != 1:
            raise AppError("单选题只能有一个正确答案")
        return options, sorted(mapped)

    def _fill_fields(self, raw_blanks) -> list[str]:
        if isinstance(raw_blanks, str):
            raw_blanks = [raw_blanks]
        if not isinstance(raw_blanks, (list, tuple)) or not raw_blanks:
            raise AppError("请填写填空题的答案")
        if len(raw_blanks) > 5:
            raise AppError("填空题最多支持 5 个空")
        blanks = [str(x or "").strip() for x in raw_blanks]
        if any(not b for b in blanks):
            raise AppError("请填写所有空的答案")
        return blanks

    def _build_manual_question(self, payload: dict) -> dict:
        if not isinstance(payload, dict):
            raise AppError("提交的数据无效")
        ot = payload.get("objectiveType")
        if ot not in ("single", "multiple", "judge", "fill", None):
            raise AppError("题型无效")
        stem = self._validate_stem(payload.get("stem"))
        analysis = self._validate_analysis(payload.get("analysis"))
        options: list[dict] = []
        answer: list[str] = []
        reference = ""
        if ot in ("single", "multiple"):
            options, answer = self._choice_fields(payload.get("options") or [], payload.get("answer"), ot)
            label = "单选题" if ot == "single" else "多选题"
        elif ot == "judge":
            options = [{"key": "A", "text": "对"}, {"key": "B", "text": "错"}]
            raw = payload.get("answer")
            if isinstance(raw, (list, tuple)):
                raw = "".join(str(x) for x in raw)
            val = str(raw or "").strip().upper()
            if val in ("对", "正确", "A", "√", "T", "TRUE"):
                answer = ["A"]
            elif val in ("错", "错误", "B", "×", "F", "FALSE"):
                answer = ["B"]
            else:
                raise AppError("请选择判断题的正确答案")
            label = "判断题"
        elif ot == "fill":
            blanks = payload.get("fillAnswers")
            if blanks is None:
                blanks = payload.get("answer")
            answer = self._fill_fields(blanks)
            label = "填空题"
        else:
            reference = str(payload.get("reference") or "").strip()
            if not reference:
                raise AppError("请填写参考答案")
            label = "简答题"
        return {
            "id": _new_id("m"),
            "type": label,
            "kind": "objective" if ot else "subjective",
            "objectiveType": ot,
            "score": 0.0,
            "stem": stem,
            "options": options,
            "answer": answer,
            "reference": reference,
            "analysis": analysis,
            "knowledge": [],
        }

    def create_manual_wrong(self, bank_id: str, payload: dict) -> dict:
        self._bank(bank_id)
        question = self._build_manual_question(payload)
        now = self.clock()
        entry = {
            "id": _new_id("w"),
            "questionId": question["id"],
            "bankId": bank_id,
            "source": "manual",
            "wrongCount": 1,
            "addedAt": now,
            "lastWrongAt": now,
            "updatedAt": now,
            "note": self._validate_note((payload or {}).get("note")),
            "question": question,
        }
        self._wrong_list(bank_id).append(entry)
        self._save()
        return {"wrong_id": entry["id"]}

    def update_wrong(self, bank_id: str, wrong_id: str, payload: dict) -> dict:
        self._bank(bank_id)
        if not isinstance(payload, dict):
            raise AppError("提交的数据无效")
        entry = next((e for e in self._wrong_list(bank_id) if e.get("id") == wrong_id), None)
        if not entry:
            raise AppError("错题不存在或已被删除")
        q = entry["question"]
        ot = q.get("objectiveType")
        stem = self._validate_stem(payload.get("stem", q.get("stem")))
        analysis = self._validate_analysis(payload.get("analysis", q.get("analysis", "")))
        note = self._validate_note(payload.get("note", entry.get("note", "")))
        if ot in ("single", "multiple"):
            if "options" in payload and payload["options"] is not None:
                options, answer = self._choice_fields(payload["options"], payload.get("answer"), ot)
            else:
                options = q.get("options", [])
                raw_ans = payload.get("answer", q.get("answer", []))
                options, answer = self._choice_fields(options, raw_ans, ot)
            q["options"], q["answer"] = options, answer
        elif ot == "judge":
            raw = payload.get("answer", q.get("answer", ["A"]))
            if isinstance(raw, (list, tuple)):
                raw = "".join(str(x) for x in raw)
            val = str(raw or "").strip().upper()
            if val in ("对", "正确", "A", "√"):
                q["answer"] = ["A"]
            elif val in ("错", "错误", "B", "×"):
                q["answer"] = ["B"]
            else:
                raise AppError("请选择判断题的正确答案")
            q["options"] = [{"key": "A", "text": "对"}, {"key": "B", "text": "错"}]
        elif ot == "fill":
            if "fillAnswers" in payload and payload["fillAnswers"] is not None:
                q["answer"] = self._fill_fields(payload["fillAnswers"])
            elif "answer" in payload:
                q["answer"] = self._fill_fields(payload["answer"])
        else:
            reference = str(payload.get("reference", q.get("reference", "")) or "").strip()
            if not reference:
                raise AppError("请填写参考答案")
            q["reference"] = reference
        q["stem"] = stem
        q["analysis"] = analysis
        entry["note"] = note
        entry["updatedAt"] = self.clock()
        self._save()
        return {"wrong_id": wrong_id}

    def delete_wrong(self, bank_id: str, wrong_id: str) -> None:
        self._bank(bank_id)
        entries = self._wrong_list(bank_id)
        idx = next((i for i, e in enumerate(entries) if e.get("id") == wrong_id), None)
        if idx is None:
            raise AppError("错题不存在或已被删除")
        entries.pop(idx)
        self._save()

    # ------------------------------------------------------------------ exam
    @staticmethod
    def _available_types(banks: list[dict]) -> dict[str, int]:
        counts: dict[str, int] = {}
        for bank in banks:
            for q in bank["questions"]:
                counts[q["type"]] = counts.get(q["type"], 0) + 1
        ordered: dict[str, int] = {}
        for label in OBJECTIVE_LABELS:
            if label in counts:
                ordered[label] = counts[label]
        for label, count in counts.items():
            if label not in ordered:
                ordered[label] = count
        return ordered

    def _selected_banks(self, bank_ids) -> list[dict]:
        if not isinstance(bank_ids, (list, tuple)):
            raise AppError("请选择题库")
        ids: list[str] = []
        for b in bank_ids:
            if str(b) not in ids:
                ids.append(str(b))
        if not ids:
            raise AppError("请至少选择一个题库")
        banks = []
        for bid in ids:
            bank = self._bank(bid)
            if bank["questions"]:
                banks.append(bank)
        if not banks:
            raise AppError("所选题库中没有题目")
        return banks

    def _clean_counts(self, counts, available: dict[str, int]) -> dict[str, int]:
        if counts is None:
            return dict(available)
        if not isinstance(counts, dict):
            raise AppError("抽题数量格式不正确")
        cleaned: dict[str, int] = {}
        for label, avail in available.items():
            raw = counts.get(label, 0)
            if isinstance(raw, bool) or raw is None or raw == "":
                raise AppError(f"请填写「{label}」的抽题数量")
            if isinstance(raw, float):
                if not raw.is_integer():
                    raise AppError(f"「{label}」的抽题数量必须是整数")
                num = int(raw)
            else:
                try:
                    num = int(raw)
                except (TypeError, ValueError):
                    raise AppError(f"「{label}」的抽题数量必须是整数")
            if num < 0:
                raise AppError(f"「{label}」的抽题数量不能为负数")
            if num > avail:
                raise AppError(f"「{label}」最多可抽取 {avail} 道题，请调整数量")
            cleaned[label] = num
        for label, raw in counts.items():
            if label not in available and raw not in (0, "0", None, ""):
                raise AppError(f"题型「{label}」不在所选题库中")
        return cleaned

    def save_exam_draft(self, bank_ids, counts) -> None:
        ids: list[str] = []
        if isinstance(bank_ids, (list, tuple)):
            valid = {b["id"] for b in self.state["banks"]}
            for b in bank_ids:
                if isinstance(b, str) and b in valid and b not in ids:
                    ids.append(b)
        clean_counts: dict[str, int] = {}
        if isinstance(counts, dict):
            for k, v in counts.items():
                if not isinstance(k, str):
                    continue
                try:
                    n = int(v)
                except (TypeError, ValueError):
                    continue
                if n >= 0 and not isinstance(v, bool):
                    clean_counts[k] = n
        self.state["exam"]["draft"] = {"bankIds": ids, "counts": clean_counts}
        self._save()

    def create_exam(self, bank_ids=None, counts=None) -> dict:
        exam_state = self.state["exam"]
        if exam_state.get("current") is not None:
            raise AppError("已有一场未完成的考试，请先继续或放弃该场考试")
        if bank_ids is None:
            if not self.state.get("activeBankId"):
                raise AppError("请先导入题库")
            bank_ids = [self.state["activeBankId"]]
        banks = self._selected_banks(bank_ids)
        available = self._available_types(banks)
        cleaned = self._clean_counts(counts, available)
        total = sum(cleaned.values())
        if total <= 0:
            raise AppError("请至少抽取一道题")
        items: list[dict] = []
        used_keys: set[str] = set()
        for label, num in cleaned.items():
            if num <= 0:
                continue
            pool = [(bank, q) for bank in banks for q in bank["questions"] if q["type"] == label]
            for bank, q in self.rng.sample(pool, num):
                key = f"{bank['id']}:{q['id']}"
                suffix = 1
                base_key = key
                while key in used_keys:
                    suffix += 1
                    key = f"{base_key}#{suffix}"
                used_keys.add(key)
                items.append({"key": key, "bankId": bank["id"], "bankName": bank["name"], "question": copy.deepcopy(q)})
        if len(items) > 1:
            self.rng.shuffle(items)
        now = self.clock()
        exam = {
            "id": _new_id("e"),
            "status": "ongoing",
            "createdAt": now,
            "startedAt": now,
            "finishedAt": None,
            "bankIds": [b["id"] for b in banks],
            "bankNames": [b["name"] for b in banks],
            "config": {"counts": cleaned, "available": available},
            "items": items,
            "answers": {},
            "result": None,
            "wrongKeys": [],
            "wrongChoice": None,
        }
        exam_state["current"] = exam
        exam_state["draft"] = {"bankIds": [b["id"] for b in banks], "counts": cleaned}
        self._save()
        return {"exam": copy.deepcopy(exam)}

    def _current_exam(self) -> dict:
        exam = self.state["exam"].get("current")
        if not exam:
            raise AppError("当前没有考试")
        return exam

    def save_exam_answer(self, key: str, response) -> dict:
        exam = self._current_exam()
        if exam.get("status") != "ongoing":
            raise AppError("考试已交卷，不能再修改答案")
        item = next((it for it in exam["items"] if it["key"] == key), None)
        if not item:
            raise AppError("题目不存在")
        resp = self._normalize_response(item["question"], response)
        exam["answers"][key] = resp
        self._save()
        return {"answer": resp}

    def submit_exam(self) -> dict:
        exam = self._current_exam()
        if exam.get("status") != "ongoing":
            raise AppError("本场考试已经交卷")
        items = exam["items"]
        now = self.clock()
        by_type: dict[str, dict] = {}
        correct = wrong = objective_total = subjective_total = 0
        unanswered = unanswered_objective = 0
        wrong_keys: list[str] = []
        for it in items:
            q = it["question"]
            resp = exam["answers"].get(it["key"])
            if resp is None:
                resp = self._normalize_response(q, None)
            answered = self._is_answered(q, resp)
            if not answered:
                unanswered += 1
            label = q["type"]
            stat = by_type.setdefault(
                label, {"type": label, "total": 0, "objective": 0, "correct": 0, "wrong": 0, "subjective": 0}
            )
            stat["total"] += 1
            if self._is_objective(q):
                objective_total += 1
                stat["objective"] += 1
                if not answered:
                    unanswered_objective += 1
                ev = self._evaluate(q, resp)
                if ev["status"] == "correct":
                    correct += 1
                    stat["correct"] += 1
                else:
                    wrong += 1
                    stat["wrong"] += 1
                    wrong_keys.append(it["key"])
            else:
                subjective_total += 1
                stat["subjective"] += 1
        type_order = _ordered_types([it["question"] for it in items])
        by_type_list = []
        for label in type_order:
            st = by_type[label]
            st["accuracy"] = round(st["correct"] * 100.0 / st["objective"], 1) if st["objective"] else None
            by_type_list.append(st)
        accuracy = round(correct * 100.0 / objective_total, 1) if objective_total else None
        result = {
            "submittedAt": now,
            "durationMs": max(0, now - int(exam.get("startedAt") or now)),
            "total": len(items),
            "objectiveTotal": objective_total,
            "correct": correct,
            "wrong": wrong,
            "subjectiveTotal": subjective_total,
            "unanswered": unanswered,
            "unansweredObjective": unanswered_objective,
            "accuracy": accuracy,
            "byType": by_type_list,
        }
        exam["status"] = "finished"
        exam["finishedAt"] = now
        exam["result"] = result
        exam["wrongKeys"] = wrong_keys
        exam["wrongChoice"] = None
        self._save()
        return {"result": copy.deepcopy(result), "wrongCount": len(wrong_keys)}

    def resolve_exam_wrongs(self, add: bool) -> dict:
        exam = self._current_exam()
        if exam.get("status") != "finished":
            raise AppError("请先交卷后再处理错题")
        if add:
            if exam.get("wrongChoice") == "added":
                return {"wrongChoice": "added", "added": 0}
            added = 0
            for key in exam.get("wrongKeys", []):
                item = next((it for it in exam["items"] if it["key"] == key), None)
                if not item:
                    continue
                bank = next((b for b in self.state["banks"] if b["id"] == item["bankId"]), None)
                if not bank:
                    continue
                self._add_wrong_snapshot(bank, item["question"], source="exam", increment_existing=True)
                added += 1
            exam["wrongChoice"] = "added"
            self._save()
            return {"wrongChoice": "added", "added": added}
        if exam.get("wrongChoice") == "added":
            raise AppError("本次错题已加入错题本，无法改为不加入")
        exam["wrongChoice"] = "skipped"
        self._save()
        return {"wrongChoice": "skipped", "added": 0}

    def finish_exam(self) -> dict:
        exam = self._current_exam()
        if exam.get("status") != "finished":
            raise AppError("考试尚未交卷")
        if exam.get("wrongKeys") and exam.get("wrongChoice") is None:
            raise AppError("请先选择是否将错题加入错题本")
        result = exam.get("result") or {}
        summary = {
            "id": exam["id"],
            "finishedAt": exam.get("finishedAt") or self.clock(),
            "bankIds": list(exam.get("bankIds", [])),
            "bankNames": list(exam.get("bankNames", [])),
            "total": result.get("total", len(exam["items"])),
            "objectiveTotal": result.get("objectiveTotal", 0),
            "correct": result.get("correct", 0),
            "wrong": result.get("wrong", 0),
            "subjectiveTotal": result.get("subjectiveTotal", 0),
            "accuracy": result.get("accuracy"),
            "durationMs": result.get("durationMs", 0),
            "wrongCount": len(exam.get("wrongKeys", [])),
            "wrongAdded": exam.get("wrongChoice") == "added",
        }
        self.state["exam"]["history"].append(summary)
        self.state["exam"]["current"] = None
        self._save()
        return {"summary": copy.deepcopy(summary)}

    def discard_exam(self) -> dict:
        exam_state = self.state["exam"]
        had = exam_state.get("current") is not None
        exam_state["current"] = None
        if had:
            self._save()
        return {"discarded": had}
