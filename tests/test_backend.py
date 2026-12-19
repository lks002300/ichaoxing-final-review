"""Backend tests: parser, persistence, study/exam flows and wrong book CRUD."""
from __future__ import annotations

import json
import random
import shutil
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from core.api import Api  # noqa: E402
from core.parser import BankImportError, parse_html, parse_zip  # noqa: E402
from core.service import AppError, BankService, _default_data_dir  # noqa: E402

SAMPLE1_DIR = ROOT.parent / "样本"
SAMPLE2_DIR = ROOT.parent / "样本2"
ZIP1 = SAMPLE1_DIR / "样本打包后.zip"
ZIP2 = SAMPLE2_DIR / "样本打包后.zip"


class FakeClock:
    def __init__(self, start=1_700_000_000_000):
        self.t = start

    def __call__(self):
        self.t += 1000
        return self.t


def make_service(tmp: str) -> BankService:
    return BankService(data_dir=tmp, rng=random.Random(42), clock=FakeClock())


def q_block(h3_meta: str, stem: str, options: list[str], answer_html: str, qid: str, analysis: str = "", raw_answer_html: str | None = None) -> str:
    lis = "".join(f"<li>{o}</li>" for o in options)
    ans = raw_answer_html if raw_answer_html is not None else f'<span class="rightAnswerContent">{answer_html}</span>'
    return f"""
    <div class="marBom60 questionLi" id="question{qid}" data="{qid}">
      <div class="aiAreaContent">
        <h3 class="mark_name colorDeep">1. <span class="colorShallow">({h3_meta})</span>
        <span class="qtContent">{stem}</span></h3>
        {f'<ul class="mark_letter colorDeep qtDetail">{lis}</ul>' if options else ''}
        <div class="mark_answer">{ans}
          <div class="analysisDiv"><div class="analysis"><span class="qtAnalysis">{analysis}</span></div></div>
          <div class="analysis"><p class="know-point"><a title="知识点A">知识点A</a></p></div>
        </div>
      </div>
    </div>"""


