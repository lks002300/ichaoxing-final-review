"""JS bridge exposed to the pywebview frontend."""
from __future__ import annotations

import traceback
from pathlib import Path

from .parser import BankImportError
from .service import AppError, BankService

APP_VERSION = "1.0.0"


class Api:
    def __init__(self, service: BankService, window=None):
        # Keep every attribute private: pywebview recursively introspects public
        # attributes of js_api at startup, which would descend into the window object.
        self._service = service
        self._window = window

    # ------------------------------------------------------------------ helpers
    def _log_error(self) -> None:
        try:
            self._service.data_dir.mkdir(parents=True, exist_ok=True)
            with (self._service.data_dir / "error.log").open("a", encoding="utf-8") as fh:
                fh.write(traceback.format_exc() + "\n")
        except OSError:
            pass

    def _run(self, fn, *args, **kwargs) -> dict:
        try:
            data = fn(*args, **kwargs)
            result = {"ok": True}
            if isinstance(data, dict):
                result.update(data)
            return result
        except (AppError, BankImportError) as exc:
            return {"ok": False, "error": str(exc)}
        except Exception as exc:  # keep the UI alive on unexpected failures
            self._log_error()
            return {"ok": False, "error": f"程序内部错误：{exc}"}

    # ------------------------------------------------------------------ read
    def get_bootstrap(self) -> dict:
        def fn():
            return {
                "state": self._service.get_state(),
                "meta": {
                    "dataDir": str(self._service.data_dir),
                    "loadWarning": self._service.load_warning,
                    "version": APP_VERSION,
                },
            }

        return self._run(fn)

    def choose_zip(self) -> dict:
        def fn():
            if self._window is None:
                raise AppError("文件选择窗口尚未就绪，请稍后重试")
            import webview

            result = self._window.create_file_dialog(
                webview.FileDialog.OPEN,
                allow_multiple=False,
                file_types=("ZIP 压缩包 (*.zip)", "所有文件 (*.*)"),
            )
            if not result:
                return {"path": None}
            return {"path": str(result[0])}

        return self._run(fn)

    # ------------------------------------------------------------------ banks
    def import_bank(self, name, zip_path) -> dict:
        return self._run(self._service.import_bank, name, zip_path)

    def rename_bank(self, bank_id, name) -> dict:
        return self._run(self._service.rename_bank, bank_id, name)

    def delete_bank(self, bank_id) -> dict:
        return self._run(self._service.delete_bank, bank_id)

    def set_active_bank(self, bank_id) -> dict:
        return self._run(self._service.set_active_bank, bank_id)

    # ------------------------------------------------------------------ study
    def save_study_settings(self, bank_id, shuffle_questions, shuffle_options) -> dict:
        return self._run(self._service.save_study_settings, bank_id, shuffle_questions, shuffle_options)

    def start_study(self, bank_id, shuffle_questions, shuffle_options) -> dict:
        return self._run(self._service.start_study, bank_id, shuffle_questions, shuffle_options)

    def update_study_index(self, bank_id, index) -> dict:
        return self._run(self._service.update_study_index, bank_id, index)

    def study_submit_answer(self, bank_id, qid, response) -> dict:
        return self._run(self._service.study_submit_answer, bank_id, qid, response)

    def finish_study(self, bank_id) -> dict:
        return self._run(self._service.finish_study, bank_id)

    # ------------------------------------------------------------------ wrong-book practice
    def save_wrong_practice_settings(self, bank_id, shuffle_questions, shuffle_options) -> dict:
        return self._run(self._service.save_wrong_practice_settings, bank_id, shuffle_questions, shuffle_options)

    def start_wrong_practice(self, bank_id, shuffle_questions=True, shuffle_options=True) -> dict:
        return self._run(self._service.start_wrong_practice, bank_id, shuffle_questions, shuffle_options)

    def update_wrong_practice_index(self, bank_id, index) -> dict:
        return self._run(self._service.update_wrong_practice_index, bank_id, index)

    def wrong_practice_submit_answer(self, bank_id, qid, response) -> dict:
        return self._run(self._service.wrong_practice_submit_answer, bank_id, qid, response)

    def finish_wrong_practice(self, bank_id) -> dict:
        return self._run(self._service.finish_wrong_practice, bank_id)

    # ------------------------------------------------------------------ wrong book
    def add_wrong_from_question(self, bank_id, qid, source="study") -> dict:
        return self._run(self._service.add_wrong_from_question, bank_id, qid, source)

    def add_wrongs_from_bank(self, bank_id, qids) -> dict:
        return self._run(self._service.add_wrongs_from_bank, bank_id, qids)

    def create_manual_wrong(self, bank_id, payload) -> dict:
        return self._run(self._service.create_manual_wrong, bank_id, payload)

    def update_wrong(self, bank_id, wrong_id, payload) -> dict:
        return self._run(self._service.update_wrong, bank_id, wrong_id, payload)

    def delete_wrong(self, bank_id, wrong_id) -> dict:
        return self._run(self._service.delete_wrong, bank_id, wrong_id)

    # ------------------------------------------------------------------ exam
    def save_exam_draft(self, bank_ids, counts) -> dict:
        return self._run(self._service.save_exam_draft, bank_ids, counts)

    def create_exam(self, bank_ids, counts) -> dict:
        return self._run(self._service.create_exam, bank_ids, counts)

    def save_exam_answer(self, key, response) -> dict:
        return self._run(self._service.save_exam_answer, key, response)

    def submit_exam(self) -> dict:
        return self._run(self._service.submit_exam)

    def resolve_exam_wrongs(self, add) -> dict:
        return self._run(self._service.resolve_exam_wrongs, bool(add))

    def finish_exam(self) -> dict:
        return self._run(self._service.finish_exam)

    def discard_exam(self) -> dict:
        return self._run(self._service.discard_exam)