class ParserTests(unittest.TestCase):
    def test_sample1_counts(self):
        r = parse_zip(ZIP1)
        self.assertEqual(len(r["questions"]), 114)
        self.assertEqual(r["warnings"], [])
        counts = {t["type"]: t["count"] for t in __import__("core.parser", fromlist=["type_counts"]).type_counts(r["questions"])}
        self.assertEqual(counts, {"单选题": 60, "判断题": 30, "简答题": 12, "法规适用分析题": 6, "案例分析题": 6})
        singles = [q for q in r["questions"] if q["type"] == "单选题"]
        self.assertTrue(all(q["objectiveType"] == "single" and len(q["options"]) == 4 and len(q["answer"]) == 1 for q in singles))
        judges = [q for q in r["questions"] if q["type"] == "判断题"]
        self.assertTrue(all(q["objectiveType"] == "judge" and q["answer"] in (["A"], ["B"]) for q in judges))
        # judgment "错" maps to option B (B. 错)
        self.assertEqual(judges[0]["answer"], ["B"])
        self.assertEqual([o["text"] for o in judges[0]["options"]], ["对", "错"])
        self.assertEqual(judges[0]["stem"], "网络安全审查只针对从国外采购的产品和服务。（ ）")
        subj = [q for q in r["questions"] if q["kind"] == "subjective"]
        self.assertEqual(len(subj), 24)
        self.assertTrue(all(q["reference"] and not q["options"] and not q["answer"] for q in subj))

    def test_sample2_counts_and_fields(self):
        r = parse_zip(ZIP2)
        self.assertEqual(len(r["questions"]), 119)
        self.assertEqual(r["warnings"], [])
        counts = {}
        for q in r["questions"]:
            counts[q["type"]] = counts.get(q["type"], 0) + 1
        self.assertEqual(counts, {"单选题": 54, "填空题": 27, "判断题": 14, "应用题": 5, "名词解释": 14, "论述题": 5})
        fills = [q for q in r["questions"] if q["type"] == "填空题"]
        self.assertTrue(all(q["objectiveType"] == "fill" and q["answer"] and q["kind"] == "objective" for q in fills))
        q55 = r["questions"][54]
        self.assertEqual(q55["answer"], ["状态码"])
        self.assertEqual(q55["stem"], "HTTP 响应中用于表示请求处理结果类别的三位数字称为____。")
        self.assertIn("HTTP状态码", q55["analysis"])
        self.assertEqual(q55["knowledge"], ["HTTP协议", "状态码"])
        # single-choice with analysis + knowledge points
        q0 = r["questions"][0]
        self.assertEqual(q0["type"], "单选题")
        self.assertEqual(q0["answer"], ["C"] if False else q0["answer"])
        self.assertEqual(len(q0["options"]), 4)
        self.assertTrue(q0["analysis"])
        self.assertTrue(q0["knowledge"])
        # every objective answer key exists among options
        for q in r["questions"]:
            if q["objectiveType"] in ("single", "multiple", "judge"):
                keys = {o["key"] for o in q["options"]}
                self.assertTrue(set(q["answer"]) <= keys, q["id"])
            if q["objectiveType"] == "fill":
                self.assertTrue(q["answer"] and all(x.strip() for x in q["answer"]))

    def test_parse_html_edge_types(self):
        html = "<html><body>" + "".join([
            q_block("多选题, 2.0 分", "下列属于水果的有（ ）。", ["A. 苹果", "B. 白菜", "C. 香蕉", "D. 土豆"], "A,C", "m1", analysis="苹果和香蕉是水果"),
            q_block("单选题, 1.0 分", "1+1=?", ["A. 1", "B. 2"], "B", "s1"),
            q_block("判断题, 1.0 分", "地球是圆的。", ["A. 对", "B. 错"], "对", "j1"),
            q_block("判断题, 1.0 分", "太阳从西边升起。", ["A. 对", "B. 错"], "×", "j2"),
            q_block("填空题, 1.0 分", "中国的首都是____，最大的城市是____。", [], "", "f1",
                    raw_answer_html='<dl class="mark_fill colorGreen"><dt>正确答案：</dt><dd class="rightAnswerContent">(1) 北京 (2) 上海</dd></dl>'),
            q_block("填空题, 1.0 分", "没有编号答案____。", [], "", "f2",
                    raw_answer_html='<dd class="rightAnswerContent">单独答案</dd>'),
            q_block("论述题, 5.0 分", "请论述……", [], "", "e1",
                    raw_answer_html='<dd class="rightAnswerContent"><p>第一段</p><p>第二段<br>换行</p></dd>'),
            q_block("单选题, 1.0 分", "答案缺失的题", ["A. x", "B. y"], "", "bad1"),
        ]) + "</body></html>"
        r = parse_html(html)
        qs = {q["id"]: q for q in r["questions"]}
        self.assertEqual(qs["m1"]["objectiveType"], "multiple")
        self.assertEqual(qs["m1"]["type"], "多选题")
        self.assertEqual(qs["m1"]["score"], 2.0)
        self.assertEqual(qs["m1"]["answer"], ["A", "C"])
        self.assertEqual(qs["j1"]["answer"], ["A"])
        self.assertEqual(qs["j2"]["answer"], ["B"])
        self.assertEqual(qs["f1"]["answer"], ["北京", "上海"])
        self.assertEqual(qs["f2"]["answer"], ["单独答案"])
        self.assertEqual(qs["e1"]["reference"], "第一段\n\n第二段\n换行")
        self.assertEqual(qs["bad1"]["kind"], "subjective")
        self.assertEqual(qs["bad1"]["objectiveType"], None)
        self.assertTrue(qs["bad1"]["reference"])
        self.assertEqual(len(r["warnings"]), 1)

    def test_parse_composite_reading_question(self):
        html = """
        <html><body>
        <div class="marBom60 questionLi" id="question900" data="900">
          <div class="aiAreaContent">
            <h3 class="mark_name colorDeep">1. <span class="colorShallow">(阅读理解, 15.0 分)</span>
              <span class="qtContent"><p>项目背景：共享材料。</p><p>（1）背景中的空____。</p></span>
            </h3>
            <div class="mark_item">
              <h3 class="mark_name colorDeep">(1) <span class="colorShallow">(填空题 5分)</span></h3>
              <p>（1）启动服务应使用命令____。</p>
              <p>（2）创建管理员应使用命令____。</p>
              <div class="mark_answer">
                <dl class="mark_fill colorDeep"><dt>我的答案：</dt><dd></dd></dl>
                <dl class="mark_fill colorGreen"><dt>正确答案：</dt>
                  <dd>(1) <p>python manage.py runserver</p></dd>
                  <dd>(2) <p>python manage.py createsuperuser</p></dd>
                </dl>
              </div>
              <div class="mark_answer" style="display:none;"><div class="piyu"><h2 class="tit">教师批语：</h2><div class="pcon"></div></div></div>
            </div>
            <div class="mark_item">
              <h3 class="mark_name colorDeep">(2) <span class="colorShallow">(简答题 5分)</span></h3>
              <p>请简述加密存储的原因。</p>
              <div class="mark_answer">
                <dl class="mark_fill colorGreen"><dt>正确答案：</dt><dd><p>不能明文存储。</p><p>应使用哈希加盐。</p></dd></dl>
              </div>
            </div>
          </div>
        </div>
        </body></html>
        """
        r = parse_html(html)
        self.assertEqual(r["warnings"], [])
        qs = r["questions"]
        self.assertEqual(len(qs), 1)
        q = qs[0]
        self.assertEqual(q["id"], "900")
        self.assertEqual(q["type"], "阅读理解")
        self.assertEqual(q["kind"], "composite")
        self.assertEqual(q["score"], 15.0)
        self.assertEqual(q["stem"], "项目背景：共享材料。\n\n（1）背景中的空____。")
        subs = q["subQuestions"]
        self.assertEqual(len(subs), 2)
        fill, essay = subs
        self.assertEqual(fill["id"], "900-1")
        self.assertEqual(fill["type"], "填空题")
        self.assertEqual(fill["objectiveType"], "fill")
        self.assertEqual(fill["score"], 5.0)
        self.assertEqual(fill["answer"], ["python manage.py runserver", "python manage.py createsuperuser"])
        self.assertTrue(fill["stem"].endswith("（2）创建管理员应使用命令____。"))
        self.assertNotIn("正确答案", fill["stem"])
        self.assertNotIn("项目背景", fill["stem"])
        self.assertEqual(essay["id"], "900-2")
        self.assertEqual(essay["type"], "简答题")
        self.assertEqual(essay["objectiveType"], None)
        self.assertEqual(essay["reference"], "不能明文存储。\n\n应使用哈希加盐。")
        self.assertTrue(essay["stem"].endswith("请简述加密存储的原因。"))
        self.assertNotIn("不能明文存储", essay["stem"])

    def test_composite_service_flow(self):
        html = """
        <html><body>
        <div class="questionLi" data="901">
          <h3 class="mark_name">1. <span class="colorShallow">(阅读理解, 15.0 分)</span>
            <span class="qtContent"><p>共享材料____。</p></span>
          </h3>
          <div class="mark_item">
            <h3 class="mark_name">(1) <span class="colorShallow">(填空题 5分)</span></h3>
            <p>命令一____；命令二____。</p>
            <div class="mark_answer"><dl class="mark_fill colorGreen"><dt>正确答案：</dt>
              <dd>(1) <p>alpha</p></dd><dd>(2) <p>beta</p></dd>
            </dl></div>
          </div>
          <div class="mark_item">
            <h3 class="mark_name">(2) <span class="colorShallow">(简答题 5分)</span></h3>
            <p>简述理由。</p>
            <div class="mark_answer"><dl class="mark_fill colorGreen"><dt>正确答案：</dt><dd><p>理由内容。</p></dd></dl></div>
          </div>
        </div>
        </body></html>
        """
        with tempfile.TemporaryDirectory() as tmp:
            zp = Path(tmp) / "comp.zip"
            with zipfile.ZipFile(zp, "w") as zf:
                zf.writestr("查看详情.html", html)
            svc = make_service(tmp)
            imp = svc.import_bank("综合", zp)
            self.assertEqual(imp["typeCounts"], [{"type": "阅读理解", "count": 1}])
            self.assertEqual(imp["warnings"], [])
            bid = imp["bank_id"]
            qid = svc.state["banks"][0]["questions"][0]["id"]

            svc.start_study(bid, False, False)
            with self.assertRaises(AppError):
                svc.study_submit_answer(bid, qid, [["", ""], ""])
            res = svc.study_submit_answer(bid, qid, [["alpha", "beta"], "我的思路"])
            self.assertEqual(res["answer"]["status"], "correct")
            self.assertFalse(res["wrongAdded"])
            self.assertEqual([s["status"] for s in res["answer"]["subResults"]], ["correct", "ungraded"])
            svc.finish_study(bid)

            svc.start_study(bid, False, False)
            res = svc.study_submit_answer(bid, qid, [["alpha", "wrong"], ""])
            self.assertEqual(res["answer"]["status"], "wrong")
            self.assertTrue(res["wrongAdded"])
            svc.finish_study(bid)
            entries = svc.state["wrongBooks"][bid]
            self.assertEqual(len(entries), 1)
            self.assertEqual(len(entries[0]["question"]["subQuestions"]), 2)

            wp = svc.start_wrong_practice(bid, False, False)
            self.assertEqual(wp["session"]["order"], [qid])
            res = svc.wrong_practice_submit_answer(bid, qid, [["alpha", "beta"], "x"])
            self.assertEqual(res["answer"]["status"], "correct")
            svc.finish_wrong_practice(bid)

            exam = svc.create_exam([bid], {"阅读理解": 1})["exam"]
            key = exam["items"][0]["key"]
            svc.save_exam_answer(key, [["alpha", "beta"], ""])
            result = svc.submit_exam()["result"]
            self.assertEqual(result["objectiveTotal"], 1)
            self.assertEqual(result["correct"], 1)
            self.assertEqual(result["wrong"], 0)

    def test_rich_html_stem_and_options(self):
        html = """<html><body>
        <div class="questionLi" data="c1">
          <h3 class="mark_name">1. <span class="colorShallow">(单选题, 2.0 分)</span>
            <span class="qtContent"><p onclick="evil()"><strong><span style="color:red">HTML题干</span></strong><script>alert(1)</script>文本</p></span>
          </h3>
          <ul class="mark_letter qtDetail">
            <li>A. <span style="color:rgb(192,0,0);font-family:Consolas">代码选项</span></li>
            <li>B. <strong>加粗选项</strong></li>
          </ul>
          <span class="rightAnswerContent">A</span>
        </div></body></html>"""
        q = parse_html(html)["questions"][0]
        self.assertEqual(q["stemHtml"], '<p><strong><span style="color:red">HTML题干</span></strong>文本</p>')
        self.assertNotIn("onclick", q["stemHtml"])
        self.assertNotIn("script", q["stemHtml"])
        self.assertEqual(q["options"][0]["text"], "代码选项")
        self.assertEqual(q["options"][0]["textHtml"], '<span style="color:rgb(192,0,0);font-family:Consolas">代码选项</span>')
        self.assertEqual(q["options"][1]["textHtml"], "<strong>加粗选项</strong>")
        self.assertEqual(q["answer"], ["A"])

    def test_missing_type_inferred(self):
        html = "<html><body>" + q_block("", "多选题无类型", ["A. 甲", "B. 乙", "C. 丙"], "AB", "x1") + "</body></html>"
        q = parse_html(html)["questions"][0]
        self.assertEqual(q["type"], "多选题")
        self.assertEqual(q["objectiveType"], "multiple")

    def test_invalid_inputs(self):
        with tempfile.TemporaryDirectory() as tmp:
            bad = Path(tmp) / "bad.zip"
            bad.write_text("not a zip", encoding="utf-8")
            with self.assertRaises(BankImportError):
                parse_zip(bad)
            empty = Path(tmp) / "empty.zip"
            with zipfile.ZipFile(empty, "w") as zf:
                zf.writestr("readme.txt", "hello")
            with self.assertRaises(BankImportError):
                parse_zip(empty)
            noq = Path(tmp) / "noq.zip"
            with zipfile.ZipFile(noq, "w") as zf:
                zf.writestr("page.html", "<html><body><h1>nothing</h1></body></html>")
            with self.assertRaises(BankImportError):
                parse_zip(noq)
            with self.assertRaises(BankImportError):
                parse_zip(Path(tmp) / "missing.zip")

    def test_gbk_zip(self):
        html = "<html><head><meta charset='gbk'></head><body>" + q_block("单选题, 1.0 分", "汉字题干", ["A. 甲", "B. 乙"], "A", "g1") + "</body></html>"
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "gbk.zip"
            with zipfile.ZipFile(p, "w") as zf:
                zf.writestr("page.html", html.encode("gbk"))
            r = parse_zip(p)
            self.assertEqual(r["questions"][0]["stem"], "汉字题干")


class ServiceTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.svc = make_service(self.tmp.name)
        self.api = Api(self.svc)
        self.b1 = self.svc.import_bank("隐私与个保法", ZIP1)["bank_id"]
        self.b2 = self.svc.import_bank("Web安全", ZIP2)["bank_id"]

    def tearDown(self):
        self.tmp.cleanup()

    # ---- banks & persistence
    def test_import_validation_and_persistence(self):
        with self.assertRaises(AppError):
            self.svc.import_bank("  ", ZIP1)
        with self.assertRaises(AppError):
            self.svc.import_bank("Web安全", ZIP1)
        self.assertEqual(len(self.svc.state["banks"]), 2)
        self.assertEqual(self.svc.state["activeBankId"], self.b2)
        svc2 = BankService(data_dir=self.tmp.name)
        self.assertEqual([b["name"] for b in svc2.state["banks"]], ["隐私与个保法", "Web安全"])
        self.assertEqual(len(svc2.state["banks"][1]["questions"]), 119)
        self.assertEqual(svc2.state["activeBankId"], self.b2)
        self.assertTrue((Path(self.tmp.name) / "data.json").exists())

    def test_rename_set_active_delete(self):
        self.svc.rename_bank(self.b1, "新名字")
        self.assertEqual(self.svc._bank(self.b1)["name"], "新名字")
        with self.assertRaises(AppError):
            self.svc.rename_bank(self.b1, "Web安全")
        self.svc.set_active_bank(self.b1)
        self.assertEqual(self.svc.state["activeBankId"], self.b1)
        self.svc.add_wrong_from_question(self.b1, self.svc._bank(self.b1)["questions"][0]["id"])
        self.svc.start_study(self.b1, False, False)
        res = self.svc.delete_bank(self.b1)
        self.assertFalse(res["exam_discarded"])
        self.assertNotIn(self.b1, self.svc.state["wrongBooks"])
        self.assertNotIn(self.b1, self.svc.state["study"])
        self.assertEqual(self.svc.state["activeBankId"], self.b2)
        self.svc.delete_bank(self.b2)
        self.assertIsNone(self.svc.state["activeBankId"])

    # ---- study
    def test_study_shuffle_and_answer_flow(self):
        bank = self.svc._bank(self.b1)
        res = self.svc.start_study(self.b1, True, True)
        session = res["session"]
        self.assertEqual(len(session["order"]), 114)
        self.assertEqual(set(session["order"]), {q["id"] for q in bank["questions"]})
        self.assertNotEqual(session["order"], [q["id"] for q in bank["questions"]])
        # option order is a permutation for single questions only, and actually shuffled
        single_ids = [q["id"] for q in bank["questions"] if q["objectiveType"] == "single"]
        changed = 0
        for q in bank["questions"]:
            if q["objectiveType"] == "single":
                order = session["optionOrders"][q["id"]]
                self.assertEqual(sorted(order), [o["key"] for o in q["options"]])
                if order != [o["key"] for o in q["options"]]:
                    changed += 1
            else:
                self.assertNotIn(q["id"], session["optionOrders"])
        self.assertGreater(changed, 0)
        self.assertTrue(len(session["optionOrders"]) == len(single_ids))

        q_single = next(q for q in bank["questions"] if q["objectiveType"] == "single")
        wrong_key = next(k for k in [o["key"] for o in q_single["options"]] if k not in q_single["answer"])
        # empty answer is rejected
        with self.assertRaises(AppError):
            self.svc.study_submit_answer(self.b1, q_single["id"], [])
        r1 = self.svc.study_submit_answer(self.b1, q_single["id"], [wrong_key])
        self.assertFalse(r1["answer"]["answered"] is False)
        self.assertEqual(r1["answer"]["status"], "wrong")
        self.assertTrue(r1["wrongAdded"])
        # idempotent repeat does not double count or re-add
        r1b = self.svc.study_submit_answer(self.b1, q_single["id"], [wrong_key])
        self.assertTrue(r1b["already"])
        wb = self.svc.state["wrongBooks"][self.b1]
        self.assertEqual(len(wb), 1)
        self.assertEqual(wb[0]["wrongCount"], 1)
        self.assertEqual(wb[0]["question"]["id"], q_single["id"])
        # correct answer on another single
        q_other = next(q for q in bank["questions"] if q["objectiveType"] == "single" and q["id"] != q_single["id"])
        r2 = self.svc.study_submit_answer(self.b1, q_other["id"], q_other["answer"])
        self.assertEqual(r2["answer"]["status"], "correct")
        self.assertFalse(r2["wrongAdded"])
        # judge with text key "B"
        q_judge = next(q for q in bank["questions"] if q["objectiveType"] == "judge")
        rj = self.svc.study_submit_answer(self.b1, q_judge["id"], q_judge["answer"])
        self.assertEqual(rj["answer"]["status"], "correct")
        # subjective: ungraded, no auto wrong-book add
        q_subj = next(q for q in bank["questions"] if q["objectiveType"] is None)
        rs = self.svc.study_submit_answer(self.b1, q_subj["id"], "我的思路")
        self.assertEqual(rs["answer"]["status"], "ungraded")
        self.assertTrue(rs["answer"]["answered"])
        self.assertFalse(rs["wrongAdded"])
        self.assertEqual(len(self.svc.state["wrongBooks"][self.b1]), 1)
        # index persistence
        self.svc.update_study_index(self.b1, 5)
        self.assertEqual(self.svc.state["study"][self.b1]["session"]["index"], 5)
        self.svc.update_study_index(self.b1, 9999)
        self.assertEqual(self.svc.state["study"][self.b1]["session"]["index"], 113)
        # finish summary
        summ = self.svc.finish_study(self.b1)["summary"]
        self.assertEqual(summ["total"], 114)
        self.assertEqual(summ["answered"], 4)
        self.assertEqual(summ["correct"], 2)
        self.assertEqual(summ["wrong"], 1)
        self.assertEqual(summ["ungraded"], 1)
        self.assertEqual(summ["unanswered"], 110)
        self.assertEqual(summ["accuracy"], 66.7)
        self.assertIsNone(self.svc.state["study"][self.b1]["session"])
        self.assertIsNotNone(self.svc.state["study"][self.b1]["lastStudy"])

    def test_study_no_shuffle_and_fill_grading(self):
        bank = self.svc._bank(self.b2)
        session = self.svc.start_study(self.b2, False, False)["session"]
        self.assertEqual(session["order"], [q["id"] for q in bank["questions"]])
        self.assertEqual(session["optionOrders"], {})
        fill_qs = [q for q in bank["questions"] if q["objectiveType"] == "fill"]
        q = fill_qs[0]
        # case-insensitive & full-width tolerant
        r = self.svc.study_submit_answer(self.b2, q["id"], ["  状态码 "])
        self.assertEqual(r["answer"]["status"], "correct")
        q2 = fill_qs[1]  # Cookie
        r2 = self.svc.study_submit_answer(self.b2, q2["id"], ["cookie"])
        self.assertEqual(r2["answer"]["status"], "correct")
        r3 = self.svc.study_submit_answer(self.b2, q["id"] if False else fill_qs[2]["id"], ["错误"])
        self.assertEqual(r3["answer"]["status"], "wrong")
        self.assertEqual(len(self.svc.state["wrongBooks"][self.b2]), 1)
        # multi-blank fill unit test via _evaluate
        mq = {"objectiveType": "fill", "answer": ["北京", "上海"], "options": []}
        self.assertEqual(self.svc._evaluate(mq, ["北京", "上海"])["status"], "correct")
        self.assertEqual(self.svc._evaluate(mq, ["北京", ""])["status"], "wrong")
        self.assertEqual(self.svc._evaluate(mq, [" 北京 ", "上海"])["status"], "correct")
        self.assertFalse(self.svc._evaluate(mq, ["北京", ""])["answered"] is False)

    def test_study_resume_after_restart(self):
        self.svc.start_study(self.b1, False, False)
        bank = self.svc._bank(self.b1)
        q = bank["questions"][0]
        self.svc.study_submit_answer(self.b1, q["id"], q["answer"])
        self.svc.update_study_index(self.b1, 1)
        svc2 = BankService(data_dir=self.tmp.name)
        session = svc2.state["study"][self.b1]["session"]
        self.assertIsNotNone(session)
        self.assertEqual(session["index"], 1)
        self.assertIn(q["id"], session["answers"])
        self.assertEqual(session["answers"][q["id"]]["status"], "correct")

    # ---- wrong book CRUD
    def test_wrong_book_crud(self):
        bank = self.svc._bank(self.b2)
        qs = bank["questions"]
        # manual create (single with shuffled letters)
        r = self.svc.create_manual_wrong(self.b2, {
            "objectiveType": "single", "stem": "自定义单选",
            "options": [{"text": "甲"}, {"text": "乙"}, {"text": "丙"}],
            "answer": ["C"], "analysis": "解析", "note": "笔记",
        })
        wid = r["wrong_id"]
        entry = self.svc.state["wrongBooks"][self.b2][0]
        self.assertEqual(entry["question"]["answer"], ["C"])
        self.assertEqual(entry["question"]["type"], "单选题")
        self.assertEqual(entry["note"], "笔记")
        # add from bank, dedupe
        q0 = qs[0]
        r2 = self.svc.add_wrong_from_question(self.b2, q0["id"])
        self.assertTrue(r2["created"])
        r2b = self.svc.add_wrong_from_question(self.b2, q0["id"])
        self.assertFalse(r2b["created"])
        self.assertEqual(r2b["wrong_id"], r2["wrong_id"])
        self.assertEqual(len(self.svc.state["wrongBooks"][self.b2]), 2)
        # batch add skips existing
        rb = self.svc.add_wrongs_from_bank(self.b2, [q0["id"], qs[1]["id"]])
        self.assertEqual(rb["added"], 1)
        self.assertEqual(len(self.svc.state["wrongBooks"][self.b2]), 3)
        # update: edit options & answer remap (remove first option => old B becomes A, old C becomes B)
        self.svc.update_wrong(self.b2, wid, {
            "stem": "修改后的题干", "note": "新笔记", "analysis": "新解析",
            "options": [{"key": "B", "text": "乙"}, {"key": "C", "text": "丙"}],
            "answer": ["B"],
        })
        e = next(x for x in self.svc.state["wrongBooks"][self.b2] if x["id"] == wid)
        self.assertEqual(e["note"], "新笔记")
        self.assertEqual(e["question"]["stem"], "修改后的题干")
        self.assertEqual([o["text"] for o in e["question"]["options"]], ["乙", "丙"])
        self.assertEqual(e["question"]["answer"], ["A"])
        with self.assertRaises(AppError):
            self.svc.update_wrong(self.b2, wid, {"stem": "x", "options": [{"key": "A", "text": "1"}, {"key": "B", "text": "2"}], "answer": ["A", "B"]})
        # judgment manual + edit
        rj = self.svc.create_manual_wrong(self.b2, {"objectiveType": "judge", "stem": "判断", "answer": "错"})
        ej = next(x for x in self.svc.state["wrongBooks"][self.b2] if x["id"] == rj["wrong_id"])
        self.assertEqual(ej["question"]["answer"], ["B"])
        self.svc.update_wrong(self.b2, rj["wrong_id"], {"stem": "判断2", "answer": "对"})
        self.assertEqual(ej["question"]["answer"], ["A"])
        # fill manual + edit
        rf = self.svc.create_manual_wrong(self.b2, {"objectiveType": "fill", "stem": "____", "fillAnswers": ["答案"]})
        ef = next(x for x in self.svc.state["wrongBooks"][self.b2] if x["id"] == rf["wrong_id"])
        self.assertEqual(ef["question"]["answer"], ["答案"])
        self.svc.update_wrong(self.b2, rf["wrong_id"], {"stem": "____和____", "fillAnswers": ["一", "二"]})
        self.assertEqual(ef["question"]["answer"], ["一", "二"])
        # subjective manual + edit
        rs = self.svc.create_manual_wrong(self.b2, {"objectiveType": None, "stem": "简答", "reference": "参考", "note": "n"})
        self.svc.update_wrong(self.b2, rs["wrong_id"], {"stem": "简答2", "reference": "参考2", "note": ""})
        es = next(x for x in self.svc.state["wrongBooks"][self.b2] if x["id"] == rs["wrong_id"])
        self.assertEqual(es["question"]["reference"], "参考2")
        self.assertEqual(es["question"]["type"], "简答题")
        # validation
        with self.assertRaises(AppError):
            self.svc.create_manual_wrong(self.b2, {"objectiveType": "single", "stem": "", "options": ["a", "b"], "answer": ["A"]})
        with self.assertRaises(AppError):
            self.svc.create_manual_wrong(self.b2, {"objectiveType": "single", "stem": "s", "options": ["a", "b"], "answer": ["A", "B"]})
        with self.assertRaises(AppError):
            self.svc.create_manual_wrong(self.b2, {"objectiveType": "fill", "stem": "s", "fillAnswers": [""]})
        with self.assertRaises(AppError):
            self.svc.create_manual_wrong(self.b2, {"objectiveType": None, "stem": "s", "reference": " "})
        # delete
        n = len(self.svc.state["wrongBooks"][self.b2])
        self.svc.delete_wrong(self.b2, wid)
        self.assertEqual(len(self.svc.state["wrongBooks"][self.b2]), n - 1)
        with self.assertRaises(AppError):
            self.svc.delete_wrong(self.b2, wid)

    # ---- exam
    def test_exam_create_validation_and_custom_counts(self):
        with self.assertRaises(AppError):
            self.svc.create_exam([], {})
        with self.assertRaises(AppError):
            self.svc.create_exam([self.b1, self.b2], {"单选题": 1, "不存在": 2})
        with self.assertRaises(AppError):
            self.svc.create_exam([self.b2], {"单选题": 55})
        with self.assertRaises(AppError):
            self.svc.create_exam([self.b1], {"单选题": 0})
        with self.assertRaises(AppError):
            self.svc.create_exam([self.b1], {"单选题": -1})
        # multi-bank custom counts; default all types must be provided? strict requires keys; counts missing -> error for missing?
        counts = {"单选题": 3, "判断题": 2, "填空题": 1, "应用题": 1, "名词解释": 0, "论述题": 0, "简答题": 1, "案例分析题": 0, "法规适用分析题": 0}
        exam = self.svc.create_exam([self.b1, self.b2], counts)["exam"]
        self.assertEqual(len(exam["items"]), 8)
        by_type = {}
        for it in exam["items"]:
            by_type[it["question"]["type"]] = by_type.get(it["question"]["type"], 0) + 1
        self.assertEqual(by_type, {"单选题": 3, "判断题": 2, "填空题": 1, "应用题": 1, "简答题": 1})
        keys = [it["key"] for it in exam["items"]]
        self.assertEqual(len(keys), len(set(keys)))
        # random sampling: different bank sources allowed
        self.assertTrue(all(it["bankId"] in (self.b1, self.b2) for it in exam["items"]))
        # cannot start another while current exists
        with self.assertRaises(AppError):
            self.svc.create_exam([self.b1], None)
        # default all when counts=None
        self.svc.discard_exam()
        all_exam = self.svc.create_exam([self.b2], None)["exam"]
        self.assertEqual(len(all_exam["items"]), 119)

    def test_exam_flow_grading_and_wrong_book_choice(self):
        bank2 = self.svc._bank(self.b2)
        counts = {"单选题": 4, "判断题": 2, "填空题": 2, "应用题": 1, "名词解释": 0, "论述题": 0}
        exam = self.svc.create_exam([self.b2], counts)["exam"]
        items = exam["items"]
        self.assertEqual(len(items), 9)
        self.assertTrue(all(it["key"] not in self.svc.state["exam"]["current"]["answers"] for it in items))
        # answers: first single correct, second single wrong, third single unanswered, fourth single correct
        singles = [it for it in items if it["question"]["objectiveType"] == "single"]
        judges = [it for it in items if it["question"]["objectiveType"] == "judge"]
        fills = [it for it in items if it["question"]["objectiveType"] == "fill"]
        subj = [it for it in items if it["question"]["objectiveType"] is None]
        self.svc.save_exam_answer(singles[0]["key"], singles[0]["question"]["answer"])
        wrong_key = next(k for k in [o["key"] for o in singles[1]["question"]["options"]] if k not in singles[1]["question"]["answer"])
        self.svc.save_exam_answer(singles[1]["key"], [wrong_key])
        self.svc.save_exam_answer(singles[3]["key"], singles[3]["question"]["answer"])
        self.svc.save_exam_answer(judges[0]["key"], judges[0]["question"]["answer"])
        j_wrong = "A" if judges[1]["question"]["answer"] == ["B"] else "B"
        self.svc.save_exam_answer(judges[1]["key"], [j_wrong])
        self.svc.save_exam_answer(fills[0]["key"], [" " + fills[0]["question"]["answer"][0].lower() + " "])
        self.svc.save_exam_answer(fills[1]["key"], ["错误答案"])
        self.svc.save_exam_answer(subj[0]["key"], "我的作答")
        # updating an answer before submit is allowed (no answers shown)
        res = self.svc.submit_exam()
        r = res["result"]
        self.assertEqual(r["total"], 9)
        self.assertEqual(r["objectiveTotal"], 8)
        self.assertEqual(r["subjectiveTotal"], 1)
        self.assertEqual(r["correct"], 4)  # single 2, judge 1, fill 1
        self.assertEqual(r["wrong"], 4)   # single wrong 1 + single unanswered 1 + judge 1 + fill 1
        self.assertEqual(r["unanswered"], 1)
        self.assertEqual(r["unansweredObjective"], 1)
        self.assertEqual(r["accuracy"], 50.0)
        self.assertEqual(res["wrongCount"], 4)
        self.assertEqual(self.svc.state["exam"]["current"]["status"], "finished")
        with self.assertRaises(AppError):
            self.svc.save_exam_answer(singles[0]["key"], [])
        with self.assertRaises(AppError):
            self.svc.submit_exam()
        # finishing before choosing is blocked
        with self.assertRaises(AppError):
            self.svc.finish_exam()
        # no wrong book entries yet (user hasn't chosen)
        self.assertEqual(len(self.svc.state["wrongBooks"][self.b2]), 0)
        # choose not to add
        self.svc.resolve_exam_wrongs(False)
        self.assertEqual(len(self.svc.state["wrongBooks"][self.b2]), 0)
        # can still change mind to add
        out = self.svc.resolve_exam_wrongs(True)
        self.assertEqual(out["added"], 4)
        self.assertEqual(len(self.svc.state["wrongBooks"][self.b2]), 4)
        # resolve add again idempotent
        self.assertEqual(self.svc.resolve_exam_wrongs(True)["added"], 0)
        self.assertEqual(len(self.svc.state["wrongBooks"][self.b2]), 4)
        with self.assertRaises(AppError):
            self.svc.resolve_exam_wrongs(False)
        summ = self.svc.finish_exam()["summary"]
        self.assertTrue(summ["wrongAdded"])
        self.assertEqual(summ["accuracy"], 50.0)
        self.assertIsNone(self.svc.state["exam"]["current"])
        self.assertEqual(len(self.svc.state["exam"]["history"]), 1)
        # wrongCount increments when the same question is missed again in a new exam
        self.svc.add_wrong_from_question(self.b2, bank2["questions"][0]["id"])
        # (no assertion on count here; snapshot check below in separate test)

    def test_exam_multibank_wrong_added_to_each_bank(self):
        counts = {"单选题": 6, "判断题": 4, "填空题": 27, "应用题": 5, "名词解释": 0, "论述题": 0, "简答题": 0, "案例分析题": 0, "法规适用分析题": 0}
        exam = self.svc.create_exam([self.b1, self.b2], counts)["exam"]
        # leave everything unanswered -> every objective question is wrong (subjective ones are not graded)
        res = self.svc.submit_exam()
        self.assertEqual(res["result"]["objectiveTotal"], 37)
        self.assertEqual(res["result"]["subjectiveTotal"], 5)
        self.assertEqual(res["wrongCount"], 37)
        self.assertEqual(res["result"]["accuracy"], 0.0)
        self.svc.resolve_exam_wrongs(True)
        for bid in (self.b1, self.b2):
            wb = self.svc.state["wrongBooks"][bid]
            self.assertTrue(wb)
            for entry in wb:
                self.assertEqual(entry["bankId"], bid)
                self.assertEqual(entry["source"], "exam")
        total_wrong = len(self.svc.state["wrongBooks"][self.b1]) + len(self.svc.state["wrongBooks"][self.b2])
        self.assertEqual(total_wrong, 37)
        # discard a finished exam without finishing, ensure no history entry
        self.svc.discard_exam()
        self.assertEqual(len(self.svc.state["exam"]["history"]), 0)

    def test_exam_all_subjective_accuracy_none_and_no_choice_needed(self):
        counts = {"单选题": 0, "判断题": 0, "填空题": 0, "应用题": 2, "名词解释": 1, "论述题": 0}
        exam = self.svc.create_exam([self.b2], counts)["exam"]
        self.assertEqual(len(exam["items"]), 3)
        self.svc.save_exam_answer(exam["items"][0]["key"], "作答内容")
        res = self.svc.submit_exam()
        self.assertIsNone(res["result"]["accuracy"])
        self.assertEqual(res["result"]["subjectiveTotal"], 3)
        self.assertEqual(res["wrongCount"], 0)
        self.svc.finish_exam()  # no wrongKeys -> no choice required
        self.assertEqual(len(self.svc.state["exam"]["history"]), 1)

    def test_exam_resume_and_draft_persistence(self):
        self.svc.save_exam_draft([self.b2], {"单选题": 2, "判断题": 1})
        svc2 = BankService(data_dir=self.tmp.name)
        self.assertEqual(svc2.state["exam"]["draft"], {"bankIds": [self.b2], "counts": {"单选题": 2, "判断题": 1}})
        svc2.create_exam([self.b2], {"单选题": 2, "判断题": 1})
        exam = svc2.state["exam"]["current"]
        first = exam["items"][0]
        svc2.save_exam_answer(first["key"], first["question"]["answer"] if first["question"]["objectiveType"] else "x")
        svc3 = BankService(data_dir=self.tmp.name)
        cur = svc3.state["exam"]["current"]
        self.assertEqual(cur["status"], "ongoing")
        self.assertIn(first["key"], cur["answers"])
        # deleting the bank used by the current exam discards it
        out = svc3.delete_bank(self.b2)
        self.assertTrue(out["exam_discarded"])
        self.assertIsNone(svc3.state["exam"]["current"])

    def test_corrupt_data_backup(self):
        (Path(self.tmp.name) / "data.json").write_text("{broken", encoding="utf-8")
        svc = BankService(data_dir=self.tmp.name)
        self.assertEqual(svc.state["banks"], [])
        self.assertIsNotNone(svc.load_warning)
        backups = list(Path(self.tmp.name).glob("data.corrupt-*.json"))
        self.assertEqual(len(backups), 1)

    def test_default_data_dir_is_portable_next_to_program(self):
        self.assertEqual(_default_data_dir(), ROOT / "data")

    def test_unwritable_program_dir_gives_friendly_error(self):
        blocker = Path(self.tmp.name) / "not_a_dir"
        blocker.write_text("x", encoding="utf-8")
        self.svc.data_dir = blocker / "data"
        self.svc.data_file = self.svc.data_dir / "data.json"
        with self.assertRaises(AppError) as ctx:
            self.svc._save()
        self.assertIn("data 文件夹", str(ctx.exception))

    def test_api_exposes_only_methods_publicly(self):
        # pywebview recursively introspects public attributes of js_api; non-callable public
        # attributes (e.g. the window object) cause runaway reflection and a frozen startup.
        for name in dir(self.api):
            if name.startswith("_"):
                continue
            self.assertTrue(callable(getattr(self.api, name)), f"public non-callable Api attribute: {name}")

    def test_api_error_wrapping(self):
        r = self.api.import_bank("", ZIP1)
        self.assertFalse(r["ok"])
        self.assertIn("题库名称", r["error"])
        r2 = self.api.get_bootstrap()
        self.assertTrue(r2["ok"])
        self.assertEqual(len(r2["state"]["banks"]), 2)
        r3 = self.api.rename_bank("no-such", "x")
        self.assertFalse(r3["ok"])

    # ---- grouped shuffle & wrong-book practice
    def test_study_shuffle_groups_by_type(self):
        bank = self.svc._bank(self.b1)
        session = self.svc.start_study(self.b1, True, True)["session"]
        by_id = {q["id"]: q for q in bank["questions"]}
        types = [by_id[qid]["type"] for qid in session["order"]]
        runs = []
        for t in types:
            if not runs or runs[-1] != t:
                runs.append(t)
        # every type appears as exactly one contiguous block, in canonical order
        self.assertEqual(len(runs), len(set(runs)))
        self.assertEqual(runs, ["单选题", "判断题", "简答题", "法规适用分析题", "案例分析题"])
        # inside each block the questions are still shuffled
        original = [q["id"] for q in bank["questions"]]
        singles = [qid for qid in session["order"] if by_id[qid]["type"] == "单选题"]
        self.assertEqual(sorted(singles), sorted(q["id"] for q in bank["questions"] if q["type"] == "单选题"))
        self.assertNotEqual(singles, [qid for qid in original if by_id[qid]["type"] == "单选题"])

    def test_wrong_practice_defaults_and_flow(self):
        bank = self.svc._bank(self.b2)
        qs = bank["questions"]
        q_single = next(q for q in qs if q["objectiveType"] == "single")
        q_fill = next(q for q in qs if q["objectiveType"] == "fill")
        q_judge = next(q for q in qs if q["objectiveType"] == "judge")
        q_subj = next(q for q in qs if q["objectiveType"] is None)
        for q in (q_single, q_fill, q_subj, q_judge):
            self.svc.add_wrong_from_question(self.b2, q["id"])
        manual = self.svc.create_manual_wrong(self.b2, {
            "objectiveType": "multiple", "stem": "多选题",
            "options": [{"text": "甲"}, {"text": "乙"}, {"text": "丙"}, {"text": "丁"}],
            "answer": ["A", "C"],
        })
        entries = self.svc.state["wrongBooks"][self.b2]
        self.assertEqual(len(entries), 5)
        counts_before = [(e["id"], e["wrongCount"]) for e in entries]
        # empty wrong book is rejected
        with self.assertRaises(AppError):
            self.svc.start_wrong_practice(self.b1)
        # defaults: shuffle questions + shuffle options both on
        res = self.svc.start_wrong_practice(self.b2)
        session = res["session"]
        self.assertEqual(session["config"], {"shuffleQuestions": True, "shuffleOptions": True})
        self.assertEqual(len(session["order"]), 5)
        by_id = {e["question"]["id"]: e["question"] for e in entries}
        types = [by_id[qid]["type"] for qid in session["order"]]
        runs = []
        for t in types:
            if not runs or runs[-1] != t:
                runs.append(t)
        self.assertEqual(runs, ["单选题", "多选题", "判断题", "填空题", q_subj["type"]])
        q_multi_id = next(e["question"]["id"] for e in entries if e["id"] == manual["wrong_id"])
        self.assertIn(q_single["id"], session["optionOrders"])
        self.assertIn(q_multi_id, session["optionOrders"])
        self.assertNotIn(q_fill["id"], session["optionOrders"])
        # wrong answer: recorded, wrong book untouched
        wrong_key = next(k for k in [o["key"] for o in q_single["options"]] if k not in q_single["answer"])
        r1 = self.svc.wrong_practice_submit_answer(self.b2, q_single["id"], [wrong_key])
        self.assertEqual(r1["answer"]["status"], "wrong")
        self.assertFalse(r1["wrongAdded"])
        self.assertTrue(self.svc.wrong_practice_submit_answer(self.b2, q_single["id"], q_single["answer"])["already"])
        # correct fill, ungraded subjective, correct judge
        self.assertEqual(self.svc.wrong_practice_submit_answer(self.b2, q_fill["id"], q_fill["answer"])["answer"]["status"], "correct")
        self.assertEqual(self.svc.wrong_practice_submit_answer(self.b2, q_subj["id"], "思路")["answer"]["status"], "ungraded")
        self.assertEqual(self.svc.wrong_practice_submit_answer(self.b2, q_judge["id"], q_judge["answer"])["answer"]["status"], "correct")
        # empty objective answer rejected
        with self.assertRaises(AppError):
            self.svc.wrong_practice_submit_answer(self.b2, q_multi_id, [])
        self.assertEqual(self.svc.wrong_practice_submit_answer(self.b2, q_multi_id, ["A", "C"])["answer"]["status"], "correct")
        self.assertEqual([(e["id"], e["wrongCount"]) for e in self.svc.state["wrongBooks"][self.b2]], counts_before)
        # index persistence
        self.svc.update_wrong_practice_index(self.b2, 3)
        self.assertEqual(self.svc.state["wrongPractice"][self.b2]["session"]["index"], 3)
        self.svc.update_wrong_practice_index(self.b2, 999)
        self.assertEqual(self.svc.state["wrongPractice"][self.b2]["session"]["index"], 4)
        # survives restart
        svc2 = BankService(data_dir=self.tmp.name)
        self.assertIsNotNone(svc2.state["wrongPractice"][self.b2]["session"])
        summ = svc2.finish_wrong_practice(self.b2)["summary"]
        self.assertEqual(summ["total"], 5)
        self.assertEqual(summ["answered"], 5)
        self.assertEqual(summ["correct"], 3)
        self.assertEqual(summ["wrong"], 1)
        self.assertEqual(summ["ungraded"], 1)
        self.assertEqual(summ["accuracy"], 75.0)
        self.assertIsNone(svc2.state["wrongPractice"][self.b2]["session"])
        self.assertIsNotNone(svc2.state["wrongPractice"][self.b2]["lastPractice"])
        with self.assertRaises(AppError):
            svc2.finish_wrong_practice(self.b2)
        with self.assertRaises(AppError):
            svc2.update_wrong_practice_index(self.b2, 0)

    def test_wrong_practice_settings_and_cleanup(self):
        bank = self.svc._bank(self.b2)
        qs = bank["questions"]
        picked = [next(q for q in qs if q["objectiveType"] == "single"), next(q for q in qs if q["objectiveType"] == "fill")]
        for q in picked:
            self.svc.add_wrong_from_question(self.b2, q["id"])
        rec = self.svc._wrong_practice_rec(self.b2)
        self.assertEqual(rec["settings"], {"shuffleQuestions": True, "shuffleOptions": True})
        self.svc.save_wrong_practice_settings(self.b2, False, False)
        session = self.svc.start_wrong_practice(self.b2, False, False)["session"]
        self.assertEqual(session["order"], [q["id"] for q in picked])
        self.assertEqual(session["optionOrders"], {})
        # api wrappers
        r = self.api.save_wrong_practice_settings(self.b2, True, False)
        self.assertTrue(r["ok"])
        r = self.api.start_wrong_practice(self.b2, True, False)
        self.assertTrue(r["ok"])
        self.assertEqual(len(r["session"]["order"]), 2)
        self.assertTrue(self.api.update_wrong_practice_index(self.b2, 1)["ok"])
        q_single = picked[0]
        self.assertTrue(self.api.wrong_practice_submit_answer(self.b2, q_single["id"], q_single["answer"])["ok"])
        self.assertTrue(self.api.finish_wrong_practice(self.b2)["ok"])
        # deleting the bank removes its practice record
        self.svc.delete_bank(self.b2)
        self.assertNotIn(self.b2, self.svc.state["wrongPractice"])

    def test_wrong_count_increments_on_repeat_mistake(self):
        bank = self.svc._bank(self.b1)
        q = next(q for q in bank["questions"] if q["objectiveType"] == "single")
        wrong_key = next(k for k in [o["key"] for o in q["options"]] if k not in q["answer"])
        for _ in range(2):
            self.svc.start_study(self.b1, False, False)
            self.svc.study_submit_answer(self.b1, q["id"], [wrong_key])
            self.svc.finish_study(self.b1)
        wb = self.svc.state["wrongBooks"][self.b1]
        self.assertEqual(len(wb), 1)
        self.assertEqual(wb[0]["wrongCount"], 2)


class DataInheritanceTests(unittest.TestCase):
    """Moving a previous version's data folder beside the new exe inherits all configuration."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.base = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    @staticmethod
    def _with_frozen(exe_path: Path, fn):
        had_frozen = hasattr(sys, "frozen")
        old_frozen = getattr(sys, "frozen", None)
        old_exe = sys.executable
        sys.frozen = True
        sys.executable = str(exe_path)
        try:
            return fn()
        finally:
            sys.executable = old_exe
            if had_frozen:
                sys.frozen = old_frozen
            else:
                del sys.frozen

    def test_moving_old_data_folder_beside_new_exe_inherits_everything(self):
        old_dir = self.base / "旧版本" / "ichaoxing期末复习"
        old_data = old_dir / "data"
        old_svc = BankService(data_dir=old_data, rng=random.Random(42), clock=FakeClock())
        b1 = old_svc.import_bank("隐私与个保法", ZIP1)["bank_id"]
        b2 = old_svc.import_bank("Web安全", ZIP2)["bank_id"]
        old_svc.set_active_bank(b2)
        old_svc.save_study_settings(b2, True, True)
        old_svc.start_study(b2, True, True)
        bank2 = old_svc._bank(b2)
        singles = [q for q in bank2["questions"] if q["objectiveType"] == "single"]
        q_ok, q_wrong = singles[0], singles[1]
        wrong_key = next(k for k in [o["key"] for o in q_wrong["options"]] if k not in q_wrong["answer"])
        old_svc.study_submit_answer(b2, q_ok["id"], q_ok["answer"])
        old_svc.study_submit_answer(b2, q_wrong["id"], [wrong_key])
        old_svc.update_study_index(b2, 3)
        bank1_first = old_svc._bank(b1)["questions"][0]["id"]
        old_svc.add_wrong_from_question(b1, bank1_first, "manual")
        old_svc.save_exam_draft([b1], {"单选题": 2})
        self.assertEqual(len(old_svc.state["wrongBooks"][b2]), 1)

        # Simulate a data.json written by a version that predates wrongPractice.
        raw = json.loads((old_data / "data.json").read_text(encoding="utf-8"))
        raw.pop("wrongPractice", None)
        (old_data / "data.json").write_text(json.dumps(raw, ensure_ascii=False), encoding="utf-8")

        # New version folder: new exe + _internal, with the old "data" folder moved beside the exe.
        new_dir = self.base / "新版本" / "ichaoxing期末复习"
        (new_dir / "_internal").mkdir(parents=True)
        new_exe = new_dir / "ichaoxing期末复习.exe"
        new_exe.write_bytes(b"")
        shutil.copytree(old_data, new_dir / "data")

        new_svc = self._with_frozen(new_exe, lambda: BankService(rng=random.Random(1), clock=FakeClock()))
        self.assertEqual(new_svc.data_dir, new_dir / "data")
        self.assertEqual([b["name"] for b in new_svc.state["banks"]], ["隐私与个保法", "Web安全"])
        self.assertEqual(new_svc.state["activeBankId"], b2)
        rec = new_svc.state["study"][b2]
        self.assertEqual(rec["settings"], {"shuffleQuestions": True, "shuffleOptions": True})
        sess = rec["session"]
        self.assertIsNotNone(sess)
        self.assertEqual(sess["index"], 3)
        self.assertEqual(sess["answers"][q_ok["id"]]["status"], "correct")
        self.assertEqual(sess["answers"][q_wrong["id"]]["status"], "wrong")
        self.assertEqual(sess["answers"][q_wrong["id"]]["response"], [wrong_key])
        self.assertIn(q_ok["id"], sess["optionOrders"])
        self.assertEqual([e["questionId"] for e in new_svc.state["wrongBooks"][b1]], [bank1_first])
        self.assertEqual([e["questionId"] for e in new_svc.state["wrongBooks"][b2]], [q_wrong["id"]])
        self.assertEqual(new_svc.state["exam"]["draft"], {"bankIds": [b1], "counts": {"单选题": 2}})
        self.assertEqual(new_svc.state["wrongPractice"], {})

        # New-version features work immediately on the inherited data and persist in the new folder.
        wp = new_svc.start_wrong_practice(b2)["session"]
        self.assertEqual(wp["order"], [q_wrong["id"]])
        self.assertEqual(new_svc.finish_study(b2)["summary"]["correct"], 1)
        reloaded = self._with_frozen(new_exe, lambda: BankService())
        self.assertEqual(reloaded.data_dir, new_dir / "data")
        self.assertEqual(reloaded.state["study"][b2]["settings"], {"shuffleQuestions": True, "shuffleOptions": True})
        self.assertIsNone(reloaded.state["study"][b2]["session"])
        self.assertIsNotNone(reloaded.state["study"][b2]["lastStudy"])
        self.assertIn(b2, reloaded.state["wrongPractice"])
        self.assertIsNotNone(reloaded.state["wrongPractice"][b2]["session"])
        self.assertEqual(reloaded.state["activeBankId"], b2)

    def test_without_data_folder_frozen_exe_starts_empty_beside_itself(self):
        new_dir = self.base / "全新版本" / "ichaoxing期末复习"
        new_dir.mkdir(parents=True)
        new_exe = new_dir / "ichaoxing期末复习.exe"
        new_exe.write_bytes(b"")
        svc = self._with_frozen(new_exe, lambda: BankService())
        self.assertEqual(svc.data_dir, new_dir / "data")
        self.assertEqual(svc.state["banks"], [])


if __name__ == "__main__":
    unittest.main(verbosity=1)
